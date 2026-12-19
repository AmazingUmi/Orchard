# 开发说明

## 运行

```
npm start          # 等于 guoyuan，数据在 ~/.guoyuan
npm run dev        # 数据放在仓库里的 .data/，不碰 ~/.guoyuan
npm test
```

应用和 `npm test` 没有第三方依赖，也没有构建步骤。需要 Node.js 22.13+（用的是 Node 自带的 `node:sqlite`）。

## 浏览器回归

在仓库根目录运行以下命令。测试使用独立的临时数据库和本机 Chrome，默认寻找 macOS 的 Google Chrome。其他位置可通过环境变量 `CHROME_PATH` 指定浏览器可执行文件。

```
npm --prefix qa ci
npm run test:web
```

`qa/` 下的 Playwright Core 仅用于测试，不随应用发布。浏览器测试屏蔽远程字体、模拟剪贴板成功或拒绝，包含桌面、触屏视口、跨日时钟、两个标签页和网络中断场景。设置 `ORCHARD_SCREENSHOTS` 可另外保存关键页面截图。

## 目录

```
bin/guoyuan.js      命令行入口：参数、启动服务、打开浏览器，提示语中英文跟系统语言走
server/server.js    HTTP 服务：网页文件 + /api 接口
server/db.js        SQLite 存储（tasks / bag / kv 三张表，PRAGMA user_version 记结构版本）
server/snapshot.js  每日 JSON 快照
web/index.html      页面骨架
web/style.css       样式
mac/menubar.js      macOS 状态栏图标：算菜单内容、启动子进程、处理点击
mac/statusitem.jxa.js  状态栏图标的显示部分（系统自带的 osascript 运行，不用编译）
mac/icons/          状态栏图标，18×18 单色 SVG
web/i18n.js         界面语言：tt('中文原文', ...参数) 查英文表，查不到就显示中文
web/api.js          调后端接口
web/model.js        配置、三方合并、树结构与导入校验
web/app.js          界面
test/               服务端、命令行、前端数据逻辑和状态栏菜单的测试
qa/browser.mjs      浏览器交互回归
```

状态栏菜单里的时段规则（默认四段、同类编号和跨日）与网页的 `web/model.js`、`web/app.js` 需要同步维护。点时段会打开 `#today/start/<时段 id>`，开始时段的逻辑只在网页里。

## 接口

| 方法 | 路径            | 用途                                                      |
| ---- | --------------- | --------------------------------------------------------- |
| GET  | `/api/state`  | 读全部数据 `{tasks, bag, cfg}`                          |
| POST | `/api/batch`  | 一批改动 `{tasks, del, bag, delBag, cfg}`，一个事务写完 |
| GET  | `/api/events` | SSE，推送别的标签页或设备的改动                           |
| GET  | `/api/backup` | 下载整份备份                                              |
| GET  | `/api/health` | 健康检查                                                  |

读取状态和写入成功的响应头都含 `X-Orchard-Revision`。网页提交批次时携带上次确认的版本，服务在 SQLite 事务中核对。过期批次返回 HTTP 409，整批不写入。未携带版本的旧客户端仍可写入。SSE 首次连接、重连和收到其他页面的更新时，网页重新读取状态，用上次确认的快照合并本地修改。冲突字段采用服务端值，本地草稿可在同一标签页的更多菜单查看。

## 加新的界面文字

在 `app.js` 里写 `tt('中文')`，再到 `i18n.js` 的 `EN` 表里加上英文。任务的状态、归类等存的是中文值，显示时用 `tt(值)` 翻译，不要改存进去的值。

## 发布

1. 改 `package.json` 里的 `version`
2. `npm publish`，会先自动跑 `npm test`
