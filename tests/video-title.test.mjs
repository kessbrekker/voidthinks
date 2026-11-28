import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { readTitle, readPlayer, readMetadata, readApiMetadata } from '../worker.mjs';

test('YouTube metadata and iframe-only responses provide readable titles', () => {
  assert.equal(readTitle({ title: 'Rain &amp; forest' }), 'Rain & forest');
  assert.equal(readTitle({ html: '<iframe title="lofi hip hop radio 📚 beats to relax/study to"></iframe>' }), 'lofi hip hop radio 📚 beats to relax/study to');
  assert.equal(readTitle({}), null);
});

test('extracts structured metadata without guessing missing qualities or live duration', () => {
  const player = {
    videoDetails: { title: 'Forest {stream} "4K"', author: 'Nature channel', lengthSeconds: '42600' },
    streamingData: { adaptiveFormats: [{ qualityLabel: '720p' }, { qualityLabel: '2160p60' }, { qualityLabel: '1080p' }] },
  };
  assert.deepEqual(readPlayer(`<script>var ytInitialPlayerResponse = ${JSON.stringify(player)}; var other = {};</script>`), player);
  assert.deepEqual(readMetadata({}, player), { title: 'Forest {stream} "4K"', author: 'Nature channel', duration: 42600, live: false, maxQuality: '2160p60' });
  assert.deepEqual(readMetadata({ title: 'Rain', author_name: 'Rain channel' }, {}), { title: 'Rain', author: 'Rain channel', duration: null, live: false, maxQuality: null });
  assert.equal(readMetadata({}, { ...player, videoDetails: { ...player.videoDetails, isLive: true } }).live, true);
});

test('only accepts video IDs and forwards assets without fetching metadata', async () => {
  const env = { ASSETS: { fetch: () => new Response('asset') } };
  assert.equal((await worker.fetch(new Request('https://void.netherite.me/api/youtube-title?id=https://example.com'), env, {})).status, 400);
  assert.equal((await worker.fetch(new Request('https://void.netherite.me/api/youtube-title?id=JI70V6UoC50', { method: 'POST' }), env, {})).status, 405);
  assert.equal(await (await worker.fetch(new Request('https://void.netherite.me/'), env, {})).text(), 'asset');
});

test('Data API durations support long videos without claiming a maximum quality', () => {
  assert.deepEqual(readApiMetadata({ snippet: { title: 'Forest', channelTitle: 'Channel', liveBroadcastContent: 'none' }, contentDetails: { duration: 'PT3H' } }), { title: 'Forest', author: 'Channel', duration: 10800, live: false });
  assert.equal(readApiMetadata({ contentDetails: { duration: 'P1DT2H3M4S' } }).duration, 93784);
});
