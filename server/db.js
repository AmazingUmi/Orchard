// 果园的数据层：一个 SQLite 文件，三张表。
//   tasks  每个任务一行（树、枝、叶都是任务）
//   bag    种子袋里的每颗种子一行
//   kv     其他零散数据，目前只有设置 cfg
// 每行的内容是一段 JSON，前端怎么存就怎么还给前端，服务端不解释字段含义。
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA_VERSION = 1;
export const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

export function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 3000;');
  // 多进程首次同时打开空库，切换 WAL 时的锁升级可能直接返回 SQLITE_BUSY。
  // 先等持有写锁的进程完成，再重新检查日志模式。
  try { db.exec('PRAGMA journal_mode = WAL;'); }
  catch (e) {
    if (e.errcode !== 5) throw e;
    db.exec('BEGIN IMMEDIATE; COMMIT; PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA synchronous = NORMAL;');
  const ver = db.prepare('PRAGMA user_version').get().user_version;
  if (ver > SCHEMA_VERSION) throw new Error(`this data file was written by a newer version of Orchard (schema ${ver}); please upgrade`);
  if (ver < 1) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS bag   (id TEXT PRIMARY KEY, data TEXT NOT NULL, created INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS kv    (k  TEXT PRIMARY KEY, v TEXT NOT NULL);
      PRAGMA user_version = 1;
    `);
  }
  // 以后改表结构时，在这里按版本号往上迁移：if (ver < 2) {...}

  const q = {
    dataVersion: db.prepare('PRAGMA data_version'),
    allTasks: db.prepare('SELECT id, data FROM tasks'),
    allBag: db.prepare('SELECT id, data FROM bag ORDER BY created'),
    getKv: db.prepare('SELECT v FROM kv WHERE k = ?'),
    putTask: db.prepare('INSERT INTO tasks (id, data, updated) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated = excluded.updated'),
    delTask: db.prepare('DELETE FROM tasks WHERE id = ?'),
    putBag: db.prepare('INSERT INTO bag (id, data, created) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data'),
    delBag: db.prepare('DELETE FROM bag WHERE id = ?'),
    putKv: db.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v'),
    count: db.prepare('SELECT (SELECT COUNT(*) FROM tasks) AS tasks, (SELECT COUNT(*) FROM bag) AS bag')
  };
  const rows = stmt => Object.fromEntries(stmt.all().map(r => [r.id, JSON.parse(r.data)]));
  const revision = () => q.getKv.get('revision')?.v || '0';

  return {
    file,
    // 仅用于同一连接上检测其他连接的提交，跨客户端的版本校验仍用 revision。
    dataVersion: () => q.dataVersion.get().data_version,
    state() {
      return { tasks: rows(q.allTasks), bag: rows(q.allBag), cfg: this.cfg() };
    },
    snapshot(knownRevision) {
      // 同一次读取的版本和数据必须一致，包括多个服务共用数据目录的情况。
      db.exec('BEGIN');
      try {
        const current = revision();
        return { revision: current, state: current === knownRevision ? null : this.state() };
      } finally { db.exec('COMMIT'); }
    },
    cfg() {
      const c = q.getKv.get('cfg');
      return c ? JSON.parse(c.v) : null;
    },
    counts: () => ({ ...q.count.get() }),
    // 一批改动在一个事务里写完，要么全成，要么全不成。
    apply(b, expected) {
      db.exec('BEGIN IMMEDIATE');
      try {
        if (expected !== undefined && expected !== revision()) {
          db.exec('ROLLBACK');
          return null;
        }
        for (const [id, t] of Object.entries(b.tasks || {})) q.putTask.run(id, JSON.stringify(t), +t.updated || Date.now());
        for (const id of b.del || []) q.delTask.run(id);
        for (const [id, it] of Object.entries(b.bag || {})) q.putBag.run(id, JSON.stringify(it), +it.created || Date.now());
        for (const id of b.delBag || []) q.delBag.run(id);
        if (b.cfg) q.putKv.run('cfg', JSON.stringify(b.cfg));
        const next = randomUUID();
        q.putKv.run('revision', next);
        db.exec('COMMIT');
        return next;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    // 与前端“备份与导入”同一种格式，可以直接导回去。
    backup() {
      const { state: s } = this.snapshot();
      return { app: '果园', v: 2, at: new Date().toISOString(), tasks: s.tasks, bag: s.bag, cfg: s.cfg || {} };
    },
    close: () => db.close()
  };
}

// 检查并整理前端发来的一批改动；不合规的部分直接丢掉，返回干净的一批。
export function cleanBatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad batch');
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const out = { tasks: {}, del: [], bag: {}, delBag: [] };
  if (obj(raw.tasks)) for (const [id, t] of Object.entries(raw.tasks)) if (ID_RE.test(id) && !id.startsWith('_') && obj(t)) out.tasks[id] = t;
  if (Array.isArray(raw.del)) out.del = raw.del.filter(id => typeof id === 'string' && ID_RE.test(id));
  if (obj(raw.bag)) for (const [id, it] of Object.entries(raw.bag)) if (ID_RE.test(id) && id.startsWith('_b') && obj(it) && typeof it.text === 'string') out.bag[id] = it;
  if (Array.isArray(raw.delBag)) out.delBag = raw.delBag.filter(id => typeof id === 'string' && ID_RE.test(id));
  if (obj(raw.cfg)) out.cfg = raw.cfg;
  if (typeof raw.origin === 'string') out.origin = raw.origin.slice(0, 40);
  return out;
}
