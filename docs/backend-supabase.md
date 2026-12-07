# Backend recomendado: Supabase

## Decisión de arquitectura

Se recomienda Supabase para Torneos+ porque reúne PostgreSQL, autenticación, almacenamiento de archivos y funciones de servidor. Permite comenzar con un backend administrado y ampliar la plataforma sin construir desde cero todos esos servicios.

## Componentes previstos

- **PostgreSQL:** torneos, encuentros publicados, galerías, enlaces, reglamentos, historia, perfiles y auditoría.
- **Supabase Auth:** registro e inicio de sesión de Torneos+, con cuentas separadas de Tigres Beisbol Manager.
- **Row Level Security (RLS):** permisos por tabla y operación. Los datos deportivos oficiales serán de solo lectura para Torneos+.
- **Edge Functions:** recibir publicaciones autenticadas del Analizador, validar el formato, comprobar duplicados y registrar auditoría.
- **Storage:** imágenes, portadas y documentos propios. Los videos grandes se enlazarán desde proveedores especializados salvo que exista una razón para alojarlos.
- **Realtime (opcional):** avisar a Torneos+ cuando se publique contenido nuevo.

## Roles previstos

- Visitante: consulta el contenido público.
- Usuario registrado: cuenta y funciones de colaboración que se habiliten.
- Moderador: revisa reportes y actividad según autorización.
- Administrador: publica y administra contenido editorial y cuentas.
- Analizador emisor: identidad técnica separada, autorizada únicamente para enviar publicaciones oficiales.

## Separación de datos deportivos

El Analizador conserva sus datos originales. El servidor recibe copias de publicaciones validadas y autorizadas. Torneos+ solo consulta dichas publicaciones. Ningún usuario de Torneos+ tendrá permiso para modificar o borrar los registros originales del Analizador.

El servidor no aceptará como publicación oficial un partido solamente por tener estado local de finalizado. Se exigirá una acción explícita de validar y publicar desde el Analizador.

## Seguridad obligatoria

- No colocar claves secretas ni claves de servicio en el código de la PWA o APK.
- Usar claves publicables solo con RLS correctamente configurado.
- Aplicar RLS y permisos mínimos a todas las tablas expuestas.
- Las funciones de recepción entre aplicaciones usarán autenticación de servicio separada y validación de esquema.
- Probar permisos de lectura, inserción, actualización y borrado antes de publicar.
- Registrar publicaciones, reintentos, errores y duplicados.

## Estado

El proyecto Supabase ya está creado y activo. Se preparó como borrador el torneo «11.º Torneo Wilmer Chadi» (temporada 2026-2027) y su catálogo de 19 equipos: 10 del Grupo A y 9 del Grupo B. El torneo permanece en estado `draft`; no está publicado. La Edge Function receptora, la autenticación técnica del Analizador y la lectura desde Torneos+ todavía no están desplegadas. No se ha activado ninguna sincronización ni se han enviado resultados reales.
