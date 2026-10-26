# Backend independiente de afín

## Recursos creados

- Proyecto Supabase: `afin`
- Referencia: `ljvikmquxalyinblmehz`
- API: https://ljvikmquxalyinblmehz.supabase.co
- Región: `eu-west-1`
- Coste de creación cotizado por Supabase: 0 USD/mes en la organización Free. Esta cotización no es garantía de capacidad ilimitada.
- El código de la rama usa este proyecto mediante variables públicas. No se almacenan claves privilegiadas en el cliente.
- Las migraciones de `supabase/migrations/` están aplicadas al nuevo proyecto. Las de `drizzle/migrations/` se conservan como historial del sistema anterior: no ejecutarlas de nuevo en el proyecto nuevo.

Hay siete tablas con RLS: profiles, interests, user_interests, groups, group_members, messages y account_subscriptions. El catálogo conserva las 30 aficiones del esquema original y añade los tres temas de simracing, sin borrar registros.

## Acceso

El registro por email está habilitado y requiere confirmación. Se verificó mediante el endpoint de configuración de Auth; no se ha comprobado todavía el envío y recepción de emails reales.

El acceso usa directamente Supabase Auth. Google está deshabilitado en la interfaz mientras el proveedor no esté configurado. No se han trasladado usuarios, contraseñas ni chats del proyecto anterior.

Las cuentas nuevas reciben `free`, incluso si incluyen un plan de pago en los metadatos de registro. La tabla de suscripciones no admite escrituras de usuarios autenticados. Pro y Premium no tienen precios ni pagos activos.

## Validación realizada

`supabase/tests/access_rollback.sql` pasó en la base real: triggers de alta, plan gratuito, aislamiento de perfiles, denegación de cambios de suscripción, formación automática de grupos a partir de tres usuarios, privacidad del chat, rechazo de membresías directas y salida de grupos. La prueba se ejecutó en una transacción revertida; no dejó usuarios ni mensajes de prueba.

Los asesores detectaron avisos de rendimiento de RLS y un search_path mutable; se corrigieron mediante la segunda migración. Las cuatro funciones SECURITY DEFINER de consultas son deliberadas: solo permiten acceso autenticado, entregan agregados o comprueban pertenencia respecto del usuario actual. Los triggers privilegiados no son ejecutables mediante roles de cliente.

## Pendiente para el uso desde la web

1. Elegir y desplegar la URL independiente de la aplicación. El cambio de esta rama aún no está publicado.
2. Configurar Site URL y las rutas de retorno de email/OAuth/recuperación en el panel de Supabase. Sus herramientas conectadas no ofrecen edición de estos ajustes; el panel requiere iniciar sesión.
3. Verificar confirmación de cuenta y recuperación con email real. Si el envío integrado no permite los destinatarios necesarios, configurar un proveedor SMTP propio.
4. Si se desea Google, configurar sus credenciales OAuth en el panel seguro, probarlo y activar `VITE_GOOGLE_AUTH_ENABLED=true`. No compartir secretos en chat ni Git.
5. Revisar móvil y escritorio antes de fusionar/publicar.

El paquete de configuración de compilación aún procede de Lovable, pero editar y probar el repositorio no consume créditos de su editor. El hosting anterior sigue sin modificarse.
