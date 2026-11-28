'use client';

import { useId, useRef, type RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { AudioLines, Bell, Play, Volume2, VolumeX, X } from 'lucide-react';
import { soundList } from './sound-catalog';
import { useLanguage } from './i18n';
import type { SoundCue, SoundPreferences } from './use-interface-sounds';

function VolumeRow({ label, value, onChange, description, preview }: { label: string; value: number; onChange: (value: number) => void; description?: string; preview?: () => void }) {
  const { c } = useLanguage();
  const id = useId();
  const previous = useRef(value || 50);
  if (value > 0) previous.current = value;
  return <div className="mixer-row">
    <div className="mixer-label"><label htmlFor={id}>{label}<small>{description}</small></label>{preview && <button type="button" className="cue-preview" data-sound-preview aria-label={c.mixer.preview(label)} onClick={preview}><Play size={13}/></button>}</div>
    <div className="mixer-slider"><button type="button" className="mixer-mute" aria-label={value ? c.mixer.mute(label) : c.mixer.unmute(label)} aria-pressed={value === 0} onClick={() => onChange(value ? 0 : previous.current)}>{value ? <Volume2 size={16}/> : <VolumeX size={16}/>}</button><input id={id} aria-label={c.mixer.volume(label)} type="range" min="0" max="100" value={value} onChange={event => onChange(Number(event.target.value))}/><output>{value}%</output></div>
  </div>;
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; container: RefObject<HTMLElement | null>; preferences: SoundPreferences; onPreferences: (preferences: SoundPreferences) => void; videoVolume: number; onVideoVolume: (volume: number) => void; volumes: Record<string, number>; onVolumes: (volumes: Record<string, number>) => void; ambientMuted: boolean; onAmbientMuted: (muted: boolean) => void; onPreview: (cue: SoundCue) => void };

export default function SoundPopover(props: Props) {
  const { preferences, onPreferences } = props;
  const { language, c } = useLanguage();
  const set = (key: keyof SoundPreferences, value: number) => onPreferences({ ...preferences, [key]: value });
  return <Popover.Root open={props.open} onOpenChange={props.onOpenChange}>
    <Popover.Trigger className={`dock-icon ${props.open ? 'selected' : ''}`} aria-label={c.mixer.trigger}>{preferences.master ? <Volume2 size={18}/> : <VolumeX size={18}/>}</Popover.Trigger>
    <Popover.Portal container={props.container}>
      <Popover.Positioner className="sound-positioner" data-popup-positioner side="top" align="end" sideOffset={17} collisionPadding={12}>
        <Popover.Popup className="sound-popover glass" aria-label={c.mixer.popup}>
          <div className="sound-content">
            <div className="mixer-heading"><div><span className="eyebrow">{c.mixer.eyebrow}</span><Popover.Title>{c.mixer.title}</Popover.Title></div><Popover.Close className="icon-button" aria-label={c.mixer.close}><X size={19}/></Popover.Close></div>
            <Popover.Description className="mixer-description">{c.mixer.description}</Popover.Description>
            <VolumeRow label={c.mixer.master} value={preferences.master} onChange={value => set('master', value)} description={c.mixer.masterDescription}/>
            <div className="mixer-section"><AudioLines size={14}/><span>{c.mixer.atmosphere}</span></div>
            <VolumeRow label={c.mixer.video} value={props.videoVolume} onChange={props.onVideoVolume}/>
            <VolumeRow label={c.mixer.ambient} value={props.ambientMuted ? 0 : preferences.ambient} onChange={value => { set('ambient', value); props.onAmbientMuted(value === 0); }}/>
            <details className="mixer-individual"><summary>{c.mixer.individual}</summary>{soundList.map(sound => <VolumeRow key={sound.id} label={sound.name[language]} value={props.volumes[sound.id] || 0} onChange={value => { props.onVolumes({ ...props.volumes, [sound.id]: value }); props.onAmbientMuted(false); }}/>)}</details>
            <div className="mixer-section"><Bell size={14}/><span>{c.mixer.notifications}</span></div>
            <VolumeRow label={c.mixer.focusEnd} value={preferences.focusEnd} onChange={value => set('focusEnd', value)} preview={() => props.onPreview('focusEnd')}/>
            <VolumeRow label={c.mixer.breakEnd} value={preferences.breakEnd} onChange={value => set('breakEnd', value)} preview={() => props.onPreview('breakEnd')}/>
            <p className="mixer-footnote">{c.mixer.footnote}</p>
          </div>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>;
}
