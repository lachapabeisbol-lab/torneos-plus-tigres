# Backend recomendado: Supabase

## Decisión de arquitectura

Supabase aloja PostgreSQL, autenticación, almacenamiento y funciones de servidor para Torneos+.

## Componentes

- **PostgreSQL:** torneos, equipos, encuentros oficiales, posiciones, galería, enlaces, reglamentos, historia, perfiles y auditoría.
- **Supabase Auth:** cuentas independientes de Tigres Beisbol Manager.
- **RLS:** los datos deportivos oficiales se consultan en modo lectura desde Torneos+.
- **Edge Functions:** recepción autenticada de resultados procedentes del Analizador.
- **Storage:** imágenes, portadas y documentos.
- **Realtime:** se podrá añadir después para avisos de nuevas publicaciones.

## Roles

- Visitante: consulta contenido público.
- Usuario registrado: funciones de colaboración que se habiliten.
- Moderador: revisión de reportes y actividad.
- Administrador: administración de cuentas y contenido.
- Emisor de resultados: el Analizador envía paquetes validados usando una sesión autorizada; no contiene claves secretas de servidor.

## Separación de datos

El Analizador conserva sus datos originales. Supabase recibe una copia de cada resultado que se envíe explícitamente y valide el servidor. Torneos+ consulta esos registros; no modifica los datos del Analizador.

## Receptor desplegado

- Función: `receive-analizador-publication`
- Endpoint: `https://fgtjlevdnzqsxpkhmzkk.supabase.co/functions/v1/receive-analizador-publication`
- Estado comprobado: ACTIVE, versión 1.
- Verificación JWT de plataforma: activada.
- Además exige sesión Supabase válida, correo administrador `ewyderek@gmail.com` confirmado y perfil `admin` con estado `active`.
- Solo acepta el torneo `wilmer-chadi-2026-2027`, versión de esquema 1 y nombres exactos del catálogo del grupo correspondiente.
- Comprueba marcador entero no negativo y no empatado, estado `validated`, identificador de publicación y fecha de actualización.
- Rechaza actualizaciones antiguas y reconoce reintentos con el mismo `publicationId`.
- Guarda resultados en `official_matches` y registra intentos en `publication_audit`.
- La clave de servicio solo se utiliza dentro del entorno de Supabase; nunca se coloca en el navegador o en GitHub.

## Límites actuales

- El torneo «11.º Torneo Wilmer Chadi» (2026-2027) permanece en estado `draft`; no se ha publicado.
- El catálogo contiene 19 equipos: 10 del Grupo A y 9 del Grupo B.
- Los alias del calendario (por ejemplo, abreviaturas) aún no están autorizados: el receptor exige coincidencia exacta con el nombre oficial.
- El ID de partido del calendario puede cambiar si se reordena una jornada; debe estabilizarse antes de habilitar la cola de publicación real.
- El receptor no calcula todavía las posiciones; primero se debe confirmar y programar el reglamento de desempates.
- No se ha enviado ningún resultado real. La tabla `official_matches` y la auditoría siguen vacías.
- La función está desplegada, pero no se ha conectado todavía el botón de publicación del Analizador ni la lectura de Torneos+.

## Próximos pasos

1. Probar la función con una sesión administrativa y datos ficticios, incluyendo duplicados y rechazos.
2. Resolver IDs estables y equivalencias oficiales de nombres.
3. Conectar la lectura de resultados en Torneos+.
4. Añadir al Analizador la acción explícita «Validar y publicar» y la cola offline.
5. Implementar cálculo de posiciones del lado del servidor y publicar el torneo solo tras las pruebas.
