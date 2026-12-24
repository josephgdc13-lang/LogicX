const ideas = [
 {id:"mini-abenteuer",title:"Mini-Abenteuer vor der Haustür",category:"Draußen",emoji:"🧭",tone:"tone-mint",description:"Mach aus einem normalen Nachmittag eine kleine Entdeckungsreise – mit einer Route, die du noch nie gegangen bist.",tags:["kostenlos","draußen"],detail:"Wähle einen Stadtteil oder einen Weg in deiner Nähe, den du kaum kennst. Setze dir drei kleine Entdecker-Aufgaben: einen neuen Blickwinkel finden, einen unbekannten Ort bemerken und ein schönes Detail fotografieren.",tip:"Starte mit 30 bis 60 Minuten und nimm dir nur ein kleines Ziel vor."},
 {id:"fotowalk",title:"Foto-Walk mit Motto",category:"Kreativ",emoji:"📸",tone:"tone-lilac",description:"Entdecke deine Umgebung durch ein Thema: Spiegelungen, Farben, Türen oder besondere Schatten.",tags:["kreativ","draußen"],detail:"Lege vor dem Losgehen ein einfaches Fotomotto fest. So wird ein Spaziergang zu einer kleinen kreativen Challenge – ganz ohne besondere Ausrüstung.",tip:"Wähle eine Farbe und suche zehn Motive in genau diesem Farbton."},
 {id:"skill-sprint",title:"Ein Skill in 7 Tagen",category:"Lernen",emoji:"⚡",tone:"tone-yellow",description:"Lerne eine kleine Fähigkeit in kurzen täglichen Einheiten – vom Zeichnen bis zu den ersten Code-Zeilen.",tags:["lernen","kostenlos"],detail:"Wähle eine Fähigkeit, teile sie in sieben überschaubare Mini-Schritte und halte jeden Tag ein kleines Ergebnis fest. Der Fokus liegt auf Ausprobieren statt Perfektion.",tip:"Plane lieber 15 Minuten täglich als eine riesige Session am Wochenende."},
 {id:"tauschregal",title:"Tauschregal entdecken",category:"Community",emoji:"🔄",tone:"tone-blue",description:"Gib Dingen ein zweites Leben und entdecke, was andere Menschen nicht mehr brauchen.",tags:["community","nachhaltig"],detail:"Viele Nachbarschaften, Büchereien und Initiativen haben öffentliche Tauschmöglichkeiten. Prüfe lokale Regeln und achte darauf, nur passende, gut erhaltene Dinge abzugeben.",tip:"Bücher und kleine Haushaltsgegenstände eignen sich oft besonders gut."},
 {id:"zeichnen",title:"5-Minuten-Skizzen",category:"Kreativ",emoji:"✏️",tone:"tone-peach",description:"Ein Blatt Papier, ein Stift und fünf Minuten: trainiere deinen Blick mit kleinen Zeichnungen.",tags:["kreativ","kostenlos"],detail:"Zeichne jeden Tag einen Gegenstand aus deiner Umgebung. Versuche nicht, ihn perfekt zu machen – beobachte Formen, Linien und Licht.",tip:"Stelle einen Timer auf fünf Minuten und zeichne, ohne den Stift abzusetzen."},
 {id:"repair-cafe",title:"Repair-Café besuchen",category:"Community",emoji:"🧰",tone:"tone-mint",description:"Lerne Menschen kennen, die gemeinsam Alltagsgegenstände reparieren und Wissen teilen.",tags:["community","lernen"],detail:"Repair-Cafés sind lokale Treffen, bei denen Freiwillige beim Reparieren helfen. Prüfe vorab Termine, Annahmeregeln und ob dein Gegenstand geeignet ist.",tip:"Bring eine kurze Fehlerbeschreibung und – falls vorhanden – die Anleitung mit."},
 {id:"bibliothek",title:"Bibliothek der Dinge",category:"Freizeit",emoji:"📚",tone:"tone-lilac",description:"Manche Bibliotheken verleihen nicht nur Bücher, sondern auch Werkzeuge, Spiele oder Technik.",tags:["kostenlos","nachhaltig"],detail:"Informiere dich bei deiner Stadtbibliothek oder einem lokalen Leihprojekt. So kannst du Neues testen, ohne alles selbst kaufen zu müssen.",tip:"Frage gezielt nach einer „Bibliothek der Dinge“ oder einer Leihbörse."},
 {id:"lern-buddy",title:"Lern-Buddy finden",category:"Lernen",emoji:"🤝",tone:"tone-pink",description:"Gemeinsam lernen, sich gegenseitig motivieren und Wissen in kleinen Sessions teilen.",tags:["lernen","community"],detail:"Suche eine Lerngruppe in Schule, Verein, Bibliothek oder einem moderierten Online-Angebot. Vereinbart ein klares Thema und eine feste Dauer.",tip:"Erklärt euch abwechselnd ein Thema – das macht Wissenslücken sichtbar."},
 {id:"natur-journal",title:"Dein Natur-Journal",category:"Draußen",emoji:"🌿",tone:"tone-mint",description:"Halte fest, was sich draußen verändert: Pflanzen, Wolken, Geräusche und kleine Beobachtungen.",tags:["draußen","kreativ"],detail:"Ein Natur-Journal verbindet Bewegung und Achtsamkeit. Notiere Datum, Wetter und eine Beobachtung oder skizziere etwas, das dir auffällt.",tip:"Eine Notiz pro Spaziergang reicht völlig."},
 {id:"ehrenamt",title:"Einmal helfen",category:"Community",emoji:"💛",tone:"tone-yellow",description:"Finde ein lokales Projekt, bei dem du mit einer kleinen Aufgabe unterstützen kannst.",tags:["community","sinnvoll"],detail:"Vereine, Umweltinitiativen und Nachbarschaftsprojekte suchen oft Unterstützung. Informiere dich über Aufgaben, Altersvoraussetzungen und Begleitung.",tip:"Ein unverbindlicher Infotermin ist ein guter erster Schritt."},
 {id:"playlist",title:"Soundtrack für einen Ort",category:"Kreativ",emoji:"🎧",tone:"tone-peach",description:"Erstelle eine kleine Playlist, die zu einem Ort, einer Stimmung oder einem Spaziergang passt.",tags:["kreativ","freizeit"],detail:"Suche fünf bis acht Songs, die für dich die Stimmung eines Ortes einfangen. Teile die Playlist nur dort, wo du die jeweiligen Plattformregeln beachtest.",tip:"Gib deiner Playlist einen Namen, der eine kleine Geschichte erzählt."},
 {id:"spieleabend",title:"Spieleabend selbst gestalten",category:"Freizeit",emoji:"🎲",tone:"tone-blue",description:"Mach aus einem freien Abend ein kleines Event mit einfachen Spielen und wechselnden Teams.",tags:["freizeit","community"],detail:"Wähle zwei bis drei Spiele, die schnell erklärt sind, und lade Menschen aus deinem Umfeld ein. Auch ein Quiz oder eine kreative Team-Challenge funktioniert.",tip:"Eine kurze Runde zum Kennenlernen senkt die Einstiegshürde."}
];

const grid = document.getElementById("ideaGrid");
const searchInput = document.getElementById("searchInput");
const emptyState = document.getElementById("emptyState");
const resultCount = document.getElementById("resultCount");
const resultsTitle = document.getElementById("resultsTitle");
const resultsKicker = document.getElementById("resultsKicker");
const savedCount = document.getElementById("savedCount");
const dialog = document.getElementById("ideaDialog");
const dialogContent = document.getElementById("dialogContent");
let activeCategory = "Alle";
let showingSaved = false;
let toastTimer;
let saved = readSaved();

function readSaved(){
  try { return new Set(JSON.parse(localStorage.getItem("findit-saved") || "[]")); }
  catch { return new Set(); }
}
function persistSaved(){
  try { localStorage.setItem("findit-saved", JSON.stringify([...saved])); }
  catch { showToast("Speichern ist in diesem Browser nicht verfügbar."); }
  savedCount.textContent = saved.size;
}
function escapeHTML(value){
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
}
function render(){
  const query = searchInput.value.trim().toLocaleLowerCase("de");
  let list = ideas.filter(item => {
    const categoryMatch = activeCategory === "Alle" || item.category === activeCategory;
    const savedMatch = !showingSaved || saved.has(item.id);
    const searchable = [item.title,item.description,item.category,...item.tags].join(" ").toLocaleLowerCase("de");
    return categoryMatch && savedMatch && (!query || searchable.includes(query));
  });
  grid.innerHTML = list.map(item => cardHTML(item)).join("");
  emptyState.hidden = list.length !== 0;
  grid.hidden = list.length === 0;
  resultCount.textContent = list.length + (list.length === 1 ? " Entdeckung" : " Entdeckungen");
  resultsTitle.textContent = showingSaved ? "Deine gespeicherten Ideen." : query ? "Das könnte passen." : activeCategory === "Alle" ? "Kleine Ideen, große Möglichkeiten." : "Entdecke " + activeCategory + ".";
  resultsKicker.textContent = showingSaved ? "DEINE FAVORITEN" : query ? "DEINE SUCHERGEBNISSE" : "FRISCH FÜR DICH";
  document.querySelectorAll(".category-chip").forEach(button => button.classList.toggle("active", button.dataset.category === activeCategory));
  savedCount.textContent = saved.size;
}
function cardHTML(item){
  return '<article class="idea-card"><div class="card-top"><span class="card-emoji '+item.tone+'">'+item.emoji+'</span><button class="save-button '+(saved.has(item.id)?"saved":"")+'" type="button" data-save="'+item.id+'" aria-label="'+(saved.has(item.id)?"Aus Favoriten entfernen":"Als Favorit speichern")+'">'+(saved.has(item.id)?"♥":"♡")+'</button></div><span class="card-label">'+escapeHTML(item.category)+'</span><h3>'+escapeHTML(item.title)+'</h3><p>'+escapeHTML(item.description)+'</p><div class="card-footer"><div class="tag-list">'+item.tags.slice(0,2).map(tag=>'<span class="tag">#'+escapeHTML(tag)+'</span>').join("")+'</div><button class="details-link" type="button" data-detail="'+item.id+'">Mehr erfahren <span>→</span></button></div></article>';
}
function showToast(message){
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toast.classList.remove("show"),2200);
}
function showDetails(id){
  const item = ideas.find(entry=>entry.id===id);
  if(!item) return;
  dialogContent.innerHTML = '<div class="dialog-emoji">'+item.emoji+'</div><span class="dialog-label">'+escapeHTML(item.category)+'</span><h2>'+escapeHTML(item.title)+'</h2><p>'+escapeHTML(item.detail)+'</p><div class="dialog-tip"><strong>Kleiner Start-Tipp:</strong> '+escapeHTML(item.tip)+'</div><div style="margin-top:18px"><button class="search-submit" id="dialogSave" type="button">'+(saved.has(item.id)?"♥ Gespeichert":"♡ Favorit speichern")+'</button></div>';
  dialogContent.querySelector("#dialogSave").addEventListener("click",()=>toggleSaved(item.id));
  if(typeof dialog.showModal==="function") dialog.showModal();
  else showToast(item.tip);
}
function toggleSaved(id){
  if(saved.has(id)){saved.delete(id);showToast("Aus deinen Favoriten entfernt.");}
  else {saved.add(id);showToast("In deinen Favoriten gespeichert.");}
  persistSaved();
  render();
  if(dialog.open) showDetails(id);
}
document.getElementById("searchForm").addEventListener("submit",event=>{event.preventDefault();showingSaved=false;render();document.querySelector(".results-section").scrollIntoView({behavior:"smooth",block:"start"});});
document.getElementById("categoryList").addEventListener("click",event=>{
  const button=event.target.closest("[data-category]");
  if(!button)return;
  showingSaved=false;activeCategory=button.dataset.category;render();
});
document.querySelector(".quick-searches").addEventListener("click",event=>{
  const button=event.target.closest("[data-query]");
  if(!button)return;
  showingSaved=false;activeCategory="Alle";searchInput.value=button.dataset.query;render();
  document.querySelector(".results-section").scrollIntoView({behavior:"smooth",block:"start"});
});
grid.addEventListener("click",event=>{
  const saveButton=event.target.closest("[data-save]");
  const detailButton=event.target.closest("[data-detail]");
  if(saveButton)toggleSaved(saveButton.dataset.save);
  if(detailButton)showDetails(detailButton.dataset.detail);
});
document.getElementById("savedNav").addEventListener("click",()=>{
  showingSaved=!showingSaved;activeCategory="Alle";searchInput.value="";
  render();document.querySelector(".results-section").scrollIntoView({behavior:"smooth",block:"start"});
  if(showingSaved)showToast("Deine gespeicherten Ideen.");
});
document.getElementById("randomButton").addEventListener("click",()=>{
  const pool=ideas.filter(item=>activeCategory==="Alle"||item.category===activeCategory);
  const choice=pool[Math.floor(Math.random()*pool.length)];
  showDetails(choice.id);
});
document.getElementById("resetButton").addEventListener("click",()=>{showingSaved=false;activeCategory="Alle";searchInput.value="";render();});
document.getElementById("dialogClose").addEventListener("click",()=>dialog.close());
dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
document.getElementById("year").textContent=new Date().getFullYear();
persistSaved();
render();