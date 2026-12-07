# Conexión segura Analizador → Torneos+

**Estado:** receptor desplegado en Supabase. La integración de las dos PWAs todavía no está activa.

## 1. Endpoint activo

`POST https://fgtjlevdnzqsxpkhmzkk.supabase.co/functions/v1/receive-analizador-publication`

- Requiere JWT válido de Supabase (verificación de plataforma activada).
- Requiere que el usuario esté autenticado, tenga el correo administrador confirmado `ewyderek@gmail.com` y perfil `admin` con estado `active`.
- El navegador debe enviar el JWT de sesión en `Authorization: Bearer <access_token>` y la clave publicable del proyecto en `apikey`.
- La clave service-role/secret nunca se envía al cliente.
- CORS limitado al origen de GitHub Pages de este proyecto.
- Solo método POST (además del preflight OPTIONS).

## 2. Paquete v1 aceptado

El cuerpo JSON debe tener esta estructura:

```json
{
  "schemaVersion": 1,
  "publicationId": "UUID único conservado para reintentos",
  "source": "tigres-analizador",
  "tournamentSlug": "wilmer-chadi-2026-2027",
  "match": {
    "sourceMatchId": "ID estable del encuentro",
    "date": "AAAA-MM-DD",
    "group": "A",
    "homeTeam": "Nombre oficial exacto",
    "awayTeam": "Nombre oficial exacto",
    "homeScore": 5,
    "awayScore": 3,
    "status": "validated",
    "sourceUpdatedAt": "2026-12-07T18:30:00.000Z"
  }
}
```

Los valores del marcador son solo ilustrativos. No representan resultados reales.

## 3. Validaciones

- Solo acepta el torneo autorizado `wilmer-chadi-2026-2027`.
- Solo admite los grupos A o B.
- Los dos equipos deben existir con el nombre oficial exacto y pertenecer al grupo indicado. No aplica equivalencias aproximadas.
- Los marcadores deben ser enteros, no negativos y distintos.
- El estado debe ser `validated`.
- El identificador de publicación debe ser UUID.
- El mismo `publicationId` se reconoce como duplicado; una actualización más antigua se rechaza.
- Los resultados aceptados se guardan en `official_matches`; los intentos se registran en `publication_audit`.

## 4. Respuestas principales

- `200`: aceptado o reintento duplicado.
- `400`: paquete inválido.
- `401`: falta autenticación válida.
- `403`: cuenta sin autorización.
- `409`: actualización antigua.
- `422`: nombre de equipo no reconocido exactamente.
- `500`: error interno o de guardado.

## 5. Protección de datos

- La función usa la clave de servicio solo en el entorno privado de Supabase, después de comprobar la identidad y el perfil del administrador.
- Ninguna clave secreta se guarda en el repositorio ni en la PWA.
- Torneos+ no recibe permisos para editar ni borrar los resultados oficiales.
- Los datos del Analizador no se borran ni se modifican; el servidor recibe únicamente una copia enviada de forma explícita.

## 6. Pendiente antes de activar el envío real

1. Hacer prueba controlada con la sesión de administrador y un partido ficticio; verificar aceptación, duplicado y rechazo.
2. Definir IDs persistentes para partidos reprogramados.
3. Aprobar las equivalencias de nombres del calendario con el catálogo oficial.
4. Implementar cálculo de posiciones en el servidor según el reglamento.
5. Conectar Torneos+ en modo lectura.
6. Añadir al Analizador el botón «Validar y publicar» y la cola offline.

**Situación actual:** función ACTIVE; torneo aún en borrador; cero resultados recibidos; sincronización real desactivada.
