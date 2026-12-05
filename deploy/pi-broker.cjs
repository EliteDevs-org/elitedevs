const { createServer } = require('node:http');

const receiver = 'http://127.0.0.1:8080';
process.env.RECEIVER_CONTACT_URL = receiver + '/api/contact';
process.env.RECEIVER_EXTENSION_CLICK_URL = receiver + '/api/extension-click';
process.env.RECEIVER_WEBSITE_VISIT_URL = receiver + '/api/website-visit';
process.env.RECEIVER_ACTIVITY_URL = receiver + '/api/activity-event';
process.env.RECEIVER_DEVELOPER_METRICS_URL = receiver + '/api/developer/metrics';
process.env.ALLOWED_ORIGINS = 'https://elitedevs.org,https://www.elitedevs.org';
if (!process.env.RECEIVER_TOKEN || !process.env.DEVELOPER_PASSWORD) {
  throw new Error('Pi broker requires the receiver token and dashboard password.');
}

const routes = new Map([
  ['/api/contact-broker', require('../api/contact-broker.js')],
  ['/api/developer-metrics', require('../api/developer-metrics.js')],
  ['/api/extension-click', require('../api/extension-click.js')],
  ['/api/website-visit', require('../api/website-visit.js')],
  ['/api/activity-event', require('../api/activity-event.js')],
]);
const MAX_BODY_BYTES = 16_384;

function send(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/health' && request.method === 'GET') {
    return send(response, 200, { ok: true, service: 'elitedevs-site-broker' });
  }

  const handler = routes.get(path);
  if (!handler) return send(response, 404, { error: 'not_found' });
  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) {
    request.resume();
    return send(response, 413, { error: 'payload_too_large' });
  }

  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        request.resume();
        return send(response, 413, { error: 'payload_too_large' });
      }
      chunks.push(chunk);
    }

    request.body = Buffer.concat(chunks).toString('utf8');
    // cloudflared supplies this header. Never use a caller-provided forwarded chain.
    request.headers['x-forwarded-for'] = request.headers['cf-connecting-ip'] || request.socket.remoteAddress;
    response.status = (status) => {
      response.statusCode = status;
      return response;
    };
    response.json = (payload) => send(response, response.statusCode, payload);
    await handler(request, response);
  } catch {
    if (!response.headersSent) send(response, 500, { error: 'broker_error' });
    else response.end();
  }
});

server.requestTimeout = 15_000;
server.listen(8091, '127.0.0.1');

