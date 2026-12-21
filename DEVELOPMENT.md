# 开发说明

## 运行

```
npm start          # 等于 guoyuan，数据在 ~/.guoyuan
npm run dev        # 数据放在仓库里的 .data/，不碰 ~/.guoyuan
npm test
```

应用和 `npm test` 没有第三方依赖，也没有构建步骤。需要 Node.js 22.13+（用的是 Node 自带的 `node:sqlite`）。

测试和性能脚本通过 [qa/fixtures.mjs](qa/fixtures.mjs) 管理临时目录。每个用例结束后，即使断言失败，也会关闭该用例的资源，删除临时数据库、快照和日志。通过 `ORCHARD_SCREENSHOTS` 指定的截图会保留。

## 浏览器回归

在仓库根目录运行以下命令。测试使用独立的临时数据库和本机 Chrome，默认寻找 macOS 的 Google Chrome。其他位置可通过环境变量 `CHROME_PATH` 指定浏览器可执行文件。

```
npm --prefix qa ci
npm run test:web
```

`qa/` 下的 Playwright Core 仅用于测试，不随应用发布。浏览器测试屏蔽远程字体、模拟剪贴板成功或拒绝，包含桌面、触屏视口、跨日时钟、两个标签页和网络中断场景。设置 `ORCHARD_SCREENSHOTS` 可另外保存关键页面截图。

动效用例在默认动画设置下检查悬停、进树、选中、播种、长枝、开花、结果和收获。先等动画自然结束，确认停留时没有运行中的动画，再截图。另有用例检查系统开启“减少动态效果”时仍能看到选中圆环和收获结果。

## 性能复测

准备好上述测试环境后，在仓库根目录运行 `npm run --silent bench:web`。脚本输出 JSON，包含浏览器和 Node 版本、每轮原始值与中位数。比较两版时应使用同一台机器和浏览器，依次运行，避免与其他测试争用资源。

- 测试数据分别为 1 棵和 10 棵树。每棵树有主干、8 个分支和 96 个叶子任务。每组预热 1 轮，再测 7 轮。
- `loadMs` 从导航开始计到林间首张卡片完成布局，单独连续加载。另测选中任务 350 毫秒后重新加载的耗时 `reloadAfterSelectionMs`。其他操作从触发点击计到同步布局完成，不含后续绘制和合成。测试启用减少动态效果，拦截外部字体请求。
- `stateBytes` 是首次同步时各次 `/api/state` 请求的响应正文总字节数。`treeReplacements` 记录选择任务后主树 SVG 节点是否被替换。另做 3 轮字体样式表延迟 1 秒的测试，结果见 `slowFontLoadMs`。

树索引只记录父子关系、同级次序、所属树和子树大小。新增任务用 `putTask`，移动用 `reposition`，删除用 `drop`。载入或批量替换任务时需清空旧索引。标题、状态和其他内容直接读取当前任务。

## 目录

```
bin/guoyuan.js      命令行入口：参数、启动服务、打开浏览器，提示语中英文跟系统语言走
server/server.js    HTTP 服务：网页文件 + /api 接口
server/db.js        SQLite 存储（tasks / bag / kv 三张表，PRAGMA user_version 记结构版本）
server/snapshot.js  每日 JSON 快照
server/mcp.js       MCP stdio 传输与协议协商
server/tools.js     agent 工具描述、参数校验与任务操作
web/index.html      页面骨架
web/style.css       样式
tray/index.js       状态栏 / 托盘图标：按系统启动显示脚本、发送菜单内容、处理点击
tray/model.js       菜单内容和点击结果，两个平台共用
tray/mac/           macOS 显示脚本（系统自带的 osascript 运行）和 18×18 单色 SVG 图标
tray/win/           Windows 显示脚本（系统自带的 PowerShell 5.1 运行）和 ICO 图标
web/i18n.js         界面语言：tt('中文原文', ...参数) 查英文表，查不到就显示中文
web/api.js          调后端接口
web/model.js        配置、三方合并、树索引与导入校验
web/app.js          界面
test/               服务端、命令行、前端数据逻辑和状态栏菜单的测试
qa/browser.mjs      浏览器交互回归
qa/performance.mjs  浏览器性能复测
qa/tray-icons.mjs   由 tray/mac/icons 的 SVG 生成 Windows 用的 ICO
```

状态栏菜单里的时段规则（默认四段、同类编号和跨日）与网页的 `web/model.js`、`web/app.js` 需要同步维护。点时段会打开 `#today/start/<时段 id>`，开始时段的逻辑只在网页里。

两个平台的文件都在同一个 npm 包里，运行时按系统选择，其他系统不显示图标。显示脚本只负责画菜单，约定写在 `tray/index.js` 开头。改了 SVG 图标后，先按“浏览器回归”准备好环境，再运行 `npm run icons` 重新生成 ICO。`tray/win/tray.ps1` 只能用 ASCII 字符，否则 PowerShell 5.1 会按系统代码页读错。在 Windows 上运行 `npm test` 会实际启动一次托盘脚本，其他系统跳过这一项。

## 接口

| 方法 | 路径            | 用途                                                      |
| ---- | --------------- | --------------------------------------------------------- |
| GET  | `/api/state`  | 读全部数据 `{tasks, bag, cfg}`                          |
| POST | `/api/batch`  | 一批改动 `{tasks, del, bag, delBag, cfg}`，一个事务写完 |
| GET  | `/api/events` | SSE，推送别的标签页或设备的改动                           |
| GET  | `/api/backup` | 下载整份备份                                              |
| GET  | `/api/health` | 健康检查                                                  |

读取状态和写入成功的响应头都含 `X-Orchard-Revision`。网页提交批次时携带上次确认的版本，服务在 SQLite 事务中核对。过期批次返回 HTTP 409，整批不写入。未携带版本的旧客户端仍可写入。SSE 首次连接、重连和收到其他页面的更新时，网页重新读取状态，用上次确认的快照合并本地修改。冲突字段采用服务端值，本地草稿可在同一标签页的更多菜单查看。

读取 `/api/state` 时可在 `X-Orchard-Revision` 中传入已确认的版本。版本相同则返回 HTTP 204，跳过任务和种子袋的读取。版本有变化或首次读取未带版本时返回 HTTP 200 和完整快照。

## MCP 工具

客户端通过标准输入输出启动 `node bin/guoyuan.js --mcp`。本地联调时可加 `--data "$PWD/.data"`，对应 `npm run dev` 的数据库。不要加 `--background`。每行一条 JSON-RPC 消息，诊断信息写入 stderr。支持 [initialize 握手](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) 和 [逐请求版本声明](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)。握手和查询工具列表时不打开数据库。

| 工具 | 用途 |
| --- | --- |
| `orchard_list_tasks` | 按树序列出摘要。可按 `treeId`、`scope`（`roots`、`leaves`、`all`）、标题 `query`、`kind` 或 `status` 筛选，默认略过果仓 |
| `orchard_get_task` | 以 `id` 读任务、上级路径、直接子任务、土壤、归类建议 `suggestion` 和派发指令。区分当前 `instruction` 与上次派发的 `task.sentText` |
| `orchard_create_tree` | 初始化一棵树和多级任务。未播种时传 `planted: false`，此时不能传子任务 |
| `orchard_add_tasks` | 指定 `parentId`，在现有树或分支下按序追加一批 `tasks` |
| `orchard_update_task` | 按 `id` 提交 `changes`。主干可播种和补充土壤。子任务可更新说明、勾选项、归类、排期、状态和检验记录 |
| `orchard_list_seeds` | 读取种子袋。它和任务列表都支持 `offset`、`limit`，默认 50 项，按 `nextOffset` 翻页 |
| `orchard_add_seed` | 传入 `text` 把想法放入种子袋 |

写操作必须带上上次读取或写入返回的 `revision`。这是全库版本，网页或其他 agent 的更新也会使版本变化。版本冲突或输入无效时，工具返回 `isError`，整批不写入。先重新读取、核对目标和现有内容，避免重复创建任务或追加记录。成功结果同时提供 JSON 文本和 `structuredContent`。

例如，先用 `orchard_list_tasks` 查重，再将下面的参数传给 `orchard_create_tree`。把示例中的版本替换成真实返回值。同批次的 `parentKey` 可以引用前面定义的 `key`，一次最多 200 项。返回的 `treeId` 和 `created[].id` 是永久 ID。

```json
{
  "revision": "0",
  "title": "论文复现",
  "soil": [{ "k": "data", "text": "原始数据在 data/，只读" }],
  "tasks": [
    { "key": "prepare", "title": "数据准备", "kind": "拆" },
    {
      "parentKey": "prepare", "title": "列出可用样本", "kind": "派",
      "done": "提交 manifest.csv", "check": "按目录复核样本数",
      "checks": { "goal": true, "verify": true, "ctx": true }
    },
    { "title": "核对实验结论", "kind": "人", "size": 1 }
  ]
}
```

开始工作时，用 `orchard_update_task` 将派类任务改为“进行中”，已有派发记录的进行中任务不会重复计数。若超过检验上限，需用户确认后再传 `allowOverCap: true`。交付前按 ID 重新读取，确认任务内容及状态仍与派发时一致，再用以下参数回写。只有叶子进入巡园队列，验收由用户在网页操作。

```json
{
  "revision": "<最新 revision>",
  "id": "<列出可用样本的任务 ID>",
  "changes": {
    "appendLog": "已生成 manifest.csv。清单行数与源目录文件数一致。",
    "status": "待检验"
  }
}
```

MCP 与 HTTP 进程分别打开同一 SQLite 文件，写入都通过 `db.apply` 核对版本。HTTP 进程有订阅时每秒检查一次 SQLite 的 `data_version`，检测到其他连接提交后发 SSE 提醒网页重新读取。网页对未保存草稿沿用三方合并。任务默认值、状态日志、派发文本和计时结算共用 `web/model.js`。

## 加新的界面文字

在 `app.js` 里写 `tt('中文')`，再到 `i18n.js` 的 `EN` 表里加上英文。任务的状态、归类等存的是中文值，显示时用 `tt(值)` 翻译，不要改存进去的值。

## 发布

1. 改 `package.json` 里的 `version`
2. `npm publish`，会先自动跑 `npm test`
