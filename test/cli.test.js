import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { closeServer, createTestData } from '../qa/fixtures.mjs';

const BIN = fileURLToPath(new URL('../bin/guoyuan.js', import.meta.url));
const run = args => new Promise(r => execFile(process.execPath, [BIN, ...args], { env: { ...process.env, GUOYUAN_LANG: 'en' }, timeout: 15000 },
  (err, stdout, stderr) => r({ code: err ? err.code : 0, stdout, stderr })));
async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function freePort() {
  const s = net.createServer();
  const port = await listen(s);
  await closeServer(s);
  return port;
}

// --background 启动的是独立进程，收到 SIGTERM 后还需要时间关闭数据库和日志。
async function stopBackground(pid) {
  const deadline = Date.now() + 5000;
  try {
    process.kill(pid, 'SIGTERM');
    while (Date.now() < deadline) {
      await delay(25);
      process.kill(pid, 0);
    }
  } catch (err) {
    if (err.code === 'ESRCH') return;
    throw err;
  }
  throw new Error(`后台测试进程 ${pid} 未按时退出`);
}

test('--background：启动后命令返回，服务继续运行；再开一次提示已在运行', async t => {
  const { dataDir, defer } = createTestData('guoyuan-cli-', t);
  const port = await freePort();
  const args = ['--background', '--no-open', '--no-menubar', '--port', String(port), '--data', dataDir];
  const first = await run(args);
  const pid = Number(first.stdout.match(/kill (?:\/PID )?(\d+)/)?.[1]);
  if (pid) defer(() => stopBackground(pid));
  assert.equal(first.code, 0, first.stderr);
  assert.ok(pid, first.stdout);
  assert.equal((await (await fetch(`http://127.0.0.1:${port}/api/health`)).json()).app, 'guoyuan');
  const again = await run(args);
  assert.equal(again.code, 0, again.stderr);
  assert.match(again.stdout, /already running/);
  assert.doesNotMatch(again.stdout, /kill (?:\/PID )?\d+/);
});

test('--background：端口被别的程序占用时报错退出', async t => {
  const { dataDir, defer } = createTestData('guoyuan-cli-', t);
  const other = net.createServer(c => c.resume().end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'));
  defer(() => closeServer(other));
  const port = await listen(other);
  const r = await run(['--background', '--no-open', '--no-menubar', '--port', String(port), '--data', dataDir]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /in use/);
});

test('--mcp 独立运行，stdout 只含协议响应，数据重启可读且不支持后台模式', async t => {
  const { dataDir: data } = createTestData('guoyuan-mcp-', t);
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
