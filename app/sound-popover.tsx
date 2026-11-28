'use client';

import { useId, useRef, type RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { AudioLines, Bell, MousePointer2, Play, Volume2, VolumeX, X } from 'lucide-react';
import { soundList } from './sound-catalog';
import type { SoundCue, SoundPreferences } from './use-interface-sounds';

function VolumeRow({ label, value, onChange, description, preview }: { label: string; value: number; onChange: (value: number) => void; description?: string; preview?: () => void }) {
  const id = useId();
  const previous = useRef(value || 50);
  if (value > 0) previous.current = value;
  return <div className="mixer-row">
    <div className="mixer-label"><label htmlFor={id}>{label}<small>{description}</small></label>{preview && <button type="button" className="cue-preview" data-sound-preview aria-label={`${label} sesini dene`} onClick={preview}><Play size={13}/></button>}</div>
    <div className="mixer-slider"><button type="button" className="mixer-mute" aria-label={`${label} ${value ? 'sustur' : 'sesini aç'}`} aria-pressed={value === 0} onClick={() => onChange(value ? 0 : previous.current)}>{value ? <Volume2 size={16}/> : <VolumeX size={16}/>}</button><input id={id} aria-label={`${label} ses seviyesi`} type="range" min="0" max="100" value={value} onChange={event => onChange(Number(event.target.value))}/><output>{value}%</output></div>
  </div>;
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; container: RefObject<HTMLElement | null>; preferences: SoundPreferences; onPreferences: (preferences: SoundPreferences) => void; videoVolume: number; onVideoVolume: (volume: number) => void; volumes: Record<string, number>; onVolumes: (volumes: Record<string, number>) => void; ambientMuted: boolean; onAmbientMuted: (muted: boolean) => void; onPreview: (cue: SoundCue) => void };

export default function SoundPopover(props: Props) {
  const { preferences, onPreferences } = props;
  const set = (key: keyof SoundPreferences, value: number) => onPreferences({ ...preferences, [key]: value });
  return <Popover.Root open={props.open} onOpenChange={props.onOpenChange}>
    <Popover.Trigger className={`dock-icon ${props.open ? 'selected' : ''}`} aria-label="Tüm ses ayarları">{preferences.master ? <Volume2 size={18}/> : <VolumeX size={18}/>}</Popover.Trigger>
    <Popover.Portal container={props.container}>
      <Popover.Positioner className="sound-positioner" data-popup-positioner side="top" align="end" sideOffset={17} collisionPadding={12}>
        <Popover.Popup className="sound-popover glass" aria-label="Ses mikseri">
          <div className="sound-content">
            <div className="mixer-heading"><div><span className="eyebrow">ALANININ SESİ</span><Popover.Title>Ses mikseri</Popover.Title></div><Popover.Close className="icon-button" aria-label="Ses ayarlarını kapat"><X size={19}/></Popover.Close></div>
            <Popover.Description className="mixer-description">Her sesin seviyesini ayrı ayrı ayarla.</Popover.Description>
            <VolumeRow label="Ana ses" value={preferences.master} onChange={value => set('master', value)} description="Sitedeki tüm sesler"/>
            <div className="mixer-section"><AudioLines size={14}/><span>Atmosfer</span></div>
            <VolumeRow label="Video" value={props.videoVolume} onChange={props.onVideoVolume}/>
            <VolumeRow label="Ortam sesleri" value={props.ambientMuted ? 0 : preferences.ambient} onChange={value => { set('ambient', value); props.onAmbientMuted(value === 0); }}/>
            <details className="mixer-individual"><summary>Ortam seslerini ayrı ayarla</summary>{soundList.map(sound => <VolumeRow key={sound.id} label={sound.name} value={props.volumes[sound.id] || 0} onChange={value => { props.onVolumes({ ...props.volumes, [sound.id]: value }); props.onAmbientMuted(false); }}/>)}</details>
            <div className="mixer-section"><MousePointer2 size={14}/><span>Arayüz</span></div>
            <VolumeRow label="Tıklama" value={preferences.click} onChange={value => set('click', value)} preview={() => props.onPreview('click')}/>
            <div className="mixer-section"><Bell size={14}/><span>Bildirimler</span></div>
            <VolumeRow label="Odak süresi bitişi" value={preferences.focusEnd} onChange={value => set('focusEnd', value)} preview={() => props.onPreview('focusEnd')}/>
            <VolumeRow label="Mola bitişi" value={preferences.breakEnd} onChange={value => set('breakEnd', value)} preview={() => props.onPreview('breakEnd')}/>
            <p className="mixer-footnote">Tercihlerin bu tarayıcıda saklanır.</p>
          </div>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>;
}
