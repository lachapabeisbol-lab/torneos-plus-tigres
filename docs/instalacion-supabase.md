# Preparar la base de datos de Supabase

## Qué contiene la migración inicial

Archivo: `supabase/migrations/202612060001_initial_schema.sql`

Crea:

- Perfiles independientes de Torneos+, con estado inicial pendiente de revisión.
- Roles de miembro, moderador y administrador.
- Torneos y equipos.
- Resultados oficiales publicados por el Analizador.
- Copias de clasificación (posiciones) publicadas.
- Galerías, videos/enlaces y publicaciones de redes.
- Reglamentos e historia/récords.
- Registro de auditoría de publicaciones.
- Bucket público `torneos-public` para imágenes, portadas y documentos.
- Políticas RLS para que visitantes lean solo contenido publicado y solo administradores gestionen contenido editorial.

Los resultados oficiales y el registro de auditoría no tienen permisos de escritura para los clientes. Su recepción se hará mediante una función backend autenticada, una vez implementada.

## Crear el proyecto

1. Entrar en https://supabase.com/dashboard
2. Iniciar sesión o crear una cuenta de Supabase.
3. Crear un proyecto nuevo llamado `torneos-plus-tigres`.
4. Elegir una región cercana a la mayoría de los usuarios y guardar la contraseña de base de datos en un lugar seguro.
5. Esperar a que el proyecto termine de inicializarse.

El proyecto debe pertenecer al propietario. No compartir la contraseña de base de datos ni claves secretas por el chat o en GitHub.

## Ejecutar la migración

1. Abrir el proyecto recién creado.
2. Entrar en **SQL Editor**.
3. Abrir **New query**.
4. Copiar el contenido completo de `supabase/migrations/202612060001_initial_schema.sql` desde este repositorio.
5. Pegar el SQL en el editor y ejecutar.
6. Revisar que no aparezcan errores y que las tablas se creen correctamente.

La migración se puede ejecutar de nuevo para actualizar políticas y definiciones compatibles, pero no se debe borrar el proyecto ni sus datos para repetirla.

## Crear el primer administrador

Después de registrar la cuenta del propietario desde Supabase Auth o desde la app cuando esté conectada:

1. En Supabase, abrir **Authentication → Users** y copiar el UUID de esa cuenta.
2. En **SQL Editor**, ejecutar el siguiente comando sustituyendo el texto de ejemplo por el UUID real:

```sql
update public.profiles
set role = 'admin',
    account_status = 'active',
    updated_at = now()
where user_id = 'PEGAR-AQUI-EL-UUID-REAL';
```

No colocar el UUID ni credenciales privadas en el repositorio. El rol de administrador nunca se asigna desde el formulario público de registro.

## Seguridad y estado

- El acceso público puede consultar torneos y contenido editorial publicado.
- Una cuenta recién registrada queda con estado `pending`; el administrador podrá revisarla.
- Las claves secretas y la clave `service_role` nunca se colocan en la PWA, APK ni repositorio.
- El Analizador y Torneos+ siguen siendo aplicaciones y almacenes independientes.
- La tabla de resultados solo recibirá datos cuando exista una Edge Function que autentique la identidad emisora, valide la publicación y evite duplicados.
- Esta migración prepara el esquema; no crea por sí sola el proyecto Supabase, no activa la API y no sincroniza datos.

## Verificación posterior

Antes de conectar la app, probar:
- Lectura anónima de torneos publicados.
- Imposibilidad de leer contenido en borrador como visitante.
- Imposibilidad de que un usuario común cambie su rol o publique contenido.
- Imposibilidad de insertar, modificar o borrar resultados oficiales desde el cliente.
- Subida de imágenes solo por administradores.
- Registro de nuevos usuarios con perfil `pending`.
