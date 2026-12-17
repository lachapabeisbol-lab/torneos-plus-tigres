(function(){
"use strict";
const $=id=>document.getElementById(id);
const posiciones=["1 · Lanzador","2 · Receptor","3 · Primera base","4 · Segunda base","5 · Tercera base","6 · Campocorto","7 · Jardín izquierdo","8 · Jardín central","9 · Jardín derecho"];
function slots(variant){
 if(variant==="9_sin_L_con_BD")return posiciones.slice(1).concat("BD");
 if(variant==="10_con_L_y_BA")return posiciones.concat("BA");
 if(variant==="10_con_BA_y_BD")return posiciones.slice(1).concat(["BA","BD"]);
 return posiciones;
}
function lineup(side,variant){return slots(variant).map((label,i)=>({jugadorId:side+"-"+i,nombre:label,posicion:label.startsWith("BD")?"BD":label.startsWith("BA")?"BA":label.split(" ")[0]}));}
$("setupForm").addEventListener("submit",event=>{
 event.preventDefault();
 const rival=$("rival").value.trim(),fecha=$("fecha").value,variant=$("variant").value,tigresVisitor=$("tigresSide").value==="visitor";
 if(!rival||!fecha)return;
 const visitanteNombre=tigresVisitor?"Tigres de Marianao BC":rival;
 const localNombre=tigresVisitor?rival:"Tigres de Marianao BC";
 const partido={id:"torneos-"+Date.now(),rival,fecha,visitanteNombre,localNombre,varianteAlineacionCanonica:variant,alineaciones:{visitante:lineup("visitante",variant),local:lineup("local",variant)}};
 $("setup").hidden=true;$("commonScreen").hidden=false;
 const tigresSide=lineup(tigresVisitor?"visitante":"local",variant).map(x=>({id:x.jugadorId,nombre:x.nombre}));
 window.TigresAnotacionIScoreAnalizador.mount($("iscoreMount"),partido,tigresSide,()=>{location.href="index.html";},null,{role:"torneos",storageNamespace:"torneos"});
});
})();
