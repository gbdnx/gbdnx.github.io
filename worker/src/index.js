// GET /metar?ids=XXXX -> aviationweather.gov METAR JSON, with CORS for the app. One 4-letter ICAO id only.
const allowed = (o) => o === 'https://gbdnx.github.io' || /^http:\/\/localhost(:\d{1,5})?$/.test(o);

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const cors = allowed(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : { Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    const ids = url.searchParams.get('ids') || '';
    if (request.method !== 'GET' || url.pathname !== '/metar' || !/^[A-Z]{4}$/.test(ids)) {
      return new Response('Bad request', { status: 400, headers: cors });
    }
    const upstream = await fetch(`https://aviationweather.gov/api/data/metar?ids=${ids}&format=json`, {
      headers: { 'User-Agent': 'gbdnx-metar-relay' },
      cf: { cacheTtl: 300, cacheEverything: true }, // about 5 minutes at Cloudflare's edge
    });
    const headers = { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' };
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
