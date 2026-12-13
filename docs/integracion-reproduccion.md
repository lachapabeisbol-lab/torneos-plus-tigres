# Integración de reproducción Analizador → Torneos+

## Estado de implementación
- Tabla independiente `public.game_replays` creada con RLS habilitado.
- Receptor administrativo `receive-analizador-replay` activo; requiere JWT, cuenta administradora verificada y paquete validado.
- Consulta pública `list-published-game-replays` activa; devuelve únicamente reproducciones publicadas de un torneo publicado.
- Torneos+ consulta automáticamente la lista al abrir Reproducir juegos y al recuperar conexión.
- Cada paquete recibido se conserva en IndexedDB `torneos-plus-replays-v1`; el dispositivo puede reproducirlo después sin conexión.
- La sincronización desde el Analizador está en una rama de prueba separada y aún no se ha probado con un partido real.

## Flujo previsto
1. El anotador guarda el partido en el Analizador.
2. El responsable revisa y valida el resultado.
3. El Analizador crea un paquete de reproducción sin exportar/importar archivos y lo deja en una cola local.
4. Si hay Internet, la cola se envía al receptor autenticado; si no, espera y reintenta al recuperar conexión.
5. Torneos+ consulta los paquetes publicados y guarda una copia local para reproducción offline.

## Seguridad
- Los partidos marcados como prueba se rechazan.
- Se valida el torneo, la fecha, el grupo y la coincidencia exacta de los equipos.
- El emisor debe tener sesión Supabase válida y perfil administrador activo.
- La tabla no admite escrituras directas desde clientes; solo el servidor inserta o actualiza.
- La lectura pública devuelve solo partidas con estado publicado y torneo publicado.
- No se transmiten estadísticas individuales, MVP ni ajustes del director técnico.
- La lista pública se sirve desde una Edge Function de solo lectura; no se expone una clave secreta al navegador.

## Paquete de reproducción
El paquete v1 incluye identificador idempotente, partido oficial, participantes necesarios para identificar las jugadas y eventos secuenciados. Los eventos se conservan en el orden de la colección original del Analizador. Se omiten campos no disponibles; no se inventan entrada, mitad de entrada, outs ni corredores.

## Offline
Una copia solo está disponible offline en el dispositivo donde ya se descargó y guardó. Otro dispositivo sin Internet no puede recibir una reproducción remota por sí solo. Al recuperar conexión, Torneos+ consulta automáticamente las publicaciones nuevas y guarda las copias.

## Pendientes de validación real
- Probar el inicio de sesión administrativo desde la APK/PWA del Analizador.
- Publicar un partido ficticio que coincida con el calendario y comprobar aceptación, duplicado y rechazo de partido de prueba.
- Comprobar descarga, selección y reproducción offline en Android.
- Completar en una futura fase los datos de situación por jugada (entrada, mitad, outs, corredores y marcador parcial) para una reconstrucción visual exacta.
- Las estadísticas de jugadores siguen desactivadas y fuera del paquete.
