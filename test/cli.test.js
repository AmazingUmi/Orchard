import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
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
