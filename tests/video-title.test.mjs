import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { readTitle } from '../worker.mjs';

test('YouTube metadata and iframe-only responses provide readable titles', () => {
  assert.equal(readTitle({ title: 'Rain &amp; forest' }), 'Rain & forest');
  assert.equal(readTitle({ html: '<iframe title="lofi hip hop radio 📚 beats to relax/study to"></iframe>' }), 'lofi hip hop radio 📚 beats to relax/study to');
  assert.equal(readTitle({}), null);
});

test('only accepts video IDs and forwards assets without fetching metadata', async () => {
  const env = { ASSETS: { fetch: () => new Response('asset') } };
  assert.equal((await worker.fetch(new Request('https://void.netherite.me/api/youtube-title?id=https://example.com'), env, {})).status, 400);
  assert.equal((await worker.fetch(new Request('https://void.netherite.me/api/youtube-title?id=JI70V6UoC50', { method: 'POST' }), env, {})).status, 405);
  assert.equal(await (await worker.fetch(new Request('https://void.netherite.me/'), env, {})).text(), 'asset');
});
