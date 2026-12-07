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

## Estado
Estructura inicial en desarrollo. Las secciones mostrarán contenido pendiente hasta conectar las fuentes oficiales.