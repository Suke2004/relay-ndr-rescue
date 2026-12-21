import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { api } from './server/api.ts';
import { localStore } from './sqlite.mjs';
import { startReminders } from './server/reminders.mjs';

const root = new URL('./dist/', import.meta.url);
const assets = new Map();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
function load(dir, path = '') {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const route = path + '/' + f.name;
    if (f.isDirectory()) load(new URL(f.name + '/', dir), route);
    else if (f.isFile() && mime[extname(f.name)])
      assets.set(route, { bytes: readFileSync(new URL(f.name, dir)), type: mime[extname(f.name)] });
  }
}
load(root);

const db = localStore(process.env.DB_PATH || './data/relay.sqlite');
const stopReminders = startReminders(db);
const env = {
  DB: db,
  ENABLE_EVAL_API: process.env.ENABLE_EVAL_API ?? 'true',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local.invalid');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    );
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 48000) {
          res.writeHead(413);
          res.end();
          return;
        }
        chunks.push(chunk);
      }
      const request = new Request(url, {
        method: req.method,
        headers: {
          'content-type': req.headers['content-type'] || '',
          authorization: req.headers.authorization || '',
        },
        body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
      });
      const out = await api(request, env);
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    const asset = assets.get(url.pathname === '/' ? '/index.html' : url.pathname);
    if (!asset || !['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': asset.type });
    res.end(req.method === 'HEAD' ? undefined : asset.bytes);
  } catch {
    res.writeHead(500);
    res.end('Unable to complete request.');
  }
});

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
server.listen(port, host, () =>
  console.log(
    `Relay NDR Rescue listening at http://${host}:${server.address().port} (eval=${env.ENABLE_EVAL_API})`,
  ),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      stopReminders();
      db.close();
      process.exit(0);
    }),
  );
