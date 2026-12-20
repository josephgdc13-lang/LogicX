const $=s=>document.querySelector(s);
const form=$('#form'),input=$('#prompt'),send=$('#send'),messagesEl=$('#messages'),welcome=$('#welcome'),scrollEl=$('#messagesScroll'),statusEl=$('#status'),historyEl=$('#history');
const STORE='logicx-conversations-v2',SETTINGS='logicx-settings-v1';
let chats=[];let currentId=null;let busy=false;let settings={name:'Mein Account',color:'#48a9ff'};
try{chats=JSON.parse(localStorage.getItem(STORE)||'[]');if(!Array.isArray(chats))chats=[]}catch{chats=[]}
try{settings={...settings,...JSON.parse(localStorage.getItem(SETTINGS)||'{}')}}catch{}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(chats))}catch{}}
function saveSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify(settings))}catch{}}
function current(){return chats.find(c=>c.id===currentId)}
function status(ok,label){statusEl.innerHTML='<i class="dot '+(ok?'':'off')+'"></i><span>'+label+'</span>'}
function titleFrom(msgs){const m=msgs.find(x=>x.role==='user');return m?m.content.slice(0,34)+(m.content.length>34?'…':''):'Neuer Chat'}
function renderHistory(){historyEl.innerHTML='';[...chats].reverse().forEach(c=>{const b=document.createElement('button');b.textContent=c.title||'Neuer Chat';b.className=c.id===currentId?'active':'';b.title=c.title||'Neuer Chat';b.addEventListener('click',()=>openChat(c.id));historyEl.append(b)})}
function render(){const c=current();const msgs=c?.messages||[];messagesEl.innerHTML='';welcome.hidden=msgs.length>0;scrollEl.hidden=msgs.length===0;$('#chatTitle').textContent=c?.title||'Neuer Chat';for(const m of msgs){const row=document.createElement('div');row.className='msg '+m.role;if(m.role==='assistant'){const av=document.createElement('div');av.className='avatar-ai';av.textContent='X';row.append(av)}const wrap=document.createElement('div');wrap.className='bubble';const b=document.createElement('div');b.textContent=m.content;wrap.append(b);if(m.sources?.length){const src=document.createElement('div');src.className='sources';src.textContent='Quellen';m.sources.forEach(s=>{const a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=s.title||s.url;src.append(a)});wrap.append(src)}row.append(wrap);messagesEl.append(row)}renderHistory();requestAnimationFrame(()=>{scrollEl.scrollTop=scrollEl.scrollHeight})}
function createChat(){const id=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();chats.push({id,title:'Neuer Chat',messages:[],updated:Date.now()});currentId=id;persist();render();input.focus();if(innerWidth<=720)$('#sidebar').classList.add('collapsed')}
function openChat(id){currentId=id;render();if(innerWidth<=720)$('#sidebar').classList.add('collapsed')}
function add(role,content,sources=[]){const c=current();if(!c)return;c.messages.push({role,content,sources});c.updated=Date.now();if(role==='user'&&c.messages.filter(m=>m.role==='user').length===1)c.title=titleFrom(c.messages);persist();render()}
async function check(){try{const r=await fetch('/api/status');const d=await r.json();status(!!d.configured,d.configured?'KI verbunden':'API-Schlüssel fehlt')}catch{status(false,'Server nicht erreichbar')}}
async function submit(text){const value=(text??input.value).trim();if(!value||busy)return;if(!currentId)createChat();add('user',value);input.value='';input.style.height='auto';busy=true;send.disabled=true;const typing=document.createElement('div');typing.className='typing';typing.textContent='LogicX denkt nach…';messagesEl.append(typing);scrollEl.hidden=false;scrollEl.scrollTop=scrollEl.scrollHeight;try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:current().messages.map(m=>({role:m.role,content:m.content}))})});const data=await r.json();typing.remove();if(!r.ok)throw new Error(data.error||'Die Anfrage ist fehlgeschlagen.');add('assistant',data.content,data.sources||[])}catch(e){typing.remove();add('assistant','Entschuldigung – '+e.message)}finally{busy=false;send.disabled=false;input.focus()}}
form.addEventListener('submit',e=>{e.preventDefault();submit()});
input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,160)+'px'});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}});
document.querySelectorAll('.suggestions button').forEach(b=>b.addEventListener('click',()=>submit(b.textContent)));
$('#newChat').addEventListener('click',createChat);
$('#toggleSidebar').addEventListener('click',()=>$('#sidebar').classList.toggle('collapsed'));
$('#navLibrary').addEventListener('click',()=>{renderHistory();$('#chatTitle').textContent='Bibliothek · deine Chats';if(innerWidth<=720)$('#sidebar').classList.remove('collapsed')});
$('#navProjects').addEventListener('click',()=>alert('Projekte sind in dieser LogicX-Version noch nicht verfügbar. Deine Chats findest du unter „Letzte Chats“.'));
function showSettings(){$('#displayName').value=settings.name||'Mein Account';$('#settingsBackdrop').classList.add('open')}
function closeSettings(){$('#settingsBackdrop').classList.remove('open')}
$('#profileButton').addEventListener('click',showSettings);$('#closeSettings').addEventListener('click',closeSettings);$('#settingsBackdrop').addEventListener('click',e=>{if(e.target.id==='settingsBackdrop')closeSettings()});
document.querySelectorAll('.colorpick').forEach(b=>b.addEventListener('click',()=>{settings.color=b.dataset.color;document.documentElement.style.setProperty('--blue',settings.color);document.querySelectorAll('.colorpick').forEach(x=>x.style.outline=x===b?'2px solid white':'none')}));
$('#saveSettings').addEventListener('click',()=>{settings.name=$('#displayName').value.trim().slice(0,32)||'Mein Account';saveSettings();applySettings();closeSettings()});
$('#clearHistory').addEventListener('click',()=>{if(confirm('Möchtest du wirklich alle lokal gespeicherten Chats auf diesem Gerät löschen?')){chats=[];currentId=null;persist();render();closeSettings()}});
function applySettings(){const name=settings.name||'Mein Account';$('#profileName').textContent=name;$('#userAvatar').textContent=name.slice(0,1).toUpperCase();document.documentElement.style.setProperty('--blue',settings.color||'#48a9ff')}
applySettings();
if(chats.length){currentId=chats.sort((a,b)=>(b.updated||0)-(a.updated||0))[0].id;render()}else render();
check();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));