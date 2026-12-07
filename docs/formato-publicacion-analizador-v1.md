# Formato de publicación Analizador → Torneos+ (v1)

**Estado:** contrato de datos revisado contra el código actual del repositorio del Analizador. No activa sincronización ni modifica datos del Analizador.

## 1. Fuente autorizada para calendario y posiciones

La fuente adecuada para resultados del torneo es `datos.calendarioTorneo`, mantenida por `calendario-torneo.js`.

Un encuentro del calendario contiene actualmente:

- `id`: identificador del calendario, construido como `AAAA-MM-DD-N` (fecha y número de encuentro de esa jornada).
- `fecha`: fecha `AAAA-MM-DD`.
- `grupo`: grupo del encuentro.
- `hora`: horario programado.
- `local`, `visitante`: nombres tal como aparecen en el calendario.
- `estado`: `pendiente` o `finalizado` (los eventos especiales y descansos tienen tipos propios).
- `carrerasLocal`, `carrerasVisitante`: marcador.
- `actualizadoEn`: fecha/hora ISO de la última edición del resultado.

Solo se consideran publicables los encuentros que cumplan todas estas condiciones:

1. `estado === "finalizado"`.
2. No son eventos especiales ni descansos.
3. Ambos marcadores son enteros no negativos y distintos.
4. El responsable pulsa una acción explícita **Validar y publicar**.
5. El encuentro pertenece a un torneo y jornada reconocidos por el servidor.

Un partido finalizado localmente NO se publica automáticamente.

## 2. Datos que no deben confundirse

El Analizador también mantiene `datos.partidos`, que contiene partidos anotados por Tigres, con rival, entradas, eventos, participantes y estado. Esa colección alimenta estadísticas del equipo y del Narrador.

No es el mismo registro que un encuentro de `calendarioTorneo`. No se deben emparejar automáticamente por fecha o por rival, ni enviar eventos/estadísticas individuales en esta primera integración.

La exportación actual para Narrador (`tigres-partido-narrador-v1`) es un formato distinto y no debe reutilizarse como publicación oficial del torneo.

## 3. Sobre de publicación propuesto

El adaptador del Analizador preparará un paquete pequeño, no un respaldo completo:

```json
{
  "schemaVersion": 1,
  "publicationId": "UUID generado y guardado para este envío",
  "source": "tigres-analizador",
  "tournamentSlug": "wilmer-chadi-2026-2027",
  "match": {
    "sourceMatchId": "2026-12-12-1",
    "date": "2026-12-12",
    "group": "B",
    "homeTeam": "Titanes",
    "awayTeam": "La Farándula",
    "homeScore": 0,
    "awayScore": 0,
    "status": "validated",
    "sourceUpdatedAt": "2026-12-12T18:30:00.000Z"
  }
}
```

Los valores del ejemplo son ilustrativos; no representan un resultado real. El paquete real usará los valores guardados en el calendario. `publicationId` se crea una vez para el envío y se conserva en la cola local para que los reintentos no dupliquen la publicación.

## 4. Reglas del servidor

- Autenticar la identidad técnica del Analizador en una Edge Function; nunca colocar secretos de servidor en la PWA.
- Validar `schemaVersion`, torneo permitido, identificador, equipos, marcador, estado y fecha.
- Resolver los nombres del calendario contra el catálogo oficial de equipos. No crear equipos automáticamente a partir de texto recibido.
- Insertar o actualizar por `tournament_id + source_match_id`; rechazar paquetes antiguos si `sourceUpdatedAt` es anterior al dato ya publicado.
- Guardar cada intento en `publication_audit`.
- No aceptar escrituras desde el navegador de Torneos+ a `official_matches` ni a `standings_snapshots`.
- Calcular posiciones en el servidor a partir de los resultados oficiales aceptados, aplicando las reglas del torneo. No confiar en una tabla de posiciones calculada por el cliente.
- Torneos+ solo tendrá lectura de resultados y posiciones publicadas.

## 5. Identificadores y puntos que requieren resolver

- El ID actual del calendario se forma con fecha y orden del encuentro de esa jornada. Si cambia el orden de la programación, el ID puede cambiar; antes de activar envíos se debe conservar un ID persistente o una tabla de correspondencia para reprogramaciones.
- Los nombres del calendario usan abreviaturas y variantes (por ejemplo, `Carlos P.S`, `Santa Fe`, `Hermandad`) que deben vincularse explícitamente a los nombres oficiales del torneo. No se deben fusionar equipos solo por similitud textual.
- El proyecto Supabase ya existe, pero el catálogo de torneos/equipos y la función receptora aún deben prepararse.
- El calendario actual guarda el marcador, pero no contiene un estado de aprobación/publicación independiente. Se añadirá un control explícito de validación y una cola pendiente, sin modificar ni borrar los datos guardados existentes.

## 6. Próxima implementación

1. Crear el torneo y catálogo de equipos en Supabase como borrador, con identificadores externos estables.
2. Crear la Edge Function receptora y probar autenticación, validación, duplicados y auditoría con datos ficticios.
3. Conectar Torneos+ en modo solo lectura.
4. Solo después añadir al Analizador el botón **Validar y publicar**, cola offline y reintentos.

**Límite:** hasta completar estas pruebas, no se envían datos reales y no se modifica la aplicación Analizador.
