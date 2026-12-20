import { optimizeImage, imageLabels } from './images.js';
import '../theme.js';import {phrases} from './phrases.js';
import {db,normalize,render,safeUrl,icon,platforms} from '../db.js';const $=id=>document.getElementById(id),msg=s=>$('status').textContent=s;let c,busy=false,baseline=null,leaving=false;const pending={}; const imageKeys=['photo','background','pageBackground'];
function dirty(){return baseline!==null&&(JSON.stringify(c)!==baseline||Object.keys(pending).length>0)}
function guard(e){if(dirty()||busy){e.preventDefault();e.returnValue=''}}
function syncGuard(){if(dirty()||busy)window.addEventListener('beforeunload',guard);else window.removeEventListener('beforeunload',guard)}
$('goSite').onclick=e=>{if(busy){e.preventDefault();msg('Дождитесь завершения публикации.');return}if(dirty()){e.preventDefault();$('leaveDialog').showModal()}};
$('stay').onclick=()=>$('leaveDialog').close();
$('leave').onclick=()=>{if(busy)return;window.removeEventListener('beforeunload',guard);location.href=$('goSite').href};
function lockEditor(on){$('editor').inert=on;$('goSite').setAttribute('aria-disabled',String(on))}
function syncFits(){for(const k of ['background','pageBackground']){const select=$(k+'Fit');select.value=c[k+'Fit']||'center';if(!select.value)select.value='center'}}
for(const k of ['background','pageBackground'])$(k+'Fit').onchange=()=>{if(!c||busy)return;c[k+'Fit']=$(k+'Fit').value;preview()};
function preview(){if(!c)return;syncGuard();render($('preview'),{...c,photo:pending.photo?.preview||c.photo,background:pending.background?.preview||c.background,pageBackground:pending.pageBackground?.preview||c.pageBackground},true);}function draw(){const root=$('rows');root.replaceChildren();c.links.forEach((l,i)=>{const row=document.createElement('section');row.className='linkrow';const top=document.createElement('div');top.className='actions';top.append(icon(l.platform));const title=document.createElement('strong');title.textContent=l.title;top.append(title);row.append(top);for(const [k,label] of [['title','Название'],['url','Ссылка']]){const lab=document.createElement('label');lab.textContent=label;const input=document.createElement('input');input.value=l[k]||'';input.oninput=()=>{l[k]=input.value;preview()};lab.append(input);row.append(lab)}const lab=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.checked=!!l.enabled;check.onchange=()=>{l.enabled=check.checked;preview()};lab.append(check,' Показывать на сайте');row.append(lab);const group=document.createElement('select');for(const [v,t] of [['music','Музыка'],['social','Соцсети']]){const o=document.createElement('option');o.value=v;o.textContent=t;group.append(o)}group.value=l.group;group.onchange=()=>{l.group=group.value;preview()};row.append(group);const actions=document.createElement('div');actions.className='actions reorder';for(const [text,delta] of [['↑',-1],['↓',1]]){const b=document.createElement('button');b.textContent=text;b.disabled=!c.links[i+delta];b.onclick=()=>{[c.links[i],c.links[i+delta]]=[c.links[i+delta],c.links[i]];draw();preview()};actions.append(b)}if(!platforms.some(p=>p[0]===l.platform)){const del=document.createElement('button');del.textContent='Удалить ссылку';del.onclick=()=>{if(confirm('Удалить дополнительную ссылку?')){c.links.splice(i,1);draw();preview()}};actions.append(del)}row.append(actions);root.append(row)})}async function load(){const {data:{session}}=await db.auth.getSession();$('login').hidden=!!session;$('editor').hidden=true;if(!session){msg('Войдите в аккаунт владельца');return}const {data,error}=await db.from('artist').select('content').eq('id',1).single();if(error){msg(error.message);return}c=normalize(data.content);baseline=JSON.stringify(c);$('name').value=c.name;$('bio').value=c.bio;$('accent').value=/^#[0-9a-f]{6}$/i.test(c.accent||'')?c.accent:'#803d54';syncFits();$('editor').hidden=false;draw();preview();msg('Редактирование профиля')}async function upload(f){if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>2097152)throw Error('Фото должно быть JPG, PNG или WebP до 2 МБ');const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[f.type];const path=crypto.randomUUID()+'.'+ext;const {error}=await db.storage.from('photos').upload(path,f,{cacheControl:'31536000',contentType:f.type,upsert:false});if(error)throw error;return db.storage.from('photos').getPublicUrl(path).data.publicUrl}if(!db){msg('Не удалось подключить Supabase. Проверьте интернет и config.js.')}else{load().catch(e=>msg(e.message));$('login').onsubmit=async e=>{e.preventDefault();try{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(error)throw error;await load();const h=new Date().getHours();$('greeting').textContent=(h>=5&&h<12?'Доброе утро':h>=12&&h<18?'Добрый день':h>=18&&h<23?'Добрый вечер':'Доброй ночи')+'!';$('motivation').textContent=phrases[Math.floor(Math.random()*phrases.length)];$('welcome').showModal()}catch(e){msg(e.message)}};$('logout').onclick=async()=>{await db.auth.signOut();location.reload()};for(const k of ['name','bio'])$(k).oninput=()=>{c[k]=$(k).value;preview()};for(const k of imageKeys){$(k).onchange=()=>{const f=$(k).files[0];$(k).value='';if(f&&uploadDialog.open&&uploadTarget===k)choosePhoto(k,f)};$('clear'+k[0].toUpperCase()+k.slice(1)).onclick=()=>{if(pending[k]?.preview)URL.revokeObjectURL(pending[k].preview);delete pending[k];$(k).value='';c[k]='';$(k+'Filename').textContent='';preview()}}$('accent').oninput=()=>{c.accent=$('accent').value;preview()};$('add').onclick=()=>{c.links.push({platform:'custom',group:'social',title:'Новая ссылка',url:'',enabled:false});draw();preview()};$('save').onclick=async()=>{if(busy)return;busy=true;syncGuard();lockEditor(true);$('save').disabled=true;try{if(!c.name.trim())throw Error('Введите имя');for(const l of c.links)if(l.enabled&&(!l.title.trim()||(l.url.trim()&&!safeUrl(l.url))))throw Error('Заполните название и корректный URL видимых ссылок');for(const k of imageKeys)if(pending[k]){c[k]=await upload(pending[k].file);if(pending[k]?.preview)URL.revokeObjectURL(pending[k].preview);delete pending[k];$(k).value=''}const {data,error}=await db.from('artist').update({content:c}).eq('id',1).select('id,content').single();if(error||!data)throw error||Error('Нет прав на запись');const check=await db.from('artist').select('content').eq('id',1).single();if(check.error)throw check.error;if(JSON.stringify(check.data.content)!==JSON.stringify(data.content))throw Error('Данные изменились после записи. Обновите CMS.');try{localStorage.setItem('saubol-published',String(Date.now()))}catch{}baseline=JSON.stringify(c);for(const k of imageKeys)$(k+'Filename').textContent='';msg('Изменения опубликованы и прочитаны из базы.');preview()}catch(e){msg(e.message)}finally{busy=false;lockEditor(false);syncGuard();$('save').disabled=false}}}

$('continue').onclick=()=>$('welcome').close();

let uploadTarget=null, optimizing=false;
const uploadDialog=$('uploadDialog'), dropZone=$('dropZone');
async function choosePhoto(k,f){
 if(!c||busy||optimizing||!uploadDialog.open||uploadTarget!==k)return;
 optimizing=true;dropZone.disabled=true;$('uploadCancel').disabled=true;$('uploadError').textContent='';$('uploadProgress').textContent='Оптимизация фотографии…';
 try{
  const result=await optimizeImage(f,k);
  if(pending[k]?.preview)URL.revokeObjectURL(pending[k].preview);
  pending[k]={file:result.file,preview:URL.createObjectURL(result.file)};
  $(k+'Filename').textContent=f.name+' · '+result.width+' × '+result.height+' px · '+Math.ceil(result.file.size/1024)+' КБ после оптимизации — готово к публикации';
  preview();uploadDialog.close();
 }catch(e){$('uploadError').textContent=e.message||'Не удалось обработать фото.'}
 finally{optimizing=false;dropZone.disabled=false;$('uploadCancel').disabled=false;$('uploadProgress').textContent=''}
}
for(const b of document.querySelectorAll('[data-upload]'))b.onclick=()=>{if(!c||busy||optimizing)return;uploadTarget=b.dataset.upload;$('uploadTitle').textContent=imageLabels[uploadTarget];$('uploadError').textContent='';$('uploadProgress').textContent='';uploadDialog.showModal()};
dropZone.onclick=()=>{if(uploadTarget&&!optimizing)$(uploadTarget).click()};
for(const event of ['dragenter','dragover'])dropZone.addEventListener(event,e=>{e.preventDefault();if(!optimizing)dropZone.classList.add('dragging')});
dropZone.addEventListener('dragleave',()=>dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop',e=>{e.preventDefault();dropZone.classList.remove('dragging');if(optimizing)return;if(uploadTarget&&e.dataTransfer.files.length===1)choosePhoto(uploadTarget,e.dataTransfer.files[0]);else $('uploadError').textContent='Выберите одну фотографию.'});
$('uploadCancel').onclick=()=>{if(!optimizing)uploadDialog.close()};
uploadDialog.addEventListener('cancel',e=>{if(optimizing)e.preventDefault()});
uploadDialog.addEventListener('close',()=>{uploadTarget=null;dropZone.classList.remove('dragging')});

// 4.3: reset published profile, without deleting account or storage objects.
const resetDialog=$('resetDialog');
$('resetOpen').onclick=()=>{if(!db||!c||busy)return;$('resetError').textContent='';resetDialog.showModal()};
$('resetBack').onclick=()=>{if(!busy)resetDialog.close()};
resetDialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('resetConfirm').onclick=async()=>{
 if(!db||!c||busy)return;
 busy=true;syncGuard();lockEditor(true);$('resetBack').disabled=true;$('resetConfirm').disabled=true;$('resetError').textContent='';$('resetConfirm').textContent='Сброс…';
 try{
  const empty=normalize({name:'SAUBOL',bio:'',photo:'',background:'',pageBackground:'',backgroundFit:'center',pageBackgroundFit:'center',accent:'#803d54',links:[]});
  const {data,error}=await db.from('artist').update({content:empty}).eq('id',1).select('id,content').single();
  if(error||!data)throw error||Error('Нет прав на запись');
  for(const k of imageKeys){if(pending[k]?.preview)URL.revokeObjectURL(pending[k].preview);delete pending[k];$(k).value='';$(k+'Filename').textContent=''}
  c=normalize(data.content);baseline=JSON.stringify(c);$('name').value=c.name;$('bio').value=c.bio;$('accent').value=c.accent;syncFits();draw();preview();
  try{localStorage.setItem('saubol-published',String(Date.now()))}catch{}
  resetDialog.close();msg('Данные сброшены. Пустой шаблон опубликован.');
 }catch(e){$('resetError').textContent=e.message||'Не удалось выполнить сброс';msg('Не удалось подтвердить сброс. Проверьте подключение и обновите страницу.')}
 finally{busy=false;lockEditor(false);syncGuard();$('resetBack').disabled=false;$('resetConfirm').disabled=false;$('resetConfirm').textContent='Подтвердить'}
};

// 4.4: authenticated password change, no privileged keys.
const passwordDialog=$('passwordDialog'), passwordForm=$('passwordForm');
let passwordBusy=false;
function clearPasswordForm(){passwordForm.reset();for(const k of ['currentPass','newPass','repeatPass'])$(k).type='password';$('passwordError').textContent=''}
$('passwordOpen').onclick=()=>{if(!db||busy)return;if(dirty()){msg('Сначала сохраните и опубликуйте изменения профиля.');return}clearPasswordForm();passwordDialog.showModal()};
$('passwordBack').onclick=()=>{if(!passwordBusy)passwordDialog.close()};
passwordDialog.addEventListener('cancel',e=>{if(passwordBusy)e.preventDefault()});
passwordDialog.addEventListener('close',clearPasswordForm);
$('showPass').onchange=()=>{for(const k of ['currentPass','newPass','repeatPass'])$(k).type=$('showPass').checked?'text':'password'};
passwordForm.onsubmit=async e=>{
 e.preventDefault();if(passwordBusy||busy||!db)return;
 const current=$('currentPass').value,next=$('newPass').value,repeat=$('repeatPass').value;
 const err=s=>$('passwordError').textContent=s;err('');
 if(next.length<8)return err('Новый пароль должен содержать минимум 8 символов.');
 if(next!==repeat)return err('Новые пароли не совпадают.');
 if(next===current)return err('Новый пароль должен отличаться от текущего.');
 passwordBusy=true;busy=true;syncGuard();lockEditor(true);$('passwordBack').disabled=true;$('passwordSubmit').disabled=true;$('passwordSubmit').textContent='Проверка…';
 for(const k of ['currentPass','newPass','repeatPass','showPass'])$(k).disabled=true;
 try{
  const {data,error}=await db.auth.getUser();if(error||!data.user?.email)throw Error('Сессия недействительна. Войдите снова.');
  const verified=await db.auth.signInWithPassword({email:data.user.email,password:current});
  if(verified.error)throw Error(verified.error.status===400?'Не удалось подтвердить текущий пароль. Проверьте его.':verified.error.message);
  if(verified.data.user?.id!==data.user.id)throw Error('Не удалось подтвердить аккаунт.');
  const changed=await db.auth.updateUser({password:next});if(changed.error)throw changed.error;
  const signedOut=await db.auth.signOut({scope:'global'});
  if(signedOut.error){await db.auth.signOut({scope:'local'});$('passwordSuccess').querySelector('p').textContent='Пароль изменён. Не удалось подтвердить завершение всех других сессий. Войдите снова с новым паролем.';}
  passwordDialog.close();$('editor').hidden=true;$('login').hidden=true;msg('Пароль изменён.');$('passwordSuccess').showModal();
 }catch(e){err(e.message||'Не удалось изменить пароль.');$('currentPass').value='';}
 finally{passwordBusy=false;busy=false;lockEditor(false);syncGuard();$('passwordBack').disabled=false;$('passwordSubmit').disabled=false;$('passwordSubmit').textContent='Изменить';for(const k of ['currentPass','newPass','repeatPass','showPass'])$(k).disabled=false;}
};
$('passwordContinue').onclick=()=>location.reload();
$('passwordSuccess').addEventListener('cancel',e=>{e.preventDefault();location.reload()});
