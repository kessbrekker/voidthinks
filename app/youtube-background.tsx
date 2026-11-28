'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

let apiPromise: Promise<typeof YT> | undefined;
function youtubeApi() {
  const target = window as Window & { YT?: typeof YT; onYouTubeIframeAPIReady?: () => void };
  if (target.YT?.Player) return Promise.resolve(target.YT);
  if (!apiPromise) apiPromise = new Promise<typeof YT>((resolve, reject) => {
    const previous = target.onYouTubeIframeAPIReady;
    const timeout = setTimeout(() => { apiPromise = undefined; reject(new Error('YouTube bağlantısı zaman aşımına uğradı.')); }, 20000);
    target.onYouTubeIframeAPIReady = () => { clearTimeout(timeout); previous?.(); resolve(target.YT!); };
    const existing = document.getElementById('void-youtube-api');
    if (!existing) {
      const script = document.createElement('script'); script.id = 'void-youtube-api';
      script.src = 'https://www.youtube.com/iframe_api'; script.async = true;
      script.onerror = () => { clearTimeout(timeout); script.remove(); apiPromise = undefined; reject(new Error('YouTube API yüklenemedi.')); };
      document.head.appendChild(script);
    }
  });
  return apiPromise;
}

export function parseYouTubeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = url.searchParams.get('v');
      const parts = url.pathname.split('/');
      if (!id && ['embed', 'shorts', 'live'].includes(parts[1])) id = parts[2];
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export const focusVideos = [
  { id: 'JI70V6UoC50', name: '4K Clear Stream in Green Forest | Gentle River Sounds for Sleep & Relaxation | No Birds, No Music.', detail: '4K · su ve orman · müziksiz' },
  { id: 'DjhwVcvoQQY', name: 'LIVE · Calm Rain in a Wet Forest | Real 4K, No Music', detail: '4K · doğa kaydı · müziksiz' },
  { id: 'w3j6dMm1-fU', name: 'Real Wood Burning Fireplace 4K 🔥 Crackling Fire Sounds for Deep Sleep | No Ads', detail: 'Şömine başında sakin bir an' },
];

export type YouTubeController = { play: () => void };
type Props = { videoId: string; volume: number; onError: (message: string) => void; onBlocked: () => void; onQuality: (quality: string) => void };
const qualityLabels: Record<string, string> = { tiny: '144p', small: '240p', medium: '360p', large: '480p', hd720: '720p', hd1080: '1080p', hd1440: '1440p', hd2160: '2160p · 4K', highres: 'Yüksek çözünürlük' };

export default forwardRef<YouTubeController, Props>(function YouTubeBackground(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YT.Player | null>(null);
  const latest = useRef(props); latest.current = props;
  const playerReady = useRef(false);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    // Size the player viewport as a centered 16:9 cover, not a stretched iframe.
    // ResizeObserver also handles split windows, fullscreen and orientation changes.
    const cover = () => {
      const width = Math.max(element.clientWidth, element.clientHeight * 16 / 9) + 2;
      element.style.setProperty('--youtube-cover-width', `${width}px`);
      element.style.setProperty('--youtube-cover-height', `${width * 9 / 16}px`);
    };
    cover();
    const observer = new ResizeObserver(cover);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const applyVolume = () => {
    if (!playerReady.current || !player.current) return;
    const volume = latest.current.volume;
    player.current.setVolume(volume);
    if (volume === 0) player.current.mute(); else player.current.unMute();
  };
  useImperativeHandle(ref, () => ({ play: () => player.current?.playVideo() }), []);

  useEffect(() => {
    let cancelled = false;
    playerReady.current = false;
    void youtubeApi().then(api => {
      if (cancelled || !host.current) return;
      const iframe = document.createElement('iframe');
      const parameters = new URLSearchParams({ enablejsapi: '1', origin: location.origin, autoplay: '1', mute: '1', playsinline: '1', controls: '1', rel: '0', loop: '1', playlist: props.videoId });
      iframe.src = `https://www.youtube-nocookie.com/embed/${props.videoId}?${parameters}`;
      iframe.title = 'YouTube arka plan videosu';
      iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      host.current.replaceChildren(iframe);
      player.current = new api.Player(iframe, { events: {
        onReady: event => { if (cancelled) return; playerReady.current = true; applyVolume(); event.target.playVideo(); },
        onStateChange: event => { if (!cancelled && event.data === 0) event.target.playVideo(); },
        onPlaybackQualityChange: event => { if (!cancelled) latest.current.onQuality(qualityLabels[event.data] || 'Otomatik'); },
        onAutoplayBlocked: () => { if (!cancelled) latest.current.onBlocked(); },
        onError: event => {
          if (cancelled) return;
          const errorCode = Number(event.data);
          const reason = [101,150].includes(errorCode) ? 'Video sahibi sitelerde oynatmaya izin vermiyor.' : errorCode === 100 ? 'Bu video bulunamadı veya gizli.' : errorCode === 153 ? 'YouTube bu tarayıcıdan oynatmaya izin vermedi.' : 'YouTube videosu yüklenemedi.';
          latest.current.onError(`${reason} Başka bir video deneyebilirsin.`);
        },
      } });
    }).catch(() => { if (!cancelled) latest.current.onError('YouTube bağlantısı kurulamadı. Manzara fotoğrafı gösteriliyor.'); });
    return () => { cancelled = true; playerReady.current = false; player.current?.destroy(); player.current = null; };
  }, [props.videoId]);
  useEffect(applyVolume, [props.volume]);
  return <div className="background-youtube" ref={host}/>;
});
