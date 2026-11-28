import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleCommunity, youtubeId } from '../community-api.mjs';

// Run the actual schema, triggers and prepared queries against SQLite, as D1 does.
function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_community.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(sql) {
      let params = [];
      const query = {
        bind(...values) { params = values; return query; },
        async first() { return sqlite.prepare(sql).get(...params) || null; },
        async all() { return { results: sqlite.prepare(sql).all(...params) }; },
        async run() { const result = sqlite.prepare(sql).run(...params); return { results: [], meta: { changes: result.changes } }; },
        sql, get params() { return params; },
      };
      return query;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(query => {
          const statement = sqlite.prepare(query.sql);
          if (/^SELECT/i.test(query.sql)) return { results: statement.all(...query.params) };
          return { results: [], meta: { changes: statement.run(...query.params).changes } };
        });
        sqlite.exec('COMMIT'); return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  const metadata = async id => ({ title: `Scene ${id}`, author: 'Channel', duration: 3600, maxQuality: '2160p' });
  const client = (ip = '192.0.2.1') => {
    let cookie = '';
    return async (method = 'GET', path = '', body, extraHeaders = {}) => {
      const response = await handleCommunity(new Request(`https://void.netherite.me/api/community/videos${path}`, {
        method, headers: { Cookie: cookie, Origin: 'https://void.netherite.me', 'CF-Connecting-IP': ip, 'Content-Type': 'application/json', ...extraHeaders },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }), { COMMUNITY_DB: db }, { waitUntil(promise) { void promise; } }, metadata);
      if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
      return { status: response.status, headers: response.headers, data: await response.json() };
    };
  };
  return { sqlite, db, client };
}
const a = 'JI70V6UoC50', b = 'JjToGuznonE';
const link = id => `https://www.youtube.com/watch?v=${id}`;

test('canonical YouTube links only; no foreign hosts, protocols or malformed IDs', () => {
  for (const url of [link(a), `https://youtu.be/${a}?t=20`, `https://m.youtube.com/shorts/${a}`, `https://youtube-nocookie.com/embed/${a}`]) assert.equal(youtubeId(url), a);
  for (const url of ['javascript:alert(1)', `https://youtube.com.evil.test/watch?v=${a}`, `http://youtu.be/${a}`, 'https://youtube.com/watch?v=abc', null]) assert.equal(youtubeId(url), null);
});

test('shared list, canonical deduplication, metadata and per-browser votes', async () => {
  const { client } = fixture(); const alice = client(), bob = client('192.0.2.2');
  const initial = await alice(); assert.deepEqual(initial.data, { videos: [], hasMore: false });
  assert.match(initial.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  let response = await alice('POST', '', { url: link(a) }); assert.equal(response.status, 201); assert.equal(response.data.video.duration, 3600);
  response = await alice('POST', '', { url: `https://youtu.be/${a}` }); assert.equal(response.status, 200); assert.equal(response.data.existing, true);
  await alice('POST', '', { url: link(b) }); await bob();
  response = await alice('PUT', `/${b}/vote`, { value: 1 }); assert.equal(response.data.video.likes, 1);
  response = await alice('PUT', `/${b}/vote`, { value: 1 }); assert.equal(response.data.video.likes, 1);
  assert.equal((await bob()).data.videos[0].id, b);
  assert.equal((await bob()).data.videos[0].vote, 0);
  response = await bob('PUT', `/${b}/vote`, { value: -1 }); assert.equal(response.data.video.flagged, false);
  response = await alice('PUT', `/${b}/vote`, { value: -1 }); assert.equal(response.data.video.likes, 0); assert.equal(response.data.video.flags, 2); assert.equal(response.data.video.flagged, true);
  response = await alice('PUT', `/${b}/vote`, { value: 0 }); assert.equal(response.data.video.flags, 1);
  response = await alice('PUT', `/${b}/vote`, { value: 0 }); assert.equal(response.data.video.flags, 1);
  response = await bob('PUT', `/${b}/vote`, { value: 0 }); assert.equal(response.data.video.flags, 0); assert.equal(response.data.video.flagged, false);
  assert.equal((await alice()).data.videos.length, 2);
});

test('reject invalid inputs, unsigned or tampered sessions, foreign origins and excess submissions', async () => {
  const { client } = fixture(); const alice = client();
  assert.equal((await alice('POST', '', { url: link(a) })).status, 401);
  await alice();
  assert.equal((await alice('POST', '', { url: link(a) }, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await alice('POST', '', { url: link(a) }, { Cookie: '__Host-void-community=00000000-0000-0000-0000-000000000000.' + '0'.repeat(64) })).status, 401);
  assert.equal((await alice('POST', '', { url: "https://evil.test/'; DROP TABLE community_videos;--" })).status, 400);
  assert.equal((await alice('POST', '', { url: link(a) })).status, 201);
  assert.equal((await alice('PUT', `/${a}/vote`, { value: 5 })).status, 400);
  assert.equal((await alice('PUT', `/${b}/vote`, { value: 1 })).status, 404);
  for (let i = 0; i < 4; i++) assert.equal((await alice('POST', '', { url: link(a) })).status, 200);
  assert.equal((await alice('POST', '', { url: link(a) })).status, 429);
});

test('pagination, sort order, vote rate limit and missing binding', async () => {
  const { client, db } = fixture();
  for (let i = 0; i < 27; i++) await db.prepare('INSERT INTO community_videos(id,title) VALUES(?,?)').bind(`id${String(i).padStart(9, '0')}`, 'Scene').run();
  const alice = client();
  const first = await alice(); assert.equal(first.data.videos.length, 24); assert.equal(first.data.hasMore, true);
  const second = await alice('GET', '?offset=24'); assert.equal(second.data.videos.length, 3); assert.equal(second.data.hasMore, false);
  const id = second.data.videos[0].id;
  for (let i = 0; i < 60; i++) assert.equal((await alice('PUT', `/${id}/vote`, { value: 1 })).status, 200);
  assert.equal((await alice('PUT', `/${id}/vote`, { value: 1 })).status, 429);
  assert.equal((await alice()).data.videos[0].id, id);
  assert.equal((await alice()).data.videos[0].likes, 1);
  const missing = await handleCommunity(new Request('https://void.netherite.me/api/community/videos'), {}, {}, () => {});
  assert.equal(missing.status, 503);
});
