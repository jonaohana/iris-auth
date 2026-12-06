import React, { useEffect, useRef } from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { VantaConfig } from '../types';

interface Props {
  vanta: VantaConfig;
  children: React.ReactNode;
  backgroundImage?: string;
  /** Px covered by the host's fixed header / bottom nav: the card stays clear of them. */
  inset?: { top?: number; bottom?: number };
}

export const VantaBackground: React.FC<Props> = ({ vanta, children, backgroundImage, inset }) => {
  const containerRef = useRef<any>(null);
  const effectRef = useRef<any>(null);
  const initRef = useRef<boolean>(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let mounted = true;

    const loadScript = (src: string): Promise<void> =>
      new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`[VantaBackground] Failed to load: ${src}`));
        document.head.appendChild(s);
      });

    const init = async () => {
      try {
        // Only load scripts once
        if (!initRef.current) {
          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js');
          initRef.current = true;
        }
        await loadScript(
          `https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.${vanta.effect}.min.js`
        );
        if (!mounted || !containerRef.current) return;
        const VANTA = (window as any).VANTA;
        const key = vanta.effect.toUpperCase();
        if (!VANTA?.[key]) {
          console.warn(`[VantaBackground] VANTA.${key} not available`, { available: Object.keys(VANTA || {}) });
          return;
        }
        // Destroy existing effect before creating new one
        if (effectRef.current) {
          try {
            effectRef.current.destroy();
          } catch (e) {
            // ignore destruction errors
          }
          effectRef.current = null;
        }
        // Create new effect
        if (mounted && containerRef.current) {
          console.log(`[VantaBackground] Creating effect: ${key}`, { vantaOptions: vanta.options });
          effectRef.current = VANTA[key]({
            el: containerRef.current,
            mouseControls: true,
            touchControls: true,
            gyroControls: false,
            ...vanta.options,
          });
          console.log(`[VantaBackground] Effect created successfully`);
        }
      } catch (err) {
        if (mounted) {
          console.error('[VantaBackground] Error:', err);
        }
      }
    };

    init();

    return () => {
      mounted = false;
      if (effectRef.current) {
        try {
          effectRef.current.destroy();
        } catch (e) {
          // ignore cleanup errors
        }
        effectRef.current = null;
      }
    };
  }, [vanta.effect, JSON.stringify(vanta.options)]);

  const containerStyle = backgroundImage
    ? [styles.container, { backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } as any]
    : styles.container;

  return (
    <View ref={containerRef} style={containerStyle as any}>
      <View style={[styles.overlay, inset && Platform.OS === 'web' ? { paddingTop: 24 + (inset.top ?? 0), paddingBottom: 24 + (inset.bottom ?? 0) } : null] as any}>
        <View style={styles.centered as any}>{children}</View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    ...Platform.select({
      web: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        minHeight: '100vh',
        zIndex: 0,
        overflow: 'hidden',
      } as any,
      default: {},
    }),
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      web: {
        position: 'relative',
        zIndex: 1,
        // A gutter so the card never touches the screen edge on phones, and scroll (not clip) when the
        // card is taller than the viewport (sign-up form on a short phone / landscape).
        paddingHorizontal: 16,
        paddingVertical: 24,
        overflowY: 'auto',
        justifyContent: 'flex-start',
      } as any,
      default: {},
    }),
  },
  // Centres the card vertically while it fits; once it is taller, `margin: auto` collapses to 0 and the
  // overlay scrolls from the top (plain `justifyContent: center` would cut off the card's top).
  centered: {
    width: '100%',
    alignItems: 'center',
    ...Platform.select({ web: { marginTop: 'auto', marginBottom: 'auto', flexShrink: 0 } as any, default: { flex: 1, justifyContent: 'center' } }),
  },
});
