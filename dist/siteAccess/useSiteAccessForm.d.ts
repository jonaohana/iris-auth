import type { SiteAccessScreenProps } from './types';
/**
 * Everything a splash needs except the look: field values, busy, the error line and submit. An app's own splash calls
 * this and only draws: `const form = useSiteAccessForm(props)`.
 */
export declare function useSiteAccessForm(props: SiteAccessScreenProps): {
    password: string;
    setPassword: (v: string) => void;
    username: string;
    setUsername: (v: string) => void;
    busy: boolean;
    error: string;
    canSubmit: boolean;
    submit: () => Promise<void>;
};
//# sourceMappingURL=useSiteAccessForm.d.ts.map