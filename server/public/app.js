const $=s=>document.querySelector(s);
const sidebar=$('#sidebar'),drawerScrim=$('#drawerScrim');
if(innerWidth<=720)sidebar.classList.add('collapsed');
const form=$('#form'),input=$('#prompt'),send=$('#send'),messagesEl=$('#messages'),welcome=$('#welcome'),scrollEl=$('#messagesScroll'),statusEl=$('#status'),historyEl=$('#history');
const fileInput=$('#fileInput'),attachButton=$('#attachButton'),attachmentPreview=$('#attachmentPreview'),attachmentError=$('#attachmentError');
const STORE='logicx-conversations-v2',SETTINGS='logicx-settings-v1',PROJECTS='logicx-projects-v1';
let chats=[];let projects=[];let currentId=null;let activeProjectId=null;let busy=false;let pendingAttachments=[];
let settings={name:'Mein Account',color:'#48a9ff',theme:'blue',brightness:50,fontScale:50,reduceMotion:false,compactMode:false,enterToSend:true,spaceBackground:true,showHistory:true};
let signedIn=localStorage.getItem('logicx-local-session')!=='signed-out';
const MAX_IMAGES=20,MAX_DOCUMENTS=4,MAX_TOTAL_BYTES=6*1024*1024,MAX_IMAGE_BYTES=300*1024;
try{chats=JSON.parse(localStorage.getItem(STORE)||'[]');if(!Array.isArray(chats))chats=[]}catch{chats=[]}
try{settings={...settings,...JSON.parse(localStorage.getItem(SETTINGS)||'{}')};if(settings.brightness>100)settings.brightness=50;if(settings.fontScale>100)settings.fontScale=50}catch{}
try{projects=JSON.parse(localStorage.getItem(PROJECTS)||'[]');if(!Array.isArray(projects))projects=[]}catch{}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(chats))}catch{}}
function saveSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify(settings))}catch{}}
function saveProjects(){try{localStorage.setItem(PROJECTS,JSON.stringify(projects))}catch{}}
function makeId(){return window.crypto?.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2,8)}
function projectFor(id){return projects.find(project=>project.id===id)}
function current(){return chats.find(c=>c.id===currentId)}
function status(ok,label){statusEl.innerHTML='<i class="dot '+(ok?'':'off')+'"></i><span>'+label+'</span>'}
function titleFrom(msgs){const m=msgs.find(x=>x.role==='user');return m?m.content.slice(0,34)+(m.content.length>34?'…':''):'Neuer Chat'}
function iconForKind(kind){return kind==='image'?'▧':kind==='pdf'?'PDF':'TXT'}
function renderHistory(){historyEl.innerHTML='';[...chats].reverse().forEach(c=>{const b=document.createElement('button');b.textContent=c.title||'Neuer Chat';b.className=c.id===currentId?'active':'';b.title=c.title||'Neuer Chat';b.addEventListener('click',()=>openChat(c.id));historyEl.append(b)})}
function render(){
 const c=current();const msgs=c?.messages||[];messagesEl.innerHTML='';welcome.hidden=msgs.length>0;scrollEl.hidden=msgs.length===0;const project=projectFor(c?.projectId);$('#chatTitle').textContent=(project?project.name+' / ':'')+(c?.title||'Neuer Chat');
 for(const m of msgs){
  const row=document.createElement('div');row.className='msg '+m.role;
  if(m.role==='assistant'){const av=document.createElement('div');av.className='avatar-ai';av.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 18c0-7 5-12 11-12s11 5 11 12-5 12-11 12S5 25 5 18Z M10 22 22 10 M10 10l12 12" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>'; row.append(av)}
  const wrap=document.createElement('div');wrap.className='bubble';const b=document.createElement('div');
  // Nur echte Aufzählungszeichen mit Stern werden in Bindestriche umgewandelt; normale Sternchen bleiben erhalten.
  b.textContent=String(m.content||'').replace(/^([ \\t]*)\\*([ \\t]+)/gm,'$1- ');
  wrap.append(b);
  if(m.attachments?.length){const files=document.createElement('div');files.className='msg-files';m.attachments.forEach(file=>{const chip=document.createElement('span');chip.className='msg-file';chip.textContent=iconForKind(file.kind)+'  '+file.name;files.append(chip)});wrap.append(files)}
  if(m.role==='assistant'&&Number.isFinite(m.durationMs)){
   const details=document.createElement('details');details.className='activity-details';
   const summary=document.createElement('summary');summary.textContent='Antwortdetails';
   const time=document.createElement('span');time.className='activity-time';time.textContent='Antwort in '+formatDuration(m.durationMs);summary.append(time);
   const steps=document.createElement('div');steps.className='activity-steps';
   ['Anfrage wurde an LogicX gesendet','KI-Anbieter hat die Antwort verarbeitet','Antwort wurde empfangen'].forEach(label=>{const line=document.createElement('div');const dot=document.createElement('i');dot.className='activity-dot';const text=document.createElement('span');text.textContent=label;line.append(dot,text);steps.append(line)});
   details.append(summary,steps);wrap.append(details);
  }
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
function createChat(projectId=activeProjectId){const existing=current();if(existing&&existing.messages.length===0&&(existing.projectId||null)===(projectId||null)){activeProjectId=projectId||null;render();input.focus();if(innerWidth<=720)setDrawer(false);return existing}const id=makeId();const chat={id,title:'Neuer Chat',messages:[],updated:Date.now(),projectId:projectId||null};chats.push(chat);currentId=id;activeProjectId=projectId||null;persist();render();input.focus();if(innerWidth<=720)setDrawer(false);return chat}
function openChat(id){currentId=id;activeProjectId=current()?.projectId||null;render();if(innerWidth<=720)setDrawer(false)}
function add(role,content,sources=[],attachments=[],durationMs=null){const c=current();if(!c)return;const message={role,content,sources,attachments};if(role==='assistant'&&Number.isFinite(durationMs))message.durationMs=durationMs;c.messages.push(message);c.updated=Date.now();if(role==='user'&&c.messages.filter(m=>m.role==='user').length===1)c.title=titleFrom(c.messages);persist();render()}
function formatDuration(ms){const seconds=Math.max(0,ms/1000);return seconds<10?seconds.toFixed(1).replace('.',',')+' s':Math.round(seconds)+' s'}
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
attachButton.addEventListener('click',()=>{if(!signedIn){openAccount();return}fileInput.click()});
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
 if(!signedIn){openAccount();return}
 let value=(text??input.value).trim();if(busy)return;
 if(!value&&!pendingAttachments.length)return;
 const attachmentsToSend=pendingAttachments.map(({previewUrl,...file})=>file);
 const attachmentMeta=attachmentsToSend.map(file=>({name:file.name,kind:file.kind,size:file.size}));
 if(!value)value='Bitte analysiere die angehängten Dateien.';
 if(!currentId)createChat(activeProjectId);
 add('user',value,[],attachmentMeta);
 pendingAttachments.forEach(file=>{if(file.previewUrl)URL.revokeObjectURL(file.previewUrl)});
 pendingAttachments=[];renderAttachmentPreview();setAttachmentError();
 input.value='';input.style.height='auto';busy=true;send.disabled=true;attachButton.disabled=true;
 const started=performance.now();
 const typing=document.createElement('div');typing.className='typing';
 const pulse=document.createElement('i');pulse.className='typing-pulse';
 const label=document.createElement('span');label.textContent='LogicX verarbeitet deine Anfrage …';
 const timer=document.createElement('span');timer.className='activity-time';timer.textContent='0,0 s';
 const details=document.createElement('details');details.className='activity-details';details.open=true;
 const summary=document.createElement('summary');summary.textContent='Aktueller Status';
 const steps=document.createElement('div');steps.className='activity-steps';
 ['Anfrage wird gesendet','Warte auf die Antwort des KI-Anbieters'].forEach((text,index)=>{const line=document.createElement('div');const dot=document.createElement('i');dot.className='activity-dot';const t=document.createElement('span');t.textContent=text;line.append(dot,t);steps.append(line)});
 details.append(summary,steps);
 typing.append(pulse,label,timer,details);messagesEl.append(typing);scrollEl.hidden=false;scrollEl.scrollTop=scrollEl.scrollHeight;
 const clock=window.setInterval(()=>{timer.textContent=formatDuration(performance.now()-started)},250);
 try{
  const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:current().messages.map(m=>({role:m.role,content:m.content})),attachments:attachmentsToSend})});
  const data=await r.json();const duration=Math.round(performance.now()-started);typing.remove();
  if(!r.ok)throw new Error(data.error||'Die Anfrage ist fehlgeschlagen.');
  add('assistant',data.content,data.sources||[],[],duration);if(voiceAutoSpeak)speakLogicX(data.content);
 }catch(e){const duration=Math.round(performance.now()-started);typing.remove();add('assistant','Entschuldigung – '+e.message,[],[],duration)}
 finally{window.clearInterval(clock);busy=false;send.disabled=false;attachButton.disabled=false;input.focus()}
}
form.addEventListener('submit',e=>{e.preventDefault();if(voiceActive)stopVoice();submit()});
const voiceButton=$('#voiceButton');
let voiceRecognition=null,voiceDraft='',voiceAutoSpeak=false,voiceActive=false,voiceWanted=false,voiceRestartTimer=null,voiceRecorder=null,voiceRecorderChunks=[];
function speakLogicX(text){if(!('speechSynthesis' in window))return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(String(text||''));utterance.lang='de-DE';utterance.rate=1;utterance.pitch=1;const voices=window.speechSynthesis.getVoices();const german=voices.find(v=>/^de(-|_)/i.test(v.lang));if(german)utterance.voice=german;window.speechSynthesis.speak(utterance)}
function setVoiceUi(active,label){voiceActive=active;voiceButton.classList.toggle('recording',active);voiceButton.setAttribute('aria-label',active?'Spracherkennung stoppen':'Spracherkennung starten');voiceButton.title=active?'Aufnahme stoppen':'Mit LogicX sprechen';if(label)input.placeholder=label}
function openVoice(){if(!signedIn){openAccount();return}if(voiceWanted||voiceActive){stopVoice();return}voiceDraft=input.value.trim();voiceAutoSpeak=false;startVoice()}
function stopVoice(){voiceWanted=false;if(voiceRestartTimer){clearTimeout(voiceRestartTimer);voiceRestartTimer=null}if(voiceRecorder&&voiceRecorder.state!=='inactive'){voiceRecorder.stop();return}voiceActive=false;if(voiceRecognition){try{voiceRecognition.stop()}catch{}}setVoiceUi(false,voiceDraft?'Erkannten Text prüfen und senden …':'Schreibe eine Nachricht an LogicX…')}
async function transcribeRecordedAudio(blob,mimeType){try{if(!blob||blob.size<1200){input.placeholder='Keine klare Sprache aufgenommen. Bitte erneut versuchen.';return}if(blob.size>8*1024*1024){input.placeholder='Aufnahme zu lang. Bitte in kürzere Abschnitte sprechen.';return}input.placeholder='Sprache wird in Text umgewandelt …';const reader=new FileReader();const base64=await new Promise((resolve,reject)=>{reader.onerror=()=>reject(new Error('Audio konnte nicht gelesen werden.'));reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.readAsDataURL(blob)});const response=await fetch('/api/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({audio:base64,mimeType})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Transkription fehlgeschlagen');const text=String(data.text||'').trim();if(!text)throw new Error('Keine Sprache erkannt. Bitte näher am Mikrofon sprechen.');voiceDraft=text;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));input.setSelectionRange(input.value.length,input.value.length);input.placeholder='Erkannten Text prüfen und senden …'}catch(error){input.placeholder=error.message||'Sprache konnte nicht umgewandelt werden.'}finally{voiceRecorder=null;voiceRecorderChunks=[];setVoiceUi(false,input.value.trim()?'Erkannten Text prüfen und senden …':'Schreibe eine Nachricht an LogicX…')}}
function startRecorderFallback(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){input.placeholder='Mikrofonaufnahme wird von diesem Browser nicht unterstützt. Bitte Mikrofonzugriff erlauben oder Chrome verwenden.';return}navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{const mimeType=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4'].find(type=>MediaRecorder.isTypeSupported(type))||'';try{voiceRecorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream)}catch{stream.getTracks().forEach(track=>track.stop());input.placeholder='Audioaufnahme wird von diesem Browser nicht unterstützt.';return}voiceRecorderChunks=[];voiceRecorder.ondataavailable=event=>{if(event.data?.size)voiceRecorderChunks.push(event.data)};voiceRecorder.onerror=()=>{stream.getTracks().forEach(track=>track.stop());voiceRecorder=null;setVoiceUi(false,'Audioaufnahme fehlgeschlagen. Bitte erneut versuchen.')};voiceRecorder.onstop=()=>{const blob=new Blob(voiceRecorderChunks,{type:voiceRecorder.mimeType||mimeType||'audio/webm'});stream.getTracks().forEach(track=>track.stop());transcribeRecordedAudio(blob,blob.type)};voiceRecorder.start(500);setVoiceUi(true,'Ich höre zu – tippe erneut auf das Mikrofon, wenn du fertig bist …')}).catch(error=>{setVoiceUi(false,error.name==='NotAllowedError'?'Mikrofonzugriff erlauben und erneut tippen.':'Mikrofon konnte nicht gestartet werden.')})}
function startVoice(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){startRecorderFallback();return}voiceWanted=true;voiceRecognition=new SR();voiceRecognition.lang='de-DE';voiceRecognition.continuous=true;voiceRecognition.interimResults=true;voiceRecognition.maxAlternatives=1;
voiceRecognition.onstart=()=>setVoiceUi(true,'Ich höre zu – sprich jetzt …');
voiceRecognition.onresult=event=>{let text='';for(let i=0;i<event.results.length;i++){const transcript=event.results[i]?.[0]?.transcript||'';if(transcript)text+=(text?' ':'')+transcript.trim()}if(text){voiceDraft=text;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));input.setSelectionRange(input.value.length,input.value.length)}};
voiceRecognition.onerror=event=>{if(event.error==='not-allowed'||event.error==='service-not-allowed'){voiceWanted=false;setVoiceUi(false,'Mikrofonzugriff erlauben und erneut tippen.')}else if(event.error==='audio-capture'){voiceWanted=false;setVoiceUi(false,'Kein Mikrofon gefunden oder Mikrofon bereits belegt.')}else if(event.error==='language-not-supported'){voiceWanted=false;setVoiceUi(false,'Deutsch wird von der Spracherkennung nicht unterstützt.')}else if(event.error==='no-speech'){input.placeholder='Keine Sprache erkannt – sprich etwas lauter oder näher am Mikrofon.'}};
voiceRecognition.onend=()=>{voiceActive=false;voiceButton.classList.remove('recording');if(voiceWanted){input.placeholder='Verbindung zur Spracherkennung wird erneuert …';voiceRestartTimer=setTimeout(()=>{if(!voiceWanted)return;try{voiceRecognition.start()}catch{voiceWanted=false;setVoiceUi(false,'Spracherkennung wurde beendet. Tippe erneut auf das Mikrofon.')}},350);return}setVoiceUi(false,input.value.trim()?'Erkannten Text prüfen und senden …':'Schreibe eine Nachricht an LogicX…')};
try{voiceRecognition.start()}catch{voiceWanted=false;startRecorderFallback()}}
voiceButton.addEventListener('click',openVoice);


input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,160)+'px'});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&settings.enterToSend!==false){e.preventDefault();submit()}});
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
function renderProjects(){
 const list=$('#projectsList');list.innerHTML='';
 const sorted=[...projects].sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
 if(!sorted.length){const empty=document.createElement('div');empty.className='project-empty';empty.textContent='Noch keine Projekte. Erstelle zum Beispiel „Business-Idee“ und sammle dort alle passenden Chats.';list.append(empty);return}
 sorted.forEach(project=>{
  const card=document.createElement('div');card.className='project-card';
  const symbol=document.createElement('div');symbol.className='project-symbol';symbol.textContent='▣';
  const open=document.createElement('button');open.type='button';open.className='project-open';
  const title=document.createElement('strong');title.textContent=project.name;
  const count=document.createElement('small');const n=chats.filter(chat=>chat.projectId===project.id).length;count.textContent=n+' '+(n===1?'Chat':'Chats')+' · Projekt öffnen';
  open.append(title,count);open.addEventListener('click',()=>showProject(project.id));
  const arrow=document.createElement('span');arrow.className='project-arrow';arrow.textContent='›';
  card.append(symbol,open,arrow);list.append(card);
 });
}
function showProject(projectId){
 const project=projectFor(projectId);if(!project)return;
 activeProjectId=projectId;$('#projectsOverview').hidden=true;$('#projectDetail').hidden=false;$('#projectDetailTitle').textContent=project.name;
 const list=$('#projectChatList');list.innerHTML='';
 const items=chats.filter(chat=>chat.projectId===projectId).sort((a,b)=>(b.updated||0)-(a.updated||0));
 if(!items.length){const empty=document.createElement('div');empty.className='project-empty';empty.textContent='Hier ist noch kein Chat. Starte den ersten Chat in diesem Projekt.';list.append(empty)}
 items.forEach(chat=>{const button=document.createElement('button');button.type='button';button.className='project-chat';const title=document.createElement('span');title.textContent=chat.title||'Neuer Chat';const meta=document.createElement('small');meta.textContent=(chat.messages?.length||0)+' Nachrichten';button.append(title,meta);button.addEventListener('click',()=>{closeProjects();openChat(chat.id)});list.append(button)});
}
function openProjects(){if(innerWidth<=720)setDrawer(false);activeProjectId=null;$('#projectsOverview').hidden=false;$('#projectDetail').hidden=true;$('#projectNameInput').value='';renderProjects();$('#projectsBackdrop').classList.add('open')}
function closeProjects(){$('#projectsBackdrop').classList.remove('open')}
$('#navProjects').addEventListener('click',openProjects);
$('#closeProjects').addEventListener('click',closeProjects);
$('#projectsBackdrop').addEventListener('click',event=>{if(event.target.id==='projectsBackdrop')closeProjects()});
$('#createProjectButton').addEventListener('click',()=>{
 const name=$('#projectNameInput').value.trim().slice(0,48);if(!name){$('#projectNameInput').focus();return}
 const project={id:makeId(),name,created:Date.now(),updated:Date.now()};projects.push(project);saveProjects();$('#projectNameInput').value='';showProject(project.id);renderProjects();
});
$('#projectNameInput').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('#createProjectButton').click()}});
$('#projectBack').addEventListener('click',()=>{activeProjectId=null;$('#projectsOverview').hidden=false;$('#projectDetail').hidden=true;renderProjects()});
$('#projectNewChat').addEventListener('click',()=>{const id=activeProjectId;closeProjects();createChat(id)});
$('#renameProject').addEventListener('click',()=>{
 const project=projectFor(activeProjectId);if(!project)return;const name=prompt('Neuer Projektname:',project.name);if(name?.trim()){project.name=name.trim().slice(0,48);project.updated=Date.now();saveProjects();showProject(project.id);renderProjects()}
});
$('#deleteProject').addEventListener('click',()=>{
 const project=projectFor(activeProjectId);if(!project)return;
 if(!confirm('Projekt „'+project.name+'“ löschen? Die zugehörigen Chats bleiben erhalten und werden aus dem Projekt gelöst.'))return;
 projects=projects.filter(item=>item.id!==project.id);chats.forEach(chat=>{if(chat.projectId===project.id)chat.projectId=null});saveProjects();persist();activeProjectId=null;$('#projectsOverview').hidden=false;$('#projectDetail').hidden=true;renderProjects();render()
});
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
function showSettings(){
 $('#displayName').value=settings.name||'Mein Account';$('#brightnessRange').value=settings.brightness??50;$('#fontScaleRange').value=settings.fontScale??50;$('#wallpaperChoice').value=settings.wallpaper||'nebula';
 $('#reduceMotion').checked=!!settings.reduceMotion;$('#compactMode').checked=!!settings.compactMode;$('#enterToSend').checked=settings.enterToSend!==false;$('#spaceBackground').checked=settings.spaceBackground!==false;$('#showHistory').checked=settings.showHistory!==false;
 $('#brightnessValue').textContent=($('#brightnessRange').value)+' %';$('#fontScaleValue').textContent=($('#fontScaleRange').value)+' %';
 document.querySelectorAll('.colorpick').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.color===(settings.color||'#48a9ff'))));
 document.querySelectorAll('.theme-choice').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===(settings.theme||'blue'))));
 $('#settingsBackdrop').classList.add('open');
}
function closeSettings(){$('#settingsBackdrop').classList.remove('open')}
function openAccount(){if(!signedIn){$('#loginBackdrop').classList.add('open');$('#loginName').value=settings.name||'';return}$('#accountBackdrop').classList.add('open');$('#accountSessionNote').textContent='Angemeldet als '+(settings.name||'Mein Account')+' · nur lokal auf diesem Gerät.'}
$('#profileButton').addEventListener('click',openAccount);$('#profileButton').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAccount()}});$('#closeSettings').addEventListener('click',closeSettings);$('#settingsBackdrop').addEventListener('click',e=>{if(e.target.id==='settingsBackdrop')closeSettings()});
document.querySelectorAll('.colorpick').forEach(button=>button.addEventListener('click',()=>{
 settings.color=button.dataset.color;document.querySelectorAll('.colorpick').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));document.documentElement.style.setProperty('--blue',settings.color)
}));
document.querySelectorAll('.theme-choice').forEach(button=>button.addEventListener('click',()=>{
 settings.theme=button.dataset.themeChoice;document.querySelectorAll('.theme-choice').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));applySettings();saveSettings()
}));
$('#showMoreThemes').addEventListener('click',()=>{
 const grid=$('#themeOptions'),button=$('#showMoreThemes');const expanded=grid.classList.toggle('show-all');
 button.textContent=expanded?'Weniger anzeigen ↑':'Mehr Designs anzeigen ↓';button.setAttribute('aria-expanded',String(expanded))
});
$('#brightnessRange').addEventListener('input',event=>{settings.brightness=Number(event.target.value);$('#brightnessValue').textContent=settings.brightness+' %';applySettings()});
$('#fontScaleRange').addEventListener('input',event=>{settings.fontScale=Number(event.target.value);$('#fontScaleValue').textContent=settings.fontScale+' %';applySettings()});
$('#reduceMotion').addEventListener('change',event=>{settings.reduceMotion=event.target.checked;applySettings()});
$('#compactMode').addEventListener('change',event=>{settings.compactMode=event.target.checked;applySettings()});
$('#enterToSend').addEventListener('change',event=>{settings.enterToSend=event.target.checked;saveSettings()});
$('#spaceBackground').addEventListener('change',event=>{settings.spaceBackground=event.target.checked;applySettings();saveSettings()});
$('#showHistory').addEventListener('change',event=>{settings.showHistory=event.target.checked;applySettings();saveSettings()});
$('#wallpaperChoice').addEventListener('change',event=>{settings.wallpaper=event.target.value;applySettings();saveSettings()});
$('#navCustomize').addEventListener('click',()=>{if(innerWidth<=720)setDrawer(false);showSettings();document.querySelector('.settings-modal').scrollTo({top:document.querySelector('.settings-modal').scrollHeight,behavior:'smooth'})});
$('#navPlanner').addEventListener('click',()=>{if(innerWidth<=720)setDrawer(false);input.value='Hilf mir, einen übersichtlichen Plan mit Prioritäten, Zeitblöcken und Pausen zu erstellen: ';input.focus();input.dispatchEvent(new Event('input'))});
$('#navCards').addEventListener('click',()=>{if(innerWidth<=720)setDrawer(false);input.value='Erstelle eine kompakte, gut strukturierte Lern- oder Infokarte mit Titel, Stichpunkten, Merksatz und Beispiel zu: ';input.focus();input.dispatchEvent(new Event('input'))});
$('#saveSettings').addEventListener('click',()=>{settings.name=$('#displayName').value.trim().slice(0,32)||'Mein Account';saveSettings();applySettings();closeSettings()});
$('#navMore').addEventListener('click',()=>{const menu=$('#moreMenu'),open=menu.hidden;menu.hidden=!open;$('#navMore').setAttribute('aria-expanded',String(open))});
$('#navFocus').addEventListener('click',()=>{const enabled=document.body.classList.toggle('focus-mode');$('#navFocus').setAttribute('aria-pressed',String(enabled));$('#navFocus').innerHTML=enabled?'<span class="ico">◉</span>Fokusmodus beenden':'<span class="ico">◉</span>Fokusmodus';$('#moreMenu').hidden=true;$('#navMore').setAttribute('aria-expanded','false');if(innerWidth<=720)setDrawer(false)});
$('#navIdeas').addEventListener('click',()=>{if(!current())createChat();if(current()?.messages?.length)createChat();input.value='Hilf mir, Ideen zu sammeln und daraus einen konkreten, realistischen nächsten Schritt zu machen. Stelle bei Bedarf kurze Rückfragen und sortiere die Ideen anschließend nach Umsetzbarkeit: ';input.focus();$('#moreMenu').hidden=true;$('#navMore').setAttribute('aria-expanded','false');if(innerWidth<=720)setDrawer(false);input.dispatchEvent(new Event('input'))});
$('#closeAccount').addEventListener('click',()=>$('#accountBackdrop').classList.remove('open'));$('#accountDone').addEventListener('click',()=>$('#accountBackdrop').classList.remove('open'));
function openProfileWindow(){ $('#profileBackdrop').classList.add('open');$('#profileWindowName').value=settings.name||'Mein Account';$('#profileWindowAvatar').textContent=(settings.name||'L').slice(0,1).toUpperCase() }
function openPreferencesWindow(){ $('#preferencesBackdrop').classList.add('open');$('#prefReduceMotion').checked=!!settings.reduceMotion;$('#prefCompactMode').checked=!!settings.compactMode;$('#prefEnterToSend').checked=settings.enterToSend!==false;$('#prefSpaceBackground').checked=settings.spaceBackground!==false;$('#prefShowHistory').checked=settings.showHistory!==false }
function closeWindow(id){$('#'+id).classList.remove('open')}
$('#accountProfile').addEventListener('click',()=>{$('#accountBackdrop').classList.remove('open');openProfileWindow()});
$('#accountPersonalize').addEventListener('click',()=>{$('#accountBackdrop').classList.remove('open');showSettings();$('#settingsTitle').textContent='Personalisierung';$('#settingsBackdrop').querySelector('.modal-head p').textContent='Farben, Designs und Hintergrundmotive für deine LogicX-Oberfläche.'});
$('#accountSettings').addEventListener('click',()=>{$('#accountBackdrop').classList.remove('open');openPreferencesWindow()});
$('#accountHelp').addEventListener('click',()=>{$('#accountBackdrop').classList.remove('open');$('#helpBackdrop').classList.add('open')});
$('#saveProfileWindow').addEventListener('click',()=>{const name=$('#profileWindowName').value.trim().slice(0,32);if(!name){$('#profileWindowName').focus();return}settings.name=name;saveSettings();applySettings();closeWindow('profileBackdrop')});
$('#savePreferences').addEventListener('click',()=>{settings.reduceMotion=$('#prefReduceMotion').checked;settings.compactMode=$('#prefCompactMode').checked;settings.enterToSend=$('#prefEnterToSend').checked;settings.spaceBackground=$('#prefSpaceBackground').checked;settings.showHistory=$('#prefShowHistory').checked;saveSettings();applySettings();closeWindow('preferencesBackdrop')});
['closeProfileWindow','cancelProfileWindow'].forEach(id=>$('#'+id).addEventListener('click',()=>closeWindow('profileBackdrop')));
$('#closePreferences').addEventListener('click',()=>closeWindow('preferencesBackdrop'));$('#closeHelp').addEventListener('click',()=>closeWindow('helpBackdrop'));
$('#signOutButton').addEventListener('click',()=>{signedIn=false;localStorage.setItem('logicx-local-session','signed-out');$('#accountBackdrop').classList.remove('open');applySettings();updateAuthUI()});
$('#cancelLogin').addEventListener('click',()=>$('#loginBackdrop').classList.remove('open'));
$('#confirmLogin').addEventListener('click',()=>{const name=$('#loginName').value.trim().slice(0,32);if(!name){$('#loginName').focus();return}settings.name=name;signedIn=true;localStorage.setItem('logicx-local-session','signed-in');saveSettings();applySettings();$('#loginBackdrop').classList.remove('open');updateAuthUI()});
function updateAuthUI(){input.disabled=!signedIn;send.disabled=!signedIn||busy;attachButton.disabled=!signedIn||busy;voiceButton.disabled=!signedIn||busy;input.placeholder=signedIn?'Schreibe eine Nachricht an LogicX…':'Melde dich lokal an, um LogicX zu nutzen.';if(!signedIn){pendingAttachments.forEach(f=>{if(f.previewUrl)URL.revokeObjectURL(f.previewUrl)});pendingAttachments=[];renderAttachmentPreview();setAttachmentError('Bitte melde dich an, um Bilder hochzuladen oder Fragen zu stellen.')}}
updateAuthUI();
$('#clearHistory').addEventListener('click',()=>{
 if(!confirm('Möchtest du wirklich alle lokal gespeicherten Chats auf diesem Gerät löschen?'))return;
 chats=[];currentId=null;persist();render();closeSettings()
});
function applySettings(){
 const name=settings.name||'Mein Account';$('#profileName').textContent=signedIn?name:'Abgemeldet';$('#profileSub').textContent=signedIn?'Profil & Einstellungen':'Zum Anmelden klicken';$('#userAvatar').innerHTML=signedIn?'<svg viewBox="0 0 64 64" aria-label="LXG"><defs><linearGradient id="lxgAvatar" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b9e8ff"/><stop offset=".48" stop-color="#4c9dff"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs><path d="M13 13v38h23M16 14l32 36M48 14 16 50M34 14v36h17" fill="none" stroke="url(#lxgAvatar)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/></svg>':'?';$('#profileButton').classList.toggle('signed-out',!signedIn);
 document.documentElement.style.setProperty('--blue',settings.color||'#48a9ff');
 document.documentElement.style.setProperty('--app-brightness',String(70+(settings.brightness??50)*0.6));
 document.documentElement.style.setProperty('--app-font-scale',String(0.8+(settings.fontScale??50)*0.004));
 const theme=['blue','light','graphite','ruby','violet','emerald','sunset','pink','babyblue','lavender','ice','midnight','sky','lilac'].includes(settings.theme)?settings.theme:'blue';
 document.body.dataset.theme=theme;document.body.dataset.wallpaper=settings.wallpaper||'nebula';document.body.classList.toggle('reduce-motion',!!settings.reduceMotion);document.body.classList.toggle('no-space',settings.spaceBackground===false);
 document.querySelector('.shell').classList.toggle('compact',!!settings.compactMode);document.querySelector('.sidebar').classList.toggle('hide-history',settings.showHistory===false);
 document.querySelectorAll('.theme-choice').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));
 document.querySelectorAll('.colorpick').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.color===(settings.color||'#48a9ff'))));
}
applySettings();
createChat();
check();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));