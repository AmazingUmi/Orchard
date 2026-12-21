#!/usr/bin/env node
// 果园命令行入口：启动本地服务并打开浏览器。
import { createRequire } from 'node:module';

// 命令行说中文还是英文：跟系统语言走，也可以用 GUOYUAN_LANG=zh|en 指定。
const sysLang = process.env.GUOYUAN_LANG || process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale || '';
const ZH = /^zh/i.test(sysLang);
const WIN = process.platform === 'win32';
const M = ZH ? {
  node: v => `果园需要 Node.js 22.13 或更新的版本（现在是 ${v}）。请到 https://nodejs.org 安装新版。`,
  needVal: a => `${a} 后面要跟一个值`,
  unknown: a => `不认识的选项：${a}`,
  badPort: '端口要是 1 到 65535 之间的整数',
  mcpBackground: 'MCP 需要连接标准输入和输出，不能和 --background 一起使用',
  dbFail: m => `打不开数据文件：${m}`,
  running: u => `果园已经在运行：${u}`,
  busy: p => `端口 ${p} 被别的程序占用了，换一个试试：guoyuan --port ${p + 1}`,
  startFail: m => `启动失败：${m}`,
  started: u => `果园已启动：${u}`,
  lan: u => `局域网里打开：${u}`,
  lanWarn: '注意：没有密码，同一网络里的任何人都能打开和修改。',
  data: f => `数据：${f}`,
  stopHint: '按 Ctrl+C 停止',
  stopped: '果园已停止',
  bgHint: (kill, icon) => `在后台运行，可以关掉终端了。退出：${icon ? `点${WIN ? '托盘' : '状态栏'}图标里的“退出果园”，或` : ''}运行 ${kill}`,
  log: f => `日志：${f}`,
  menubarFail: m => `${WIN ? '托盘' : '状态栏'}图标没能启动：${m}`,
  help: v => `果园 ${v}

用法：guoyuan [选项]

  -p, --port <端口>   监听的端口，默认 8765
  -H, --host <地址>   监听的地址，默认 127.0.0.1（只有本机能打开）
                      想让手机等局域网设备访问，用 --host 0.0.0.0
  -d, --data <目录>   数据目录，默认 ~/.guoyuan（也可用环境变量 GUOYUAN_DATA）
      --mcp           供 agent 启动的本地 MCP 服务（stdio），不启动网页
      --background    在后台运行，关掉终端也不退出
      --no-open       启动后不自动打开浏览器
      --no-menubar    不显示 macOS 状态栏或 Windows 托盘图标
  -v, --version       显示版本
  -h, --help          显示这段说明
`
} : {
  node: v => `Orchard needs Node.js 22.13 or newer (you have ${v}). Get it from https://nodejs.org`,
  needVal: a => `${a} needs a value`,
  unknown: a => `Unknown option: ${a}`,
  badPort: 'The port must be a whole number from 1 to 65535',
  mcpBackground: 'MCP requires stdio and cannot run with --background',
  dbFail: m => `Can't open the data file: ${m}`,
  running: u => `Orchard is already running: ${u}`,
  busy: p => `Port ${p} is in use by another program. Try: guoyuan --port ${p + 1}`,
  startFail: m => `Failed to start: ${m}`,
  started: u => `Orchard is running: ${u}`,
  lan: u => `On your local network: ${u}`,
  lanWarn: 'Note: there is no password. Anyone on the same network can open and edit it.',
  data: f => `Data: ${f}`,
  stopHint: 'Press Ctrl+C to stop',
  stopped: 'Orchard stopped',
  bgHint: (kill, icon) => `Running in the background; you can close the terminal. To quit: ${icon ? `use Quit Orchard in the ${WIN ? 'tray' : 'menu bar'}, or ` : ''}run ${kill}`,
  log: f => `Log: ${f}`,
  menubarFail: m => `The ${WIN ? 'tray' : 'menu bar'} icon failed to start: ${m}`,
  help: v => `Orchard (果园) ${v}

Usage: guoyuan [options]

  -p, --port <port>   Port to listen on, default 8765
  -H, --host <addr>   Address to listen on, default 127.0.0.1 (this computer only)
                      Use --host 0.0.0.0 to open it from a phone on your network
  -d, --data <dir>    Data folder, default ~/.guoyuan (or set GUOYUAN_DATA)
      --mcp           Run the local MCP server over stdio without the web app
      --background    Keep running after the terminal is closed
      --no-open       Don't open the browser after starting
      --no-menubar    Don't show the macOS menu bar or Windows tray icon
  -v, --version       Show the version
  -h, --help          Show this help
`
};

const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) { console.error(M.node(process.versions.node)); process.exit(1); }
// node:sqlite 在 Node 22/24 里还标着“实验性”，会打一行警告；这里把这一行静音，别的警告照常显示。
const emit = process.emitWarning;
process.emitWarning = function (w, ...a) {
  if (String(w?.message ?? w).includes('SQLite')) return;
  return emit.call(process, w, ...a);
};

const pkg = createRequire(import.meta.url)('../package.json');
const os = await import('node:os');
const path = await import('node:path');
const { spawn } = await import('node:child_process');
const fs = await import('node:fs');
const { fileURLToPath } = await import('node:url');

// 带着这个环境变量的是 --background 派生出来的后台进程。
const isBackground = process.env.GUOYUAN_BACKGROUND === '1';
delete process.env.GUOYUAN_BACKGROUND;

function parse(argv) {
  const o = { port: 8765, host: '127.0.0.1', data: process.env.GUOYUAN_DATA || path.join(os.homedir(), '.guoyuan'), open: true, menubar: true, background: false };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i], v;
    if (a.includes('=')) [a, v] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
    const val = () => { const x = v ?? argv[++i]; if (x === undefined) { console.error(M.needVal(a)); process.exit(1); } return x; };
    if (a === '-p' || a === '--port') o.port = Number(val());
    else if (a === '-H' || a === '--host') o.host = val();
    else if (a === '-d' || a === '--data') o.data = path.resolve(val().replace(/^~(?=$|\/)/, os.homedir()));
    else if (a === '--mcp') o.mcp = true;
    else if (a === '--background') o.background = true;
    else if (a === '--no-open') o.open = false;
    else if (a === '--no-menubar') o.menubar = false;
    else if (a === '-v' || a === '--version') { console.log(pkg.version); process.exit(0); }
    else if (a === '-h' || a === '--help') { console.log(M.help(pkg.version)); process.exit(0); }
    else { console.error(M.unknown(a) + '\n' + M.help(pkg.version)); process.exit(1); }
  }
  if (!Number.isInteger(o.port) || o.port < 1 || o.port > 65535) { console.error(M.badPort); process.exit(1); }
  if (o.mcp && o.background) { console.error(M.mcpBackground); process.exit(1); }
  return o;
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch {}
}

// 脱离终端另起一个果园进程，输出写进日志；等它启动成功或失败，把它说的话转给终端。
function startInBackground(dataDir) {
  const log = path.join(dataDir, 'guoyuan.log');
  let fd, from;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fd = fs.openSync(log, 'a');
    from = fs.fstatSync(fd).size;
  } catch (e) { console.error(M.dbFail(e.message)); process.exit(1); }
  const child = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    detached: true, windowsHide: true, stdio: ['ignore', fd, fd, 'ipc'],
    env: { ...process.env, GUOYUAN_BACKGROUND: '1' }
  });
  const relay = () => fs.readFileSync(log).subarray(from).toString();
  return new Promise(() => {
    child.on('message', () => {
      process.stdout.write(relay());
      console.log(`     ${M.log(log)}\n`);
      child.disconnect();
      child.unref();
      process.exit(0);
    });
    child.on('error', e => { console.error(M.startFail(e.message)); process.exit(1); });
    child.on('exit', (code, signal) => {
      const said = relay();
      if (said) (code ? process.stderr : process.stdout).write(said);
      else console.error(M.startFail(signal || `exit ${code}`));
      process.exit(code ?? 1);
    });
  });
}

const o = parse(process.argv.slice(2));
if (o.mcp) await startMcp();
else await startWeb();

async function startMcp() {
  // stdout 只给 MCP。客户端关闭 stdin 后等响应写完再退出。
  const { serveMcp } = await import('../server/mcp.js');
  const { tools, callTool } = await import('../server/tools.js');
  const { openDb } = await import('../server/db.js');
  const { startSnapshots } = await import('../server/snapshot.js');
  let db, snapshots;
  try {
    await serveMcp({
      version: pkg.version, tools,
      call(name, args) {
        db ??= openDb(path.join(o.data, 'guoyuan.db'));
        // 只读会话不刷新或轮换用户的备份。
        if (!tools.find(t => t.name === name).annotations.readOnlyHint)
          snapshots ??= startSnapshots(db, path.join(o.data, 'snapshots'), { log: console.error });
        const result = callTool(db, name, args);
        if (result.changed) snapshots.ensure();
        return result;
      }
    });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { snapshots?.stop(); db?.close(); }
}

async function startWeb() {
  if (o.background && !isBackground) await startInBackground(o.data);
  const local = ['127.0.0.1', 'localhost', '::1'].includes(o.host);
  const url = `http://${local ? '127.0.0.1' : 'localhost'}:${o.port}/`;

  const { createApp } = await import('../server/server.js');
  let app;
  try { app = createApp({ dataDir: o.data, host: o.host }); }
  catch (e) { console.error(M.dbFail(e.message)); process.exit(1); }

  app.server.on('error', async e => {
    if (e.code === 'EADDRINUSE') {
      try {
        const r = await fetch(`http://127.0.0.1:${o.port}/api/health`);
        if ((await r.json()).app === 'guoyuan') { console.log(M.running(url)); if (o.open) openBrowser(url); process.exit(0); }
      } catch {}
      console.error(M.busy(o.port));
    } else console.error(M.startFail(e.message));
    process.exit(1);
  });

  const { startTray, trayHost } = await import('../tray/index.js');
  let tray = null;
  app.server.listen(o.port, o.host, async () => {
    console.log(`\n  🍊 ${M.started(url)}`);
    if (!local) {
      const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
      for (const ip of ips) console.log(`     ${M.lan(`http://${ip}:${o.port}/`)}`);
      console.log(`     ${M.lanWarn}`);
    }
    console.log(`     ${M.data(path.join(o.data, 'guoyuan.db'))}`);
    const icon = o.menubar && !!trayHost();
    const kill = WIN ? `taskkill /PID ${process.pid} /F` : `kill ${process.pid}`;
    console.log(`     ${isBackground ? M.bgHint(kill, icon) : M.stopHint}\n`);
    if (o.open) openBrowser(url);
    if (icon) {
      tray = startTray({ getCfg: app.db.cfg, zh: ZH, url, open: openBrowser, onQuit: () => stop(), onError: m => console.error(M.menubarFail(m)) });
      app.onChange(b => { if (b.cfg) tray.update(); });
    }
    if (isBackground) process.send?.('ready', () => {});
  });

  const stop = () => { console.log('\n' + M.stopped); tray?.stop(); app.server.close(); app.server.closeAllConnections?.(); setTimeout(() => process.exit(0), WIN ? 1500 : 300).unref(); }; // Windows 多等一会儿，让托盘图标自己收掉
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  if (WIN) process.on('SIGHUP', stop); // Windows 上直接关掉终端窗口
}
