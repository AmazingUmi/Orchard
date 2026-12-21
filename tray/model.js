// 状态栏（Windows 上是托盘）菜单的内容和点击结果，两个平台共用。只算数据，不碰系统界面。
import { ID_RE } from '../server/db.js';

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

// 显示脚本发回来的一行 → 要打开的网址；认不出来的返回 null。
export function linkFor(line, url) {
  if (line === 'open') return `${url}#garden`;
  const [cmd, id] = line.split(' ');
  return cmd === 'start' && ID_RE.test(id || '') ? `${url}#today/start/${id}` : null;
}
