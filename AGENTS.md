<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Custom group creation uses the authenticated `create_custom_group` RPC: atomically create a new topic and its group, then insert the creator's like through the existing quota/membership triggers. Do not write memberships from the client. Idempotency requests are private; no creator identity argument is accepted.
- Automatic group formation lives in the database trigger `handle_interest_reaction` on `user_interests` (like joins/creates the group, pass leaves it); the client only upserts reactions, so membership can never drift from interactions.
- The group-size threshold is defined in SQL `public.group_threshold()` and mirrored in `src/lib/groups.ts` `GROUP_THRESHOLD`; change both together.
- Who-liked-what stays private (own-rows RLS); aggregate counts are exposed only via security-definer RPCs (`interest_like_counts`, `group_member_counts`).
- Profiles are readable only by their owner and people sharing a group (`shares_group_with`); interests and groups are an intentional catalog readable by every signed-in user so they can browse and join.
- Signed-in pages live under `src/routes/_authenticated/` (client-only gate, redirects to `/auth`); data is read with the browser client + RLS via query options in `src/lib/queries.ts`.


- Location preferences live in `location_preferences` with owner-only RLS, never on shared profiles. Keep geographic fields NULL for online-only preferences. `location_interest_matches` returns only aggregate interest counts for the caller's saved settings, excludes self, and does not change membership or imply city-exclusive chats.

- Custom group deletion uses `delete_custom_group` with server-checked creator ownership from the private request registry and a matching-name confirmation. Delete the custom interest root atomically so chat, reactions and memberships cascade; keep the request tombstone to block resurrection by delayed creation retries. Do not grant direct catalog DELETE to clients.

- Shared-group notices must only count distinct groups the viewer belongs to, exclude self, and resolve names under existing profile RLS. Keep the `shared-groups` cache invalidated by join/leave/create/delete. Never query someone's unrelated memberships or widen RLS for notices.

- Notifications are database-generated only; authenticated clients can SELECT their own catalog group_created notices and their own current-group private notices and UPDATE only read_at. Do not grant INSERT or event/recipient UPDATE. Membership deletion clears notices; group deletion cascades activities and notices. Message/activity authors are excluded from recipients, and system messages do not emit duplicate alerts. Activity proposals must belong to the authenticated member and have a future starts_at. All notification presentation is in-app; do not add external delivery without authorization.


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
