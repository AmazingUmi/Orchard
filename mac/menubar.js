// macOS 状态栏图标（果园进程这一侧）：按当天安排算出菜单内容交给 statusitem.jxa.js 显示，
// 点击后打开对应的网页。
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ID_RE } from '../server/db.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TYPES = ['patrol', 'deep', 'muse', 'prune'];
const CN = '一二三四五六七八九十';

const TEXT = {
  zh: {
    names: { patrol: '巡园', deep: '深耕', muse: '漫想', prune: '修枝' },
    idle: '空闲', now: n => `正在：${n}`, left: m => `还剩 ${m} 分钟`, over: '时间到了', untimed: '不计时',
    done: '做完了', empty: '今天还没有安排时段', open: '打开果园', quit: '退出果园', nth: i => CN[i] || i + 1
  },
  en: {
    names: { patrol: 'Patrol', deep: 'Deep work', muse: 'Wander', prune: 'Prune' },
    idle: 'Idle', now: n => `Now: ${n}`, left: m => `${m} min left`, over: 'Time’s up', untimed: 'No timer',
    done: 'Done', empty: 'Nothing planned for today', open: 'Open Orchard', quit: 'Quit Orchard', nth: i => i + 1
  }
};

// 和网页（web/app.js 的 plan、bname）同一套规则：当天没改过安排就是默认四段；同一类有多段时编号。
export function menuModel(cfg, { zh = true, now = new Date() } = {}) {
  const t = TEXT[zh ? 'zh' : 'en'];
  const today = now.toLocaleDateString('sv-SE');
  const planFor = day => {
    const saved = cfg?.plans?.[day];
    return Array.isArray(saved)
      ? saved.filter(b => b && TYPES.includes(b.type) && typeof b.id === 'string' && ID_RE.test(b.id))
      : TYPES.map((type, i) => ({ id: 'p' + (i + 1), type }));
  };
  const plan = planFor(today);

  const label = (b, blocks = plan) => {
    const same = blocks.filter(x => x.type === b.type);
    return same.length < 2 ? t.names[b.type] : `${t.names[b.type]} · ${t.nth(same.indexOf(b))}`;
  };

  // 跨午夜继续显示原时段，今天同 ID 的菜单项仍可独立启动。
  const focus = cfg?.focus;
  const carry = focus?.day < today && focus.start && (focus.end || focus.start + 4 * 36e5) > now.getTime();
  const activePlan = carry ? planFor(focus.day) : plan;
  const cur = focus?.day === today || carry ? activePlan.find(b => b.id === focus.id) : null;
  let header = t.idle;
  if (cur) {
    const left = focus.end ? Math.ceil((focus.end - now.getTime()) / 6e4) : null;
    header = `${t.now(label(cur, activePlan))} · ${left === null ? t.untimed : left > 0 ? t.left(left) : t.over}`;
  }

  return {
    icon: cur ? cur.type : 'idle',
    header,
    items: plan.map(b => ({ id: b.id, icon: b.type, title: b.done ? `${label(b)} · ${t.done}` : label(b), current: b === cur })),
    empty: t.empty, open: t.open, quit: t.quit
  };
}

// 状态栏脚本发回来的一行 → 要打开的网址；认不出来的返回 null。
export function linkFor(line, url) {
  if (line === 'open') return `${url}#garden`;
  const [cmd, id] = line.split(' ');
  return cmd === 'start' && ID_RE.test(id || '') ? `${url}#today/start/${id}` : null;
}

const ascii = v => JSON.stringify(v).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export function startMenubar({ getCfg, zh, url, open, onQuit, onError = () => {} }) {
  const child = spawn('/usr/bin/osascript', ['-l', 'JavaScript', path.join(HERE, 'statusitem.jxa.js'), path.join(HERE, 'icons')], { stdio: ['pipe', 'pipe', 'pipe'] });
  let stopped = false, last = '', out = '', err = '';

  const update = () => {
    if (stopped || !child.stdin.writable) return;
    try {
      const line = ascii(menuModel(getCfg(), { zh }));
      if (line !== last) child.stdin.write((last = line) + '\n');
    } catch (e) { onError(e.message); }
  };
  // 倒计时和跨天靠定时刷新。
  const timer = setInterval(update, 10000);
  timer.unref();

  child.stdin.on('error', () => {});
  child.stdout.setEncoding('utf8').on('data', d => {
    const lines = (out + d).split('\n');
    out = lines.pop();
    for (const l of lines) {
      if (l === 'quit') { onQuit(); continue; }
      const link = linkFor(l, url);
      if (link) open(link);
    }
  });
  child.stderr.setEncoding('utf8').on('data', d => { err = (err + d).slice(-500); });
  child.on('error', e => { stopped = true; clearInterval(timer); onError(e.message); });
  child.on('exit', code => {
    clearInterval(timer);
    if (!stopped && code) onError(err.trim() || `osascript exit ${code}`);
    stopped = true;
  });
  update();

  return { update, stop() { stopped = true; clearInterval(timer); child.stdin.end(); child.kill(); } };
}
