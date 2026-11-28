const headers = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };

export function readTitle(data) {
  const title = typeof data.title === 'string' ? data.title : data.html?.match(/\btitle="([^"]+)"/)?.[1];
  if (typeof title !== 'string') return null;
  return title.replace(/&(?:amp|quot|apos|lt|gt|#39);/g, entity => ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>' })[entity]).trim().slice(0, 2048) || null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/youtube-title') return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    const id = url.searchParams.get('id');
    if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return Response.json({ error: 'Invalid video ID' }, { status: 400, headers });
    const cacheKey = new Request(`${url.origin}/api/youtube-title?id=${id}`);
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
    try {
      const upstream = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`, { signal: AbortSignal.timeout(6000) });
      if (!upstream.ok) throw new Error('Video unavailable');
      const title = readTitle(await upstream.json());
      if (!title) throw new Error('No public title');
      const response = Response.json({ title }, { headers: { ...headers, 'Cache-Control': 'public, max-age=86400' } });
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
      return response;
    } catch {
      return Response.json({ error: 'Title unavailable' }, { status: 502, headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
  },
};
