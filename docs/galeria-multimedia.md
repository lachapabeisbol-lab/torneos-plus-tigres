# Galería y reproductor multimedia

## Objetivo

Permitir que las personas consulten videos, fotografías, publicaciones y páginas relacionadas con Tigres y los torneos sin abandonar la interfaz de Torneos+.

## Reproductor integrado preparado

La interfaz de Galería y enlaces incluye:

- Filtros para todo, videos, redes sociales y páginas/enlaces.
- Reproductor HTML5 para archivos de video HTTPS compatibles (MP4, WebM y Ogg).
- Reproductor incrustado de YouTube y Vimeo.
- Vistas incrustadas de publicaciones compatibles de Instagram y Facebook.
- Panel dentro de la aplicación para abrir el contenido y volver a la galería.
- Validación de enlaces HTTPS antes de mostrarlos.

## Límites de las plataformas externas

La reproducción integrada depende de que el proveedor permita incrustar el contenido, que el contenido sea público y que no exija una sesión que el navegador integrado no pueda utilizar. Instagram, Facebook, YouTube y otros proveedores pueden cambiar sus reglas, limitar regiones o bloquear iframes. No se puede prometer que cualquier perfil o publicación se reproduzca dentro de la app.

Para una página que bloquee la incrustación, Torneos+ mostrará una alternativa de enlace. La prioridad será mantener la experiencia dentro de la app cuando el proveedor lo permita.

## Publicación y administración del contenido

La lista de medios se encuentra vacía hasta que el administrador publique contenido. No se han inventado videos ni enlaces.

Cada elemento que se publique deberá incluir:

- Identificador único.
- Título.
- Tipo: `video`, `social`, `page` o `photo`.
- URL HTTPS validada.
- Torneo o galería a la que pertenece.
- Descripción opcional, fecha y estado de publicación.
- Imagen de portada opcional.

El futuro panel administrativo permitirá agregar, editar, ordenar y retirar publicaciones. Los visitantes solo podrán consultar contenido publicado.

## Almacenamiento

Los videos grandes pueden permanecer en una plataforma de video externa y Torneos+ guardará sus enlaces y metadatos. Para fotos y archivos propios se podrá utilizar Supabase Storage con políticas de acceso. No se deben almacenar videos pesados en la base de datos Postgres.

La galería y el contenido multimedia son independientes de los resultados oficiales del Analizador.
