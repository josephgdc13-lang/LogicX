const $=s=>document.querySelector(s);
const sidebar=$('#sidebar'),drawerScrim=$('#drawerScrim');
if(innerWidth<=720)sidebar.classList.add('collapsed');
const form=$('#form'),input=$('#prompt'),send=$('#send'),messagesEl=$('#messages'),welcome=$('#welcome'),scrollEl=$('#messagesScroll'),statusEl=$('#status'),historyEl=$('#history');
const fileInput=$('#fileInput'),attachButton=$('#attachButton'),attachmentPreview=$('#attachmentPreview'),attachmentError=$('#attachmentError');
const addButton=$('#addButton'),addMenu=$('#composerAddMenu');
const micButton=$('#micButton'),voiceFeedback=$('#voiceFeedback');
const STORE='logicx-conversations-v2',SETTINGS='logicx-settings-v1',PROJECTS='logicx-projects-v1';
let chats=[];let projects=[];let currentId=null;let activeProjectId=null;let busy=false;let pendingAttachments=[];
let voiceState='idle',recorder=null,recorderStream=null,recorderChunks=[],recordingTimer=null,voiceStatusTimer=null,voiceError='';
let speechRecognition=null,voiceStopResolver=null,voiceStopTimer=null,speechBaseBefore='',speechBaseAfter='',speechCommitted='',speechCurrent='',speechProcessedResultIndex=0,voiceStopRequested=false,speechPaintFrame=0,speechPendingText='',lastVoiceResizeAt=0;
let settings={name:'Mein Account',color:'#48a9ff',theme:'blue',brightness:50,fontScale:50,reduceMotion:false,compactMode:false,enterToSend:true,spaceBackground:true,showHistory:true};
const signedIn=true;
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
  b.textContent=String(m.content||'').replace(/^([ \\t]*)\\*([ \\t]+)/gm,'$1- ').replace(/^([ \\t]*)(?:\\(\\d+\\)|\\d+[.)])([ \\t]+)/gm,'$1- ');
  wrap.append(b);
  if(m.attachments?.length){const files=document.createElement('div');files.className='msg-files';m.attachments.forEach(file=>{const chip=document.createElement('span');chip.className='msg-file';chip.textContent=iconForKind(file.kind)+'  '+file.name;files.append(chip)});wrap.append(files)}
  if(m.sources?.length){
   const src=document.createElement('div');src.className='sources';
   const label=document.createElement('span');label.className='sources-label';label.textContent='Quellen';src.append(label);
   m.sources.forEach(s=>{
    if(s.url){
     const a=document.createElement('a');a.className='source-link';a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
     a.textContent=s.domain||s.title||s.url;
     a.title=[s.title,s.seen,s.provider].filter(Boolean).join(' · ');
     a.setAttribute('aria-label','Quelle öffnen: '+(s.title||s.domain||s.url));
     src.append(a);
    }else{
     const note=document.createElement('span');note.className='source-note';note.textContent=s.title||'Keine externen Quellen gefunden';src.append(note);
    }
   });
   if(m.sources.length>2){const more=document.createElement('button');more.type='button';more.className='source-more';more.textContent='… +'+(m.sources.length-2);more.setAttribute('aria-expanded','false');more.addEventListener('click',()=>{const expanded=src.classList.toggle('expanded');more.textContent=expanded?'Weniger':'… +'+(m.sources.length-2);more.setAttribute('aria-expanded',String(expanded))});src.append(more)}
   wrap.append(src);
  }
  if(m.role==='assistant'&&Number.isFinite(m.durationMs)){const timing=document.createElement('div');timing.className='response-time';timing.textContent='Antwortzeit · '+formatDuration(m.durationMs);wrap.append(timing)}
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
function createChat(projectId=activeProjectId,focusInput=true){const existing=current();if(existing&&existing.messages.length===0&&(existing.projectId||null)===(projectId||null)){activeProjectId=projectId||null;render();if(focusInput&&innerWidth>720)input.focus();if(innerWidth<=720)setDrawer(false);return existing}const id=makeId();const chat={id,title:'Neuer Chat',messages:[],updated:Date.now(),projectId:projectId||null};chats.push(chat);currentId=id;activeProjectId=projectId||null;persist();render();if(focusInput&&innerWidth>720)input.focus();if(innerWidth<=720)setDrawer(false);return chat}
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
 let value=(text??input.value).trim();
 if(busy||voiceState!=='idle')return;
 if(!value&&!pendingAttachments.length)return;
 const attachmentsToSend=pendingAttachments.map(({previewUrl,...file})=>file);
 const attachmentMeta=attachmentsToSend.map(file=>({name:file.name,kind:file.kind,size:file.size}));
 if(!value)value='Bitte analysiere die angehängten Dateien.';
 if(!currentId)createChat(activeProjectId);
 add('user',value,[],attachmentMeta);
 pendingAttachments.forEach(file=>{if(file.previewUrl)URL.revokeObjectURL(file.previewUrl)});
 pendingAttachments=[];renderAttachmentPreview();setAttachmentError();
 input.value='';input.style.height='auto';busy=true;send.disabled=true;attachButton.disabled=true;updateVoiceUI();
 const started=performance.now();
 const typing=document.createElement('div');typing.className='typing';
 const pulse=document.createElement('i');pulse.className='typing-pulse';
 const label=document.createElement('span');label.textContent='Denke nach';
 typing.append(pulse,label);messagesEl.append(typing);scrollEl.hidden=false;scrollEl.scrollTop=scrollEl.scrollHeight;
 const controller=new AbortController();
 const timeoutId=window.setTimeout(()=>controller.abort(),120000);
 try{
  const response=await fetch('/api/chat',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({messages:current().messages.map(m=>({role:m.role,content:m.content})),attachments:attachmentsToSend}),
   signal:controller.signal
  });
  const data=await response.json().catch(()=>({error:'Der Server hat keine gültige Antwort zurückgegeben (HTTP '+response.status+').'}));
  const duration=Math.round(performance.now()-started);typing.remove();
  if(!response.ok)throw new Error(data.error||'Die Anfrage ist fehlgeschlagen (HTTP '+response.status+').');
  if(typeof data.content!=='string'||!data.content.trim())throw new Error('LogicX hat eine leere Antwort erhalten. Bitte versuche es erneut.');
  add('assistant',data.content,Array.isArray(data.sources)?data.sources:[],[],duration);
 }catch(error){
  typing.remove();
  const message=error?.name==='AbortError'
   ? 'Die Anfrage hat zu lange gedauert. Der kostenlose Server wacht möglicherweise gerade auf. Bitte versuche es noch einmal.'
   : error instanceof TypeError
    ? 'LogicX konnte den Server nicht erreichen. Prüfe bitte die Internetverbindung und öffne die App erneut.'
    : (error?.message||'Die Antwort konnte nicht geladen werden.');
  add('assistant','Entschuldigung – '+message,[],[],Math.round(performance.now()-started));
 }finally{
  window.clearTimeout(timeoutId);
  busy=false;send.disabled=false;attachButton.disabled=false;updateVoiceUI();if(innerWidth>720)input.focus();
 }
}

function setVoiceFeedback(message='',clearAfter=0){
 if(voiceStatusTimer){window.clearTimeout(voiceStatusTimer);voiceStatusTimer=null}
 voiceFeedback.textContent=message;
 voiceFeedback.hidden=!message;
 if(message&&clearAfter)voiceStatusTimer=window.setTimeout(()=>setVoiceFeedback(''),clearAfter);
}
function updateVoiceUI(){
 const recording=voiceState==='recording'||voiceState==='stopping';
 micButton.classList.toggle('recording',recording);
 micButton.setAttribute('aria-pressed',String(recording));
 micButton.disabled=busy||voiceState!=='idle';
 micButton.title=recording?'Diktat läuft · Senden beendet die Aufnahme':'Sprache aufnehmen';
 micButton.setAttribute('aria-label',recording?'Diktat läuft':'Sprache aufnehmen');
 send.disabled=busy||voiceState==='requesting'||voiceState==='transcribing'||voiceState==='stopping';
}
function releaseVoiceStream(){
 if(recordingTimer){window.clearTimeout(recordingTimer);recordingTimer=null}
 if(recorderStream){recorderStream.getTracks().forEach(track=>track.stop());recorderStream=null}
}
function resizePrompt(){
 input.style.height='auto';
 input.style.height=Math.min(input.scrollHeight,160)+'px';
}
function flushVoiceTextUI(){
 if(speechPaintFrame){cancelAnimationFrame(speechPaintFrame);speechPaintFrame=0}
 const next=speechPendingText;
 if(input.value===next)return;
 input.value=next;
 const now=Date.now();
 if(now-lastVoiceResizeAt>220){resizePrompt();lastVoiceResizeAt=now}
 if(document.activeElement===input){
  const cursor=Math.max(speechBaseBefore.length,next.length-speechBaseAfter.length);
  input.setSelectionRange(cursor,cursor);
 }
}
function setVoiceText(text){
 speechPendingText=speechBaseBefore+text+speechBaseAfter;
 if(speechPaintFrame)return;
 speechPaintFrame=requestAnimationFrame(flushVoiceTextUI);
}
function completeVoiceStop(success=true,message=''){
 flushVoiceTextUI();
 if(voiceStopTimer){window.clearTimeout(voiceStopTimer);voiceStopTimer=null}
 if(recordingTimer){window.clearTimeout(recordingTimer);recordingTimer=null}
 voiceState='idle';voiceStopRequested=false;
 speechRecognition=null;recorder=null;
 updateVoiceUI();
 if(message)setVoiceFeedback(message,success?2400:0);
 const resolve=voiceStopResolver;voiceStopResolver=null;
 if(resolve)resolve(success);
}
function appendVoiceText(transcript){
 const value=String(transcript||'').trim();
 if(!value)return;
 const start=Number.isInteger(input.selectionStart)?input.selectionStart:input.value.length;
 const end=Number.isInteger(input.selectionEnd)?input.selectionEnd:start;
 const before=input.value.slice(0,start),after=input.value.slice(end);
 const insertion=(before&&!/\s$/.test(before)?' ':'')+value+(after&&!/^\s/.test(after)?' ':'');
 input.value=before+insertion+after;
 input.dispatchEvent(new Event('input',{bubbles:true}));
 const cursor=before.length+insertion.length;
 input.setSelectionRange(cursor,cursor);
}
async function startVoiceRecording(){
 if(busy||voiceState!=='idle')return;
 speechBaseBefore=input.value.slice(0,Number.isInteger(input.selectionStart)?input.selectionStart:input.value.length);
 speechBaseAfter=input.value.slice(Number.isInteger(input.selectionEnd)?input.selectionEnd:speechBaseBefore.length);
 speechCommitted='';speechCurrent='';speechProcessedResultIndex=0;speechPendingText=input.value;voiceStopRequested=false;voiceError='';
 voiceState='requesting';updateVoiceUI();setVoiceFeedback('Mikrofon wird geöffnet …');
 const SpeechRecognitionClass=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(SpeechRecognitionClass){
  try{
   const recognition=new SpeechRecognitionClass();
   speechRecognition=recognition;
   recognition.lang='de-DE';recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=1;
   // Nutze lokale Erkennung, wenn das deutsche Diktat-Sprachpaket bereits bereitsteht.
   if(typeof SpeechRecognitionClass.available==='function'&&'processLocally' in recognition){
    try{
     const availability=await Promise.race([
      SpeechRecognitionClass.available({langs:['de-DE'],processLocally:true,quality:'dictation'}),
      new Promise(resolve=>window.setTimeout(()=>resolve('check-timeout'),250))
     ]);
     recognition.processLocally=availability==='available';
    }catch{recognition.processLocally=false}
   }
   speechProcessedResultIndex=0;speechCurrent='';
   recognition.onstart=()=>{
    if(voiceState==='requesting')voiceState='recording';
    speechProcessedResultIndex=0;speechCurrent='';
    updateVoiceUI();
    setVoiceFeedback(recognition.processLocally
     ?'Schnelle lokale Erkennung aktiv · Sprich einfach los. Senden beendet das Diktat.'
     :'Sprich einfach los – dein Text erscheint live. Senden beendet das Diktat.');
   };
   recognition.onresult=event=>{
    let interimText='';
    const firstResult=Math.max(event.resultIndex||0,speechProcessedResultIndex);
    for(let i=firstResult;i<event.results.length;i++){
     const result=event.results[i],part=String(result?.[0]?.transcript||'').trim();
     if(!part)continue;
     if(result.isFinal){
      speechCommitted+=(speechCommitted&&!/\\s$/.test(speechCommitted)?' ':'')+part;
      speechProcessedResultIndex=i+1;
     }else{
      interimText=part;
     }
    }
    speechCurrent=interimText;
    setVoiceText(speechCommitted+(speechCurrent?(speechCommitted?' ':'')+speechCurrent:''));
   };
   recognition.onerror=event=>{
    if(event.error==='no-speech'||event.error==='aborted')return;
    voiceError=event.error==='not-allowed'||event.error==='service-not-allowed'
     ?'Mikrofonzugriff wurde nicht erlaubt. Bitte erlaube den Mikrofonzugriff im Browser.'
     :event.error==='network'
      ?'Die Live-Spracherkennung hat keine Verbindung. Bitte prüfe deine Internetverbindung.'
      :'Die Live-Spracherkennung ist fehlgeschlagen.';
    voiceStopRequested=true;
    try{recognition.abort()}catch{}
   };
   recognition.onend=()=>{
    if(voiceStopRequested||voiceError||voiceState!=='recording'){
     const success=!voiceError;
     completeVoiceStop(success,voiceError||'Diktat beendet. Du kannst den Text vor dem Senden bearbeiten.');
     return;
    }
    if(speechCurrent){
     speechCommitted+=(speechCommitted&&!/\\s$/.test(speechCommitted)?' ':'')+speechCurrent;
     speechCurrent='';
    }
    flushVoiceTextUI();
    window.setTimeout(()=>{
     if(voiceState!=='recording'||voiceStopRequested)return;
     try{recognition.start()}catch{
      voiceError='Die Live-Spracherkennung wurde vom Browser beendet. Tippe auf Senden, um den bisherigen Text zu verwenden.';
      voiceStopRequested=true;
      completeVoiceStop(false,voiceError);
     }
    },180);
   };
   recognition.start();
   return;
  }catch(error){
   speechRecognition=null;
   if(error?.name==='NotAllowedError'||error?.name==='SecurityError'){
    voiceState='idle';updateVoiceUI();setVoiceFeedback('Mikrofonzugriff wurde nicht erlaubt. Bitte erlaube den Zugriff im Browser.');return;
   }
   // Browser ohne nutzbare Live-Spracherkennung verwenden die Audio-Transkription als Rückfall.
  }
 }
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  voiceState='idle';updateVoiceUI();
  setVoiceFeedback('Dieser Browser unterstützt kein Live-Diktat und keine Audioaufnahme. Bitte nutze einen aktuellen Browser.');
  return;
 }
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  recorderStream=stream;recorderChunks=[];
  const candidates=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm','audio/ogg'];
  const selectedType=typeof MediaRecorder.isTypeSupported==='function'?candidates.find(type=>MediaRecorder.isTypeSupported(type)):'';
  const options={audioBitsPerSecond:64000};if(selectedType)options.mimeType=selectedType;
  const activeRecorder=new MediaRecorder(stream,options);recorder=activeRecorder;
  activeRecorder.ondataavailable=event=>{if(event.data&&event.data.size)recorderChunks.push(event.data)};
  activeRecorder.onerror=()=>{
   voiceError='Die Aufnahme ist fehlgeschlagen. Bitte versuche es erneut.';
   if(activeRecorder.state!=='inactive')activeRecorder.stop();
  };
  activeRecorder.onstop=()=>{void finishVoiceRecording(activeRecorder)};
  activeRecorder.start(250);voiceState='recording';updateVoiceUI();
  setVoiceFeedback('Aufnahme läuft. Live-Text ist in diesem Browser nicht verfügbar; beim Tippen auf Senden wird transkribiert.');
  recordingTimer=window.setTimeout(()=>stopVoiceForSubmit(),60_000);
 }catch(error){
  releaseVoiceStream();recorder=null;recorderChunks=[];voiceState='idle';updateVoiceUI();
  const message=error?.name==='NotAllowedError'||error?.name==='PermissionDeniedError'
   ?'Mikrofonzugriff wurde nicht erlaubt. Bitte erlaube den Zugriff im Browser.'
   :'Das Mikrofon konnte nicht gestartet werden. Prüfe, ob es verfügbar ist.';
  setVoiceFeedback(message);
 }
}
function stopVoiceForSubmit(){
 if(voiceState!=='recording')return Promise.resolve(voiceState==='idle');
 if(speechRecognition){
  const recognition=speechRecognition;
  voiceStopRequested=true;voiceState='stopping';updateVoiceUI();
  setVoiceFeedback('Diktat wird beendet …');
  return new Promise(resolve=>{
   voiceStopResolver=resolve;
   voiceStopTimer=window.setTimeout(()=>{
    try{recognition.abort()}catch{}
    completeVoiceStop(!voiceError,voiceError||'Diktat beendet.');
   },4000);
   try{recognition.stop()}catch{
    completeVoiceStop(!voiceError,voiceError||'Diktat beendet.');
   }
  });
 }
 if(recorder&&recorder.state!=='inactive'){
  voiceState='transcribing';updateVoiceUI();setVoiceFeedback('Aufnahme wird in Text umgewandelt …');
  return new Promise(resolve=>{
   voiceStopResolver=resolve;
   try{recorder.stop()}catch{
    releaseVoiceStream();recorderChunks=[];completeVoiceStop(false,'Die Aufnahme konnte nicht beendet werden.');
   }
  });
 }
 completeVoiceStop(false,'Die Aufnahme konnte nicht beendet werden.');
 return Promise.resolve(false);
}
async function finishVoiceRecording(activeRecorder){
 const chunks=recorderChunks;recorderChunks=[];const stream=recorderStream;recorderStream=null;
 if(recordingTimer){window.clearTimeout(recordingTimer);recordingTimer=null}
 if(stream)stream.getTracks().forEach(track=>track.stop());
 if(recorder===activeRecorder)recorder=null;
 let success=false,message='';
 try{
  if(voiceError)throw new Error(voiceError);
  const blob=new Blob(chunks,{type:activeRecorder.mimeType||'audio/webm'});
  if(!blob.size)throw new Error('Es wurde keine Sprache aufgenommen.');
  if(blob.size>7*1024*1024)throw new Error('Die Aufnahme ist zu groß. Bitte sprich etwas kürzer.');
  const mimeType=(blob.type||activeRecorder.mimeType||'').split(';')[0].toLowerCase();
  if(!['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'].includes(mimeType))throw new Error('Das Audioformat dieses Browsers wird nicht unterstützt.');
  const audio=await fileToBase64(blob);
  const response=await fetch('/api/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({audio,mimeType})});
  const data=await response.json().catch(()=>({error:'Die Spracherkennung hat keine gültige Antwort zurückgegeben.'}));
  if(!response.ok)throw new Error(data.error||'Die Sprache konnte nicht umgewandelt werden.');
  const transcript=typeof data.text==='string'?data.text.trim():'';
  if(!transcript)throw new Error('Es wurde kein verständlicher Text erkannt.');
  appendVoiceText(transcript);success=true;message='Text wurde eingefügt. Du kannst ihn jetzt senden.';
 }catch(error){message=error?.message||'Die Spracherkennung ist fehlgeschlagen.'}
 completeVoiceStop(success,message);
}
async function handleComposerSubmit(text){
 if(busy)return;
 if(voiceState==='recording'){
  const ready=await stopVoiceForSubmit();
  if(!ready)return;
 }
 if(voiceState!=='idle')return;
 return submit(text);
}
micButton.addEventListener('click',()=>{if(voiceState==='idle')void startVoiceRecording()});
updateVoiceUI();

form.addEventListener('submit',e=>{e.preventDefault();void handleComposerSubmit()});


input.addEventListener('input',resizePrompt);
function syncMobileVisualViewport(){
 if(innerWidth>720){
  document.documentElement.style.removeProperty('--logicx-viewport-height');
  document.documentElement.style.removeProperty('--logicx-viewport-top');
  return;
 }
 const viewport=window.visualViewport;
 const height=viewport?viewport.height:window.innerHeight;
 const top=viewport?viewport.offsetTop:0;
 document.documentElement.style.setProperty('--logicx-viewport-height',Math.max(240,Math.round(height))+'px');
 document.documentElement.style.setProperty('--logicx-viewport-top',Math.max(0,Math.round(top))+'px');
}
syncMobileVisualViewport();
window.addEventListener('resize',syncMobileVisualViewport,{passive:true});
window.addEventListener('orientationchange',syncMobileVisualViewport,{passive:true});
if(window.visualViewport){
 window.visualViewport.addEventListener('resize',syncMobileVisualViewport,{passive:true});
 window.visualViewport.addEventListener('scroll',syncMobileVisualViewport,{passive:true});
}

input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&settings.enterToSend!==false){e.preventDefault();void handleComposerSubmit()}});
document.querySelectorAll('.suggestions button').forEach(b=>b.addEventListener('click',()=>{
 if(b.dataset.action==='focus'){$('#navFocus').click();return}
 if(b.dataset.action==='ideas'){$('#navIdeas').click();return}
 submit(b.dataset.prompt||b.textContent.trim());
}));
function closeComposerAddMenu(){addMenu.hidden=true;addButton.setAttribute('aria-expanded','false')}
addButton.addEventListener('click',event=>{event.stopPropagation();const open=addMenu.hidden;addMenu.hidden=!open;addButton.setAttribute('aria-expanded',String(open))});
$('#addUpload').addEventListener('click',()=>{closeComposerAddMenu();fileInput.click()});
$('#addNewChat').addEventListener('click',()=>{closeComposerAddMenu();createChat()});

document.addEventListener('click',event=>{if(!addMenu.contains(event.target)&&event.target!==addButton)closeComposerAddMenu()});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeComposerAddMenu()});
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
function openAccount(){$('#accountBackdrop').classList.add('open');$('#accountSessionNote').textContent='Dein lokales Profil auf diesem Gerät. Eine Anmeldung ist nicht erforderlich.'}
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
$('#sidebarSettings').addEventListener('click',()=>{if(innerWidth<=720)setDrawer(false);showSettings()});
$('#themeToggle').addEventListener('click',()=>{
 const shell=document.querySelector('.shell');
 const day=shell.classList.toggle('day-mode');
 $('#themeToggle').innerHTML=day?'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>':'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.2 14.2A8.4 8.4 0 0 1 9.8 3.8a8.6 8.6 0 1 0 10.4 10.4Z" fill="currentColor"/></svg>';
 $('#themeToggle').setAttribute('aria-label',day?'Dunkle Darstellung':'Helle Darstellung');
});
$('#navFocus').addEventListener('click',()=>{const enabled=document.body.classList.toggle('focus-mode');$('#navFocus').setAttribute('aria-pressed',String(enabled));$('#navFocus .nav-caption').textContent=enabled?'Fokusmodus beenden':'Fokusmodus';$('#moreMenu').hidden=true;$('#navMore').setAttribute('aria-expanded','false');if(innerWidth<=720)setDrawer(false)});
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
function updateAuthUI(){input.disabled=busy;send.disabled=busy;attachButton.disabled=busy;addButton.disabled=busy;input.placeholder='Stelle deine Frage...';if(busy){addMenu.hidden=true;addButton.setAttribute('aria-expanded','false')}updateVoiceUI()}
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
if(chats.length){const lastChat=[...chats].sort((a,b)=>(b.updated||0)-(a.updated||0))[0];openChat(lastChat.id)}else{createChat(null,false)}
check();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));