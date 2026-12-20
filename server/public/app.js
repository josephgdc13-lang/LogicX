const $=s=>document.querySelector(s);
const sidebar=$('#sidebar'),drawerScrim=$('#drawerScrim');
if(innerWidth<=720)sidebar.classList.add('collapsed');
const form=$('#form'),input=$('#prompt'),send=$('#send'),messagesEl=$('#messages'),welcome=$('#welcome'),scrollEl=$('#messagesScroll'),statusEl=$('#status'),historyEl=$('#history');
const fileInput=$('#fileInput'),attachButton=$('#attachButton'),attachmentPreview=$('#attachmentPreview'),attachmentError=$('#attachmentError');
const STORE='logicx-conversations-v2',SETTINGS='logicx-settings-v1';
let chats=[];let currentId=null;let busy=false;let pendingAttachments=[];let settings={name:'Mein Account',color:'#48a9ff',theme:'blue'};
const MAX_IMAGES=20,MAX_DOCUMENTS=4,MAX_TOTAL_BYTES=6*1024*1024,MAX_IMAGE_BYTES=300*1024;
try{chats=JSON.parse(localStorage.getItem(STORE)||'[]');if(!Array.isArray(chats))chats=[]}catch{chats=[]}
try{settings={...settings,...JSON.parse(localStorage.getItem(SETTINGS)||'{}')}}catch{}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(chats))}catch{}}
function saveSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify(settings))}catch{}}
function current(){return chats.find(c=>c.id===currentId)}
function status(ok,label){statusEl.innerHTML='<i class="dot '+(ok?'':'off')+'"></i><span>'+label+'</span>'}
function titleFrom(msgs){const m=msgs.find(x=>x.role==='user');return m?m.content.slice(0,34)+(m.content.length>34?'…':''):'Neuer Chat'}
function iconForKind(kind){return kind==='image'?'▧':kind==='pdf'?'PDF':'TXT'}
function renderHistory(){historyEl.innerHTML='';[...chats].reverse().forEach(c=>{const b=document.createElement('button');b.textContent=c.title||'Neuer Chat';b.className=c.id===currentId?'active':'';b.title=c.title||'Neuer Chat';b.addEventListener('click',()=>openChat(c.id));historyEl.append(b)})}
function render(){
 const c=current();const msgs=c?.messages||[];messagesEl.innerHTML='';welcome.hidden=msgs.length>0;scrollEl.hidden=msgs.length===0;$('#chatTitle').textContent=c?.title||'Neuer Chat';
 for(const m of msgs){
  const row=document.createElement('div');row.className='msg '+m.role;
  if(m.role==='assistant'){const av=document.createElement('div');av.className='avatar-ai';av.textContent='X';row.append(av)}
  const wrap=document.createElement('div');wrap.className='bubble';const b=document.createElement('div');
  // Nur echte Aufzählungszeichen mit Stern werden in Bindestriche umgewandelt; normale Sternchen bleiben erhalten.
  b.textContent=String(m.content||'').replace(/^([ \\t]*)\\*([ \\t]+)/gm,'$1- ');
  wrap.append(b);
  if(m.attachments?.length){const files=document.createElement('div');files.className='msg-files';m.attachments.forEach(file=>{const chip=document.createElement('span');chip.className='msg-file';chip.textContent=iconForKind(file.kind)+'  '+file.name;files.append(chip)});wrap.append(files)}
  if(m.sources?.length){
   const src=document.createElement('div');src.className='sources';
   const label=document.createElement('span');label.className='sources-label';label.textContent='Quellen';src.append(label);
   m.sources.forEach(s=>{const a=document.createElement('a');a.className='source-link';a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=s.domain||s.title||s.url;a.title=s.title||s.url;src.append(a)});
   if(m.sources.length>2){const more=document.createElement('button');more.type='button';more.className='source-more';more.textContent='… +'+(m.sources.length-2);more.setAttribute('aria-expanded','false');more.addEventListener('click',()=>{const expanded=src.classList.toggle('expanded');more.textContent=expanded?'Weniger':'… +'+(m.sources.length-2);more.setAttribute('aria-expanded',String(expanded))});src.append(more)}
   wrap.append(src);
  }
  row.append(wrap);messagesEl.append(row);
 }
 renderHistory();requestAnimationFrame(()=>{scrollEl.scrollTop=scrollEl.scrollHeight});
}
function renderAttachmentPreview(){
 attachmentPreview.innerHTML='';
 attachmentPreview.hidden=pendingAttachments.length===0;
 if(!pendingAttachments.length)return;
 const imageCount=pendingAttachments.filter(file=>file.kind==='image').length;
 const documentCount=pendingAttachments.length-imageCount;
 const heading=document.createElement('div');
 heading.className='attachment-heading';
 heading.textContent=imageCount+' / '+MAX_IMAGES+' Bilder'+(documentCount?' · '+documentCount+' / '+MAX_DOCUMENTS+' Dateien':'');
 attachmentPreview.append(heading);
 pendingAttachments.forEach((file,index)=>{
  const chip=document.createElement('div');chip.className='attachment-chip';
  if(file.previewUrl){const img=document.createElement('img');img.src=file.previewUrl;img.alt='Vorschau: '+file.name;chip.append(img)}
  else{const symbol=document.createElement('span');symbol.className='file-symbol';symbol.textContent=iconForKind(file.kind);chip.append(symbol)}
  const name=document.createElement('span');name.className='file-name';name.textContent=file.name;name.title=file.name;chip.append(name);
  const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label',file.name+' entfernen');remove.addEventListener('click',()=>{if(file.previewUrl)URL.revokeObjectURL(file.previewUrl);pendingAttachments.splice(index,1);renderAttachmentPreview()});chip.append(remove);
  attachmentPreview.append(chip);
 });
}
function setAttachmentError(message=''){attachmentError.textContent=message}
function createChat(){const id=window.crypto?.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();chats.push({id,title:'Neuer Chat',messages:[],updated:Date.now()});currentId=id;persist();render();input.focus();if(innerWidth<=720)setDrawer(false)}
function openChat(id){currentId=id;render();if(innerWidth<=720)setDrawer(false)}
function add(role,content,sources=[],attachments=[]){const c=current();if(!c)return;c.messages.push({role,content,sources,attachments});c.updated=Date.now();if(role==='user'&&c.messages.filter(m=>m.role==='user').length===1)c.title=titleFrom(c.messages);persist();render()}
async function check(){try{const r=await fetch('/api/status');const d=await r.json();status(!!d.configured,d.configured?'KI verbunden':'API-Schlüssel fehlt')}catch{status(false,'Server nicht erreichbar')}}
function fileToBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('Datei konnte nicht gelesen werden.'));reader.onload=()=>{const value=String(reader.result||'');const comma=value.indexOf(',');if(comma<0)return reject(new Error('Dateiformat konnte nicht vorbereitet werden.'));resolve(value.slice(comma+1))};reader.readAsDataURL(blob)})}
async function compressImage(file){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Bild konnte nicht geöffnet werden. Bitte JPEG, PNG oder WebP verwenden.'))});
  const makeBlob=async(maxSide,quality)=>{
   const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');
   if(!ctx)throw new Error('Bildverarbeitung wird von diesem Browser nicht unterstützt.');
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(!blob)throw new Error('Bild konnte nicht komprimiert werden.');
   return blob;
  };
  let blob=await makeBlob(1024,.72);
  for(const quality of [.66,.60,.54]){
   if(blob.size<=MAX_IMAGE_BYTES)break;
   blob=await makeBlob(1024,quality);
  }
  if(blob.size>MAX_IMAGE_BYTES)blob=await makeBlob(800,.58);
  if(blob.size>MAX_IMAGE_BYTES)throw new Error('Dieses Bild lässt sich nicht klein genug komprimieren (maximal 300 KB pro Bild).');
  return blob;
 }finally{URL.revokeObjectURL(url)}
}
async function prepareFile(file){
 const ext=file.name.split('.').pop().toLowerCase();
 const imageExt=['jpg','jpeg','png','webp'];const textMime={'txt':'text/plain','csv':'text/csv','md':'text/markdown','json':'application/json'};
 if(imageExt.includes(ext)){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)&&file.type!=='')throw new Error('Bitte JPEG-, PNG- oder WebP-Bilder auswählen.');
  const blob=await compressImage(file);if(blob.size>MAX_IMAGE_BYTES)throw new Error('Ein Bild darf höchstens 300 KB groß sein.');
  const previewUrl=URL.createObjectURL(blob);
  return {name:file.name,kind:'image',mimeType:'image/jpeg',data:await fileToBase64(blob),size:blob.size,previewUrl};
 }
 if(ext==='pdf'){
  if(file.size>2*1024*1024)throw new Error('PDF-Dateien dürfen höchstens 2 MB groß sein.');
  return {name:file.name,kind:'pdf',mimeType:'application/pdf',data:await fileToBase64(file),size:file.size,previewUrl:null};
 }
 if(textMime[ext]){
  if(file.size>120*1024)throw new Error('Textdateien dürfen höchstens 120 KB groß sein.');
  const text=await file.text();if(text.includes('\\u0000'))throw new Error('Diese Datei ist keine lesbare Textdatei.');
  return {name:file.name,kind:'text',mimeType:textMime[ext],text,size:file.size,previewUrl:null};
 }
 throw new Error('Unterstützt werden Bilder (JPG, PNG, WebP), PDF sowie TXT, CSV, MD und JSON.');
}
attachButton.addEventListener('click',()=>fileInput.click());
fileInput.addEventListener('change',async()=>{
 setAttachmentError('');
 const incoming=Array.from(fileInput.files||[]);fileInput.value='';
 if(!incoming.length)return;
 const isImage=file=>['jpg','jpeg','png','webp'].includes(file.name.split('.').pop().toLowerCase());
 const incomingImages=incoming.filter(isImage).length;
 const incomingDocs=incoming.length-incomingImages;
 const existingImages=pendingAttachments.filter(file=>file.kind==='image').length;
 const existingDocs=pendingAttachments.length-existingImages;
 if(existingImages+incomingImages>MAX_IMAGES){setAttachmentError('Du kannst höchstens 20 Bilder gleichzeitig anhängen.');return}
 if(existingDocs+incomingDocs>MAX_DOCUMENTS){setAttachmentError('Zusätzlich sind höchstens 4 PDF- oder Textdateien möglich.');return}
 if(pendingAttachments.length+incoming.length>MAX_IMAGES+MAX_DOCUMENTS){setAttachmentError('Zu viele Anhänge ausgewählt.');return}
 for(const file of incoming){
  try{
   const prepared=await prepareFile(file);
   const total=pendingAttachments.reduce((sum,item)=>sum+item.size,0)+prepared.size;
   if(total>MAX_TOTAL_BYTES){if(prepared.previewUrl)URL.revokeObjectURL(prepared.previewUrl);throw new Error('Alle Anhänge zusammen dürfen höchstens 6 MB groß sein.')}
   pendingAttachments.push(prepared);
  }catch(error){setAttachmentError(error.message);break}
 }
 renderAttachmentPreview();
});
async function submit(text){
 let value=(text??input.value).trim();if(busy)return;
 if(!value&&!pendingAttachments.length)return;
 const attachmentsToSend=pendingAttachments.map(({previewUrl,...file})=>file);
 const attachmentMeta=attachmentsToSend.map(file=>({name:file.name,kind:file.kind,size:file.size}));
 if(!value)value='Bitte analysiere die angehängten Dateien.';
 if(!currentId)createChat();
 add('user',value,[],attachmentMeta);
 pendingAttachments.forEach(file=>{if(file.previewUrl)URL.revokeObjectURL(file.previewUrl)});
 pendingAttachments=[];renderAttachmentPreview();setAttachmentError();
 input.value='';input.style.height='auto';busy=true;send.disabled=true;attachButton.disabled=true;
 const typing=document.createElement('div');typing.className='typing';typing.textContent='LogicX denkt nach…';messagesEl.append(typing);scrollEl.hidden=false;scrollEl.scrollTop=scrollEl.scrollHeight;
 try{
  const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:current().messages.map(m=>({role:m.role,content:m.content})),attachments:attachmentsToSend})});
  const data=await r.json();typing.remove();if(!r.ok)throw new Error(data.error||'Die Anfrage ist fehlgeschlagen.');add('assistant',data.content,data.sources||[]);
 }catch(e){typing.remove();add('assistant','Entschuldigung – '+e.message)}
 finally{busy=false;send.disabled=false;attachButton.disabled=false;input.focus()}
}
form.addEventListener('submit',e=>{e.preventDefault();submit()});
input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,160)+'px'});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}});
document.querySelectorAll('.suggestions button').forEach(b=>b.addEventListener('click',()=>submit(b.textContent)));
$('#newChat').addEventListener('click',createChat);
function setDrawer(open){sidebar.classList.toggle('collapsed',!open);drawerScrim.classList.toggle('open',open&&innerWidth<=720)}
$('#toggleSidebar').addEventListener('click',()=>setDrawer(sidebar.classList.contains('collapsed')));
drawerScrim.addEventListener('click',()=>setDrawer(false));
window.addEventListener('resize',()=>{if(innerWidth>720){sidebar.classList.remove('collapsed');drawerScrim.classList.remove('open')}else if(!drawerScrim.classList.contains('open'))sidebar.classList.add('collapsed')});
let drawerGesture=null;
document.addEventListener('touchstart',e=>{
 if(innerWidth>720||e.touches.length!==1)return;
 const t=e.touches[0],closed=sidebar.classList.contains('collapsed'),rect=sidebar.getBoundingClientRect();
 if((closed&&t.clientX<=30)||(!closed&&t.clientX<=rect.right+8))drawerGesture={x:t.clientX,y:t.clientY,closed,width:Math.min(290,Math.round(innerWidth*.86))};
},{passive:true});
document.addEventListener('touchmove',e=>{
 if(!drawerGesture||e.touches.length!==1)return;
 const t=e.touches[0],dx=t.clientX-drawerGesture.x,dy=t.clientY-drawerGesture.y;
 if(Math.abs(dy)>Math.abs(dx)+8){sidebar.style.transform='';drawerScrim.style.opacity='';drawerGesture=null;return}
 if(Math.abs(dx)<5)return;
 const width=drawerGesture.width;const tx=drawerGesture.closed?-width+Math.max(0,Math.min(width,dx)):Math.max(-width,Math.min(0,dx));
 sidebar.style.transform='translateX('+tx+'px)';
 const progress=Math.max(0,Math.min(1,(tx+width)/width));drawerScrim.style.opacity=String(progress*.66);drawerScrim.style.pointerEvents=progress>0.02?'auto':'none';
},{passive:true});
function finishDrawerGesture(e){
 if(!drawerGesture)return;const t=e.changedTouches?.[0],dx=t?t.clientX-drawerGesture.x:0;const threshold=drawerGesture.width*.24;
 const open=drawerGesture.closed?dx>threshold:dx>-threshold;
 sidebar.style.transform='';drawerScrim.style.opacity='';drawerScrim.style.pointerEvents='';setDrawer(open);drawerGesture=null;
}
document.addEventListener('touchend',finishDrawerGesture,{passive:true});
document.addEventListener('touchcancel',()=>{sidebar.style.transform='';drawerScrim.style.opacity='';drawerScrim.style.pointerEvents='';drawerGesture=null},{passive:true});
function renderLibrary(filter=''){
 const list=$('#libraryList');list.innerHTML='';
 const query=filter.trim().toLocaleLowerCase('de');
 const sorted=[...chats].sort((a,b)=>(b.updated||0)-(a.updated||0));
 const matches=sorted.filter(chat=>{
  if(!query)return true;
  return (chat.title||'').toLocaleLowerCase('de').includes(query)||
   (chat.messages||[]).some(message=>String(message.content||'').toLocaleLowerCase('de').includes(query));
 });
 if(!matches.length){const empty=document.createElement('div');empty.className='library-empty';empty.textContent=chats.length?'Keine passenden Chats gefunden.':'Hier erscheinen deine gespeicherten Chats.';list.append(empty);return}
 matches.forEach(chat=>{
  const button=document.createElement('button');button.type='button';button.className='library-item';
  const title=document.createElement('strong');title.textContent=chat.title||'Neuer Chat';
  const meta=document.createElement('small');const date=chat.updated?new Date(chat.updated).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}):'Lokal gespeichert';meta.textContent=(chat.messages?.length||0)+' Nachrichten · '+date;
  button.append(title,meta);button.addEventListener('click',()=>{closeLibrary();openChat(chat.id)});list.append(button);
 });
}
function openLibrary(){renderLibrary($('#librarySearch').value);$('#libraryBackdrop').classList.add('open');if(innerWidth<=720)setDrawer(false);$('#librarySearch').focus()}
function closeLibrary(){$('#libraryBackdrop').classList.remove('open')}
$('#navLibrary').addEventListener('click',openLibrary);
$('#closeLibrary').addEventListener('click',closeLibrary);
$('#libraryBackdrop').addEventListener('click',event=>{if(event.target.id==='libraryBackdrop')closeLibrary()});
$('#librarySearch').addEventListener('input',event=>renderLibrary(event.target.value));
$('#libraryNewChat').addEventListener('click',()=>{closeLibrary();createChat()});
$('#navImages').addEventListener('click',()=>{if(innerWidth<=720)setDrawer(false);fileInput.click()});
function openPlugins(){if(innerWidth<=720)setDrawer(false);$('#pluginsBackdrop').classList.add('open')}
function closePlugins(){$('#pluginsBackdrop').classList.remove('open')}
$('#navPlugins').addEventListener('click',openPlugins);
$('#closePlugins').addEventListener('click',closePlugins);
$('#pluginsBackdrop').addEventListener('click',event=>{if(event.target.id==='pluginsBackdrop')closePlugins()});
document.querySelectorAll('[data-tool-prompt]').forEach(button=>button.addEventListener('click',()=>{
 const prefix=button.dataset.toolPrompt||'';closePlugins();input.value=prefix;input.focus();input.setSelectionRange(input.value.length,input.value.length);input.dispatchEvent(new Event('input'));
}));
$('#toolFiles').addEventListener('click',()=>{closePlugins();fileInput.click()});
$('#toolCopy').addEventListener('click',async()=>{
 const last=[...(current()?.messages||[])].reverse().find(message=>message.role==='assistant');
 if(!last){alert('In diesem Chat gibt es noch keine Antwort.');return}
 try{await navigator.clipboard.writeText(last.content);alert('Die letzte Antwort wurde kopiert.')}catch{alert('Kopieren ist in diesem Browser gerade nicht möglich.')}
});
$('#toolExport').addEventListener('click',()=>{
 const chat=current();if(!chat){alert('Es gibt noch keinen Chat zum Exportieren.');return}
 const text=(chat.messages||[]).map(message=>(message.role==='user'?'Du':'LogicX')+':\\n'+message.content).join('\\n\\n');
 const blob=new Blob([text],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download=(chat.title||'LogicX-Chat').replace(/[^a-z0-9äöüß_-]+/gi,'-').slice(0,50)+'.txt';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
});
function showSettings(){$('#displayName').value=settings.name||'Mein Account';document.querySelectorAll('.theme-choice').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===(settings.theme||'blue'))));$('#settingsBackdrop').classList.add('open')}
function closeSettings(){$('#settingsBackdrop').classList.remove('open')}
$('#profileButton').addEventListener('click',showSettings);$('#closeSettings').addEventListener('click',closeSettings);$('#settingsBackdrop').addEventListener('click',e=>{if(e.target.id==='settingsBackdrop')closeSettings()});
document.querySelectorAll('.colorpick').forEach(b=>b.addEventListener('click',()=>{settings.color=b.dataset.color;document.documentElement.style.setProperty('--blue',settings.color);document.querySelectorAll('.colorpick').forEach(x=>x.style.outline=x===b?'2px solid white':'none')}));
document.querySelectorAll('.theme-choice').forEach(button=>button.addEventListener('click',()=>{settings.theme=button.dataset.themeChoice;saveSettings();applySettings()}));
$('#saveSettings').addEventListener('click',()=>{settings.name=$('#displayName').value.trim().slice(0,32)||'Mein Account';saveSettings();applySettings();closeSettings()});
$('#clearHistory').addEventListener('click',()=>{if(confirm('Möchtest du wirklich alle lokal gespeicherten Chats auf diesem Gerät löschen?')){chats=[];currentId=null;persist();render();closeSettings()}});
function applySettings(){const name=settings.name||'Mein Account';$('#profileName').textContent=name;$('#userAvatar').textContent=name.slice(0,1).toUpperCase();document.documentElement.style.setProperty('--blue',settings.color||'#48a9ff');document.body.dataset.theme=['blue','light','graphite'].includes(settings.theme)?settings.theme:'blue';document.querySelectorAll('.theme-choice').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===document.body.dataset.theme)))}
applySettings();
if(chats.length){currentId=chats.sort((a,b)=>(b.updated||0)-(a.updated||0))[0].id;render()}else render();
check();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));