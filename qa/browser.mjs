// 浏览器回归测试单独运行，避免给运行时和 node --test 引入浏览器依赖。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { createApp } from '../server/server.js';

const day = (d = new Date()) => d.toLocaleDateString('sv-SE');
const shots = process.env.ORCHARD_SCREENSHOTS;
let browser;
before(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
});
after(async () => browser?.close());

const task = (title, kind = '', status = '待处理', fields = {}) => ({
  title,
  parent: 'root',
  kind,
  status,
  checks: { goal: true, ctx: true, verify: true, undo: true },
  order: 1,
  why: '',
  done: '',
  input: '',
  check: '',
  log: '',
  cause: '',
  created: Date.now() - 60000,
  updated: Date.now() - 60000,
  ...fields,
});
const tree = (tasks = {}, cfg) => ({
  tasks: { root: task('课题', '', '待处理', { parent: null, planted: true }), ...tasks },
  cfg,
});
const one = tree({ a: task('待派', '派') });
const two = tree({
  a: task('甲任务', '派'),
  second: task('乙树', '', '待处理', { parent: null, planted: true }),
  b: task('乙任务', '人', '待处理', { parent: 'second' }),
});
const save = (p) =>
  p.waitForFunction(() => ['已保存', 'Saved'].includes(document.querySelector('#sync span')?.textContent));
const shot = async (p, name) => {
  if (shots) await p.screenshot({ path: path.join(shots, name + '.png'), animations: 'disabled' });
};
const click = async (p, ...selectors) => {
  for (const sel of selectors) await p.click(sel);
};
const open = (p, id = 'a') => click(p, '[data-tree=root]', '.row[data-id=' + id + '] .kd');
const enter = (p, id) => click(p, '#tab-today', '#left [data-blk="start:p' + id + '"]', '#dur-ok');
const backup = async (p) => {
  await click(p, '#b-more', '#b-backup');
  return JSON.parse(await p.inputValue('#ov-t'));
};
const preview = async (p, d) => {
  await p.fill('#ov-t', JSON.stringify(d));
  await p.click('#ov-i');
};
const screenshotMobile = { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } };

function check(name, initial, run, opts = {}) {
  test(name, { timeout: 30000 }, async (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orchard-ui-'));
    const app = createApp({ dataDir: dir, snapshots: false, log: () => {} });
    const errors = [],
      streams = new Set();
    app.db.apply(initial);
    app.server.on('request', (req, res) => {
      if (req.url === '/api/events') {
        streams.add(res);
        res.on('close', () => streams.delete(res));
      }
    });
    app.server.listen(0, '127.0.0.1');
    await once(app.server, 'listening');
    const url = 'http://127.0.0.1:' + app.server.address().port + '/';
    const ctx = await browser.newContext({
      locale: 'zh-CN',
      reducedMotion: 'reduce',
      viewport: { width: 1360, height: 880 },
      ...opts.context,
    });
    t.after(async () => {
      await ctx.close();
      app.server.closeAllConnections();
      await new Promise((resolve) => app.server.close(resolve));
      fs.rmSync(dir, { recursive: true, force: true });
    });
    await ctx.route('https://**/*', (r) => r.abort());
    await ctx.addInitScript((deny) => {
      window.copies = [];
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            if (deny) throw Error('denied');
            window.copies.push(text);
          },
        },
      });
    }, opts.deny || false);
    const page = async (hash = '', setup = async () => {}) => {
      const p = await ctx.newPage();
      p.setDefaultTimeout(6000);
      p.on('pageerror', (e) => errors.push(e.message));
      await setup(p);
      await p.goto(url + hash, { waitUntil: 'domcontentloaded' });
      await p.waitForSelector('#left>:not(.loading)');
      if (!(await p.isVisible('#retry'))) await save(p);
      return p;
    };
    const p = await page(opts.hash, opts.setup);
    const post = async (batch) => {
      const response = await fetch(url + 'api/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      });
      assert.equal(response.status, 200);
      await response.json();
    };
    await run({ p, page, read: () => app.db.state(), app, streams, post, url });
    assert.deepEqual(errors, []);
  });
}

check('01 播种、键盘拆分、指令、验收、入仓、拿回、统计导航', {}, async ({ p, read }) => {
  await p.click('[data-a=seed]');
  await p.fill('.root .t', '课题');
  assert.equal(await p.isDisabled('#d-plant'), true);
  await click(p, '[data-c=goal]', '#d-plant');
  await p.fill('[data-snew=bg]', '共享背景');
  await p.click('[data-a=first]');
  await p.fill('.row.sel .t', '撰写');
  await p.keyboard.press('Enter');
  await p.fill('.row.sel .t', '旧名');
  await p.keyboard.press('Tab');
  await save(p);
  const id = await p.getAttribute('.row.sel', 'data-id');
  const parent = read().tasks[id].parent;
  assert.equal(read().tasks[parent].title, '撰写');
  await p.keyboard.press('Shift+Tab');
  await click(p, '[data-c=goal]', '[data-c=verify]', '[data-c=ctx]', '#d-take');
  await p.fill('.row.sel .t', '从左边改名');
  assert.match(await p.innerText('#d-pre'), /从左边改名/);
  await p.fill('#d-title', '新名');
  const text = await p.innerText('#d-pre');
  assert.match(text, /任务：新名/);
  assert.match(text, /共享背景/);
  await p.click('#d-copy');
  await save(p);
  assert.equal(await p.evaluate(() => window.copies[0]), text);
  assert.equal(read().tasks[id].parent, read().tasks[parent].parent);
  await enter(p, 1);
  await click(p, '[data-q=receive]', '[data-q="通过"]', '#tab-stats');
  await p.locator('.stats .it .tx').press('Enter');
  assert.equal(await p.inputValue('#d-title'), '新名');
  await click(p, '#tab-stats', '.stats .it .tx', '.row[data-id="' + parent + '"] .kd', '[data-s="通过"]', '#rw-a');
  await save(p);
  assert.ok(read().tasks[read().tasks[id].parent].archived);
  await click(p, '.barn summary', '.barn .plot', '#d-unarch');
  assert.ok(await p.isVisible('#d-arch'));
  await save(p);
  await p.reload();
  await p.waitForSelector('.row');
  assert.equal(await p.locator('.row').count(), 3);
});
check(
  '02 剪贴板拒绝后不记派发、不移出队列',
  tree({ a: task('待派', '派'), b: task('重派', '派', '返工') }),
  async ({ p, read }) => {
    await open(p);
    await p.click('#d-copy');
    assert.equal(await p.evaluate(() => getSelection().toString()), await p.innerText('#d-pre'));
    await enter(p, 1);
    await click(p, '[data-q=send]', '[data-q=resend]');
    await save(p);
    assert.equal(read().tasks.a.status, '待处理');
    assert.equal(read().tasks.b.status, '返工');
    assert.ok(!read().tasks.a.sentLog && !read().tasks.b.sentLog);
    assert.ok(await p.isVisible('[data-q=send]'));
    assert.match(await p.innerText('#d-pre'), /重派/);
  },
  { deny: true }
);
check(
  '03 手机时段预览和活动详情均可返回',
  one,
  async ({ p }) => {
    await p.click('#tab-today');
    await shot(p, 'mobile-plan');
    await click(p, '#left .blk[data-b=p1] .bt', '#right .tx', '[data-back]');
    assert.ok(await p.isVisible('#right.open .bp'));
    await click(p, '#d-close', '#left [data-blk="start:p1"]', '#dur-ok');
    await p.tap('#left .it .tx');
    await p.tap('[data-back]');
    assert.equal(await p.locator('#right.open').count(), 0);
    await shot(p, 'mobile');
    await p.tap('[data-blk=exit]');
    assert.ok(await p.isVisible('.blk'));
  },
  { context: screenshotMobile }
);
check('04 SSE 重连后补齐远端改动再编辑', one, async ({ p, post, read, streams }) => {
  await open(p);
  assert.equal(streams.size, 1);
  for (const res of streams) res.end();
  await p.waitForSelector('#b-more.warn');
  await post({ tasks: { a: { ...read().tasks.a, title: '新名', why: '远端目的' }, b: task('新增') } });
  await save(p);
  assert.equal(await p.inputValue('#d-title'), '新名');
  assert.equal(await p.locator('.row').count(), 3);
  await p.fill('[data-f=log]', '本地检验');
  await save(p);
  assert.equal(read().tasks.a.why, '远端目的');
  assert.equal(read().tasks.a.log, '本地检验');
});
check(
  '05 初次读取失败禁写、重试保留配置',
  tree({}, { verifyCap: 11, durs: { deep: 240 }, plans: { [day()]: [{ id: 'x', type: 'muse' }] } }),
  async ({ p, read }) => {
    assert.ok(await p.isVisible('#retry'));
    assert.equal(await p.locator('[data-a=seed]').count(), 0);
    assert.ok(await p.locator('gy-header').evaluate((el) => el.inert));
    await click(p, '#retry', '[data-tree=root]', '#b-more', '#b-set');
    assert.equal(await p.inputValue('#set-cap'), '11');
    await p.fill('#set-cap', '6');
    await p.click('#set-ok');
    await save(p);
    assert.equal(read().cfg.durs.deep, 240);
    assert.equal(read().cfg.plans[day()][0].id, 'x');
  },
  { setup: (p) => p.route('**/api/state', (r) => r.abort(), { times: 1 }) }
);
check('06 远端删树与本地输入冲突保留草稿', one, async ({ p, read, post }) => {
  await open(p);
  await p.fill('#d-title', '临时改名');
  await post({ del: ['root', 'a'] });
  await p.waitForSelector('#conflict.on');
  await save(p);
  assert.match(await p.inputValue('#drafts'), /临时改名/);
  assert.deepEqual(read().tasks, {});
  await click(p, '#conflict-x', '#tab-today', '#left .blk[data-b=p1] .bt');
  assert.equal(await p.locator('#right .it').count(), 0);
});
check('07 保存失败后保留本地内容，恢复连接后重试', one, async ({ p, read }) => {
  await open(p);
  await p.route('**/api/batch', (r) => r.abort(), { times: 1 });
  await p.fill('#d-title', '新标题');
  await p.waitForSelector('#b-more.warn');
  assert.equal(await p.inputValue('#d-title'), '新标题');
  await save(p);
  assert.equal(read().tasks.a.title, '新标题');
});

const fixed = '2026-12-19';
const when = (s) => new Date(s.includes('T') ? s : fixed + 'T' + s + ':00');
const at = (s) => ({ setup: (p) => p.clock.setFixedTime(when(s)) });
const deep = tree({
  a: task('核对记录', '人', '待处理', { plan: fixed }),
  b: task('整理表格', '人', '待处理', { plan: fixed }),
});
const startDeep = async (p) => {
  await enter(p, 2);
  await p.click('[data-id=a] [data-q=cur]');
};
check(
  '08 详情通过只结算实际工作时间',
  deep,
  async ({ p, read }) => {
    await startDeep(p);
    await p.clock.setFixedTime(when('09:12'));
    await click(p, '#left [data-id=a] .tx', '[data-s="通过"]');
    await save(p);
    assert.equal(read().cfg.focus.cur, null);
    assert.equal(read().tasks.a.spent, 12);
    await p.clock.setFixedTime(when('09:40'));
    await p.click('[data-blk="end:p2"]');
    await save(p);
    assert.equal(read().tasks.a.spent, 12);
    assert.equal(read().tasks.a.timeLog.length, 1);
  },
  at('09:00')
);
check(
  '09 快捷完成和四时显示前到点结算',
  deep,
  async ({ p, read }) => {
    await startDeep(p);
    await p.clock.setFixedTime(when('09:12'));
    await click(p, '[data-id=a] [data-q=done]', '[data-id=b] [data-q=cur]', '#tab-garden');
    await p.clock.setFixedTime(when('11:03'));
    await click(p, '#tab-stats', '[data-rg=day]');
    await save(p);
    assert.equal(read().tasks.a.spent, 12);
    assert.equal(read().tasks.b.spent, 108);
    assert.equal(await p.locator('.f4 .fig b').last().textContent(), '2h');
    await p.click('#tab-today');
    assert.equal(read().cfg.focus.cur, null);
  },
  at('09:00')
);
for (const reload of [true, false]) {
  check(
    reload ? '10 跨日刷新继续原时段' : '11 跨日不刷新归属一致',
    deep,
    async ({ p, read }) => {
      await startDeep(p);
      await save(p);
      await p.clock.setFixedTime(when('2026-12-20T00:05:00'));
      if (reload) await p.reload();
      else await click(p, '#tab-garden', '#tab-today');
      await p.click('[data-blk="end:p2"]');
      await save(p);
      assert.equal(read().tasks.a.spent, 25);
      assert.ok(read().cfg.plans[fixed][1].done);
      assert.equal(read().cfg.plans['2026-12-20'], undefined);
      await click(p, '#rw-x', '#tab-stats', '[data-rg=day]');
      assert.equal(await p.locator('.f4 .fig b').last().textContent(), '5分');
    },
    at('23:40')
  );
}
check(
  '12 明日容量独立于今日计划',
  deep,
  async ({ p }) => {
    await click(p, '#tab-today', '[data-blk="rm:p2"]', '#left [data-blk="start:p4"]', '#dur-ok');
    assert.match(await p.innerText('.sg .meter'), /0\/2 小时/);
  },
  at('09:00')
);
check(
  '13 菜单深链接只启动一次',
  deep,
  async ({ p, read }) => {
    const f = read().cfg.focus;
    assert.equal(f.id, 'p2');
    assert.equal(f.end - f.start, 120 * 60000);
    assert.ok(p.url().endsWith('#today'));
    await p.clock.setFixedTime(when('10:05'));
    await p.reload();
    await p.waitForSelector('.focus');
    assert.equal(read().cfg.focus.start, f.start);
  },
  { hash: '#today/start/p2', ...at('09:00') }
);
check('14 空标题已写目的和土壤不得退格误删', {}, async ({ p, read }) => {
  await p.click('[data-a=seed]');
  await p.fill('[data-f=why]', '目的');
  await p.fill('[data-snew=bg]', '项目背景');
  await save(p);
  await p.locator('.root .t').press('Backspace');
  await save(p);
  assert.equal(Object.values(read().tasks)[0].soil[0].text, '项目背景');
  await click(p, '#d-del', '#toast-u');
  await save(p);
  assert.equal(Object.values(read().tasks)[0].why, '目的');
});
const branch = tree({ b: task('分支', '拆'), c: task('叶子', '人', '待处理', { parent: 'b' }) });
check('15 收获只算叶子且三个视图一致', branch, async ({ p }) => {
  await open(p, 'b');
  await click(p, '[data-s="通过"]', '.row[data-id=c] .kd', '[data-s="通过"]');
  await p.waitForSelector('#rw.on');
  assert.match(await p.innerText('#rw-p'), /1 颗苹果/);
  await click(p, '#rw-a', '#tab-today');
  assert.equal(await p.innerText('.th .basket b'), '1');
  await p.click('#tab-stats');
  assert.equal(await p.innerText('.fig.big b'), '1');
});
check('16 删除最后一片叶子重新检查果仓', branch, async ({ p, read }) => {
  await open(p, 'c');
  await click(p, '[data-s="通过"]', '#rw-a', '.barn summary', '.barn .plot', '.row[data-id=c] .rm');
  await save(p);
  assert.ok(!read().tasks.root.archived);
  assert.ok(!(await p.isVisible('.barnnote')));
});
check(
  '17 延迟弹窗前已返工不能归档',
  one,
  async ({ p, read }) => {
    await open(p);
    await click(p, '[data-s="通过"]', '[data-s="返工"]');
    await wait(850);
    assert.ok(!(await p.isVisible('#rw')));
    assert.ok(!read().tasks.root.archived);
  },
  { context: { reducedMotion: 'no-preference' } }
);
check(
  '18 两种返工入口共用派发逻辑，个人返工不派发',
  tree({
    a: task('自己返工', '人', '返工'),
    b: task('重派', '派', '返工'),
  }),
  async ({ p, read }) => {
    await open(p, 'b');
    await p.click('#d-copy');
    await save(p);
    assert.equal(read().tasks.b.status, '进行中');
    await p.click('[data-s="返工"]');
    await enter(p, 1);
    assert.equal(await p.locator('[data-id=a] [data-q=resend]').count(), 0);
    await click(p, '[data-q=resume]', '[data-q=resend]');
    await save(p);
    assert.equal(read().tasks.a.status, '进行中');
    assert.equal(read().tasks.a.sentLog, undefined);
    assert.equal(read().tasks.b.sentLog.length, 2);
    assert.equal(await p.evaluate(() => window.copies.length), 2);
  }
);
const soil = tree({ a: task('补充背景', '派', '返工', { checks: { goal: true, verify: true, ctx: false } }) });
check('19 返工不影响归类建议中的土壤入口', soil, async ({ p }) => {
  await open(p);
  await p.click('[data-cz="背景缺失"]');
  assert.ok(await p.isVisible('#d-cause [data-gosoil]'));
  await p.click('[data-cz="指令不清"]');
  assert.ok(await p.isVisible('#d-sug [data-gosoil]'));
  assert.ok(!(await p.isVisible('#d-cause [data-gosoil]')));
});

check('20 种子袋长标题、目的、完成标准、土壤和移入树', {}, async ({ p, read }) => {
  await p.keyboard.press('Alt+s');
  await p.fill('#bagi', '想法');
  await p.keyboard.press('Enter');
  await click(p, '[data-a=seed]', '[data-bsow]');
  const title = '想法'.repeat(150) + '最后一行';
  await p.fill('#d-title', title);
  await p.fill('[data-f=why]', '目的');
  await p.fill('[data-f=done]', '交付物');
  await p.fill('[data-snew=bg]', '背景');
  await click(p, '[data-c=goal]', '#d-tobag');
  await save(p);
  assert.equal(Object.values(read().bag)[0].text, title);
  await click(p, '#bagb', '[data-bsow]');
  await save(p);
  const t = Object.values(read().tasks)[0];
  assert.deepEqual(
    [t.title, t.why, t.done, t.soil[0].text, t.checks.goal],
    [title, '目的', '交付物', '背景', true]
  );
  await click(p, '#d-plant', '#bagb');
  await p.fill('#bagi', '叶子');
  await p.keyboard.press('Enter');
  await p.click('#bagb');
  await p.selectOption('.bagp .bagsel', { label: title });
  await save(p);
  assert.equal(Object.keys(read().bag).length, 0);
  assert.ok(Object.values(read().tasks).some((t) => t.title === '叶子' && t.parent));
});
check('21 导入预览、去重、活动时段立即恢复', one, async ({ p, read }) => {
  const before = await backup(p);
  await preview(p, before);
  await p.click('#ov-confirm');
  await save(p);
  assert.equal(Object.keys(read().tasks).length, 2);
  const focus = { day: day(), id: 'p2', start: Date.now(), end: Date.now() + 7200000, cur: null };
  await backup(p);
  await preview(p, {
    ...before,
    tasks: { ...before.tasks, b: task('增加', '人') },
    cfg: { ...before.cfg, focus, verifyCap: 7 },
  });
  assert.equal(read().tasks.b, undefined);
  assert.match(await p.innerText('#ov-preview'), /新增 1 个任务/);
  await click(p, '#ov-confirm', '#tab-today');
  await save(p);
  assert.equal(await p.innerText('.focus .fh2'), '深耕');
  assert.equal(read().cfg.verifyCap, 7);
  assert.equal(read().tasks.b.title, '增加');
  await p.reload();
  await p.waitForSelector('.focus');
  assert.equal(read().cfg.focus.start, focus.start);
});
check('22 拒绝非备份和循环引用，保留合法旧格式', {}, async ({ p, read }) => {
  await backup(p);
  for (const data of [
    { notes: { title: '只是笔记' }, settings: { mode: 'work' } },
    { a: task('环', '', '待处理', { parent: 'a' }) },
  ]) {
    await preview(p, data);
    assert.ok(!(await p.isVisible('#ov-confirm')));
    assert.deepEqual(read().tasks, {});
    assert.match(await p.innerText('#toast-t'), /有效的备份/);
  }
  await preview(p, one.tasks);
  await p.click('#ov-confirm');
  await save(p);
  assert.equal(read().tasks.a.title, '待派');
});
check(
  '23 旧浏览器数据迁移',
  {},
  async ({ p, read }) => {
    await p.click('#mig-y');
    await save(p);
    assert.equal(read().cfg.verifyCap, 8);
    assert.equal(read().bag._b1.text, '旧种子');
    assert.equal(read().tasks.a.title, '待派');
  },
  {
    setup: (p) =>
      p.addInitScript((tasks) => {
        localStorage.setItem('zhiye.tasks.v1', JSON.stringify(tasks));
        localStorage.setItem('zhiye.bag.v1', JSON.stringify({ _b1: { text: '旧种子' } }));
        localStorage.setItem('zhiye.cfg.v1', JSON.stringify({ verifyCap: 8 }));
      }, one.tasks),
  }
);
check('24 浏览器前进后退与直接切换树重新绑定详情', two, async ({ p, read, url }) => {
  await open(p);
  await click(p, '[data-a=garden]', '[data-tree=second]', '.row[data-id=b] .kd', '#d-title');
  await p.goBack();
  await p.waitForSelector('.plots');
  await p.goBack();
  await p.waitForSelector('.row[data-id=a]');
  assert.equal(await p.inputValue('#d-title'), '课题');
  await p.goForward();
  await p.waitForSelector('.plots');
  await p.goForward();
  await p.waitForSelector('.row[data-id=b]');
  await click(p, '.row[data-id=b] .kd', '#d-title');
  await p.goto(url + '#tree-root');
  await p.waitForSelector('.row[data-id=a]');
  assert.equal(await p.inputValue('#d-title'), '课题');
  await p.fill('#d-title', '改名');
  await save(p);
  assert.equal(read().tasks.b.title, '乙任务');
});
check('25 编辑土壤后立即带入指令', one, async ({ p }) => {
  await open(p);
  await p.click('[data-a=soil]');
  await p.waitForSelector('[data-snew=bg]:focus');
  await p.fill('[data-snew=bg]', '背景');
  await p.keyboard.press('Enter');
  await p.keyboard.insertText('第二点');
  await p.click('.row[data-id=a] .kd');
  assert.match(await p.innerText('#d-pre'), /第二点/);
});
const switchLanguage = async (p) => click(p, '#b-more', '#b-set', '[data-lang=en]', '#set-ok');
check('26 英文占位与辅助标签、预览键盘操作', two, async ({ p }) => {
  await switchLanguage(p);
  await p.waitForSelector('html[lang=en] .plot');
  await open(p);
  await p.locator('.row[data-id=a] .t').press('Enter');
  assert.equal(await p.getAttribute('.row[data-id=a] .lfst', 'aria-label'), 'To do');
  assert.match(
    await p.locator('.row.sel .t').evaluate((el) => getComputedStyle(el, '::before').content),
    /Write a task/
  );
  await click(p, '#tab-today', '#left .blk[data-b=p1] .bt');
  await p.locator('#right .tx').press('Enter');
  assert.equal(await p.inputValue('#d-title'), '甲任务');
});
check('27 验收上限二次确认、在路上按树筛选', two, async ({ p, read }) => {
  await click(p, '#b-more', '#b-set');
  await p.fill('#set-cap', '1');
  await p.click('#set-ok');
  await click(p, '[data-tree=second]', '.row[data-id=b] .kd', '.kinds [data-k="派"]', '#d-copy');
  await enter(p, 1);
  await p.click('#left [data-q=send]');
  await save(p);
  assert.equal(await p.innerText('[data-q=send]'), '仍要派发');
  assert.equal(read().tasks.a.status, '待处理');
  await p.click('[data-q=send]');
  await save(p);
  assert.equal(read().tasks.a.status, '进行中');
  assert.equal(await p.locator('.inflight .it').count(), 2);
  await p.click('[data-tf=root]');
  assert.equal(await p.locator('.inflight .it').count(), 1);
  assert.ok(await p.isVisible('.inflight [data-id=a]'));
});
const backWhileEditing = async (p) => {
  await click(
    p,
    '[data-tree=root]',
    '#tab-today',
    '#left .blk[data-b=p2] .bt',
    '#right .it[data-id=b] .tx',
    '#d-title'
  );
  await p.goBack();
  await p.waitForSelector('.row[data-id=a]');
  assert.deepEqual(await p.locator('.tabs [aria-selected=true]').allTextContents(), ['林间']);
  assert.equal(await p.inputValue('#d-title'), '课题');
  assert.match(await p.innerText('#d-del'), /这棵树/);
};
const animations = { context: { reducedMotion: 'no-preference' } };
check(
  '28 编辑另一棵树时后退，显示和实际改名对象一致',
  two,
  async ({ p, read }) => {
    await backWhileEditing(p);
    await shot(p, 'back');
    await p.fill('#d-title', '改名');
    await save(p);
    assert.equal(read().tasks.root.title, '改名');
    assert.equal(read().tasks.b.title, '乙任务');
  },
  animations
);
check('29 持续写失败不刷新、不丢草稿', one, async ({ p, app, read }) => {
  await open(p);
  const original = app.db.apply;
  app.db.apply = () => {
    throw Error('write failure');
  };
  await p.fill('#d-title', '新标题');
  await p.waitForSelector('#b-more.warn');
  await switchLanguage(p);
  await p.waitForFunction(() => document.querySelector('#toast-t').textContent.includes('暂不切换'));
  assert.equal(await p.inputValue('#d-title'), '新标题');
  assert.equal(await p.getAttribute('html', 'lang'), 'zh-CN');
  app.db.apply = original;
  await switchLanguage(p);
  await p.waitForSelector('html[lang=en] .row');
  assert.equal(read().tasks.a.title, '新标题');
});
check('30 第 31 个时段刷新并移动后仍保留', {}, async ({ p, read }) => {
  await p.click('#tab-today');
  await p.evaluate(() => {
    for (let i = 0; i < 27; i++) document.querySelector('[data-blk="add:deep"]').click();
  });
  await save(p);
  const last = read().cfg.plans[day()].at(-1).id;
  await p.reload();
  await p.waitForSelector('.blk');
  assert.equal(await p.locator('.blk').count(), 31);
  await p.click('[data-blk="up:p2"]');
  await save(p);
  assert.equal(read().cfg.plans[day()].length, 31);
  assert.equal(read().cfg.plans[day()].at(-1).id, last);
});
check(
  '31 后退后不保留指向乙任务的旧删除按钮，明确删除甲树并撤销',
  two,
  async ({ p, read }) => {
    await backWhileEditing(p);
    assert.ok(!(await p.isVisible('#right [data-back]')));
    await p.click('#d-del');
    await save(p);
    assert.deepEqual(Object.keys(read().tasks).sort(), ['b', 'second']);
    await p.click('#toast-u');
    await save(p);
    assert.equal(Object.keys(read().tasks).length, 4);
  },
  animations
);

const now = +when('19:00'),
  minute = 60000;
const log = Array.from({ length: 50 }, (_, i) => ({ s: now - (100 - i) * minute, e: now - (99 - i) * minute }));
check(
  '32 历史统计保留第 51 段、第 31 次派发返工和最近年份',
  tree({
    early: task('前年', '派', '通过', { doneAt: +new Date('2024-01-05T11:25:00') }),
    latest: task('今日', '人', '通过', { doneAt: now - minute }),
    a: task('专注', '人', '待处理', { timeLog: log, spent: 50, plan: fixed }),
    b: task('派发', '派', '待处理', {
      sentLog: log.slice(0, 30).map((x) => x.s),
      redoLog: log.slice(0, 30).map((x) => x.e),
    }),
  }),
  async ({ p, read }) => {
    await startDeep(p);
    await p.clock.setFixedTime(new Date(now + minute));
    await click(p, '[data-q=stop]', '#tab-garden');
    await open(p, 'b');
    await click(p, '#d-copy', '[data-s="返工"]', '#tab-stats', '[data-rg=all]');
    await save(p);
    assert.equal(read().tasks.a.timeLog.length, 51);
    assert.deepEqual(await p.locator('.f4 .fig>b').allTextContents(), ['4', '31', '31', '51分']);
    assert.equal(await p.locator('.bars .on em').innerText(), '1');
    assert.equal(
      await p.locator('.bars em').evaluateAll((els) => els.reduce((s, e) => s + Number(e.textContent), 0)),
      2
    );
    await shot(p, 'stats');
  },
  at('19:00')
);
check(
  '33 修枝与顶部种子袋丢弃后撤销恢复原 ID 及附带内容',
  {
    bag: { _b1: { text: '珍贵想法', created: 123, seed: { why: '初衷' } } },
  },
  async ({ p, read }) => {
    await enter(p, 4);
    await p.click('[data-bagdel]');
    await save(p);
    assert.deepEqual(read().bag, {});
    await click(p, '#toast-u', '#bagb', '[data-bdel]', '#toast-u');
    await save(p);
    assert.equal(read().bag._b1.seed.why, '初衷');
    assert.equal(read().bag._b1.created, 123);
  }
);
check('34 无关返工原因不显示去补土壤按钮', soil, async ({ p }) => {
  await open(p);
  await p.click('[data-cz="能力不足"]');
  assert.equal(await p.locator('#d-cause [data-gosoil]').evaluate((el) => getComputedStyle(el).display), 'none');
  assert.ok(await p.isVisible('#d-sug [data-gosoil]'));
});
check(
  '35 修枝定位或拆分，巡园接收结果、返工与复验',
  tree({
    x: task('上级', '拆', '待处理', { collapsed: true }),
    a: task('需要拆分', '拆', '待处理', { parent: 'x' }),
    b: task('发给 agent', '派'),
  }),
  async ({ p, read }) => {
    await enter(p, 4);
    await shot(p, 'prune');
    await p.click('[data-q=locate]');
    assert.equal(await p.inputValue('#d-title'), '需要拆分');
    assert.ok(await p.isVisible('.row[data-id=a].sel'));
    await click(p, '#tab-today', '[data-q=split]');
    await p.keyboard.insertText('新子任务');
    await save(p);
    assert.ok(Object.values(read().tasks).some((t) => t.parent === 'a' && t.title === '新子任务'));
    await click(p, '#tab-today', '[data-blk=exit]');
    await enter(p, 1);
    await p.click('[data-q=send]');
    await p.click('.inflight .tx');
    await p.fill('#d-title', '修订后任务');
    await p.click('.sent-copy summary');
    assert.match(await p.innerText('.sent-copy pre'), /发给 agent/);
    await shot(p, 'patrol');
    await click(p, '[data-q=receive]', '[data-q="返工"]', '[data-q=resend]');
    await save(p);
    assert.equal(read().tasks.b.sentLog.length, 2);
    assert.match(read().tasks.b.sentText, /修订后任务/);
    await click(p, '[data-q=receive]', '[data-q="通过"]');
    await save(p);
    assert.equal(read().tasks.b.status, '通过');
  }
);
check('36 示例数据和时段增删、移动、撤销、自定义时长', {}, async ({ p, read }) => {
  await click(
    p,
    '[data-a=sample]',
    '#tab-today',
    '[data-blk="add:deep"]',
    '[data-blk="down:p1"]',
    '[data-blk="rm:p3"]',
    '#toast-u'
  );
  await save(p);
  assert.equal(Object.keys(read().tasks).length, 16);
  assert.deepEqual(
    read().cfg.plans[day()].map((b) => b.type),
    ['deep', 'patrol', 'muse', 'prune', 'deep']
  );
  await click(p, '#b-more', '#b-set');
  await p.fill('[data-dur=deep]', '4');
  await p.click('#set-ok');
  assert.ok(await p.isVisible('#set'));
  await p.fill('[data-dur=deep]', '65');
  await click(p, '#set-ok', '#left [data-blk="start:p2"]', '#dur-ok');
  await save(p);
  assert.equal(read().cfg.focus.end - read().cfg.focus.start, 65 * minute);
});
check('37 双标签正常推送、文件备份和删除后恢复', one, async ({ p, page, read }) => {
  const other = await page('#tree-root');
  await other.click('.row[data-id=a] .kd');
  await open(p);
  await p.fill('#d-title', '双端同步');
  await save(p);
  await other.waitForFunction(() => document.querySelector('#d-title')?.value === '双端同步');
  await backup(p);
  const download = p.waitForEvent('download');
  await p.click('#ov-d');
  const file = await (await download).path();
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).tasks.a.title, '双端同步');
  await click(p, '#ov-x', '.row[data-id=a] .rm');
  await save(p);
  await other.waitForSelector('.row[data-id=a]', { state: 'detached' });
  await backup(p);
  await p.setInputFiles('#ov-fi', file);
  await p.click('#ov-confirm');
  await save(p);
  assert.equal(read().tasks.a.title, '双端同步');
  assert.equal(await other.innerText('.row[data-id=a] .t'), '双端同步');
});

// 把第一次写请求停在浏览器一侧，模拟发送期间服务端和输入框又发生变化。
async function holdFirstWrite(p) {
  let release, started;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const waiting = new Promise((resolve) => {
    started = resolve;
  });
  await p.route(
    '**/api/batch',
    async (r) => {
      started();
      await pending;
      await r.continue();
    },
    { times: 1 }
  );
  return { release, waiting };
}
check('38 写请求等待期间收到远端消息，409 后合并字段且保留后续输入', one, async ({ p, read, post }) => {
  await open(p);
  const held = await holdFirstWrite(p);
  const stale = p.waitForResponse((r) => r.url().endsWith('/api/batch') && r.status() === 409);
  await p.fill('[data-f=log]', '一');
  await held.waiting;
  await p.fill('[data-f=log]', '第二稿');
  await post({ tasks: { a: { ...read().tasks.a, title: '远端名称', why: '新增目的' } } });
  held.release();
  await stale;
  await save(p);
  const row = read().tasks.a;
  assert.deepEqual([row.log, row.why, row.title], ['第二稿', '新增目的', '远端名称']);
  assert.equal(await p.inputValue('#d-title'), '远端名称');
  assert.ok(!(await p.isVisible('#conflict')));
});
check('39 同字段冲突保留服务端和本地两份内容', one, async ({ p, read, post }) => {
  await open(p);
  await p.fill('#d-title', '本地草稿');
  await post({ tasks: { a: { ...read().tasks.a, title: '已存版本' } } });
  await p.waitForSelector('#conflict.on');
  await save(p);
  assert.equal(read().tasks.a.title, '已存版本');
  assert.match(await p.inputValue('#drafts'), /本地草稿/);
  await click(p, '#conflict-x', '#b-more', '#b-conflict');
  assert.ok(await p.isVisible('#drafts'));
});
check('40 切换语言要等所有在途写入和新输入确认', one, async ({ p, read }) => {
  await open(p);
  const held = await holdFirstWrite(p);
  await p.fill('#d-title', '第一版');
  await held.waiting;
  await p.fill('#d-title', '最后一次输入');
  await click(p, '#b-more', '#b-set', '[data-lang=en]');
  await p.fill('#set-cap', '9');
  await p.click('#set-ok');
  assert.equal(await p.getAttribute('html', 'lang'), 'zh-CN');
  held.release();
  await p.waitForSelector('html[lang=en] .row');
  assert.equal(read().tasks.a.title, '最后一次输入');
  assert.equal(read().cfg.verifyCap, 9);
});
for (const [n, label, selector] of [
  [41, '改期', '[data-pl=tomorrow]'],
  [42, '改分类', '.kinds [data-k="派"]'],
  [43, '搁置', '[data-s="搁置"]'],
  [44, '删除后撤销', '#d-del'],
  [45, '新增子任务', '[data-split]'],
]) {
  check(
    n + ' 计时中' + label + '只结算一次',
    deep,
    async ({ p, read }) => {
      await startDeep(p);
      await p.clock.setFixedTime(when('09:15'));
      await click(p, '#left [data-id=a] .tx', selector);
      if (n === 44) await p.click('#toast-u');
      await save(p);
      assert.equal(read().cfg.focus.cur, null);
      await p.clock.setFixedTime(when('09:30'));
      await p.click('#tab-today');
      await p.click('[data-blk="end:p2"]');
      await save(p);
      assert.equal(read().tasks.a.spent, 15);
      assert.equal(read().tasks.a.timeLog.length, 1);
    },
    at('09:00')
  );
}
check(
  '46 旧备份的时段已结算时不再重复计时',
  deep,
  async ({ p, read }) => {
    await startDeep(p);
    await save(p);
    const old = await backup(p);
    await p.click('#ov-x');
    await p.clock.setFixedTime(when('09:15'));
    await p.click('[data-q=stop]');
    await save(p);
    await backup(p);
    await preview(p, old);
    await p.click('#ov-confirm');
    await save(p);
    assert.equal(read().cfg.focus.cur, null);
    await p.clock.setFixedTime(when('09:40'));
    await p.click('[data-blk="end:p2"]');
    await save(p);
    assert.equal(read().tasks.a.spent, 15);
  },
  at('09:00')
);
check('47 同一任务远端删除时保留在途修改的草稿', one, async ({ p, post, read }) => {
  const held = await holdFirstWrite(p);
  await open(p);
  await p.fill('#d-title', '延迟提交');
  await held.waiting;
  await post({ del: ['root', 'a'] });
  held.release();
  await p.waitForSelector('#conflict.on');
  await save(p);
  assert.deepEqual(read().tasks, {});
  assert.match(await p.inputValue('#drafts'), /延迟提交/);
});
check(
  '48 手机英文版在路上、接收与修枝拆分',
  tree({
    root: task('Project', '', '待处理', { parent: null, planted: true }),
    a: task('Still working', '派', '进行中'),
    b: task('Break this down', '拆'),
  }),
  async ({ p, read }) => {
    await enter(p, 1);
    await shot(p, 'mobile-en-patrol');
    await p.tap('[data-q=receive]');
    await save(p);
    assert.equal(read().tasks.a.status, '待检验');
    await p.tap('[data-blk=exit]');
    await enter(p, 4);
    await shot(p, 'mobile-en-prune');
    assert.equal(await p.innerText('[data-q=split]'), 'Split further');
    await p.tap('[data-q=split]');
    assert.equal(await p.locator('.row.sel .t:focus').count(), 1);
  },
  { context: { ...screenshotMobile, locale: 'en-US' } }
);

check('49 同级移动、缩进、删除撤销和远端跨树移动后层级与顺序一致', {
  tasks: {
    ...two.tasks,
    root: { ...two.tasks.root, soil: { bg: '甲树背景' } },
    second: { ...two.tasks.second, soil: { bg: '乙树背景' } },
    c: task('分支', '拆', '待处理', { order: 2 }),
  },
}, async ({ p, read, post }) => {
  const rows = () => p.locator('#left .row').evaluateAll((els) => els.map((el) => el.dataset.id));
  await click(p, '[data-tree=root]', '.row[data-id=a] .t');
  await p.keyboard.press('Alt+ArrowDown');
  assert.deepEqual(await rows(), ['root', 'c', 'a']);
  await p.keyboard.press('Tab');
  assert.equal(await p.locator('#stage .hitb[data-id=c]').count(), 1);
  assert.match(await p.innerText('#right .crumb'), /分支/);
  assert.match(await p.innerText('#d-pre'), /甲树背景/);
  await p.click('#d-del');
  assert.deepEqual(await rows(), ['root', 'c']);
  assert.equal(await p.locator('#stage .hit[data-id=c]').count(), 1);
  await p.click('#toast-u');
  assert.deepEqual(await rows(), ['root', 'c', 'a']);
  assert.equal(await p.locator('#stage .hitb[data-id=c]').count(), 1);
  await save(p);
  assert.equal(read().tasks.a.parent, 'c');
  await post({ tasks: { c: { ...read().tasks.c, parent: 'second' } } });
  await p.waitForSelector('.row[data-id=c]', { state: 'detached' });
  assert.deepEqual(await rows(), ['root']);
  await click(p, '#tab-garden', '[data-tree=second]', '.row[data-id=a] .kd');
  assert.deepEqual(await rows(), ['second', 'b', 'c', 'a']);
  assert.match(await p.innerText('#d-pre'), /乙树 › 分支/);
  assert.match(await p.innerText('#d-pre'), /乙树背景/);
  assert.doesNotMatch(await p.innerText('#d-pre'), /甲树背景/);
  await p.fill('#d-title', '新树内修改');
  await save(p);
  assert.equal(read().tasks.a.title, '新树内修改');
});

check('50 选择、改名和土壤编辑保留原树图，同步更新标记与标题', tree({
  a: task('一', '派'), b: task('二', '人', '待处理', { order: 2 }),
}), async ({ p }) => {
  await p.click('[data-tree=root]');
  const svg = await p.locator('#stage svg.tree').elementHandle();
  for (const id of ['a', 'b']) {
    await p.click('.row[data-id=' + id + '] .kd');
    const dot = p.locator('#stage .hit[data-id=' + id + ']');
    for (const attr of ['cx', 'cy'])
      assert.equal(await p.getAttribute('#stage .ring', attr), await dot.getAttribute(attr));
  }
  await p.fill('#d-title', '新名称');
  assert.equal(await p.textContent('#stage [data-id=b] title'), '新名称 · 待处理');
  await p.fill('.row[data-id=a] .t', '改名 <一>');
  assert.equal(await p.textContent('#stage [data-id=a] title'), '改名 <一> · 待处理');
  await p.click('.row.root .t');
  assert.equal(await p.locator('#stage .ring').count(), 0);
  await p.fill('#d-title', '改过的课题');
  assert.match(await p.getAttribute('#stage svg', 'aria-label'), /改过的课题/);
  await p.fill('[data-snew=bg]', '补充背景');
  assert.equal(await p.locator('#stage .soil.r1').count(), 1);
  await save(p);
  assert.ok(await svg.evaluate((el) => el === document.querySelector('#stage svg.tree')));
});

check('51 字体样式下载等待期间仍可编辑，加载完成后启用样式', one, async ({ page, read }) => {
  const gate = Promise.withResolvers();
  try {
    const q = await page('', (p) => p.route('https://cdn.jsdelivr.net/**/style.css', async (route) => {
      await gate.promise;
      await route.fulfill({ contentType: 'text/css', body: ':root{--font-test:ready}' });
    }));
    await open(q);
    await q.fill('#d-title', '字体尚未加载');
    await save(q);
    assert.equal(read().tasks.a.title, '字体尚未加载');
    gate.resolve();
    await q.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--font-test') === 'ready');
    assert.equal(await q.inputValue('#d-title'), '字体尚未加载');
  } finally {
    gate.resolve();
  }
});

check('52 首次同步不重复传输，远端实质更改仍返回完整状态', one, async ({ page, post, read }) => {
  const responses = [];
  const q = await page('#tree-root', async (p) => {
    p.on('response', (r) => {
      if (r.url().endsWith('/api/state')) responses.push(r.status());
    });
  });
  assert.deepEqual(responses, [200, 204]);
  await post({ tasks: { a: { ...read().tasks.a, title: '同步更新' } } });
  await q.waitForFunction(() => document.querySelector('.row[data-id=a] .t')?.textContent === '同步更新');
  assert.deepEqual(responses, [200, 204, 200]);
});

// 记录自然触发的 CSS 事件。截图会直接结束动画，所以要在断言之后再截图。
const watchMotion = (p) => p.evaluate(() => {
  window.motionEvents = [];
  for (const type of ['animationstart', 'animationend']) {
    document.addEventListener(type, (e) => {
      const area = e.target.closest('#stage') ? 'tree' : e.target.closest('.plot') ? 'garden' :
        e.target.closest('#rw') ? 'reward' : 'other';
      window.motionEvents.push([type, area, e.animationName].join(' '));
    }, true);
  }
});
const motion = (p, area, name, count = 1, type = 'animationend') =>
  p.waitForFunction(({ key, count }) => window.motionEvents.filter((event) => event === key).length >= count,
    { key: [type, area, name].join(' '), count });
async function assertRest(p, selector) {
  const running = await p.locator(selector).evaluate((el) =>
    el.getAnimations({ subtree: true }).filter((a) => a.pending || a.playState === 'running')
      .map((a) => a.animationName || a.transitionProperty || 'WAAPI'));
  assert.deepEqual(running, []);
}

check('53 悬停和进树后停止摆动，切换叶子只提示一次并保留选中圆环', tree({
  a: task('一', '派'), b: task('二', '人', '待处理', { order: 2 }),
}), async ({ p }) => {
  await watchMotion(p);
  await p.hover('.plot[data-tree=root]');
  await motion(p, 'garden', 'treeSway');
  await assertRest(p, '.plot[data-tree=root]:hover');
  await p.click('[data-tree=root]');
  await motion(p, 'tree', 'treeSway');
  await assertRest(p, '#stage');
  await p.click('.row[data-id=a] .kd');
  await motion(p, 'tree', 'ringspin');
  await assertRest(p, '#stage');
  await p.click('.row[data-id=b] .kd');
  await motion(p, 'tree', 'ringspin', 2);
  await p.evaluate(() => {
    for (const id of ['a', 'b']) document.querySelector('.row[data-id=' + id + '] .kd').click();
  });
  await motion(p, 'tree', 'ringspin', 3);
  await assertRest(p, '#stage');
  assert.equal(await p.evaluate(() => window.motionEvents.filter((e) => e === 'animationstart tree treeSway').length), 1);
  assert.equal(await p.locator('#stage .ring').count(), 1);
  for (const attr of ['cx', 'cy'])
    assert.equal(await p.getAttribute('#stage .ring', attr), await p.getAttribute('#stage .hit[data-id=b]', attr));
  await shot(p, 'tree-at-rest');
  await p.click('.row.root .t');
  assert.equal(await p.locator('#stage .ring').count(), 0);
}, animations);

check('54 播种、长枝、开花、结果和收获动效完整播放，弹窗停留时静止', {}, async ({ p }) => {
  await watchMotion(p);
  await p.click('[data-a=seed]');
  await p.fill('.root .t', '课题');
  await click(p, '[data-c=goal]', '#d-plant');
  await motion(p, 'tree', 'sink');
  await motion(p, 'tree', 'bumpin');
  await p.waitForSelector('#stage .planting', { state: 'detached' });
  await p.click('[data-a=first]');
  await p.fill('.row.sel .t', '分支');
  await p.click('.row.sel .add');
  await p.fill('.row.sel .t', '成果');
  await motion(p, 'tree', 'grow');
  for (const status of ['待检验', '通过']) {
    await p.evaluate(() => { window.motionEvents = []; });
    await p.click('[data-s="' + status + '"]');
    await motion(p, 'tree', 'leafpop');
    await motion(p, 'tree', 'spark', 6);
    assert.equal(await p.locator('#stage .sp').count(), 6);
    assert.equal(await p.locator('#stage .ring').count(), 1);
    assert.deepEqual(await p.evaluate(() => window.motionEvents.filter((e) => /ringspin|treeSway/.test(e))), []);
    await assertRest(p, '#stage');
  }
  await motion(p, 'reward', 'bob');
  await assertRest(p, '#rw.on');
  await shot(p, 'harvest-at-rest');
  await p.click('#rw-x');
  assert.equal(await p.locator('#rw.on').count(), 0);
}, animations);

check('55 巡园验收保留飞果反馈，飞果移除后结果已保存', tree({
  a: task('收取', '派', '待检验'), b: task('另一件事', '人'),
}), async ({ p, read }) => {
  await watchMotion(p);
  await enter(p, 1);
  await p.click('[data-q="通过"]');
  await motion(p, 'other', 'fly', 1, 'animationstart');
  await p.waitForSelector('.fly', { state: 'detached' });
  await save(p);
  assert.equal(read().tasks.a.status, '通过');
}, animations);

check('56 减少动态效果模式直接显示选中圆环和收获结果', one, async ({ p }) => {
  await watchMotion(p);
  await p.hover('.plot[data-tree=root]');
  await open(p);
  await p.waitForSelector('#stage .ring');
  await p.click('[data-s="通过"]');
  await p.waitForSelector('#rw.on');
  await assertRest(p, '#stage');
  await assertRest(p, '#rw.on');
  assert.deepEqual(await p.evaluate(() => window.motionEvents), []);
});

check('57 网页派发后 MCP 按 ID 回写，网页自动收到结果并验收', one, async ({ p, app, read }) => {
  await open(p);
  await p.fill('[data-f=log]', '原记录');
  await p.click('#d-copy');
  await save(p);
  const text = await p.evaluate(() => window.copies[0]);
  const id = text.match(/^果园任务 ID：(.+)$/m)?.[1];
  assert.equal(id, 'a');

  const bin = path.join(import.meta.dirname, '..', 'bin', 'guoyuan.js');
  const child = spawn(process.execPath, [bin, '--mcp', '--data', path.dirname(app.db.file)], {
    stdio: ['pipe', 'pipe', 'inherit'], timeout: 15000,
  });
  const closed = once(child, 'close');
  const replies = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (id, method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  const request = async (id, method, params) => {
    send(id, method, params);
    const { value } = await replies.next();
    const reply = JSON.parse(value);
    assert.equal(reply.id, id);
    assert.ok(!reply.error && !reply.result.isError, value);
    return reply.result;
  };
  const call = async (id, name, args) =>
    (await request(id, 'tools/call', { name, arguments: args })).structuredContent;
  try {
    const init = await request(1, 'initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'orchard-ui-test', version: '1' },
    });
    assert.equal(init.serverInfo.name, 'guoyuan');
    send(undefined, 'notifications/initialized');
    const { revision, task } = await call(2, 'orchard_get_task', { id });
    assert.equal(task.status, '进行中');
    assert.equal(task.sentText, text);
    await call(3, 'orchard_update_task', { revision, id, changes: { status: '待检验', appendLog: '结果已核对' } });
    await p.waitForSelector('[data-s="待检验"][aria-pressed=true]');
    assert.equal(await p.inputValue('[data-f=log]'), '原记录\n结果已核对');
    await p.click('[data-s="通过"]');
    await save(p);
    assert.equal((await call(4, 'orchard_get_task', { id })).task.status, '通过');
    assert.equal(read().tasks[id].sentLog.length, 1);
  } finally {
    child.stdin.end();
    await closed;
  }
  assert.equal(child.exitCode, 0);
});
