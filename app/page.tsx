'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GlassScene } from 'glassy-liquid/react';
import GlassEffects from './glass-effects';
import { AudioLines, Check, ChevronRight, CloudRain, Expand, Flame, Info, Leaf, Minimize2, Mountain, Pause, Play, RotateCcw, Settings2, SkipForward, Sparkles, Volume2, VolumeX, Waves, X } from 'lucide-react';

type Mode = 'focus' | 'short' | 'long';
type Settings = { focus: number; short: number; long: number; autoFullscreen: boolean };
type Stats = { total: number; sessions: number; days: Record<string, number> };
const defaults: Settings = { focus: 25, short: 5, long: 15, autoFullscreen: false };
const scenes = [
  { name: 'Dağların arasında', tag: 'DOĞANIN RİTMİNDE', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=85', video: 'https://videos.pexels.com/video-files/6981411/6981411-hd_1920_1080_25fps.mp4', icon: Mountain },
  { name: 'Ormanın sessizliği', tag: 'BİRAZ YAVAŞLA', image: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2560&q=85', video: 'https://videos.pexels.com/video-files/6981411/6981411-hd_1920_1080_25fps.mp4', icon: Leaf },
  { name: 'Kıyıda bir an', tag: 'ZİHNİNE YER AÇ', image: 'https://images.unsplash.com/photo-1471922694854-ff1b63b20054?auto=format&fit=crop&w=2560&q=85', video: 'https://videos.pexels.com/video-files/1409899/1409899-hd_1920_1080_25fps.mp4', icon: Waves },
];
const soundList = [{ id: 'rain', name: 'Yağmur', detail: 'Pencerenin ötesinde', icon: CloudRain }, { id: 'brown', name: 'Kahverengi gürültü', detail: 'Düşüncelere sakin bir zemin', icon: AudioLines }, { id: 'fire', name: 'Şömine', detail: 'Sıcak, yumuşak çıtırtılar', icon: Flame }, { id: 'waves', name: 'Dalgalar', detail: 'Kıyıya vuran bir nefes', icon: Waves }];
const dayKey = () => new Date().toLocaleDateString('en-CA');
const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const duration = (seconds: number) => `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds % 3600 / 60)} dk`;

export default function Home() {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [mode, setMode] = useState<Mode>('focus');
  const [remaining, setRemaining] = useState(1500);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [stats, setStats] = useState<Stats>({ total: 0, sessions: 0, days: {} });
  const [panel, setPanel] = useState<'sounds' | 'scenes' | 'settings' | null>(null);
  const [scene, setScene] = useState(0);
  const [videoOn, setVideoOn] = useState(false);
  const [videoVolume, setVideoVolume] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const [customVideo, setCustomVideo] = useState('');
  const [videoDraft, setVideoDraft] = useState('');
  const [volumes, setVolumes] = useState<Record<string, number>>({ rain: 0, brown: 0, fire: 0, waves: 0 });
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [task, setTask] = useState('');
  const [clock, setClock] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const deadline = useRef(0);
  const completed = useRef(false);
  const lastTick = useRef(0);
  const fractional = useRef(0);
  const context = useRef<AudioContext | null>(null);
  const audioNodes = useRef<Record<string, { source: AudioBufferSourceNode; gain: GainNode }>>({});
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('void.v1') || 'null');
      if (saved) {
        const valid = { ...defaults, ...saved.settings };
        (['focus', 'short', 'long'] as Mode[]).forEach(k => valid[k] = Math.min(180, Math.max(1, Number(valid[k]) || defaults[k])));
        setSettings(valid); setRemaining(valid.focus * 60);
        if (saved.stats?.days && Number.isFinite(saved.stats.total)) setStats(saved.stats);
        setScene(Math.max(0, Math.min(2, Number(saved.scene) || 0)));
        setTask(typeof saved.task === 'string' ? saved.task : '');
        if (saved.volumes) setVolumes(saved.volumes);
        // Never start sound or video automatically after a reload.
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
    if (ready) try { localStorage.setItem('void.v1', JSON.stringify({ settings, stats, scene, volumes, task })); } catch { /* Private mode can block storage. */ }
  }, [settings, stats, scene, volumes, task, ready]);

  const chime = useCallback(() => {
    const ctx = context.current;
    if (!ctx || ctx.state !== 'running') return;
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, ctx.currentTime + i * .18);
      gain.gain.linearRampToValueAtTime(.1, ctx.currentTime + i * .18 + .02);
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + i * .18 + 1.3);
      osc.connect(gain).connect(ctx.destination); osc.start(ctx.currentTime + i * .18); osc.stop(ctx.currentTime + i * .18 + 1.4);
    });
  }, []);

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
        setRunning(false); chime();
        if (sessionMode === 'focus') {
          setStats(s => ({ ...s, sessions: s.sessions + 1 }));
          setNotice('Güzel bir odak seansıydı. Şimdi biraz nefes al.');
        } else setNotice('Molan bitti. Hazır olduğunda yeniden başlayabilirsin.');
      }
    };
    const timer = setInterval(() => tick(), 200);
    const visibility = () => tick(); document.addEventListener('visibilitychange', visibility);
    return () => { clearInterval(timer); tick(false); document.removeEventListener('visibilitychange', visibility); };
  }, [running, chime]);

  useEffect(() => { document.title = running ? `${formatTime(remaining)} · ${mode === 'focus' ? 'Odaklan' : 'Mola'} — void` : 'void — Kendine bir alan aç.'; }, [remaining, running, mode]);
  useEffect(() => { if (!notice) return; const timeout = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timeout); }, [notice]);
  useEffect(() => {
    if (videoRef.current) { videoRef.current.volume = videoVolume / 100; videoRef.current.muted = videoVolume === 0; }
  }, [videoVolume, videoOn, scene, customVideo]);

  const initAudio = useCallback(async () => {
    try { if (!context.current) context.current = new AudioContext(); await context.current.resume(); }
    catch { setNotice('Bu tarayıcı ses oynatmayı desteklemiyor.'); }
  }, []);

  useEffect(() => {
    const ctx = context.current;
    if (!ctx) return;
    soundList.forEach(({ id }) => {
      const volume = muted ? 0 : (volumes[id] || 0) / 100;
      if (volume > 0 && !audioNodes.current[id]) {
        const buffer = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
          const data = buffer.getChannelData(channel); let brown = 0;
          for (let i = 0; i < data.length; i++) {
            const white = Math.random() * 2 - 1;
            brown = (brown + .02 * white) / 1.02;
            const t = i / ctx.sampleRate;
            data[i] = id === 'brown' ? brown * 3.5 : id === 'rain' ? white * .28 + brown : id === 'waves' ? brown * 3 * (.45 + .35 * Math.cos(2 * Math.PI * t / 8)) : brown * 2 + (Math.random() > .9995 ? white * .5 : 0);
          }
        }
        const source = ctx.createBufferSource(); const gain = ctx.createGain(); gain.gain.value = 0;
        source.buffer = buffer; source.loop = true; source.connect(gain).connect(ctx.destination); source.start();
        audioNodes.current[id] = { source, gain };
      }
      audioNodes.current[id]?.gain.gain.setTargetAtTime(volume * .65, ctx.currentTime, .12);
    });
  }, [volumes, muted]);
  useEffect(() => () => { void context.current?.close(); }, []);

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
      if (e.key === 'Escape') { setPanel(null); setStatsOpen(false); }
      if (e.key.toLowerCase() === 'f') void toggleFullscreen();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [toggleTimer, toggleFullscreen]);
  const activeSounds = Object.values(volumes).filter(v => v > 0).length;
  const currentScene = scenes[scene];
  const progress = Math.min(100, Math.max(0, (1 - remaining / (settings[mode] * 60)) * 100));

  return <GlassScene className="glass-scene" backdrop={videoOn ? '.background-video' : '.landscape'}><main className={`space ${running ? 'is-running' : ''}`}>
    <GlassEffects />
    <img className="landscape" src={currentScene.image} crossOrigin="anonymous" alt="" />
    {videoOn && <video key={`${scene}-${customVideo}`} ref={videoRef} className="background-video" src={customVideo || currentScene.video} crossOrigin={customVideo ? undefined : 'anonymous'} autoPlay loop playsInline muted={videoVolume === 0} onError={() => { setVideoError(true); setVideoOn(false); setNotice('Video yüklenemedi. Manzara fotoğrafı ile devam ediliyor.'); }} />}
    <div className="shade" /><div className="grain" />
    <header className="topbar">
      <a className="wordmark" href="/" aria-label="void ana sayfa">void<span>®</span></a>
      <div className="top-center"><span className="tiny-spark">✦</span> Kendine bir alan aç.</div>
      <div className="top-actions"><span className="local-clock">{clock}</span><div className="stats-wrap" onMouseEnter={() => setStatsOpen(true)} onMouseLeave={() => setStatsOpen(false)}>
        <button className={`icon-button glass ${statsOpen ? 'selected' : ''}`} aria-label="Çalışma istatistikleri" aria-expanded={statsOpen} onFocus={() => setStatsOpen(true)} onBlur={e => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setStatsOpen(false); }} onClick={() => setStatsOpen(true)}><Info size={19}/></button>
        {statsOpen && <div className="stats-pop glass" role="region" aria-label="Çalışma istatistikleri"><span className="eyebrow">KÜÇÜK ADIMLAR, GÜZEL İLERLEME</span><h3>Senin ritmin</h3><div className="stat-main">{duration(stats.total)}<span>toplam odak süresi</span></div><div className="stat-bottom"><div><b>{Math.floor((stats.days[dayKey()] || 0) / 60)} dk</b><span>bugün</span></div><div><b>{stats.sessions}</b><span>tamamlanan seans</span></div></div><p>Bu tarayıcıda, sadece sana özel.</p></div>}
      </div><button className={`icon-button glass ${panel === 'settings' ? 'selected' : ''}`} aria-label="Sayaç ayarları" onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><Settings2 size={19}/></button></div>
    </header>

    <section className="focus-area" aria-label="Pomodoro sayacı">
      <div className="session-label"><span className={running ? 'live-dot' : 'quiet-dot'} />{running ? mode === 'focus' ? 'ŞİMDİ SADECE BU ANA ODAKLAN' : 'BİRAZ NEFES AL' : 'ACELE ETME. SADECE BAŞLA.'}</div>
      <div className="mode-tabs glass" role="tablist" aria-label="Seans türü">{([['focus','Odaklan'],['short','Kısa mola'],['long','Uzun mola']] as [Mode,string][]).map(([id,label]) => <button key={id} role="tab" aria-selected={mode === id} className={mode === id ? 'active' : ''} onClick={() => selectMode(id)}>{label}</button>)}</div>
      <h1 className="timer" aria-label={`Kalan süre ${formatTime(remaining)}`}><span>{formatTime(remaining).split(':')[0]}</span><span className="colon">:</span><span>{formatTime(remaining).split(':')[1]}</span></h1>
      <div className="timer-caption">{mode === 'focus' ? 'Bir seferde, bir küçük adım.' : 'Dinlenmek de yolun bir parçası.'}</div>
      <div className="timer-actions"><button className="round-button glass" aria-label="Sayacı sıfırla" onClick={() => { setRunning(false); setRemaining(settings[mode] * 60); }}><RotateCcw size={19}/></button><button className="start-button" onClick={toggleTimer}>{running ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}{running ? 'Duraklat' : remaining === settings[mode]*60 ? 'Odaklanmaya başla' : remaining === 0 ? 'Yeniden başla' : 'Devam et'}</button><button className="round-button glass" aria-label="Sonraki seansa geç" onClick={() => selectMode(mode === 'focus' ? ((stats.sessions > 0 && stats.sessions % 4 === 0) ? 'long' : 'short') : 'focus')}><SkipForward size={19}/></button></div>
      <div className="session-progress" aria-label={`${stats.sessions} seans tamamlandı`}><div className="session-dots">{[0,1,2,3].map(i => <span className={i < stats.sessions % 4 ? 'complete' : ''} key={i}/>)}</div><span>{stats.sessions % 4 + 1}. seans <span className="separator">/</span> {settings.focus} dk odak</span></div>
      <div className="task-entry"><span>↳</span><input aria-label="Bu seansta neye odaklanacaksın?" placeholder="Bu seansta neye odaklanacaksın?" value={task} maxLength={120} onChange={e => setTask(e.target.value)}/></div>
    </section>

    {panel && <><button className="panel-dismiss" aria-label="Paneli kapat" onClick={() => setPanel(null)}/><section className={`control-panel glass panel-${panel}`} role="dialog" aria-label={panel === 'settings' ? 'Sayaç ayarları' : panel === 'sounds' ? 'Ortam sesleri' : 'Manzaralar'} onKeyDown={e => { if (e.key === 'Escape') setPanel(null); }}><div className="panel-heading"><div><span className="eyebrow">ALANINI KİŞİSELLEŞTİR</span><h2>{panel === 'sounds' ? 'Biraz atmosfer.' : panel === 'scenes' ? 'Nerede olmak istersin?' : 'Kendi ritmini bul.'}</h2></div><button className="icon-button" aria-label="Paneli kapat" onClick={() => setPanel(null)}><X size={20}/></button></div>
      {panel === 'sounds' && <><p className="panel-description">Sesleri karıştır, kendine ait bir sakinlik yarat.</p>{soundList.map(({id,name,detail,icon:Icon}) => <div className="sound-row" key={id}><button className={`sound-icon ${volumes[id] > 0 && !muted ? 'enabled' : ''}`} aria-label={`${name} ${volumes[id] > 0 ? 'kapat' : 'aç'}`} aria-pressed={volumes[id] > 0 && !muted} onClick={async () => { await initAudio(); setMuted(false); setVolumes(v => ({ ...v, [id]: v[id] > 0 ? 0 : 45 })); }}><Icon size={21}/></button><div className="sound-name"><b>{name}</b><span>{detail}</span></div><input type="range" aria-label={`${name} ses seviyesi`} min="0" max="100" value={volumes[id]} onChange={async e => { const value = Number(e.target.value); await initAudio(); setMuted(false); setVolumes(v => ({...v,[id]:value})); }}/><span className="volume-value">{volumes[id]}%</span></div>)}<div className="panel-footnote"><AudioLines size={14}/> Cihazında üretilir. Sesler için internet gerekmez.</div></>}
      {panel === 'settings' && <><p className="panel-description">Daha iyi çalışmak için sana iyi gelen süreyi seç.</p><div className="duration-fields">{([['focus','Odaklan'],['short','Kısa mola'],['long','Uzun mola']] as [Mode,string][]).map(([id,label]) => <label key={id}>{label}<div><input type="number" min="1" max="180" value={settings[id]} onChange={e => { const value = Math.min(180,Math.max(1,Number(e.target.value)||1)); setSettings(s => ({...s,[id]:value})); if (mode === id) { setRunning(false); setRemaining(value*60); } }}/><span>dk</span></div></label>)}</div><div className="setting-row"><div><b>Başlarken tam ekran</b><p>Odak seansında dünyayı biraz sessize al.</p></div><button className={`switch ${settings.autoFullscreen ? 'on' : ''}`} role="switch" aria-checked={settings.autoFullscreen} aria-label="Başlarken otomatik tam ekran" onClick={() => setSettings(s => ({...s,autoFullscreen:!s.autoFullscreen}))}><span/></button></div><div className="keyboard-hints"><span><kbd>space</kbd> başlat / duraklat</span><span><kbd>F</kbd> tam ekran</span></div><p className="panel-footnote">Tercihlerin ve istatistiklerin bu tarayıcıda saklanır.</p></>}
      {panel === 'scenes' && <><div className="scene-grid">{scenes.map((s,i) => <button key={s.name} className={`scene-card ${scene === i ? 'chosen' : ''}`} onClick={() => {setScene(i);setCustomVideo('');setVideoError(false);}}><img src={s.image.replace('w=2560','w=480')} alt=""/><span>{s.name}</span>{scene === i && <Check size={16}/>}</button>)}</div><div className="setting-row"><div><b>Hareketli manzara</b><p>{videoError ? 'Video yüklenemedi; fotoğraf gösteriliyor.' : 'Yavaşla. Manzaranın akışına bırak.'}</p></div><button className={`switch ${videoOn ? 'on' : ''}`} role="switch" aria-checked={videoOn} aria-label="Arka plan videosu" onClick={() => {setVideoError(false);setVideoOn(v=>!v);}}><span/></button></div><div className="video-volume"><button className="icon-button" aria-label={videoVolume ? 'Video sesini kapat' : 'Video sesini aç'} onClick={() => setVideoVolume(v=>v ? 0 : 40)}>{videoVolume ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button><span>Video sesi</span><input aria-label="Video ses seviyesi" type="range" min="0" max="100" value={videoVolume} onChange={e=>setVideoVolume(Number(e.target.value))}/><span>{videoVolume}%</span></div><form className="custom-video" onSubmit={e => {e.preventDefault();try { const url = new URL(videoDraft); if(url.protocol !== 'https:') throw new Error(); setCustomVideo(url.href);setVideoError(false);setVideoOn(true); } catch {setNotice('Doğrudan bir HTTPS video bağlantısı gir (.mp4 veya .webm).');}}}><input type="url" aria-label="Kendi video bağlantın" placeholder="Kendi video bağlantın (.mp4 / .webm)" value={videoDraft} onChange={e=>setVideoDraft(e.target.value)} required/><button aria-label="Videoyu uygula"><ChevronRight size={20}/></button></form><p className="panel-footnote">Video sesi, kaydın kendi ses kanalını kullanır.</p></>}
    </section></>}

    <footer className="bottom-area"><div className="scene-caption"><span className="scene-marker"><currentScene.icon size={18}/></span><div><span className="eyebrow">{currentScene.tag}</span><button onClick={()=>setPanel(panel==='scenes'?null:'scenes')}>{currentScene.name}<ChevronRight size={14}/></button></div></div><nav className="dock glass" aria-label="Alan kontrolleri"><button className={panel === 'scenes' ? 'selected' : ''} onClick={() => setPanel(panel === 'scenes' ? null : 'scenes')}><Mountain size={20}/><span>Manzaralar</span></button><span className="dock-divider"/><button className={panel === 'sounds' ? 'selected' : ''} onClick={() => setPanel(panel === 'sounds' ? null : 'sounds')}><AudioLines size={20}/><span>Ortam sesleri</span>{activeSounds > 0 && !muted && <span className="sound-count">{activeSounds}</span>}</button><button className="dock-icon" aria-label={muted ? 'Ortam seslerini aç' : 'Ortam seslerini sustur'} onClick={async()=>{await initAudio();setMuted(v=>!v);}}>{muted || !activeSounds ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button><span className="dock-divider"/><button className="dock-icon" aria-label={fullscreen ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={20}/> : <Expand size={20}/>}</button></nav><div className="bottom-note"><Sparkles size={14}/><span>Az şey. Tam odak.</span></div></footer>
    <div className="bottom-progress" style={{width:`${progress}%`}}/>
    {notice && <div className="toast" role="status"><Leaf size={18}/>{notice}<button aria-label="Bildirimi kapat" onClick={()=>setNotice('')}><X size={16}/></button></div>}
  </main></GlassScene>;
}
