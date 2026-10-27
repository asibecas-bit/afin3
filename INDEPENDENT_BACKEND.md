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

El registro por email está habilitado y requiere confirmación. Se verificó mediante el endpoint de configuración de Auth; se han comprobado el envío por SMTP propio y la recepción real, y el propietario confirmó el acceso y el cambio de contraseña. Las seis plantillas de autenticación están en español.

El acceso usa directamente Supabase Auth. Google está deshabilitado en la interfaz mientras el proveedor no esté configurado. No se han trasladado usuarios, contraseñas ni chats del proyecto anterior.

Las cuentas nuevas reciben `free`, incluso si incluyen un plan de pago en los metadatos de registro. La tabla de suscripciones no admite escrituras de usuarios autenticados. Gratuita permite hasta 3 grupos; Pro hasta 5, por 1 €/mes o 10 €/año; Premium sin límite, por 3 €/mes o 30 €/año. Los pagos no están activos y el cliente no puede asignarse planes de pago.

## Validación realizada

`supabase/tests/access_rollback.sql` pasó en la base real: triggers de alta, plan gratuito, aislamiento de perfiles, denegación de cambios de suscripción, formación automática de grupos a partir de tres usuarios, privacidad del chat, rechazo de membresías directas y salida de grupos. La prueba se ejecutó en una transacción revertida; no dejó usuarios ni mensajes de prueba.

Los asesores detectaron avisos de rendimiento de RLS y un search_path mutable; se corrigieron mediante la segunda migración. Las cuatro funciones SECURITY DEFINER de consultas son deliberadas: solo permiten acceso autenticado, entregan agregados o comprueban pertenencia respecto del usuario actual. Los triggers privilegiados no son ejecutables mediante roles de cliente.

## Pendiente para el uso desde la web

1. La dirección independiente de la aplicación es https://afin-intereses.deeprain14.chatgpt.site. El despliegue se gestiona mediante Sites; comienza con acceso privado del propietario.
2. Site URL y las rutas exactas /auth y /restablecer ya están configuradas y verificadas en el panel de Supabase.
3. SMTP propio está activo mediante la integración con Resend. El dominio de envío está verificado y se comprobó la entrega real de invitación y recuperación.
4. Si se desea Google, configurar sus credenciales OAuth en el panel seguro, probarlo y activar `VITE_GOOGLE_AUTH_ENABLED=true`. No compartir secretos en chat ni Git.
5. Revisar móvil y escritorio antes de fusionar/publicar.

La compilación usa directamente Vite, TanStack Start y Nitro. Se han retirado los paquetes de Lovable, su intermediario de acceso, su almacenamiento de sesión para previews y sus hooks de telemetría. El hosting anterior sigue sin modificarse.

## Límite de grupos

`enforce_group_plan_limit` se ejecuta antes de modificar una reacción y reserva una plaza por cada interés marcado `like`. Incluye grupos activos y en formación; los grupos continúan naciendo automáticamente al coincidir tres personas. El límite es total, no se reinicia mensualmente y no diferencia creador de participante. Pasar un interés o salir libera su plaza. La interfaz explica este comportamiento en Descubrir, Mis grupos y Mi cuenta.

El control es de base de datos y usa un bloqueo transaccional por usuario para serializar reacciones en intereses diferentes. Las claves de una reacción no se pueden mover: evitaría la salida del grupo original. Repetir un like es idempotente. Un plan ausente o de pago inactivo se trata como Gratuita. Al reducir un plan se conservan los grupos existentes; se bloquean nuevas incorporaciones hasta liberar suficientes plazas.

La migración y sus pruebas no activan ninguna suscripción de pago. Las pruebas de cuotas usan identidades de QA y transacciones revertidas.
