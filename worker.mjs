import { handleCommunity } from './community-api.mjs';
// Public YouTube metadata verified on 2026-11-28; fallback when edge requests are restricted.
const verifiedPresets = {
  "JjToGuznonE": {
    "title": "Ghibli Inspired Pixel Forest | Sunlit Clearing Ambiance & Music",
    "author": "Araphen", "duration": 10800, "live": false, "maxQuality": "2160p"
  },
  "JI70V6UoC50": {
    "title": "4K Clear Stream in Green Forest | Gentle River Sounds for Sleep & Relaxation | No Birds, No Music.",
    "author": "Nature Zilla",
    "duration": 36383,
    "live": false,
    "maxQuality": "2160p"
  },
  "DjhwVcvoQQY": {
    "title": "LIVE · Calm Rain in a Wet Forest | Real 4K, No Music",
    "author": "Real Woodland Rain 4K",
    "duration": 42898,
    "live": false,
    "maxQuality": "2160p"
  },
  "w3j6dMm1-fU": {
    "title": "Real Wood Burning Fireplace 4K 🔥 Crackling Fire Sounds for Deep Sleep | No Ads",
    "author": "No AI Fireplace",
    "duration": 42600,
    "live": false,
    "maxQuality": "2160p60"
  }
};

const headers = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };

export function readTitle(data) {
  const title = typeof data.title === 'string' ? data.title : data.html?.match(/\btitle="([^"]+)"/)?.[1];
  if (typeof title !== 'string') return null;
  return title.replace(/&(?:amp|quot|apos|lt|gt|#39);/g, entity => ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>' })[entity]).trim().slice(0, 2048) || null;
}

export function readPlayer(html) {
  const match = /ytInitialPlayerResponse\s*=\s*\{/.exec(html);
  if (!match) return {};
  const start = match.index + match[0].length - 1;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)); } catch { return {}; }
    }
  }
  return {};
}

export function readMetadata(oembed, player) {
  const details = player.videoDetails || {};
  const formats = [...(player.streamingData?.formats || []), ...(player.streamingData?.adaptiveFormats || [])];
  const qualities = formats.map(format => format.qualityLabel).filter(label => typeof label === 'string' && /^\d{3,4}p(?:\d{2,3})?$/.test(label));
  qualities.sort((a, b) => parseInt(b) - parseInt(a) || b.localeCompare(a));
  const duration = Number(details.lengthSeconds);
  return {
    title: readTitle(oembed) || (typeof details.title === 'string' ? details.title.slice(0, 2048) : null),
    author: typeof details.author === 'string' ? details.author.slice(0, 200) : typeof oembed.author_name === 'string' ? oembed.author_name.slice(0, 200) : null,
    duration: Number.isFinite(duration) && duration > 0 ? duration : null,
    live: details.isLive === true || Boolean(player.playabilityStatus?.liveStreamability),
    maxQuality: qualities[0] || null,
  };
}

export function readApiMetadata(item) {
  const iso = item?.contentDetails?.duration?.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  const seconds = iso ? Number(iso[1] || 0) * 86400 + Number(iso[2] || 0) * 3600 + Number(iso[3] || 0) * 60 + Number(iso[4] || 0) : 0;
  return { title: item?.snippet?.title, author: item?.snippet?.channelTitle, duration: seconds || null, live: item?.snippet?.liveBroadcastContent === 'live' };
}

async function apiMetadata(id, key) {
  if (!key) return {};
  const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${id}&fields=items(snippet(title,channelTitle,liveBroadcastContent),contentDetails(duration))`, {
    headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return {};
  return readApiMetadata((await response.json()).items?.[0]);
}

async function watchMetadata(id, mobile = false) {
  const response = await fetch(`https://${mobile ? "m" : "www"}.youtube.com/watch?v=${id}&hl=en`, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(6000) });
  if (!response.ok || !response.body) return {};
  // Watch pages contain much more than metadata. Bound buffering to 3 MiB.
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let html = '', bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 3 * 1024 * 1024) break;
      html += decoder.decode(value, { stream: true });
    }
  } finally { await reader.cancel(); }
  const player = readPlayer(html);
  if (!player.videoDetails && !mobile) return watchMetadata(id, true);
  return player;
}

export async function resolveYouTubeMetadata(id, env) {
  const [oembed, player, api] = await Promise.all([
    fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`, { signal: AbortSignal.timeout(6000) }).then(response => response.ok ? response.json() : {}).catch(() => ({})),
    watchMetadata(id).catch(() => ({})),
    apiMetadata(id, env.YOUTUBE_API_KEY).catch(() => ({})),
  ]);
  const metadata = readMetadata(oembed, player);
  for (const field of ['title', 'author', 'duration', 'live']) if (api[field]) metadata[field] = api[field];
  const verified = verifiedPresets[id];
  if (verified) for (const field of ['title', 'author', 'duration', 'maxQuality']) metadata[field] ||= verified[field];
  return metadata;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/community/')) return handleCommunity(request, env, ctx, resolveYouTubeMetadata);
    if (!['/api/youtube-title', '/api/youtube-metadata'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    const id = url.searchParams.get('id');
    if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return Response.json({ error: 'Invalid video ID' }, { status: 400, headers });
    const cacheKey = new Request(`${url.origin}/api/youtube-metadata?id=${id}&v=7&source=${env.YOUTUBE_API_KEY ? 'api' : 'public'}`);
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
    try {
      const metadata = await resolveYouTubeMetadata(id, env);
      if (!metadata.title) throw new Error('No public metadata');
      const response = Response.json(metadata, { headers: { ...headers, 'Cache-Control': `public, max-age=${metadata.duration || metadata.live ? 3600 : 30}` } });
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
      return response;
    } catch {
      return Response.json({ error: 'Title unavailable' }, { status: 502, headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
  },
};
