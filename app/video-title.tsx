'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from './i18n';

/** Public oEmbed metadata needs no API key. Cache it separately from saved IDs. */
export type VideoMetadata = { title: string; author?: string | null; duration?: number | null; live?: boolean; maxQuality?: string | null };
export default function VideoTitle({ id, fallback, initialMetadata }: { id: string; fallback?: string; initialMetadata?: VideoMetadata }) {
  const { c } = useLanguage();
  const defaultTitle = fallback || c.video.fallback;
  const [title, setTitle] = useState(initialMetadata?.title || '');
  const [details, setDetails] = useState<Omit<VideoMetadata, 'title'> | null>(initialMetadata || null);
  const viewport = useRef<HTMLElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const label = title || defaultTitle;

  useEffect(() => {
    if (initialMetadata) return;
    const key = `void.youtube-metadata.v5.${id}`;
    try {
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      if (typeof cached?.title === 'string' && cached.title.trim() && cached.title.length <= 2048) {
        setTitle(cached.title); setDetails(cached);
        if (Date.now() - cached.at < (cached.duration || cached.live ? 3600000 : 30000)) return;
      }
    } catch { /* Metadata still works without storage. */ }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const origin = process.env.NODE_ENV === 'development' ? 'https://void.netherite.me' : '';
    void fetch(`${origin}/api/youtube-metadata?id=${id}&v=5`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Metadata unavailable'); return response.json(); })
      .then(data => {
        if (controller.signal.aborted || typeof data.title !== 'string' || !data.title.trim()) return;
        const value = data.title.trim().slice(0, 2048);
        const metadata = {
          title: value,
          author: typeof data.author === 'string' ? data.author.slice(0, 200) : undefined,
          duration: Number.isFinite(data.duration) && data.duration > 0 ? data.duration : undefined,
          live: data.live === true,
          maxQuality: typeof data.maxQuality === 'string' && /^\d{3,4}p(?:\d{2,3})?$/.test(data.maxQuality) ? data.maxQuality : undefined,
        };
        setTitle(value); setDetails(metadata);
        try { localStorage.setItem(key, JSON.stringify({ ...metadata, at: Date.now() })); } catch { /* Optional cache. */ }
      }).catch(() => { if (!controller.signal.aborted) setDetails(previous => previous || {}); })
      .finally(() => clearTimeout(timeout));
    return () => { controller.abort(); clearTimeout(timeout); };
  }, [id, initialMetadata]);

  useEffect(() => {
    const box = viewport.current, textElement = text.current;
    if (!box || !textElement) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | undefined;
    let visible = false;
    const update = () => {
      animation?.cancel(); animation = undefined;
      const distance = textElement.scrollWidth - box.clientWidth;
      if (distance <= 2 || reduced.matches) return;
      // Constant reading speed, with pauses at both ends. Only the text moves.
      const duration = Math.max(8000, distance / 24 * 1000 + 3000);
      animation = textElement.animate([
        { transform: 'translateX(0)', offset: 0 },
        { transform: 'translateX(0)', offset: .15 },
        { transform: `translateX(-${distance}px)`, offset: .85 },
        { transform: `translateX(-${distance}px)`, offset: 1 },
      ], { duration, iterations: Infinity, direction: 'alternate', easing: 'linear' });
      if (!visible) animation.pause();
    };
    const resize = new ResizeObserver(update);
    resize.observe(box); resize.observe(textElement);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) animation?.play(); else animation?.pause();
    });
    intersection.observe(box);
    reduced.addEventListener('change', update);
    update();
    return () => { animation?.cancel(); resize.disconnect(); intersection.disconnect(); reduced.removeEventListener('change', update); };
  }, [label]);

  const seconds = Math.floor(details?.duration || 0);
  const length = seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds % 3600 / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const description = details ? [details.author || c.video.noChannel, details.maxQuality, details.live ? c.video.live : seconds ? length : c.video.noDuration].filter(Boolean).join(' · ') : c.video.loading;
  return <><b ref={viewport} className="video-title" title={label}><span ref={text}>{label}</span></b><small className="video-metadata" title={description}>{description}</small></>;
}
