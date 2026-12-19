import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuModel, linkFor } from '../mac/menubar.js';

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
