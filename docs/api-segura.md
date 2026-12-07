# Contrato propuesto de conexión segura

**Estado:** contrato de datos v1 revisado contra el Analizador. La Edge Function receptora y la sincronización todavía no están desplegadas. Ver `formato-publicacion-analizador-v1.md`.

## 1. Separación de aplicaciones

- **Analizador Tigres:** conserva los datos originales y es la única fuente autorizada para validar y publicar resultados y estadísticas oficiales.
- **Torneos+:** consulta y presenta las publicaciones recibidas. No puede crear, editar ni borrar resultados en el Analizador.
- **Servidor central:** recibe publicaciones autenticadas, valida su estructura, evita duplicados y distribuye la información publicada.
- Las cuentas de Torneos+ son independientes de las cuentas y los datos del Analizador.

## 2. Flujo de publicación

1. El responsable valida el partido en el Analizador.
2. El Analizador prepara una publicación con identificador único, torneo, partido, versión del esquema y datos oficiales.
3. Si no hay conexión, conserva la publicación pendiente localmente para reintentar más tarde.
4. El servidor autentica la aplicación emisora y valida que la publicación esté marcada como validada.
5. El servidor registra la publicación de forma idempotente: reenviar el mismo identificador no crea un segundo resultado.
6. Torneos+ consulta las publicaciones disponibles y actualiza su vista.
7. El servidor conserva fecha, identificador y resultado de cada intento para auditoría.

## 3. Rutas de API propuestas

Todas las rutas usarán HTTPS. Los nombres son una propuesta de diseño, no direcciones activas.

| Método y ruta | Uso | Permiso |
|---|---|---|
| POST /v1/publicaciones/partidos | Recibir un resultado oficial | Aplicación Analizador autenticada |
| GET /v1/torneos | Consultar torneos publicados | Lectura pública o sesión válida, según política |
| GET /v1/torneos/{torneoId}/partidos | Consultar partidos y resultados | Lectura |
| GET /v1/torneos/{torneoId}/posiciones | Consultar clasificación publicada | Lectura |
| GET /v1/publicaciones/{publicacionId} | Consultar estado de una publicación | Aplicación emisora autorizada |

Las rutas administrativas de usuarios, galerías, enlaces, historia y reglamentos se definirán por separado y no tendrán permiso para escribir resultados deportivos.

## 4. Sobre de publicación

Cada envío incluirá, como mínimo:

- `schemaVersion`: versión del formato.
- `publicationId`: identificador único generado para esa publicación.
- `tournamentId`: identificador estable del torneo.
- `matchId`: identificador estable del partido.
- `status`: debe ser `validated`.
- `publishedAt`: fecha y hora de publicación.
- `source`: identificación de la aplicación Analizador.
- `data`: contenido oficial del partido, según el formato que se confirme al terminar de revisar el código fuente del Analizador.

No se fijan todavía los campos internos de `data`: deben corresponder exactamente a los datos reales que el Analizador valida y exporta. No se deben inventar ni reconstruir estadísticas en el servidor.

## 5. Seguridad y permisos

- HTTPS obligatorio.
- Credenciales privadas guardadas en el servidor; nunca incrustadas en el código público ni en una APK.
- Tokens de corta duración y permisos mínimos.
- Identidad de aplicación distinta de la identidad de cada usuario.
- Validación de esquema, torneo, partido y estado antes de aceptar un envío.
- Restricciones de base de datos para impedir duplicados por `publicationId` y controlar versiones por partido.
- Registro de auditoría y copias de seguridad.
- Torneos+ tendrá permisos de lectura para datos deportivos oficiales; no tendrá permisos de escritura ni borrado sobre ellos.
- Las funciones de registro, revisión, suspensión y moderación de usuarios se administrarán separadamente.

## 6. Reintentos y conexión intermitente

El Analizador mantendrá una cola local de publicaciones pendientes. Tras recuperar Internet, reintentará los envíos de forma segura. El servidor responderá si la publicación fue aceptada, ya existía o necesita revisión. Un fallo de red no debe borrar la publicación pendiente.

## 7. Decisiones pendientes antes de activar la API

1. Confirmar el formato exacto de exportación del Analizador y los identificadores estables de torneo y partido.
2. Crear el proyecto de nube y configurar sus credenciales de forma privada.
3. Implementar y probar la recepción autenticada, la idempotencia y el registro de auditoría.
4. Implementar la lectura en Torneos+.
5. Probar envíos repetidos, desconexión, reintentos y permisos antes de conectar el Analizador real.

**Regla permanente:** Torneos+ y Tigres Beisbol Manager seguirán siendo aplicaciones independientes. La API solo transporta publicaciones oficiales autorizadas.
