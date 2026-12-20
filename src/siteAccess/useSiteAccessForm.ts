import { useState } from 'react';
import { unlockErrorMessage } from './pure';
import type { SiteAccessScreenProps } from './types';

/**
 * Everything a splash needs except the look: field values, busy, the error line and submit. An app's own splash calls
 * this and only draws: `const form = useSiteAccessForm(props)`.
 */
export function useSiteAccessForm(props: SiteAccessScreenProps) {
  const [password, setPasswordRaw] = useState('');
  const [username, setUsernameRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = props.needsPassword && !busy && !!password && (!props.needsUsername || !!username.trim());

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    const result = await props.onSubmit(password, props.needsUsername ? username.trim() : undefined);
    if ('reason' in result) {
      setBusy(false);
      setError(unlockErrorMessage(result, props.appName));
      if (result.reason === 'wrong') setPasswordRaw('');
    }
  };

  return {
    password,
    setPassword: (v: string) => { setPasswordRaw(v); if (error) setError(null); },
    username,
    setUsername: (v: string) => { setUsernameRaw(v); if (error) setError(null); },
    busy,
    error,
    canSubmit,
    submit,
  };
}
