'use client';

import { useEffect } from 'react';

const popupSelector = '.control-panel, .stats-pop, .sound-popover, .support-popover, .community-dialog';

/** Remove foreground pixels only where a translucent popup samples its backdrop.
 * Glass hosts stay unmasked: clipping a host would create a backdrop root and
 * break the live refraction of its children. Mask its visual layers instead.
 */
export default function PopupBackdropExclusion() {
  useEffect(() => {
    const root = document.querySelector('main.space');
    if (!root) return;
    const masked = new Set<HTMLElement | SVGElement>();
    const observed = new Set<HTMLElement>();
    let frame = 0;
    const clean = () => { masked.forEach(element => { element.style.removeProperty('clip-path'); delete element.dataset.backdropExcluded; }); masked.clear(); };
    const resize = new ResizeObserver(() => schedule());
    const update = () => {
      frame = 0;
      const popups = [...root.querySelectorAll<HTMLElement>(popupSelector)].filter(element => getComputedStyle(element).visibility !== 'hidden');
      observed.forEach(element => { if (!popups.includes(element)) { resize.unobserve(element); observed.delete(element); } });
      popups.forEach(element => { if (!observed.has(element)) { resize.observe(element); observed.add(element); } });
      if (!popups.length) { clean(); return; }
      const bounds = popups.map(element => ({ rect: element.getBoundingClientRect(), radius: parseFloat(getComputedStyle(element).borderRadius) || 0 }));
      const targets = new Set<HTMLElement | SVGElement>(root.querySelectorAll<HTMLElement>('.wordmark,.top-center,.local-clock,.session-label,.timer,.timer-caption,.start-button,.session-progress>span,.task-entry,.scene-caption,.bottom-note,.youtube-start'));
      root.querySelectorAll<HTMLElement>('.glass').forEach(glass => {
        if (glass.closest(popupSelector)) return;
        [...glass.children].forEach(child => {
          if (!(child instanceof HTMLElement || child instanceof SVGElement)) return;
          if (child.localName === 'gl-fx') child.querySelectorAll<HTMLElement>(':scope > gl-l').forEach(layer => targets.add(layer));
          else targets.add(child);
        });
      });
      const next = new Set<HTMLElement | SVGElement>();
      targets.forEach(element => {
        if (element.closest(popupSelector)) return;
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const holes = bounds.filter(({ rect: hole }) => hole.left < rect.right && hole.right > rect.left && hole.top < rect.bottom && hole.bottom > rect.top);
        if (!holes.length) return;
        const sx = rect.width / (element instanceof HTMLElement ? element.offsetWidth || rect.width : rect.width);
        const sy = rect.height / (element instanceof HTMLElement ? element.offsetHeight || rect.height : rect.height);
        // Keep the clip's raster bounds small; an enormous outer path can make
        // text layers disappear on Chromium even outside the excluded region.
        let path = `M -64 -64 H ${rect.width / sx + 64} V ${rect.height / sy + 64} H -64 Z `;
        holes.forEach(({ rect: hole, radius }) => {
          const x = (hole.left - rect.left - 1) / sx, y = (hole.top - rect.top - 1) / sy;
          const w = (hole.width + 2) / sx, h = (hole.height + 2) / sy;
          const rx = Math.min(radius / sx, w / 2), ry = Math.min(radius / sy, h / 2);
          path += `M ${x+rx} ${y} H ${x+w-rx} Q ${x+w} ${y} ${x+w} ${y+ry} V ${y+h-ry} Q ${x+w} ${y+h} ${x+w-rx} ${y+h} H ${x+rx} Q ${x} ${y+h} ${x} ${y+h-ry} V ${y+ry} Q ${x} ${y} ${x+rx} ${y} Z `;
        });
        const clip = `path(evenodd, "${path}")`;
        if (element.style.clipPath !== clip) element.style.clipPath = clip;
        element.dataset.backdropExcluded = 'true'; next.add(element);
      });
      masked.forEach(element => { if (!next.has(element)) { element.style.removeProperty('clip-path'); delete element.dataset.backdropExcluded; } });
      masked.clear(); next.forEach(element => masked.add(element));
    };
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === 'childList' ? [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element) : record.target instanceof Element && (record.target.matches(popupSelector) || record.target.matches('[data-popup-positioner]')))) schedule();
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
    window.addEventListener('resize', schedule);
    root.addEventListener('scroll', schedule, true);
    schedule();
    return () => { observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); root.removeEventListener('scroll', schedule, true); clean(); };
  }, []);
  return null;
}
