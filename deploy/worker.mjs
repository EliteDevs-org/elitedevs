const apiPaths = new Set([
  '/api/contact-broker',
  '/api/developer-metrics',
  '/api/extension-click',
  '/api/website-visit',
]);
const storePaths = /^\/(focus-blocker|tab-sorter-pro|human-doc-typer)\/(chromewebstore|edgeaddons)\/?$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (storePaths.test(url.pathname)) {
      url.pathname = '/extension-chromewebstore';
      return env.ASSETS.fetch(new Request(url, request));
    }

    if (!apiPaths.has(url.pathname)) return env.ASSETS.fetch(request);

    const upstream = new URL(url.pathname, 'https://api.elitedevs.org');
    const headers = new Headers();
    for (const name of ['content-type', 'origin', 'user-agent']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const init = { method: request.method, headers, redirect: 'manual' };
    if (request.body) {
      init.body = request.body;
      init.duplex = 'half';
    }

    try {
      const response = await fetch(upstream.href, init);
      if (response.status < 300 || response.status >= 400) return response;
      throw new Error('Unexpected redirect from the Pi broker');
    } catch {
      return Response.json({ error: 'receiver_unavailable' }, {
        status: 502,
        headers: { 'cache-control': 'no-store' },
      });
    }
  },
};
