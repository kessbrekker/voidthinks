'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Check, Compass, Plus, RefreshCw, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { useLanguage } from './i18n';
import VideoTitle, { type VideoMetadata } from './video-title';

type Video = VideoMetadata & { id: string; likes: number; flags: number; vote: number; flagged: boolean; createdAt: number };
const copy = {
  tr: { discover: 'Odak Videosu Keşfet', title: 'Birlikte daha iyi odaklanalım.', description: 'Sevdiğin bir manzarayı paylaş, topluluğun seçtiklerini keşfet.', add: 'Odak videosu ekle', url: 'YouTube bağlantısı', submit: 'Paylaş', sharing: 'Ekleniyor…', ranking: 'En çok beğenilenler', refresh: 'Yenile', close: 'Kapat', loading: 'Videolar yükleniyor…', empty: 'İlk manzarayı sen paylaş.', emptyHint: 'Odaklanmana eşlik eden bir YouTube videosunu yukarıdan ekleyebilirsin.', save: 'Kişisel listeme ekle', saved: 'Listende', like: 'Beğen', flag: 'Uygun değil', warning: 'Kullanıcılar bu videoyu uygun bulmadı', more: 'Daha fazla göster', added: 'Video toplulukla paylaşıldı.', duplicate: 'Bu video zaten topluluk listesinde.', privacy: 'Oy tercihin bu tarayıcıda saklanır. Aynı düğmeye tekrar basarak oyunu geri alabilirsin.', error: 'İşlem tamamlanamadı. Biraz sonra tekrar dene.', invalid: 'Geçerli bir YouTube bağlantısı ekle.', limit: 'Çok sık işlem yaptın. Biraz bekleyip yeniden dene.', unavailable: 'Bu videonun bilgilerine erişilemiyor. Herkese açık başka bir video dene.' },
  en: { discover: 'Discover Focus Videos', title: 'Find your focus, together.', description: 'Share a scene you love. Discover the community’s favorites.', add: 'Add a focus video', url: 'YouTube link', submit: 'Share', sharing: 'Adding…', ranking: 'Most liked', refresh: 'Refresh', close: 'Close', loading: 'Loading videos…', empty: 'Share the first scene.', emptyHint: 'Add a YouTube video that helps you focus using the field above.', save: 'Add to my personal list', saved: 'Saved', like: 'Like', flag: 'Not suitable', warning: 'Users found this video unsuitable', more: 'Show more', added: 'Video shared with the community.', duplicate: 'This video is already in the community list.', privacy: 'Your vote is remembered in this browser. Press the same button again to undo it.', error: 'Something went wrong. Please try again shortly.', invalid: 'Enter a valid YouTube link.', limit: 'Too many requests. Please wait before trying again.', unavailable: 'This video’s details are unavailable. Try another public video.' },
};
function ranked(videos: Video[]) { return videos.sort((a, b) => b.likes - a.likes || b.createdAt - a.createdAt || a.id.localeCompare(b.id)); }
async function api(path = '', init?: RequestInit) {
  const response = await fetch(`/api/community/videos${path}`, { ...init, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...init?.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'unavailable');
  return body;
}

export default function CommunityVideos({ container, saved, onSave, open, onOpenChange }: { container: RefObject<HTMLElement | null>; saved: string[]; onSave: (id: string) => void; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { language } = useLanguage();
  const c = copy[language];
  const [videos, setVideos] = useState<Video[]>([]);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState<string[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const generation = useRef(0);
  const errorText = (e: unknown) => e instanceof Error && e.message === 'invalid_url' ? c.invalid : e instanceof Error && e.message === 'rate_limited' ? c.limit : e instanceof Error && e.message === 'video_unavailable' ? c.unavailable : c.error;
  const load = useCallback(async (offset = 0) => {
    const current = generation.current;
    setLoading(true); setError('');
    try {
      const data = await api(`?offset=${offset}`);
      if (current !== generation.current) return;
      setVideos(previous => ranked(offset ? [...new Map([...previous, ...data.videos].map(v => [v.id, v])).values()] : data.videos));
      setHasMore(data.hasMore);
    } catch { if (current === generation.current) setError(copy[language].error); }
    finally { if (current === generation.current) setLoading(false); }
  }, [language]);
  useEffect(() => {
    if (!open) return;
    generation.current++; setMessage(''); void load();
    return () => { generation.current++; };
  }, [open, load]);
  const vote = async (video: Video, value: number) => {
    if (busy.includes(video.id)) return;
    setBusy(previous => [...previous, video.id]); setError('');
    try {
      const data = await api(`/${video.id}/vote`, { method: 'PUT', body: JSON.stringify({ value: video.vote === value ? 0 : value }) });
      setVideos(previous => ranked(previous.map(item => item.id === video.id ? data.video : item)));
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(previous => previous.filter(id => id !== video.id)); }
  };
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal container={container}>
      <Dialog.Backdrop className="community-backdrop"/>
      <Dialog.Viewport className="community-viewport">
        <Dialog.Popup className="community-dialog glass" finalFocus={() => container.current?.querySelector<HTMLElement>('.dock > button')}>
          <div className="community-content">
            <header className="community-header"><div><span className="eyebrow">{c.discover}</span><Dialog.Title>{c.title}</Dialog.Title></div><Dialog.Close className="icon-button" aria-label={c.close}><X size={20}/></Dialog.Close></header>
            <Dialog.Description className="community-description">{c.description}</Dialog.Description>
            <form className="community-form" onSubmit={async event => {
              event.preventDefault(); if (sharing || loading) return;
              setSharing(true); setError(''); setMessage('');
              try { const data = await api('', { method: 'POST', body: JSON.stringify({ url }) }); setUrl(''); setMessage(data.existing ? c.duplicate : c.added); await load(); }
              catch (e) { setError(errorText(e)); }
              finally { setSharing(false); }
            }}><label htmlFor="community-url">{c.add}</label><div><input id="community-url" type="url" required maxLength={512} value={url} onChange={event => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" aria-label={c.url}/><button type="submit" disabled={sharing || loading}><Plus size={16}/>{sharing ? c.sharing : c.submit}</button></div></form>
            <p className="community-privacy">{c.privacy}</p>
            <div className="community-status" role="status" aria-live="polite">{message}</div>
            {error && <p className="community-error" role="alert">{error}</p>}
            <div className="community-toolbar"><span>{c.ranking}</span><button className="icon-button" aria-label={c.refresh} disabled={loading || sharing || busy.length > 0} onClick={() => void load()}><RefreshCw size={16}/></button></div>
            {!videos.length && !error && <div className="community-empty">{loading ? <p>{c.loading}</p> : <><Compass size={28}/><p>{c.empty}</p><small>{c.emptyHint}</small></>}</div>}
            <div className="community-grid" aria-busy={loading}>{videos.map(video => <article className="community-card" key={video.id}>
              <div className="community-thumbnail"><img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy"/>{video.flagged && <span className="community-warning">{c.warning}</span>}</div>
              <div className="community-card-body"><VideoTitle id={video.id} initialMetadata={video}/><div className="community-actions"><button className="community-save" aria-label={saved.includes(video.id) ? c.saved : c.save} disabled={saved.includes(video.id)} onClick={() => onSave(video.id)}>{saved.includes(video.id) ? <Check size={16}/> : <Plus size={16}/>}<span>{saved.includes(video.id) ? c.saved : c.save}</span></button><button aria-label={c.like} aria-pressed={video.vote === 1} disabled={busy.includes(video.id)} onClick={() => void vote(video, 1)}><ThumbsUp size={15}/>{video.likes}</button><button title={c.flag} aria-label={c.flag} aria-pressed={video.vote === -1} disabled={busy.includes(video.id)} onClick={() => void vote(video, -1)}><ThumbsDown size={15}/>{video.flags}</button></div></div>
            </article>)}</div>
            {hasMore && <button className="community-more" disabled={loading} onClick={() => void load(videos.length)}>{loading ? c.loading : c.more}</button>}
          </div>
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  </Dialog.Root>;
}
