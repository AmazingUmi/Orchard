import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { callTool } from '../server/tools.js';
import { blank, prepareImport } from '../web/model.js';

function orchard(t) {
  const db = openDb(':memory:');
  t.after(() => db.close());
  const call = (name, args = {}) => callTool(db, 'orchard_' + name, args);
  const get = id => call('get_task', { id });
  const update = (id, changes, revision = get(id).revision) => call('update_task', { id, revision, changes });
  return { db, call, get, update };
}

test('初始化多级任务，按树序检索、分页并获得派发上下文，备份可以导回', t => {
  const { db, call, get, update } = orchard(t);
  const empty = call('list_tasks');
  assert.equal(empty.total, 0);
  const { treeId, created, revision } = call('create_tree', {
    revision: empty.revision, title: '实验', done: '复现报告',
    soil: [{ k: 'data', text: '输入目录' }],
    tasks: [
      { title: '准备', key: 'first', kind: '拆' },
      { title: '评估', kind: '人', plan: '2028-02-29', size: 2 },
      { title: '整理 CSV', parentKey: 'first', kind: '派', check: '抽查', checks: { goal: true, verify: true, undo: false } },
      { title: '清洗', parentKey: 'first', kind: '派' }
    ]
  });
  assert.equal(get(treeId).task.planted, true);
  const [branch, mine, first, second] = created;
  assert.equal(first.parent, branch.id);
  assert.equal(get(first.id).task.order, 1);
  assert.equal(get(second.id).task.order, 2);
  assert.equal(get(mine.id).task.size, 2);
  assert.deepEqual(call('list_tasks', { treeId }).items.map(it => it.id), [treeId, branch.id, first.id, second.id, mine.id]);
  assert.equal(call('list_tasks', { scope: 'roots' }).total, 1);
  const page = call('list_tasks', { scope: 'leaves', status: '待处理', kind: '派', limit: 1 });
  assert.equal(page.total, 2);
  assert.equal(page.nextOffset, 1);
  assert.equal(call('list_tasks', { kind: '派', offset: page.nextOffset }).items[0].id, second.id);
  assert.equal(call('list_tasks', { query: 'csv' }).items[0].id, first.id);
  const more = call('add_tasks', { revision, parentId: branch.id, tasks: [{ title: '补录' }] });
  assert.equal(get(more.created[0].id).task.order, 3);
  update(treeId, { addSoil: [{ k: 'bg', text: '背景材料' }] });
  const { instruction, ancestors, soil, suggestion } = get(first.id);
  assert.equal(suggestion.action, '可以派，先补背景');
  update(first.id, { checks: { ctx: true } });
  assert.equal(get(first.id).suggestion.action, '可以派，最后一步你来');
  assert.deepEqual(ancestors.map(a => a.title), ['实验', '准备']);
  assert.equal(soil.length, 2);
  for (const word of [first.id, '输入目录', '背景材料', '抽查', '不可撤回']) assert.ok(instruction.includes(word));
  const { seed } = call('add_seed', { revision: get(treeId).revision, text: '备选' });
  assert.deepEqual(call('list_seeds').items, [seed]);
  const imported = prepareImport(db.backup(), { tasks: {}, bag: {} });
  assert.equal(imported.bag[seed.id].text, '备选');
  assert.equal(imported.tasks[first.id].parent, branch.id);
});

test('按字段更新并追加记录，重复开始、返工和重派的日志与网页一致', t => {
  const { call, get, update } = orchard(t);
  const { created: [{ id }] } = call('create_tree', { title: '文献', revision: '0',
    tasks: [{ title: '检索', kind: '派', checks: { ctx: true } }] });
  const sent = update(id, { status: '进行中', appendLog: '开始', checks: { goal: true } });
  assert.equal(update(id, { status: '进行中' }).changed, false);
  const initial = get(id);
  assert.equal(initial.revision, sent.revision);
  assert.equal(initial.task.sentText, initial.instruction);
  assert.deepEqual(initial.task.checks, { goal: true, ctx: true, verify: false, undo: true, learn: false });
  update(id, { status: '待检验', appendLog: '清单已交付' });
  update(id, { status: '返工', cause: '背景缺失' });
  update(id, { status: '进行中', input: '额外资料' });
  const { task } = get(id);
  assert.match(task.sentText, /额外资料/);
  assert.equal(task.sentAt, initial.task.sentAt);
  assert.equal(task.sentLog.length, 2);
  assert.deepEqual(task.redoLog, [task.redoAt]);
  assert.equal(task.log, '开始\n清单已交付');
  assert.equal(task.doneAt, null);
});

test('过期请求、错误字段或无效层级均不部分写入', t => {
  const { db, call, update } = orchard(t);
  const { created: [{ id }], treeId, revision } = call('create_tree', { title: '树', revision: '0', tasks: [{ title: '叶子' }] });
  db.apply({ tasks: { [id]: { ...db.state().tasks[id], title: '网页修改' } } });
  const before = db.snapshot();
  assert.throws(() => update(id, { title: '覆盖' }, revision), /revision/);
  assert.throws(() => call('update_task', { id, changes: { status: '进行中' } }), /revision/);
  for (const changes of [
    {}, { title: ' ' }, { kind: 'agent' }, { status: '通过' }, { sentText: '伪造' }, { parent: id },
    { checks: { learn: 1 } }, { checks: { unknown: false } }, { plan: '2027-02-29' }, { size: 3 },
    { addSoil: [{ k: 'data', text: '仅主干' }] }, JSON.parse('{"__proto__":{"kind":"人"}}')
  ]) assert.throws(() => update(id, changes));
  assert.throws(() => update(treeId, { status: '搁置' }), /主干/);
  for (const bad of [{ key: 'k' }, { parentKey: 'missing' }, { plan: 'bad' }, { title: '' }]) {
    assert.throws(() => call('add_tasks', { revision: before.revision, parentId: treeId,
      tasks: [{ title: '第一项', key: 'k' }, { title: '错误项', ...bad }] }));
  }
  assert.throws(() => call('create_tree', { revision: before.revision, title: '错误树',
    tasks: [{ title: '无效', parentKey: 'x' }] }), /parentKey/);
  assert.deepEqual(db.snapshot(), before);
});

test('播种、归档和人工验收边界，旧数据可追加记录和土壤', t => {
  const { db, call, get, update } = orchard(t);
  const { treeId, revision } = call('create_tree', { revision: '0', title: '种子', planted: false });
  const add = rev => call('add_tasks', { parentId: treeId, revision: rev, tasks: [{ title: '子任务' }] });
  assert.throws(() => add(revision), /播种/);
  const planted = update(treeId, { plant: true });
  const { created: [{ id }] } = add(planted.revision);
  db.apply({ tasks: {
    [treeId]: { ...db.state().tasks[treeId], soil: { bg: '旧背景' } },
    [id]: { title: '旧任务', parent: treeId, status: '进行中' }
  } });
  update(treeId, { addSoil: [{ k: 'terms', text: '新术语' }] });
  update(id, { appendLog: '回填进度' });
  assert.deepEqual(get(id).soil.map(e => e.text), ['旧背景', '新术语']);
  db.apply({ tasks: { [id]: { ...db.state().tasks[id], status: '通过', doneAt: 10 } } });
  assert.throws(() => update(id, { status: '待检验' }), /只读/);
  assert.throws(() => call('add_tasks', { revision: get(id).revision, parentId: id, tasks: [{ title: '误操作' }] }), /只读/);
  db.apply({ tasks: { [treeId]: { ...db.state().tasks[treeId], archived: 20 } } });
  assert.equal(call('list_tasks').total, 0);
  assert.equal(call('list_tasks', { includeArchived: true }).total, 2);
  assert.throws(() => add(get(id).revision), /果仓/);
  assert.equal(get(id).task.doneAt, 10);
});

test('在路上达到上限，改归类仍要确认，成功时结算本人计时且保留设置', t => {
  const { db, get, update, call } = orchard(t);
  const start = Date.now() - 15 * 60000;
  db.apply({
    cfg: { verifyCap: 1, focus: { id: 'p2', start, cur: { id: 'b', s: start, e: start + 10 * 60000 } } },
    tasks: {
      r: { ...blank(null, 1), title: '课题', planted: true },
      a: { ...blank('r', 1), title: '已派', status: '待检验', kind: '派' },
      b: { ...blank('r', 2), title: '正在做', status: '进行中', kind: '人', plan: '2020-01-01' }
    }
  });
  const revision = get('b').revision;
  assert.throws(() => update('b', { kind: '派' }), /检验上限/);
  assert.equal(db.cfg().focus.cur.id, 'b');
  call('update_task', { id: 'b', revision, changes: { kind: '派' }, allowOverCap: true });
  const { task } = get('b');
  assert.equal(task.sentLog.length, 1);
  assert.match(task.sentText, /正在做/);
  assert.equal(task.spent, 10);
  assert.deepEqual(task.timeLog, [{ s: start, e: start + 10 * 60000 }]);
  assert.deepEqual(db.cfg(), { verifyCap: 1, focus: { id: 'p2', start, cur: null } });
});
