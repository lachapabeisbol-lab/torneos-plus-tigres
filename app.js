const sections={tabla:{title:'Tabla de posiciones',text:'Consulta la clasificación por grupos, juegos ganados y perdidos, carreras y diferencias.'},calendario:{title:'Calendario',text:'Revisa las jornadas programadas, partidos disputados, reprogramaciones y resultados oficiales.'},equipos:{title:'Equipos',text:'Conoce los equipos participantes, sus datos y la información de cada conjunto.'},reglamentos:{title:'Reglamentos',text:'Accede a las reglas generales, normas de competición y documentos publicados.'},galeria:{title:'Galería y enlaces',text:'Mira videos y fotografías, y consulta publicaciones y páginas de redes sociales desde Torneos+.'},historia:{title:'Historia, récords y otros',text:'Consulta la historia de Tigres, torneos actuales y anteriores, campeones y récords individuales y colectivos.'},reproduccion:{title:'Reproducir juegos',text:'Selecciona un partido publicado y recorre sus jugadas en orden, con pausa, avance y retroceso.'}};const menu=document.getElementById('menuGrid'),detail=document.getElementById('detail');menu.addEventListener('click',e=>{const card=e.target.closest('[data-section]');if(!card)return;const s=sections[card.dataset.section];document.getElementById('detailTitle').textContent=s.title;document.getElementById('detailText').textContent=s.text;menu.hidden=true;document.querySelector('.section-head').hidden=true;detail.hidden=false;const isGallery=card.dataset.section==='galeria';const isReplay=card.dataset.section==='reproduccion';document.getElementById('galleryContent').hidden=!isGallery;document.getElementById('replayContent').hidden=!isReplay;document.getElementById('sectionPending').hidden=isGallery||isReplay;if(isGallery)renderGallery();if(isReplay&&window.TorneosReplay)window.TorneosReplay.mostrar();window.scrollTo({top:0,behavior:'smooth'});});document.getElementById('backBtn').addEventListener('click',()=>{detail.hidden=true;menu.hidden=false;document.querySelector('.section-head').hidden=false;});
const mediaItems=[];
function embedInfo(raw){
 let u;try{u=new URL(raw)}catch{return null}
 if(u.protocol!=='https:')return null;
 const host=u.hostname.replace(/^www[.]/,'').toLowerCase(),parts=u.pathname.split('/').filter(Boolean);
 if(host==='youtu.be')return parts[0]?{type:'video',src:'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(parts[0])}:null;
 if(host==='youtube.com'||host==='m.youtube.com'){const id=u.searchParams.get('v')||((parts[0]==='embed'||parts[0]==='shorts')?parts[1]:null);return id?{type:'video',src:'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)}:null}
 if(host==='vimeo.com'||host==='player.vimeo.com'){const id=parts[parts.length-1];return id&&/^[0-9]+$/.test(id)?{type:'video',src:'https://player.vimeo.com/video/'+id}:null}
 if(host==='instagram.com'){const i=parts.findIndex(x=>['p','reel','tv'].includes(x));return i>=0&&parts[i+1]?{type:'social',src:'https://www.instagram.com/p/'+encodeURIComponent(parts[i+1])+'/embed'}:null}
 if(host==='facebook.com'||host==='m.facebook.com'){return {type:'social',src:'https://www.facebook.com/plugins/post.php?href='+encodeURIComponent(u.href)+'&show_text=true&width=500'}}
 if(['mp4','webm','ogg'].includes(u.pathname.split('.').pop().toLowerCase()))return {type:'file',src:u.href};
 return {type:'page',src:u.href};
}
function renderGallery(){
 const host=document.getElementById('galleryContent');if(!host)return;
 host.innerHTML='<div class="gallery-intro"><p>Videos, fotografías y publicaciones de los torneos, reunidos en un solo lugar.</p><div class="gallery-filters"><button class="gallery-filter active" data-filter="all">Todo</button><button class="gallery-filter" data-filter="video">Videos</button><button class="gallery-filter" data-filter="social">Redes sociales</button><button class="gallery-filter" data-filter="page">Páginas y enlaces</button></div></div><div class="media-grid" id="mediaGrid"></div><p class="gallery-empty" id="galleryEmpty">Todavía no hay contenido publicado. Las galerías y enlaces oficiales se agregarán aquí.</p><div class="media-viewer" id="mediaViewer" hidden><button class="back-btn" id="closeMedia">← Volver a la galería</button><div id="mediaStage"></div><p class="media-note">Algunas redes sociales pueden bloquear la reproducción integrada o requerir inicio de sesión.</p></div>';
 const grid=host.querySelector('#mediaGrid'),empty=host.querySelector('#galleryEmpty'),viewer=host.querySelector('#mediaViewer');
 function show(list){grid.innerHTML='';empty.hidden=list.length>0;list.forEach(item=>{const card=document.createElement('button');card.className='media-card';card.type='button';const kind=item.kind==='video'?'VIDEO':item.kind==='social'?'REDES SOCIALES':item.kind==='photo'?'FOTOGRAFÍA':'ENLACE';card.innerHTML='<span class="media-thumb">'+(item.kind==='photo'?'▧':item.kind==='social'?'◎':item.kind==='page'?'↗':'▶')+'</span><span class="media-kind">'+kind+'</span><b></b><small></small>';card.querySelector('b').textContent=item.title||'Contenido';card.querySelector('small').textContent=item.tournament||'Torneos+ By TIGRES';card.addEventListener('click',()=>openMedia(item));grid.append(card)})}
 function openMedia(item){const info=embedInfo(item.url||'');if(!info){alert('Este enlace no es válido o no utiliza HTTPS.');return}viewer.hidden=false;grid.hidden=true;empty.hidden=true;host.querySelector('.gallery-intro').hidden=true;const stage=host.querySelector('#mediaStage');stage.innerHTML='';const title=document.createElement('h3');title.textContent=item.title||'Contenido';stage.append(title);if(info.type==='file'){const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=info.src;stage.append(v)}else{const frame=document.createElement('iframe');frame.src=info.src;frame.title=item.title||'Contenido multimedia';frame.loading='lazy';frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';stage.append(frame);if(info.type==='page'){const a=document.createElement('a');a.href=info.src;a.target='_blank';a.rel='noopener noreferrer';a.className='in-app-link';a.textContent='Si la página no se muestra, abrir enlace';stage.append(a)}}}
 host.querySelector('#closeMedia').addEventListener('click',()=>{viewer.hidden=true;grid.hidden=false;host.querySelector('.gallery-intro').hidden=false;host.querySelector('#mediaStage').innerHTML='';show(mediaItems)});
 host.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{host.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===btn));show(mediaItems.filter(x=>btn.dataset.filter==='all'||x.kind===btn.dataset.filter))}));
 show(mediaItems);
}

const updateBtn=document.getElementById('updateBtn');
let applyingUpdate=false;
if('serviceWorker'in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applyingUpdate)window.location.reload()});
 window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
}
updateBtn.addEventListener('click',async()=>{
 if(!('serviceWorker'in navigator)){alert('Este navegador no permite actualizar la aplicación desde aquí. Abre Torneos+ con Internet y recarga la página.');return}
 updateBtn.disabled=true;updateBtn.textContent='Buscando…';
 try{
  const registration=await navigator.serviceWorker.getRegistration('./');
  if(!registration){await navigator.serviceWorker.register('./service-worker.js');updateBtn.textContent='Recargando…';window.location.reload();return}
  applyingUpdate=true;
  await registration.update();
  if(registration.waiting){registration.waiting.postMessage({type:'SKIP_WAITING'});updateBtn.textContent='Instalando…';return}
  if(registration.installing){
   updateBtn.textContent='Instalando…';
   registration.installing.addEventListener('statechange',function(){
    if(this.state==='activated'&&!navigator.serviceWorker.controller){applyingUpdate=false;window.location.reload()}
   });
   return;
  }
  applyingUpdate=false;updateBtn.disabled=false;updateBtn.textContent='↻ Actualizar';
  alert('Ya tienes la versión más reciente de Torneos+.');
 }catch(error){
  applyingUpdate=false;updateBtn.disabled=false;updateBtn.textContent='↻ Actualizar';
  alert('No se pudo comprobar la actualización. Conéctate a Internet e inténtalo nuevamente.');
 }
});