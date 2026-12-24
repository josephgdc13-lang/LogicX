let requests=[];
let quotes=[];
let currentUser=null;
let saveChain=Promise.resolve();
let activeView="dashboard";
let activeFilter="Alle";
let query="";
let selectedRequestId=null;
let toastTimer;
const root=document.getElementById("viewRoot");
const money=value=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number(value)||0);
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
const initials=name=>String(name||"??").split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
function notify(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
function save(){
 const snapshot=JSON.stringify({requests,quotes});
 saveChain=saveChain.catch(()=>{}).then(async()=>{
  const response=await fetch("/api/data",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:snapshot});
  if(response.status===401){showAuthGate();throw new Error("Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.");}
  if(!response.ok)throw new Error("Die Daten konnten nicht in deinem Konto gespeichert werden.");
 }).catch(error=>{notify(error.message);});
 return saveChain;
}
function analyseRequest(data){
 const raw=String(data.message||"").replace(/\s+/g," ").trim();
 const lower=raw.toLocaleLowerCase("de");
 const categoryRules=[
  ["Garten & Außenanlagen",/\b(garten|rasen|hecke|heckenschnitt|beet|bepflanz|baum|laub|terrasse|zaun)\b/],
  ["Reinigung",/\b(reinig|putz|treppenhaus|fenster|sauber|boden|wischen)\b/],
  ["Hausmeisterservice",/\b(hausmeister|objektbetreuung|mehrfamilienhaus|hausverwaltung|kontrolle|winterdienst)\b/],
  ["Reparatur",/\b(repar|defekt|kaputt|montier|befestig|austausch|undicht|tropft|prüfen|reparieren)\b/]
 ];
 const matched=categoryRules.find(rule=>rule[1].test(lower));
 const category=String(data.category||"").trim().slice(0,80)||(matched?matched[0]:"Sonstiges");
 let title=(raw.split(/[.!?]/)[0]||category).replace(/^(hallo|guten tag|liebes team|ich wollte fragen|wir wollten fragen)[,: ]*/i,"").trim();
 if(title.length>64)title=title.slice(0,61).replace(/\s+\S*$/,"")+"…";
 if(title.length<5)title=category+" – Anfrage";
 const urgent=/\b(dringend|sofort|akut|notfall|heute noch|schnellstmöglich|umgehend)\b/.test(lower);
 const priority=urgent?"Hoch":(data.priority||"Normal");
 let timeWindow="Nicht angegeben";
 const dateMatch=raw.match(/\b(?:am|bis zum|bis spätestens|bis)\s+(\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?)/i);
 if(dateMatch)timeWindow=dateMatch[1];
 else if(/\bübermorgen\b/i.test(raw))timeWindow="Übermorgen (bitte Datum bestätigen)";
 else if(/\bmorgen\b/i.test(raw))timeWindow="Morgen (bitte Datum bestätigen)";
 else if(/\bheute\b/i.test(raw))timeWindow="Heute (bitte Uhrzeit bestätigen)";
 else if(/\bnächste woche\b/i.test(raw))timeWindow="Nächste Woche (Termin abstimmen)";
 else if(/\b(wochenende|vormittag|nachmittag|abends|werktags)\b/i.test(raw))timeWindow="Zeitwunsch erwähnt – konkret abstimmen";
 const quantityMatch=raw.match(/\b(\d+(?:[,.]\d+)?)\s*(m²|qm|m2|meter|metern|etagen|zimmer|fenster|stunden|tage|bäume|hecken)\b/i);
 const quantity=quantityMatch?quantityMatch[0]:"Keine Menge/Größe erkannt";
 const tasks=[];
 const add=(condition,label)=>{if(condition.test(lower)&&!tasks.includes(label))tasks.push(label);};
 if(category==="Garten & Außenanlagen"){
  add(/rasen|wiese|mähen/,"Rasenfläche und Mäharbeiten prüfen");
  add(/hecke|heckenschnitt/,"Hecke / Schnittarbeiten aufnehmen");
  add(/beet|pflanz|blumen/,"Beete und Bepflanzung abstimmen");
  add(/baum|ast|laub/,"Bäume, Äste oder Laub prüfen");
  add(/terrasse|zaun|weg/,"Weitere Außenflächen prüfen");
 }else if(category==="Reinigung"){
  add(/treppenhaus|treppe/,"Treppenhaus und Etagen erfassen");
  add(/fenster|glas/,"Fenster-/Glasflächen erfassen");
  add(/boden|wischen|saugen/,"Bodenreinigung aufnehmen");
  add(/regelmäßig|wöchentlich|monatlich/,"Reinigungsintervall abstimmen");
 }else if(category==="Hausmeisterservice"){
  add(/kontroll|prüf|überwach/,"Kontrollumfang festlegen");
  add(/winterdienst|schnee|streu/,"Winterdienst-Anforderungen prüfen");
  add(/regelmäßig|monatlich|wöchentlich/.test(lower)?/x/:/a^/,"Betreuungsintervall abstimmen");
 }else if(category==="Reparatur"){
  add(/defekt|kaputt|repar|funktioniert nicht/,"Fehlerbild und Reparaturbedarf prüfen");
  add(/montier|befestig|aufbauen/,"Montage-/Befestigungsarbeiten klären");
  add(/undicht|tropft|wasser/,"Mögliche Wasser-/Dichtigkeitsprobleme fachlich prüfen");
 }
 if(!tasks.length)tasks.push("Leistungsumfang anhand der Kundenbeschreibung konkretisieren");
 const questions=[];
 if(!data.location)questions.push("Wo genau soll die Leistung erbracht werden?");
 if(timeWindow==="Nicht angegeben")questions.push("Wann soll die Arbeit stattfinden bzw. bis wann?");
 if(quantity==="Keine Menge/Größe erkannt")questions.push("Welche Fläche, Menge oder Anzahl ist ungefähr betroffen?");
 if(!/\b(foto|bilder|anhang|bild)\b/i.test(raw)&&["Garten & Außenanlagen","Reinigung","Reparatur"].includes(category))questions.push("Können Fotos oder weitere Details zur Einschätzung bereitgestellt werden?");
 if(!/\b(material|gerät|werkzeug|vorhanden|stellen)\b/i.test(raw))questions.push("Sind Material und benötigte Geräte vorhanden oder sollen sie mitgebracht werden?");
 const sentences=raw.split(/(?<=[.!?])\s+/).filter(Boolean);
 const summary=(sentences.slice(0,2).join(" ")||"Kundenanfrage eingegangen.").slice(0,260);
 return {title,category,priority,timeWindow,quantity,summary,tasks,questions,source:"Regelbasierte Automatik",reviewRequired:true};
}
function nextNumber(items,prefix,start){
 const nums=items.map(item=>Number(String(item.id||"").replace(prefix,""))).filter(Number.isFinite);
 return Math.max(start-1,...nums)+1;
}
function prepareQuoteDraft(request){
 const sequence=nextNumber(quotes,"ANG-",21);
 const structured=request.structured||analyseRequest(request);
 const detailLines=structured.tasks.map(task=>"• "+task).join("\n");
 const questionLines=structured.questions.length?structured.questions.map(q=>"• "+q).join("\n"):"• Keine weiteren Pflichtangaben automatisch erkannt.";
 const assumptionLines=(structured.assumptions||[]).map(item=>"• "+item).join("\n");
 const description=structured.quoteDescription||("Vorgeschlagene Leistungen:\n"+detailLines+"\n\nKundenanfrage:\n"+request.message);
 return {
  id:"ANG-"+String(sequence).padStart(3,"0"),
  requestId:request.id,
  customer:request.customer,
  service:structured.quoteTitle||structured.title,
  amount:null,
  validUntil:"",
  details:"LEISTUNGSENTWURF (bitte prüfen)\n"+description+"\n\nVORGESCHLAGENE ARBEITSSCHRITTE\n"+detailLines,
  notes:"Automatisch vorbereitet durch "+(structured.source||"AuftragGPT")+". Nicht geprüft und nicht versendet.\n\nNoch zu klären:\n"+questionLines+(assumptionLines?"\n\nAnnahmen / Unsicherheiten:\n"+assumptionLines:"")+"\n\nPreis, Mengen, Material, Termin und Steuerangaben vor Verwendung ergänzen.",
  status:"Preis ergänzen",
  created:"Gerade eben",
  automated:true,
  source:structured.source||"AuftragGPT"
 };
}

let aiStatus={aiConfigured:false,model:"gemini-3.8-flash",checked:false};
function updateAIButton(){
 const button=document.getElementById("aiConnectButton");
 if(!button)return;
 const active=Boolean(currentUser)&&aiStatus.aiConfigured;
 button.textContent=active?"✦ KI aktiv":"✦ KI gerade nicht verfügbar";
 button.classList.toggle("connected",active);
 button.title=active?"Die KI ist für dein angemeldetes Konto verfügbar.":"Die KI-Verbindung ist momentan nicht verfügbar.";
}
async function refreshAIStatus(){
 try{
  const response=await fetch("/api/status",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw new Error("Status nicht verfügbar");
  aiStatus={...(await response.json()),checked:true};
 }catch{
  aiStatus={aiConfigured:false,checked:true,model:"gemini-3.8-flash"};
 }
 updateAIButton();
}

function statusClass(status){return status==="Neu"?"status-new":status==="Strukturiert"?"status-structured":status==="Preis ergänzen"?"status-price":status==="In Bearbeitung"?"status-progress":status==="Angebot erstellt"?"status-quote":status==="Überfällig"?"status-overdue":"status-done";}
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
 const greeting=currentUser?"Willkommen, "+esc(currentUser.name)+"!":"Willkommen bei AuftragGPT!";
 const emptyNote=requests.length?"Behalte neue Kundenwünsche im Blick.":"Dein Arbeitsbereich ist bereit. Erfasse deine erste Anfrage, um loszulegen.";
 return heading("DEIN ARBEITSPLATZ",greeting,emptyNote,newRequestButton())+
 '<div class="stat-grid">'+
 stat("Offene Anfragen",open,'<span class="positive">↗ '+newCount+' neu</span> · wartet auf Bearbeitung',"↙")+
 stat("Angebotsentwürfe",quoteCount,"Noch nicht automatisch versendet","▤")+
 stat("Angebotsvolumen",money(volume),"Summe deiner Entwürfe","€")+
 stat("Erledigte Aufträge",requests.filter(r=>r.status==="Erledigt").length,"Aus deinem Konto","✓")+
 '</div><div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h2>Neueste Anfragen</h2><p>Deine zuletzt erfassten Kundenwünsche.</p></div><button class="text-button" data-view="requests">Alle Anfragen →</button></div><div class="request-list">'+requestRows(recent)+'</div></section><section class="panel"><div class="panel-heading"><div><h2>Was als Nächstes ansteht</h2><p>Deine nächsten sinnvollen Schritte.</p></div><span class="status-pill status-new">Übersicht</span></div><div class="activity-list"><div class="activity-item"><span class="activity-dot"></span><div><strong>'+newCount+' neue Anfragen prüfen</strong><p>Kontaktiere Interessenten und kläre offene Fragen.</p></div></div><div class="activity-item"><span class="activity-dot" style="background:#e8b65d;box-shadow:0 0 0 4px #fff4e0"></span><div><strong>Angebote nachfassen</strong><p>Prüfe, ob Kunden noch Informationen benötigen.</p></div></div><div class="activity-item"><span class="activity-dot" style="background:#43ad80;box-shadow:0 0 0 4px #e8f7f0"></span><div><strong>Aufträge abschließen</strong><p>Aktualisiere den Status nach erledigter Arbeit.</p></div></div></div></section></div>'+
 '<section class="workflow-strip"><div class="workflow-step"><span>01 · EINGANG</span><strong>Anfrage erfassen</strong><p>Nachrichten an einem Ort sammeln.</p></div><div class="workflow-step"><span>02 · KLÄREN</span><strong>Bedarf verstehen</strong><p>Details prüfen und Rückfragen notieren.</p></div><div class="workflow-step"><span>03 · PLANEN</span><strong>Angebot vorbereiten</strong><p>Leistung und Preis kalkulieren.</p></div><div class="workflow-step"><span>04 · ABSCHLIESSEN</span><strong>Status aktualisieren</strong><p>Den Auftrag im Blick behalten.</p></div></section>';
}
function renderRequests(){
 const list=requests.filter(r=>(activeFilter==="Alle"||r.status===activeFilter)&&([r.id,r.customer,r.title,r.category,r.location,r.message].join(" ").toLowerCase().includes(query)));
 const filters=["Alle","Neu","Strukturiert","In Bearbeitung","Angebot erstellt","Erledigt"];
 return heading("KUNDENKONTAKT","Anfragen","Alle Kundenwünsche an einem Ort – vom ersten Kontakt bis zum Auftrag.",newRequestButton())+
 '<section class="table-panel"><div class="table-toolbar"><div class="filter-group">'+filters.map(f=>'<button class="filter-button '+(activeFilter===f?"active":"")+'" type="button" data-filter="'+f+'">'+f+'</button>').join("")+'</div><span style="font-size:9px;color:#99a3b2">'+list.length+' von '+requests.length+' Anfragen</span></div><div class="table-scroll"><table><thead><tr><th>ANFRAGE / KUNDE</th><th>LEISTUNG</th><th>EINGANG</th><th>PRIORITÄT</th><th>STATUS</th><th></th></tr></thead><tbody>'+(list.length?list.map(r=>'<tr><td>'+customerCell(r.customer,r.email)+'<span style="display:block;margin:5px 0 0 38px;color:#a1aaba;font-size:8px">'+esc(r.id)+'</span></td><td><strong>'+esc(r.title)+'</strong><br><span style="color:#9aa4b4">'+esc(r.location||r.category)+'</span></td><td>'+esc(r.received)+'</td><td>'+esc(r.priority)+'</td><td>'+statusPill(r.status)+'</td><td><button class="table-action" type="button" data-open="'+r.id+'">Öffnen →</button></td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">Keine Anfragen gefunden.</td></tr>')+'</tbody></table></div></section>';
}
function renderQuotes(){
 return heading("ANGEBOTE","Angebote","Automatisch vorbereitete Entwürfe – prüfe Umfang und ergänze deinen Preis.",'<button class="secondary-button" data-view="requests" type="button">＋ Anfragen öffnen</button>')+
 '<div class="quote-grid">'+(quotes.length?quotes.map(q=>'<article class="quote-card"><div class="quote-card-top"><span class="eyebrow">'+esc(q.id)+'</span>'+statusPill(q.status)+'</div><h3>'+esc(q.service)+'</h3><p>Für '+esc(q.customer)+(q.automated?' · automatisch vorbereitet':'')+'</p><div class="quote-amount">'+(q.amount===null||q.amount===undefined||q.amount===""?'<span style="font-size:15px;color:#b17b27">Preis ergänzen</span>':money(q.amount))+'</div><div class="quote-meta"><span>Erstellt: '+esc(q.created||"Gerade eben")+'</span><button class="table-action" data-edit-quote="'+q.id+'" type="button">'+(q.amount===null||q.amount===undefined||q.amount===""?"Preis ergänzen →":"Entwurf bearbeiten →")+'</button></div></article>').join(""):'<div class="panel" style="padding:28px;color:#929db0;font-size:10px">Noch keine Angebotsentwürfe. Neue Anfragen erzeugen automatisch einen Entwurf.</div>')+'</div><div class="notice-box">Automatische Entwürfe enthalten eine Leistungsbeschreibung und erkannte offene Fragen. Ein Preis wird absichtlich nicht erfunden: Ergänze deine echten Betriebs-Preise und prüfe jeden Entwurf, bevor du ihn versendest. Es findet kein automatischer Versand statt.</div>';
}

function renderCustomers(){
 const map=new Map();
 requests.forEach(r=>{const key=(r.email||r.customer).toLowerCase();if(!map.has(key))map.set(key,{name:r.customer,email:r.email,phone:r.phone,count:0,volume:0});const c=map.get(key);c.count++;c.volume+=Number(r.amount||0);});
 const customers=[...map.values()];
 return heading("KONTAKTE","Kunden","Ein schneller Überblick über Kontakte aus deinen Anfragen.",newRequestButton())+
 '<div class="customer-grid">'+customers.map(c=>'<article class="customer-card"><div class="customer-avatar">'+esc(initials(c.name))+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.email||"Keine E-Mail")+'<br>'+esc(c.phone||"Keine Telefonnummer")+'</p><div class="customer-stat"><span>'+c.count+' Anfrage(n)</span><strong>'+money(c.volume)+'</strong></div></article>').join("")+'</div>';
}
function renderWorkflow(){
 const cards=[
  ["✦","KI-Analyse","Nach dem Anmelden steht die Gemini-Analyse automatisch zur Verfügung."],
  ["▦","Auftrag strukturieren","Leistungsart, Dringlichkeit, Zeitwunsch, Arbeitsschritte und fehlende Angaben werden zusammengefasst."],
  ["▤","Angebot vorbereiten","Zu jeder neuen Anfrage wird automatisch ein Entwurf mit Leistungsbeschreibung erstellt."],
  ["€","Preis selbst prüfen","Gemini erfindet keine Preise. Ergänze deine echten Betriebs-Preise und prüfe alle Positionen."],
  ["⌁","WhatsApp & E-Mail","Offizielle Schnittstellen können später angebunden werden; aktuell nicht aktiv."],
  ["▣","Deine Kontodaten","Aufträge und Angebotsentwürfe werden deinem Konto zugeordnet in der Datenbank gespeichert."]
 ];
 return heading("AUTOMATISIERUNG","So arbeitet AuftragGPT","Deine Aufträge bleiben in deinem persönlichen Konto. Die KI ist automatisch verfügbar, solange der Server eingerichtet ist.","")+
 '<div class="workflow-board">'+cards.map((item,index)=>'<article class="workflow-card"><div class="workflow-icon">'+item[0]+'</div><h3>'+item[1]+'</h3><p>'+item[2]+'</p><span class="planned-label">'+(index<4?"Im MVP enthalten":"Noch nicht verbunden")+'</span></article>').join("")+'</div><div class="notice-box"><strong>Wichtig:</strong> KI-Ergebnisse können falsch oder unvollständig sein. Prüfe jede Auftragsstruktur und jeden Angebotsentwurf. Die KI erstellt keine Preise oder verbindlichen Zusagen. Es gelten tägliche Nutzungslimits.</div>';
}

function renderSettings(){
 const aiState=!aiStatus.checked?"Wird geprüft …":(aiStatus.aiConfigured?"Für dein Konto aktiv":"Serververbindung fehlt");
 return heading("KONTO","Einstellungen","Dein persönlicher AuftragGPT-Zugang.","")+
 '<div class="settings-grid"><section class="settings-card"><h3>Dein Konto</h3><p>Deine Anmeldedaten für diesen Arbeitsbereich.</p><div class="settings-line"><span>Name</span><span>'+esc(currentUser?.name||"")+'</span></div><div class="settings-line"><span>E-Mail</span><span>'+esc(currentUser?.email||"")+'</span></div><div class="settings-line"><span>Zugang</span><span>Persönliches Konto</span></div><button class="secondary-button" style="margin-top:11px" data-action="logout" type="button">Abmelden</button></section><section class="settings-card"><h3>Gemini-KI</h3><p>Die KI-Verbindung wird serverseitig bereitgestellt. Du musst keinen zusätzlichen KI-Code eingeben.</p><div class="settings-line"><span>Status</span><span>'+esc(aiState)+'</span></div><div class="settings-line"><span>Modell</span><span>'+esc(aiStatus.model||"gemini-3.8-flash")+'</span></div><div class="settings-line"><span>Tägliches Kontingent</span><span>10 Analysen pro Konto</span></div><div class="settings-line"><span>Automatischer Versand</span><span>Nicht aktiv</span></div></section><section class="settings-card"><h3>Speicherung</h3><p>Deine Aufträge und Angebotsentwürfe werden in einer Datenbank gespeichert und sind nach dem Login wieder verfügbar.</p><div class="settings-line"><span>Anfragen</span><span>'+requests.length+'</span></div><div class="settings-line"><span>Angebotsentwürfe</span><span>'+quotes.length+'</span></div><div class="settings-line"><span>Kontentrennung</span><span>Aktiv</span></div></section><section class="settings-card"><h3>Datenschutz</h3><p>Dein Name, deine E-Mail-Adresse und die erfassten Daten werden für dein Konto gespeichert. Bei KI-Analysen wird der Nachrichtentext zusammen mit der gewählten Kategorie an Google Gemini gesendet. Gib keine vertraulichen Daten ein.</p><div class="settings-line"><span>E-Mail-Bestätigung</span><span>Noch nicht verfügbar</span></div><div class="settings-line"><span>Passwort zurücksetzen</span><span>Noch nicht verfügbar</span></div></section></div><div class="notice-box">Diese Version ist noch ein Testsystem. Vor dem Einsatz mit echten Kundendaten müssen unter anderem eine vollständige Datenschutzerklärung, ein Impressum, E-Mail-Bestätigung und Passwort-Wiederherstellung ergänzt und geprüft werden.</div>';
}

function render(){
 const views={dashboard:renderDashboard,requests:renderRequests,quotes:renderQuotes,customers:renderCustomers,workflow:renderWorkflow,settings:renderSettings};
 root.innerHTML=(views[activeView]||renderDashboard)();
 const labels={dashboard:"Überblick",requests:"Anfragen",quotes:"Angebote",customers:"Kunden",workflow:"Arbeitsablauf",settings:"Einstellungen"};
 document.getElementById("crumbCurrent").textContent=labels[activeView]||"Überblick";
 document.getElementById("navRequestCount").textContent=requests.filter(r=>r.status==="Neu").length;
 const name=currentUser?.name||"AuftragGPT";
 document.querySelectorAll("[data-user-name]").forEach(node=>node.textContent=name);
 document.querySelectorAll("[data-user-initials]").forEach(node=>node.textContent=initials(name));
 const crumb=document.getElementById("workspaceCrumb");
 if(crumb)crumb.textContent=name;
 updateAIButton();
}
function openDialog(id){const el=document.getElementById(id);if(el&&typeof el.showModal==="function")el.showModal();}
function closeDialog(id){const el=document.getElementById(id);if(el)el.close();}
function openNewRequest(){document.getElementById("requestForm").reset();openDialog("requestModal");}
function showRequest(id){
 const r=requests.find(item=>item.id===id);if(!r)return;selectedRequestId=id;
 const a=r.structured||analyseRequest(r);
 const linkedQuote=quotes.find(q=>q.requestId===r.id);
 const taskHtml=a.tasks.map(task=>"<li>"+esc(task)+"</li>").join("");
 const questionHtml=a.questions.length?a.questions.map(question=>"<li>"+esc(question)+"</li>").join(""):"<li>Keine weiteren Fragen automatisch erkannt.</li>";
 const assumptionHtml=(a.assumptions||[]).map(item=>"<li>"+esc(item)+"</li>").join("");
 document.getElementById("detailContent").innerHTML=
 '<div class="detail-top"><div><span class="eyebrow">'+esc(r.id)+' · '+esc(a.category)+'</span><h2>'+esc(a.title||r.title)+'</h2><div class="detail-customer">'+esc(r.customer)+' · '+esc(r.received)+'</div></div><button class="modal-close" data-close="detailModal" type="button" aria-label="Schließen">×</button></div>'+
 '<div class="detail-info"><div><span>Status</span><strong>'+esc(r.status)+'</strong></div><div><span>Priorität</span><strong>'+esc(a.priority)+'</strong></div><div><span>Ort</span><strong>'+esc(r.location||"Nicht angegeben")+'</strong></div><div><span>Wunschzeitraum</span><strong>'+esc(a.timeWindow)+'</strong></div><div><span>Erkannte Menge</span><strong>'+esc(a.quantity)+'</strong></div><div><span>Kontakt</span><strong>'+esc(r.email||r.phone||"Nicht angegeben")+'</strong></div></div>'+
 '<div class="structured-box"><div class="structured-heading"><strong>✦ Automatisch strukturierter Auftrag</strong><span>'+esc(a.source||"Regelbasierte Analyse")+'</span></div><p>'+esc(a.summary)+'</p><strong class="subheading">Vorgeschlagene Arbeitsschritte</strong><ul>'+taskHtml+'</ul><strong class="subheading">Noch beim Kunden klären</strong><ul>'+questionHtml+'</ul>'+(assumptionHtml?'<strong class="subheading">Annahmen / Unsicherheiten</strong><ul>'+assumptionHtml+'</ul>':'')+'<small>Bitte alle Vorschläge prüfen und vor einer Zusage mit dem Kunden abstimmen. Es wird kein Preis automatisch festgelegt.</small></div>'+
 '<div class="detail-message">'+esc(r.message)+'</div>'+
 '<div class="detail-actions"><button class="primary-button" data-action="make-quote" data-id="'+r.id+'" type="button">'+(linkedQuote?"Angebotsentwurf prüfen →":"Angebot vorbereiten →")+'</button><button class="secondary-button" data-action="cycle-status" data-id="'+r.id+'" type="button">Status ändern</button></div>';
 openDialog("detailModal");
}
function openQuote(requestId,quoteId){
 const form=document.getElementById("quoteForm");form.reset();
 const r=requests.find(item=>item.id===requestId);
 const q=quoteId?quotes.find(item=>item.id===quoteId):quotes.find(item=>item.requestId===requestId);
 form.elements.requestId.value=r?r.id:(q?q.requestId:"");
 form.elements.quoteId.value=q?q.id:"";
 form.elements.customer.value=q?q.customer:(r?r.customer:"");
 form.elements.service.value=q?q.service:(r?r.title:"");
 form.elements.amount.value=q&&q.amount!==null&&q.amount!==undefined?q.amount:(r&&r.amount?r.amount:"");
 form.elements.details.value=q?q.details:(r?r.message:"");
 form.elements.notes.value=q?q.notes:"";
 form.elements.validUntil.value=q?q.validUntil||"":"";
 if(r)closeDialog("detailModal");
 openDialog("quoteModal");
}

function quoteText(q){
 return "ANGEBOTSENTWURF "+q.id+"\n\nKunde: "+q.customer+"\nLeistung: "+q.service+"\n\nLeistungsbeschreibung:\n"+q.details+"\n\nBetrag (bitte ergänzen): "+(q.amount===null||q.amount===undefined||q.amount===""?"Noch offen":money(q.amount))+"\nGültig bis: "+(q.validUntil||"Bitte ergänzen")+"\n\nHinweise: "+(q.notes||"Bitte vor Versand prüfen.")+"\n\nDieser Entwurf ist nicht automatisch versendet und muss vor Verwendung geprüft werden."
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
 const editQuote=event.target.closest("[data-edit-quote]");if(editQuote){const q=quotes.find(item=>item.id===editQuote.dataset.editQuote);if(q)openQuote(q.requestId,q.id);return;}
 const action=event.target.closest("[data-action]");if(!action)return;
 const name=action.dataset.action;
 if(name==="new-request")openNewRequest();
 if(name==="edit-quote")openQuote((quotes.find(q=>q.id===action.dataset.id)||{}).requestId,action.dataset.id);
 if(name==="make-quote")openQuote(action.dataset.id);
 if(name==="cycle-status"){
  const r=requests.find(item=>item.id===action.dataset.id);if(!r)return;
  const order=["Strukturiert","In Bearbeitung","Angebot erstellt","Erledigt"];r.status=order[(order.indexOf(r.status)+1)%order.length];save();render();showRequest(r.id);notify("Status aktualisiert.");
 }
});
async function runGeminiAnalysis(data){
 const response=await fetch("/api/analyze",{
  method:"POST",
  credentials:"same-origin",
  headers:{"Content-Type":"application/json"},
  body:JSON.stringify({message:data.message,category:data.category})
 });
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||"Gemini-Analyse fehlgeschlagen.");
 if(!result.analysis||!Array.isArray(result.analysis.tasks)||!Array.isArray(result.analysis.questions))throw new Error("Die KI-Antwort war nicht vollständig.");
 return {...result.analysis,source:"Gemini"};
}
document.getElementById("requestForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.currentTarget;
 const data=Object.fromEntries(new FormData(form).entries());
 const submitButton=form.querySelector('button[type="submit"]');
 const previousText=submitButton.innerHTML;
 submitButton.disabled=true;
 submitButton.textContent="Analysiere Anfrage …";
 let structured;
 let usedGemini=false;
 try{
  await refreshAIStatus();
  if(currentUser&&aiStatus.aiConfigured){
   try{
    structured=await runGeminiAnalysis(data);
    usedGemini=true;
   }catch(error){
    structured=analyseRequest(data);
    structured.source="Lokale Regelanalyse (Fallback)";
    notify("Die KI ist gerade nicht erreichbar. Es wurde eine lokale Voranalyse erstellt: "+error.message);
   }
  }else{
   structured=analyseRequest(data);
   structured.source="Lokale Regelanalyse";
  }
  const request={
   id:"AG-"+nextNumberForRequest(),
   customer:data.customer,email:data.email,phone:data.phone,category:structured.category,
   title:structured.title,location:data.location,message:data.message,
   priority:structured.priority,status:"Strukturiert",received:"Gerade eben",amount:null,
   structured
  };
  requests.unshift(request);
  const quote=prepareQuoteDraft(request);
  quotes.unshift(quote);
  request.quoteId=quote.id;
  save();
  closeDialog("requestModal");
  activeFilter="Alle";query="";
  document.getElementById("globalSearch").value="";
  setView("requests");
  showRequest(request.id);
  if(usedGemini)notify("Gemini hat den Auftrag strukturiert und den Angebotsentwurf vorbereitet.");
  else notify("Die Anfrage wurde gespeichert. Die KI war gerade nicht verfügbar; bitte prüfe die Voranalyse.");
 }finally{
  submitButton.disabled=false;
  submitButton.innerHTML=previousText;
 }
});
function nextNumberForRequest(){
 const nums=requests.map(item=>Number(String(item.id||"").replace("AG-",""))).filter(Number.isFinite);
 return Math.max(0,...nums)+1;
}

document.getElementById("quoteForm").addEventListener("submit",event=>{
 event.preventDefault();
 const form=event.currentTarget;
 const data=Object.fromEntries(new FormData(form).entries());
 const existing=quotes.find(item=>item.id===data.quoteId);
 const quote=existing||{id:"ANG-"+String(nextNumber(quotes,"ANG-",21)).padStart(3,"0"),created:"Gerade eben"};
 Object.assign(quote,{
  requestId:data.requestId,customer:data.customer,service:data.service,
  amount:data.amount===""?null:Number(data.amount),validUntil:data.validUntil,
  details:data.details,notes:data.notes,status:"Entwurf",automated:quote.automated||false
 });
 if(!existing)quotes.unshift(quote);
 const source=requests.find(r=>r.id===data.requestId);
 if(source)source.status="Angebot erstellt";
 save();closeDialog("quoteModal");setView("quotes");
 notify(existing?"Angebotsentwurf aktualisiert.":"Angebotsentwurf gespeichert.");
});

document.getElementById("globalSearch").addEventListener("input",event=>{
 query=event.target.value.trim().toLowerCase();activeView="requests";activeFilter="Alle";
 document.querySelectorAll(".nav-item[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="requests"));render();
});

document.getElementById("noticeButton").addEventListener("click",()=>notify("Hinweise und Benachrichtigungen sind noch nicht angebunden."));
document.addEventListener("keydown",event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();document.getElementById("globalSearch").focus();}});
document.querySelectorAll(".modal").forEach(modal=>modal.addEventListener("click",event=>{if(event.target===modal)modal.close();}));
function showAuthGate(){
 const gate=document.getElementById("authGate");
 const shell=document.querySelector(".app-shell");
 if(gate)gate.classList.remove("hidden");
 if(shell)shell.classList.add("hidden");
}
function setAuthMode(mode){
 const register=mode==="register";
 document.getElementById("registerForm").classList.toggle("hidden",!register);
 document.getElementById("loginForm").classList.toggle("hidden",register);
 document.getElementById("authError").classList.add("hidden");
 document.getElementById("authTitle").textContent=register?"Konto erstellen":"Willkommen zurück";
 document.getElementById("authSubtitle").textContent=register?"Erstelle deinen persönlichen AuftragGPT-Zugang.":"Melde dich an, um deine Aufträge zu öffnen.";
}
async function postAuth(path,body){
 const response=await fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||"Die Anmeldung ist fehlgeschlagen.");
 return result;
}
async function activateUser(user){
 currentUser=user;
 try{
  const response=await fetch("/api/data",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw new Error("Deine Kontodaten konnten nicht geladen werden.");
  const data=await response.json();
  requests=Array.isArray(data.requests)?data.requests:[];
  quotes=Array.isArray(data.quotes)?data.quotes:[];
  activeView="dashboard";activeFilter="Alle";query="";
  document.getElementById("globalSearch").value="";
  const gate=document.getElementById("authGate");
  if(gate)gate.classList.add("hidden");
  document.querySelector(".app-shell").classList.remove("hidden");
  await refreshAIStatus();
  render();
 }catch(error){
  currentUser=null;
  showAuthGate();
  throw error;
 }
}
document.querySelectorAll("[data-auth-mode]").forEach(button=>button.addEventListener("click",()=>setAuthMode(button.dataset.authMode)));
document.getElementById("registerForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.currentTarget;
 const button=form.querySelector('button[type="submit"]');
 const error=document.getElementById("authError");
 const data=Object.fromEntries(new FormData(form).entries());
 button.disabled=true;button.textContent="Konto wird erstellt …";error.classList.add("hidden");
 try{
  const result=await postAuth("/api/auth/register",{name:data.name,email:data.email,password:data.password,acceptedDataNotice:form.elements.acceptedDataNotice.checked});
  await activateUser(result.user);
  form.reset();
  notify("Dein Konto wurde erstellt.");
 }catch(err){error.textContent=err.message;error.classList.remove("hidden");}
 finally{button.disabled=false;button.textContent="Konto erstellen";}
});
document.getElementById("loginForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.currentTarget;
 const button=form.querySelector('button[type="submit"]');
 const error=document.getElementById("authError");
 const data=Object.fromEntries(new FormData(form).entries());
 button.disabled=true;button.textContent="Anmeldung läuft …";error.classList.add("hidden");
 try{
  const result=await postAuth("/api/auth/login",{email:data.email,password:data.password});
  await activateUser(result.user);
  form.reset();
  notify("Du bist angemeldet.");
 }catch(err){error.textContent=err.message;error.classList.remove("hidden");}
 finally{button.disabled=false;button.textContent="Anmelden";}
});
document.addEventListener("click",async event=>{
 const logout=event.target.closest('[data-action="logout"]');
 if(!logout)return;
 logout.disabled=true;
 try{
  await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});
  currentUser=null;requests=[];quotes=[];
  showAuthGate();setAuthMode("login");
 }catch{notify("Abmelden gerade nicht möglich.");}
 finally{logout.disabled=false;}
});
async function boot(){
 showAuthGate();
 setAuthMode("login");
 try{
  const statusResponse=await fetch("/api/status",{cache:"no-store",credentials:"same-origin"});
  if(statusResponse.ok){
   const status=await statusResponse.json();
   if(status.databaseReady===false){
    const node=document.getElementById("authError");
    node.textContent="Die dauerhafte Datenbank ist noch nicht verbunden. Die Konto-Erstellung wird erst freigeschaltet, wenn deine Daten sicher dauerhaft gespeichert werden können.";
    node.classList.remove("hidden");
    document.querySelectorAll("#registerForm button[type=submit],#loginForm button[type=submit]").forEach(button=>{button.disabled=true;button.textContent="Noch nicht verfügbar";});
    return;
   }
  }
  const response=await fetch("/api/auth/me",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)return;
  const result=await response.json();
  await activateUser(result.user);
 }catch(error){
  const node=document.getElementById("authError");
  node.textContent=error.message;
  node.classList.remove("hidden");
 }
}
boot();