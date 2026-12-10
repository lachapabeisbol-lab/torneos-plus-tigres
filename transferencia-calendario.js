import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

const supabase = createClient(
  'https://fgtjlevdnzqsxpkhmzkk.supabase.co',
  'sb_publishable_mXRgR5kgaMdbiw_AmAQcWA_CwqSa5XV'
);
const TOURNAMENT_SLUG = 'wilmer-chadi-2026-2027';
const SOURCE_APP = 'tigres-analizador';
const ALIASES = new Map([
  ['carlos p.s', 'carlos por siempre'],
  ['tigres', 'tigres de marianao bc'],
  ['santa fe', 'santa felicia'],
  ['hermandad', 'la hermandad']
]);

const $ = id => document.getElementById(id);
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();

function setMessage(host, message, kind = '') {
  const status = host.querySelector('#calendarImportStatus');
  if (!status) return;
  status.textContent = message;
  status.dataset.kind = kind;
  try {
    sessionStorage.setItem('torneosplus.vp.calendar.status', JSON.stringify({ message, kind }));
  } catch {}
}

async function isActiveAdmin() {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return false;
  const { data: profile, error } = await supabase.from('profiles')
    .select('role,account_status')
    .eq('user_id', user.id)
    .maybeSingle();
  return !error && profile?.role === 'admin' && profile?.account_status === 'active';
}

function validateEnvelope(pkg) {
  if (!pkg || pkg.format !== 'tigres-analizador-calendar-transfer' ||
      pkg.schema_version !== 1 ||
      pkg.direction !== 'analizador-to-torneos-plus' ||
      pkg.tournament?.slug !== TOURNAMENT_SLUG) {
    throw new Error('El archivo no corresponde al calendario autorizado de Tigres Analizador.');
  }
  if (!Array.isArray(pkg.matches) || pkg.matches.length === 0 ||
      pkg.match_count !== pkg.matches.length) {
    throw new Error('El archivo está incompleto o la cantidad de encuentros no coincide.');
  }
  const ids = new Set();
  for (const match of pkg.matches) {
    if (!match || typeof match.source_match_id !== 'string' || !match.source_match_id.trim() ||
        ids.has(match.source_match_id)) {
      throw new Error('Hay identificadores de partidos vacíos o repetidos.');
    }
    ids.add(match.source_match_id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(match.match_date) ||
        !['A', 'B'].includes(match.group_name) ||
        !match.home_team_name || !match.away_team_name ||
        norm(match.home_team_name) === norm(match.away_team_name)) {
      throw new Error('Hay un encuentro con fecha, grupo o equipos inválidos: ' + match.source_match_id);
    }
    for (const field of ['start_time', 'end_time']) {
      if (match[field] !== null && match[field] !== undefined &&
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(match[field])) {
        throw new Error('Hay un horario inválido en el encuentro ' + match.source_match_id);
      }
    }
  }
  return pkg.matches;
}

function resolveTeam(name, teams) {
  const key = norm(name);
  const canonical = ALIASES.get(key) || key;
  return teams.find(team => norm(team.name) === canonical) || null;
}

async function importFile(file, host) {
  if (!file) return;
  if (!await isActiveAdmin()) throw new Error('Solo una cuenta administradora activa puede importar el calendario.');
  setMessage(host, 'Leyendo y validando el archivo…');
  let pkg;
  try {
    pkg = JSON.parse(await file.text());
  } catch {
    throw new Error('El archivo no contiene un JSON válido.');
  }
  const matches = validateEnvelope(pkg);

  const { data: tournament, error: tournamentError } = await supabase.from('tournaments')
    .select('id,slug,status')
    .eq('slug', TOURNAMENT_SLUG)
    .maybeSingle();
  if (tournamentError || !tournament) throw new Error('No se encontró el torneo de destino en Torneos+.');

  const { data: teams, error: teamsError } = await supabase.from('teams')
    .select('id,name,group_name')
    .eq('tournament_id', tournament.id);
  if (teamsError) throw new Error('No se pudieron consultar los equipos de Torneos+: ' + teamsError.message);

  const existingById = new Map();
  const { data: existing, error: existingError } = await supabase.from('scheduled_matches')
    .select('source_match_id,source_app,schedule_status,payload')
    .eq('tournament_id', tournament.id);
  if (existingError) throw new Error('No se pudo comprobar el calendario actual: ' + existingError.message);
  for (const row of existing || []) existingById.set(row.source_match_id, row);

  const now = new Date().toISOString();
  const rows = matches.map(match => {
    const home = resolveTeam(match.home_team_name, teams || []);
    const away = resolveTeam(match.away_team_name, teams || []);
    if (!home || !away) {
      throw new Error('No se encontró el equipo correspondiente a ' +
        match.home_team_name + ' vs ' + match.away_team_name + '.');
    }
    if (home.id === away.id || home.group_name !== match.group_name || away.group_name !== match.group_name) {
      throw new Error('El grupo del encuentro no coincide con los grupos oficiales: ' +
        match.home_team_name + ' vs ' + match.away_team_name + '.');
    }
    const previous = existingById.get(match.source_match_id);
    if (previous && previous.source_app !== SOURCE_APP) {
      throw new Error('El identificador ' + match.source_match_id +
        ' ya pertenece a otra fuente. Se canceló la importación para proteger los datos.');
    }
    return {
      tournament_id: tournament.id,
      source_app: SOURCE_APP,
      source_match_id: match.source_match_id,
      schema_version: 1,
      match_date: match.match_date,
      start_time: match.start_time || null,
      end_time: match.end_time || null,
      group_name: match.group_name,
      home_team_id: home.id,
      away_team_id: away.id,
      home_team_name: home.name,
      away_team_name: away.name,
      schedule_status: previous?.schedule_status || 'draft',
      source_updated_at: pkg.exported_at || null,
      payload: {
        ...(previous?.payload || {}),
        original_group: match.payload?.original_group || null,
        source_app: SOURCE_APP,
        source_match_id: match.source_match_id,
        transfer_schema_version: 1,
        imported_at: now
      },
      updated_at: now
    };
  });

  const groups = rows.reduce((acc, row) => {
    acc[row.group_name] = (acc[row.group_name] || 0) + 1;
    return acc;
  }, {});
  const updates = rows.filter(row => existingById.has(row.source_match_id)).length;
  const inserts = rows.length - updates;
  const confirmation = [
    'Se recibirá una copia del calendario en Torneos+.',
    '',
    rows.length + ' encuentros · Grupo A: ' + (groups.A || 0) + ' · Grupo B: ' + (groups.B || 0),
    'Coincidencias que se actualizarán: ' + updates,
    'Encuentros nuevos: ' + inserts,
    '',
    'No se borrarán encuentros ausentes del archivo. Se conservará el estado de publicación actual.',
    'No se enviará ningún dato de regreso a Tigres Analizador.',
    '',
    '¿Continuar?'
  ].join('\n');
  if (!window.confirm(confirmation)) {
    setMessage(host, 'Importación cancelada. No se modificó Torneos+.', 'pending');
    return;
  }

  setMessage(host, 'Importando ' + rows.length + ' encuentros en Torneos+…');
  const { data, error } = await supabase.from('scheduled_matches')
    .upsert(rows, { onConflict: 'tournament_id,source_match_id' })
    .select('source_match_id');
  if (error) throw new Error('Supabase rechazó la importación: ' + error.message);

  setMessage(host,
    'Recepción completada: ' + (data?.length ?? rows.length) +
    ' encuentros guardados en Torneos+. El calendario del Analizador no fue modificado.',
    'success'
  );
  const summary = host.querySelector('#calendarImportSummary');
  if (summary) {
    summary.textContent = 'Última recepción: ' + rows.length +
      ' encuentros · A: ' + (groups.A || 0) + ' · B: ' + (groups.B || 0);
    try { sessionStorage.setItem('torneosplus.vp.calendar.summary', summary.textContent); } catch {}
  }
  window.dispatchEvent(new CustomEvent('torneosplus:calendar-imported'));
}

let adminCheckComplete = false;
let adminCheckPending = false;
let adminAuthorized = false;

function mountImportPanel() {
  const host = $('officialCalendar');
  if (!host || host.querySelector('#calendarImportPanel')) return;
  if (!adminCheckComplete) {
    if (adminCheckPending) return;
    adminCheckPending = true;
    isActiveAdmin().then(isAdmin => {
      adminCheckComplete = true;
      adminAuthorized = isAdmin;
      if (adminAuthorized) mountImportPanel();
    }).catch(() => {
      adminCheckComplete = true;
      adminAuthorized = false;
    }).finally(() => { adminCheckPending = false; });
    return;
  }
  if (!adminAuthorized || !host.isConnected) return;

  const panel = document.createElement('section');
  panel.id = 'calendarImportPanel';
  panel.className = 'calendar-import-panel';

  let panelStatusPlaceholder = null;
  const title = document.createElement('h3');
  title.textContent = 'Recepción desde Tigres Analizador';
  const description = document.createElement('p');
  description.textContent = 'Importa el archivo JSON del calendario. Torneos+ guardará una copia propia; no tiene acceso para modificar el Analizador.';
  const summary = document.createElement('p');
  summary.id = 'calendarImportSummary';
  summary.textContent = 'Importación manual y controlada · Solo calendario.';
  try {
    const savedSummary = sessionStorage.getItem('torneosplus.vp.calendar.summary');
    const savedStatus = sessionStorage.getItem('torneosplus.vp.calendar.status');
    if (savedSummary) summary.textContent = savedSummary;
    if (savedStatus) {
      const state = JSON.parse(savedStatus);
      const savedMessage = document.createElement('p');
      savedMessage.id = 'calendarImportStatus';
      savedMessage.setAttribute('role', 'status');
      savedMessage.setAttribute('aria-live', 'polite');
      savedMessage.textContent = state.message || '';
      savedMessage.dataset.kind = state.kind || '';
      // Se añade después de crear el resto de controles.
      panelStatusPlaceholder = savedMessage;
    }
  } catch {}
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Seleccionar archivo del Analizador';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.hidden = true;
  const status = document.createElement('p');
  status.id = 'calendarImportStatus';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    button.disabled = true;
    try {
      await importFile(file, panel);
    } catch (error) {
      setMessage(panel, error?.message || 'No se pudo recibir el calendario.', 'error');
    } finally {
      button.disabled = false;
      input.value = '';
    }
  });

  if (panelStatusPlaceholder) {
    status.textContent = panelStatusPlaceholder.textContent;
    status.dataset.kind = panelStatusPlaceholder.dataset.kind || '';
  }
  panel.append(title, description, summary, button, input, status);
  host.prepend(panel);
}

const observer = new MutationObserver(mountImportPanel);
observer.observe(document.body, { childList: true, subtree: true });
supabase.auth.onAuthStateChange((_event, session) => {
  adminCheckComplete = false;
  adminAuthorized = false;
  if (!session) document.getElementById('calendarImportPanel')?.remove();
  mountImportPanel();
});
mountImportPanel();
window.addEventListener('torneosplus:calendar-imported', () => {
  const host = $('officialCalendar');
  if (host) host.dataset.refreshAfterImport = '1';
});
