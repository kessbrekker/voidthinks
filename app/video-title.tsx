'use client';

import { useEffect, useRef, useState } from 'react';

/** Public oEmbed metadata needs no API key. Cache it separately from saved IDs. */
export default function VideoTitle({ id, fallback = 'YouTube videosu' }: { id: string; fallback?: string }) {
  const [title, setTitle] = useState(fallback);
  const viewport = useRef<HTMLElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const key = `void.youtube-title.${id}`;
    try {
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      if (typeof cached?.title === 'string' && cached.title.trim() && cached.title.length <= 2048) {
        setTitle(cached.title);
        if (Date.now() - cached.at < 86400000) return;
      }
    } catch { /* Metadata still works without storage. */ }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const origin = process.env.NODE_ENV === 'development' ? 'https://void.netherite.me' : '';
    void fetch(`${origin}/api/youtube-title?id=${id}`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Metadata unavailable'); return response.json(); })
      .then(data => {
        if (controller.signal.aborted || typeof data.title !== 'string' || !data.title.trim()) return;
        const value = data.title.trim().slice(0, 2048);
        setTitle(value);
        try { localStorage.setItem(key, JSON.stringify({ title: value, at: Date.now() })); } catch { /* Optional cache. */ }
      }).catch(() => { /* Keep the cached title or readable fallback. */ })
      .finally(() => clearTimeout(timeout));
    return () => { controller.abort(); clearTimeout(timeout); };
  }, [id]);

  useEffect(() => {
    const box = viewport.current, label = text.current;
    if (!box || !label) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | undefined;
    let visible = false;
    const update = () => {
      animation?.cancel(); animation = undefined;
      const distance = label.scrollWidth - box.clientWidth;
      if (distance <= 2 || reduced.matches) return;
      // Constant reading speed, with pauses at both ends. Only the text moves.
      const duration = Math.max(8000, distance / 24 * 1000 + 3000);
      animation = label.animate([
        { transform: 'translateX(0)', offset: 0 },
        { transform: 'translateX(0)', offset: .15 },
        { transform: `translateX(-${distance}px)`, offset: .85 },
        { transform: `translateX(-${distance}px)`, offset: 1 },
      ], { duration, iterations: Infinity, direction: 'alternate', easing: 'linear' });
      if (!visible) animation.pause();
    };
    const resize = new ResizeObserver(update);
    resize.observe(box); resize.observe(label);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) animation?.play(); else animation?.pause();
    });
    intersection.observe(box);
    reduced.addEventListener('change', update);
    update();
    return () => { animation?.cancel(); resize.disconnect(); intersection.disconnect(); reduced.removeEventListener('change', update); };
  }, [title]);

  return <b ref={viewport} className="video-title" title={title}><span ref={text}>{title}</span></b>;
}
