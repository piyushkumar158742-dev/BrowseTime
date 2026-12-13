// Browse Time – optional speed-up proxy for Cloudflare Workers (free plan is enough).
// It fetches archived pages from the Wayback Machine over Cloudflare's network and
// remembers them at the nearest Cloudflare location, so repeat loads are much faster.

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405 });
    }
    if (url.pathname === '/') {
      return new Response('Browse Time proxy is running.', { headers: { 'content-type': 'text/plain' } });
    }
    if (!url.pathname.startsWith('/web/') && !url.pathname.startsWith('/_static/')) {
      return new Response('Not found', { status: 404 });
    }

    const upstream = await fetch('https://web.archive.org' + url.pathname + url.search, {
      redirect: 'manual',
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; BrowseTimeProxy)',
        'accept': request.headers.get('accept') || '*/*',
      },
      // Archived copies never change, so they can be kept for a long time.
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { '200-299': 604800, '300-399': 86400, '400-499': 60, '500-599': 0 },
      },
    });

    const headers = new Headers(upstream.headers);
    const location = headers.get('location');
    if (location) {
      headers.set('location', location.replace(/^https?:\/\/web\.archive\.org/, url.origin));
    }
    headers.delete('content-security-policy');
    headers.delete('x-frame-options');
    headers.delete('set-cookie');
    headers.set('access-control-allow-origin', '*');
    headers.set('cache-control', 'public, max-age=86400');

    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
