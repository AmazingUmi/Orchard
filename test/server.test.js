import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/server.js';

async function start() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-test-'));
  const app = createApp({ dataDir, log: () => {} });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const stop = () => new Promise(r => { app.server.closeAllConnections(); app.server.close(r); });
  return { base, dataDir, stop };
}
const post = (base, body, headers = {}) => fetch(base + '/api/batch', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('存、读、删任务和种子袋，设置', async () => {
  const { base, dataDir, stop } = await start();
  try {
    let s = await (await fetch(base + '/api/state')).json();
    assert.deepEqual(s, { tasks: {}, bag: {}, cfg: null });
    assert.equal((await post(base, { tasks: { t1: { title: '甲', updated: 1 }, t2: { title: '乙' } }, bag: { _b1: { text: '种子', created: 5 } }, cfg: { verifyCap: 3 } })).status, 200);
    s = await (await fetch(base + '/api/state')).json();
    assert.equal(s.tasks.t1.title, '甲');
    assert.equal(s.bag._b1.text, '种子');
    assert.equal(s.cfg.verifyCap, 3);
    await post(base, { del: ['t2'], delBag: ['_b1'], tasks: { t1: { title: '甲2' } } });
    s = await (await fetch(base + '/api/state')).json();
    assert.deepEqual(Object.keys(s.tasks), ['t1']);
    assert.equal(s.tasks.t1.title, '甲2');
    assert.deepEqual(s.bag, {});
    assert.equal(fs.readdirSync(path.join(dataDir, 'snapshots')).length, 1);
    const b = await (await fetch(base + '/api/backup')).json();
    assert.equal(b.app, '果园'); assert.equal(b.v, 2); assert.equal(b.tasks.t1.title, '甲2');
  } finally { await stop(); }
});

test('不合规的数据被丢掉，坏 JSON 返回 400', async () => {
  const { base, stop } = await start();
  try {
    await post(base, { tasks: { '../x': { a: 1 }, _cfg: { a: 1 }, ok: 'not-object' }, bag: { notbag: { text: 'x' } } });
    const s = await (await fetch(base + '/api/state')).json();
    assert.deepEqual(s.tasks, {}); assert.deepEqual(s.bag, {});
    const r = await fetch(base + '/api/batch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
    assert.equal(r.status, 400);
  } finally { await stop(); }
});

test('拒绝跨站写入和非本机 Host', async () => {
  const { base, stop } = await start();
  try {
    assert.equal((await post(base, { tasks: { t1: {} } }, { Origin: 'https://evil.example' })).status, 403);
    const u = new URL(base);
    const code = await new Promise((ok, fail) => http.get({ host: u.hostname, port: u.port, path: '/api/state', headers: { Host: 'evil.example' } }, r => { r.resume(); ok(r.statusCode); }).on('error', fail));
    assert.equal(code, 403);
  } finally { await stop(); }
});

test('数据重启后还在，并写了当天快照', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-test-'));
  let app = createApp({ dataDir, log: () => {} });
  app.db.apply({ tasks: { t1: { title: '留下来' } } });
  app.server.close();
  app = createApp({ dataDir, log: () => {} });
  assert.equal(app.db.state().tasks.t1.title, '留下来');
  const snaps = fs.readdirSync(path.join(dataDir, 'snapshots'));
  assert.equal(snaps.length, 1);
  assert.match(snaps[0], /^guoyuan-\d{4}-\d\d-\d\d\.json$/);
  app.server.close();
});

test('写入后通知本进程里的订阅者', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-test-'));
  const app = createApp({ dataDir, log: () => {} });
  const seen = [];
  app.onChange(b => seen.push(app.db.cfg()?.verifyCap));
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  try {
    await post(`http://127.0.0.1:${app.server.address().port}`, { cfg: { verifyCap: 7 } });
    assert.deepEqual(seen, [7]);
  } finally { app.server.closeAllConnections(); await new Promise(r => app.server.close(r)); }
});

test('网页文件能取到，目录穿越被挡住', async () => {
  const { base, stop } = await start();
  try {
    const r = await fetch(base + '/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /<title>果园<\/title>/);
    assert.equal((await fetch(base + '/app.js')).status, 200);
    assert.notEqual((await fetch(base + '/%2e%2e/package.json')).status, 200);
  } finally { await stop(); }
});

test('落后版本的整批写入被拒绝，重读后可以保存', async () => {
  const { base, stop } = await start();
  try {
    const header = 'X-Orchard-Revision';
    const before = (await fetch(base + '/api/state')).headers.get(header);
    assert.ok(before);
    const saved = await post(base, { tasks: { r: { title: '课题' } } }, { [header]: before });
    const revision = saved.headers.get(header);
    assert.notEqual(revision, before);
    const stale = await post(base, { del: ['r'], cfg: { verifyCap: 8 } }, { [header]: before });
    assert.equal(stale.status, 409);
    const fresh = await fetch(base + '/api/state');
    assert.equal(fresh.headers.get(header), revision);
    assert.deepEqual(await fresh.json(), { tasks: { r: { title: '课题' } }, bag: {}, cfg: null });
    assert.equal((await post(base, { cfg: { verifyCap: 8 } }, { [header]: revision })).status, 200);
  } finally { await stop(); }
});

test('同步核对版本时只在数据改变后返回完整快照，无版本读取仍兼容', async () => {
  const { base, stop } = await start();
  try {
    const header = 'X-Orchard-Revision';
    const read = revision => fetch(base + '/api/state', { headers: revision ? { [header]: revision } : {} });
    const first = await read();
    const initial = first.headers.get(header);
    assert.equal(first.status, 200);
    assert.deepEqual((await first.json()).tasks, {});
    const unchanged = await read(initial);
    assert.equal(unchanged.status, 204);
    assert.equal(unchanged.headers.get(header), initial);
    assert.equal(await unchanged.text(), '');

    const saved = await post(base, { tasks: { t: { title: '新数据' } } });
    const revision = saved.headers.get(header);
    const changed = await read(initial);
    assert.equal(changed.status, 200);
    assert.equal(changed.headers.get(header), revision);
    assert.equal((await changed.json()).tasks.t.title, '新数据');
    assert.equal((await read(revision)).status, 204);
    assert.equal((await (await read()).json()).tasks.t.title, '新数据');
  } finally { await stop(); }
});
