import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

const supabase = createClient(
  'https://fgtjlevdnzqsxpkhmzkk.supabase.co',
  'sb_publishable_mXRgR5kgaMdbiw_AmAQcWA_CwqSa5XV'
);
const TOURNAMENT = 'wilmer-chadi-2026-2027';
const menu = document.getElementById('menuGrid');
let loading = false;

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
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
      card.append(node('small', formatCatalogDate(item.date) + time));
      if (item.type === 'match') {
        card.append(node('b', item.homeTeam + ' vs. ' + item.awayTeam));
        const status = item.status === 'finalized' ? 'Resultado final' : 'Pendiente';
        card.append(node('span', status));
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
function formatCatalogDate(value) {
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es', { day:'2-digit', month:'long', year:'numeric' });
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
  if (!host) {
    host = node('div');
    host.id = 'officialCalendar';
    detail.append(host);
  }
  host.replaceChildren(node('p', 'Consultando el calendario oficial…'));
  try {
    const { data: userData } = await supabase.auth.getUser();
    let isAdmin = false;
    if (userData?.user) {
      const { data: profile } = await supabase.from('profiles')
        .select('role,account_status')
        .eq('user_id', userData.user.id).maybeSingle();
      isAdmin = profile?.role === 'admin' && profile?.account_status === 'active';
    }
    const publishedCatalog = window.TorneosCatalogo ? await window.TorneosCatalogo.obtenerCatalogo(true) : null;
    if (publishedCatalog?.payload?.calendar?.length) {
      host.replaceChildren();
      renderCatalogCalendar(publishedCatalog, host);
      return;
    }
    const { data, error } = await supabase.from('scheduled_matches')
      .select('source_match_id,match_date,start_time,end_time,group_name,home_team_name,away_team_name,schedule_status,payload,tournaments!inner(name,slug,status)')
      .eq('tournaments.slug', TOURNAMENT)
      .order('match_date', { ascending: true })
      .order('start_time', { ascending: true });
    if (error) throw error;
    host.replaceChildren();
    const rows = data || [];
    const heading = node('div', undefined, 'calendar-connection-head');
    heading.append(node('p', '11.º TORNEO WILMER CHADI · 2026–2027', 'eyebrow'));
    heading.append(node('h3', 'Calendario de encuentros'));
    heading.append(node('p', isAdmin
      ? 'Vista administrativa: permite revisar la programación antes de hacerla pública.'
      : 'Se muestran únicamente los encuentros cuya programación haya sido publicada.'));
    host.append(heading);
    if (!rows.length) {
      const note = node('div', undefined, 'pending-note');
      note.append(node('b', 'La conexión con el calendario está preparada, pero todavía no hay encuentros importados.'));
      note.append(node('p', 'El calendario base contiene 63 encuentros (35 del grupo A y 28 del B). Se añadieron también los 4 partidos reprogramados por inclemencias del clima, para un total de 67. Los cuatro quedan clasificados en el grupo A aunque su nueva fecha aparezca dentro de una jornada del grupo B.'));
      note.append(node('p', 'Cuando se confirme la lista definitiva de 63, se podrá sincronizar sin tocar los datos locales del Analizador.'));
      host.append(note);
      return;
    }
    const summary = node('p', rows.length + ' encuentros recibidos · ' +
      rows.filter(x => x.schedule_status === 'published').length + ' publicados · ' +
      rows.filter(x => x.schedule_status === 'draft').length + ' en revisión', 'calendar-summary');
    host.append(summary);
    const groups = ['A','B'];
    for (const group of groups) {
      const list = rows.filter(x => x.group_name === group);
      if (!list.length) continue;
      host.append(node('h3', 'Grupo ' + group));
      const section = node('div', undefined, 'calendar-match-list');
      for (const match of list) {
        const card = node('article', undefined, 'calendar-match');
        const date = new Date(match.match_date + 'T00:00:00');
        const dateText = date.toLocaleDateString('es', { day:'2-digit', month:'long', year:'numeric' });
        const time = match.start_time ? match.start_time.slice(0,5) +
          (match.end_time ? ' – ' + match.end_time.slice(0,5) : '') : 'Hora por confirmar';
        card.append(node('small', dateText + ' · ' + time));
        card.append(node('b', match.home_team_name + ' vs ' + match.away_team_name));
        card.append(node('span', match.schedule_status === 'published' ? 'Publicado' :
          match.schedule_status === 'postponed' ? 'Reprogramado' :
          match.schedule_status === 'cancelled' ? 'Cancelado' : 'En revisión'));
        if (match.payload?.rescheduled_due_to_weather) card.append(node('small', 'Reprogramado por inclemencias del clima'));
        section.append(card);
      }
      host.append(section);
    }
  } catch (error) {
    host.replaceChildren(node('p', 'No se pudo consultar el calendario. ' + (error?.message || 'Comprueba tu conexión.'), 'pending-note'));
  } finally {
    loading = false;
  }
}

window.addEventListener('torneos-catalogo-actualizado', () => {\n  if (!document.getElementById('detail')?.hidden && document.getElementById('officialCalendar')) showCalendar();\n});\n\nmenu?.addEventListener('click', event => {
  const card = event.target.closest('[data-section="calendario"]');
  if (card) showCalendar();
});
