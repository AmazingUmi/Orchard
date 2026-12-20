import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/guoyuan.js', import.meta.url));
const run = args => new Promise(r => execFile(process.execPath, [BIN, ...args], { env: { ...process.env, GUOYUAN_LANG: 'en' }, timeout: 15000 },
  (err, stdout, stderr) => r({ code: err ? err.code : 0, stdout, stderr })));
const listen = (server, port) => new Promise(r => server.listen(port, '127.0.0.1', () => r(server.address().port)));
async function freePort() {
  const s = net.createServer();
  const port = await listen(s, 0);
  await new Promise(r => s.close(r));
  return port;
}

test('--background：启动后命令返回，服务继续运行；再开一次提示已在运行', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-cli-'));
  const port = await freePort();
  const args = ['--background', '--no-open', '--no-menubar', '--port', String(port), '--data', data];
  const first = await run(args);
  const pid = Number(first.stdout.match(/kill (\d+)/)?.[1]);
  try {
    assert.equal(first.code, 0, first.stderr);
    assert.ok(pid, first.stdout);
    assert.equal((await (await fetch(`http://127.0.0.1:${port}/api/health`)).json()).app, 'guoyuan');
    const again = await run(args);
    assert.equal(again.code, 0, again.stderr);
    assert.match(again.stdout, /already running/);
    assert.doesNotMatch(again.stdout, /kill \d+/);
  } finally { if (pid) process.kill(pid); }
});

test('--background：端口被别的程序占用时报错退出', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-cli-'));
  const other = net.createServer(c => c.resume().end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'));
  const port = await listen(other, 0);
  try {
    const r = await run(['--background', '--no-open', '--no-menubar', '--port', String(port), '--data', data]);
    assert.equal(r.code, 1);
    assert.match(r.stderr, /in use/);
  } finally { await new Promise(r => other.close(r)); }
});

test('--mcp 独立运行，stdout 只含协议响应，数据重启可读且不支持后台模式', async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guoyuan-mcp-'));
  t.after(() => fs.rmSync(data, { recursive: true, force: true }));
  const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
  function exchange(...requests) {
    const lines = [
      request(0, 'initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'test', version: '1' }, capabilities: {} }),
      request(undefined, 'notifications/initialized'), ...requests
    ];
    const stdout = execFileSync(process.execPath, [BIN, '--mcp', '--data', data], {
      input: lines.map(m => JSON.stringify(m) + '\n').join(''), encoding: 'utf8', timeout: 5000
    });
    const replies = stdout.trim().split('\n').map(line => JSON.parse(line));
    assert.deepEqual(replies.map(r => r.id), [0, ...requests.map(m => m.id)]);
    assert.equal(replies[0].result.serverInfo.name, 'guoyuan');
    return replies.slice(1).map(r => r.result);
  }
  const [discovery] = exchange(request(1, 'tools/list'));
  assert.ok(discovery.tools.some(tool => tool.name === 'orchard_create_tree'));
  assert.deepEqual(fs.readdirSync(data), []);
  const [first] = exchange(request(1, 'tools/call', { name: 'orchard_list_tasks' }));
  assert.equal(first.structuredContent.total, 0);
  assert.equal(fs.existsSync(path.join(data, 'snapshots')), false);
  const [created] = exchange(request(2, 'tools/call', { name: 'orchard_create_tree', arguments: { revision: '0', title: '新树' } }));
  assert.equal(created.structuredContent.changed, true);
  const [read] = exchange(request(3, 'tools/call', { name: 'orchard_list_tasks' }));
  assert.equal(read.structuredContent.items[0].id, created.structuredContent.treeId);
  assert.equal(fs.readdirSync(path.join(data, 'snapshots')).length, 1);
  const rejected = await run(['--mcp', '--background', '--data', data]);
  assert.equal(rejected.code, 1);
  assert.match(rejected.stderr, /stdio/);
  assert.equal(rejected.stdout, '');
});
