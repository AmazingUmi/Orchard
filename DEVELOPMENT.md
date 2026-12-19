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
web/index.html      页面骨架
web/style.css       样式
mac/menubar.js      macOS 状态栏图标：算菜单内容、启动子进程、处理点击
mac/statusitem.jxa.js  状态栏图标的显示部分（系统自带的 osascript 运行，不用编译）
mac/icons/          状态栏图标，18×18 单色 SVG
web/i18n.js         界面语言：tt('中文原文', ...参数) 查英文表，查不到就显示中文
web/api.js          调后端接口
web/model.js        配置、三方合并、树索引与导入校验
web/app.js          界面
test/               服务端、命令行、前端数据逻辑和状态栏菜单的测试
qa/browser.mjs      浏览器交互回归
qa/performance.mjs  浏览器性能复测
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

读取 `/api/state` 时可在 `X-Orchard-Revision` 中传入已确认的版本。版本相同则返回 HTTP 204，跳过任务和种子袋的读取。版本有变化或首次读取未带版本时返回 HTTP 200 和完整快照。

## 加新的界面文字

在 `app.js` 里写 `tt('中文')`，再到 `i18n.js` 的 `EN` 表里加上英文。任务的状态、归类等存的是中文值，显示时用 `tt(值)` 翻译，不要改存进去的值。

## 发布

1. 改 `package.json` 里的 `version`
2. `npm publish`，会先自动跑 `npm test`
