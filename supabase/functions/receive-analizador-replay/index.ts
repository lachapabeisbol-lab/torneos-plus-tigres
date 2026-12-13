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
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
});
const isUuid = (v: unknown): v is string => typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const isDate = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00.000Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const shortText = (v: unknown, max: number) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) return json({ error: "Receptor no configurado" }, 500);

  const bearer = (req.headers.get("Authorization") ?? "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return json({ error: "Autenticación requerida" }, 401);
  const authClient = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(bearer[1]);
  const user = authData?.user;
  if (authError || !user?.email || user.email.toLowerCase() !== ADMIN_EMAIL || !user.email_confirmed_at) {
    return json({ error: "Cuenta no autorizada para publicar" }, 403);
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role,account_status").eq("user_id", user.id).maybeSingle();
  if (profileError || !profile || profile.role !== "admin" || profile.account_status !== "active") {
    return json({ error: "La cuenta administradora no está activa" }, 403);
  }

  const raw = await req.text();
  if (raw.length > 1500000) return json({ error: "Paquete de reproducción demasiado grande" }, 413);
  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: "JSON inválido" }, 400); }

  const m = body?.match;
  const events = body?.events;
  const players = body?.players;
  const groupName = String(m?.group ?? "").toUpperCase().replace(/^GRUPO\s*/, "");
  const validMatch = body?.schemaVersion === 1 && body?.source === SOURCE_APP &&
    body?.tournamentSlug === TOURNAMENT_SLUG && isUuid(body?.replayId) &&
    body?.isTest === false && m && typeof m === "object" &&
    shortText(m.sourceMatchId, 100) && /^[A-Za-z0-9._:-]+$/.test(m.sourceMatchId) &&
    isDate(m.date) && ["A", "B"].includes(groupName) &&
    shortText(m.homeTeam, 100) && shortText(m.awayTeam, 100) &&
    m.homeTeam.trim().toLowerCase() !== m.awayTeam.trim().toLowerCase() &&
    Number.isInteger(m.homeScore) && m.homeScore >= 0 &&
    Number.isInteger(m.awayScore) && m.awayScore >= 0 &&
    m.homeScore !== m.awayScore && m.status === "validated" &&
    typeof m.sourceUpdatedAt === "string" && !Number.isNaN(Date.parse(m.sourceUpdatedAt));
  if (!validMatch || !Array.isArray(events) || events.length < 1 || events.length > 5000 ||
      !Array.isArray(players) || players.length > 100) {
    return json({ error: "El paquete no cumple el contrato de reproducción v1" }, 400);
  }

  const cleanPlayers = [];
  for (const p of players) {
    if (!shortText(p?.id, 120) || !shortText(p?.name, 120)) {
      return json({ error: "Participante inválido en el paquete" }, 400);
    }
    cleanPlayers.push({ id: p.id, name: p.name.trim() });
  }
  const cleanEvents = [];
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    const type = e?.type ?? e?.tipo;
    const sourceEventId = e?.sourceEventId ?? e?.id;
    const sequence = e?.sequence ?? (i + 1);
    if (!Number.isInteger(sequence) || sequence !== i + 1 ||
        !shortText(sourceEventId, 120) || !shortText(type, 80) ||
        !/^[A-Za-z0-9_-]+$/.test(type)) {
      return json({ error: "Secuencia de jugadas inválida en la posición " + (i + 1) }, 400);
    }
    const event: Record<string, unknown> = { sequence, sourceEventId, type };
    const fields: [string, string, number][] = [
      ["playerId", "jugadorId", 120], ["pitcherId", "lanzadorId", 120],
      ["origin", "origen", 40], ["narrationId", "narracionId", 120],
      ["originalNarration", "relatoOriginal", 500], ["hitType", "tipoBatazo", 80],
      ["hardness", "dureza", 40], ["direction", "direccion", 80], ["result", "resultadoBatazo", 80],
    ];
    for (const [target, source, max] of fields) {
      const value = e?.[target] ?? e?.[source];
      if (value != null) {
        if (typeof value !== "string" || value.length > max) return json({ error: "Campo de jugada inválido: " + target }, 400);
        event[target] = value;
      }
    }
    const quantity = Number(e?.quantity ?? e?.cantidad ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return json({ error: "Cantidad de jugada inválida" }, 400);
    event.quantity = quantity;
    for (const [target, source] of [["balls","bolas"],["strikes","strikes"],["pitches","lanzamientos"]] as const) {
      const value = e?.[target] ?? e?.[source];
      if (value != null) {
        if (!Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 99) return json({ error: "Conteo de jugada inválido" }, 400);
        event[target] = Number(value);
      }
    }
    cleanEvents.push(event);
  }

  const { data: tournament, error: tournamentError } = await admin.from("tournaments")
    .select("id").eq("slug", TOURNAMENT_SLUG).maybeSingle();
  if (tournamentError || !tournament) return json({ error: "Torneo no reconocido" }, 404);
  const { data: teams, error: teamsError } = await admin.from("teams")
    .select("id,name,group_name").eq("tournament_id", tournament.id)
    .eq("group_name", groupName).in("name", [m.homeTeam.trim(), m.awayTeam.trim()]);
  if (teamsError) return json({ error: "No se pudo validar el catálogo de equipos" }, 500);
  const home = teams?.find((t: any) => t.name === m.homeTeam.trim());
  const away = teams?.find((t: any) => t.name === m.awayTeam.trim());
  if (!home || !away) return json({ error: "Los equipos no coinciden exactamente con el grupo oficial" }, 422);

  const { data: previous, error: previousError } = await admin.from("game_replays")
    .select("replay_id,source_updated_at").eq("tournament_id", tournament.id)
    .eq("source_match_id", m.sourceMatchId).maybeSingle();
  if (previousError) return json({ error: "No se pudo comprobar la versión anterior" }, 500);
  if (previous?.replay_id === body.replayId) return json({ ok: true, duplicate: true });
  if (previous?.source_updated_at && Date.parse(m.sourceUpdatedAt) < Date.parse(previous.source_updated_at)) {
    return json({ error: "Se rechazó una reproducción más antigua que la ya recibida" }, 409);
  }

  const payload = {
    schemaVersion: 1, replayId: body.replayId, source: SOURCE_APP, tournamentSlug: TOURNAMENT_SLUG,
    match: {
      sourceMatchId: m.sourceMatchId, date: m.date, group: groupName,
      homeTeam: home.name, awayTeam: away.name, homeScore: m.homeScore, awayScore: m.awayScore,
      status: "validated", sourceUpdatedAt: new Date(m.sourceUpdatedAt).toISOString(),
    },
    players: cleanPlayers, events: cleanEvents,
  };
  const { error: saveError } = await admin.from("game_replays").upsert({
    tournament_id: tournament.id, replay_id: body.replayId, source_app: SOURCE_APP,
    source_match_id: m.sourceMatchId, schema_version: 1, match_date: m.date,
    group_name: groupName, home_team_id: home.id, away_team_id: away.id,
    home_team_name: home.name, away_team_name: away.name, status: "published",
    source_updated_at: new Date(m.sourceUpdatedAt).toISOString(), published_at: new Date().toISOString(),
    payload,
  }, { onConflict: "tournament_id,source_match_id" });
  if (saveError) {
    console.error("No se pudo guardar la reproducción", saveError.message);
    await admin.from("publication_audit").insert({
      publication_id: body.replayId, source_app: SOURCE_APP, source_match_id: m.sourceMatchId,
      outcome: "error", detail: { reason: "replay_write_failed", actor: user.id },
    });
    return json({ error: "No se pudo guardar la reproducción" }, 500);
  }
  const { error: auditError } = await admin.from("publication_audit").insert({
    publication_id: body.replayId, source_app: SOURCE_APP, source_match_id: m.sourceMatchId,
    outcome: "accepted", detail: { type: "game_replay", event_count: cleanEvents.length, actor: user.id },
  });
  if (auditError) console.error("No se pudo registrar auditoría de reproducción", auditError.message);
  return json({ ok: true, accepted: true, replayId: body.replayId, eventCount: cleanEvents.length });
});
