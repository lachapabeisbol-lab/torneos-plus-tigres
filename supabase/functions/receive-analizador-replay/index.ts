import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")!,SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,ANON_KEY=Deno.env.get("SUPABASE_ANON_KEY")!;
const ADMIN_EMAIL="ewyderek@gmail.com",TOURNAMENT_SLUG="wilmer-chadi-2026-2027",SOURCE_APP="tigres-analizador";
const corsHeaders={"Access-Control-Allow-Origin":"https://lachapabeisbol-lab.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json; charset=utf-8"}});
const isUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const isDate=(v:unknown):v is string=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00.000Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v};
const shortText=(v:unknown,max:number)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Método no permitido"},405);
 if(!SUPABASE_URL||!SERVICE_KEY||!ANON_KEY)return json({error:"Receptor no configurado"},500);
 const bearer=(req.headers.get("Authorization")??"").match(/^Bearer\s+(.+)$/i);
 if(!bearer)return json({error:"Autenticación requerida"},401);
 const auth=createClient(SUPABASE_URL,ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await auth.auth.getUser(bearer[1]),user=authData?.user;
 if(authError||!user?.email||user.email.toLowerCase()!==ADMIN_EMAIL||!user.email_confirmed_at)return json({error:"Cuenta no autorizada para publicar"},403);
 const admin=createClient(SUPABASE_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileError}=await admin.from("profiles").select("role,account_status").eq("user_id",user.id).maybeSingle();
 if(profileError||!profile||profile.role!=="admin"||profile.account_status!=="active")return json({error:"La cuenta administradora no está activa"},403);
 const raw=await req.text();if(raw.length>1500000)return json({error:"Paquete de reproducción demasiado grande"},413);
 let body:any;try{body=JSON.parse(raw)}catch{return json({error:"JSON inválido"},400)}
 const m=body?.match,events=body?.events,players=body?.players;
 const valid=body?.schemaVersion===1&&body?.source===SOURCE_APP&&body?.tournamentSlug===TOURNAMENT_SLUG&&isUuid(body?.replayId)&&body?.isTest===false&&m&&typeof m==="object"&&
  shortText(m.sourceMatchId,120)&&/^[A-Za-z0-9._:-]+$/.test(m.sourceMatchId)&&isDate(m.date)&&
  m.teamTigres==="Tigres de Marianao BC"&&shortText(m.opponent,100)&&m.opponent.trim().toLowerCase()!=="tigres de marianao bc"&&
  Number.isInteger(m.tigresScore)&&m.tigresScore>=0&&Number.isInteger(m.opponentScore)&&m.opponentScore>=0&&m.tigresScore!==m.opponentScore&&
  m.status==="validated"&&typeof m.sourceUpdatedAt==="string"&&!Number.isNaN(Date.parse(m.sourceUpdatedAt));
 if(!valid||!Array.isArray(events)||events.length<1||events.length>5000||!Array.isArray(players)||players.length>100)return json({error:"El paquete no cumple el contrato de reproducción v1"},400);
 const cleanPlayers=[];
 for(const p of players){if(!shortText(p?.id,120)||!shortText(p?.name,120))return json({error:"Participante inválido en el paquete"},400);cleanPlayers.push({id:p.id,name:p.name.trim()})}
 const cleanEvents=[];
 for(let i=0;i<events.length;i++){
  const e=events[i],type=e?.type??e?.tipo,sourceEventId=e?.sourceEventId??e?.id,sequence=e?.sequence??i+1;
  if(!Number.isInteger(sequence)||sequence!==i+1||!shortText(sourceEventId,120)||!shortText(type,80)||!/^[A-Za-z0-9_-]+$/.test(type))return json({error:"Secuencia de jugadas inválida en la posición "+(i+1)},400);
  const event:Record<string,unknown>={sequence,sourceEventId,type};
  const fields:[string,string,string,number][]=[
   ["playerId","jugadorId","playerId",120],["pitcherId","lanzadorId","pitcherId",120],
   ["origin","origen","origin",40],["narrationId","narracionId","narrationId",120],
   ["originalNarration","relatoOriginal","originalNarration",500],["hitType","tipoBatazo","hitType",80],
   ["hardness","dureza","hardness",40],["direction","direccion","direction",80],["result","resultadoBatazo","result",80]
  ];
  for(const [target,source,alias,max] of fields){const value=e?.[target]??e?.[source]??e?.[alias];if(value!=null){if(typeof value!=="string"||value.length>max)return json({error:"Campo de jugada inválido: "+target},400);event[target]=value}}
  const quantity=Number(e?.quantity??e?.cantidad??1);if(!Number.isInteger(quantity)||quantity<1||quantity>99)return json({error:"Cantidad de jugada inválida"},400);event.quantity=quantity;
  for(const [target,source] of [["balls","bolas"],["strikes","strikes"],["pitches","lanzamientos"]] as const){const value=e?.[target]??e?.[source];if(value!=null){if(!Number.isInteger(Number(value))||Number(value)<0||Number(value)>99)return json({error:"Conteo de jugada inválido"},400);event[target]=Number(value)}}
  cleanEvents.push(event);
 }
 const {data:tournament,error:tournamentError}=await admin.from("tournaments").select("id").eq("slug",TOURNAMENT_SLUG).maybeSingle();
 if(tournamentError||!tournament)return json({error:"Torneo no reconocido"},404);
 const {data:schedule,error:scheduleError}=await admin.from("scheduled_matches")
  .select("id,source_match_id,group_name,home_team_name,away_team_name,schedule_status")
  .eq("tournament_id",tournament.id).eq("match_date",m.date).neq("schedule_status","cancelled");
 if(scheduleError)return json({error:"No se pudo validar el calendario oficial"},500);
 const opponent=m.opponent.trim(),tigres="Tigres de Marianao BC";
 const matches=(schedule||[]).filter((row:any)=>(row.home_team_name===tigres&&row.away_team_name===opponent)||(row.away_team_name===tigres&&row.home_team_name===opponent));
 if(matches.length!==1)return json({error:matches.length===0?"No se encontró un encuentro exacto para la fecha y rival en el calendario oficial":"Hay más de un encuentro posible; no se publicó para evitar asociarlo incorrectamente"},422);
 const scheduled=matches[0],groupName=scheduled.group_name;
 if(!["A","B"].includes(groupName))return json({error:"El encuentro no pertenece a un grupo válido"},422);
 const homeScore=scheduled.home_team_name===tigres?m.tigresScore:m.opponentScore;
 const awayScore=scheduled.away_team_name===tigres?m.tigresScore:m.opponentScore;
 const {data:teams,error:teamsError}=await admin.from("teams").select("id,name,group_name").eq("tournament_id",tournament.id).eq("group_name",groupName).in("name",[scheduled.home_team_name,scheduled.away_team_name]);
 if(teamsError)return json({error:"No se pudo validar el catálogo de equipos"},500);
 const home=teams?.find((t:any)=>t.name===scheduled.home_team_name),away=teams?.find((t:any)=>t.name===scheduled.away_team_name);
 if(!home||!away)return json({error:"Los equipos no coinciden exactamente con el catálogo oficial"},422);
 const {data:previous,error:previousError}=await admin.from("game_replays").select("replay_id,source_updated_at").eq("tournament_id",tournament.id).eq("source_match_id",m.sourceMatchId).maybeSingle();
 if(previousError)return json({error:"No se pudo comprobar la versión anterior"},500);
 if(previous?.replay_id===body.replayId)return json({ok:true,duplicate:true});
 if(previous?.source_updated_at&&Date.parse(m.sourceUpdatedAt)<Date.parse(previous.source_updated_at))return json({error:"Se rechazó una reproducción más antigua que la ya recibida"},409);
 const normalized={
  schemaVersion:1,replayId:body.replayId,source:SOURCE_APP,tournamentSlug:TOURNAMENT_SLUG,
  match:{sourceMatchId:m.sourceMatchId,scheduledMatchId:scheduled.source_match_id,date:m.date,group:groupName,homeTeam:scheduled.home_team_name,awayTeam:scheduled.away_team_name,homeScore,awayScore,status:"validated",sourceUpdatedAt:new Date(m.sourceUpdatedAt).toISOString()},
  players:cleanPlayers,events:cleanEvents
 };
 const {error:saveError}=await admin.from("game_replays").upsert({
  tournament_id:tournament.id,replay_id:body.replayId,source_app:SOURCE_APP,source_match_id:m.sourceMatchId,schema_version:1,
  match_date:m.date,group_name:groupName,home_team_id:home.id,away_team_id:away.id,home_team_name:home.name,away_team_name:away.name,
  status:"published",source_updated_at:new Date(m.sourceUpdatedAt).toISOString(),published_at:new Date().toISOString(),payload:normalized
 },{onConflict:"tournament_id,source_match_id"});
 if(saveError){console.error("No se pudo guardar la reproducción",saveError.message);await admin.from("publication_audit").insert({publication_id:body.replayId,source_app:SOURCE_APP,source_match_id:m.sourceMatchId,outcome:"error",detail:{reason:"replay_write_failed",actor:user.id}});return json({error:"No se pudo guardar la reproducción"},500)}
 const {error:auditError}=await admin.from("publication_audit").insert({publication_id:body.replayId,source_app:SOURCE_APP,source_match_id:m.sourceMatchId,outcome:"accepted",detail:{type:"game_replay",scheduled_match_id:scheduled.source_match_id,event_count:cleanEvents.length,actor:user.id}});
 if(auditError)console.error("No se pudo registrar auditoría de reproducción",auditError.message);
 return json({ok:true,accepted:true,replayId:body.replayId,scheduledMatchId:scheduled.source_match_id,eventCount:cleanEvents.length});
});
