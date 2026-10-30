# afin3 móvil · Expo Go

Primera versión nativa de afin3 para iPhone y Android. Utiliza el mismo Supabase que https://afin3.com; no crea otra base de datos ni copia usuarios. La web conserva su proyecto y su publicación.

## Probar en el iPhone desde Windows o macOS

1. Instala **Node.js 22 LTS** (22.18 o posterior) en el ordenador.
2. Descarga este repositorio desde GitHub (Code → Download ZIP) y descomprime el archivo, o clónalo con Git.
3. Abre una terminal dentro de la carpeta **mobile** y ejecuta:

```sh
npm ci
npm start
```

4. Instala/abre **Expo Go** en el iPhone. El proyecto usa **Expo SDK 54**, compatible con la versión del App Store según la documentación de compatibilidad de Expo consultada el 30/10/2026. El SDK del proyecto debe coincidir con la versión instalada de Expo Go. No actualices automáticamente a otro SDK.
5. Conecta el iPhone y el ordenador a la misma Wi-Fi. Escanea el QR de la terminal con la cámara del iPhone y abre el enlace en Expo Go. El ordenador debe seguir encendido y el proceso `npm start` abierto.
6. Entra con el correo y contraseña de tu cuenta actual de afin3. La sesión móvil se guarda por separado de la del navegador.

Si la red impide la conexión, prueba `npx expo start --tunnel` y sigue las indicaciones de Expo para instalar el componente de túnel. Si Expo Go exige iniciar sesión, usa la misma cuenta gratuita de Expo en el ordenador (`npx expo login`) y en el teléfono. No se ha creado ni contratado ninguna cuenta de pago.

**El QR se genera en tu ordenador al ejecutar `npm start`; este repositorio no es una aplicación ya instalada ni una publicación en las tiendas.**

## Incluido

- Acceso con correo/contraseña, registro 18+, confirmación de correo con código de ocho cifras y reenvío solo al pulsar el botón.
- Descubrir/buscar temas, apuntarse y retirarse. Grupos formados y en formación, límites de plazas y planes gratuitos de lanzamiento controlados por el servidor.
- Crear grupos online públicos o privados con icono opcional. Peticiones idempotentes para evitar duplicados al reintentar.
- Entrar/salir de los grupos, chat (últimos 100 mensajes, actualización Realtime y consulta cada 15 segundos), miembros y fotos.
- Mantener pulsado un mensaje ajeno para bloquear a su autor o denunciarlo. Los mensajes bloqueados se filtran también en móvil; los retirados muestran el aviso de moderación.
- Crear y compartir invitaciones privadas como administrador del grupo. Aceptarlas desde **Tengo una invitación**, pegando el enlace de afin3. Sigue siendo una invitación de un solo uso y siete días; el servidor aplica todos los permisos.
- Perfil: nombre, foto y presentación con las mismas opciones y límites que la web. Idiomas ES/CA/EN; los nombres escritos por usuarios se conservan.
- Administración: usuarios y totales con activos/en formación; grupos públicos/privados, estados y nombres de los apuntados. El servidor comprueba el rol en cada RPC.

## Funciones que siguen en la web en esta primera versión

Las actividades, encuestas, notificaciones, moderación avanzada, eliminación de grupos/cuenta y creación con zona presencial se abren en afin3.com. La recuperación de contraseña también utiliza la ruta web existente `/recuperar`. Puede ser necesario iniciar sesión otra vez en ese navegador.

No incluye acceso nativo con Google/Apple, notificaciones push ni apertura automática de enlaces web de invitación en Expo Go. Para un enlace privado, usa la pantalla de pegar invitación. No se han cambiado los redirects, las plantillas de correo, los permisos RLS ni los datos existentes de Supabase.

## Configuración

`config.json` contiene exclusivamente la URL y **clave pública de cliente** del proyecto actual. Es información que forma parte del cliente de la web; no contiene `service_role`, contraseñas ni claves de administrador. El acceso se realiza con la sesión del usuario y RLS. Para otro entorno, establece `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env` (ignorado por Git).

Para mantener los contratos puros alineados con la web, desde `mobile`:

```sh
npm run sync-shared
npm run sync-shared -- --check
```

Solo se copian tipos de base de datos, opciones de presentación y catálogo de idiomas a `src/shared`. La app no importa código del navegador ni necesita los `node_modules` de la raíz para ejecutarse. Los textos nuevos del móvil están en `src/lib/translations.json`.

## Verificación y desarrollo

```sh
npm ci
npm run check
npm test
npx expo install --check
npx expo-doctor@latest
npx expo export --platform ios --output-dir dist/ios
npx expo export --platform android --output-dir dist/android
```

`check` ejecuta TypeScript y lint. Los tests comprueban enlaces de invitación y validación de grupos; no simulan un iPhone real. La generación de bundles verifica que Metro y Hermes pueden compilar cada plataforma, pero no sustituye la prueba en Expo Go.

Antes de distribuir una aplicación de producción: probar inicio/cierre de sesión, confirmación por código, reconexión, permisos/fotos en dispositivos reales, roles y privacidad, revisar SDK y requisitos vigentes y configurar una development build. No se ha solicitado firma, cuenta de Apple de pago ni publicación en App Store/Google Play.

Fuentes oficiales consultadas: [compatibilidad de Expo Go](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/), [Expo Router](https://docs.expo.dev/router/installation/), [Supabase Auth en React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native).
