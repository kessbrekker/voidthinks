'use client';

import { useCallback, useEffect, useRef } from 'react';

export type SoundPreferences = { master: number; ambient: number; focusEnd: number; breakEnd: number };
export type SoundCue = 'focusEnd' | 'breakEnd';
export const defaultSoundPreferences: SoundPreferences = { master: 100, ambient: 70, focusEnd: 60, breakEnd: 60 };

export function useInterfaceSounds(preferences: SoundPreferences) {
  const latest = useRef(preferences); latest.current = preferences;
  const context = useRef<AudioContext | null>(null);
  const unlock = useCallback(async () => {
    try {
      if (!context.current || context.current.state === 'closed') context.current = new AudioContext();
      if (context.current.state === 'suspended') await context.current.resume();
      return context.current;
    } catch { return null; }
  }, []);

  const play = useCallback(async (cue: SoundCue) => {
    const volume = latest.current.master / 100 * latest.current[cue] / 100;
    if (!volume) return;
    const ctx = await unlock();
    if (!ctx || ctx.state !== 'running') return;
    const frequencies = cue === 'focusEnd' ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
    frequencies.forEach((frequency, index) => {
      const start = ctx.currentTime + index * .16;
      const length = .85;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.linearRampToValueAtTime(volume * .17, start + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start); oscillator.stop(start + length + .02);
    });
  }, [unlock]);

  useEffect(() => () => { void context.current?.close(); }, []);
  return { unlock, play };
}
