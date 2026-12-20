// 仅用于测试。每个用例只删除自己创建的目录，不扫描系统临时目录。
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/server.js';

export function createTestData(prefix, t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const cleanups = [() => fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 })];

  // 后打开的资源先关闭。即便某一步失败，仍要尝试关闭数据库并删除临时文件。
  async function cleanup() {
    const errors = [];
    while (cleanups.length) {
      try { await cleanups.pop()(); }
      catch (err) { errors.push(err); }
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length) throw new AggregateError(errors, '清理测试资源失败');
  }

  t?.after(cleanup); // 性能脚本没有 TestContext，在 finally 中调用 cleanup。
  return { dataDir, defer: fn => cleanups.push(fn), cleanup };
}

export async function closeServer(server) {
  // 果园在 close 事件中停止快照和关闭 SQLite。先断开 SSE，避免等待长连接。
  const closed = once(server, 'close');
  server.close();
  server.closeAllConnections?.();
  await closed;
}

export async function startTestApp({ dataDir, defer }, options = {}) {
  const app = createApp({ log: () => {}, ...options, dataDir });
  defer(() => closeServer(app.server));
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  return { app, base: 'http://127.0.0.1:' + app.server.address().port, dataDir };
}
