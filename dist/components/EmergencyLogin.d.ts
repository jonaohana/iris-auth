import React from 'react';
import type { LoginLook } from './loginLook';
export interface EmergencyLoginInput {
    email: string;
    password: string;
    code: string;
}
/** Resolve on success; throw (or return an error message) on failure. The app decides what happens after. */
export type EmergencyLoginHandler = (input: EmergencyLoginInput) => Promise<void | string>;
/** Three taps within this window on the page background reveal the emergency form. */
export declare const EMERGENCY_TAPS = 3;
/** Counts quick taps; calls `onReveal` on the third. Only hides the form: the security is on the server. */
export declare function useTripleTap(onReveal: () => void): () => void;
/** A transparent layer behind the card that catches taps on the background. */
export declare function BackgroundTapCatcher({ onPress }: {
    onPress: () => void;
}): React.JSX.Element;
/** The hidden emergency sign-in: email, password and the authenticator code. Works without Firebase. */
export declare function EmergencyLoginCard({ onSubmit, onCancel, look, cardColor }: {
    onSubmit: EmergencyLoginHandler;
    onCancel: () => void;
    look?: LoginLook | null;
    cardColor?: string;
}): React.JSX.Element;
//# sourceMappingURL=EmergencyLogin.d.ts.map