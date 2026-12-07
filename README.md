# Torneos+ By TIGRES

Aplicación PWA independiente para consultar información oficial de torneos de béisbol.

## Secciones
- Tabla de posiciones
- Calendario
- Equipos
- Reglamentos
- Galería y enlaces
- Historia, récords y otros

## Arquitectura prevista
El Analizador Tigres será el origen de los resultados y estadísticas oficiales. Torneos+ será una aplicación de consulta: no modificará ni eliminará los registros originales. La sincronización se realizará mediante un servicio central seguro, con autenticación, control de duplicados y registro de publicaciones.

El registro de usuarios permitirá acceso identificado y futuras funciones de colaboración y moderación. La conexión al servidor y la sincronización se implementarán después de definir y probar la API.

## Diseño de conexión segura
El contrato inicial de comunicación está documentado en [`docs/api-segura.md`](docs/api-segura.md). Define el flujo de publicación, permisos, rutas propuestas, control de duplicados y reintentos sin conexión. Es un diseño, no una API desplegada.

La revisión del formato de datos observado en el Analizador está en [`docs/formato-analizador.md`](docs/formato-analizador.md). Se documentó la diferencia entre partidos anotados y encuentros del calendario, y la necesidad de un paso explícito de validación y publicación.

## Galería y reproducción multimedia
La galería ya cuenta con una interfaz de reproductor integrado para videos y publicaciones compatibles. Su diseño y limitaciones están documentados en [`docs/galeria-multimedia.md`](docs/galeria-multimedia.md).

## Backend y seguridad
La plataforma seleccionada es Supabase. La arquitectura, roles y medidas de seguridad están descritos en [`docs/backend-supabase.md`](docs/backend-supabase.md). El proyecto de nube y la API aún no están desplegados.

## Base de datos Supabase
La migración inicial y las instrucciones para crear el proyecto, ejecutar el esquema y asignar el primer administrador están en [`docs/instalacion-supabase.md`](docs/instalacion-supabase.md). El SQL se encuentra en [`supabase/migrations/202612060001_initial_schema.sql`](supabase/migrations/202612060001_initial_schema.sql). El esquema está preparado en el repositorio, pero debe ejecutarse en un proyecto Supabase del propietario antes de que exista una base de datos activa.

## Estado
Estructura inicial en desarrollo. La conexión real requiere configurar el servidor y confirmar el formato exacto de publicación del Analizador.