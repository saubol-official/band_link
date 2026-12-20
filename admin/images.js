// Browser-side optimization keeps each file within the existing 2 MiB bucket limit.
const MiB=1024*1024;
export const imageLabels={photo:'Загрузка аватара',background:'Загрузка обложки профиля',pageBackground:'Загрузка фона страницы'};
const profiles={
 photo:{max:1080,bytes:350*1024},
 background:{max:1920,bytes:850*1024},
 pageBackground:{max:2560,bytes:1280*1024}
};
function encode(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Не удалось преобразовать изображение.')),type,quality))}
export async function optimizeImage(file,key){
 if(!profiles[key])throw Error('Неизвестный тип изображения.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>20*MiB)throw Error('Выберите JPG, PNG или WebP до 20 МБ.');
 const profile=profiles[key],url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Файл не удалось открыть как изображение.'));img.src=url});
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w*h>48e6)throw Error('Слишком большое разрешение. Выберите фотографию до 48 мегапикселей.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Браузер не поддерживает обработку изображения.');
  let ratio=Math.min(1,profile.max/Math.max(w,h));
  for(let resize=0;resize<7;resize++){
   canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.9,.82,.74,.65,.55]){
    let blob=await encode(canvas,'image/webp',quality);
    if(blob.type!=='image/webp'){
     ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='source-over';
     blob=await encode(canvas,'image/jpeg',quality);
    }
    if(blob.size<=profile.bytes){
     const ext=blob.type==='image/webp'?'webp':'jpg';
     return {file:new File([blob],key+'.'+ext,{type:blob.type}),width:canvas.width,height:canvas.height};
    }
   }
   ratio*=.8;
  }
  throw Error('Не удалось оптимизировать фото до допустимого размера. Попробуйте другое.');
 }finally{URL.revokeObjectURL(url);img.removeAttribute('src')}
}
