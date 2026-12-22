const $=s=>document.querySelector(s);
const sidebar=$('#sidebar'),drawerScrim=$('#drawerScrim');
const moreMenu=$('#moreMenu');
function syncMoreMenuPlacement(){
 const nav=sidebar.querySelector('.nav');
 if(innerWidth<=720){
  if(nav&&moreMenu.parentElement!==nav)nav.appendChild(moreMenu);
  moreMenu.dataset.layout='mobile';
  moreMenu.style.top='';moreMenu.style.left='';
 }else{
  if(moreMenu.parentElement!==document.body)document.body.appendChild(moreMenu);
  moreMenu.dataset.layout='desktop';
 }
}
syncMoreMenuPlacement();
if(innerWidth<=720)sidebar.classList.add('collapsed');
const form=$('#form'),input=$('#prompt'),send=$('#send'),messagesEl=$('#messages'),welcome=$('#welcome'),scrollEl=$('#messagesScroll'),statusEl=$('#status'),historyEl=$('#history');
const fileInput=$('#fileInput'),attachButton=$('#attachButton'),attachmentPreview=$('#attachmentPreview'),attachmentError=$('#attachmentError');
const addButton=$('#addButton'),addMenu=$('#composerAddMenu');

const STORE='logicx-conversations-v2',SETTINGS='logicx-settings-v1',PROJECTS='logicx-projects-v1';
const TEMPLATE_STORE='logicx-prompt-templates-v1';
let chats=[];let projects=[];let currentId=null;let activeProjectId=null;let busy=false;let pendingAttachments=[];


const DEFAULT_SETTINGS={name:'Mein Account',color:'#48a9ff',theme:'blue',brightness:50,fontScale:50,reduceMotion:false,compactMode:false,enterToSend:true,spaceBackground:true,showHistory:true,showTimestamps:false,showResponseTime:true,autoScroll:true,focusOnNewChat:false,expandSources:false,relaxedReading:false,highContrast:false,largerControls:false};
let settings={...DEFAULT_SETTINGS};
const signedIn=true;
const MAX_IMAGES=20,MAX_DOCUMENTS=4,MAX_TOTAL_BYTES=6*1024*1024,MAX_IMAGE_BYTES=300*1024;
try{chats=JSON.parse(localStorage.getItem(STORE)||'[]');if(!Array.isArray(chats))chats=[]}catch{chats=[]}
try{settings={...settings,...JSON.parse(localStorage.getItem(SETTINGS)||'{}')};if(settings.brightness>100)settings.brightness=50;if(settings.fontScale>100)settings.fontScale=50}catch{}
if(Object.prototype.hasOwnProperty.call(settings,'wallpaper')){delete settings.wallpaper;try{localStorage.setItem(SETTINGS,JSON.stringify(settings))}catch{}}
try{projects=JSON.parse(localStorage.getItem(PROJECTS)||'[]');if(!Array.isArray(projects))projects=[]}catch{}
let promptTemplates=[];try{promptTemplates=JSON.parse(localStorage.getItem(TEMPLATE_STORE)||'[]');if(!Array.isArray(promptTemplates))promptTemplates=[]}catch{promptTemplates=[]}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(chats))}catch{}try{updateStorageUsage()}catch{}}
function saveSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify(settings))}catch{}try{updateStorageUsage()}catch{}}
function saveProjects(){try{localStorage.setItem(PROJECTS,JSON.stringify(projects))}catch{}try{updateStorageUsage()}catch{}}
function savePromptTemplates(){try{localStorage.setItem(TEMPLATE_STORE,JSON.stringify(promptTemplates))}catch{showToast('Speichern nicht möglich – der lokale Speicher ist voll.')}try{updateStorageUsage()}catch{}}
function makeId(){return window.crypto?.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2,8)}
function projectFor(id){return projects.find(project=>project.id===id)}
function current(){return chats.find(c=>c.id===currentId)}
function status(ok,label){statusEl.innerHTML='<i class="dot '+(ok?'':'off')+'"></i><span>'+label+'</span>'}
function titleFrom(msgs){const m=msgs.find(x=>x.role==='user');return m?m.content.slice(0,34)+(m.content.length>34?'…':''):'Neuer Chat'}
function iconForKind(kind){return kind==='image'?'▧':kind==='pdf'?'PDF':'TXT'}
function renderHistory(){historyEl.innerHTML='';[...chats].reverse().forEach(c=>{const b=document.createElement('button');b.textContent=c.title||'Neuer Chat';b.className=c.id===currentId?'active':'';b.title=c.title||'Neuer Chat';b.addEventListener('click',()=>openChat(c.id));historyEl.append(b)})}

let toastTimer=null;
function showToast(message){
 const toast=$('#logicxToast');if(!toast)return;
 toast.textContent=message;toast.hidden=false;toast.classList.add('visible');
 if(toastTimer!==null)clearTimeout(toastTimer);
 toastTimer=window.setTimeout(()=>{toast.classList.remove('visible');toastTimer=window.setTimeout(()=>{toast.hidden=true;toastTimer=null},220)},2300);
}
async function copyText(text,label='Text kopiert'){
 try{await navigator.clipboard.writeText(String(text||''));showToast(label)}
 catch{showToast('Kopieren ist in diesem Browser nicht verfügbar.')}
}
function setComposerDraft(text){
 input.value=String(text||'');resizePrompt();input.focus();input.setSelectionRange(input.value.length,input.value.length);
}
function escapePdfHtml(value){
 return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function pdfContentHtml(value){
 const lines=String(value||'').replace(/\r/g,'').split('\n');let output='',inCode=false,code=[];
 const inline=line=>escapePdfHtml(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(new RegExp('\x60([^\x60]+)\x60','g'),'<code>$1</code>');
 const flushCode=()=>{if(code.length){output+='<pre>'+escapePdfHtml(code.join('\n'))+'</pre>';code=[]}};
 for(const line of lines){
  if(line.trim().startsWith('\x60\x60\x60')){if(inCode){flushCode();inCode=false}else{inCode=true;code=[]}continue}
  if(inCode){code.push(line);continue}
  const text=line.trim();
  if(!text){output+='<div class="space"></div>';continue}
  if(/^###\s/.test(text)){output+='<h3>'+inline(text.replace(/^###\s*/,''))+'</h3>';continue}
  if(/^##\s/.test(text)){output+='<h2>'+inline(text.replace(/^##\s*/,''))+'</h2>';continue}
  if(/^#\s/.test(text)){output+='<h1>'+inline(text.replace(/^#\s*/,''))+'</h1>';continue}
  if(/^[-*]\s/.test(text)){output+='<p class="bullet">• '+inline(text.replace(/^[-*]\s*/,''))+'</p>';continue}
  if(/^\d+[.)]\s/.test(text)){output+='<p class="bullet">'+inline(text)+'</p>';continue}
  if(/^>\s?/.test(text)){output+='<blockquote>'+inline(text.replace(/^>\s?/,''))+'</blockquote>';continue}
  output+='<p>'+inline(text)+'</p>';
 }
 if(inCode)flushCode();
 return output;
}
function openPdfForMessage(message){
 const popup=window.open('','_blank');
 if(!popup){showToast('Der Browser hat das PDF-Fenster blockiert. Erlaube Pop-ups für LogicX.');return}
 const sourceList=(message.sources||[]).filter(source=>source.url).map(source=>'<li><a href="'+escapePdfHtml(source.url)+'">'+escapePdfHtml(source.title||source.domain||source.url)+'</a></li>').join('');
 const searchList=(message.searches||[]).map(search=>'<li>'+escapePdfHtml(search.name)+' – '+escapePdfHtml(search.status)+(Number.isFinite(search.count)?' ('+search.count+' Treffer)':'')+'</li>').join('');
 const sourceHtml=sourceList||searchList?'<section class="sources"><h2>Quellen und Recherche</h2>'+(searchList?'<h3>Abgefragte Suchdienste</h3><ul>'+searchList+'</ul>':'')+(sourceList?'<h3>Gefundene Quellen</h3><ul>'+sourceList+'</ul>':'')+'</section>':'';
 popup.document.open();
 popup.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LogicX – Dokument</title><style>@page{size:A4;margin:20mm}*{box-sizing:border-box}body{font:11.5pt/1.58 Arial,Helvetica,sans-serif;color:#172033;max-width:760px;margin:0 auto;padding:24px}header{border-bottom:2px solid #5366cf;padding-bottom:12px;margin-bottom:24px}header small{color:#5d6b83;letter-spacing:.08em;text-transform:uppercase}h1{font-size:22pt;line-height:1.2;margin:8px 0}h2{font-size:16pt;margin:26px 0 8px}h3{font-size:12pt;margin:20px 0 6px}p{margin:0 0 10px}p.bullet{padding-left:12px}blockquote{margin:12px 0;padding:8px 14px;border-left:3px solid #6474ce;background:#f3f5fb}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f2f4f8;border:1px solid #e1e6ef;border-radius:6px;padding:12px;font:9pt/1.5 monospace}code{background:#f1f3f8;padding:1px 3px;border-radius:3px}.space{height:5px}.sources{border-top:1px solid #d8deea;margin-top:30px;padding-top:10px;font-size:9pt;overflow-wrap:anywhere}.sources h2{font-size:13pt}.sources ul{padding-left:20px}.sources a{color:#334fc1}footer{margin-top:30px;padding-top:8px;border-top:1px solid #e1e5ed;color:#6b7483;font-size:8pt}@media print{body{padding:0}}</style></head><body><header><small>LogicX · Dokument</small><h1>'+escapePdfHtml(current()?.title||'Antwort')+'</h1><div>'+new Date().toLocaleDateString('de-DE')+'</div></header><main>'+pdfContentHtml(message.content)+'</main>'+sourceHtml+'<footer>Erstellt mit LogicX · Im Druckdialog „Als PDF speichern“ auswählen.</footer><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350));</script></body></html>');
 popup.document.close();
}
function formatMessageForDownload(message){return (message.role==='user'?'## Du':'## LogicX')+'\n\n'+String(message.content||'')}

function openCreatePdf(){
 $('#createPdfTopic').value='';
 $('#createPdfType').value='Professioneller Überblick';
 $('#createPdfBackdrop').classList.add('open');
 if(innerWidth>720)$('#createPdfTopic').focus();
}
function closeCreatePdf(){
 $('#createPdfBackdrop').classList.remove('open');
}
async function generateTopicPdf(){
 const topic=$('#createPdfTopic').value.trim();
 const docType=$('#createPdfType').value;
 const button=$('#generatePdfButton');
 if(!topic){showToast('Bitte gib zuerst ein Thema ein.');$('#createPdfTopic').focus();return}
 if(topic.length>500){showToast('Das Thema ist zu lang.');return}
 button.disabled=true;button.textContent='Erstelle dein PDF …';
 const controller=new AbortController();
 const timeout=window.setTimeout(()=>controller.abort(),150000);
 const started=performance.now();
 try{
  const response=await fetch('/api/create-pdf',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({topic,docType}),signal:controller.signal
  });
  if(!response.ok){
   const data=await response.json().catch(()=>({}));
   throw new Error(data.error||'PDF-Erstellung fehlgeschlagen (HTTP '+response.status+').');
  }
  const blob=await response.blob();
  if(blob.type!=='application/pdf')throw new Error('Der Server hat keine gültige PDF-Datei zurückgegeben.');
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='logicx-dokument.pdf';link.style.display='none';
  document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  const sourceCount=Number(response.headers.get('X-LogicX-Source-Count')||0);
  closeCreatePdf();
  if(!currentId)createChat(activeProjectId);
  add('user','Erstelle ein '+docType+' als PDF zum Thema: '+topic,[],[]);
  add('assistant','Dein PDF wurde erstellt und heruntergeladen. Es enthält ein strukturiertes Dokument mit Kapiteln, Beispielen und Fazit'+(sourceCount?' sowie '+sourceCount+' recherchierten Quellen':'')+'. Die Datei wird nicht dauerhaft auf LogicX gespeichert.',[],[],Math.round(performance.now()-started));
  showToast('PDF wurde erstellt und heruntergeladen.');
 }catch(error){
  const message=error?.name==='AbortError'?'Die PDF-Erstellung hat zu lange gedauert. Bitte versuche es erneut.':(error?.message||'Die PDF-Datei konnte nicht erstellt werden.');
  showToast(message);
 }finally{window.clearTimeout(timeout);button.disabled=false;button.textContent='✦ PDF erstellen'}
}

function renderPromptTemplates(){
 const grid=$('#customPromptGrid');if(!grid)return;grid.innerHTML='';
 if(!promptTemplates.length){const empty=document.createElement('p');empty.className='muted-note';empty.textContent='Noch keine eigenen Vorlagen. Erstelle eine Vorlage für wiederkehrende Aufgaben.';grid.append(empty);return}
 promptTemplates.forEach((template,index)=>{
  const card=document.createElement('div');card.className='custom-template-card';
  const name=document.createElement('strong');name.textContent=template.name;name.title=template.name;
  const desc=document.createElement('p');desc.textContent=template.prompt;
  const actions=document.createElement('div');actions.className='custom-template-actions';
  const use=document.createElement('button');use.type='button';use.textContent='Verwenden';use.addEventListener('click',()=>{closePlugins();setComposerDraft(template.prompt);showToast('Vorlage in den Chat übernommen.')});
  const remove=document.createElement('button');remove.type='button';remove.textContent='Entfernen';remove.setAttribute('aria-label',template.name+' entfernen');remove.addEventListener('click',()=>{promptTemplates.splice(index,1);savePromptTemplates();renderPromptTemplates();showToast('Vorlage entfernt.')});
  actions.append(use,remove);card.append(name,desc,actions);grid.append(card);
 });
}
function openTemplateEditor(){$('#templateName').value='';$('#templatePrompt').value='';$('#templateBackdrop').classList.add('open');$('#templateName').focus()}
function closeTemplateEditor(){$('#templateBackdrop').classList.remove('open')}
function openWordCount(){$('#wordCountBackdrop').classList.add('open');$('#wordCountInput').focus();updateWordCount()}
function closeWordCount(){$('#wordCountBackdrop').classList.remove('open')}
function updateWordCount(){
 const value=$('#wordCountInput').value;
 const words=value.trim()?value.trim().split(/\s+/u).length:0;
 const paragraphs=value.trim()?value.trim().split(/\n\s*\n/u).filter(Boolean).length:0;
 $('#wordCountWords').textContent=words.toLocaleString('de-DE');
 $('#wordCountChars').textContent=value.length.toLocaleString('de-DE');
 $('#wordCountNoSpaces').textContent=value.replace(/\s/gu,'').length.toLocaleString('de-DE');
 $('#wordCountParagraphs').textContent=paragraphs.toLocaleString('de-DE');
 $('#wordCountReading').textContent='Geschätzte Lesezeit: '+(words?Math.max(1,Math.ceil(words/200)):0)+' Min.';
}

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
  if(m.searches?.length||m.sources?.length){
   const src=document.createElement('div');src.className='sources';if(settings.expandSources)src.classList.add('expanded');
   const label=document.createElement('span');label.className='sources-label';label.textContent=m.searches?.length?'Quellen & Suchdienste':'Quellen';src.append(label);
   (m.searches||[]).forEach(search=>{
    const provider=document.createElement('span');provider.className='source-provider';
    provider.textContent=String(search.name||'Suchdienst')+' · '+String(search.status||'Status unbekannt')+(Number.isFinite(search.count)?' · '+search.count+' Treffer':'');
    provider.title=provider.textContent;src.append(provider);
   });
   (m.sources||[]).forEach(s=>{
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
   if((m.sources||[]).length>2&&!settings.expandSources){const more=document.createElement('button');more.type='button';more.className='source-more';more.textContent='Alle '+m.sources.length+' Quellen';more.setAttribute('aria-expanded','false');more.addEventListener('click',()=>{const expanded=src.classList.toggle('expanded');more.textContent=expanded?'Weniger':'Alle '+m.sources.length+' Quellen';more.setAttribute('aria-expanded',String(expanded))});src.append(more)}
   wrap.append(src);
  }
  if(m.role==='assistant'&&settings.showResponseTime!==false&&Number.isFinite(m.durationMs)){const timing=document.createElement('div');timing.className='response-time';timing.textContent='Antwortzeit · '+formatDuration(m.durationMs);wrap.append(timing)}
  if(settings.showTimestamps&&Number.isFinite(m.createdAt)){const stamp=document.createElement('div');stamp.className='message-time';stamp.textContent=new Date(m.createdAt).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});wrap.append(stamp)}

  if(m.role==='assistant'){
   const actions=document.createElement('div');actions.className='message-actions';
   const copy=document.createElement('button');copy.type='button';copy.textContent='▣ Kopieren';copy.addEventListener('click',()=>copyText(m.content,'Antwort kopiert.'));
   const pdf=document.createElement('button');pdf.type='button';pdf.textContent='▧ PDF drucken';pdf.title='Diese Antwort über den Druckdialog als PDF speichern';pdf.addEventListener('click',()=>openPdfForMessage(m));
   const follow=document.createElement('button');follow.type='button';follow.textContent='↗ Weiterfragen';follow.addEventListener('click',()=>{setComposerDraft('Führe deine letzte Antwort bitte weiter aus. Gib mir zusätzliche Beispiele und erkläre, was ich als Nächstes tun kann.');showToast('Folgefrage vorbereitet.')});
   const simplify=document.createElement('button');simplify.type='button';simplify.textContent='✦ Einfacher';simplify.addEventListener('click',()=>{setComposerDraft('Erkläre deine letzte Antwort bitte noch einfacher, mit kurzen Schritten und einem leicht verständlichen Beispiel.');showToast('Einfachere Erklärung vorbereitet.')});
   const voteUp=document.createElement('button');voteUp.type='button';voteUp.textContent='👍';voteUp.title='Antwort hilfreich';voteUp.setAttribute('aria-label','Antwort hilfreich');voteUp.setAttribute('aria-pressed',String(m.feedback==='up'));
   const voteDown=document.createElement('button');voteDown.type='button';voteDown.textContent='👎';voteDown.title='Antwort nicht hilfreich';voteDown.setAttribute('aria-label','Antwort nicht hilfreich');voteDown.setAttribute('aria-pressed',String(m.feedback==='down'));
   const vote=value=>{m.feedback=m.feedback===value?null:value;persist();render();showToast(m.feedback==='up'?'Danke für dein Feedback!':m.feedback==='down'?'Feedback gespeichert.':'Feedback zurückgenommen.')};
   voteUp.addEventListener('click',()=>vote('up'));voteDown.addEventListener('click',()=>vote('down'));
   actions.append(copy,pdf,follow,simplify,voteUp,voteDown);wrap.append(actions);
  }
  row.append(wrap);messagesEl.append(row);
 }
 renderHistory();requestAnimationFrame(()=>{if(settings.autoScroll!==false)scrollEl.scrollTop=scrollEl.scrollHeight});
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
function createChat(projectId=activeProjectId,focusInput=true){const existing=current();if(existing&&existing.messages.length===0&&(existing.projectId||null)===(projectId||null)){activeProjectId=projectId||null;render();if(focusInput&&settings.focusOnNewChat&&innerWidth>720)input.focus();closeDrawerForNavigation();return existing}const id=makeId();const chat={id,title:'Neuer Chat',messages:[],updated:Date.now(),projectId:projectId||null};chats.push(chat);currentId=id;activeProjectId=projectId||null;persist();render();if(focusInput&&innerWidth>720)input.focus();closeDrawerForNavigation();return chat}
function openChat(id){currentId=id;activeProjectId=current()?.projectId||null;render();closeDrawerForNavigation()}
function add(role,content,sources=[],attachments=[],durationMs=null,searches=[]){const c=current();if(!c)return;const message={role,content,sources,searches,attachments,createdAt:Date.now()};if(role==='assistant'&&Number.isFinite(durationMs))message.durationMs=durationMs;c.messages.push(message);c.updated=Date.now();if(role==='user'&&c.messages.filter(m=>m.role==='user').length===1)c.title=titleFrom(c.messages);persist();render()}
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
 if(busy)return;
 if(!value&&!pendingAttachments.length)return;
 const attachmentsToSend=pendingAttachments.map(({previewUrl,...file})=>file);
 const attachmentMeta=attachmentsToSend.map(file=>({name:file.name,kind:file.kind,size:file.size}));
 if(!value)value='Bitte analysiere die angehängten Dateien.';
 if(!currentId)createChat(activeProjectId);
 add('user',value,[],attachmentMeta);
 pendingAttachments.forEach(file=>{if(file.previewUrl)URL.revokeObjectURL(file.previewUrl)});
 pendingAttachments=[];renderAttachmentPreview();setAttachmentError();
 input.value='';input.style.height='auto';busy=true;send.disabled=true;attachButton.disabled=true;;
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
  add('assistant',data.content,Array.isArray(data.sources)?data.sources:[],[],duration,Array.isArray(data.searches)?data.searches:[]);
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
  busy=false;send.disabled=false;attachButton.disabled=false;;if(innerWidth>720)input.focus();
 }
}

form.addEventListener('submit',e=>{e.preventDefault();submit()});
document.addEventListener('keydown',event=>{
 const modifier=event.ctrlKey||event.metaKey;
 if(!modifier||event.altKey)return;
 const key=event.key.toLowerCase();
 if(key==='k'&&!event.shiftKey){event.preventDefault();openLibrary();return}
 if(key==='n'&&event.shiftKey){event.preventDefault();createChat(null,true);showToast('Neuer Chat erstellt.');return}
});


function resizePrompt(){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,180)+'px';}
input.addEventListener('input',resizePrompt);
resizePrompt();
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

input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&settings.enterToSend!==false){e.preventDefault();submit()}});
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

function setDrawer(open){
 sidebar.classList.toggle('collapsed',!open);
 document.querySelector('.shell').classList.toggle('drawer-open',open);
 drawerScrim.classList.toggle('open',open);
 const toggle=$('#toggleSidebar');
 if(toggle){toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Seitenleiste schließen':'Seitenleiste öffnen');toggle.title=open?'Seitenleiste schließen':'Seitenleiste öffnen'}
 if(!open){moreMenu.hidden=true;moreMenu.style.top='';moreMenu.style.left='';$('#navMore').setAttribute('aria-expanded','false')}
}
setDrawer(!sidebar.classList.contains('collapsed'));
function closeDrawerForNavigation(){moreMenu.hidden=true;moreMenu.style.top='';moreMenu.style.left='';$('#navMore').setAttribute('aria-expanded','false');if(innerWidth<=720)setDrawer(false)}
$('#toggleSidebar').addEventListener('click',()=>setDrawer(sidebar.classList.contains('collapsed')));
drawerScrim.addEventListener('click',()=>closeDrawerForNavigation());
let lastMobileMode=innerWidth<=720;
window.addEventListener('resize',()=>{
 const mobileMode=innerWidth<=720;
 if(mobileMode!==lastMobileMode){setDrawer(!mobileMode);lastMobileMode=mobileMode}
 syncMoreMenuPlacement();
});
let drawerGesture=null;
document.addEventListener('touchstart',e=>{
 if(innerWidth>720||e.touches.length!==1)return;
 const t=e.touches[0],closed=sidebar.classList.contains('collapsed'),rect=sidebar.getBoundingClientRect();
 const fromEdge=closed&&t.clientX<=22;
 const fromPanel=!closed&&t.clientX<=Math.min(rect.right,300);
 if(fromEdge||fromPanel)drawerGesture={x:t.clientX,y:t.clientY,closed,width:Math.max(260,Math.round(innerWidth*.84))};
},{passive:true});
document.addEventListener('touchmove',e=>{
 if(!drawerGesture||e.touches.length!==1)return;
 const t=e.touches[0],dx=t.clientX-drawerGesture.x,dy=t.clientY-drawerGesture.y;
 if(Math.abs(dy)>Math.abs(dx)+10){sidebar.style.transform='';drawerScrim.style.opacity='';drawerGesture=null;return}
 if(Math.abs(dx)<5)return;
 const width=drawerGesture.width;
 const tx=drawerGesture.closed?-width+Math.max(0,Math.min(width,dx)):Math.max(-width,Math.min(0,dx));
 sidebar.style.transform='translateX('+tx+'px)';
 const progress=Math.max(0,Math.min(1,(tx+width)/width));
 drawerScrim.style.opacity=String(progress*.58);
 drawerScrim.style.pointerEvents=progress>.02?'auto':'none';
},{passive:true});
let suppressDrawerClickUntil=0;
function finishDrawerGesture(e){
 if(!drawerGesture)return;
 const t=e.changedTouches?.[0],dx=t?t.clientX-drawerGesture.x:0,threshold=64;
 if(Math.abs(dx)>12)suppressDrawerClickUntil=Date.now()+450;
 const open=drawerGesture.closed?dx>threshold:dx>-threshold;
 sidebar.style.transform='';drawerScrim.style.opacity='';drawerScrim.style.pointerEvents='';
 setDrawer(open);drawerGesture=null;
}
document.addEventListener('click',event=>{if(Date.now()<suppressDrawerClickUntil){event.preventDefault();event.stopPropagation()}},true);
document.addEventListener('touchend',finishDrawerGesture,{passive:true});
document.addEventListener('touchcancel',()=>{
 sidebar.style.transform='';drawerScrim.style.opacity='';drawerScrim.style.pointerEvents='';drawerGesture=null;
},{passive:true});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&innerWidth<=720&&!sidebar.classList.contains('collapsed'))closeDrawerForNavigation()});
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
function openLibrary(){renderLibrary($('#librarySearch').value);$('#libraryBackdrop').classList.add('open');closeDrawerForNavigation();$('#librarySearch').focus()}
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
function openProjects(){closeDrawerForNavigation();activeProjectId=null;$('#projectsOverview').hidden=false;$('#projectDetail').hidden=true;$('#projectNameInput').value='';renderProjects();$('#projectsBackdrop').classList.add('open')}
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
$('#navImages').addEventListener('click',()=>{closeDrawerForNavigation();fileInput.click()});
$('#toolCreatePdf').addEventListener('click',()=>{closePlugins();openCreatePdf()});
$('#closeCreatePdf').addEventListener('click',closeCreatePdf);
$('#cancelCreatePdf').addEventListener('click',closeCreatePdf);
$('#createPdfBackdrop').addEventListener('click',event=>{if(event.target.id==='createPdfBackdrop')closeCreatePdf()});
$('#generatePdfButton').addEventListener('click',generateTopicPdf);
$('#createPdfTopic').addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter')generateTopicPdf()});
function openPlugins(){renderPromptTemplates();closeDrawerForNavigation();$('#pluginsBackdrop').classList.add('open')}
function closePlugins(){$('#pluginsBackdrop').classList.remove('open')}
$('#navPlugins').addEventListener('click',openPlugins);
$('#closePlugins').addEventListener('click',closePlugins);
$('#pluginsBackdrop').addEventListener('click',event=>{if(event.target.id==='pluginsBackdrop')closePlugins()});
document.querySelectorAll('[data-tool-prompt]').forEach(button=>button.addEventListener('click',()=>{
 const prefix=button.dataset.toolPrompt||'';closePlugins();input.value=prefix;input.focus();input.setSelectionRange(input.value.length,input.value.length);input.dispatchEvent(new Event('input'));
}));
$('#toolFiles').addEventListener('click',()=>{closePlugins();fileInput.click()});

$('#toolWordCount').addEventListener('click',()=>{closePlugins();openWordCount()});
$('#closeWordCount').addEventListener('click',closeWordCount);
$('#wordCountBackdrop').addEventListener('click',event=>{if(event.target.id==='wordCountBackdrop')closeWordCount()});
$('#wordCountInput').addEventListener('input',updateWordCount);
$('#wordCountToChat').addEventListener('click',()=>{
 const text=$('#wordCountInput').value.trim();
 if(!text){showToast('Bitte füge zuerst einen Text ein.');return}
 closeWordCount();setComposerDraft('Bitte analysiere diesen Text hinsichtlich Verständlichkeit, Struktur und Stil. Hier ist der Text:\n\n'+text);
});
$('#addPromptTemplate').addEventListener('click',openTemplateEditor);
$('#closeTemplate').addEventListener('click',closeTemplateEditor);
$('#templateBackdrop').addEventListener('click',event=>{if(event.target.id==='templateBackdrop')closeTemplateEditor()});
$('#saveTemplate').addEventListener('click',()=>{
 const name=$('#templateName').value.trim(),promptText=$('#templatePrompt').value.trim();
 if(!name||!promptText){showToast('Bitte gib einen Namen und eine Anweisung ein.');return}
 if(promptTemplates.length>=30){showToast('Maximal 30 eigene Vorlagen.');return}
 promptTemplates.push({id:makeId(),name:name.slice(0,36),prompt:promptText.slice(0,3000)});
 savePromptTemplates();renderPromptTemplates();closeTemplateEditor();showToast('Vorlage gespeichert.');
});

$('#toolCopy').addEventListener('click',async()=>{
 const last=[...(current()?.messages||[])].reverse().find(message=>message.role==='assistant');
 if(!last){alert('In diesem Chat gibt es noch keine Antwort.');return}
 try{await navigator.clipboard.writeText(last.content);alert('Die letzte Antwort wurde kopiert.')}catch{alert('Kopieren ist in diesem Browser gerade nicht möglich.')}
});
$('#toolExport').addEventListener('click',()=>{
 const chat=current();if(!chat){alert('Es gibt noch keinen Chat zum Exportieren.');return}
 const text='# '+(chat.title||'LogicX-Chat')+'\\n\\n'+(chat.messages||[]).map(message=>{
  const stamp=Number.isFinite(message.createdAt)?'\\n\\n_'+new Date(message.createdAt).toLocaleString('de-DE')+'_':'';
  const sources=Array.isArray(message.sources)&&message.sources.length?'\\n\\nQuellen:\\n'+message.sources.map(source=>'- '+(source.title||source.domain||source.url||'Quelle')+(source.url?' – '+source.url:'')).join('\\n'):'';
  return formatMessageForDownload(message)+stamp+sources;
 }).join('\\n\\n---\\n\\n');
 const blob=new Blob([text],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download=(chat.title||'LogicX-Chat').replace(/[^a-z0-9äöüß_-]+/gi,'-').slice(0,50)+'.md';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);showToast('Chat als Markdown exportiert.');
});
function showSettings(){
 $('#displayName').value=settings.name||'Mein Account';$('#brightnessRange').value=settings.brightness??50;$('#fontScaleRange').value=settings.fontScale??50;
 $('#reduceMotion').checked=!!settings.reduceMotion;$('#compactMode').checked=!!settings.compactMode;$('#enterToSend').checked=settings.enterToSend!==false;$('#spaceBackground').checked=settings.spaceBackground!==false;$('#showHistory').checked=settings.showHistory!==false;
 $('#showTimestamps').checked=!!settings.showTimestamps;$('#showResponseTime').checked=settings.showResponseTime!==false;$('#autoScroll').checked=settings.autoScroll!==false;$('#focusOnNewChat').checked=!!settings.focusOnNewChat;$('#expandSources').checked=!!settings.expandSources;
 $('#relaxedReading').checked=!!settings.relaxedReading;$('#highContrast').checked=!!settings.highContrast;$('#largerControls').checked=!!settings.largerControls;
 $('#brightnessValue').textContent=($('#brightnessRange').value)+' %';$('#fontScaleValue').textContent=($('#fontScaleRange').value)+' %';
 updateStorageUsage();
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
const bindToggle=(id,key,refresh=applySettings)=>$('#'+id).addEventListener('change',event=>{settings[key]=event.target.checked;saveSettings();refresh()});
bindToggle('showTimestamps','showTimestamps',render);
bindToggle('showResponseTime','showResponseTime',render);
bindToggle('autoScroll','autoScroll',render);
bindToggle('focusOnNewChat','focusOnNewChat');
bindToggle('expandSources','expandSources',render);
bindToggle('relaxedReading','relaxedReading');
bindToggle('highContrast','highContrast');
bindToggle('largerControls','largerControls');

function updateStorageUsage(){
 let bytes=0;
 for(const key of [STORE,SETTINGS,PROJECTS,TEMPLATE_STORE]){
  try{const value=localStorage.getItem(key);if(value!==null)bytes+=new Blob([key,value]).size}catch{}
 }
 const pretty=bytes<1024?(bytes+' B'):bytes<1024*1024?((bytes/1024).toFixed(1)+' KB'):((bytes/(1024*1024)).toFixed(2)+' MB');
 const size=$('#storageSize');if(size)size.textContent=pretty;
 const fill=$('#storageMeterFill');if(fill)fill.style.width=Math.min(100,bytes/(5*1024*1024)*100)+'%';
}
function exportBackup(){
 const backup={app:'LogicX',formatVersion:2,exportedAt:new Date().toISOString(),chats,projects,promptTemplates};
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='logicx-backup-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
}
function cleanBackupChat(chat){
 if(!chat||typeof chat.id!=='string'||!Array.isArray(chat.messages))return null;
 const messages=chat.messages.slice(0,5000).filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({
  role:m.role,content:m.content.slice(0,200000),
  searches:Array.isArray(m.searches)?m.searches.slice(0,12).map(search=>({name:String(search?.name||'').slice(0,100),status:String(search?.status||'').slice(0,60),count:Number.isFinite(search?.count)?search.count:0})):[],
  sources:Array.isArray(m.sources)?m.sources.slice(0,40).map(source=>({
   title:String(source?.title||'').slice(0,300),domain:String(source?.domain||'').slice(0,200),
   url:typeof source?.url==='string'&&/^https?:\/\//i.test(source.url)?source.url:''
  })):[],
  attachments:Array.isArray(m.attachments)?m.attachments.slice(0,24).map(file=>({name:String(file?.name||'Datei').slice(0,180),kind:String(file?.kind||'file').slice(0,24),size:Number(file?.size)||0})):[],
  ...(Number.isFinite(m.createdAt)?{createdAt:m.createdAt}:{}),
  ...(Number.isFinite(m.durationMs)?{durationMs:m.durationMs}:{})
 }));
 return {id:chat.id.slice(0,120),title:String(chat.title||'Importierter Chat').slice(0,100),messages,updated:Number.isFinite(chat.updated)?chat.updated:Date.now(),projectId:typeof chat.projectId==='string'?chat.projectId:null};
}
async function importBackup(file){
 if(!file)return;
 if(file.size>10*1024*1024)throw new Error('Das Backup ist größer als 10 MB.');
 const data=JSON.parse(await file.text());
 if(!data||data.app!=='LogicX'||!Array.isArray(data.chats)||!Array.isArray(data.projects))throw new Error('Diese Datei ist kein gültiges LogicX-Backup.');
 const importedChats=data.chats.map(cleanBackupChat).filter(Boolean);
 const importedProjects=data.projects.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string').map(p=>({id:p.id.slice(0,120),name:p.name.slice(0,80),chatIds:Array.isArray(p.chatIds)?p.chatIds.filter(id=>typeof id==='string').slice(0,500):[]}));
 const importedTemplates=Array.isArray(data.promptTemplates)?data.promptTemplates.filter(t=>t&&typeof t.name==='string'&&typeof t.prompt==='string').map(t=>({id:typeof t.id==='string'?t.id.slice(0,120):makeId(),name:t.name.slice(0,36),prompt:t.prompt.slice(0,3000)})):[];

 const chatIds=new Set(chats.map(c=>c.id)),projectIds=new Set(projects.map(p=>p.id)),templateIds=new Set(promptTemplates.map(t=>t.id));
 const newChats=importedChats.filter(c=>!chatIds.has(c.id));
 const newProjects=importedProjects.filter(p=>!projectIds.has(p.id));
 const newTemplates=importedTemplates.filter(t=>!templateIds.has(t.id));
 chats.push(...newChats);projects.push(...newProjects);promptTemplates.push(...newTemplates);
 persist();saveProjects();savePromptTemplates();render();updateStorageUsage();
 alert(newChats.length+' Chats, '+newProjects.length+' Projekte und '+newTemplates.length+' Prompt-Vorlagen importiert. Bereits vorhandene Einträge wurden nicht überschrieben.');
}
$('#exportBackup').addEventListener('click',exportBackup);
$('#importBackup').addEventListener('click',()=>$('#backupFile').click());
$('#backupFile').addEventListener('change',async event=>{
 const file=event.target.files?.[0];event.target.value='';
 try{await importBackup(file)}catch(error){alert(error?.message||'Das Backup konnte nicht importiert werden.')}
});
$('#resetSettings').addEventListener('click',()=>{
 if(!confirm('Alle Einstellungen auf die Standardwerte zurücksetzen? Chats und Projekte bleiben erhalten.'))return;
 const keep={name:settings.name};
 settings={...DEFAULT_SETTINGS,...keep};
 saveSettings();applySettings();showSettings();
});

$('#navCustomize').addEventListener('click',()=>{closeDrawerForNavigation();showSettings();document.querySelector('.settings-modal').scrollTo({top:document.querySelector('.settings-modal').scrollHeight,behavior:'smooth'})});
$('#navPlanner').addEventListener('click',()=>{closeDrawerForNavigation();input.value='Hilf mir, einen übersichtlichen Plan mit Prioritäten, Zeitblöcken und Pausen zu erstellen: ';input.focus();input.dispatchEvent(new Event('input'))});
$('#navCards').addEventListener('click',()=>{closeDrawerForNavigation();input.value='Erstelle eine kompakte, gut strukturierte Lern- oder Infokarte mit Titel, Stichpunkten, Merksatz und Beispiel zu: ';input.focus();input.dispatchEvent(new Event('input'))});
$('#saveSettings').addEventListener('click',()=>{settings.name=$('#displayName').value.trim().slice(0,32)||'Mein Account';saveSettings();applySettings();closeSettings()});
$('#navMore').addEventListener('click',()=>{
 const open=moreMenu.hidden;
 if(innerWidth<=720){
  moreMenu.style.top='';moreMenu.style.left='';
  moreMenu.hidden=!open;
  $('#navMore').setAttribute('aria-expanded',String(open));
  if(open)requestAnimationFrame(()=>moreMenu.scrollIntoView({block:'nearest',behavior:settings.reduceMotion?'auto':'smooth'}));
  return;
 }
 if(open){
  const trigger=$('#navMore').getBoundingClientRect();
  const maxTop=Math.max(12,innerHeight-Math.min(520,innerHeight-24)-12);
  moreMenu.style.top=Math.round(Math.max(12,Math.min(trigger.top-6,maxTop)))+'px';
  const left=sidebar.classList.contains('collapsed')?12:Math.round(sidebar.getBoundingClientRect().right+12);
  moreMenu.style.left=left+'px';
 }else{moreMenu.style.top='';moreMenu.style.left=''}
 moreMenu.hidden=!open;
 $('#navMore').setAttribute('aria-expanded',String(open));
});
$('#sidebarSettings').addEventListener('click',()=>{closeDrawerForNavigation();showSettings()});
$('#themeToggle').addEventListener('click',()=>{
 const shell=document.querySelector('.shell');
 const day=shell.classList.toggle('day-mode');
 $('#themeToggle').innerHTML=day?'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>':'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.2 14.2A8.4 8.4 0 0 1 9.8 3.8a8.6 8.6 0 1 0 10.4 10.4Z" fill="currentColor"/></svg>';
 $('#themeToggle').setAttribute('aria-label',day?'Dunkle Darstellung':'Helle Darstellung');
});
$('#navFocus').addEventListener('click',()=>{const enabled=document.body.classList.toggle('focus-mode');$('#navFocus').setAttribute('aria-pressed',String(enabled));$('#navFocus .nav-caption').textContent=enabled?'Fokusmodus beenden':'Fokusmodus';$('#moreMenu').hidden=true;$('#navMore').setAttribute('aria-expanded','false');closeDrawerForNavigation()});
$('#navIdeas').addEventListener('click',()=>{if(!current())createChat();if(current()?.messages?.length)createChat();input.value='Hilf mir, Ideen zu sammeln und daraus einen konkreten, realistischen nächsten Schritt zu machen. Stelle bei Bedarf kurze Rückfragen und sortiere die Ideen anschließend nach Umsetzbarkeit: ';input.focus();$('#moreMenu').hidden=true;$('#navMore').setAttribute('aria-expanded','false');closeDrawerForNavigation();input.dispatchEvent(new Event('input'))});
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
function updateAuthUI(){input.disabled=busy;send.disabled=busy;attachButton.disabled=busy;addButton.disabled=busy;input.placeholder='Stelle deine Frage...';if(busy){addMenu.hidden=true;addButton.setAttribute('aria-expanded','false')}}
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
 document.body.dataset.theme=theme;document.body.classList.toggle('reduce-motion',!!settings.reduceMotion);document.body.classList.toggle('no-space',settings.spaceBackground===false);document.body.classList.toggle('relaxed-reading',!!settings.relaxedReading);document.body.classList.toggle('high-contrast',!!settings.highContrast);document.body.classList.toggle('larger-controls',!!settings.largerControls);
 document.querySelector('.shell').classList.toggle('compact',!!settings.compactMode);document.querySelector('.sidebar').classList.toggle('hide-history',settings.showHistory===false);
 document.querySelectorAll('.theme-choice').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));
 document.querySelectorAll('.colorpick').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.color===(settings.color||'#48a9ff'))));
}
applySettings();
if(chats.length){const lastChat=[...chats].sort((a,b)=>(b.updated||0)-(a.updated||0))[0];openChat(lastChat.id)}else{createChat(null,false)}
check();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
window.__logicxBootReady?.();

/* Installierbare LogicX-Web-App (PWA) */
(()=>{
 const sidebarBottom=document.querySelector('.side-bottom');
 if(!sidebarBottom)return;
 const installButton=document.createElement('button');
 installButton.className='side-action';
 installButton.id='installAppButton';
 installButton.type='button';
 installButton.setAttribute('aria-label','LogicX als App installieren');
 installButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>App installieren</span>';
 const installStyle=document.createElement('style');
 installStyle.id='logicx-install-floating';
 installStyle.textContent=`
@media(max-width:720px){
 #installAppButton{
  position:fixed!important;z-index:90!important;
  top:calc(58px + env(safe-area-inset-top))!important;right:12px!important;
  display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;
  width:auto!important;min-width:0!important;min-height:38px!important;height:38px!important;
  margin:0!important;padding:7px 11px!important;gap:7px!important;
  border:1px solid #7864bf!important;border-radius:12px!important;
  background:linear-gradient(115deg,#231849,#122b4b)!important;
  color:#f0eaff!important;box-shadow:0 8px 28px #0007!important;
  font:600 12px/1 system-ui,sans-serif!important;white-space:nowrap!important;
 }
 #installAppButton svg{width:17px!important;height:17px!important;flex:0 0 17px!important}
 .shell:has(#welcome[hidden]) #installAppButton{top:calc(10px + env(safe-area-inset-top))!important}
 #installAppButton[hidden]{display:none!important}
}`;
 document.head.append(installStyle);
 const settingsButton=document.getElementById('sidebarSettings');
 sidebarBottom.insertBefore(installButton,settingsButton||sidebarBottom.firstChild);

 const backdrop=document.createElement('div');
 backdrop.className='modal-backdrop';
 backdrop.id='installAppBackdrop';
 backdrop.innerHTML='<section class="modal small-modal" role="dialog" aria-modal="true" aria-labelledby="installAppTitle"><div class="modal-head"><div><h2 id="installAppTitle">LogicX installieren</h2><p>Füge LogicX als App zu deinem Gerät hinzu.</p></div><button class="modal-x" id="closeInstallApp" type="button" aria-label="Schließen">×</button></div><p class="muted-note" id="installAppInstructions"></p><div class="modal-actions"><button type="button" class="primary" id="doneInstallApp">Okay</button></div></section>';
 document.body.append(backdrop);
 const closeInstructions=()=>backdrop.classList.remove('open');
 document.getElementById('closeInstallApp').addEventListener('click',closeInstructions);
 document.getElementById('doneInstallApp').addEventListener('click',closeInstructions);
 backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeInstructions()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeInstructions()});

 let deferredInstallPrompt=null;
 const isInstalled=()=>Boolean(window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true);
 const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const syncInstallButton=()=>{installButton.hidden=isInstalled()};
 syncInstallButton();
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  syncInstallButton();
 });
 window.addEventListener('appinstalled',()=>{
  deferredInstallPrompt=null;
  installButton.hidden=true;
  showToast('LogicX wurde als App installiert.');
 });
 window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',syncInstallButton);
 installButton.addEventListener('click',async()=>{
  closeDrawerForNavigation();
  if(deferredInstallPrompt){
   const promptEvent=deferredInstallPrompt;
   deferredInstallPrompt=null;
   try{
    await promptEvent.prompt();
    const choice=await promptEvent.userChoice;
    if(choice?.outcome==='accepted'){
     installButton.hidden=true;
     showToast('LogicX wurde installiert.');
    }else{
     showToast('Installation wurde nicht abgeschlossen.');
    }
    return;
   }catch{}
  }
  const instructions=document.getElementById('installAppInstructions');
  instructions.textContent=isIOS()
   ?'Auf iPhone oder iPad: Öffne LogicX in Safari, tippe auf „Teilen“ und wähle anschließend „Zum Home-Bildschirm“.'
   :'Öffne das Browser-Menü (⋮ oder „Teilen“) und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.';
  backdrop.classList.add('open');
 });
})();
