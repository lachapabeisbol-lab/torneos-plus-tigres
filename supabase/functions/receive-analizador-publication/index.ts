import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const ADMIN_EMAIL = "ewyderek@gmail.com";
const TOURNAMENT_SLUG = "wilmer-chadi-2026-2027";
const SOURCE_APP = "tigres-analizador";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://lachapabeisbol-lab.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });

const isUuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

const isDate = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00.000Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) {
    console.error("Faltan variables de entorno requeridas");
    return json({ error: "Receptor no configurado" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const bearer = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearer) return json({ error: "Autenticación requerida" }, 401);

  const authClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(bearer[1]);
  const user = authData?.user;
  if (authError || !user || !user.email || user.email.toLowerCase() !== ADMIN_EMAIL ||
      !user.email_confirmed_at) {
    return json({ error: "Cuenta no autorizada para publicar" }, 403);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role, account_status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== "admin" || profile.account_status !== "active") {
    return json({ error: "La cuenta administradora no está activa" }, 403);
  }

  const raw = await req.text();
  if (raw.length > 32768) return json({ error: "Paquete demasiado grande" }, 413);

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }

  const m = body?.match;
  const valid =
    body?.schemaVersion === 1 &&
    body?.source === SOURCE_APP &&
    body?.tournamentSlug === TOURNAMENT_SLUG &&
    isUuid(body?.publicationId) &&
    m && typeof m === "object" &&
    typeof m.sourceMatchId === "string" && /^[A-Za-z0-9._:-]{1,100}$/.test(m.sourceMatchId) &&
    isDate(m.date) &&
    ["A", "B"].includes(String(m.group).toUpperCase().replace(/^GRUPO\s*/, "")) &&
    typeof m.homeTeam === "string" && m.homeTeam.trim().length > 0 && m.homeTeam.length <= 100 &&
    typeof m.awayTeam === "string" && m.awayTeam.trim().length > 0 && m.awayTeam.length <= 100 &&
    m.homeTeam.trim().toLowerCase() !== m.awayTeam.trim().toLowerCase() &&
    Number.isInteger(m.homeScore) && m.homeScore >= 0 &&
    Number.isInteger(m.awayScore) && m.awayScore >= 0 &&
    m.homeScore !== m.awayScore &&
    m.status === "validated" &&
    typeof m.sourceUpdatedAt === "string" && !Number.isNaN(Date.parse(m.sourceUpdatedAt));

  if (!valid) return json({ error: "El paquete no cumple el contrato de publicación v1" }, 400);

  const groupName = String(m.group).toUpperCase().replace(/^GRUPO\s*/, "");
  const { data: tournament, error: tournamentError } = await admin
    .from("tournaments")
    .select("id")
    .eq("slug", TOURNAMENT_SLUG)
    .maybeSingle();
  if (tournamentError || !tournament) return json({ error: "Torneo no reconocido" }, 404);

  const { data: teams, error: teamsError } = await admin
    .from("teams")
    .select("id, name, group_name")
    .eq("tournament_id", tournament.id)
    .eq("group_name", groupName)
    .in("name", [m.homeTeam.trim(), m.awayTeam.trim()]);
  if (teamsError) return json({ error: "No se pudo validar el catálogo de equipos" }, 500);

  const home = teams?.find((t: any) => t.name === m.homeTeam.trim());
  const away = teams?.find((t: any) => t.name === m.awayTeam.trim());
  if (!home || !away) {
    return json({ error: "Uno o ambos equipos no coinciden exactamente con el catálogo oficial" }, 422);
  }

  const { data: previous, error: previousError } = await admin
    .from("official_matches")
    .select("publication_id, source_updated_at")
    .eq("tournament_id", tournament.id)
    .eq("source_match_id", m.sourceMatchId)
    .maybeSingle();
  if (previousError) return json({ error: "No se pudo comprobar la versión anterior" }, 500);

  if (previous?.publication_id === body.publicationId) {
    await admin.from("publication_audit").insert({
      publication_id: body.publicationId,
      source_app: SOURCE_APP,
      source_match_id: m.sourceMatchId,
      outcome: "duplicate",
      detail: { reason: "publication_id_already_processed", actor: user.id },
    });
    return json({ ok: true, duplicate: true });
  }

  const incomingTime = Date.parse(m.sourceUpdatedAt);
  if (previous?.source_updated_at && incomingTime < Date.parse(previous.source_updated_at)) {
    await admin.from("publication_audit").insert({
      publication_id: body.publicationId,
      source_app: SOURCE_APP,
      source_match_id: m.sourceMatchId,
      outcome: "rejected",
      detail: { reason: "stale_update", actor: user.id },
    });
    return json({ error: "Se rechazó una actualización más antigua que la ya recibida" }, 409);
  }

  const now = new Date().toISOString();
  const row = {
    tournament_id: tournament.id,
    publication_id: body.publicationId,
    source_app: SOURCE_APP,
    source_match_id: m.sourceMatchId,
    schema_version: 1,
    home_team_id: home.id,
    away_team_id: away.id,
    home_team_name: home.name,
    away_team_name: away.name,
    match_date: m.date,
    group_name: groupName,
    home_score: m.homeScore,
    away_score: m.awayScore,
    match_status: "final",
    validated_at: now,
    published_at: now,
    source_updated_at: new Date(m.sourceUpdatedAt).toISOString(),
    payload: body,
  };

  const { error: saveError } = await admin
    .from("official_matches")
    .upsert(row, { onConflict: "tournament_id,source_match_id" });
  if (saveError) {
    console.error("No se pudo guardar la publicación", saveError.message);
    await admin.from("publication_audit").insert({
      publication_id: body.publicationId,
      source_app: SOURCE_APP,
      source_match_id: m.sourceMatchId,
      outcome: "error",
      detail: { reason: "database_write_failed", actor: user.id },
    });
    return json({ error: "No se pudo guardar el resultado" }, 500);
  }

  const { error: auditError } = await admin.from("publication_audit").insert({
    publication_id: body.publicationId,
    source_app: SOURCE_APP,
    source_match_id: m.sourceMatchId,
    outcome: "accepted",
    detail: { tournament_id: tournament.id, home_team: home.name, away_team: away.name, actor: user.id },
  });
  if (auditError) console.error("No se pudo registrar auditoría", auditError.message);

  return json({ ok: true, accepted: true, sourceMatchId: m.sourceMatchId });
});
