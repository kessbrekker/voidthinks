const cookieName = '__Host-void-community';
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const encoder = new TextEncoder();

class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

export function youtubeId(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    let id = null;
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const [, kind, pathId] = url.pathname.split('/');
      id = url.searchParams.get('v') || (['embed', 'shorts', 'live'].includes(kind) ? pathId : null);
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export function publicVideo(row) {
  return { id: row.id, title: row.title, author: row.author, duration: row.duration, maxQuality: row.max_quality, live: Boolean(row.live), likes: row.likes, flags: row.flags, vote: row.vote || 0, flagged: row.flags > row.likes, createdAt: row.created_at };
}

async function jsonBody(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) throw new ApiError('invalid_body', 415);
  if (!request.body) throw new ApiError('invalid_body', 400);
  const reader = request.body.getReader();
  let bytes = 0, text = '';
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 2048) throw new ApiError('invalid_body', 413);
      text += decoder.decode(value, { stream: true });
    }
    try { return JSON.parse(text); } catch { throw new ApiError('invalid_body', 400); }
  } finally { await reader.cancel(); }
}

async function signingKey(db) {
  let row = await db.prepare("SELECT value FROM community_config WHERE key = 'vote_secret'").first();
  if (!row) {
    const secret = crypto.randomUUID() + crypto.randomUUID();
    await db.prepare("INSERT OR IGNORE INTO community_config(key,value) VALUES('vote_secret',?)").bind(secret).run();
    row = await db.prepare("SELECT value FROM community_config WHERE key = 'vote_secret'").first();
  }
  return crypto.subtle.importKey('raw', encoder.encode(row.value), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function digest(key, value) {
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
  return [...signature].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function identity(request, key) {
  const value = request.headers.get('Cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) || '';
  const match = /^([\da-f-]{36})\.([\da-f]{64})$/.exec(value);
  if (match) {
    const signature = Uint8Array.from(match[2].match(/../g), byte => parseInt(byte, 16));
    if (await crypto.subtle.verify('HMAC', key, signature, encoder.encode(match[1]))) return { voter: match[1], cookie: null };
  }
  if (request.method !== 'GET') throw new ApiError('session_required', 401);
  const voter = crypto.randomUUID();
  return { voter, cookie: `${cookieName}=${voter}.${await digest(key, voter)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000` };
}

async function rateLimit(db, key, ip, action) {
  const now = Math.floor(Date.now() / 1000);
  const interval = action === 'submit' ? 3600 : 60;
  const maximum = action === 'submit' ? 6 : action === 'vote' ? 60 : 120;
  const window = Math.floor(now / interval) * interval;
  const token = `${action}:${await digest(key, `network:${ip}`)}`;
  const row = await db.prepare('INSERT INTO community_limits(key,window,hits) VALUES(?,?,1) ON CONFLICT(key,window) DO UPDATE SET hits=hits+1 RETURNING hits').bind(token, window).first();
  if (row.hits > maximum) throw new ApiError('rate_limited', 429);
}

const selectOne = 'SELECT v.*, COALESCE(m.value,0) AS vote FROM community_videos v LEFT JOIN community_votes m ON m.video_id=v.id AND m.voter=? WHERE v.id=?';

export async function handleCommunity(request, env, ctx, getMetadata) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  const voteId = /^\/api\/community\/videos\/([\w-]{11})\/vote$/.exec(path)?.[1];
  if (path !== '/api/community/videos' && !voteId) return Response.json({ error: 'not_found' }, { status: 404, headers: baseHeaders });
  let cookie;
  const respond = (body, status = 200) => Response.json(body, { status, headers: { ...baseHeaders, ...(cookie ? { 'Set-Cookie': cookie } : {}), ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
  try {
    if (!env.COMMUNITY_DB) throw new ApiError('unavailable', 503);
    const write = request.method === 'POST' || request.method === 'PUT';
    if (!['GET', 'POST', 'PUT'].includes(request.method) || (voteId && request.method !== 'PUT') || (!voteId && request.method === 'PUT')) throw new ApiError('method_not_allowed', 405);
    if (write) {
      const origin = request.headers.get('Origin');
      // Local Next.js development proxies this API, keeping its browser cookie first-party.
      if (![url.origin, 'http://127.0.0.1:3000', 'http://localhost:3000'].includes(origin)) throw new ApiError('forbidden', 403);
    }
    const db = env.COMMUNITY_DB;
    const key = await signingKey(db);
    const visitor = await identity(request, key);
    cookie = visitor.cookie;
    await rateLimit(db, key, request.headers.get('CF-Connecting-IP') || 'local', voteId ? 'vote' : write ? 'submit' : 'list');
    if (write) ctx.waitUntil(db.prepare('DELETE FROM community_limits WHERE window < ?').bind(Math.floor(Date.now() / 1000) - 86400).run().catch(() => {}));

    if (request.method === 'GET') {
      const offset = Math.max(0, Math.min(10000, Math.floor(Number(url.searchParams.get('offset')) || 0)));
      const result = await db.prepare('SELECT v.*, COALESCE(m.value,0) AS vote FROM community_videos v LEFT JOIN community_votes m ON m.video_id=v.id AND m.voter=? ORDER BY v.likes DESC, v.created_at DESC, v.id ASC LIMIT 25 OFFSET ?').bind(visitor.voter, offset).all();
      return respond({ videos: result.results.slice(0, 24).map(publicVideo), hasMore: result.results.length > 24 });
    }

    const body = await jsonBody(request);
    if (voteId) {
      if (!body || ![1, -1, 0].includes(body.value)) throw new ApiError('invalid_vote', 400);
      if (!await db.prepare('SELECT id FROM community_videos WHERE id=?').bind(voteId).first()) throw new ApiError('not_found', 404);
      const mutation = body.value === 0
        ? db.prepare('DELETE FROM community_votes WHERE video_id=? AND voter=?').bind(voteId, visitor.voter)
        : db.prepare('INSERT INTO community_votes(video_id,voter,value) VALUES(?,?,?) ON CONFLICT(video_id,voter) DO UPDATE SET value=excluded.value').bind(voteId, visitor.voter, body.value);
      const result = await db.batch([mutation, db.prepare(selectOne).bind(visitor.voter, voteId)]);
      return respond({ video: publicVideo(result[1].results[0]) });
    }

    const id = youtubeId(body?.url);
    if (!id) throw new ApiError('invalid_url', 400);
    const existing = await db.prepare(selectOne).bind(visitor.voter, id).first();
    if (existing) return respond({ video: publicVideo(existing), existing: true });
    const metadata = await getMetadata(id, env);
    if (!metadata?.title) throw new ApiError('video_unavailable', 422);
    const result = await db.batch([
      db.prepare('INSERT OR IGNORE INTO community_videos(id,title,author,duration,max_quality,live) VALUES(?,?,?,?,?,?)').bind(id, metadata.title.slice(0, 2048), metadata.author || null, metadata.duration || null, metadata.maxQuality || null, metadata.live ? 1 : 0),
      db.prepare(selectOne).bind(visitor.voter, id),
    ]);
    return respond({ video: publicVideo(result[1].results[0]), existing: result[0].meta.changes === 0 }, result[0].meta.changes ? 201 : 200);
  } catch (error) {
    if (error instanceof ApiError) return respond({ error: error.code }, error.status);
    console.error(JSON.stringify({ event: 'community_api_failure', name: error?.name || 'Error' }));
    return respond({ error: 'unavailable' }, 503);
  }
}
