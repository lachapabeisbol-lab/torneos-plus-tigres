const SUPABASE_URL = 'https://fgtjlevdnzqsxpkhmzkk.supabase.co';
const API_KEY = 'sb_publishable_mXRgR5kgaMdbiw_AmAQcWA_CwqSa5XV';
const CACHE_KEY = 'torneos-plus-analizador-catalog-v1';
const TOURNAMENT = 'wilmer-chadi-2026-2027';
let currentCatalog = null;
let loading = false;

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function normalize(value) {
  return String(value || '').toLocaleLowerCase('es').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function readCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return saved && saved.payload ? saved : null;
  } catch (_) { return null; }
}
async function obtenerCatalogo(force = false) {
  if (!force && currentCatalog) return currentCatalog;
  if (navigator.onLine) {
    try {
      const params = new URLSearchParams();
      params.set('select', 'payload,published_at,source_updated_at,status');
      params.set('status', 'eq.published');
      params.set('payload->>tournamentSlug', 'eq.' + TOURNAMENT);
      params.set('limit', '1');
      const url = SUPABASE_URL + '/rest/v1/analizador_catalog_publications?' + params.toString();
      const response = await fetch(url, { headers: { apikey: API_KEY }, cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const rows = await response.json();
      const data = Array.isArray(rows) ? rows[0] : null;
      if (data && data.payload && data.payload.tournamentSlug === TOURNAMENT) {
        currentCatalog = { payload: data.payload, publishedAt: data.published_at, sourceUpdatedAt: data.source_updated_at };
        localStorage.setItem(CACHE_KEY, JSON.stringify(currentCatalog));
        return currentCatalog;
      }
    } catch (error) {
      console.warn('No se pudo actualizar el catálogo publicado:', error.message);
    }
  }
  const cached = readCache();
  if (cached) currentCatalog = cached;
  return currentCatalog;
}
function formatDate(value) {
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es', { day: '2-digit', month: 'long', year: 'numeric' });
}
async function mostrarEquipos() {
  const detail = document.getElementById('detail');
  const pending = document.getElementById('sectionPending');
  if (!detail) return;
  if (pending) pending.hidden = true;
  ['galleryContent', 'replayContent'].forEach(id => { const el = document.getElementById(id); if (el) el.hidden = true; });
  let host = document.getElementById('teamDirectory');
  if (!host) { host = node('section', undefined, 'team-directory'); host.id = 'teamDirectory'; detail.append(host); }
  host.replaceChildren(node('p', 'Consultando los equipos y nóminas publicados…'));
  const record = await obtenerCatalogo(true);
  const payload = record && record.payload;
  if (!payload || !Array.isArray(payload.teams) || !payload.teams.length) {
    host.replaceChildren(node('div', 'Todavía no hay una publicación de equipos y nóminas desde el Analizador. Cuando se publique, aparecerá aquí automáticamente.', 'pending-note'));
    return;
  }
  const teams = payload.teams.slice().sort((a,b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name, 'es'));
  const players = teams.flatMap(team => (team.roster || []).map(player => ({ ...player, team: team.name, group: team.group })));
  const head = node('div', undefined, 'calendar-connection-head');
  head.append(node('p', '11.º TORNEO WILMER CHADI · 2026–2027', 'eyebrow'));
  head.append(node('h3', 'Equipos y nóminas'));
  head.append(node('p', 'Información publicada desde Tigres de Marianao BC Analizador. La consulta también utiliza la copia guardada en este dispositivo cuando no hay conexión.'));
  if (record.publishedAt) head.append(node('small', 'Última publicación recibida: ' + new Date(record.publishedAt).toLocaleString('es')));
  host.replaceChildren(head);
  const controls = node('div', undefined, 'team-search-controls');
  const search = node('input'); search.type = 'search'; search.placeholder = 'Buscar por nombre, apellido o equipo'; search.autocomplete = 'off'; search.setAttribute('aria-label', 'Buscar por nombre, apellido o equipo');
  const filter = node('select'); filter.setAttribute('aria-label', 'Filtrar por equipo');
  const allOption = node('option', 'Todos los equipos'); allOption.value = ''; filter.append(allOption);
  teams.forEach(team => { const option = node('option', team.name + ' · Grupo ' + team.group); option.value = team.name; filter.append(option); });
  controls.append(search, filter); host.append(controls);
  const summary = node('p', teams.length + ' equipos · ' + players.length + ' jugadores en las nóminas recibidas', 'calendar-summary');
  const results = node('div', undefined, 'team-roster-results');
  host.append(summary, results);
  function paint() {
    const query = normalize(search.value), selected = filter.value;
    const words = query ? query.split(' ') : [];
    const found = players.filter(player => (!selected || player.team === selected) &&
      words.every(word => normalize(player.name + ' ' + player.team).includes(word)));
    summary.textContent = found.length + ' jugador(es) encontrados · ' + (selected || 'Todos los equipos');
    results.replaceChildren();
    const byTeam = teams.filter(team => !selected || team.name === selected);
    byTeam.forEach(team => {
      const roster = found.filter(player => player.team === team.name);
      if (!roster.length) return;
      const card = node('article', undefined, 'team-roster-card');
      const title = node('h4', team.name + ' · Grupo ' + team.group);
      card.append(title, node('p', roster.length + ' jugador(es)'));
      const list = node('ul');
      roster.forEach(player => {
        const li = node('li');
        const name = node('b', player.name);
        li.append(name);
        const meta = [player.number ? 'N.º ' + player.number : '', player.position || ''].filter(Boolean).join(' · ');
        if (meta) li.append(node('small', meta));
        list.append(li);
      });
      card.append(list); results.append(card);
    });
    if (!results.children.length) results.append(node('p', 'No se encontraron jugadores con esos criterios.', 'pending-note'));
  }
  search.addEventListener('input', paint);
  filter.addEventListener('change', paint);
  paint();
}
const menu = document.getElementById('menuGrid');
menu?.addEventListener('click', event => {
  const card = event.target.closest('[data-section="equipos"]');
  if (!card) return;
  document.getElementById('detailTitle').textContent = 'Equipos y nóminas';
  document.getElementById('detailText').textContent = 'Consulta los jugadores por nombre, apellido o equipo.';
  mostrarEquipos();
});
window.addEventListener('torneos-catalogo-actualizado', () => {
  if (!document.getElementById('detail')?.hidden && document.getElementById('teamDirectory')) mostrarEquipos();
});
async function refreshAndNotify() {
  const previous = currentCatalog?.publishedAt || '';
  const next = await obtenerCatalogo(true);
  if (next && next.publishedAt !== previous) {
    window.dispatchEvent(new CustomEvent('torneos-catalogo-actualizado', { detail: next }));
  }
}
window.addEventListener('online', refreshAndNotify);
document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) refreshAndNotify(); });
const refreshTimer = window.setInterval(() => { if (navigator.onLine) refreshAndNotify(); }, 30000);
window.TorneosCatalogo = { obtenerCatalogo, mostrarEquipos };
