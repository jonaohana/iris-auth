# Site password (pre-launch / staging lock)

One lock in front of a whole app: dev, staging, or a prod that isn't live yet. The security is shared; each app only
brings its splash. Visitors get in with the site password **or** by signing in with an invited account.

| Half | Where | What |
|---|---|---|
| Server | `iris-auth/site-access-server` → `@iris/site-access-server` | password + account checks, HMAC passes, gate middleware, try limits, Firestore settings, `X-Robots-Tag: noindex` |
| Client | `iris-auth/src/siteAccess` → `@iris/auth/site-access` | pass storage, fetch wrapper, `SiteAccessGate`, default splash, `useSiteAccessForm`, `firebaseSiteAccount` |
| Control | iris-control (charmedenterprises.com) → Admin → **Site access** | per app + stage: lock on/off, change password, invited emails, sign everyone out |

Apps on it: pixitube (reference, strict, native too), ganjahub, everglee, flakeasaurus, forsparta, hermes, papermonsters, raindbowscout, bringmethemoon.

## Where the settings live (two sides)
Firestore in the shared project **iris-ef1ed**, doc `siteAccess/<app>__<stage>` (stage: `local`, `dev`, `test`, `prod`;
`development`→dev, `staging`→test, `production`→prod):
`{ enabled, passwordHash, username, allowedEmails[], revokedBefore, updatedAt, updatedBy }`.
- The control page writes it (app admins only, audit-logged without the password). The Firebase console is the backup: edit the doc by hand
  (to set a password there, copy a `passwordHash` from another doc or use the panel; it is scrypt, never plain text).
- **Firestore rules must deny all client access to `siteAccess/*`**; only the admin SDK reads it.
- The API re-reads the doc every 30 s. No doc = the `SITE_PASSWORD` env var decides (empty = public). Doc exists = it wins.
  Firestore unreadable at boot and no env password = locked (fails closed).
- Who gets in by account: a verified email on `allowedEmails`, a `superadmin`, or anyone with a role on the app (`apps[<app>]` claim).
- **Owners** get in by account on every app and stage, even with an env-only lock or Firestore down: `SITE_ACCESS_OWNER_EMAILS`
  (comma-separated), default `jona@jonaohana.com` (`DEFAULT_OWNER_EMAILS`). The email must be verified.
- Changing the password or "sign everyone out" sets `revokedBefore`: every older pass stops working.

## Server (Express)
Each backend carries a committed copy: `backend/vendored/site-access-server` with `"@iris/site-access-server": "file:./vendored/site-access-server"`,
and its Dockerfile copies `vendored` before `npm ci`. After editing `site-access-server/src`: `npm test` there, then
`sh site-access-server/scripts/vendor.sh --all` (builds and refreshes every app's copy).

```ts
const site = createSiteAccess({
  appName: 'myapp', stage: process.env.STAGE, password: env.SITE_PASSWORD, secret: SIGNING_SECRET, production: isProd,
  ...firebaseSiteAccess(() => adminApp, { app: 'myapp', stage, hasServiceAccount }),   // Firestore settings + account sign-in
  exemptPaths: ['/api/stripe-webhook'],   // server-to-server callers that can't send the pass
});
app.get(site.paths.status, site.status);
app.post(site.paths.unlock, site.unlock);
app.post(site.paths.account, site.unlockWithAccount);
app.use(site.middleware);                 // before every other route
```
- `secret` is required in production whenever a lock is possible, and may not equal the password.
- `strict` (default true): every request needs the pass. The 7 older apps run non-strict (`SITE_ACCESS_STRICT=true` to tighten), so
  only browser calls are gated and webhooks / native apps keep working.
- Options: `username`, `ttlDays` (30), `trustedHops`, `queryTokenPaths` (`?sa=` for `<video>`, EventSource), `attempts` (Redis store for >1 server).
- `site.internalPass()` gives a pass for links the server signs itself (pixitube media CDN). The signing key is stable per app + stage.

## Client (Expo)
```tsx
export const siteAccess = createSiteAccessClient({ apiUrl, appName: 'MyApp', storageKey: 'myapp:siteAccess' });
siteAccess.install();   // once, in App.tsx
const account = firebaseSiteAccount(auth, IRIS_AUTH_CONFIG, { appName: 'MyApp' });
<SiteAccessGate client={siteAccess} account={account} renderScreen={(p) => <MySplash {...p} />}>
```
A custom splash calls `useSiteAccessForm(props)` and only draws. Show the password form when `needsPassword`, a
"Sign in with your account" button (`onSignIn`) when `canSignIn`, and `notice` when set. Metro/webpack/tsconfig: map
`@iris/auth/site-access` → `../iris-auth/src/siteAccess/index.ts` **before** `@iris/auth`.

## Not covered
The web bundle itself (HTML/JS on Amplify/CloudFront) is still downloadable; only the API and its data are locked.
For a fully private stage also turn on Amplify branch password protection or a CloudFront function.

## Always locked (iris-control)
`alwaysLocked: true` keeps the lock on even with no password anywhere and the Firestore document set to off: only
accounts get in (owners, superadmins, invited emails, a role on the app). iris-control turns it on for every deployed
stage, and uses `@iris/auth/site-access-core` (the gate without the iris sign-in) with its own Firebase sign-in.

## Emergency sign-in (break-glass, works with Firebase down)
A hidden admin way in for owners when Firebase sign-in is down. Three quick taps on the login screen's **background**
reveal a form: email, emergency password, and the 6-digit code from an authenticator app. The tap only hides it; the
security is all on the server.

- **Accounts:** env only, never Firestore or the database: `BREAK_GLASS_ACCOUNTS="email|scrypt hash|TOTP secret"` (several: `;`).
  Make an entry with `node site-access-server/scripts/break-glass-entry.mjs you@example.com` (asks the password, 12+
  characters; prints the entry and an `otpauth://` link for the authenticator). Keep the password and authenticator
  somewhere that doesn't depend on Firebase or your Google account.
- **Signing:** `BREAK_GLASS_SECRET` (else the app's `SIGNING_SECRET`). Sessions are `bg1.` tokens bound to app + stage, 30 minutes.
- **Defences:** all three factors needed; one generic error; 5 wrong tries per 15 min per IP and per email, 30 globally
  (per API process); a code works once; unknown emails cost the same time; every attempt logged as `[break-glass] {json}`.
- **Kill switch:** remove the email from `BREAK_GLASS_ACCOUNTS`, or set `BREAK_GLASS_REVOKED_BEFORE=<epoch ms>`, and redeploy.
- **Server:** `createBreakGlass({ app, stage, accounts, secret })` from `@iris/site-access-server`; mount `login(...)` at
  `/api/break-glass/login` after `express.json()` and before the site lock (its answer carries a site pass), and accept
  `Authorization: Bearer bg1.…` in the auth middleware via `verify(token)` before any Firebase check.
- **Client:** `createBreakGlassClient({ apiUrl, appName, siteAccess })` from `@iris/auth/site-access`, and pass
  `emergencyLogin` to `LoginScreen`. Reference wiring: pixitube (`backend/src/lib/breakGlass.ts`, `middleware/auth.ts`,
  `lib/admin.ts`, `src/services/breakGlass.ts`, `src/components/UserSync.tsx`).
