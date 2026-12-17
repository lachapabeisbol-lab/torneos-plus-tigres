/* Modelo canónico de jugadas iScore para Narrador y Analizador.
   No calcula MVP ni modifica el almacenamiento histórico. */
(function(root){
"use strict";
const VERSION=1,FORMAT="tigres-jugada-iscore-v1";
const VARIANTES=Object.freeze(["9_con_L_al_turno","9_sin_L_con_BD","10_con_L_y_BA","10_con_BA_y_BD"]);
const TIPOS=Object.freeze(["rodado","linea","elevado","toque"]);
function tipoContacto(v){const s=str(v).toLowerCase();return ({rodado:"rodado",línea:"linea",linea:"linea",elevado:"elevado",fly:"elevado",toque:"toque"})[s]||"";}
function calidadContacto(v){const s=str(v).toLowerCase();return s==="suave"?"suave":(s==="dura"||s==="duro"||s==="fuerte")?"fuerte":"";}
const CALIDADES=Object.freeze(["suave","fuerte"]);
const RESULTADOS=Object.freeze(["single","double","triple","home_run","out","strikeout","walk","intentional_walk","hit_by_pitch","error","fielders_choice","sacrifice_fly","double_play","triple_play","other"]);
const clone=x=>JSON.parse(JSON.stringify(x??null));
const str=x=>String(x??"").trim();
function validarAlineacion(lineup,variant){
 const errors=[];
 if(!VARIANTES.includes(variant))errors.push("Selecciona una de las cuatro variantes oficiales de alineación.");
 if(!Array.isArray(lineup))return {ok:false,errors:["La alineación debe ser una lista de jugadores."]};
 const expected=variant?.startsWith("10_")?10:9;
 if(lineup.length!==expected)errors.push("La variante seleccionada requiere "+expected+" turnos al bate.");
 const orders=lineup.map(p=>Number(p.orden));
 if(new Set(orders).size!==orders.length||orders.some((n,i)=>n!==i+1))errors.push("El orden al bate debe estar completo y sin números repetidos.");
 if(lineup.some(p=>!str(p.jugadorId||p.id||p.nombre)))errors.push("Cada turno debe tener un jugador identificado.");
  const positions=lineup.map(p=>String(p.posicion||"").toUpperCase());
  const hasP=positions.includes("P"),hasBD=positions.includes("BD"),hasBA=positions.includes("BA");
  if(variant==="9_con_L_al_turno"&&!hasP)errors.push("Esta variante exige al lanzador (L) en el orden al bate.");
  if(variant==="9_sin_L_con_BD"&&(!hasBD||hasP))errors.push("Esta variante exige BD en el orden y al lanzador fuera del turno.");
  if(variant==="10_con_L_y_BA"&&(!hasP||!hasBA||hasBD))errors.push("Esta variante exige L y BA en el orden, sin BD.");
  if(variant==="10_con_BA_y_BD"&&(!hasBA||!hasBD||hasP))errors.push("Esta variante exige BA y BD en el orden, con el lanzador fuera del turno.");
 return {ok:errors.length===0,errors};
}
function crearEvento(input){
 const x=input&&typeof input==="object"?input:{};
 const contacto=x.contacto&&typeof x.contacto==="object"?x.contacto:{};
 const point=contacto.punto||x.puntoBatazo||null;
 const event={
  formato:FORMAT,version:VERSION,id:str(x.id)||("jugada-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)),
  partidoId:str(x.partidoId),secuencia:Number(x.secuencia)||0,fechaHora:str(x.fechaHora)||new Date().toISOString(),
  entrada:Math.max(1,Number(x.entrada)||1),mitad:x.mitad==="baja"?"baja":"alta",outsAntes:Math.max(0,Math.min(2,Number(x.outsAntes)||0)),
  equipoBateador:x.equipoBateador==="Rival"?"Rival":"Tigres",
  bateador:{id:str(x.bateador?.id||x.bateadorId),nombre:str(x.bateador?.nombre||x.bateadorNombre||x.batter),orden:Number(x.bateador?.orden||x.orden)||null},
  lanzador:{id:str(x.lanzador?.id||x.lanzadorId),nombre:str(x.lanzador?.nombre||x.lanzadorNombre)},
  resultado:RESULTADOS.includes(x.resultado||x.kind)?(x.resultado||x.kind):"other",
  contacto:{
   tipo:tipoContacto(contacto.tipo||x.tipoBatazo),
   calidad:calidadContacto(contacto.calidad||x.dureza),
   direccion:str(contacto.direccion||x.direccion||x.zone),
   punto:point&&Number.isFinite(Number(point.x))&&Number.isFinite(Number(point.y))?{x:Number(point.x),y:Number(point.y)}:null,
   ubicacionDefensiva:x.ubicacionDefensiva?clone(x.ubicacionDefensiva):null
  },
  defensores:Array.isArray(x.defensores||x.fieldingActions)?clone(x.defensores||x.fieldingActions):[],
  corredoresAntes:clone(x.corredoresAntes||x.antes||{}),destinosCorredores:clone(x.destinosCorredores||x.runnerDestinations||{}),
  recorridos:Array.isArray(x.recorridos||x.rutas)?clone(x.recorridos||x.rutas):[],
  carreras:Number(x.carreras)||0,outs:Number(x.outs)||0,ca:Math.max(0,Number(x.ca)||0),ci:Math.max(0,Number(x.ci)||0),descripcion:str(x.descripcion||x.description),
  fuente:str(x.fuente)||"captura_manual",revisado:false
 };
 return event;
}
function validarEvento(e){
 const errors=[];
 if(!e||e.formato!==FORMAT||e.version!==VERSION)errors.push("Formato o versión de jugada no compatible.");
 if(!e?.partidoId)errors.push("Falta identificar el partido.");
 if(!e?.bateador?.nombre&&!e?.bateador?.id)errors.push("Falta identificar al bateador.");
 if(!RESULTADOS.includes(e?.resultado))errors.push("Resultado de jugada no válido.");
 if(e?.contacto?.tipo&&!TIPOS.includes(e.contacto.tipo))errors.push("Tipo de contacto no válido.");
 if(e?.contacto?.calidad&&!CALIDADES.includes(e.contacto.calidad))errors.push("Calidad de contacto no válida.");
 const p=e?.contacto?.punto;
 if(p&&(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>800||p.y<0||p.y>700))errors.push("La ubicación del contacto está fuera del terreno.");
 return {ok:errors.length===0,errors};
}
function crearPartido(input){
 const x=input||{};
 return {formato:"tigres-partido-iscore-v1",version:VERSION,id:str(x.id)||("partido-"+Date.now()),rival:str(x.rival),fecha:str(x.fecha),hora:str(x.hora),varianteAlineacion:VARIANTES.includes(x.varianteAlineacion)?x.varianteAlineacion:"",alineacion:Array.isArray(x.alineacion)?clone(x.alineacion):[],lanzadores:Array.isArray(x.lanzadores)?clone(x.lanzadores):[],banca:Array.isArray(x.banca)?clone(x.banca):[],eventos:Array.isArray(x.eventos)?x.eventos.map(crearEvento):[],estado:"en_captura"};
}
root.TigresModeloAnotacion=Object.freeze({version:VERSION,formato:FORMAT,variantes:VARIANTES,tiposContacto:TIPOS,calidadesContacto:CALIDADES,resultados:RESULTADOS,validarAlineacion,crearEvento,validarEvento,crearPartido});
})(typeof window!=="undefined"?window:globalThis);
