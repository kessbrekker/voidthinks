export type Mode = 'focus' | 'short' | 'long';

export function nextSession(mode: Mode, completedFocusSessions: number, durations: Record<Mode, number>) {
  const sessions = completedFocusSessions + (mode === 'focus' ? 1 : 0);
  const nextMode: Mode = mode === 'focus' ? (sessions % 4 === 0 ? 'long' : 'short') : 'focus';
  return { mode: nextMode, remaining: durations[nextMode] * 60, sessions, running: false as const };
}
