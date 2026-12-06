import React from 'react';
import { VantaConfig } from '../types';
interface Props {
    vanta: VantaConfig;
    children: React.ReactNode;
    backgroundImage?: string;
    /** Px covered by the host's fixed header / bottom nav: the card stays clear of them. */
    inset?: {
        top?: number;
        bottom?: number;
    };
}
export declare const VantaBackground: React.FC<Props>;
export {};
//# sourceMappingURL=VantaBackground.d.ts.map