# Firebase Auth UI

Cross-platform Firebase authentication component for React Native and Web.

## Features

- ✅ Google Sign-In (iOS, Android, Web)
- ✅ Facebook Login (iOS, Android, Web)
- ✅ Apple Sign-In (iOS, Web)
- ✅ Email/Password authentication
- ✅ Web-optimized layouts
- ✅ Beautiful UI with platform-specific patterns
- ✅ TypeScript support

## Installation

```bash
npm install @iris/auth
```

## Usage

```typescript
import { AuthProvider, LoginScreen, useAuth } from '@iris/auth';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseApp = initializeApp({
  // Your Firebase config
});

const auth = getAuth(firebaseApp);

function App() {
  return (
    <AuthProvider 
      auth={auth}
      config={{
        googleWebClientId: 'YOUR_WEB_CLIENT_ID',
        // Native: iOS / Android OAuth client IDs (Google Cloud → Credentials)
        googleIosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
        googleAndroidClientId: 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com',
        // Native: Facebook App ID (also register the `fb<APP_ID>` URL scheme)
        facebookAppId: 'YOUR_FACEBOOK_APP_ID',
        appleEnabled: true,
        emailPasswordEnabled: true,
      }}
    >
      <LoginScreen />
    </AuthProvider>
  );
}
```

## API

### `useAuth()`

Hook to access authentication state and methods.

```typescript
const { user, loading, signInWithGoogle, signOut } = useAuth();
```

## Dev sign-in (local development only)

Typing a real password to test a signed-in flow is slow for people and impossible for test runs and AI agents. Pass `devLogin` in the provider config and the login screen offers made-up accounts instead:

```tsx
<AuthProvider auth={auth} config={{ emailPasswordEnabled: true, devLogin: { enabled: __DEV__ } }}>
```

- It only takes effect in a development build, and on web only when the page is served from this machine or the local network (`src/dev/devLogin.ts`). Anywhere else the option is ignored and nothing is rendered.
- Default accounts: Dev Trainer, Dev Rival (the other side of a trade or match) and Dev Admin. Override with `devLogin.personas`.
- A dev session never touches Firebase. `useAuth().user` is the dev account; `getDevIdToken()` returns its token for your API client (`getDevIdToken() ?? await auth.currentUser?.getIdToken()`).
- The token is unsigned (`alg: none`). An API that verifies Firebase tokens rejects it; only an API running in its own local dev-trust mode should read it. Do not accept it anywhere deployed.

## Native (iOS / Android) social sign-in

On web the social buttons use Firebase popups. On native they go through
`expo-auth-session` (Google, Facebook) and `expo-apple-authentication` (Apple)
and hand Firebase a credential. Each provider needs a one-time console + app
config setup — see [`NATIVE_SOCIAL_SIGNIN.md`](./NATIVE_SOCIAL_SIGNIN.md).

Host-app peer dependencies for native: `expo-auth-session`, `expo-web-browser`,
`expo-application`, `expo-crypto`, and (iOS, optional) `expo-apple-authentication`.
