// 果园的 HTTP 服务：提供网页（web/ 目录）和数据接口（/api/...）。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, cleanBatch } from './db.js';
import { startSnapshots } from './snapshot.js';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
const MAX_BODY = 32 * 1024 * 1024;
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function createApp({ dataDir, host = '127.0.0.1', log = console.log, snapshots = true }) {
  const db = openDb(path.join(dataDir, 'guoyuan.db'));
  const snap = snapshots ? startSnapshots(db, path.join(dataDir, 'snapshots'), { log }) : null;
  const clients = new Set();
  const listeners = new Set(); // 本进程里想知道“数据变了”的地方（状态栏图标）
  const localOnly = LOCAL.has(host);

  const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const broadcast = msg => { const line = `data: ${JSON.stringify(msg)}\n\n`; for (const c of clients) c.write(line); };

  // MCP 和其他服务进程可以直接写同一数据库。只在有人订阅时检查，
  // 一次通知让网页按原有版本机制重读。本连接的提交不会改变 data_version。
  let version = db.dataVersion();
  const watch = setInterval(() => {
    if (!clients.size && !listeners.size) return;
    try {
      const next = db.dataVersion();
      if (next === version) return;
      broadcast({ external: true });
      if (listeners.size) {
        const cfg = db.cfg();
        for (const fn of listeners) fn({ external: true, cfg });
      }
      version = next;
    } catch (e) { log('Sync failed: ' + e.message); }
  }, 1000);
  watch.unref();

  const readBody = req => new Promise((ok, fail) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > MAX_BODY) { fail(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
    req.on('error', fail);
  });

  // 只给本机用时，拒绝 Host 不是本机的请求，防止别的网站借 DNS 重绑定读到数据。
  // 任何时候都拒绝跨站的写请求。
  const allowed = req => {
    const h = String(req.headers.host || '').replace(/:\d+$/, '');
    if (localOnly && !LOCAL.has(h)) return false;
    const o = req.headers.origin;
    if (o && req.method !== 'GET') { try { if (new URL(o).host !== req.headers.host) return false; } catch { return false; } }
    return true;
  };

  async function api(req, res, p) {
    if (p === '/api/health') return send(res, 200, { app: 'guoyuan', ok: true });
    if (p === '/api/state' && req.method === 'GET') {
      const { revision, state } = db.snapshot(req.headers['x-orchard-revision']);
      return send(res, state === null ? 204 : 200, state ?? '', undefined, { 'X-Orchard-Revision': revision });
    }
    if (p === '/api/backup' && req.method === 'GET') {
      const d = new Date().toLocaleDateString('sv-SE').replaceAll('-', '');
      return send(res, 200, JSON.stringify(db.backup(), null, 1), 'application/json; charset=utf-8', { 'Content-Disposition': `attachment; filename="orchard-backup-${d}.json"` });
    }
    if (p === '/api/batch' && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json only' });
      let b;
      try { b = cleanBatch(JSON.parse(await readBody(req))); }
      catch (e) { return send(res, e.code === 413 ? 413 : 400, { error: e.code === 413 ? 'too large' : 'bad batch' }); }
      const revision = db.apply(b, req.headers['x-orchard-revision']);
      if (revision === null) return send(res, 409, { error: 'state changed' });
      broadcast(b);
      for (const fn of listeners) fn(b);
      snap?.ensure();
      return send(res, 200, { ok: true }, undefined, { 'X-Orchard-Revision': revision });
    }
    if (p === '/api/events' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(': hello\n\n');
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); clients.delete(res); });
      return;
    }
    send(res, 404, { error: 'not found' });
  }

  function file(req, res, p) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed', 'text/plain');
    const rel = p === '/' ? 'index.html' : decodeURIComponent(p).replace(/^\/+/, '');
    const f = path.resolve(WEB, rel);
    if (!f.startsWith(WEB + path.sep)) return send(res, 403, 'forbidden', 'text/plain');
    fs.readFile(f, (err, buf) => {
      if (err) return send(res, 404, 'not found', 'text/plain');
      send(res, 200, buf, TYPES[path.extname(f)] || 'application/octet-stream', { 'Cache-Control': 'no-cache' });
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (!allowed(req)) return send(res, 403, { error: 'forbidden' });
      const p = new URL(req.url, 'http://x').pathname;
      if (p.startsWith('/api/')) await api(req, res, p); else file(req, res, p);
    } catch (e) {
      log('Error: ' + (e && e.stack || e));
      if (!res.headersSent) send(res, 500, { error: 'server error' });
    }
  });

  server.on('close', () => { clearInterval(watch); snap?.stop(); for (const c of clients) c.end(); db.close(); });
  return { server, db, onChange: fn => { listeners.add(fn); } };
}
