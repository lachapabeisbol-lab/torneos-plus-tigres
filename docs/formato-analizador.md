# Revisión del formato actual del Analizador

**Fuente revisada:** rama principal del repositorio `lachapabeisbol-lab/tigres-beisbol-analizador`.
**Estado:** observaciones del código actual; no se modificó el Analizador.

## 1. Almacenamiento local observado

El archivo `app.js` declara la clave de almacenamiento:

```text
tigres_beisbol_datos_v3
```

La estructura base contiene estas colecciones:

- `equipos`
- `jugadores`
- `partidos`
- `anotaciones`
- `lanzadores`
- `reglamentos`
- `calendarioTorneo`

La base también incluye un campo de versión.

**Importante:** Torneos+ no debe leer directamente el almacenamiento local del Analizador. La comunicación se hará mediante publicaciones explícitas a través del servidor.

## 2. Datos del calendario del torneo

En `calendario-torneo.js`, los encuentros del calendario utilizan, entre otros, estos campos:

- `id`: identificador del encuentro construido a partir de la fecha y el número de juego.
- `fecha`, `grupo` y `hora`.
- `local` y `visitante`.
- `estado`: inicialmente `pendiente`; al guardar el marcador pasa a `finalizado`.
- `carrerasLocal` y `carrerasVisitante`.
- `actualizadoEn`: fecha y hora de la última actualización del resultado.

El calendario calcula las posiciones a partir de los partidos finalizados, excluyendo eventos especiales y encuentros entre grupos distintos.

## 3. Diferencia entre partido del Analizador y encuentro del calendario

El código revisado mantiene también una colección `partidos` para los partidos anotados por el equipo. En ella aparecen campos como:

- `id`, `rival`, `fecha`, `estado`.
- `carrerasTigres` y `carrerasRival`.
- `eventos`, `ajustesDT` y `participantesTigres`.
- `esPrueba`, para distinguir partidos de prueba.

No se deben tratar automáticamente ambos tipos de registro como si fueran el mismo objeto. Antes de publicar estadísticas individuales, habrá que definir cómo se relacionan un partido anotado y un encuentro del calendario del torneo.

## 4. Control de publicación que falta confirmar

En el flujo de calendario revisado, guardar un marcador cambia el estado a `finalizado` y guarda `actualizadoEn`. No se observó en ese flujo un estado independiente de publicación remota, un identificador de publicación ni una autorización explícita de envío.

Por tanto, la futura integración debe incorporar un paso separado de **Validar y publicar**. Solo ese paso podrá crear una publicación para el servidor. Un partido finalizado localmente no se enviará por sí solo.

## 5. Reglas para el adaptador futuro

1. No acceder al almacenamiento local de otra aplicación.
2. No enviar toda la base de datos ni datos de prueba.
3. Seleccionar solo el encuentro y los datos que el responsable autorice publicar.
4. Generar un identificador de publicación estable para evitar duplicados.
5. Mantener una cola local de publicaciones pendientes si no hay Internet.
6. No alterar ni borrar los datos originales al enviar o reintentar.
7. Conservar el formato y los identificadores originales cuando sea posible.
8. No publicar estadísticas individuales hasta confirmar su relación con el encuentro oficial.

## 6. Próxima tarea técnica

Revisar el flujo de respaldo/exportación y la validación actual del Analizador para definir el formato exacto del paquete publicado. Después se podrá implementar el adaptador en el Analizador, pero únicamente cuando el servidor seguro esté creado y probado.

**Límite de esta etapa:** este documento no activa sincronización, no envía datos y no modifica el repositorio del Analizador.
