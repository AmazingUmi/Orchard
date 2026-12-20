// 每天给整座果园留一份 JSON 快照，放在数据目录的 snapshots/ 里，保留最近 keep 份。
// 快照就是“备份与导入”的格式，坏了的时候可以在页面里直接导入。
import fs from 'node:fs';
import path from 'node:path';

const day = d => d.toLocaleDateString('sv-SE'); // 本地日期 YYYY-MM-DD

export function startSnapshots(db, dir, { keep = 30, log = () => {} } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const today = () => path.join(dir, `guoyuan-${day(new Date())}.json`);
  const run = () => {
    try {
      const file = today();
      const c = db.counts();
      if (!c.tasks && !c.bag) return;
      // 网页和 MCP 进程可能同时刷新当天的快照，各自写完后再原子替换。
      const tmp = file + '.' + process.pid + '.tmp';
      try {
        fs.writeFileSync(tmp, JSON.stringify(db.backup(), null, 1));
        fs.renameSync(tmp, file);
      } catch (e) {
        fs.rmSync(tmp, { force: true });
        throw e;
      }
      const old = fs.readdirSync(dir).filter(f => /^guoyuan-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().slice(keep);
      for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
    } catch (e) { log('Snapshot failed: ' + e.message); }
  };
  run();
  const t = setInterval(run, 60 * 60 * 1000); // 每小时刷新一次当天的快照
  t.unref();
  // 当天还没有快照时（比如刚开始用、或跨过了午夜），有改动就马上补一份。
  const ensure = () => { if (!fs.existsSync(today())) run(); };
  return { run, ensure, stop: () => clearInterval(t) };
}
