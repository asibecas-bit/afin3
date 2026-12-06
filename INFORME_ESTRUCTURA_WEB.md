# Estructura de la web de afin3

Revisión de la copia local del repositorio a 6 de diciembre de 2026.

La web usa React y TanStack Start sobre Vite, con Supabase para autenticación, datos y permisos. La limpieza retiró **48 archivos** y **36 declaraciones directas de dependencias** del proyecto web.

## Mapa del proyecto

| Ubicación                                                                                                           | Función                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [package.json](package.json), [vite.config.ts](vite.config.ts) y [tsconfig.json](tsconfig.json)                     | Comandos, dependencias, alias `@/`, TypeScript y compilación. Vite inicia el servidor local y Nitro genera la salida para Cloudflare en `dist/`.                                                                                |
| [src/router.tsx](src/router.tsx), [src/start.ts](src/start.ts) y [src/server.ts](src/server.ts)                     | Inicialización del router y de React Query, middleware y entrada del servidor. El árbol de rutas se genera en [src/routeTree.gen.ts](src/routeTree.gen.ts).                                                                     |
| [src/routes/](src/routes/)                                                                                          | Nueve páginas públicas y diez páginas con sesión, además de los dos layouts. El layout raíz restaura el idioma y el layout autenticado deriva a `/auth` cuando falta la sesión.                                                 |
| [src/components/](src/components/), [src/lib/](src/lib/) y [src/integrations/supabase/](src/integrations/supabase/) | Interfaz, reglas de presentación y opciones de consulta. El cliente Supabase del navegador usa la sesión para consultar datos bajo las políticas de la base.                                                                    |
| [src/i18n/](src/i18n/), [src/styles.css](src/styles.css), [src/assets/](src/assets/) y [public/](public/)           | Traducciones ES, CA y EN, estilos de Tailwind, imágenes importadas y recursos públicos. `public/` aporta el favicon y `robots.txt` a la compilación.                                                                            |
| [supabase/](supabase/) y [drizzle/migrations/](drizzle/migrations/)                                                 | Supabase contiene las migraciones activas, la plantilla de confirmación, las pruebas SQL y la función de eliminación de cuenta. Las migraciones anteriores se conservan como historial y una sirve de fixture para las pruebas. |
| [src/test/](src/test/), [vitest.config.ts](vitest.config.ts) y [scripts/](scripts/)                                 | Pruebas de rutas, componentes y permisos, verificación del catálogo de traducciones y preparación de la salida para Sites.                                                                                                      |

Las rutas públicas son `/`, `/auth`, `/confirmar`, `/recuperar`, `/restablecer`, `/cuenta-eliminada`, `/planes`, `/privacidad` y `/normas`. Las protegidas cubren `/descubrir`, `/intereses/$interestId`, `/grupos`, `/grupos/$groupId`, `/invitacion`, `/cuenta`, `/notificaciones`, `/seguridad`, `/moderacion` y `/administracion`. La formación de grupos y los permisos viven en Supabase.

## Limpieza aplicada

- Se retiraron 39 componentes genéricos sin uso y el detector de ancho de pantalla que solo utilizaba la barra lateral descartada. Los siete componentes genéricos en uso son `button`, `dialog`, `dropdown-menu`, `input`, `label`, `sonner` y `textarea`.
- Se retiraron la ilustración anterior de portada, el logotipo anterior y su ficha de diseño. La [portada](src/routes/index.tsx) y [Logo](src/components/Logo.tsx) importan las imágenes vigentes, y el layout raíz carga el favicon.
- Se retiraron los módulos generados de autenticación de servidor, cliente administrativo y autenticación de cron que quedaban fuera de las rutas, las pruebas y la configuración local. El middleware de [src/start.ts](src/start.ts) y el cliente de navegador siguen activos.
- Se retiraron el ejecutor de Drizzle, su configuración anterior y su esquema vacío. La [prueba de suscripciones](src/test/subscriptions.test.ts) sigue cargando una migración del historial de Drizzle. [Supabase](supabase/) conserva las migraciones operativas y la [función de eliminación de cuenta](supabase/functions/delete-account/index.ts).
- Se sincronizó [package-lock.json](package-lock.json) con [package.json](package.json). Se eliminaron del lockfile las integraciones antiguas de Lovable, la herramienta de Drizzle y su referencia opcional a Expo. TanStack Start conserva el plugin de rutas como dependencia interna. Las versiones de los paquetes conservados permanecen fijadas.

## Arranque y verificación

Desde la raíz, en PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

La dirección local habitual es [http://127.0.0.1:5173](http://127.0.0.1:5173). Para generar la salida de producción, ejecuta `npm.cmd run build`. [El README](README.md) documenta las variables públicas de Supabase que necesita el proyecto.

Pasaron la compilación, TypeScript, la comprobación de traducciones y las 180 pruebas. Con Node 26, Vitest se ejecutó con `NODE_OPTIONS=--no-experimental-webstorage` para usar el almacenamiento de jsdom. El lint global sigue señalando problemas previos de formato y reglas de código en archivos conservados.

La comprobación de consumidores se limitó al árbol de rutas, las importaciones, la configuración y las pruebas del repositorio.
