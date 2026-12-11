// Offline mode: runs the built app with a fake database and a fake Stripe page.
// No accounts or internet needed. Use it to click through the flow on a laptop.
//
//   npm run mock        then open http://localhost:4173
//
// Location still needs a real or faked position: use ?debug=1 on the meetup day page,
// or Chrome DevTools > More tools > Sensors > Location.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createService } from '../lib/service.js';
import { createRoutes } from '../lib/routes.js';
import { createMemoryDb } from './memory-db.js';
import { createFakePayments } from './fake-payments.js';

const PORT = Number(process.env.PORT) || 4173;
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));

const db = createMemoryDb();
const payments = createFakePayments();
const routes = createRoutes(createService({ db, payments }));

const apiRoutes = {
  'GET /api/state': routes.state,
  'POST /api/checkout': routes.checkout,
  'POST /api/confirm': routes.confirm,
  'POST /api/location': routes.location,
  'POST /api/reveal': routes.reveal,
};

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function fakeCheckoutPage(session) {
  const amount = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(session.amountCents / 100);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fake checkout</title>
<style>body{font-family:system-ui,sans-serif;max-width:26rem;margin:2rem auto;padding:0 1rem}button,a.b{display:block;width:100%;padding:.9rem;margin:.5rem 0;font:inherit;font-weight:600;text-align:center;border:2px solid #000;background:#000;color:#fff;text-decoration:none;box-sizing:border-box}a.b{background:#fff;color:#000}p.note{border:2px dashed #000;padding:.75rem}</style></head>
<body><p class="note">Offline mode. This page stands in for Stripe's test checkout.</p>
<h1>${escapeHtml(session.title)}</h1><p>Amount: <strong>${amount}</strong></p>
<form method="post" action="/fake-checkout/pay?session_id=${encodeURIComponent(session.id)}"><button type="submit">Pay ${amount}</button></form>
<a class="b" href="${escapeHtml(session.cancelUrl)}">Cancel</a></body></html>`;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function sendResponse(res, response) {
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(res, pathname) {
  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const file = join(DIST, safePath);
  try {
    if (!file.startsWith(DIST) || !extname(file)) throw new Error('not a file');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    const html = await readFile(join(DIST, 'index.html'));
    res.writeHead(200, { 'content-type': types['.html'] });
    res.end(html);
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const key = `${req.method} ${url.pathname}`;

    if (apiRoutes[key]) {
      const body = req.method === 'GET' ? undefined : await readBody(req);
      const request = new Request(url, {
        method: req.method,
        headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
        body,
      });
      return sendResponse(res, await apiRoutes[key](request));
    }

    if (key === 'GET /fake-checkout') {
      const session = payments.session(url.searchParams.get('session_id'));
      if (!session) return res.writeHead(404).end('Unknown session');
      res.writeHead(200, { 'content-type': types['.html'] });
      return res.end(fakeCheckoutPage(session));
    }

    if (key === 'POST /fake-checkout/pay') {
      const session = payments.pay(url.searchParams.get('session_id'));
      if (!session) return res.writeHead(404).end('Unknown session');
      return res.writeHead(303, { location: session.successUrl }).end();
    }

    if (key === 'GET /api/setup' || key === 'POST /api/reset') {
      db.reset();
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, message: 'Offline demo reset.' }));
    }

    return serveStatic(res, url.pathname);
  } catch (error) {
    console.error(error);
    res.writeHead(500).end('Mock server error');
  }
});

server.listen(PORT, () => {
  console.log(`Poof POC offline mode: http://localhost:${PORT}`);
});
