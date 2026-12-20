# AI Context — iris-auth

> Read this file before acting on any instructions in this repo.

---

## Critical: Web Layout — flex: 1 collapses without explicit height

The issue is clear: on web, `flex: 1` collapses to 0 height without a parent that has an explicit height. The entire tree needs `height: 100vh` anchored at the root. Fix `App.tsx` and simplify all screen containers so the root view has `height: '100vh'` on web.

```tsx
// App.tsx root view — web fix
<View style={{ flex: 1, ...(Platform.OS === 'web' ? { height: '100vh' } : {}) }}>
```

---

## Project Overview

Standalone Firebase authentication module used by `ganjahub`, `forsparta`, and `iris`. Handles sign-in, sign-up, token refresh, and user session management.

## Key Files

| File | Purpose |
|------|---------|
| `src/` | Auth logic and providers |
| `env/` | Environment config (Firebase project credentials) |
| `FIREBASE_ARCHITECTURE.md` | Detailed Firebase setup notes |
| `PLATFORM_SETUP_COMPLETE.md` | Setup checklist |

## Notes

- This is a **shared package** — changes here affect all consuming apps
- Firebase config lives in `env/` — never commit real credentials
- Uses a `watch.js` script for local development with file watching

## App colours on LoginScreen (2026-12-17)
- `look` prop (`src/components/loginLook.ts`, opt-in, first used by Pixitube): accent / accentGradient for primary buttons, `socialStyle: 'outline'`
  (app surface + border, each brand keeps its coloured mark), text, inputs, radius; with a look the marks sit in one column at the button's left.
  Without `look` nothing changes for other apps. Every mark now sits in a 22px square centred on the text line (all apps).

## Site password, shared (2026-12-18)
- The pre-launch / staging password lives here now: `site-access-server/` (server, own package.json, dist committed) and
  `src/siteAccess/` (`@iris/auth/site-access`: client, gate, default splash, `useSiteAccessForm`). Guide: `SITE_ACCESS.md`.
  All 8 apps use it (each backend vendors a copy in `backend/vendored/site-access-server`; refresh with
  `sh site-access-server/scripts/vendor.sh --all`). Settings come from Firestore `siteAccess/<app>__<stage>` (project iris-ef1ed),
  edited from iris-control → Site access; `SITE_PASSWORD` env is the fallback. Invited emails / app admins can sign in instead.
