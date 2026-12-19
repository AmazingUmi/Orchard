export const TYPES = ['patrol', 'deep', 'muse', 'prune'];
const DEF = { verifyCap: 5, durs: { patrol: 30, deep: 120, muse: 60, prune: 30 }, plans: {} };
export function normCfg(d) {
  const c = JSON.parse(JSON.stringify(DEF));
  if (d && typeof d === 'object') {
    if (+d.verifyCap > 0) c.verifyCap = +d.verifyCap;
    if (d.durs && typeof d.durs === 'object')
      for (const k of TYPES) {
        const v = Math.round(+d.durs[k]);
        if (v >= 5 && v <= 480) c.durs[k] = v;
      }
    if (d.plans && typeof d.plans === 'object')
      for (const day in d.plans) {
        if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Array.isArray(d.plans[day])) continue;
        c.plans[day] = d.plans[day]
          .filter(
            (b) => b && TYPES.includes(b.type) && typeof b.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(b.id)
          )
          .map((b) => ({ id: b.id, type: b.type, ...(b.done ? { done: true, doneAt: +b.doneAt || 0 } : {}) }));
      }
  }
  if (d && 'focus' in d)
    c.focus =
      d.focus && typeof d.focus === 'object' && typeof d.focus.id === 'string' && typeof d.focus.day === 'string'
        ? {
            id: d.focus.id,
            day: d.focus.day,
            start: +d.focus.start || null,
            end: +d.focus.end || null,
            cur:
              d.focus.cur && typeof d.focus.cur.id === 'string'
                ? { id: d.focus.cur.id, s: +d.focus.cur.s || 0, e: +d.focus.cur.e || null }
                : null,
          }
        : null;
  return c;
}
export const DEFPLAN = () => TYPES.map((type, i) => ({ id: 'p' + (i + 1), type }));

// 只依赖任务 ID、父节点和顺序。先从根向下确定归属，再逆序累加子树大小。
export function indexTasks(tasks) {
  const children = new Map(), roots = new Map(), sizes = new Map();
  for (const [id, task] of tasks) {
    if (!children.has(task.parent)) children.set(task.parent, []);
    children.get(task.parent).push(id);
  }
  for (const ids of children.values()) ids.sort((a, b) => tasks.get(a).order - tasks.get(b).order);

  const empty = Object.freeze([]);
  const kids = (id) => children.get(id) ?? empty;
  const order = [...kids(null)];
  for (const id of order) {
    roots.set(id, roots.get(tasks.get(id).parent) ?? id);
    for (const child of kids(id)) order.push(child);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i], parent = tasks.get(id).parent;
    if (parent != null) sizes.set(parent, (sizes.get(parent) ?? 1) + (sizes.get(id) ?? 1));
  }
  return { kids, root: (id) => roots.get(id), size: (id) => sizes.get(id) ?? 1 };
}

// 纯数据操作。所有行都是 JSON 对象，undefined 表示不存在的行或字段。
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function validTree(tasks) {
  const seen = new Set();
  for (const id of Object.keys(tasks)) {
    const path = new Set();
    let p = id;
    while (p != null && !seen.has(p)) {
      if (path.has(p) || !Object.hasOwn(tasks, p)) return false;
      path.add(p);
      p = tasks[p].parent;
    }
    for (const key of path) seen.add(key);
  }
  return true;
}

// 以上一次确认的快照为基准，合并两个页面对不同字段的修改。
// 同一字段冲突时保留服务端值，并把本地版本交给用户核对。
export function reconcile(base, local, remote) {
  const conflicts = [];
  function merge(a, b, c, path) {
    if (same(a, b) || same(b, c)) return c;
    if (same(a, c)) return b;
    if (/^tasks\.[^.]+\.updated$/.test(path)) return Math.max(b || 0, c || 0);
    if (object(a) && object(b) && object(c) && path !== 'cfg.focus') {
      const entries = [];
      // 状态和随之产生的日期、日志属于同一次转换，不能把两次不同转换拼成一条。
      if (/^tasks\.[^.]+$/.test(path) && a.status !== b.status && a.status !== c.status && b.status !== c.status) {
        conflicts.push(path + '.status');
        b = { ...b };
        for (const key of ['status', 'doneAt', 'sentAt', 'sentLog', 'sentText', 'redoAt', 'redoLog'])
          b[key] = c[key];
      }
      for (const key of new Set([...Object.keys(b), ...Object.keys(c)])) {
        const value = merge(a[key], b[key], c[key], path + '.' + key);
        if (value !== undefined) entries.push([key, value]);
      }
      return Object.fromEntries(entries);
    }
    conflicts.push(path);
    return c;
  }
  const result = {};
  for (const key of ['tasks', 'bag', 'cfg']) result[key] = merge(base[key], local[key], remote[key], key);
  // 一端删树，另一端新建了后代，或双方同时调整层级。不能把孤立节点或环写回。
  if (!validTree(result.tasks)) {
    result.tasks = remote.tasks;
    conflicts.push('tasks.parent');
  }
  return { result, conflicts };
}

export function changes(base, next) {
  const batch = { tasks: {}, bag: {}, del: [], delBag: [] };
  for (const [key, del] of [
    ['tasks', 'del'],
    ['bag', 'delBag'],
  ]) {
    for (const id of Object.keys(base[key])) if (!Object.hasOwn(next[key], id)) batch[del].push(id);
    for (const [id, row] of Object.entries(next[key])) {
      if (!same(row, base[key][id])) batch[key][id] = row;
    }
  }
  if (!same(base.cfg, next.cfg)) batch.cfg = next.cfg;
  return batch;
}

const taskId = (id) => /^[a-zA-Z0-9-][a-zA-Z0-9_-]{0,79}$/.test(id);
const textFields = ['title', 'why', 'done', 'check', 'input', 'log', 'cause', 'sentText'];
const timestamp = (v) => Number.isFinite(v) && v >= 0 && v <= 8640000000000000;
const note = (v) =>
  object(v) &&
  textFields.every((k) => v[k] == null || typeof v[k] === 'string') &&
  (v.checks == null || object(v.checks)) &&
  (v.soil == null ||
    object(v.soil) ||
    (Array.isArray(v.soil) &&
      v.soil.every((e) => object(e) && typeof e.text === 'string' && typeof e.k === 'string')));

function validTask(t, legacy) {
  return (
    note(t) &&
    typeof t.title === 'string' &&
    (!legacy || ['parent', 'status', 'created', 'checks'].some((k) => Object.hasOwn(t, k))) &&
    (t.parent == null || t.parent === '' || typeof t.parent === 'string') &&
    (t.kind == null || ['', '派', '人', '想', '拆'].includes(t.kind)) &&
    ['spent', 'size', 'order'].every((k) => t[k] == null || Number.isFinite(t[k])) &&
    (t.plan == null || typeof t.plan === 'string') &&
    (t.status == null || ['待处理', '进行中', '待检验', '通过', '返工', '搁置'].includes(t.status)) &&
    ['doneAt', 'created', 'updated', 'sentAt', 'redoAt'].every((k) => t[k] == null || timestamp(t[k])) &&
    ['sentLog', 'redoLog'].every((k) => t[k] == null || (Array.isArray(t[k]) && t[k].every(timestamp))) &&
    (t.timeLog == null ||
      (Array.isArray(t.timeLog) &&
        t.timeLog.every((e) => object(e) && timestamp(e.s) && timestamp(e.e) && e.e >= e.s)))
  );
}

// 仅准备导入内容，预览和确认前不写入正在使用的对象。
export function prepareImport(data, current, blank) {
  if (!object(data)) return null;
  const full = data.v === 2 && object(data.tasks);
  if (!full && ('v' in data || !Object.keys(data).length)) return null;
  if (
    full &&
    ((data.app != null && data.app !== '果园') ||
      (data.cfg != null && !object(data.cfg)) ||
      (data.bag != null && !object(data.bag)))
  )
    return null;
  const tasks = {},
    bag = {},
    source = {};
  let skip = 0;
  for (const [id, t] of Object.entries(full ? data.tasks : data)) {
    if (!taskId(id) || !validTask(t, !full)) return null;
    source[id] = { parent: t.parent || null };
    if (Object.hasOwn(current.tasks, id)) {
      skip++;
      continue;
    }
    const defaults = blank(null, 0);
    // 预览和确认之间，缺少时间戳的旧数据也应产生相同的候选内容。
    defaults.created = defaults.updated = 0;
    const row = { ...defaults, ...t, parent: t.parent || null, checks: { ...defaults.checks, ...t.checks } };
    for (const key of textFields) if (row[key] == null) row[key] = '';
    row.status ||= '待处理';
    row.kind ||= '';
    tasks[id] = row;
  }
  const combined = { ...current.tasks, ...tasks };
  if (!validTree({ ...current.tasks, ...source }) || !validTree(combined)) return null;
  if (full)
    for (const [id, item] of Object.entries(data.bag || {})) {
      if (
        !/^_b[a-zA-Z0-9_-]{1,78}$/.test(id) ||
        !object(item) ||
        typeof item.text !== 'string' ||
        (item.seed != null && !note(item.seed))
      )
        return null;
      if (Object.hasOwn(current.bag, id)) skip++;
      else bag[id] = item;
    }
  let cfg = null;
  if (full && data.cfg) {
    const raw = data.cfg;
    if ((raw.plans != null && !object(raw.plans)) || (raw.durs != null && !object(raw.durs))) return null;
    if (raw.verifyCap != null && !(Number.isFinite(raw.verifyCap) && raw.verifyCap > 0)) return null;
    for (const k of TYPES) {
      const duration = raw.durs?.[k];
      if (duration != null && !(Number.isInteger(duration) && duration >= 5 && duration <= 480)) return null;
    }
    cfg = normCfg(raw);
    for (const [day, blocks] of Object.entries(raw.plans || {})) {
      if (
        !Array.isArray(blocks) ||
        cfg.plans[day]?.length !== blocks.length ||
        new Set(blocks.map((b) => b.id)).size !== blocks.length
      )
        return null;
    }
    const f = cfg.focus;
    if (raw.focus != null) {
      if (
        !f ||
        !/^\d{4}-\d\d-\d\d$/.test(f.day) ||
        !timestamp(f.start) ||
        (f.end != null && (!timestamp(f.end) || f.end <= f.start))
      )
        return null;
      const block = (cfg.plans[f.day] || DEFPLAN()).find((b) => b.id === f.id);
      if (
        !block ||
        (raw.focus.cur &&
          (block.type !== 'deep' ||
            !f.cur ||
            !Object.hasOwn(combined, f.cur.id) ||
            !f.cur.s ||
            !timestamp(f.cur.s) ||
            (f.cur.e != null && (!timestamp(f.cur.e) || f.cur.e <= f.cur.s))))
      )
        return null;
    }
    cfg.focus ??= null;
  }
  return { tasks, bag, cfg, skip };
}
