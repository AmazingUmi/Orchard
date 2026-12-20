import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  changes, reconcile, normCfg, prepareImport, validTree, indexTasks,
  blank as createTask, applyStatus, soilList, instruction,
} from '../web/model.js';

const blank = () => ({ title: '', parent: null, checks: {}, updated: 0 });
const initial = () => ({
  tasks: { root: blank(), a: { ...blank(), parent: 'root', status: '待处理' } },
  bag: {},
  cfg: normCfg({}),
});

test('新建和导入沿用相同任务默认值，逐次派发、返工和验收不重复计数', () => {
  const t = createTask('root', 3);
  const imported = prepareImport({ v: 2, tasks: { b: { title: '', parent: 'root', order: 3 } } }, initial());
  assert.deepEqual(imported.tasks.b, { ...t, created: 0, updated: 0, sentText: '' });
  assert.equal(t.status, '待处理');
  t.kind = '派';
  applyStatus(t, '进行中', 10);
  applyStatus(t, '进行中', 12);
  applyStatus(t, '待检验', 15);
  applyStatus(t, '返工', 20);
  applyStatus(t, '返工', 22);
  applyStatus(t, '进行中', 30);
  applyStatus(t, '通过', 40);
  applyStatus(t, '通过', 41);
  assert.equal(t.sentAt, 10);
  assert.deepEqual(t.sentLog, [10, 30]);
  assert.equal(t.redoAt, 20);
  assert.deepEqual(t.redoLog, [20]);
  assert.equal(t.doneAt, 40);
  applyStatus(t, '返工', 50);
  assert.equal(t.doneAt, null);
  assert.deepEqual(t.redoLog, [20, 50]);
  assert.equal(t.redoAt, 50);
  const legacy = { kind: '派', sentAt: 1, redoAt: 2 };
  applyStatus(legacy, '进行中', 3);
  applyStatus(legacy, '返工', 4);
  assert.deepEqual(legacy.sentLog, [1, 3]);
  assert.deepEqual(legacy.redoLog, [2, 4]);
});

test('派发指令包括稳定 ID、层级、检验要求和土壤，兼容旧版土壤与不可撤回提示', () => {
  const task = { ...createTask('parent', 1), title: ' 写摘要 ', check: '核对字数' };
  task.checks.undo = false;
  const root = { soil: { bg: '实验\n背景', terms: '术语表', data: ' ' } };
  const soil = soilList(root);
  assert.deepEqual(soil.map((e) => e.k), ['bg', 'terms']);
  const render = (r) => instruction(task, ['课题', '撰写'], r, undefined, 't42');
  const text = render(root);
  assert.equal(text, render({ soil }));
  assert.match(text, /^任务：写摘要\n果园任务 ID：t42\n所属：课题 › 撰写/);
  assert.match(text, /我会这样检验：核对字数/);
  assert.match(text, /项目背景：\n背景：\n- 实验 背景\n术语与约定：\n- 术语表/);
  assert.match(text, /等我确认/);
  assert.match(text, /若已连接果园 MCP.*待检验.*由我验收/);
  assert.doesNotMatch(instruction(task, [], root), /果园任务 ID|果园 MCP/);
  task.checks.undo = true;
  assert.doesNotMatch(render(root), /等我确认/);
});

test('任务索引按同级次序排列，正确统计多棵树和折叠分支', () => {
  const tasks = new Map([
    ['leaf', { parent: 'branch', order: 0 }],
    ['b', { parent: 'first', order: 2 }],
    ['second', { parent: null, order: 2 }],
    ['branch', { parent: 'first', order: 1, collapsed: true }],
    ['c', { parent: 'first', order: 2 }],
    ['first', { parent: null, order: 1 }],
  ]);
  const index = indexTasks(tasks);
  assert.deepEqual(index.kids(null), ['first', 'second']);
  assert.deepEqual(index.kids('first'), ['branch', 'b', 'c']);
  assert.deepEqual(index.kids('leaf'), []);
  assert.equal(index.root('leaf'), 'first');
  assert.equal(index.root('second'), 'second');
  assert.equal(index.size('first'), 5);
  assert.equal(index.size('branch'), 2);
  assert.equal(index.size('second'), 1);
  tasks.get('branch').parent = 'second';
  const moved = indexTasks(tasks);
  assert.equal(moved.root('leaf'), 'second');
  assert.equal(moved.size('first'), 3);
  assert.equal(moved.size('second'), 3);
});

test('离线编辑与服务器的不同字段、嵌套勾选项和配置合并', () => {
  const a = initial(),
    b = initial(),
    c = initial();
  b.tasks.a.log = '记录';
  b.tasks.a.checks.ctx = true;
  b.cfg.durs.muse = 35;
  c.tasks.a.checks.goal = true;
  c.cfg.durs.deep = 85;
  c.tasks.a.title = '新名';
  const { result, conflicts } = reconcile(a, b, c);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(result.tasks.a.checks, { goal: true, ctx: true });
  assert.equal(result.tasks.a.title, '新名');
  assert.equal(result.tasks.a.log, '记录');
  assert.equal(result.cfg.durs.deep, 85);
  assert.equal(result.cfg.durs.muse, 35);
  assert.deepEqual(Object.keys(changes(c, result).tasks), ['a']);
});

test('同字段有冲突时以服务端为准，其余本地字段仍保留', () => {
  const a = initial(),
    b = initial(),
    c = initial();
  Object.assign(b.tasks.a, { title: '本地', why: '目的', status: '通过', doneAt: 100 });
  Object.assign(c.tasks.a, { title: '远端', status: '返工', redoLog: [120] });
  const { result, conflicts } = reconcile(a, b, c);
  assert.ok(conflicts.includes('tasks.a.title'));
  assert.ok(conflicts.includes('tasks.a.status'));
  assert.deepEqual(result.tasks.a, { ...c.tasks.a, why: '目的' });
  assert.equal(b.tasks.a.title, '本地');
});

test('另一端删除时不得复活节点，新增子任务不能悬空', () => {
  const a = initial(),
    b = initial(),
    c = initial();
  c.tasks = {};
  b.tasks.a.title = '本地草稿';
  b.tasks.b = { ...blank(), parent: 'a' };
  const { result, conflicts } = reconcile(a, b, c);
  assert.ok(conflicts.length);
  assert.deepEqual(result.tasks, {});
  assert.equal(validTree(result.tasks), true);
});

test('双端分别缩进造成环时阻止保存错误层级', () => {
  const a = initial();
  a.tasks.b = { ...blank(), parent: 'root' };
  const b = structuredClone(a),
    c = structuredClone(a);
  b.tasks.a.parent = 'b';
  c.tasks.b.parent = 'a';
  const { result, conflicts } = reconcile(a, b, c);
  assert.deepEqual(result.tasks, c.tasks);
  assert.deepEqual(conflicts, ['tasks.parent']);
});

test('导入校验拒绝不兼容结构、无效计划和破损历史数据，预览无副作用', () => {
  const state = initial(),
    full = { v: 2, tasks: {}, cfg: {} };
  for (const invalid of [
    { v: 3, tasks: {} },
    { notes: { title: '会议' } },
    { a: { title: '数据', parent: 'missing' } },
    { ...full, tasks: { b: { title: '乙', timeLog: [{ s: 200, e: 100 }] } } },
    { ...full, cfg: { focus: { day: '2026-12-19', id: 'bad', start: 1 } } },
    { ...full, cfg: { durs: { deep: 999 } } },
    {
      ...full,
      cfg: {
        plans: {
          '2026-12-19': [
            { id: 'a', type: 'muse' },
            { id: 'a', type: 'deep' },
          ],
        },
      },
    },
    { ...full, bag: { _b1: { text: '旧想法', seed: { why: 42 } } } },
  ])
    assert.equal(prepareImport(invalid, state, blank), null);
  assert.deepEqual(state, initial());
});

test('合法的旧版任务和长名称种子往返不截断', () => {
  const state = initial(),
    text = '长标题'.repeat(150);
  const info = prepareImport(
    { v: 2, tasks: { old: { title: '旧任务', parent: 'root' } }, bag: { _b2: { text } } },
    state,
    blank
  );
  assert.equal(info.bag._b2.text, text);
  assert.equal(info.tasks.old.parent, 'root');
  assert.equal(prepareImport(state.tasks, state, blank).skip, 2);
});
