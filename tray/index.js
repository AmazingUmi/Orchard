// 状态栏 / 托盘图标（果园进程这一侧）：按系统选一个显示脚本作为子进程运行，
// 把菜单内容发给它，点击后打开对应的网页。
// 与显示脚本的约定：标准输入每行一份菜单内容（纯 ASCII 的 JSON）；
// 标准输出每行一个点击（open、quit 或 start <时段 id>）；标准输入关闭时脚本自己退出。
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { menuModel, linkFor } from './model.js';

const file = (...p) => path.join(path.dirname(fileURLToPath(import.meta.url)), ...p);

// 都用系统自带的程序运行，不用编译，也没有依赖。
const HOSTS = {
  darwin: () => ({
    cmd: '/usr/bin/osascript',
    args: ['-l', 'JavaScript', file('mac', 'statusitem.jxa.js'), file('mac', 'icons')],
    kill: true
  }),
  // 强行结束 PowerShell 会在托盘里留下一个点不动的图标，所以只关标准输入，等它收好图标自己退出。
  win32: () => ({
    cmd: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-Sta', '-ExecutionPolicy', 'Bypass', '-File', file('win', 'tray.ps1'), file('win', 'icons')],
    kill: false
  })
};

export const trayHost = (platform = process.platform) => Object.hasOwn(HOSTS, platform) ? HOSTS[platform]() : null;

const ascii = v => JSON.stringify(v).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// 系统不支持时返回 null。
export function startTray({ getCfg, zh, url, open, onQuit, onError = () => {}, host = trayHost() }) {
  if (!host) return null;
  const child = spawn(host.cmd, host.args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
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
    if (!stopped && code) onError(err.trim() || `${path.basename(host.cmd)} exit ${code}`);
    stopped = true;
  });
  update();

  return { update, stop() { stopped = true; clearInterval(timer); child.stdin.end(); if (host.kill) child.kill(); } };
}
