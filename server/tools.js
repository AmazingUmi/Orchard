// MCP 只暴露果园的具体操作。任务 ID、顺序、历史和时间戳都由服务端维护。
import { randomUUID } from 'node:crypto';
import {
  KINDS, STATUS, SOIL_KEYS, blank, applyStatus, indexTasks, instruction, soilList, same, validTree,
  sessionEnd, canTime, recordTime, isPlanted, suggestTask,
} from '../web/model.js';

const string = (description) => ({ type: 'string', description });
const nonempty = (description) => ({ ...string(description), pattern: '\\S' });
const bool = (description) => ({ type: 'boolean', description });
const choice = (description, values) => ({ ...string(description), enum: values });
const object = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const array = (items, description) => ({ type: 'array', items, description, minItems: 1, maxItems: 200 });

const revision = nonempty('上次读取或成功写入返回的 revision。冲突时重新读取并核对修改。');
const id = nonempty('果园任务 ID，可从派发指令或 orchard_list_tasks 获取。');
const pagination = {
  offset: { type: 'integer', minimum: 0, description: '跳过的条数，默认 0' },
  limit: { type: 'integer', minimum: 1, maximum: 200, description: '每页条数，默认 50' }
};
const kind = choice('归类。派给 agent、本人做、再想想、继续拆，空串表示未归类。', ['', ...KINDS]);
const title = nonempty('任务或课题名称');
const why = string('目的');
const done = string('完成标准');
const soil = array(object({
  k: choice('背景、试过的路、术语与约定、数据与文件', SOIL_KEYS),
  text: nonempty('内容')
}, ['k', 'text']), '写入该树的土壤，派发指令自动包含这些内容。');
const fields = {
  title, why, done, kind,
  check: string('检验方式'), input: string('输入和任务背景'),
  checks: { ...object({
    goal: bool('目标清楚'), ctx: bool('背景充分'), verify: bool('容易检验'),
    undo: bool('可以撤回'), learn: bool('需要亲手练')
  }), minProperties: 1 },
  plan: string('本人任务的计划日期 YYYY-MM-DD，空串取消排期'),
  size: { type: 'number', enum: [0.5, 1, 2, 4], description: '本人任务的预计小时数' }
};
const tasks = array(object({
  ...fields,
  key: nonempty('本批次内供后续任务引用的唯一名称，可省略'),
  parentKey: nonempty('本批次中已列出的父任务 key。省略时直接挂在指定的树或任务下。')
}, ['title']), '按父任务在前的顺序列出，一次创建 1 到 200 个待处理任务。');
const changes = {
  ...fields,
  status: choice('开始用进行中，交付用待检验。通过由用户在网页验收。', STATUS.filter(s => s !== '通过')),
  appendLog: nonempty('在检验记录末尾追加进度、结果、证据或阻塞原因，保留先前记录。'),
  cause: choice('返工原因，空串清除', ['', '指令不清', '背景缺失', '能力不足', '目标本身变了']),
  plant: { type: 'boolean', enum: [true], description: '目标已清楚时播种现有种子，仅主干' },
  addSoil: soil
};

function tool(name, description, inputSchema, readOnlyHint = false) {
  return { name, description, inputSchema, annotations: { readOnlyHint, openWorldHint: false } };
}
export const tools = [
  tool('orchard_list_tasks', '按树的顺序列出果园任务摘要和 revision。默认列全部未归档的树及任务。查待派任务用 scope=leaves、kind=派、status=待处理。', object({
    scope: choice('全部、仅树和种子、仅叶子任务', ['all', 'roots', 'leaves']),
    treeId: string('仅查这一棵树的 ID'), kind, status: choice('任务状态', STATUS),
    query: string('标题包含的文字'), includeArchived: bool('包含果仓里的树'), ...pagination
  }), true),
  tool('orchard_get_task', '按 ID 获取完整任务、上级、直接子任务、土壤、归类建议 suggestion 和 revision。派类任务含最新指令，task.sentText 是上次派发原文。', object({ id }, ['id']), true),
  tool('orchard_create_tree', '初始化新课题，可一次写入多级任务。默认目标已清楚并播种，未想清楚请用 planted=false 且不传 tasks。先检查是否已有该课题。', object({
    revision, title, why, done, soil, planted: bool('是否播种，默认 true'), tasks
  }, ['revision', 'title'])),
  tool('orchard_add_tasks', '给已播种的树或已有任务批量添加子任务。返回的 created 按输入顺序给出永久 ID。', object({
    revision, parentId: id, tasks
  }, ['revision', 'parentId', 'tasks'])),
  tool('orchard_update_task', '仅提交要改的字段。主干支持 title、why、done、plant、addSoil。子任务支持归类、状态、部分 checks、排期和追加检验记录。交付时用 appendLog 与待检验一起提交，只有叶子任务进入巡园。已通过的叶子只读。', object({
    revision, id, changes: { ...object(changes), minProperties: 1 },
    allowOverCap: bool('在路上的任务达到检验上限后，仅在用户确认仍要派发时设为 true')
  }, ['revision', 'id', 'changes'])),
  tool('orchard_list_seeds', '读取种子袋里的想法和 revision。', object(pagination), true),
  tool('orchard_add_seed', '将想法放进种子袋，之后可在网页整理或播种。', object({
    revision, text: nonempty('想法')
  }, ['revision', 'text']))
];

// 只实现以上输入描述用到的约束，客户端即使跳过 schema 校验也不能注入内部字段。
function validate(schema, v, path = 'arguments') {
  const type = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
  if (schema.type === 'integer' ? !Number.isSafeInteger(v) : type !== schema.type)
    throw Error(path + ' 应为 ' + schema.type);
  if (schema.enum && !schema.enum.includes(v)) throw Error(path + ' 可选值 ' + JSON.stringify(schema.enum));
  if (schema.pattern && !new RegExp(schema.pattern).test(v)) throw Error(path + ' 不能为空');
  if (type === 'number' && (v < schema.minimum || v > schema.maximum)) throw Error(path + ' 超出允许范围');
  if (type === 'array') {
    if (v.length < schema.minItems || v.length > schema.maxItems) throw Error(path + ' 需要 1 到 200 项');
    v.forEach((item, i) => validate(schema.items, item, path + '[' + i + ']'));
  }
  if (type === 'object') {
    if (Object.keys(v).length < schema.minProperties) throw Error(path + ' 不能为空');
    for (const k of schema.required) if (!Object.hasOwn(v, k)) throw Error(path + ' 缺少 ' + k);
    for (const [k, value] of Object.entries(v)) {
      if (!Object.hasOwn(schema.properties, k)) throw Error(path + ' 不支持 ' + k);
      validate(schema.properties[k], value, path + '.' + k);
    }
  }
}

function page(rows, { offset = 0, limit = 50 }) {
  const end = offset + limit;
  return { total: rows.length, nextOffset: end < rows.length ? end : null, items: rows.slice(offset, end) };
}

function setFields(task, patch) {
  if (patch.plan && (!/^\d{4}-\d\d-\d\d$/.test(patch.plan) || !Number.isFinite(Date.parse(patch.plan)) ||
      new Date(patch.plan).toISOString().slice(0, 10) !== patch.plan)) throw Error('plan 应为有效日期 YYYY-MM-DD');
  for (const k of Object.keys(fields)) {
    if (!Object.hasOwn(patch, k)) continue;
    task[k] = k === 'checks' ? { ...task.checks, ...patch.checks } : patch[k];
  }
  if (patch.appendLog) task.log = [task.log, patch.appendLog].filter(Boolean).join('\n');
  if (patch.cause !== undefined) task.cause = patch.cause;
  if (patch.plant) {
    task.planted = true;
    task.checks = { ...task.checks, goal: true };
  }
  if (patch.addSoil) task.soil = [...soilList(task), ...patch.addSoil.map(e => ({ id: 's' + randomUUID(), ...e }))];
}

const conflict = 'revision 已过期，未写入。请重新读取果园任务，核对变化后再操作。';
export function callTool(db, name, args) {
  const def = tools.find(t => t.name === name);
  if (!def) throw Error('未知工具 ' + name);
  validate(def.inputSchema, args);
  const { state, revision } = db.snapshot();
  if (!def.annotations.readOnlyHint && args.revision !== revision) throw Error(conflict);
  function write(batch, result) {
    const next = db.apply(batch, revision);
    if (next === null) throw Error(conflict);
    return { revision: next, changed: true, ...result };
  }
  if (name === 'orchard_list_seeds') {
    return { revision, ...page(Object.entries(state.bag).map(([id, it]) => ({ ...it, id })), args) };
  }
  if (name === 'orchard_add_seed') {
    const id = '_b' + randomUUID(), seed = { text: args.text, created: Date.now() };
    return write({ bag: { [id]: seed } }, { seed: { id, ...seed } });
  }

  if (!validTree(state.tasks)) throw Error('任务树存在孤立节点或循环，请先核对数据');
  const rows = new Map(Object.entries(state.tasks));
  const { root, kids } = indexTasks(rows);
  function get(id) {
    if (!rows.has(id) || !root(id)) throw Error('找不到任务 ' + id);
    return rows.get(id);
  }
  const planted = id => isPlanted(get(id), kids(id).length);
  function summary(id) {
    const { title, parent, kind, status, plan } = get(id);
    return { id, title, parent, treeId: root(id), childCount: kids(id).length,
      ...(!parent ? { planted: planted(id), archived: !!get(id).archived } : { kind, status, plan }) };
  }
  if (name === 'orchard_list_tasks') {
    if (args.treeId !== undefined && get(args.treeId).parent) throw Error('treeId 应为主干 ID');
    const stack = (args.treeId ? [args.treeId] : [...kids(null)]).reverse();
    const matches = [];
    while (stack.length) {
      const id = stack.pop(), task = get(id);
      if (!args.includeArchived && task.archived) continue;
      const children = kids(id);
      if (args.scope !== 'roots') for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
      if (args.scope === 'leaves' && (!task.parent || children.length)) continue;
      if (args.kind !== undefined && (!task.parent || task.kind !== args.kind)) continue;
      if (args.status && (!task.parent || task.status !== args.status)) continue;
      if (args.query && !task.title.toLowerCase().includes(args.query.toLowerCase())) continue;
      matches.push(summary(id));
    }
    return { revision, ...page(matches, args) };
  }
  const ancestors = id => {
    const path = [];
    for (let p = get(id).parent; p; p = get(p).parent) path.push(p);
    return path.reverse();
  };
  const prompt = id => instruction(get(id), ancestors(id).map(p => get(p).title.trim() || '未命名'), get(root(id)), undefined, id);
  if (name === 'orchard_get_task') {
    const { id } = args, task = get(id);
    return { revision, task: { ...task, id }, treeId: root(id), ancestors: ancestors(id).map(summary),
      children: kids(id).map(summary), soil: soilList(get(root(id))), suggestion: suggestTask(task, kids(id).length),
      ...(task.kind === '派' && task.parent ? { instruction: prompt(id) } : {}) };
  }

  const now = Date.now();
  const batch = { tasks: {} };
  function save(id, task) {
    task.updated = now;
    batch.tasks[id] = task;
  }
  function writable(id) {
    const task = get(id);
    if (get(root(id)).archived) throw Error('请先在果仓把这棵树拿回林间');
    if (task.parent && !kids(id).length && task.status === '通过') throw Error('已验收的叶子任务只读，请先在网页重新打开');
    return task;
  }
  // 与网页深耕时段一致。正在计时的任务不再符合条件时，工时和修改一起提交。
  function stopTimer(id) {
    const focus = state.cfg?.focus, cur = focus?.cur;
    if (cur?.id !== id) return;
    const task = get(id);
    if (recordTime(task, cur, sessionEnd(focus.start, focus.end), now) > 0) save(id, task);
    focus.cur = null;
    batch.cfg = state.cfg;
  }
  function reopen(id) {
    for (const p of ancestors(id)) {
      const branch = get(p);
      if (branch.closed) {
        branch.closed = null;
        save(p, branch);
      }
    }
  }

  if (name === 'orchard_update_task') {
    const { id, changes: patch } = args;
    const task = writable(id), previous = structuredClone(task);
    if (!task.parent) {
      const bad = Object.keys(patch).find(k => !['title', 'why', 'done', 'plant', 'addSoil'].includes(k));
      if (bad) throw Error('主干不支持 ' + bad);
    } else if (patch.plant || patch.addSoil) throw Error('只能在主干播种或添加土壤');
    setFields(task, patch);
    const status = patch.status ?? task.status;
    const dispatch = status === '进行中' && task.kind === '派' &&
      (previous.status !== status || previous.kind !== '派');
    if (dispatch || status !== previous.status) {
      if (dispatch) {
        const cap = state.cfg?.verifyCap || 5;
        const inflight = [...rows].filter(([key, t]) => key !== id && t.parent && !kids(key).length &&
          t.kind === '派' && ['进行中', '待检验'].includes(t.status)).length;
        if (inflight >= cap && !args.allowOverCap) throw Error('已达检验上限，请先确认是否仍要派发 (allowOverCap)');
        task.sentText = prompt(id);
      }
      applyStatus(task, status, now, previous.kind);
      if (!kids(id).length && !['通过', '搁置'].includes(status)) reopen(id);
    }
    if (same(previous, task)) return { revision, changed: false, id };
    if (state.cfg?.focus?.cur?.id === id && !canTime(task, new Date(now).toLocaleDateString('sv-SE'), kids(id).length))
      stopTimer(id);
    save(id, task);
    return write(batch, { task: summary(id) });
  }

  // 同一批次只能引用先前已创建的 key，因而不会成环。全部校验成功后才写一次数据库。
  function create(parent, order, patch) {
    const id = 't' + randomUUID();
    const task = blank(parent, order, now);
    setFields(task, patch);
    save(id, task);
    return id;
  }
  const nextOrder = parent => (rows.get(kids(parent).at(-1))?.order || 0) + 1;
  let parentId = args.parentId;
  if (name === 'orchard_create_tree') {
    const { title, why = '', done = '', soil, planted = true } = args;
    if (!planted && args.tasks) throw Error('未播种时不能添加子任务');
    parentId = create(null, nextOrder(null), { title, why, done, plant: planted, addSoil: soil });
    batch.tasks[parentId].planted = planted;
  } else {
    const parent = writable(parentId);
    if (!planted(root(parentId))) throw Error('请先在主干设置 plant=true 播种');
    if (parent.collapsed || parent.closed) {
      parent.collapsed = false;
      parent.closed = null;
      save(parentId, parent);
    }
    reopen(parentId);
    stopTimer(parentId);
  }
  const ids = new Map(), orders = new Map([[parentId, nextOrder(parentId)]]);
  const created = (args.tasks || []).map(patch => {
    const { key, parentKey } = patch;
    if (key && ids.has(key)) throw Error('重复的任务 key ' + key);
    const parent = parentKey ? ids.get(parentKey) : parentId;
    if (!parent) throw Error('parentKey 必须引用前面已定义的 key ' + parentKey);
    const order = orders.get(parent) || 1;
    const id = create(parent, order, patch);
    orders.set(parent, order + 1);
    if (key) ids.set(key, id);
    return { key, id, parent, title: patch.title };
  });
  return write(batch, { treeId: root(parentId) ?? parentId, created });
}
