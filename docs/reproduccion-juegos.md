# Reproducción de juegos — contrato v1

## Fuente verificada
El Analizador conserva los partidos en `tigres_beisbol_datos_v3`. Cada elemento de `partidos` puede incluir `id`, `rival`, `fecha`, `estado`, `carrerasTigres`, `carrerasRival`, `participantesTigres`, `eventos` y `ajustesDT`. Los eventos se agregan al arreglo `eventos` en el orden de anotación. No se debe leer el localStorage de otra PWA.

Los eventos del anotador incluyen tipos como `single`, `double`, `out`, `run_scored`, `pitcher_change` y `plate_appearance`. El Narrador puede añadir `origen`, `narracionId`, `relatoOriginal`, `tipoBatazo`, `dureza`, `direccion`, `resultadoBatazo` y datos del conteo.

## Límites detectados
El modelo actual no garantiza una marca de tiempo ni el número/mitad de entrada, outs y corredores en base en cada evento. La posición dentro del arreglo es el único orden cronológico fiable observado. Los eventos manuales no siempre contienen relato original ni datos de batazo. Por tanto, v1 reproduce la secuencia y los metadatos realmente disponibles, sin inventar situaciones. Para una reconstrucción completa, una futura versión del emisor debe registrar el estado del juego en cada jugada (entrada, alta/baja, outs, corredores, marcador tras la jugada y hora/orden persistente).

## Paquete remoto v1
```json
{
  "schemaVersion": 1,
  "replayId": "UUID",
  "source": "tigres-analizador",
  "tournamentSlug": "wilmer-chadi-2026-2027",
  "match": {
    "sourceMatchId": "ID estable del partido",
    "date": "AAAA-MM-DD",
    "group": "A",
    "homeTeam": "Tigres de Marianao BC",
    "awayTeam": "Rival",
    "homeScore": 0,
    "awayScore": 0,
    "status": "validated",
    "sourceUpdatedAt": "ISO-8601"
  },
  "players": [{"id":"ID","name":"Nombre"}],
  "events": [
    {
      "sequence": 1,
      "sourceEventId": "ID evento",
      "type": "single",
      "playerId": "ID jugador",
      "pitcherId": null,
      "quantity": 1,
      "originalNarration": "",
      "hitType": "",
      "hardness": "",
      "direction": "",
      "result": ""
    }
  ]
}
```

El arreglo `events` mantiene el orden original. `sequence` es obligatorio en el paquete, aunque el emisor derive inicialmente el valor de la posición del evento. Los campos no disponibles se omiten; no se rellenan con estimaciones.

## Privacidad y límites
No se transmiten `ajustesDT`, tablas de MVP ni estadísticas individuales en este paquete. Los nombres de participantes solo se incluyen para identificar las jugadas. Los partidos de prueba (`esPrueba === true`) no se publican. Solo se admiten partidos validados mediante el flujo administrativo acordado.

## Reproducción en Torneos+
Torneos+ almacena los paquetes recibidos en IndexedDB `torneos-plus-replays-v1`. Así, cada juego descargado queda disponible offline en ese dispositivo. El reproductor permite seleccionar un partido, reproducir/pausar y avanzar/retroceder por eventos. La biblioteca consulta automáticamente el listado público al abrir la sección y al recuperar conexión. Cada paquete recibido se guarda en IndexedDB; si no hay conexión, se muestra lo descargado previamente en ese dispositivo. La reproducción no requiere consultar el servidor una vez guardado el partido. La publicación desde el Analizador requiere sesión administradora y confirmación explícita del DT. La función pública solo lista partidos cuando el torneo está publicado; mientras el torneo permanezca en borrador, la biblioteca pública no mostrará paquetes aunque el receptor esté activo. La validación real en Android (descarga, cierre de la app, modo avión y reproducción) sigue pendiente y no se considera aprobada por una revisión estática.
