import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSession } from '../app/pomodoro.ts';

const durations = { focus: 25, short: 5, long: 15 };

test('two full cycles: three short breaks then a long break, always waiting for the user', () => {
  let sessions = 0;
  for (let focus = 1; focus <= 8; focus++) {
    const pause = nextSession('focus', sessions, durations);
    assert.deepEqual(pause, {
      mode: focus % 4 === 0 ? 'long' : 'short',
      remaining: (focus % 4 === 0 ? 15 : 5) * 60,
      sessions: focus, running: false,
    });
    const resume = nextSession(pause.mode, pause.sessions, durations);
    assert.deepEqual(resume, { mode: 'focus', remaining: 1500, sessions: focus, running: false });
    sessions = resume.sessions;
  }
});

test('uses configured durations and a persisted completion count', () => {
  const custom = { focus: 40, short: 8, long: 20 };
  assert.equal(nextSession('focus', 6, custom).remaining, 480);
  assert.deepEqual(nextSession('focus', 7, custom), { mode: 'long', remaining: 1200, sessions: 8, running: false });
  assert.equal(nextSession('long', 8, custom).remaining, 2400);
});
