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
          const panel = element.matches('.control-panel, .stats-pop');
          const circular = element.matches('.round-button, .icon-button');
          surfaces.set(element, glass(element, {
            material: panel ? 'regular' : 'clear',
            appearance: 'dark',
            radius,
            profile: 'convex',
            refraction: circular ? 15 : panel ? 24 : 28,
            bezel: circular ? 10 : 18,
            blur: panel ? 8 : 4,
            dispersion: .12,
            specular: 1.3,
            lightAngle: -125,
            // A neutral fill lets the current video's warm/cool colors through.
            fill: panel ? 'rgba(12, 13, 15, .38)' : 'rgba(12, 13, 15, .08)',
            shadow: panel ? '0 20px 60px rgba(0,0,0,.24)' : '0 6px 24px rgba(0,0,0,.14)',
          }));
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
