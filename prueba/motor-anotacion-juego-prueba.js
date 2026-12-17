(function(root){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x));
const BASES=["first","second","third"];
const LABEL={first:"1B",second:"2B",third:"3B"};
const DEST={single:"1B",double:"2B",triple:"3B",hr:"home",walk:"1B",hbp:"1B",error:"1B",out:"out",k:"out",sf:"out",fc:"1B",dp:"out",other:"1B",triple_play:"out"};
function suggest(kind,bases){
 const b=bases||{};
 const full=!!(b.first&&b.second&&b.third);
 const m={
 single:{third:"home",second:"3B",first:"2B"},
 double:{third:"home",second:"home",first:"3B"},
 triple:{third:"home",second:"home",first:"home"},
 hr:{third:"home",second:"home",first:"home"},
 walk:{third:full?"home":"hold",second:b.first?"3B":"hold",first:b.first?"2B":"hold"},
 hbp:{third:full?"home":"hold",second:b.first&&b.second?(b.third?"home":"3B"):"hold",first:b.first?"2B":"hold"},
 error:{third:"home",second:"3B",first:"2B"},
 out:{third:"hold",second:"hold",first:"hold"},
 k:{third:"hold",second:"hold",first:"hold"},
 sf:{third:"home",second:"hold",first:"hold"},
 fc:{third:"hold",second:"hold",first:"out"},
 stolen_base:{third:"hold",second:"hold",first:"2B"},caught_stealing:{third:"hold",second:"hold",first:"out"},
 dp:{third:"hold",second:"hold",first:"out"},triple_play:{third:"hold",second:"out",first:"out"}
 };
 return m[kind]||{third:"hold",second:"hold",first:"hold"};
}
function resolve(state,play){
 const s=clone(state),before=clone(state),kind=play.kind||"other",runs=[],outs=[],routes=[],next={first:null,second:null,third:null};
 if(Number(s.outs)>=3)throw Error("La entrada ya tiene tres outs.");
 const decisions=play.runnerDestinations||{},defaults=suggest(kind,s.bases);
 function move(name,from,to){
  if(!name)return;
  const dest=to||"hold";
  if(dest==="home"){runs.push(name);routes.push({nombre:name,de:LABEL[from]||"Home",a:"Home"});return;}
  if(dest==="out"){outs.push(name);routes.push({nombre:name,de:LABEL[from]||"Home",a:"Out"});return;}
  const key=dest==="hold"?from:({"1B":"first","2B":"second","3B":"third"})[dest];
  if(!key)throw Error("Destino no válido para "+name);
  if(next[key])throw Error("Dos corredores quedarían en "+LABEL[key]+". Corrige los avances.");
  next[key]=name;routes.push({nombre:name,de:LABEL[from]||"Home",a:LABEL[key]});
 }
 BASES.slice().reverse().forEach(base=>{
  const name=s.bases?.[base],chosen=decisions[base];
  if(kind==="stolen_base"||kind==="caught_stealing"){if(base!==play.runnerBase){if(name)next[base]=name;return;}const fallback=kind==="caught_stealing"?"out":({first:"2B",second:"3B",third:"home"}[base]||"hold");move(name,base,chosen&&chosen!=="auto"?chosen:fallback);return;}
  move(name,base,chosen&&chosen!=="auto"?chosen:defaults[base]||"hold");
 });
 const batterDest=play.batterDestination||DEST[kind]||"1B";
 if(kind!=="stolen_base"&&kind!=="caught_stealing")move(play.batter,"home",batterDest);
 const outsJugada=kind==="triple_play"?Math.max(3,outs.length):kind==="dp"?Math.max(2,outs.length):outs.length;
 s.bases=next;
 s.outs=Math.min(3,Number(s.outs||0)+outsJugada);
 
 const scoringTeam=(play.team||s.team)==="Rival"?"Rival":"Tigres";
 s.team=scoringTeam;
 s.marcador=s.marcador||{Tigres:0,Rival:0};
 s.marcador[scoringTeam]=(Number(s.marcador[scoringTeam])||0)+runs.length;
 s.lineScore=s.lineScore||{Tigres:{},Rival:{}};s.lineScore[scoringTeam]=s.lineScore[scoringTeam]||{};const inningKey=String(Number(s.inning)||1);s.lineScore[scoringTeam][inningKey]=s.lineScore[scoringTeam][inningKey]||{alta:0,baja:0};const halfKey=scoringTeam==="Tigres"?"baja":"alta";s.lineScore[scoringTeam][inningKey][halfKey]=(Number(s.lineScore[scoringTeam][inningKey][halfKey])||0)+runs.length;s.validacionDT={validado:false,fecha:null};
 const rawFielding=play.fieldingActions||[];
 if(!Array.isArray(rawFielding))throw Error("Las intervenciones defensivas deben enviarse como una lista.");
 const fieldingActions=rawFielding.map((a,i)=>{
  const defensor=String(a.defensor||"").trim(),modo=a.modo||play.fielderMode||"numero",rol=a.rol;
  if(modo!=="numero"&&modo!=="nombre")throw Error("Identificación no válida en la intervención defensiva "+(i+1)+".");
  if(!defensor)throw Error("Falta identificar al defensor en la intervención "+(i+1)+".");
  if(modo==="numero"&&!/^[1-9]$/.test(defensor))throw Error("La posición defensiva debe ser un número del 1 al 9.");
  if(!["assist","putout","error"].includes(rol))throw Error("Selecciona asistencia, out realizado o error en la intervención "+(i+1)+".");
  return {defensor,modo,rol,...((a.defensorId||modo==="nombre")?{jugadorId:String(a.defensorId||defensor)}:{})};
 });
 const modelo= root.TigresModeloAnotacion;
 const resultadoCanonico=({hr:"home_run",k:"strikeout",fc:"fielders_choice",sf:"sacrifice_fly",dp:"double_play"})[kind]||kind;
  const partidoId=String(s.partidoId||s.id||s.gameId||"");
  const eventoCanonico=modelo?.crearEvento({partidoId,secuencia:(s.jugadas||[]).length+1,entrada:s.inning,mitad:s.mitad,outsAntes:before.outs,equipoBateador:scoringTeam,batter:play.batter||"",orden:play.order,resultado:resultadoCanonico,contacto:{tipo:play.contactType||play.contact||"",calidad:play.hardness||"",punto:play.puntoBatazo||null,direccion:play.direction||"",ubicacionDefensiva:play.defensiveLocation||play.zone||null},lanzador:play.pitcher||"",defensores:fieldingActions,corredoresAntes:before.bases||{},destinosCorredores:decisions,recorridos:routes,carreras:runs.length,outs:outsJugada,ca:runs.filter(nombre=>nombre===(play.batterName||play.batter)).length,ci:["single","double","triple","hr"].includes(kind)?runs.length:0,descripcion:play.description||""})||null;
 const record={id:eventoCanonico?.id||("jugada-"+Date.now()),partidoId:eventoCanonico?.partidoId||s.partidoId||s.id||"",eventoCanonico,accion:clone({...play,kind,batter:play.batter||"",team:scoringTeam,fieldingActions}),intervencionesDefensivas:fieldingActions,entrada:s.inning,mitad:s.mitad,equipo:scoringTeam,bateador:play.batter||"",orden:play.order||null,resultado:kind,descripcion:play.description||"",carreras:runs.length,outs:outsJugada,ca:eventoCanonico?.ca||0,ci:eventoCanonico?.ci||0,rutas:routes,puntoBatazo:play.puntoBatazo||null,zona:play.zone||"",contacto:play.contact||"",dureza:play.hardness||"",defensor:play.fielder||"",modoIdentificacionDefensor:play.fielderMode||"numero",posicionDefensiva:play.fielderMode==="numero"?String(play.fielder||""):"",antes:clone(before.bases||{}),despues:clone(s.bases),corredoresQueAnotan:runs,corredoresOut:outs};
 s.jugadas=(s.jugadas||[]).concat([record]);
 s.undo=(s.undo||[]).concat([{snapshot:before}]);
 s.conteo={b:0,s:0};
 if(s.outs>=3){s.outs=0;s.bases={first:null,second:null,third:null};s.mitad=s.mitad==="alta"?"baja":"alta";if(s.mitad==="alta")s.inning=(Number(s.inning)||1)+1;s.team=s.mitad==="alta"?(s.firstBattingTeam||"Rival"):(s.firstBattingTeam==="Tigres"?"Rival":"Tigres");}
 return {state:s,record};
}
function undo(state){const s=clone(state);const last=(s.undo||[]).pop();if(!last)return s;const restored=clone(last.snapshot);restored.undo=s.undo;return restored;}
function replay(initial,actions,changes){
 if(!initial||!Array.isArray(actions))throw Error("Faltan estado inicial o lista de acciones.");
 let s=clone(initial);const all=Array.isArray(changes)?clone(changes):[];
 const baseline=Array.isArray(initial.cambios)?initial.cambios:[];
 const baselineIds=new Set(baseline.map(c=>c.id).filter(Boolean));
 const pending=all.filter(c=>!(c.id&&baselineIds.has(c.id))&&!baseline.some(b=>JSON.stringify(b)===JSON.stringify(c)));
 if(pending.some(c=>!Number.isInteger(c.despuesDeJugada)||c.despuesDeJugada<0||c.despuesDeJugada>actions.length))throw Error("Sustitución sin posición cronológica válida.");
 const apply=count=>pending.filter(c=>c.despuesDeJugada===count).forEach(c=>{
  const player=s.alineacion?.find(p=>Number(p.orden)===Number(c.orden));
  if(!player)throw Error("No existe el turno al bate de la sustitución "+c.orden+".");
  if(String(player.nombre||"")!==String(c.sale||""))throw Error("La sustitución "+c.sale+" → "+c.entra+" no coincide con la alineación en ese momento.");
  player.nombre=c.entra;player.posicion=c.posicionNueva||player.posicion;
 });
 apply(0);
 for(let i=0;i<actions.length;i++){
  const a=actions[i];
  if((a.team||"Tigres")!=="Rival"&&Array.isArray(s.alineacion)&&Number.isInteger(Number(a.order))){
   const slot=s.alineacion.find(p=>Number(p.orden)===Number(a.order));
   if(slot&&slot.nombre&&String(slot.nombre)!==String(a.batter||""))throw Error("El bateador de la jugada "+(i+1)+" no coincide con la alineación vigente después de las sustituciones.");
  }
  const result=resolve(s,a);s=result.state;s.turno=(Number(s.turno||1)%Number(s.orden||9))+1;apply(i+1);
 }
 s.cambios=all;
 return {state:s};
}
function readTransfer(pack,filename,receivedAt){
 if(!pack||typeof pack!=="object"||Array.isArray(pack))throw Error("El archivo de transferencia no es un objeto JSON válido.");
 const supported=["tigres-anotacion-prueba-v1","tigres-anotacion-prueba-v2","tigres-narraciones-transferencia-v1"];
 if(pack.formato&&!supported.includes(pack.formato))throw Error("La versión del archivo no es compatible.");
 const data=pack.partido?.anotacionJuegoPrueba||pack.anotacionJuegoPrueba||pack.partido||pack;
 if(!data||!Array.isArray(data.jugadas))throw Error("El JSON no contiene una lista de jugadas válida.");
 const state=clone(data);
  const partidoId=String(state.partidoId||state.id||pack.partido?.id||pack.partido?.transferencia?.partidoId||"");
  if(!partidoId)throw Error("La transferencia no conserva el identificador del partido.");
  state.id=state.id||partidoId;state.partidoId=partidoId;
  state.jugadas=state.jugadas.map((j,i)=>{
   const event=j.eventoCanonico||root.TigresModeloAnotacion?.crearEvento({partidoId,secuencia:i+1,entrada:j.entrada,mitad:j.mitad,equipoBateador:j.equipo||j.equipoBateador,batter:j.bateador||j.accion?.batter,orden:j.orden||j.accion?.order,resultado:j.resultado||j.accion?.kind,contacto:{tipo:j.contacto||j.accion?.contact,calidad:j.dureza||j.accion?.hardness,punto:j.puntoBatazo||j.accion?.puntoBatazo,direccion:j.direccion||"",ubicacionDefensiva:j.zona||null},corredoresAntes:j.antes,destinosCorredores:j.accion?.runnerDestinations,recorridos:j.rutas,carreras:j.carreras,outs:j.outs,descripcion:j.descripcion});
   if(!event||event.partidoId!==partidoId)throw Error("La jugada "+(i+1)+" no conserva el identificador del partido.");
   if(!event.bateador?.nombre&&!event.bateador?.id)throw Error("La jugada "+(i+1)+" no conserva el bateador.");
   return {...j,id:j.id||event.id,partidoId,eventoCanonico:event,bateador:j.bateador||event.bateador.nombre,puntoBatazo:j.puntoBatazo||event.contacto?.punto||null,rutas:j.rutas||event.recorridos||[]};
  });
  return {state,original:clone(pack.archivoNarradorOriginal||data.archivoNarradorOriginal||pack),transferencia:{formato:pack.formato||"legado",recibidoEn:receivedAt||new Date().toISOString(),archivo:filename||""}};
}
function setRunner(state,base,name){if(!BASES.includes(base))throw Error("Base inválida");const s=clone(state);s.bases[base]=name||null;return s;}
root.TigresAnotacionJuegoPrueba={resolve,suggest,undo,setRunner,replay,readTransfer};
})(typeof window!=="undefined"?window:globalThis);
