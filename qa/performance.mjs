// 在每个规模下预热一次，随后保留七轮原始测量。数据只写入临时目录。
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/server.js';

function orchard(trees) {
  const now = Date.now();
  const tasks = {};
  const add = (id, parent, order, extra) => {
    tasks[id] = {
      title: '课题 ' + id, parent, order, kind: '', status: '待处理', checks: { goal: true, ctx: true, verify: true, undo: true },
      why: '验证研究方法', done: '核对结果', check: '人工复核', input: '', log: '', created: now, updated: now, ...extra,
    };
  };
  for (let i = 0; i < trees; i++) {
    const root = 'r' + i;
    add(root, null, i, { planted: true });
    for (let j = 0; j < 8; j++) {
      const branch = root + 'b' + j;
      add(branch, root, j);
      for (let k = 0; k < 12; k++) {
        const status = ['待处理', '进行中', '通过', '待检验', '返工', '通过'][k % 6];
        add(branch + 'l' + k, branch, k, {
          kind: ['派', '派', '人', '派', '人', '派', '拆', '人', '派', '派', '派', '人'][k],
          status, ...(status === '通过' ? { doneAt: now } : {}),
        });
      }
    }
  }
  return tasks;
}

async function measure(browser, trees) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orchard-perf-'));
  const app = createApp({ dataDir: dir, snapshots: false });
  const ctx = await browser.newContext({ locale: 'zh-CN', reducedMotion: 'reduce', viewport: { width: 1360, height: 880 } });
  const tasks = orchard(trees);
  const errors = [];
  try {
    app.db.apply({ tasks });
    app.server.listen(0, '127.0.0.1');
    await once(app.server, 'listening');
    const url = 'http://127.0.0.1:' + app.server.address().port + '/';
    await ctx.route('https://**/*', (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('#left .plot')?.offsetWidth) {
          window.gardenReady = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(document, { childList: true, subtree: true });
    });

    async function navigate(query) {
      await p.goto(url + '?' + query, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.gardenReady && document.querySelector('#sync span').textContent === '已保存');
    }
    // 单独加载页面和刚选完任务就重新进入页面，前一轮的绘制与空闲时间不同。
    const loads = [], runs = [];
    for (let round = 0; round <= 7; round++) {
      await navigate('load=' + round);
      loads.push(await p.evaluate(() => window.gardenReady));
    }
    for (let round = 0; round <= 7; round++) {
      await navigate('round=' + round);
      const sample = await p.evaluate(async (trees) => {
        const result = { reloadAfterSelectionMs: window.gardenReady };
        const requests = performance.getEntriesByType('resource').filter((e) => e.name.endsWith('/api/state'));
        result.stateBytes = requests.reduce((sum, e) => sum + e.encodedBodySize, 0);
        const check = (selector, count) => {
          if (document.querySelectorAll(selector).length !== count) throw Error(selector + ' count mismatch');
        };
        // 每次操作均独立触发，再读取布局。此处不含截图、合成或动画时间。
        async function click(key, selector) {
          await new Promise(requestAnimationFrame);
          const target = document.querySelector(selector);
          const start = performance.now();
          target.click();
          void document.body.offsetHeight;
          result[key] = performance.now() - start;
        }
        check('#left [data-tree]', trees);
        await click('todayMs', '#tab-today');
        check('#left .blk', 4);
        await click('previewMs', '#left [data-b=p1] .bt');
        check('#right .bp .it', trees * 8 * 6);
        await click('statsMs', '#tab-stats');
        check('#left .stats .it', trees * 8 * 4);
        await click('gardenMs', '#tab-garden');
        check('#left [data-tree]', trees);
        await click('treeMs', '#left [data-tree=r0]');
        check('#left .row', 105);
        const stage = document.querySelector('#stage svg');
        await click('selectMs', '#left [data-id=r0b0l0].row .kd');
        check('#right[data-task=r0b0l0]', 1);
        await new Promise((resolve) => setTimeout(resolve, 350));
        check('#stage .ring', 1);
        result.treeReplacements = Number(stage !== document.querySelector('#stage svg'));
        return result;
      }, trees);
      assert.deepEqual(errors, []);
      if (round) runs.push({ loadMs: loads[round], ...sample });
    }
    const median = Object.fromEntries(Object.keys(runs[0]).map((k) => {
      const values = runs.map((r) => r[k]).sort((a, b) => a - b);
      return [k, +values[Math.floor(values.length / 2)].toFixed(2)];
    }));
    // 用固定的慢响应检查本地界面是否会等待可选的外部字体。仍不发出实际外网请求。
    const slowFontLoadMs = [];
    let delayed = 0;
    await p.route('https://cdn.jsdelivr.net/**/style.css', async (route) => {
      delayed++;
      await delay(1000);
      await route.fulfill({ contentType: 'text/css', body: '/* delayed */' });
    });
    for (let i = 0; i < 3; i++) {
      await p.goto(url + '?slow=' + i);
      await p.waitForFunction(() => window.gardenReady);
      slowFontLoadMs.push(await p.evaluate(() => window.gardenReady));
    }
    assert.equal(delayed, 3);
    assert.deepEqual(errors, []);
    return { tasks: Object.keys(tasks).length, median, runs, slowFontLoadMs };
  } finally {
    await ctx.close();
    app.server.closeAllConnections();
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
try {
  const results = [];
  for (const n of [1, 10]) results.push(await measure(browser, n));
  console.log(JSON.stringify({ node: process.version, chrome: browser.version(), results }, null, 2));
} finally {
  await browser.close();
}
