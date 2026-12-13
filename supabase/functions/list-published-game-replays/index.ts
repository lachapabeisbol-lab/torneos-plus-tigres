import { createClient } from "npm:@supabase/supabase-js@2.95.0";
const URL = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SLUG = "wilmer-chadi-2026-2027";
const ORIGIN = "https://lachapabeisbol-lab.github.io";
const headers = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
};
const respond = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
});
Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") && req.headers.get("origin") !== ORIGIN) return respond({error:"Origen no autorizado"},403);
  if (req.method === "OPTIONS") return new Response("ok",{headers});
  if (req.method !== "GET") return respond({error:"Método no permitido"},405);
  if (!URL || !KEY) return respond({error:"Servicio no configurado"},500);
  const admin=createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await admin.from("game_replays")
    .select("payload,published_at,tournaments!inner(slug,status)")
    .eq("status","published")
    .eq("tournaments.slug",SLUG)
    .eq("tournaments.status","published")
    .order("match_date",{ascending:false})
    .limit(100);
  if(error){console.error("No se pudieron listar reproducciones",error.message);return respond({error:"No se pudieron consultar los juegos"},500)}
  const items=(data||[]).map((row:any)=>({payload:row.payload,publishedAt:row.published_at}));
  return respond({ok:true,items});
});
