import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { menuModel, linkFor } from '../tray/model.js';
import { startTray, trayHost } from '../tray/index.js';

const now = new Date(2026, 4, 20, 10, 0);
const day = '2026-05-20';

test('没有安排过：默认四段，空闲', () => {
  const m = menuModel(null, { now });
  assert.equal(m.icon, 'idle');
  assert.equal(m.header, '空闲');
  assert.deepEqual(m.items.map(i => [i.id, i.icon, i.title]), [['p1', 'patrol', '巡园'], ['p2', 'deep', '深耕'], ['p3', 'muse', '漫想'], ['p4', 'prune', '修枝']]);
});

test('进行中的时段决定图标和标题；同类编号，做完的有标记', () => {
  const cfg = {
    plans: { [day]: [{ id: 'a', type: 'deep', done: true }, { id: 'b', type: 'deep' }] },
    focus: { id: 'b', day, start: +now, end: +now + 42 * 6e4 }
  };
  const m = menuModel(cfg, { now });
  assert.equal(m.icon, 'deep');
  assert.equal(m.header, '正在：深耕 · 二 · 还剩 42 分钟');
  assert.deepEqual(m.items.map(i => [i.title, i.current]), [['深耕 · 一 · 做完了', false], ['深耕 · 二', true]]);
  assert.match(menuModel(cfg, { now: new Date(+now + 60 * 6e4) }).header, /时间到了$/);
  assert.match(menuModel({ ...cfg, focus: { ...cfg.focus, end: null } }, { now, zh: false }).header, /^Now: Deep work · 2 · No timer$/);
});

test('昨天留下的时段、已经去掉的时段都算空闲', () => {
  assert.equal(menuModel({ focus: { id: 'p2', day: '2026-05-19' } }, { now }).icon, 'idle');
  assert.equal(menuModel({ plans: { [day]: [] }, focus: { id: 'p2', day } }, { now }).icon, 'idle');
});

test('点击结果换成网址，认不出来的忽略', () => {
  const u = 'http://127.0.0.1:8765/';
  assert.equal(linkFor('open', u), u + '#garden');
  assert.equal(linkFor('start p2', u), u + '#today/start/p2');
  assert.equal(linkFor('start ../x', u), null);
  assert.equal(linkFor('nope', u), null);
});

test('跨午夜沿用昨天的时段，今天同名项不会被标成已启动', () => {
  const start = new Date(2026, 4, 20, 23, 40);
  const cfg = { focus: { day, id: 'p2', start: +start, end: +start + 120 * 60000 } };
  const active = menuModel(cfg, { now: new Date(2026, 4, 21, 0, 5) });
  assert.equal(active.icon, 'deep');
  assert.match(active.header, /95 分钟/);
  assert.ok(active.items.every(item => !item.current));
  assert.equal(menuModel(cfg, { now: new Date(2026, 4, 21, 1, 40) }).icon, 'idle');
});

test('按系统选显示脚本，用到的文件都在；其他系统不显示', () => {
  for (const [platform, ext, variants] of [['darwin', 'svg', ['']], ['win32', 'ico', ['', '-white']]]) {
    const [script, icons] = trayHost(platform).args.slice(-2);
    assert.ok(fs.existsSync(script), script);
    for (const name of ['idle', ...menuModel(null, { now }).items.map(i => i.icon)])
      for (const v of variants) assert.ok(fs.existsSync(`${icons}/${name}${v}.${ext}`), `${platform} ${name}${v}`);
  }
  assert.equal(trayHost('linux'), null);
  assert.equal(startTray({ host: null }), null);
});

test('托盘脚本只含 ASCII，且不使用会吞掉标准输入的 $input', () => {
  const ps1 = fs.readFileSync(trayHost('win32').args.at(-2), 'utf8');
  assert.doesNotMatch(ps1, /[^\x00-\x7f]/);
  assert.doesNotMatch(ps1, /\$input\b/i);
});

test('与显示脚本的往来：发送 ASCII 菜单，点击转成动作，停止时只关标准输入', { timeout: 10000 }, async () => {
  // 假的显示脚本：收到菜单后依次“点”打开、第二个时段和退出；标准输入关闭后才退出。
  const fake = `
    let sent = false;
    process.stdin.setEncoding('utf8').on('data', d => {
      if (sent) return; sent = true;
      const m = JSON.parse(d.split('\\n')[0]);
      process.stdout.write((/[^\\x00-\\x7f]/.test(d) ? 'bad' : 'open') + '\\nstart ' + m.items[1].id + '\\nquit\\n');
    }).on('end', () => process.exit(0));`;
  const opened = [], errors = [];
  let tray;
  await new Promise(resolve => {
    tray = startTray({
      getCfg: () => null, zh: true, url: 'http://x/', open: u => opened.push(u), onQuit: resolve, onError: e => errors.push(e),
      host: { cmd: process.execPath, args: ['-e', fake], kill: false }
    });
  });
  tray.stop();
  assert.deepEqual(opened, ['http://x/#garden', 'http://x/#today/start/p2']);
  assert.deepEqual(errors, []);
});

test('显示脚本启动失败时报告原因', { timeout: 10000 }, async () => {
  const message = await new Promise(onError => startTray({
    getCfg: () => null, zh: true, url: '', open() {}, onQuit() {}, onError,
    host: { cmd: process.execPath, args: ['-e', 'console.error("no tray"); process.exitCode = 1'], kill: false }
  }));
  assert.equal(message, 'no tray');
});

test('Windows：托盘脚本能显示菜单，标准输入关闭后正常退出', { skip: process.platform !== 'win32', timeout: 40000 }, async () => {
  const { cmd, args } = trayHost();
  // 先只检查语法，出错时信息更清楚。
  execFileSync(cmd, ['-NoProfile', '-Command',
    `$e = $null; [void][Management.Automation.Language.Parser]::ParseFile('${args.at(-2).replaceAll("'", "''")}', [ref]$null, [ref]$e); if ($e) { throw $e[0] }`]);
  const r = await new Promise(resolve => {
    const child = execFile(cmd, args, { windowsHide: true, timeout: 30000 }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    child.stdin.write(JSON.stringify(menuModel(null, { now, zh: false })) + '\n');
    setTimeout(() => child.stdin.end(), 5000); // 留出 PowerShell 启动和画菜单的时间
  });
  assert.deepEqual(r, { code: 0, stdout: '', stderr: '' });
});
