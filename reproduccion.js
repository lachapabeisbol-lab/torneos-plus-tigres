(function(){
"use strict";
const DB_NAME="torneos-plus-replays-v1", STORE="games", VERSION=1;
let dbPromise=null, selected=null, current=0, timer=null;
const labels={
 plate_appearance:"Comparecencia al bate",single:"Hit sencillo",double:"Doble",triple:"Triple",home_run:"Jonrón",
 walk:"Base por bolas",intentional_walk:"Base intencional",hit_by_pitch:"Golpeado",strikeout:"Ponche recibido",
 out:"Out",productive_out:"Out productivo",sacrifice_fly:"Fly de sacrificio",sacrifice_bunt:"Toque de sacrificio",
 stolen_base:"Base robada",caught_stealing:"Cogido robando",run_scored:"Carrera anotada",rbi:"Carrera impulsada",
 putout:"Out de fildeo",assist:"Asistencia",fielding_error:"Error defensivo",baserunning_out:"Out por descuido",
 pitching_out:"Out del lanzador",scoreless_inning:"Entrada sin carreras",pitch_strikeout:"Ponche propinado",
 pitch_hit:"Hit permitido",pitch_walk:"Base por bolas permitida",earned_run_allowed:"Carrera limpia permitida",
 rival_run_scored:"Carrera del rival",pitch_win:"Victoria del lanzador",pitch_loss:"Derrota del lanzador",
 pitcher_change:"Cambio de lanzador"
};
function openDB(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("Este navegador no admite almacenamiento offline."));return}
  const req=indexedDB.open(DB_NAME,VERSION);
  req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"replayId"})};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error("No se pudo abrir el archivo local de reproducciones."));
 });
 return dbPromise;
}
function request(mode,work){
 return openDB().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let req;
  try{req=work(store)}catch(e){reject(e);return}
  tx.oncomplete=()=>resolve(req&&req.result);tx.onerror=()=>reject(tx.error||new Error("Error de almacenamiento"));
  tx.onabort=()=>reject(tx.error||new Error("Operación cancelada"));
 }));
}
function validar(pkg){
 return !!pkg&&pkg.schemaVersion===1&&typeof pkg.replayId==="string"&&pkg.match&&
  typeof pkg.match.sourceMatchId==="string"&&Array.isArray(pkg.events);
}
function guardarPaquete(pkg){
 if(!validar(pkg))return Promise.reject(new Error("Paquete de reproducción no válido."));
 const copy=JSON.parse(JSON.stringify(pkg));
 copy.events=copy.events.map((ev,i)=>({...ev,sequence:Number.isInteger(ev.sequence)?ev.sequence:i+1})).sort((a,b)=>a.sequence-b.sequence);
 copy.cachedAt=new Date().toISOString();
 return request("readwrite",store=>store.put(copy));
}
function listar(){return request("readonly",store=>store.getAll()).then(items=>(items||[]).sort((a,b)=>String(b.match.date||"").localeCompare(String(a.match.date||""))))}
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
function parar(){if(timer){clearInterval(timer);timer=null}}
function jugador(id){const p=(selected&&selected.players||[]).find(x=>x.id===id);return p?p.name:(id||"");}
function detalleEvento(ev){
 const parts=[labels[ev.type]||String(ev.type||"Acción")];
 const person=jugador(ev.playerId||ev.jugadorId||ev.pitcherId||ev.lanzadorId);
 if(person)parts.push(person);
 const qty=Number(ev.quantity??ev.cantidad??1);if(qty>1)parts.push("× "+qty);
 if(ev.originalNarration||ev.relatoOriginal)parts.push(ev.originalNarration||ev.relatoOriginal);
 const hit=[ev.hitType||ev.tipoBatazo,ev.hardness||ev.dureza,ev.direction||ev.direccion,ev.result||ev.resultadoBatazo].filter(Boolean).join(" · ");
 if(hit)parts.push(hit);
 if(ev.pitches||ev.lanzamientos)parts.push((ev.pitches||ev.lanzamientos)+" lanzamientos");
 return parts.join(" — ");
}
function drawPlayer(root){
 parar();root.replaceChildren();
 if(!selected){root.append(el("p","replay-empty","Selecciona un juego para comenzar."));return}
 const m=selected.match,head=el("div","replay-game-head");
 head.append(el("h3","",((m.homeTeam||"Tigres de Marianao BC")+" vs. "+(m.awayTeam||m.opponent||"Rival"))));
 head.append(el("p","",[(m.date||""),m.group?"Grupo "+m.group:""].filter(Boolean).join(" · ")));
 head.append(el("p","replay-score","Marcador publicado: "+(m.homeScore??m.carrerasTigres??"—")+" - "+(m.awayScore??m.carrerasRival??"—")));
 root.append(head);
 const controls=el("div","replay-controls"),prev=el("button","back-btn","← Anterior"),play=el("button","replay-action","▶ Reproducir"),next=el("button","back-btn","Siguiente →"),first=el("button","back-btn","Al inicio");
 [first,prev,play,next].forEach(b=>{b.type="button";controls.append(b)});root.append(controls);
 const status=el("p","replay-progress"),event=el("article","replay-current"),list=el("ol","replay-event-list");
 root.append(status,event,list);
 const events=selected.events||[];
 function paint(){
  const total=events.length;status.textContent=total?("Jugada "+(current+1)+" de "+total):"Este partido no contiene jugadas reproducibles.";
  event.replaceChildren();
  if(total){const ev=events[current];event.append(el("small","", "SECUENCIA "+(ev.sequence||current+1)),el("p","",detalleEvento(ev)));if(ev.period||ev.inning)event.append(el("small","",[(ev.half||ev.inningHalf||""),(ev.period||ev.inning)?"Entrada "+(ev.period||ev.inning):""].filter(Boolean).join(" · ")))}
  else event.append(el("p","","No hay eventos guardados."));
  play.textContent=timer?"Ⅱ Pausar":"▶ Reproducir";
  prev.disabled=current<=0;next.disabled=current>=total-1;first.disabled=current===0;play.disabled=!total;
  list.replaceChildren();
  events.forEach((ev,i)=>{const li=el("li",i===current?"active":"",detalleEvento(ev));li.addEventListener("click",()=>{parar();current=i;paint()});list.append(li)});
 }
 function step(){if(current<events.length-1){current++;paint()}else parar()}
 prev.onclick=()=>{parar();current=Math.max(0,current-1);paint()};
 next.onclick=()=>{parar();current=Math.min(events.length-1,current+1);paint()};
 first.onclick=()=>{parar();current=0;paint()};
 play.onclick=()=>{if(timer){parar();paint();return}if(current>=events.length-1)current=0;paint();timer=setInterval(step,2200);play.textContent="Ⅱ Pausar"};
 paint();
}
function mostrar(){
 const root=document.getElementById("replayContent");if(!root)return;
 parar();root.replaceChildren(el("p","","Buscando juegos guardados en este dispositivo…"));
 listar().then(games=>{
  root.replaceChildren();
  const bar=el("div","replay-library-head");bar.append(el("p","","Juegos disponibles en este dispositivo"));
  const list=el("div","replay-game-list");
  if(!games.length){root.append(el("div","replay-empty","Todavía no hay juegos sincronizados ni descargados para reproducir. Cuando se publique un partido desde el Analizador, aparecerá aquí. Para verlo sin conexión, primero debe haberse guardado en este dispositivo."));return}
  games.forEach(game=>{const m=game.match||{},b=el("button","replay-game-card",((m.homeTeam||"Tigres de Marianao BC")+" vs. "+(m.awayTeam||m.opponent||"Rival"))+" · "+(m.date||"Sin fecha"));b.type="button";b.addEventListener("click",()=>{selected=game;current=0;drawPlayer(root)});list.append(b)});
  root.append(bar,list);
 }).catch(err=>root.replaceChildren(el("p","replay-empty","No se pudo abrir el almacenamiento offline: "+err.message)));
}
window.TorneosReplay={mostrar,guardarPaquete,listar};
})();