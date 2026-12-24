const demoRequests = [
  {id:"AG-1048",customer:"Mara Beispiel",email:"mara@example.test",phone:"+49 170 0000001",category:"Garten & Außenanlagen",title:"Gartenpflege im Frühjahr",location:"Wernigerode",message:"Wir würden gern unseren Vorgarten und die Hecke schneiden lassen. Haben Sie in den nächsten zwei Wochen einen Termin frei? Bitte schicken Sie uns zunächst eine grobe Kostenschätzung.",priority:"Normal",status:"Neu",received:"Heute, 09:42",amount:420},
  {id:"AG-1047",customer:"Tom Muster",email:"tom@example.test",phone:"+49 170 0000002",category:"Hausmeisterservice",title:"Regelmäßige Objektbetreuung",location:"Halberstadt",message:"Wir suchen Unterstützung für die regelmäßige Kontrolle unseres kleinen Mehrfamilienhauses. Interessant wäre ein monatliches Angebot.",priority:"Hoch",status:"In Bearbeitung",received:"Heute, 08:15",amount:290},
  {id:"AG-1046",customer:"Lena Demo",email:"lena@example.test",phone:"+49 170 0000003",category:"Reinigung",title:"Treppenhausreinigung",location:"Ilsenburg",message:"Könnten Sie ein Angebot für die Reinigung unseres Treppenhauses erstellen? Drei Etagen, wöchentlich.",priority:"Normal",status:"Angebot erstellt",received:"Gestern",amount:180},
  {id:"AG-1045",customer:"Jonas Platzhalter",email:"jonas@example.test",phone:"+49 170 0000004",category:"Reparatur",title:"Kleine Reparaturarbeiten",location:"Blankenburg",message:"Es gibt mehrere kleine Dinge im Haus, die geprüft werden müssten. Können wir einen Besichtigungstermin vereinbaren?",priority:"Niedrig",status:"Erledigt",received:"23. Dez.",amount:150}
];
const demoQuotes = [
  {id:"ANG-020",requestId:"AG-1046",customer:"Lena Demo",service:"Treppenhausreinigung",amount:180,validUntil:"2027-01-15",details:"Wöchentliche Reinigung des Treppenhauses, drei Etagen.",notes:"Material inklusive, sofern nicht anders vereinbart.",status:"Entwurf",created:"Gestern"}
];
const storageKeys = {requests:"auftraggpt-requests-v1",quotes:"auftraggpt-quotes-v1"};
function readStore(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback;}catch{return fallback;}}
let requests=readStore(storageKeys.requests,demoRequests);
let quotes=readStore(storageKeys.quotes,demoQuotes);
let activeView="dashboard";
let activeFilter="Alle";
let query="";
let selectedRequestId=null;
let toastTimer;
const root=document.getElementById("viewRoot");
const money=value=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number(value)||0);
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
const initials=name=>String(name||"??").split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
function save(){try{localStorage.setItem(storageKeys.requests,JSON.stringify(requests));localStorage.setItem(storageKeys.quotes,JSON.stringify(quotes));}catch{notify("Speichern ist in diesem Browser nicht verfügbar.");}}
function notify(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400);}
function statusClass(status){return status==="Neu"?"status-new":status==="In Bearbeitung"?"status-progress":status==="Angebot erstellt"?"status-quote":status==="Überfällig"?"status-overdue":"status-done";}
function statusPill(status){return '<span class="status-pill '+statusClass(status)+'">'+esc(status)+'</span>';}
function setView(view){activeView=view;document.querySelectorAll("[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===view));render();}
function heading(kicker,title,subtitle,action){return '<div class="page-heading"><div><span class="eyebrow">'+kicker+'</span><h1>'+title+'</h1><p>'+subtitle+'</p></div><div class="heading-actions">'+(action||"")+'</div></div>';}
function newRequestButton(){return '<button class="primary-button" type="button" data-action="new-request">＋ Anfrage erfassen</button>';}
function stat(label,value,foot,icon){return '<article class="stat-card"><div class="stat-top"><span>'+label+'</span><span class="stat-icon">'+icon+'</span></div><div class="stat-value">'+value+'</div><div class="stat-foot">'+foot+'</div></article>';}
function customerCell(name,email){return '<div class="customer-cell"><div class="customer-avatar">'+esc(initials(name))+'</div><div><strong>'+esc(name)+'</strong><span>'+esc(email||"Keine E-Mail hinterlegt")+'</span></div></div>';}
function requestRows(list){if(!list.length)return '<div class="empty-cell">Keine passenden Anfragen gefunden.</div>';return list.map(item=>'<div class="request-row"><div>'+customerCell(item.customer,item.email)+'</div><div class="service-cell"><strong>'+esc(item.title)+'</strong><span>'+esc(item.category)+'</span></div><div>'+statusPill(item.status)+'</div><div class="row-date">'+esc(item.received)+'</div></div>').join("");}
function renderDashboard(){
 const open=requests.filter(r=>r.status!=="Erledigt").length;
 const newCount=requests.filter(r=>r.status==="Neu").length;
 const quoteCount=quotes.length;
 const volume=quotes.reduce((sum,q)=>sum+Number(q.amount||0),0);
 const recent=requests.slice(0,4);
 return heading("DEIN ARBEITSPLATZ","Guten Tag! 👋","Hier siehst du, was in deinem Betrieb gerade ansteht.",newRequestButton())+
 '<div class="stat-grid">'+
 stat("Offene Anfragen",open,'<span class="positive">↗ '+newCount+' neu</span> · wartet auf Bearbeitung',"↙")+
 stat("Angebotsentwürfe",quoteCount,"Noch nicht automatisch versendet","▤")+
 stat("Geschätztes Angebotsvolumen",money(volume),"Summe deiner Entwürfe","€")+
 stat("Erledigte Aufträge",requests.filter(r=>r.status==="Erledigt").length,"Aus deinen Demo-Aufträgen","✓")+
 '</div><div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h2>Neueste Anfragen</h2><p>Behalte neue Kundenwünsche im Blick.</p></div><button class="text-button" data-view="requests">Alle Anfragen →</button></div><div class="request-list">'+requestRows(recent)+'</div></section><section class="panel"><div class="panel-heading"><div><h2>Was heute wichtig ist</h2><p>Deine nächsten sinnvollen Schritte.</p></div><span class="status-pill status-new">Übersicht</span></div><div class="activity-list"><div class="activity-item"><span class="activity-dot"></span><div><strong>'+newCount+' neue Anfragen prüfen</strong><p>Kontaktiere Interessenten und kläre offene Fragen.</p></div></div><div class="activity-item"><span class="activity-dot" style="background:#e8b65d;box-shadow:0 0 0 4px #fff4e0"></span><div><strong>Angebote nachfassen</strong><p>Prüfe, ob Kunden noch Informationen benötigen.</p></div></div><div class="activity-item"><span class="activity-dot" style="background:#43ad80;box-shadow:0 0 0 4px #e8f7f0"></span><div><strong>Aufträge abschließen</strong><p>Aktualisiere den Status nach erledigter Arbeit.</p></div></div></div></section></div>'+
 '<section class="workflow-strip"><div class="workflow-step"><span>01 · EINGANG</span><strong>Anfrage erfassen</strong><p>Nachrichten an einem Ort sammeln.</p></div><div class="workflow-step"><span>02 · KLÄREN</span><strong>Bedarf verstehen</strong><p>Details prüfen und Rückfragen notieren.</p></div><div class="workflow-step"><span>03 · PLANEN</span><strong>Angebot vorbereiten</strong><p>Leistung und Preis kalkulieren.</p></div><div class="workflow-step"><span>04 · ABSCHLIESSEN</span><strong>Status aktualisieren</strong><p>Den Auftrag im Blick behalten.</p></div></section>';
}
function renderRequests(){
 const list=requests.filter(r=>(activeFilter==="Alle"||r.status===activeFilter)&&([r.id,r.customer,r.title,r.category,r.location,r.message].join(" ").toLowerCase().includes(query)));
 const filters=["Alle","Neu","In Bearbeitung","Angebot erstellt","Erledigt"];
 return heading("KUNDENKONTAKT","Anfragen","Alle Kundenwünsche an einem Ort – vom ersten Kontakt bis zum Auftrag.",newRequestButton())+
 '<section class="table-panel"><div class="table-toolbar"><div class="filter-group">'+filters.map(f=>'<button class="filter-button '+(activeFilter===f?"active":"")+'" type="button" data-filter="'+f+'">'+f+'</button>').join("")+'</div><span style="font-size:9px;color:#99a3b2">'+list.length+' von '+requests.length+' Anfragen</span></div><div class="table-scroll"><table><thead><tr><th>ANFRAGE / KUNDE</th><th>LEISTUNG</th><th>EINGANG</th><th>PRIORITÄT</th><th>STATUS</th><th></th></tr></thead><tbody>'+(list.length?list.map(r=>'<tr><td>'+customerCell(r.customer,r.email)+'<span style="display:block;margin:5px 0 0 38px;color:#a1aaba;font-size:8px">'+esc(r.id)+'</span></td><td><strong>'+esc(r.title)+'</strong><br><span style="color:#9aa4b4">'+esc(r.location||r.category)+'</span></td><td>'+esc(r.received)+'</td><td>'+esc(r.priority)+'</td><td>'+statusPill(r.status)+'</td><td><button class="table-action" type="button" data-open="'+r.id+'">Öffnen →</button></td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">Keine Anfragen gefunden.</td></tr>')+'</tbody></table></div></section>';
}
function renderQuotes(){
 return heading("ANGEBOTE","Angebote","Bereite klare Angebotsentwürfe vor und behalte den Überblick.",'<button class="secondary-button" data-view="requests" type="button">＋ Aus Anfrage erstellen</button>')+
 '<div class="quote-grid">'+(quotes.length?quotes.map(q=>'<article class="quote-card"><div class="quote-card-top"><span class="eyebrow">'+esc(q.id)+'</span>'+statusPill(q.status)+'</div><h3>'+esc(q.service)+'</h3><p>Für '+esc(q.customer)+'</p><div class="quote-amount">'+money(q.amount)+'</div><div class="quote-meta"><span>Erstellt: '+esc(q.created||"Gerade eben")+'</span><button class="table-action" data-quote="'+q.id+'" type="button">Entwurf ansehen →</button></div></article>').join(""):'<div class="panel" style="padding:28px;color:#929db0;font-size:10px">Noch keine Angebotsentwürfe. Öffne eine Anfrage und erstelle dein erstes Angebot.</div>')+'</div><div class="notice-box">Hinweis: Die Angebote sind unverbindliche Entwürfe. AuftragGPT versendet keine E-Mails und erstellt keine rechtsverbindlichen Dokumente.</div>';
}
function renderCustomers(){
 const map=new Map();
 requests.forEach(r=>{const key=(r.email||r.customer).toLowerCase();if(!map.has(key))map.set(key,{name:r.customer,email:r.email,phone:r.phone,count:0,volume:0});const c=map.get(key);c.count++;c.volume+=Number(r.amount||0);});
 const customers=[...map.values()];
 return heading("KONTAKTE","Kunden","Ein schneller Überblick über Kontakte aus deinen Anfragen.",newRequestButton())+
 '<div class="customer-grid">'+customers.map(c=>'<article class="customer-card"><div class="customer-avatar">'+esc(initials(c.name))+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.email||"Keine E-Mail")+'<br>'+esc(c.phone||"Keine Telefonnummer")+'</p><div class="customer-stat"><span>'+c.count+' Anfrage(n)</span><strong>'+money(c.volume)+'</strong></div></article>').join("")+'</div>';
}
function renderWorkflow(){
 const cards=[["⌕","Anfragen bündeln","Ein gemeinsamer Eingang für E-Mail, Website und Messenger. So geht keine Anfrage unter."],["✦","KI-Zusammenfassungen","Nachrichten automatisch strukturieren und wichtige Rückfragen vorschlagen."],["▤","Angebote vorbereiten","Aus bestätigten Leistungsdaten einen Angebotsentwurf erzeugen."],["↗","Termine & Erinnerungen","Rückmeldungen, Fristen und nächste Schritte im Blick behalten."],["⌁","WhatsApp & E-Mail","Kundennachrichten mit offiziellen Schnittstellen verbinden."],["▣","Team & Kundenportal","Aufgaben verteilen und Kunden einen sicheren Status geben."]];
 return heading("PRODUKTPLAN","Dein Arbeitsablauf","Diese Bausteine zeigen, wohin sich AuftragGPT entwickeln kann.","")+
 '<div class="workflow-board">'+cards.map(c=>'<article class="workflow-card"><div class="workflow-icon">'+c[0]+'</div><h3>'+c[1]+'</h3><p>'+c[2]+'</p><span class="planned-label">Für spätere Version geplant</span></article>').join("")+'</div><div class="notice-box">Die aktuelle Website ist ein interaktiver Prototyp. Es gibt noch keine echte KI-Verarbeitung, keine WhatsApp-/E-Mail-Verbindung und keine Nutzerkonten. Verwende deshalb keine echten Kunden- oder vertraulichen Geschäftsdaten.</div>';
}
function renderSettings(){
 return heading("KONTO","Einstellungen","Demo-Umgebung und Datenverwaltung.","")+
 '<div class="settings-grid"><section class="settings-card"><h3>Arbeitsbereich</h3><p>Die aktuelle Oberfläche nutzt einen lokalen Demo-Arbeitsbereich.</p><div class="settings-line"><span>Name</span><span>Nordlicht Service</span></div><div class="settings-line"><span>Modus</span><span>Nur Demo</span></div><div class="settings-line"><span>Speicherung</span><span>Dieser Browser</span></div></section><section class="settings-card"><h3>Datenschutz & Sicherheit</h3><p>Diese Version hat keine Anmeldung, keinen Server-Speicher und keine Rollenverwaltung.</p><div class="settings-line"><span>Cloud-Synchronisierung</span><span>Nicht aktiv</span></div><div class="settings-line"><span>KI-Verarbeitung</span><span>Nicht aktiv</span></div><div class="settings-line"><span>Externe Integrationen</span><span>Nicht aktiv</span></div></section><section class="settings-card"><h3>Demo-Daten</h3><p>Du kannst die Beispieldaten jederzeit wiederherstellen.</p><div class="settings-line"><span>Anfragen</span><span>'+requests.length+'</span></div><div class="settings-line"><span>Angebotsentwürfe</span><span>'+quotes.length+'</span></div><button class="secondary-button" style="margin-top:11px" data-action="reset-demo" type="button">Demo zurücksetzen</button></section><section class="settings-card"><h3>Geplantes Preismodell</h3><p>Unverbindliche Planung – noch keine Abos, Zahlungen oder kostenpflichtigen Funktionen.</p><div class="settings-line"><span>Starter</span><span>0 € / Monat</span></div><div class="settings-line"><span>Plus (geplant)</span><span>19 € / Monat</span></div><div class="settings-line"><span>Team (geplant)</span><span>49 € / Monat</span></div></section></div>';
}
function render(){
 const views={dashboard:renderDashboard,requests:renderRequests,quotes:renderQuotes,customers:renderCustomers,workflow:renderWorkflow,settings:renderSettings};
 root.innerHTML=(views[activeView]||renderDashboard)();
 const labels={dashboard:"Überblick",requests:"Anfragen",quotes:"Angebote",customers:"Kunden",workflow:"Arbeitsablauf",settings:"Einstellungen"};
 document.getElementById("crumbCurrent").textContent=labels[activeView]||"Überblick";
 document.getElementById("navRequestCount").textContent=requests.filter(r=>r.status==="Neu").length;
}
function openDialog(id){const el=document.getElementById(id);if(el&&typeof el.showModal==="function")el.showModal();}
function closeDialog(id){const el=document.getElementById(id);if(el)el.close();}
function openNewRequest(){document.getElementById("requestForm").reset();openDialog("requestModal");}
function showRequest(id){
 const r=requests.find(item=>item.id===id);if(!r)return;selectedRequestId=id;
 document.getElementById("detailContent").innerHTML='<div class="detail-top"><div><span class="eyebrow">'+esc(r.id)+' · '+esc(r.category)+'</span><h2>'+esc(r.title)+'</h2><div class="detail-customer">'+esc(r.customer)+' · '+esc(r.received)+'</div></div><button class="modal-close" data-close="detailModal" type="button" aria-label="Schließen">×</button></div><div class="detail-info"><div><span>Status</span><strong>'+esc(r.status)+'</strong></div><div><span>Priorität</span><strong>'+esc(r.priority)+'</strong></div><div><span>Ort</span><strong>'+esc(r.location||"Nicht angegeben")+'</strong></div><div><span>Kontakt</span><strong>'+esc(r.email||r.phone||"Nicht angegeben")+'</strong></div></div><div class="detail-message">'+esc(r.message)+'</div><div class="notice-box" style="margin-top:0">Analyse-Vorschlag (Demo): Prüfe Leistungsumfang, gewünschtes Zeitfenster und mögliche Zusatzkosten. Dies ist eine feste Beispielhilfe, keine echte KI-Auswertung.</div><div class="detail-actions"><button class="primary-button" data-action="make-quote" data-id="'+r.id+'" type="button">Angebot vorbereiten →</button><button class="secondary-button" data-action="cycle-status" data-id="'+r.id+'" type="button">Status ändern</button></div>';
 openDialog("detailModal");
}
function openQuote(requestId){
 const form=document.getElementById("quoteForm");form.reset();
 const r=requests.find(item=>item.id===requestId);
 form.elements.requestId.value=r?r.id:"";
 form.elements.customer.value=r?r.customer:"";
 form.elements.service.value=r?r.title:"";
 form.elements.amount.value=r?r.amount||"": "";
 form.elements.details.value=r?r.message:"";
 if(r)closeDialog("detailModal");
 openDialog("quoteModal");
}
function quoteText(q){
 return "ANGEBOTSENTWURF "+q.id+"\n\nKunde: "+q.customer+"\nLeistung: "+q.service+"\n\nLeistungsbeschreibung:\n"+q.details+"\n\nBetrag (Entwurf): "+money(q.amount)+"\nGültig bis: "+(q.validUntil||"Bitte ergänzen")+"\n\nHinweise: "+(q.notes||"Bitte vor Versand prüfen.")+"\n\nDieser Entwurf ist nicht automatisch versendet und muss vor Verwendung geprüft werden.";
}
async function copyText(text){
 try{await navigator.clipboard.writeText(text);notify("Angebotsentwurf in die Zwischenablage kopiert.");}
 catch{notify("Kopieren wurde vom Browser blockiert. Bitte Text markieren und kopieren.");}
}
document.addEventListener("click",event=>{
 const view=event.target.closest("[data-view]");if(view){setView(view.dataset.view);return;}
 const close=event.target.closest("[data-close]");if(close){closeDialog(close.dataset.close);return;}
 const filter=event.target.closest("[data-filter]");if(filter){activeFilter=filter.dataset.filter;render();return;}
 const open=event.target.closest("[data-open]");if(open){showRequest(open.dataset.open);return;}
 const quote=event.target.closest("[data-quote]");if(quote){const q=quotes.find(item=>item.id===quote.dataset.quote);if(q)copyText(quoteText(q));return;}
 const action=event.target.closest("[data-action]");if(!action)return;
 const name=action.dataset.action;
 if(name==="new-request")openNewRequest();
 if(name==="make-quote")openQuote(action.dataset.id);
 if(name==="cycle-status"){
  const r=requests.find(item=>item.id===action.dataset.id);if(!r)return;
  const order=["Neu","In Bearbeitung","Angebot erstellt","Erledigt"];r.status=order[(order.indexOf(r.status)+1)%order.length];save();render();showRequest(r.id);notify("Status aktualisiert.");
 }
 if(name==="reset-demo"){
  if(confirm("Demo-Daten wirklich zurücksetzen? Eigene Demo-Eingaben in diesem Browser werden gelöscht.")){
   requests=demoRequests.map(r=>({...r}));quotes=demoQuotes.map(q=>({...q}));save();setView("dashboard");notify("Demo-Daten wurden zurückgesetzt.");
  }
 }
});
document.getElementById("requestForm").addEventListener("submit",event=>{
 event.preventDefault();const form=event.currentTarget;const data=Object.fromEntries(new FormData(form).entries());
 const nextNumber=1049+requests.length;
 const title=(data.message.trim().split(/[.!?\n]/)[0]||data.category).slice(0,54);
 requests.unshift({id:"AG-"+nextNumber,customer:data.customer,email:data.email,phone:data.phone,category:data.category,title,location:data.location,message:data.message,priority:data.priority,status:"Neu",received:"Gerade eben",amount:0});
 save();closeDialog("requestModal");activeFilter="Alle";query="";document.getElementById("globalSearch").value="";setView("requests");notify("Anfrage wurde lokal gespeichert.");
});
document.getElementById("quoteForm").addEventListener("submit",event=>{
 event.preventDefault();const form=event.currentTarget;const data=Object.fromEntries(new FormData(form).entries());
 const id="ANG-"+String(21+quotes.length).padStart(3,"0");
 const quote={id,requestId:data.requestId,customer:data.customer,service:data.service,amount:Number(data.amount),validUntil:data.validUntil,details:data.details,notes:data.notes,status:"Entwurf",created:"Gerade eben"};
 quotes.unshift(quote);
 const source=requests.find(r=>r.id===data.requestId);if(source)source.status="Angebot erstellt";
 save();closeDialog("quoteModal");setView("quotes");notify("Angebotsentwurf wurde gespeichert.");
});
document.getElementById("globalSearch").addEventListener("input",event=>{
 query=event.target.value.trim().toLowerCase();activeView="requests";activeFilter="Alle";
 document.querySelectorAll(".nav-item[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="requests"));render();
});
document.getElementById("dismissBanner").addEventListener("click",()=>document.querySelector(".demo-banner").classList.add("hidden"));
document.getElementById("noticeButton").addEventListener("click",()=>notify("Du bist im Demo-Modus. Es gibt keine externen Benachrichtigungen."));
document.addEventListener("keydown",event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();document.getElementById("globalSearch").focus();}});
document.querySelectorAll(".modal").forEach(modal=>modal.addEventListener("click",event=>{if(event.target===modal)modal.close();}));
render();