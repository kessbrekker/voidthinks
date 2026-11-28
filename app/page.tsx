'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GlassScene } from 'glassy-liquid/react';
import type { GlassSceneElement } from 'glassy-liquid/scene';
import GlassEffects from './glass-effects';
import PopupBackdropExclusion from './popup-backdrop-exclusion';
import SoundPopover from './sound-popover';
import SupportPopover from './support-popover';
import VideoTitle from './video-title';
import CommunityVideos from './community-videos';
import { defaultSoundPreferences, useInterfaceSounds, type SoundPreferences } from './use-interface-sounds';
import ActivityCalendar, { localDayKey } from './activity-calendar';
import { emptyVolumes, soundList } from './sound-catalog';
import { useAmbientAudio } from './use-ambient-audio';
import YouTubeBackground, { focusVideos, parseYouTubeUrl, type YouTubeController } from './youtube-background';
import { languages, useLanguage } from './i18n';
import { AudioLines, Check, ChevronRight, Expand, Info, Leaf, Minimize2, Mountain, Pause, Play, Plus, RotateCcw, Settings2, SkipForward, Volume2, VolumeX, Waves, X, Youtube } from 'lucide-react';

import { nextSession, type Mode } from './pomodoro';
type Settings = { focus: number; short: number; long: number; autoFullscreen: boolean };
type Stats = { total: number; sessions: number; days: Record<string, number> };
const defaults: Settings = { focus: 25, short: 5, long: 15, autoFullscreen: false };
const scenes = [
  { key: 'mountains', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=85', icon: Mountain },
  { key: 'forest', image: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2560&q=85', icon: Leaf },
  { key: 'coast', image: 'https://images.unsplash.com/photo-1471922694854-ff1b63b20054?auto=format&fit=crop&w=2560&q=85', icon: Waves },
] as const;
const dayKey = () => localDayKey(new Date());
const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export default function Home() {
  const { language, setLanguage, c } = useLanguage();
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
  const [youtubeQuality, setYoutubeQuality] = useState('auto');
  const [volumes, setVolumes] = useState<Record<string, number>>(emptyVolumes);
  const [muted, setMuted] = useState(false);
  const [soundPreferences, setSoundPreferences] = useState<SoundPreferences>(defaultSoundPreferences);
  const [soundOpen, setSoundOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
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
    const listener = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', listener);
    return () => document.removeEventListener('fullscreenchange', listener);
  }, []);

  useEffect(() => {
    const updateClock = () => setClock(new Date().toLocaleTimeString(language === 'tr' ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
    updateClock();
    const timer = setInterval(updateClock, 10000);
    return () => clearInterval(timer);
  }, [language]);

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
          setNotice(next.mode === 'long' ? c.notices.longBreak : c.notices.shortBreak);
        } else setNotice(c.notices.breakOver);
      }
    };
    const timer = setInterval(() => tick(), 200);
    const visibility = () => tick(); document.addEventListener('visibilitychange', visibility);
    return () => { clearInterval(timer); tick(false); document.removeEventListener('visibilitychange', visibility); };
  }, [running, playCue, c]);

  useEffect(() => {
    const title = running ? c.timer.documentRunning(formatTime(remaining), mode === 'focus' ? c.timer.focusTitle : c.timer.breakTitle) : c.meta.title;
    document.title = title;
    // Next's metadata manager can re-apply the server title after hydration; reassert once effects settle.
    const timer = setTimeout(() => { if (document.title !== title) document.title = title; }, 250);
    return () => clearTimeout(timer);
  }, [remaining, running, mode, c]);
  useEffect(() => { if (!notice) return; const timeout = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timeout); }, [notice]);
  useEffect(() => {
    if (videoRef.current) { videoRef.current.volume = effectiveVideoVolume / 100; videoRef.current.muted = effectiveVideoVolume === 0; }
  }, [effectiveVideoVolume, videoOn, scene, customVideo]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else setNotice(c.notices.fullscreenUnsupported);
    } catch { setNotice(c.notices.fullscreenFailed); }
  }, [c]);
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
  const currentSceneCopy = c.scenes[currentScene.key];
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
  const qualityText = (quality: string) => quality === 'auto' || quality === 'default' ? c.quality.auto : quality === 'highres' ? c.quality.high : quality;
  const playYoutube = (id: string) => { if (id === youtubeId && videoOn) youtubeRef.current?.play(); setYoutubeAutoplayMuted(false); setYoutubeNeedsSound(false); setYoutubeId(id); setCustomVideo(''); setVideoVolume(50); setVideoOn(true);  setYoutubeBlocked(false); setYoutubeQuality('auto'); };
  const saveVideo = () => {
    const id = parseYouTubeUrl(videoDraft);
    if (!id) { setNotice(c.notices.invalidYouTube); return; }
    if (focusVideos.some(video => video.id === id) || savedVideos.includes(id)) { setNotice(c.notices.duplicateVideo); return; }
    setSavedVideos(videos => [...videos, id]); setVideoDraft('');
    setNotice(c.notices.videoSaved);
  };
  const applyVideo = (event: React.FormEvent) => {
    event.preventDefault();
    const id = parseYouTubeUrl(videoDraft);
    if (id) { playYoutube(id); return; }
    try {
      const url = new URL(videoDraft);
      if (url.protocol !== 'https:' || !/\.(mp4|webm)(?:$|[?#])/i.test(url.href)) throw new Error();
      setCustomVideo(url.href); setYoutubeId(''); setYoutubeBlocked(false); setVideoVolume(50);  setVideoOn(true);
    } catch { setNotice(c.notices.invalidVideo); }
  };

  return <GlassScene ref={glassSceneRef} className="glass-scene" backdrop={backdropSelector} force={videoOn && !youtubeId && !customVideo}><main ref={mainRef} className={`space ${running ? 'is-running' : ''} ${youtubeControls ? 'youtube-controls-open' : ''}`}>
    <GlassEffects /><PopupBackdropExclusion />
    <img className="landscape" data-glass-source={imageSource} src={currentScene.image} crossOrigin="anonymous" onLoad={() => glassSceneRef.current?.invalidate()} alt="" />
    {videoOn && customVideo && !youtubeId && <video key={videoSource} ref={videoRef} data-glass-source={videoSource} className="background-video" src={customVideo} crossOrigin={customVideo ? undefined : 'anonymous'} autoPlay loop playsInline muted={effectiveVideoVolume === 0} onLoadedData={() => { glassSceneRef.current?.invalidate(); void videoRef.current?.play().catch(() => setYoutubeBlocked(true)); }} onError={() => {  setVideoOn(false); setNotice(c.notices.videoFailed); }} />}
    {videoOn && youtubeId && <YouTubeBackground ref={youtubeRef} videoId={youtubeId} volume={effectiveVideoVolume} startMuted={youtubeAutoplayMuted} onSoundRequired={setYoutubeNeedsSound} onPlaying={() => setYoutubeBlocked(false)} onQuality={setYoutubeQuality} onBlocked={() => setYoutubeBlocked(true)} onError={message => { setNotice(message); setVideoOn(false); setYoutubeControls(false); }}/>}
    {youtubeControls && <button className="youtube-return" onClick={() => setYoutubeControls(false)}><X size={18}/> {c.scenes.returnToWorkspace}</button>}
    <div className="shade" /><div className="grain" />
    <header className="topbar">
      <a className="wordmark" href="/" aria-label={c.header.home}>void<span>®</span></a>
      <div className="top-center"><span className="tiny-spark">✦</span> {c.header.tagline}</div>
      <div className="top-actions"><span className="local-clock">{clock}</span><div className="stats-wrap" onMouseEnter={() => setStatsOpen(true)} onMouseLeave={() => setStatsOpen(false)}>
        <button className={`icon-button glass ${statsOpen || panel === 'stats' ? 'selected' : ''}`} aria-label={c.header.stats} aria-expanded={statsOpen || panel === 'stats'} onFocus={() => setStatsOpen(true)} onBlur={e => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setStatsOpen(false); }} onClick={() => {setPanel(panel === 'stats' ? null : 'stats');setStatsOpen(false);}}><Info size={19}/></button>
        {statsOpen && panel !== 'stats' && <div className="stats-pop glass" role="region" aria-label={c.header.stats}><div className="stats-content"><span className="eyebrow">{c.stats.eyebrow}</span><h3>{c.stats.title}</h3><div className="stat-main">{c.units.duration(stats.total)}<span>{c.stats.total}</span></div><div className="stat-bottom"><div><b>{Math.floor((stats.days[dayKey()] || 0) / 60)} {c.units.minutes}</b><span>{c.stats.today}</span></div><div><b>{stats.sessions}</b><span>{c.stats.sessions}</span></div></div><button className="activity-open text-action" onClick={() => {setPanel('stats');setStatsOpen(false);}}>{c.stats.open} <ChevronRight size={15}/></button><p>{c.stats.note}</p></div></div>}
      </div><button className={`icon-button glass ${panel === 'settings' ? 'selected' : ''}`} aria-label={c.header.settings} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><Settings2 size={19}/></button></div>
    </header>

    <section className="focus-area" aria-label={c.timer.area}>
      <div className="session-label"><span className={running ? 'live-dot' : 'quiet-dot'} />{running ? mode === 'focus' ? c.timer.runningFocus : c.timer.runningBreak : c.timer.idle}</div>
      <div className="mode-tabs glass" role="tablist" aria-label={c.timer.modesAria}>{([['focus', c.timer.focus], ['short', c.timer.short], ['long', c.timer.long]] as [Mode,string][]).map(([id,label]) => <button key={id} role="tab" aria-selected={mode === id} className={mode === id ? 'active' : ''} onClick={() => selectMode(id)}>{label}</button>)}</div>
      <h1 className="timer" aria-label={c.timer.remaining(formatTime(remaining))}><span>{formatTime(remaining).split(':')[0]}</span><span className="colon">:</span><span>{formatTime(remaining).split(':')[1]}</span></h1>
      <div className="timer-caption">{mode === 'focus' ? c.timer.focusCaption : c.timer.breakCaption}</div>
      <div className="timer-actions"><button className="round-button glass" aria-label={c.timer.reset} onClick={() => { setRunning(false); setMode('focus'); setRemaining(settings.focus * 60); setCycleSessions(0); }}><RotateCcw size={19}/></button><button className="start-button" onClick={toggleTimer}>{running ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}{running ? c.timer.pause : remaining === settings[mode]*60 ? mode === 'focus' ? c.timer.startFocus : c.timer.startBreak : remaining === 0 ? c.timer.restart : c.timer.resume}</button><button className="round-button glass" aria-label={c.timer.next} onClick={() => selectMode(mode === 'focus' ? ((cycleSessions > 0 && cycleSessions % 4 === 0) ? 'long' : 'short') : 'focus')}><SkipForward size={19}/></button></div>
      <div className="session-progress" aria-label={c.timer.blocks(cycleCompleted)}><div className="session-dots glass" aria-hidden="true">{[0,1,2,3].map(i => <span className={i < cycleCompleted ? 'complete' : ''} key={i}/>)}</div><span>{c.timer.session(cycleSession, settings[mode], mode === 'focus' ? c.timer.focusKind : c.timer.breakKind)}</span></div>
      <div className="task-entry"><span>↳</span><input aria-label={c.timer.task} placeholder={c.timer.task} value={task} maxLength={120} onChange={e => setTask(e.target.value)}/></div>
    </section>

    {panel && <><button className="panel-dismiss" aria-label={c.panels.close} onClick={() => setPanel(null)}/><section className={`control-panel glass panel-${panel}`} role="dialog" aria-label={panel === 'stats' ? c.panels.stats : panel === 'settings' ? c.panels.settings : panel === 'sounds' ? c.panels.sounds : c.panels.scenes} onKeyDown={e => { if (e.key === 'Escape') setPanel(null); }}><div className="panel-content"><div className="panel-heading"><div><span className="eyebrow">{panel === 'stats' ? c.panels.statsEyebrow : c.panels.personalize}</span><h2>{panel === 'stats' ? c.panels.statsTitle : panel === 'sounds' ? c.panels.soundsTitle : panel === 'scenes' ? c.panels.scenesTitle : c.panels.settingsTitle}</h2></div><button className="icon-button" aria-label={c.panels.close} onClick={() => setPanel(null)}><X size={20}/></button></div>
      {panel === 'stats' && <ActivityCalendar days={stats.days} total={stats.total} sessions={stats.sessions}/>}
      {panel === 'sounds' && <><p className="panel-description">{c.sounds.description}</p>{soundList.map(({id,name,detail,icon:Icon}) => { const soundName = name[language]; return <div className="sound-row" key={id}><button className={`sound-icon ${volumes[id] > 0 && !muted ? 'enabled' : ''}`} data-playback={soundStates[id] || 'idle'} aria-busy={soundStates[id] === 'loading'} aria-label={c.sounds.toggle(soundName, volumes[id] > 0 && !muted)} aria-pressed={volumes[id] > 0 && !muted} onClick={async () => { await initAudio(); setMuted(false); setVolumes(v => ({ ...v, [id]: v[id] > 0 ? 0 : 35 })); }}><Icon size={21}/></button><div className="sound-name"><b>{soundName}</b><span>{soundStates[id] === 'loading' ? c.sounds.loading : soundStates[id] === 'error' ? c.sounds.error : detail[language]}</span></div><input type="range" aria-label={c.sounds.volume(soundName)} min="0" max="100" value={volumes[id]} onChange={async e => { const value = Number(e.target.value); await initAudio(); setMuted(false); setVolumes(v => ({...v,[id]:value})); }}/><span className="volume-value">{volumes[id]}%</span></div>; })}<details className="audio-details"><summary>{c.sounds.details}</summary><p>{c.sounds.detailsText}</p><a href="https://pubmed.ncbi.nlm.nih.gov/38428577/" target="_blank" rel="noreferrer">{c.sounds.research}</a><a href="/audio/credits.html" target="_blank" rel="noreferrer">{c.sounds.credits}</a></details><div className="panel-footnote"><AudioLines size={14}/> {c.sounds.footnote}</div></>}
      {panel === 'settings' && <><p className="panel-description">{c.settings.description}</p><div className="duration-fields">{([['focus',c.settings.focus],['short',c.settings.short],['long',c.settings.long]] as [Mode,string][]).map(([id,label]) => <label key={id}>{label}<div><input type="number" min="1" max="180" value={settings[id]} onChange={e => { const value = Math.min(180,Math.max(1,Number(e.target.value)||1)); setSettings(s => ({...s,[id]:value})); if (mode === id) { setRunning(false); setRemaining(value*60); } }}/><span>{c.units.minutes}</span></div></label>)}</div><div className="setting-row language-row"><div><b>{c.language.label}</b><p>{c.language.description}</p></div><div className="language-switch" role="group" aria-label={c.language.aria}>{languages.map(item => <button type="button" key={item.id} lang={item.id} className={language === item.id ? 'active' : ''} aria-pressed={language === item.id} onClick={() => setLanguage(item.id)}>{item.label}</button>)}</div></div><div className="setting-row"><div><b>{c.settings.fullscreen}</b><p>{c.settings.fullscreenDescription}</p></div><button className={`switch ${settings.autoFullscreen ? 'on' : ''}`} role="switch" aria-checked={settings.autoFullscreen} aria-label={c.settings.fullscreenAria} onClick={() => setSettings(s => ({...s,autoFullscreen:!s.autoFullscreen}))}><span/></button></div><div className="keyboard-hints"><span><kbd>space</kbd> {c.settings.keyboardStart}</span><span><kbd>F</kbd> {c.settings.keyboardFullscreen}</span></div><p className="panel-footnote">{c.settings.footnote}</p></>}
      {panel === 'scenes' && <>
        <div className="scene-grid">{scenes.map((s,i) => { const sceneCopy = c.scenes[s.key]; return <button key={s.key} className={`scene-card ${scene === i && !youtubeId ? 'chosen' : ''}`} onClick={() => {setScene(i);setCustomVideo('');setVideoOn(false);setYoutubeId('');setYoutubeControls(false);}}><img src={s.image.replace('w=2560','w=480')} alt=""/><span>{sceneCopy.name}</span>{scene === i && !youtubeId && <Check size={16}/>}</button>; })}</div>
        <div className="video-library-heading"><Youtube size={17}/><span>{c.scenes.videoHeading}</span><button className="discover-button" onClick={() => {setPanel(null);setDiscoveryOpen(true);setSoundOpen(false);setSupportOpen(false);setStatsOpen(false);}}><Plus size={14}/>{language === 'tr' ? 'Odak Videosu Keşfet' : 'Discover Focus Videos'}</button></div>
        <div className="youtube-presets">{focusVideos.map(video => <button key={video.id} className={youtubeId === video.id ? 'chosen' : ''} onClick={() => playYoutube(video.id)}><img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy"/><span><VideoTitle id={video.id} fallback={video.name}/></span>{youtubeId === video.id ? <Check size={16}/> : <Play size={16}/>}</button>)}</div>
        {savedVideos.length > 0 && <div className="youtube-presets saved-videos" aria-label={c.scenes.savedVideos}>{savedVideos.map(id => <div className="saved-video" key={id}><button className={youtubeId === id ? 'chosen' : ''} onClick={() => playYoutube(id)}><img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy"/><span><VideoTitle id={id}/></span>{youtubeId === id ? <Check size={16}/> : <Play size={16}/>}</button><button className="saved-video-remove" aria-label={c.scenes.removeSaved(id)} onClick={() => setSavedVideos(videos => videos.filter(video => video !== id))}><X size={15}/></button></div>)}</div>}
        <form className="custom-video" onSubmit={applyVideo}><input type="url" aria-label={c.scenes.customVideoAria} placeholder={c.scenes.customVideoPlaceholder} value={videoDraft} onChange={e=>setVideoDraft(e.target.value)} required/><button aria-label={c.scenes.apply}><ChevronRight size={20}/></button><button type="button" aria-label={c.scenes.addToList} title={c.scenes.addToListTitle} onClick={saveVideo}><Plus size={20}/></button></form>
        {(youtubeId || customVideo) && <div className="video-volume"><button className="icon-button" aria-label={videoVolume ? c.scenes.muteVideo : c.scenes.unmuteVideo} onClick={() => setVideoVolume(v=>v ? 0 : 40)}>{videoVolume ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button><span>{c.scenes.videoSound}</span><input aria-label={c.scenes.videoVolume} type="range" min="0" max="100" value={videoVolume} onChange={e=>setVideoVolume(Number(e.target.value))}/><span>{videoVolume}%</span></div>}
        {youtubeId && <div className="youtube-quality"><span>{c.scenes.quality(qualityText(youtubeQuality))}</span><button className="text-action" onClick={() => {if (!videoOn) setVideoVolume(50);setVideoOn(true);setYoutubeControls(true);setPanel(null);}}>{c.scenes.controls}</button></div>}
        <p className="panel-footnote">{youtubeId ? c.scenes.footnoteYoutube : c.scenes.footnoteCustom}</p>
      </>}
    </div></section></>}

    <CommunityVideos container={mainRef} open={discoveryOpen} onOpenChange={setDiscoveryOpen} saved={[...savedVideos, ...focusVideos.map(video => video.id)]} onSave={id => setSavedVideos(previous => previous.includes(id) ? previous : [...previous, id])}/>
    <footer className="bottom-area"><div className="scene-caption"><span className="scene-marker"><currentScene.icon size={18}/></span><div><span className="eyebrow">{currentSceneCopy.tag}</span><button onClick={()=>setPanel(panel==='scenes'?null:'scenes')}>{currentSceneCopy.name}<ChevronRight size={14}/></button></div></div><nav className="dock glass" aria-label={c.footer.controls}><button className={panel === 'scenes' ? 'selected' : ''} onClick={() => setPanel(panel === 'scenes' ? null : 'scenes')}><Mountain size={20}/><span>{c.footer.scenes}</span></button><span className="dock-divider"/><button className={panel === 'sounds' ? 'selected' : ''} onClick={() => setPanel(panel === 'sounds' ? null : 'sounds')}><AudioLines size={20}/><span>{c.footer.sounds}</span>{activeSounds > 0 && !muted && <span className="sound-count">{activeSounds}</span>}</button><SoundPopover open={soundOpen} onOpenChange={open => {setSoundOpen(open); if (open) {setPanel(null);setStatsOpen(false);}}} container={mainRef} preferences={soundPreferences} onPreferences={setSoundPreferences} videoVolume={videoVolume} onVideoVolume={setVideoVolume} volumes={volumes} onVolumes={setVolumes} ambientMuted={muted} onAmbientMuted={setMuted} onPreview={cue => {void playCue(cue);}}/><span className="dock-divider"/><button className="dock-icon" aria-label={fullscreen ? c.footer.exitFullscreen : c.footer.fullscreen} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={20}/> : <Expand size={20}/>}</button></nav><SupportPopover open={supportOpen} onOpenChange={open => {setSupportOpen(open); if (open) {setPanel(null);setStatsOpen(false);setSoundOpen(false);}}} container={mainRef}/></footer>
    <div className="bottom-progress" style={{width:`${progress}%`}}/>
    {youtubeNeedsSound && videoOn && youtubeId && !youtubeBlocked && <button className="youtube-start" onClick={() => youtubeRef.current?.play()}><Volume2 size={18}/> {c.youtube.startSound}</button>}
    {youtubeBlocked && videoOn && <button className="youtube-start" onClick={() => {if (youtubeId) youtubeRef.current?.play(); else void videoRef.current?.play().catch(() => setYoutubeBlocked(true));setYoutubeBlocked(false);}}><Play size={18}/> {youtubeId ? c.youtube.startYoutube : c.youtube.startVideo}</button>}
    {notice && <div className="toast" role="status"><Leaf size={18}/>{notice}<button aria-label={c.notices.toastClose} onClick={()=>setNotice('')}><X size={16}/></button></div>}
  </main></GlassScene>;
}
