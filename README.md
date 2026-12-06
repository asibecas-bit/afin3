# afín — Kindred Interest Circles

Este repositorio contiene la aplicación web de afin3 y sus migraciones y funciones de Supabase. En la web puedes descubrir aficiones, formar grupos automáticamente cuando coinciden tres personas y conversar en sus chats.

## Desarrollo desde el repositorio

No es necesario usar el editor ni créditos de Lovable para modificar y probar este código.

```sh
npm ci
npm run dev -- --host 127.0.0.1
npm test
npx tsc --noEmit
npm run build
```

La rama utiliza el proyecto Supabase independiente `afin` para datos y autenticación. La compilación usa Vite, TanStack Start y Nitro directamente, sin paquetes de Lovable. El hosting publicado anterior sigue sin cambios. Consulta `INDEPENDENT_BACKEND.md` para ver recursos creados, validación y configuración pendiente.

Variables públicas del cliente: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Las claves privilegiadas nunca deben exponerse en variables `VITE_*`. Para independizar la infraestructura, será necesario disponer de un proyecto Supabase propio, migrar los datos y configurar sus proveedores de autenticación y URLs de retorno.

## Cuentas y planes

- `/planes`: comparación pública. Gratuita incluye hasta 3 grupos; Pro hasta 5 (1 €/mes o 10 €/año); Premium sin límite (3 €/mes o 30 €/año). Hay selector mensual/anual. Pro y Premium siguen sin checkout ni cobros. Los intereses en formación reservan plaza.
- `/cuenta`: perfil editable y consulta de la suscripción propia. La página muestra un error si no puede consultar el plan.
- `/recuperar` y `/restablecer`: solicitud de enlace y actualización de contraseña.

Las cuentas nuevas reciben el plan `free` de forma predeterminada. El esquema activo de suscripciones se define en `supabase/migrations/20261026184410_independent_afin_backend.sql`. La suscripción está separada del perfil y los usuarios autenticados la consultan sin escribir directamente en la tabla. Cambiar a un plan gratuito de lanzamiento requiere la RPC `choose_free_launch_plan`.

## Antes de activar estos cambios en producción

1. Las migraciones de `supabase/migrations/` ya están aplicadas en el nuevo proyecto. No volver a ejecutar las migraciones históricas de `drizzle/migrations/` allí.
2. Autorizar la URL completa `https://<dominio>/restablecer` en la lista de redirecciones de Supabase Auth, también para el entorno de prueba que se use.
3. Comprobar con una cuenta de prueba el envío real de email, el enlace de recuperación y el acceso con Google en móvil. Las pruebas locales no validan el envío de correos ni la configuración del proveedor.
4. Revisar visualmente escritorio y móvil antes de publicar.

Las pruebas de permisos ejecutan la migración de suscripciones en PostgreSQL embebido (PGlite) con usuarios y roles simulados. Verifican el backfill, que los metadatos de registro no asignan planes de pago, el aislamiento de lecturas y el rechazo de escrituras y accesos anónimos.

Los cambios se preparan en una rama para revisión. Se conserva el historial del proyecto; consulta `AGENTS.md` antes de contribuir.

Los miembros pueden invitar desde el botón «Invitar» de cada grupo: copia un enlace directo y permite compartirlo con el menú del dispositivo cuando está disponible. El visitante debe autenticarse y confirmar «Unirme»; se mantienen RLS y los límites de su plan. El acceso del sitio debe permitir a ese visitante entrar: la publicación actual sigue privada.

Location preferences are optional under Mi cuenta. Users choose local, online or both; local matching compares normalized municipality, region and country (no GPS or distance radius). Preferences have owner-only RLS, independent of shared-group profile visibility, and can be deleted. Online-only saves no geographic fields. The location RPC returns only interest-level counts of other opted-in people; likes and group formation/quotas remain unchanged. Existing chats are shared across locations, which the UI explicitly states.

Anyone signed in can create a custom group from Mis grupos or Descubrir. The form accepts a free name, description, category and online/local/both mode (with public group-level city/region/country for local modes). The authenticated RPC creates a unique new topic, immediately opens its group and adds the creator through the normal like trigger. Creating and joining share the existing Free 3 / Pro 5 / Premium unlimited active-slot quota. Failed creation is atomic; same-request retries are deduplicated. Existing catalog interests still form automatic groups at 3 likes. Group location describes its intended activity area and does not restrict who may join.

Custom group creators can permanently delete their groups from the group header, including after leaving. The UI requires entering the group name and explains the loss of all messages. Ownership and name confirmation are checked again by the authenticated deletion RPC. Deleting the custom topic cascades to the group, chat, reactions and memberships, freeing slots for all members; request-ID tombstones prevent delayed creation retries from recreating deleted groups. Automatic catalog groups have no creator deletion action. Other active group names now link to their detail pages so former members can inspect them and creators can manage them.

Shared-group notices appear in Mis grupos and inside a group when another person shares at least two distinct groups with the viewer. The client reads only the viewer's group memberships and their co-members under the existing RLS, then shows profile names and links to mutual groups; no memberships in unrelated groups are fetched. Membership pages and profile batches avoid default API row truncation. Notices refresh after local membership changes and every 30 seconds while mounted, and show an explicit retry state on query failures. Group-detail notices include only people in that group and link to the other shared groups.

Notifications are persisted in an owner-only inbox behind the header bell. Database triggers create a group-ready notice when membership becomes available (including initial group formation), and notify other current members about messages and activity proposals; authors are not notified of their own messages/proposals. Users may update only their own read_at column. Catalog group_created notices are visible to their recipient before joining; private message/activity/group_ready notices still require current membership. Leaving a group removes its notices; group deletion cascades notices and activities. Notifications are generated from deployment onward, with no historical backfill, email or browser push. Realtime notifications are backed by 15-second refreshes while the app is open; persisted notices remain available on return. Activity proposals are member-only, include a future local date/time stored as timestamptz, a meeting place/link, and optional description. Inbox and activity lists support pagination. Chat queries now fetch the latest 500 messages, displayed chronologically, and chat scrolling stays inside its container so activity links can scroll to their target.

Newly inserted groups also generate a catalog discovery notice for other registered profiles. Initial members receive only a group-ready notice: joining replaces the catalog notice to avoid duplicates. This applies to new creations from this migration onward; it does not backfill historical groups or grant group membership/chat access.


Blocking and reporting: the member/message menu supports personal blocking and private reports. Blocks hide the actor’s messages, activities and related notices, without removing either member from shared groups. Seguridad y convivencia manages the caller’s own blocks and report statuses. Report evidence is captured canonically on the server and may be retained after group deletion; reporter identity is not returned to moderation clients. Group creators review reports within their scope; reports against a creator require a platform moderator. Moderation can redact a message, restrict group access, or lift that restriction without automatically rejoining. Every decision is audited privately. Platform moderators are assigned only through an explicitly authorized administrative operation; no owner role is bootstrapped by this migration. Private moderation tables intentionally have RLS without client policies or table grants; guarded RPCs enforce permissions.


Brief introductions are optional structured profile arrays (looking_for, interest_tags, availability). Only predefined values are accepted by database CHECK constraints; there are no free text/contact fields in introductions. Existing owner-write and owner/co-member read RLS is preserved. Interests are explicitly chosen presentation tags, never a disclosure of private likes. Availability is broad time windows, not a calendar. Mi cuenta supports preview, save and clearing; group members open the presentation from the member list. Never widen profile visibility for discovery.


Descubrir includes an accent-insensitive search over topic name/description/category and combined category, active/forming group, and own reaction filters. Results include previously viewed topics and link to the existing topic detail/join flow; filtering never writes reactions. Lists render 24 results with Show more. Switching back to cards clears filters. Catalog topic/group reads page through the API row cap with deterministic ordering; existing authentication, RLS and plan limits remain unchanged.


Group polls: current members can propose a question with 2–6 distinct options and vote for exactly one option, change or withdraw while open. Creation is idempotent by request UUID; options are immutable. Author or a current member with group moderation permission can permanently close a poll. Database row locks serialize close/vote; private tables have default-deny RLS and no client table grants. Guarded RPCs return aggregate counts plus the caller’s own selection, never voter identities. Votes reference current membership and cascade on leaving/expulsion; closed totals can therefore change when members leave. Group deletion cascades polls/votes. Blocked authors are hidden and creation notifications respect blocks. New-poll notices are in-app only; results poll every 15 seconds while mounted. Closing a poll does not create an activity or announce an automatic winner. Private-table no-policy advisor INFO is intentional.


Group detail shows creator display-name attribution through the authenticated group_creator RPC. It returns only kind/name/is_self, never registry rows, user IDs or contacts. Current members can see the creator name even after the creator leaves; creators can see their own attribution. Creator display names are now also visible to signed-in catalog visitors before joining; full profiles remain restricted. Automatic catalog groups are labelled as automatic; deleted creator accounts are unavailable. Profile table RLS remains unchanged.


Deletion authorization: the existing can_delete_custom_group/delete_custom_group RPCs now also allow explicitly appointed global administrators (private.app_moderators) to remove any group, including automatic catalog groups. Creators can still remove only their own custom groups, including after leaving. Exact-name confirmation is checked server-side. Root topic deletion prevents recreation and cascades group content, releasing quotas. Private audit records retain deleted group ID/name and actor authority; report evidence/request tombstones remain. No administrator account is automatically appointed by this migration.


Creator attribution appears immediately below group titles in search results, own/other group cards, discovery cards and active group sidebar, group detail, invitation pages, mutual group links, notifications and moderation lists. Pending interests without a formed group have no creator to attribute. Only creator display-name attribution is readable before joining; profile RLS and private ownership records remain restricted.


Privacy/rules/account deletion: /privacidad is explicitly a draft, with controller identity/address/privacy contact, retention, processor/transfer details and age policy still pending owner input before public launch. /normas describes the existing moderation and community conduct. Legal links appear in the global footer, signup notice and Mi cuenta. Do not invent a controller identity or publish the administrator email as a privacy contact without authorization.

Self-service account deletion uses the delete-account Supabase Edge Function (verify_jwt=true) and server-only service-role environment, never a client secret or client-supplied target ID. It verifies the bearer through Auth getUser, requires an authentication-method timestamp within 10 minutes plus exact phrase/acknowledgement, revokes global refresh sessions and calls Auth admin.deleteUser for that verified caller only. Old sessions may still contain JWTs until their expiry; private group membership and owned data are removed, and Auth getUser rejects the deleted account. Do not describe this as cryptographic invalidation of every issued JWT. The app clears its cache, realtime channels and local session after confirmed deletion. Reauthentication returns to Mi cuenta via the signin mode.

The private cleanup_deleted_account trigger runs atomically with Auth user deletion: removes owned custom group/topic roots (including everyone’s content there), the user’s remaining messages, activities, polls and actor notifications; Auth foreign keys cascade profile/preferences/reactions/memberships/votes/blocks/administrator role. Reports and moderation audit evidence can remain restricted for necessary review; target display names are replaced and account FKs set null. Retention criteria are flagged as incomplete in the privacy draft. A private default-deny retired_group_requests table retains only request UUIDs after account deletion so old group creation requests cannot resurrect removed groups. No client can invoke a deletion RPC against another user.

Checks: handler tests cover caller-derived identity, rejecting target IDs, confirmation, recent authentication and revoke/delete failures. PostgreSQL tests cover cleanup, unaffected other groups, private evidence and retired IDs. A disposable Auth account was signed in through the real password endpoint, created a group and deleted itself through the deployed function (HTTP 200); Auth user lookup with the old token returned 403, and account/profile/session/group row counts were zero. No real user account was deleted.


## Idiomas

La interfaz está disponible en castellano, catalán e inglés desde el selector global. Se utiliza el idioma compatible del navegador en la primera visita (castellano como alternativa) y la selección se conserva en `afin-language` del almacenamiento local. No cambia datos de perfil ni envía texto a servicios externos de traducción.

`src/i18n/catalog.json` contiene el catálogo; `src/i18n/index.ts` gestiona suscripciones de React, interpolación, fechas, precios y nombres de países. Las constantes de presentación usan getters para actualizarse al cambiar de idioma. Los componentes se suscriben con `useLanguage()`. El servidor mantiene castellano; las páginas dentro de Outlet se montan con ClientOnly después de restaurar la preferencia para evitar desajustes con la hidratación diferida. La cabecera, selector y pie pertenecen al shell.

Los nombres y contenidos escritos por personas, mensajes, actividades y encuestas se conservan. Solo los temas del catálogo inicial se traducen; los temas `grupo-*` conservan el contenido original. Los identificadores, valores de perfil y la confirmación `ELIMINAR MI CUENTA` siguen siendo canónicos. Los textos legales están traducidos pero privacidad sigue siendo un borrador pendiente de completar. Las plantillas de correo y pantallas de proveedores externos no forman parte de esta traducción.

Ejecutar `npm run check:i18n` para comprobar que toda llamada estática a `t()` tiene traducciones y `npm test` para verificar interpolaciones, persistencia, borradores y valores enviados al guardar perfiles.


Notification inbox deletion: every read/unread notice has a localized Borrar button. The client deletes exactly the selected ID with a recipient filter; DELETE is granted only to authenticated users with an own-recipient RLS policy. Existing SELECT visibility still applies. No group/event or other recipient row is removed. Success removes the cached row, refetches paginated results and invalidates the unread count; failures retain the notice and allow retry.


Launch plans: Pro (5 groups) and Premium (unlimited) can be selected free of charge during the launch offer, alongside Free (3). No checkout, card, payment provider, renewal or automated future billing is activated. Planned prices remain reference information only. `private.launch_plan_settings` controls availability server-side; `launch_plans_available` exposes only a boolean, and authenticated `choose_free_launch_plan` derives the caller from auth.uid with no target ID or status input. It locks the same user advisory namespace as group quota checks, rejects a downgrade below occupied slots, and marks `access_source=launch`. Direct subscription writes remain prohibited. Disabling the offer prevents further selections; it does not itself charge, downgrade or delete any groups. A future paid rollout requires a separate explicit design and user opt-in.
