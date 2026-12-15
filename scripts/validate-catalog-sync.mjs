import fs from 'node:fs';

const read = (path) => fs.readFileSync(path, 'utf8');
const fail = (message) => { console.error('ERROR:', message); process.exitCode = 1; };
const ok = (message) => console.log('OK:', message);

const rosterSource = read('analizador/buscador-jugadores-grupo.js');
const start = rosterSource.indexOf('const NOMINAS_GRUPO = [');
const end = rosterSource.indexOf('\n  ];', start);
if (start < 0 || end < 0) {
  fail('No se pudo localizar la fuente de nóminas del Analizador.');
} else {
  const block = rosterSource.slice(start, end);
  const teams = [...block.matchAll(/\{\s*equipo:\s*"([^"]+)"\s*,\s*jugadores:\s*\[([\s\S]*?)\]\s*\}/g)];
  const aliases = {
    'Carlos P.S.': 'Carlos por Siempre',
    'Los Piratas': 'Piratas',
    'Royals del Cerro': 'Royals',
    'Guerreros de Centro Habana': 'Guerreros',
    'SwuinHavana': 'Swing Habana',
    'Tigres de Marianao BC': 'Tigres de Marianao BC',
    'Santa Felicia': 'Santa Felicia',
    'La Hermandad': 'La Hermandad'
  };
  const canonical = (name) => aliases[name] || name;
  const names = teams.map((match) => canonical(match[1]));
  const unique = new Set(names);
  if (teams.length !== 19) fail(`Se esperaban 19 nóminas; se encontraron ${teams.length}.`);
  else ok('La fuente contiene exactamente 19 nóminas.');
  if (unique.size !== 19) fail('Hay nombres de equipos duplicados después de normalizar alias.');
  else ok('Los 19 nombres de equipo quedan únicos tras normalizar alias.');
  const requiredA = ['Varona','Guardianes','Tigres de Marianao BC','Habana Vieja','Calle 13','La Unión','La Familia','Carlos por Siempre','Piratas','Santa Felicia'];
  const requiredB = ['Royals','Guerreros','Titanes','Swing Habana','Juveniles','La Farándula','Tiburones','Indios','La Hermandad'];
  for (const name of [...requiredA, ...requiredB]) {
    if (!unique.has(name)) fail(`Falta el equipo oficial: ${name}`);
  }
  if (requiredA.every((name) => unique.has(name)) && requiredB.every((name) => unique.has(name)))
    ok('Los 10 equipos del Grupo A y los 9 del Grupo B están representados.');
  const tigers = teams.find((match) => canonical(match[1]) === 'Tigres de Marianao BC');
  const tigersCount = tigers ? [...tigers[2].matchAll(/"[^"]+"/g)].length : 0;
  if (tigersCount !== 20) fail(`La nómina de referencia de Tigres debería tener 20 jugadores; tiene ${tigersCount}.`);
  else ok('La nómina de referencia de Tigres conserva sus 20 nombres.');
}

const source = read('analizador/app.js');
const publish = read('analizador/catalogo-sync.js');
const calendar = read('analizador/calendario-torneo.js');
const directory = read('prueba/catalogo.js');
const calendarView = read('prueba/calendario.js');
const sw = read('prueba/service-worker.js');
const html = read('prueba/index.html');
const gradle = read('android/app/build.gradle');
const activity = read('android/app/src/main/java/com/tigres/torneosplus/MainActivity.java');

if (!source.includes('window.TigresCatalogoFuente') ||
    !source.includes('window.TigresNominasGrupoPublicacion') ||
    !source.includes('TigresCalendarioPublicacion')) fail('Falta el punto de entrada de publicación en Analizador.');
else ok('Analizador conecta la fuente de equipos y calendario.');

if (!calendar.includes('window.TigresCalendarioPublicacion') ||
    !calendar.includes('return out.map(p => ({...p}))')) fail('No se encontró el exportador de calendario de solo lectura.');
else ok('El exportador del calendario devuelve una copia sin guardar ni reemplazar datos locales.');

if (!publish.includes('teams:source.teams,calendar:source.calendar') ||
    !publish.includes('No se envían números de identidad ni estadísticas')) fail('El paquete de publicación no coincide con el alcance protegido.');
else ok('El paquete de publicación limita el contenido a nóminas y calendario.');

if (!directory.includes('normalize(player.name + \' \' + player.team)') ||
    !directory.includes('localStorage.setItem(CACHE_KEY')) fail('Falta búsqueda por jugador/equipo o caché local en Torneos+.');
else ok('Torneos+ permite buscar por nombre, apellido y equipo y conserva copia local.');

if (!directory.includes('payload->>tournamentSlug') ||
    !directory.includes("'eq.' + TOURNAMENT")) fail('La consulta no está filtrando el torneo correcto.');
else ok('La consulta de Torneos+ filtra por el torneo Wilmer Chadi.');

if (!calendarView.includes('window.TorneosCatalogo.obtenerCatalogo(true)') ||
    !calendarView.includes('torneos-catalogo-actualizado')) fail('El calendario no consume ni refresca el catálogo publicado.');
else ok('El calendario consume y refresca la publicación del Analizador.');

if (!sw.includes("'./catalogo.js'") || !sw.includes('preview-v6-catalog-sync')) fail('El service worker no incluye el módulo de catálogo o no versiona su caché.');
else ok('El service worker precarga el módulo de catálogo con caché versionada.');

if (!html.includes('v0.1.14') || html.includes('vv0.1.14')) fail('La versión visible de Torneos+ no está normalizada a v0.1.14.');
else ok('La interfaz identifica correctamente la versión v0.1.14.');

if (!activity.includes('/torneos-plus-tigres/preview/')) fail('El APK no apunta al entorno de prueba aislado.');
else ok('El APK abre el entorno de prueba aislado y no la web estable.');

if (!gradle.includes('versionCode 15') || !gradle.includes("versionName '0.1.14'")) fail('La versión Android no coincide con v0.1.14.');
else ok('La versión Android coincide con v0.1.14.');

if (process.exitCode) process.exit(process.exitCode);
console.log('Validación del contrato de sincronización completada.');
