'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GlassScene } from 'glassy-liquid/react';
import type { GlassSceneElement } from 'glassy-liquid/scene';
import GlassEffects from './glass-effects';
import PopupBackdropExclusion from './popup-backdrop-exclusion';
import SoundPopover from './sound-popover';
import SupportPopover from './support-popover';
import VideoTitle from './video-title';
import { defaultSoundPreferences, useInterfaceSounds, type SoundPreferences } from './use-interface-sounds';
import ActivityCalendar, { localDayKey } from './activity-calendar';
import { emptyVolumes, soundList } from './sound-catalog';
import { useAmbientAudio } from './use-ambient-audio';
import YouTubeBackground, { focusVideos, parseYouTubeUrl, type YouTubeController } from './youtube-background';
import { AudioLines, Check, ChevronRight, Expand, Info, Leaf, Minimize2, Mountain, Pause, Play, Plus, RotateCcw, Settings2, SkipForward, Volume2, VolumeX, Waves, X, Youtube } from 'lucide-react';

import { nextSession, type Mode } from './pomodoro';
type Settings = { focus: number; short: number; long: number; autoFullscreen: boolean };
type Stats = { total: number; sessions: number; days: Record<string, number> };
const defaults: Settings = { focus: 25, short: 5, long: 15, autoFullscreen: false };
const scenes = [
  { name: 'Dağların arasında', tag: 'DOĞANIN RİTMİNDE', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=85', icon: Mountain },
  { name: 'Ormanın sessizliği', tag: 'BİRAZ YAVAŞLA', image: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2560&q=85', icon: Leaf },
  { name: 'Kıyıda bir an', tag: 'ZİHNİNE YER AÇ', image: 'https://images.unsplash.com/photo-1471922694854-ff1b63b20054?auto=format&fit=crop&w=2560&q=85', icon: Waves },
];
const dayKey = () => localDayKey(new Date());
const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const duration = (seconds: number) => `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds % 3600 / 60)} dk`;

export default function Home() {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [mode, setMode] = useState<Mode>('focus');
  const [remaining, setRemaining] = useState(1500);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [cycleSessions, setCycleSessions] = useState(0);
  const [stats, setStats] = useState<Stats>({ total: 0, sessions: 0, days: {} });
  const [panel, setPanel] = useState<'sounds' | 'scenes' | 'settings' | 'stats' | null>(null);
  const [scene, setScene] = useState(0);
  const [videoOn, setVideoOn] = useState(false);
  const [videoVolume, setVideoVolume] = useState(0);
  const [customVideo, setCustomVideo] = useState('');
  const [videoDraft, setVideoDraft] = useState('');
  const [savedVideos, setSavedVideos] = useState<string[]>([]);
  const [youtubeId, setYoutubeId] = useState('');
  const [youtubeControls, setYoutubeControls] = useState(false);
  const [youtubeBlocked, setYoutubeBlocked] = useState(false);
  const [youtubeAutoplayMuted, setYoutubeAutoplayMuted] = useState(false);
  const [youtubeNeedsSound, setYoutubeNeedsSound] = useState(false);
  const [youtubeQuality, setYoutubeQuality] = useState('Otomatik');
  const [volumes, setVolumes] = useState<Record<string, number>>(emptyVolumes);
  const [muted, setMuted] = useState(false);
  const [soundPreferences, setSoundPreferences] = useState<SoundPreferences>(defaultSoundPreferences);
  const [soundOpen, setSoundOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [task, setTask] = useState('');
  const [clock, setClock] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const glassSceneRef = useRef<GlassSceneElement>(null);
  const youtubeRef = useRef<YouTubeController>(null);
  const deadline = useRef(0);
  const completed = useRef(false);
  const lastTick = useRef(0);
  const fractional = useRef(0);
  const { unlock: initAudio, play: playCue } = useInterfaceSounds(soundPreferences);
  const soundStates = useAmbientAudio(volumes, muted, setNotice, soundPreferences.master / 100 * soundPreferences.ambient / 100);
  const effectiveVideoVolume = videoVolume * soundPreferences.master / 100;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const completionRef = useRef({ settings, sessions: cycleSessions });
  completionRef.current = { settings, sessions: cycleSessions };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('void.v1') || 'null');
      if (saved) {
        const valid = { ...defaults, ...saved.settings };
        (['focus', 'short', 'long'] as Mode[]).forEach(k => valid[k] = Math.min(180, Math.max(1, Number(valid[k]) || defaults[k])));
        setSettings(valid); setRemaining(valid.focus * 60);
        setCycleSessions(Number.isFinite(saved.cycleSessions) ? Math.max(0, Math.floor(saved.cycleSessions)) : Math.max(0, Math.floor(Number(saved.stats?.sessions) || 0)));
        if (saved.stats?.days && Number.isFinite(saved.stats.total)) setStats(saved.stats);
        setScene(Math.max(0, Math.min(2, Number(saved.scene) || 0)));
        setTask(typeof saved.task === 'string' ? saved.task : '');
        if (Array.isArray(saved.savedVideos)) setSavedVideos([...new Set(saved.savedVideos.filter((id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id) && !focusVideos.some(video => video.id === id)))] as string[]);
        if (saved.volumes) setVolumes(Object.fromEntries(soundList.map(sound => [sound.id, Math.max(0, Math.min(100, Number(saved.volumes[sound.id]) || 0))])));
        if (saved.soundPreferences) setSoundPreferences(Object.fromEntries(Object.entries(defaultSoundPreferences).map(([key, value]) => [key, Number.isFinite(saved.soundPreferences[key]) ? Math.max(0, Math.min(100, saved.soundPreferences[key])) : value])) as SoundPreferences);
        if (Number.isFinite(saved.videoVolume)) setVideoVolume(Math.max(0, Math.min(100, saved.videoVolume)));
        if (saved.background?.type === 'youtube' && typeof saved.background.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(saved.background.id)) {
          setYoutubeId(saved.background.id); setYoutubeAutoplayMuted(true); setVideoOn(true);
        } else if (saved.background?.type === 'video' && typeof saved.background.url === 'string') {
          try {
            const url = new URL(saved.background.url);
            if (url.protocol === 'https:' && /\.(mp4|webm)(?:$|[?#])/i.test(url.href)) { setCustomVideo(url.href); setVideoOn(true); }
          } catch { /* Ignore an invalid saved media URL. */ }
        }
        // Ambient recordings still wait for a user action after a reload.
        setMuted(true);
      }
    } catch { /* A fresh space if storage is unavailable. */ }
    setReady(true);
    const updateClock = () => setClock(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    updateClock(); const timer = setInterval(updateClock, 10000);
    const listener = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', listener);
    return () => { clearInterval(timer); document.removeEventListener('fullscreenchange', listener); };
  }, []);

  useEffect(() => {
    if (ready) try { localStorage.setItem('void.v1', JSON.stringify({ settings, stats, scene, volumes, task, soundPreferences, videoVolume, savedVideos, cycleSessions, background: youtubeId ? { type: 'youtube', id: youtubeId } : customVideo ? { type: 'video', url: customVideo } : { type: 'image' } })); } catch { /* Private mode can block storage. */ }
  }, [settings, stats, scene, volumes, task, soundPreferences, videoVolume, savedVideos, cycleSessions, youtubeId, customVideo, ready]);

  useEffect(() => {
    if (!running) return;
    const sessionMode = modeRef.current;
    const tick = (updateDisplay = true) => {
      const now = Date.now();
      const elapsed = Math.max(0, Math.min(now, deadline.current) - lastTick.current) / 1000;
      lastTick.current = now;
      if (sessionMode === 'focus') {
        fractional.current += elapsed;
        const whole = Math.floor(fractional.current);
        if (whole > 0) {
          fractional.current -= whole;
          setStats(s => ({ ...s, total: s.total + whole, days: { ...s.days, [dayKey()]: (s.days[dayKey()] || 0) + whole } }));
        }
      }
      const left = Math.max(0, Math.ceil((deadline.current - now) / 1000));
      if (updateDisplay) setRemaining(left);
      if (updateDisplay && left === 0 && !completed.current) {
        completed.current = true;
        const next = nextSession(sessionMode, completionRef.current.sessions, completionRef.current.settings);
        setRunning(next.running); setMode(next.mode); setRemaining(next.remaining);
        void playCue(sessionMode === 'focus' ? 'focusEnd' : 'breakEnd');
        if (sessionMode === 'focus') {
          setCycleSessions(next.sessions);
          setStats(s => ({ ...s, sessions: s.sessions + 1 }));
          setNotice(next.mode === 'long' ? 'Dört odak seansı tamamlandı. Uzun molan hazır; istediğinde başlat.' : 'Odak seansın tamamlandı. Kısa molan hazır; istediğinde başlat.');
        } else setNotice('Molan bitti. Hazır olduğunda yeniden başlayabilirsin.');
      }
    };
    const timer = setInterval(() => tick(), 200);
    const visibility = () => tick(); document.addEventListener('visibilitychange', visibility);
    return () => { clearInterval(timer); tick(false); document.removeEventListener('visibilitychange', visibility); };
  }, [running, playCue]);

  useEffect(() => { document.title = running ? `${formatTime(remaining)} · ${mode === 'focus' ? 'Odaklan' : 'Mola'} — void` : 'void — Kendine bir alan aç.'; }, [remaining, running, mode]);
  useEffect(() => { if (!notice) return; const timeout = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timeout); }, [notice]);
  useEffect(() => {
    if (videoRef.current) { videoRef.current.volume = effectiveVideoVolume / 100; videoRef.current.muted = effectiveVideoVolume === 0; }
  }, [effectiveVideoVolume, videoOn, scene, customVideo]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else setNotice('Bu tarayıcı tam ekranı desteklemiyor. Ana ekrana ekleyerek kullanabilirsin.');
    } catch { setNotice('Tam ekran açılamadı. Tarayıcının tam ekran iznini kontrol et.'); }
  }, []);
  const toggleTimer = useCallback(() => {
    if (running) { setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))); setRunning(false); return; }
    if (!remaining) { setRemaining(settings[mode] * 60); deadline.current = Date.now() + settings[mode] * 60000; }
    else deadline.current = Date.now() + remaining * 1000;
    lastTick.current = Date.now(); completed.current = false; setRunning(true); void initAudio();
    if (settings.autoFullscreen && !document.fullscreenElement) void toggleFullscreen();
  }, [running, remaining, settings, mode, initAudio, toggleFullscreen]);
  const selectMode = (next: Mode) => { setRunning(false); setMode(next); setRemaining(settings[next] * 60); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input,textarea,button,select')) return;
      if (e.code === 'Space') { e.preventDefault(); toggleTimer(); }
      if (e.key === 'Escape') { setPanel(null); setStatsOpen(false); setSoundOpen(false); setSupportOpen(false); setYoutubeControls(false); }
      if (e.key.toLowerCase() === 'f') void toggleFullscreen();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [toggleTimer, toggleFullscreen]);
  const cycleCompleted = mode === 'focus' ? cycleSessions % 4 : cycleSessions > 0 ? (cycleSessions - 1) % 4 + 1 : 0;
  const cycleSession = mode === 'focus' ? cycleCompleted + 1 : Math.max(1, cycleCompleted);
  const activeSounds = Object.values(volumes).filter(v => v > 0).length;
  const currentScene = scenes[scene];
  // Bind to the actual media instance. Replacing a video with the same CSS class
  // otherwise leaves the scene renderer watching the detached, frozen element.
  const imageSource = encodeURIComponent(`image:${currentScene.image}`);
  const videoSource = encodeURIComponent(`video:${scene}:${customVideo}`);
  // A YouTube iframe (or a video without CORS) cannot supply pixels to WebGL.
  // Leave the scene unbound so the browser filters the live page underneath;
  // never substitute the old landscape photo for those video frames.
  const backdropSelector = videoOn
    ? youtubeId || customVideo ? undefined : `[data-glass-source="${videoSource}"]`
    : `[data-glass-source="${imageSource}"]`;
  const progress = Math.min(100, Math.max(0, (1 - remaining / (settings[mode] * 60)) * 100));
  const playYoutube = (id: string) => { if (id === youtubeId && videoOn) youtubeRef.current?.play(); setYoutubeAutoplayMuted(false); setYoutubeNeedsSound(false); setYoutubeId(id); setCustomVideo(''); setVideoVolume(50); setVideoOn(true);  setYoutubeBlocked(false); setYoutubeQuality('Otomatik'); };
  const saveVideo = () => {
    const id = parseYouTubeUrl(videoDraft);
    if (!id) { setNotice('Listeye eklemek için geçerli bir YouTube bağlantısı gir.'); return; }
    if (focusVideos.some(video => video.id === id) || savedVideos.includes(id)) { setNotice('Bu video zaten listende.'); return; }
    setSavedVideos(videos => [...videos, id]); setVideoDraft('');
    setNotice('Video küçük resmiyle listene eklendi.');
  };
  const applyVideo = (event: React.FormEvent) => {
    event.preventDefault();
    const id = parseYouTubeUrl(videoDraft);
    if (id) { playYoutube(id); return; }
    try {
      const url = new URL(videoDraft);
      if (url.protocol !== 'https:' || !/\.(mp4|webm)(?:$|[?#])/i.test(url.href)) throw new Error();
      setCustomVideo(url.href); setYoutubeId(''); setYoutubeBlocked(false); setVideoVolume(50);  setVideoOn(true);
    } catch { setNotice('Bir YouTube bağlantısı veya doğrudan HTTPS .mp4 / .webm video adresi gir.'); }
  };

  return <GlassScene ref={glassSceneRef} className="glass-scene" backdrop={backdropSelector} force={videoOn && !youtubeId && !customVideo}><main ref={mainRef} className={`space ${running ? 'is-running' : ''} ${youtubeControls ? 'youtube-controls-open' : ''}`}>
    <GlassEffects /><PopupBackdropExclusion />
    <img className="landscape" data-glass-source={imageSource} src={currentScene.image} crossOrigin="anonymous" onLoad={() => glassSceneRef.current?.invalidate()} alt="" />
    {videoOn && customVideo && !youtubeId && <video key={videoSource} ref={videoRef} data-glass-source={videoSource} className="background-video" src={customVideo} crossOrigin={customVideo ? undefined : 'anonymous'} autoPlay loop playsInline muted={effectiveVideoVolume === 0} onLoadedData={() => { glassSceneRef.current?.invalidate(); void videoRef.current?.play().catch(() => setYoutubeBlocked(true)); }} onError={() => {  setVideoOn(false); setNotice('Video yüklenemedi. Manzara fotoğrafı ile devam ediliyor.'); }} />}
    {videoOn && youtubeId && <YouTubeBackground ref={youtubeRef} videoId={youtubeId} volume={effectiveVideoVolume} startMuted={youtubeAutoplayMuted} onSoundRequired={setYoutubeNeedsSound} onPlaying={() => setYoutubeBlocked(false)} onQuality={setYoutubeQuality} onBlocked={() => setYoutubeBlocked(true)} onError={message => { setNotice(message); setVideoOn(false); setYoutubeControls(false); }}/>}
    {youtubeControls && <button className="youtube-return" onClick={() => setYoutubeControls(false)}><X size={18}/> Çalışma alanına dön</button>}
    <div className="shade" /><div className="grain" />
    <header className="topbar">
      <a className="wordmark" href="/" aria-label="void ana sayfa">void<span>®</span></a>
      <div className="top-center"><span className="tiny-spark">✦</span> Kendine bir alan aç.</div>
      <div className="top-actions"><span className="local-clock">{clock}</span><div className="stats-wrap" onMouseEnter={() => setStatsOpen(true)} onMouseLeave={() => setStatsOpen(false)}>
        <button className={`icon-button glass ${statsOpen || panel === 'stats' ? 'selected' : ''}`} aria-label="Çalışma istatistikleri" aria-expanded={statsOpen || panel === 'stats'} onFocus={() => setStatsOpen(true)} onBlur={e => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setStatsOpen(false); }} onClick={() => {setPanel(panel === 'stats' ? null : 'stats');setStatsOpen(false);}}><Info size={19}/></button>
        {statsOpen && panel !== 'stats' && <div className="stats-pop glass" role="region" aria-label="Çalışma istatistikleri"><div className="stats-content"><span className="eyebrow">KÜÇÜK ADIMLAR, GÜZEL İLERLEME</span><h3>Senin ritmin</h3><div className="stat-main">{duration(stats.total)}<span>toplam odak süresi</span></div><div className="stat-bottom"><div><b>{Math.floor((stats.days[dayKey()] || 0) / 60)} dk</b><span>bugün</span></div><div><b>{stats.sessions}</b><span>tamamlanan seans</span></div></div><button className="activity-open text-action" onClick={() => {setPanel('stats');setStatsOpen(false);}}>Çalışma takvimini aç <ChevronRight size={15}/></button><p>Bu tarayıcıda, sadece sana özel.</p></div></div>}
      </div><button className={`icon-button glass ${panel === 'settings' ? 'selected' : ''}`} aria-label="Sayaç ayarları" onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><Settings2 size={19}/></button></div>
    </header>

    <section className="focus-area" aria-label="Pomodoro sayacı">
      <div className="session-label"><span className={running ? 'live-dot' : 'quiet-dot'} />{running ? mode === 'focus' ? 'ŞİMDİ SADECE BU ANA ODAKLAN' : 'BİRAZ NEFES AL' : 'ACELE ETME. SADECE BAŞLA.'}</div>
      <div className="mode-tabs glass" role="tablist" aria-label="Seans türü">{([['focus','Odaklan'],['short','Kısa mola'],['long','Uzun mola']] as [Mode,string][]).map(([id,label]) => <button key={id} role="tab" aria-selected={mode === id} className={mode === id ? 'active' : ''} onClick={() => selectMode(id)}>{label}</button>)}</div>
      <h1 className="timer" aria-label={`Kalan süre ${formatTime(remaining)}`}><span>{formatTime(remaining).split(':')[0]}</span><span className="colon">:</span><span>{formatTime(remaining).split(':')[1]}</span></h1>
      <div className="timer-caption">{mode === 'focus' ? 'Bir seferde, bir küçük adım.' : 'Dinlenmek de yolun bir parçası.'}</div>
      <div className="timer-actions"><button className="round-button glass" aria-label="Sayacı sıfırla" onClick={() => { setRunning(false); setMode('focus'); setRemaining(settings.focus * 60); setCycleSessions(0); }}><RotateCcw size={19}/></button><button className="start-button" onClick={toggleTimer}>{running ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}{running ? 'Duraklat' : remaining === settings[mode]*60 ? mode === 'focus' ? 'Odaklanmaya başla' : 'Molayı başlat' : remaining === 0 ? 'Yeniden başla' : 'Devam et'}</button><button className="round-button glass" aria-label="Sonraki seansa geç" onClick={() => selectMode(mode === 'focus' ? ((cycleSessions > 0 && cycleSessions % 4 === 0) ? 'long' : 'short') : 'focus')}><SkipForward size={19}/></button></div>
      <div className="session-progress" aria-label={`Bu döngüde ${cycleCompleted} / 4 blok tamamlandı`}><div className="session-dots glass" aria-hidden="true">{[0,1,2,3].map(i => <span className={i < cycleCompleted ? 'complete' : ''} key={i}/>)}</div><span>{cycleSession}. seans <span className="separator">/</span> {settings[mode]} dk {mode === 'focus' ? 'odak' : 'mola'}</span></div>
      <div className="task-entry"><span>↳</span><input aria-label="Bu seansta neye odaklanacaksın?" placeholder="Bu seansta neye odaklanacaksın?" value={task} maxLength={120} onChange={e => setTask(e.target.value)}/></div>
    </section>

    {panel && <><button className="panel-dismiss" aria-label="Paneli kapat" onClick={() => setPanel(null)}/><section className={`control-panel glass panel-${panel}`} role="dialog" aria-label={panel === 'stats' ? 'Çalışma takvimi' : panel === 'settings' ? 'Sayaç ayarları' : panel === 'sounds' ? 'Ortam sesleri' : 'Manzaralar'} onKeyDown={e => { if (e.key === 'Escape') setPanel(null); }}><div className="panel-content"><div className="panel-heading"><div><span className="eyebrow">{panel === 'stats' ? 'GÜN GÜN, KENDİ RİTMİNDE' : 'ALANINI KİŞİSELLEŞTİR'}</span><h2>{panel === 'stats' ? 'Biriken küçük adımlar.' : panel === 'sounds' ? 'Biraz atmosfer.' : panel === 'scenes' ? 'Nerede olmak istersin?' : 'Kendi ritmini bul.'}</h2></div><button className="icon-button" aria-label="Paneli kapat" onClick={() => setPanel(null)}><X size={20}/></button></div>
      {panel === 'stats' && <ActivityCalendar days={stats.days} total={stats.total} sessions={stats.sessions}/>}
      {panel === 'sounds' && <><p className="panel-description">Gerçek doğa kayıtları ve tanımlı gürültü spektrumları.</p>{soundList.map(({id,name,detail,icon:Icon}) => <div className="sound-row" key={id}><button className={`sound-icon ${volumes[id] > 0 && !muted ? 'enabled' : ''}`} data-playback={soundStates[id] || 'idle'} aria-busy={soundStates[id] === 'loading'} aria-label={`${name} ${volumes[id] > 0 ? 'kapat' : 'aç'}`} aria-pressed={volumes[id] > 0 && !muted} onClick={async () => { await initAudio(); setMuted(false); setVolumes(v => ({ ...v, [id]: v[id] > 0 ? 0 : 35 })); }}><Icon size={21}/></button><div className="sound-name"><b>{name}</b><span>{soundStates[id] === 'loading' ? 'Kayıt yükleniyor…' : soundStates[id] === 'error' ? 'Yüklenemedi; kapatıp yeniden aç.' : detail}</span></div><input type="range" aria-label={`${name} ses seviyesi`} min="0" max="100" value={volumes[id]} onChange={async e => { const value = Number(e.target.value); await initAudio(); setMuted(false); setVolumes(v => ({...v,[id]:value})); }}/><span className="volume-value">{volumes[id]}%</span></div>)}<details className="audio-details"><summary>Sesler ve araştırma</summary><p>Doğa sesleri Blanket arşivindeki gerçek kayıtlardır. Pembe gürültü yaklaşık 1/f, beyaz gürültü düz güç spektrumuna sahiptir; tek bir “odak frekansı” yoktur. Gürültünün dikkat üzerindeki etkisi kişiye göre değişir; herkeste fayda gösterilmemiştir.</p><a href="https://pubmed.ncbi.nlm.nih.gov/38428577/" target="_blank" rel="noreferrer">Araştırmayı oku</a><a href="/audio/credits.html" target="_blank" rel="noreferrer">Kayıtlar, kaynaklar ve lisanslar</a></details><div className="panel-footnote"><AudioLines size={14}/> Gerçek kayıtlar · istediğin gibi karıştır.</div></>}
      {panel === 'settings' && <><p className="panel-description">Daha iyi çalışmak için sana iyi gelen süreyi seç.</p><div className="duration-fields">{([['focus','Odaklan'],['short','Kısa mola'],['long','Uzun mola']] as [Mode,string][]).map(([id,label]) => <label key={id}>{label}<div><input type="number" min="1" max="180" value={settings[id]} onChange={e => { const value = Math.min(180,Math.max(1,Number(e.target.value)||1)); setSettings(s => ({...s,[id]:value})); if (mode === id) { setRunning(false); setRemaining(value*60); } }}/><span>dk</span></div></label>)}</div><div className="setting-row"><div><b>Başlarken tam ekran</b><p>Odak seansında dünyayı biraz sessize al.</p></div><button className={`switch ${settings.autoFullscreen ? 'on' : ''}`} role="switch" aria-checked={settings.autoFullscreen} aria-label="Başlarken otomatik tam ekran" onClick={() => setSettings(s => ({...s,autoFullscreen:!s.autoFullscreen}))}><span/></button></div><div className="keyboard-hints"><span><kbd>space</kbd> başlat / duraklat</span><span><kbd>F</kbd> tam ekran</span></div><p className="panel-footnote">Tercihlerin ve istatistiklerin bu tarayıcıda saklanır.</p></>}
      {panel === 'scenes' && <>
        <div className="scene-grid">{scenes.map((s,i) => <button key={s.name} className={`scene-card ${scene === i && !youtubeId ? 'chosen' : ''}`} onClick={() => {setScene(i);setCustomVideo('');setVideoOn(false);setYoutubeId('');setYoutubeControls(false);}}><img src={s.image.replace('w=2560','w=480')} alt=""/><span>{s.name}</span>{scene === i && !youtubeId && <Check size={16}/>}</button>)}</div>
        <div className="video-library-heading"><Youtube size={17}/><span>Bir manzaraya yerleş</span><small>YouTube · odak videoları</small></div>
        <div className="youtube-presets">{focusVideos.map(video => <button key={video.id} className={youtubeId === video.id ? 'chosen' : ''} onClick={() => playYoutube(video.id)}><img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy"/><span><VideoTitle id={video.id} fallback={video.name}/></span>{youtubeId === video.id ? <Check size={16}/> : <Play size={16}/>}</button>)}</div>
        {savedVideos.length > 0 && <div className="youtube-presets saved-videos" aria-label="Kaydettiğin videolar">{savedVideos.map(id => <div className="saved-video" key={id}><button className={youtubeId === id ? 'chosen' : ''} onClick={() => playYoutube(id)}><img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy"/><span><VideoTitle id={id}/></span>{youtubeId === id ? <Check size={16}/> : <Play size={16}/>}</button><button className="saved-video-remove" aria-label={`Kaydedilen videoyu kaldır ${id}`} onClick={() => setSavedVideos(videos => videos.filter(video => video !== id))}><X size={15}/></button></div>)}</div>}
        <form className="custom-video" onSubmit={applyVideo}><input type="url" aria-label="Kendi video bağlantın" placeholder="YouTube veya .mp4 / .webm bağlantısı" value={videoDraft} onChange={e=>setVideoDraft(e.target.value)} required/><button aria-label="Videoyu uygula"><ChevronRight size={20}/></button><button type="button" aria-label="YouTube videosunu listeye ekle" title="Listeye ekle" onClick={saveVideo}><Plus size={20}/></button></form>
        {(youtubeId || customVideo) && <div className="video-volume"><button className="icon-button" aria-label={videoVolume ? 'Video sesini kapat' : 'Video sesini aç'} onClick={() => setVideoVolume(v=>v ? 0 : 40)}>{videoVolume ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button><span>Video sesi</span><input aria-label="Video ses seviyesi" type="range" min="0" max="100" value={videoVolume} onChange={e=>setVideoVolume(Number(e.target.value))}/><span>{videoVolume}%</span></div>}
        {youtubeId && <div className="youtube-quality"><span>Kalite: {youtubeQuality}</span><button className="text-action" onClick={() => {if (!videoOn) setVideoVolume(50);setVideoOn(true);setYoutubeControls(true);setPanel(null);}}>YouTube kalite ve oynatma kontrolleri</button></div>}
        <p className="panel-footnote">{youtubeId ? 'YouTube kaliteyi bağlantına ve ekranına göre seçer. Kaliteyi oynatıcının dişli simgesinden değiştirebilirsin.' : 'YouTube veya kendi videonla alanını kişiselleştir.'}</p>
      </>}
    </div></section></>}

    <footer className="bottom-area"><div className="scene-caption"><span className="scene-marker"><currentScene.icon size={18}/></span><div><span className="eyebrow">{currentScene.tag}</span><button onClick={()=>setPanel(panel==='scenes'?null:'scenes')}>{currentScene.name}<ChevronRight size={14}/></button></div></div><nav className="dock glass" aria-label="Alan kontrolleri"><button className={panel === 'scenes' ? 'selected' : ''} onClick={() => setPanel(panel === 'scenes' ? null : 'scenes')}><Mountain size={20}/><span>Manzaralar</span></button><span className="dock-divider"/><button className={panel === 'sounds' ? 'selected' : ''} onClick={() => setPanel(panel === 'sounds' ? null : 'sounds')}><AudioLines size={20}/><span>Ortam sesleri</span>{activeSounds > 0 && !muted && <span className="sound-count">{activeSounds}</span>}</button><SoundPopover open={soundOpen} onOpenChange={open => {setSoundOpen(open); if (open) {setPanel(null);setStatsOpen(false);}}} container={mainRef} preferences={soundPreferences} onPreferences={setSoundPreferences} videoVolume={videoVolume} onVideoVolume={setVideoVolume} volumes={volumes} onVolumes={setVolumes} ambientMuted={muted} onAmbientMuted={setMuted} onPreview={cue => {void playCue(cue);}}/><span className="dock-divider"/><button className="dock-icon" aria-label={fullscreen ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={20}/> : <Expand size={20}/>}</button></nav><SupportPopover open={supportOpen} onOpenChange={open => {setSupportOpen(open); if (open) {setPanel(null);setStatsOpen(false);setSoundOpen(false);}}} container={mainRef}/></footer>
    <div className="bottom-progress" style={{width:`${progress}%`}}/>
    {youtubeNeedsSound && videoOn && youtubeId && !youtubeBlocked && <button className="youtube-start" onClick={() => youtubeRef.current?.play()}><Volume2 size={18}/> Video sesini aç</button>}
    {youtubeBlocked && videoOn && <button className="youtube-start" onClick={() => {if (youtubeId) youtubeRef.current?.play(); else void videoRef.current?.play().catch(() => setYoutubeBlocked(true));setYoutubeBlocked(false);}}><Play size={18}/> {youtubeId ? 'YouTube videosunu başlat' : 'Videoyu başlat'}</button>}
    {notice && <div className="toast" role="status"><Leaf size={18}/>{notice}<button aria-label="Bildirimi kapat" onClick={()=>setNotice('')}><X size={16}/></button></div>}
  </main></GlassScene>;
}
