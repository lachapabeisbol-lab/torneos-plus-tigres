const SUPABASE_URL = 'https://fgtjlevdnzqsxpkhmzkk.supabase.co';
const API_KEY = 'sb_publishable_mXRgR5kgaMdbiw_AmAQcWA_CwqSa5XV';
const TOURNAMENT = 'wilmer-chadi-2026-2027';
const menu = document.getElementById('menuGrid');
let loading = false;

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function formatDate(value) {
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es', { day:'2-digit', month:'long', year:'numeric' });
}
function renderCatalogCalendar(record, host) {
  const rows = (record.payload.calendar || []).slice().sort((a,b) =>
    String(a.date).localeCompare(String(b.date)) || String(a.time || '').localeCompare(String(b.time || '')));
  const heading = node('div', undefined, 'calendar-connection-head');
  heading.append(node('p', '11.º TORNEO WILMER CHADI · 2026–2027', 'eyebrow'));
  heading.append(node('h3', 'Calendario del Analizador'));
  heading.append(node('p', 'Sincronizado automáticamente desde la última publicación del Analizador.'));
  if (record.publishedAt) heading.append(node('small', 'Última actualización: ' + new Date(record.publishedAt).toLocaleString('es')));
  host.append(heading);
  if (!rows.length) { host.append(node('p', 'La última publicación no contiene encuentros.', 'pending-note')); return; }
  for (const group of ['A','B','Especial']) {
    const list = rows.filter(item => item.group === group);
    if (!list.length) continue;
    host.append(node('h3', group === 'Especial' ? 'Eventos especiales' : 'Grupo ' + group));
    const section = node('div', undefined, 'calendar-match-list');
    list.forEach(item => {
      const card = node('article', undefined, 'calendar-match');
      const time = item.time ? ' · ' + item.time : '';
      card.append(node('small', formatDate(item.date) + time));
      if (item.type === 'match') {
        card.append(node('b', item.homeTeam + ' vs. ' + item.awayTeam));
        card.append(node('span', item.status === 'finalized' ? 'Resultado final' : 'Pendiente'));
        if (item.status === 'finalized' && Number.isInteger(item.homeScore) && Number.isInteger(item.awayScore))
          card.append(node('strong', item.homeScore + ' - ' + item.awayScore));
      } else if (item.type === 'event') {
        card.append(node('b', item.event || 'Evento especial'));
        card.append(node('span', 'Evento · No cuenta para las posiciones'));
      } else {
        card.append(node('b', 'Descansa: ' + (item.restingTeam || 'Equipo por confirmar')));
      }
      section.append(card);
    });
    host.append(section);
  }
}
async function showCalendar() {
  const detail = document.getElementById('detail');
  const pending = document.getElementById('sectionPending');
  const gallery = document.getElementById('galleryContent');
  if (!detail || loading) return;
  loading = true;
  if (pending) pending.hidden = true;
  if (gallery) gallery.hidden = true;
  let host = document.getElementById('officialCalendar');
  if (!host) { host = node('div'); host.id = 'officialCalendar'; detail.append(host); }
  host.replaceChildren(node('p', 'Consultando el calendario publicado…'));
  try {
    const catalog = window.TorneosCatalogo ? await window.TorneosCatalogo.obtenerCatalogo(true) : null;
    if (catalog && catalog.payload && Array.isArray(catalog.payload.calendar) && catalog.payload.calendar.length) {
      host.replaceChildren();
      renderCatalogCalendar(catalog, host);
      return;
    }
    if (!navigator.onLine) {
      host.replaceChildren(node('p', 'No hay una copia del calendario publicada en este dispositivo. Conéctate para recibir la publicación del Analizador.', 'pending-note'));
      return;
    }
    const params = new URLSearchParams();
    params.set('select', 'source_match_id,match_date,start_time,end_time,group_name,home_team_name,away_team_name,schedule_status,payload,tournaments!inner(name,slug,status)');
    params.set('tournaments.slug', 'eq.' + TOURNAMENT);
    params.set('order', 'match_date.asc,start_time.asc');
    const response = await fetch(SUPABASE_URL + '/rest/v1/scheduled_matches?' + params.toString(), { headers: { apikey: API_KEY }, cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = await response.json();
    host.replaceChildren();
    const heading = node('div', undefined, 'calendar-connection-head');
    heading.append(node('p', '11.º TORNEO WILMER CHADI · 2026–2027', 'eyebrow'));
    heading.append(node('h3', 'Calendario de encuentros'));
    heading.append(node('p', 'Cuando el Analizador publique una actualización, el calendario sincronizado aparecerá aquí.'));
    host.append(heading);
    if (!rows.length) {
      host.append(node('p', 'Todavía no hay una publicación del calendario desde el Analizador.', 'pending-note'));
      return;
    }
    for (const group of ['A','B']) {
      const list = rows.filter(item => item.group_name === group);
      if (!list.length) continue;
      host.append(node('h3', 'Grupo ' + group));
      const section = node('div', undefined, 'calendar-match-list');
      list.forEach(match => {
        const card = node('article', undefined, 'calendar-match');
        const time = match.start_time ? match.start_time.slice(0,5) + (match.end_time ? ' – ' + match.end_time.slice(0,5) : '') : 'Hora por confirmar';
        card.append(node('small', formatDate(match.match_date) + ' · ' + time));
        card.append(node('b', match.home_team_name + ' vs. ' + match.away_team_name));
        card.append(node('span', match.schedule_status === 'published' ? 'Publicado' : match.schedule_status === 'postponed' ? 'Reprogramado' : match.schedule_status === 'cancelled' ? 'Cancelado' : 'En revisión'));
        section.append(card);
      });
      host.append(section);
    }
  } catch (error) {
    host.replaceChildren(node('p', 'No se pudo consultar el calendario. ' + (error?.message || 'Comprueba tu conexión.'), 'pending-note'));
  } finally {
    loading = false;
  }
}
window.addEventListener('torneos-catalogo-actualizado', () => {
  if (!document.getElementById('detail')?.hidden && document.getElementById('officialCalendar')) showCalendar();
});
menu?.addEventListener('click', event => {
  const card = event.target.closest('[data-section="calendario"]');
  if (card) showCalendar();
});
