// 网页与 MCP 共用同一套任务字段、统计和派发指令。存储值始终用中文。
export const KINDS = ['派', '人', '想', '拆'];
export const STATUS = ['待处理', '进行中', '待检验', '通过', '返工', '搁置'];
export const SOIL_LABELS = { bg: '背景', tried: '试过的路', terms: '术语与约定', data: '数据与文件' };
export const SOIL_KEYS = Object.keys(SOIL_LABELS);

export function blank(parent, order, now = Date.now()) {
  return {
    title: '', parent: parent || null, order: order || 0, kind: '', status: '待处理',
    checks: { goal: false, ctx: false, verify: false, undo: true, learn: false },
    why: '', done: '', check: '', input: '', log: '', cause: '', collapsed: false,
    created: now, updated: now,
  };
}

export const isPlanted = (task, childCount) => task.planted ?? (childCount > 0 || !!task.checks?.goal);

export function suggestTask(task, childCount) {
  const c = task.checks || {};
  if (!task.parent && !isPlanted(task, childCount))
    return { kind: '想', action: '还是一颗种子', reason: '把研究问题想清楚，就可以播种' };
  if (childCount) return { kind: null, action: '已经长出枝叶', reason: '看下面的子任务' };
  if (!task.parent) return { kind: null, action: '刚发芽', reason: '往下拆出第一个任务' };
  if (!c.goal) return { kind: '想', action: '先想清楚', reason: '目标还说不清，先别派' };
  if (c.learn) return { kind: '人', action: '自己做', reason: '这是你要练的能力' };
  if (!c.verify) return { kind: '拆', action: '继续拆', reason: '拆到每一步都好检验；拆不动就自己做' };
  if (!c.ctx) return { kind: '派', action: '可以派，先补背景', reason: '把整棵树都要用的背景写进土壤' };
  if (!c.undo) return { kind: '派', action: '可以派，最后一步你来', reason: '不可撤回的动作留给自己' };
  return { kind: '派', action: '可以直接派给 agent', reason: '目标清楚、好检验、能撤回' };
}

export function applyStatus(t, status, now = Date.now(), previousKind = t.kind) {
  const previous = t.status;
  t.status = status;
  t.doneAt = status === '通过' ? t.doneAt || now : null;
  // 旧版只保存过一次派发或返工的时间。首次追加日志时把它一起保留。
  const append = (log, first) => [...(log?.length ? log : first ? [first] : []), now];
  if (status === '进行中' && t.kind === '派' && (previous !== status || previousKind !== '派')) {
    t.sentLog = append(t.sentLog, t.sentAt);
    t.sentAt ??= now;
  }
  if (status === '返工' && previous !== status) {
    t.redoLog = append(t.redoLog, t.redoAt);
    t.redoAt = now;
  }
}

export const sessionEnd = (start, end) => end || (start ? start + 4 * 36e5 : null);
export const canTime = (task, today, childCount) =>
  task?.kind === '人' && task.plan && task.plan <= today && !['通过', '搁置'].includes(task.status) && !childCount;

export function recordTime(task, timer, blockEnd, at = Date.now()) {
  const end = Math.min(at, timer.e || Infinity, blockEnd || Infinity);
  const minutes = Math.max(0, Math.round((end - timer.s) / 6e4));
  if (task && minutes > 0) {
    task.spent = (task.spent || 0) + minutes;
    task.timeLog = [...(task.timeLog || []), { s: timer.s, e: end }];
  }
  return minutes;
}

export function soilList(t) {
  const soil = t?.soil;
  if (Array.isArray(soil)) return soil.filter((e) => e && typeof e.text === 'string');
  if (!soil || typeof soil !== 'object') return [];
  return SOIL_KEYS.filter((k) => String(soil[k] || '').trim())
    .map((k) => ({ id: 's' + k, k, text: String(soil[k]) }));
}

const zh = (text, ...args) => text.replace(/\{(\d)\}/g, (_, i) => args[i]);
export function instruction(t, ancestorTitles, root, tt = zh, id) {
  const lines = [tt('任务：') + (t.title?.trim() || tt('未命名'))];
  if (id) lines.push(tt('果园任务 ID：') + id);
  if (ancestorTitles.length) lines.push(tt('所属：') + ancestorTitles.join(' › '));
  for (const [key, label] of [
    ['why', '为什么做：'], ['done', '完成标准：'], ['check', '我会这样检验：'], ['input', '输入 / 背景：'],
  ]) {
    if (t[key]?.trim()) lines.push('', tt(label) + t[key].trim());
  }
  const soil = soilList(root).filter((e) => e.text.trim());
  if (soil.length && t.parent) {
    lines.push('', tt('项目背景：'));
    for (const k of SOIL_KEYS) {
      const entries = soil.filter((e) => e.k === k);
      if (entries.length) lines.push(tt('{0}：', tt(SOIL_LABELS[k])), ...entries.map((e) => '- ' + e.text.trim().replace(/\n+/g, ' ')));
    }
  }
  lines.push('', tt('开始前，请先用几句话复述你对任务的理解和打算怎么做；有不清楚的地方先问我，不要猜。'));
  if (!t.checks?.undo) lines.push(tt('涉及覆盖、提交、发送这类不可撤回的操作时，停在最后一步，等我确认。'));
  if (id) lines.push(tt('若已连接果园 MCP，先核对任务 ID。完成后把结果和检验依据追加到这项任务的记录，状态改为“待检验”，由我验收。'));
  return lines.join('\n');
}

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
    (t.kind == null || t.kind === '' || KINDS.includes(t.kind)) &&
    ['spent', 'size', 'order'].every((k) => t[k] == null || Number.isFinite(t[k])) &&
    (t.plan == null || typeof t.plan === 'string') &&
    (t.status == null || STATUS.includes(t.status)) &&
    ['doneAt', 'created', 'updated', 'sentAt', 'redoAt'].every((k) => t[k] == null || timestamp(t[k])) &&
    ['sentLog', 'redoLog'].every((k) => t[k] == null || (Array.isArray(t[k]) && t[k].every(timestamp))) &&
    (t.timeLog == null ||
      (Array.isArray(t.timeLog) &&
        t.timeLog.every((e) => object(e) && timestamp(e.s) && timestamp(e.e) && e.e >= e.s)))
  );
}

// 仅准备导入内容，预览和确认前不写入正在使用的对象。
export function prepareImport(data, current, blankTask = blank) {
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
    const defaults = blankTask(null, 0);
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
