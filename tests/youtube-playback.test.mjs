import test from 'node:test';
import assert from 'node:assert/strict';
import { createYouTubePlayback } from '../app/youtube-playback.ts';

function setup(startMuted) {
  const calls = [];
  let state = -1;
  const playback = createYouTubePlayback({ setVolume: value => calls.push(['volume', value]), mute: () => calls.push('mute'), unMute: () => calls.push('unmute'), playVideo: () => calls.push('play'), getPlayerState: () => state }, { startMuted, volume: () => 50, onSoundRequired: value => calls.push(['sound-required', value]), onBlocked: () => calls.push('manual-play') });
  return { calls, playback, state: value => { state = value; } };
}

test('restored video starts muted while keeping the saved volume; one gesture enables sound', () => {
  const { calls, playback } = setup(true);
  playback.start();
  assert.deepEqual(calls, [['volume', 50], 'mute', ['sound-required', true], 'play']);
  calls.length = 0; playback.play();
  assert.deepEqual(calls, [['volume', 50], 'unmute', ['sound-required', false], 'play']);
});

test('rejected audible autoplay retries silently before requiring a manual click', () => {
  const { calls, playback } = setup(false);
  playback.start(); calls.length = 0; playback.blocked();
  assert.deepEqual(calls, [['volume', 50], 'mute', ['sound-required', true], 'play']);
  calls.length = 0; playback.blocked(); assert.deepEqual(calls, ['manual-play']);
});

test('startup watchdog leaves playing or buffering video alone', () => {
  const { calls, playback, state } = setup(true);
  state(3); playback.checkStartup(); state(1); playback.checkStartup();
  assert.deepEqual(calls, []);
  state(5); playback.checkStartup(); assert.deepEqual(calls, ['manual-play']);
});
