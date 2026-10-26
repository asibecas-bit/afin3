# Backend independiente — pendiente de crear el proyecto

El código de acceso usa directamente Supabase Auth para email/contraseña y Google, sin el intermediario de OAuth de Lovable. El cliente guarda la sesión en su almacenamiento normal.

Todavía no se ha creado un proyecto independiente ni sustituido la configuración del backend existente. No publicar esta rama hasta completar la configuración y las pruebas.

## Preparación del proyecto nuevo

1. Crear un proyecto Supabase en la cuenta del propietario.
2. Aplicar, en orden, las migraciones 0000 a 0003 de `drizzle/migrations` en una base de datos vacía. Incluyen perfiles, intereses, grupos, mensajes, políticas de acceso y suscripciones. No contienen usuarios ni conversaciones del sistema anterior.
3. Configurar autenticación por email y la URL de la aplicación. Autorizar sus rutas de retorno `/auth`, `/descubrir`, `/cuenta` y `/restablecer`, incluidas las query strings del retorno OAuth según las reglas del proveedor.
4. Configurar el proveedor Google con credenciales OAuth del propietario, guardadas exclusivamente en el panel seguro de Supabase. No añadir secretos al repositorio.
5. Sustituir las variables del entorno de despliegue por las del proyecto nuevo. Usar `.env.example` como referencia; la configuración antigua del repositorio no apunta al backend nuevo.
6. Crear dos cuentas de prueba y verificar email, confirmación de cuenta, Google, recuperación de contraseña, aislamiento de perfiles, grupos y chat. Comprobar creación gratuita y rechazo de modificaciones del plan.

Las cuentas, contraseñas y mensajes del backend anterior no se copian automáticamente. Las cuentas nuevas comienzan en Gratuita. Pro y Premium siguen sin precios ni pagos activos.

La configuración de compilación aún usa un paquete de Lovable. Esto no requiere utilizar su editor para desarrollar; retirar ese paquete y trasladar hosting son tareas separadas de la creación del backend.
