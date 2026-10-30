This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## afin3-specific architecture

This is a first native client, not a WebView wrapper. Keep the existing web app unchanged. The only backend is the existing Supabase project; all authorization, quotas, private invitations, group formation and moderation are enforced by its existing RLS/triggers/RPCs. Never add membership writes, service-role credentials, hard-coded administrator permissions or a parallel database.

Only `src/shared` contains generated platform-independent snapshots from the web (npm run sync-shared). Do not import web components or browser-client modules. Use the separate native Supabase client with AsyncStorage/processLock, clean session listeners, foreground token refresh and user-scoped query keys. Clear queries and channels on identity changes.

SDK 54 was selected specifically for the App Store Expo Go iPhone compatibility documented on 2026-10-30. Use expo install for SDK-compatible native versions. Reassess compatibility before upgrading. The generated versioned docs URLs now redirect to latest; confirm APIs against installed SDK declarations as well as documentation.

Photos use the current private WebP buckets and immutable own-user paths, centered 512px re-encoding and a 1MB output limit. Save the profile pointer before retiring the previous committed photo; expose retry if cleanup fails. Create-group retries retain request IDs and uploaded icon paths, freezing fields after the first request. Do not delete an uploaded group icon on an ambiguous create RPC error: the transaction may have committed.

Do not mark full mobile parity or real-device verification complete from bundle exports alone. README explicitly lists web-only features and the local launch steps.
