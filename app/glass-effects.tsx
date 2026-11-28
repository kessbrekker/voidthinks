'use client';

import { useEffect } from 'react';
import type { GlassSurface } from 'glassy-liquid';

/** Keep React in charge of the controls and the optical renderer behind them. */
export default function GlassEffects() {
  useEffect(() => {
    let cancelled = false;
    let disconnect = () => {};

    void import('glassy-liquid').then(({ glass }) => {
      if (cancelled) return;
      const root = document.querySelector('main.space');
      if (!root) return;
      const surfaces = new Map<HTMLElement, GlassSurface>();
      const animations = new Set<Animation>();
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      let keyboardInput = false;
      const keyboard = () => { keyboardInput = true; };
      const pointer = () => { keyboardInput = false; };
      document.addEventListener('keydown', keyboard, true);
      document.addEventListener('pointerdown', pointer, true);
      const transparency = matchMedia('(prefers-reduced-transparency: reduce)');
      const contrast = matchMedia('(prefers-contrast: more)');
      const forcedColors = matchMedia('(forced-colors: active)');

      const sync = () => {
        const opaque = transparency.matches || contrast.matches || forcedColors.matches;
        for (const [element, surface] of surfaces) {
          if (!element.isConnected || opaque) {
            surface.destroy();
            surfaces.delete(element);
          }
        }
        if (opaque) return;

        root.querySelectorAll<HTMLElement>('.glass').forEach(element => {
          const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
          const current = surfaces.get(element);
          if (current) {
            if (current.options.radius !== radius) current.set({ radius });
            return;
          }
          const panel = element.matches('.control-panel, .stats-pop, .sound-popover, .support-popover, .community-dialog');
          const support = element.matches('.support-button, .support-info');
          const compact = element.matches('.session-dots');
          const circular = element.matches('.round-button, .icon-button');
          const surface = glass(element, {
            material: panel ? 'regular' : 'clear',
            appearance: 'dark',
            radius,
            profile: 'convex',
            refraction: support ? 12 : compact ? 8 : circular ? 15 : panel ? 24 : 28,
            bezel: support ? 8 : compact ? 5 : circular ? 10 : 18,
            blur: compact ? 3 : panel ? 8 : 4,
            dispersion: .12,
            specular: compact ? .8 : 1.3,
            lightAngle: -125,
            // A neutral fill lets the current video's warm/cool colors through.
            fill: support ? 'rgba(75, 62, 34, .28)' : panel ? 'rgba(12, 13, 15, .38)' : 'rgba(12, 13, 15, .08)',
            shadow: support ? '0 3px 14px rgba(0,0,0,.08)' : compact ? '0 2px 8px rgba(0,0,0,.08)' : panel ? '0 20px 60px rgba(0,0,0,.24)' : '0 6px 24px rgba(0,0,0,.14)',
          });
          surfaces.set(element, surface);
          if (panel && !reducedMotion.matches && !keyboardInput) {
            const content = element.querySelector<HTMLElement>(':scope > .panel-content, :scope > .stats-content, :scope > .sound-content, :scope > .support-content, :scope > .community-content');
            const layers = [...surface.fx.querySelectorAll<HTMLElement>(':scope > gl-l'), ...(content ? [content] : [])];
            const start = document.timeline.currentTime;
            layers.forEach(layer => {
              const opacity = Number(getComputedStyle(layer).opacity);
              if (!opacity) return;
              // Fade each optical layer, never its host. Host opacity creates a
              // backdrop root and makes the blur snap in only at the final frame.
              const animation = layer.animate([{ opacity: 0 }, { opacity }], {
                duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
              });
              if (start !== null) animation.startTime = start;
              animations.add(animation);
              animation.onfinish = animation.oncancel = () => { animations.delete(animation); };
            });
          }
        });
      };

      sync();
      // Panels mount on demand. Ignore timer text and the renderer's own nodes.
      const observer = new MutationObserver(records => {
        if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches('.glass') || node.querySelector('.glass'))
        ))) sync();
      });
      observer.observe(root, { childList: true, subtree: true });
      window.addEventListener('resize', sync);
      [transparency, contrast, forcedColors].forEach(query => query.addEventListener('change', sync));
      disconnect = () => {
        observer.disconnect();
        document.removeEventListener('keydown', keyboard, true);
        document.removeEventListener('pointerdown', pointer, true);
        animations.forEach(animation => animation.cancel());
        animations.clear();
        window.removeEventListener('resize', sync);
        [transparency, contrast, forcedColors].forEach(query => query.removeEventListener('change', sync));
        surfaces.forEach(surface => surface.destroy());
        surfaces.clear();
      };
    }).catch(() => {
      // The CSS frost remains usable if the optical renderer cannot load.
    });

    return () => { cancelled = true; disconnect(); };
  }, []);

  return null;
}
