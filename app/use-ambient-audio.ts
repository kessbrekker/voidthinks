'use client';

import { useEffect, useRef, useState } from 'react';
import type { Howl } from 'howler';
import { soundList } from './sound-catalog';
import { useLanguage } from './i18n';

export function useAmbientAudio(volumes: Record<string, number>, muted: boolean, onError: (message: string) => void, globalGain = 1) {
  const [states, setStates] = useState<Record<string, 'loading' | 'playing' | 'paused' | 'error'>>({});
  const players = useRef(new Map<string, Howl>());
  const { language, c } = useLanguage();
  const latest = useRef({ volumes, muted, onError, globalGain, c, language });
  latest.current = { volumes, muted, onError, globalGain, c, language };
  const update = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    const stops = new Map<string, ReturnType<typeof setTimeout>>();
    void import('howler').then(({ Howl }) => {
      if (cancelled) return;
      update.current = () => {
        const state = latest.current;
        const count = soundList.filter(s => (state.volumes[s.id] || 0) > 0).length;
        soundList.forEach(sound => {
          const target = state.muted ? 0 : Math.max(0, Math.min(100, state.volumes[sound.id] || 0)) / 100 * .5 / Math.sqrt(Math.max(1, count)) * state.globalGain;
          let player = players.current.get(sound.id);
          if (!player && target > 0) {
            setStates(s => ({ ...s, [sound.id]: 'loading' }));
            player = new Howl({
              src: [`/audio/${sound.file}.ogg`, `/audio/${sound.file}.mp3`],
              loop: true, volume: 0, preload: true,
              onloaderror: () => {
                if (cancelled) return;
                setStates(s => ({ ...s, [sound.id]: 'error' }));
                latest.current.onError(latest.current.c.audio.loadFailed(sound.name[latest.current.language]));
                const failed = players.current.get(sound.id);
                failed?.unload(); players.current.delete(sound.id);
              },
              onplayerror: () => {
                if (cancelled) return;
                latest.current.onError(latest.current.c.audio.playBlocked);
                players.current.get(sound.id)?.once('unlock', () => update.current());
              },
              onplay: () => { if (!cancelled) setStates(s => ({ ...s, [sound.id]: 'playing' })); },
              onpause: () => { if (!cancelled) setStates(s => ({ ...s, [sound.id]: 'paused' })); },
            });
            players.current.set(sound.id, player);
          }
          if (!player) return;
          const stop = stops.get(sound.id);
          if (stop) { clearTimeout(stop); stops.delete(sound.id); }
          if (target > 0) {
            if (!player.playing()) player.play();
            player.fade(player.volume(), target, 180);
          } else {
            player.fade(player.volume(), 0, 180);
            stops.set(sound.id, setTimeout(() => { player?.pause(); stops.delete(sound.id); }, 200));
          }
        });
      };
      update.current();
    }).catch(() => { if (!cancelled) latest.current.onError(latest.current.c.audio.engineFailed); });
    return () => {
      cancelled = true; update.current = () => {};
      stops.forEach(clearTimeout);
      players.current.forEach(player => player.unload());
      players.current.clear();
    };
  }, []);

  useEffect(() => { update.current(); }, [volumes, muted, globalGain]);
  return states;
}
