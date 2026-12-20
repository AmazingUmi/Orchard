# 🍊 果园 Orchard

**果园**是一个帮你拆解研究任务的小工具，界面是手绘风的果园。

每个研究课题是一颗种子。把问题想清楚后播种，拆出来的任务长成枝叶。对每个任务，果园帮你判断它适合交给 AI agent，还是该自己动手；派给 agent 的任务，它会帮你写好指令。做完验收通过的任务会结出果子。

它在你自己的电脑上运行，数据保存在本机，不需要注册账号。若连接了 agent，调用工具时会把相应内容交给该客户端。

[English](#english)

## 安装和打开

先确认电脑上装了 [Node.js](https://nodejs.org) 22.13 或更新的版本。在终端里输入 `node -v` 就能查看版本。

然后在终端里运行：

```
npx @amazingumi/guoyuan
```

浏览器会自动打开果园（http://127.0.0.1:8765）。用完之后，回到终端按 `Ctrl+C` 关掉它。

如果会经常用，可以把它装成一个命令，以后输入 `guoyuan` 就能打开：

```
npm install -g @amazingumi/guoyuan
guoyuan
```

默认情况下，关掉终端果园也会跟着退出。想让它留在后台：

```
guoyuan --background
```

这样启动后可以直接关掉终端。要退出时，点状态栏图标里的“退出果园”，或运行启动时提示的 `kill` 命令。重启电脑后需要重新运行一次。

## 怎么用

**林间**：你所有的树都在这里。点“播下新种子”写下一个研究问题。想清楚以后勾上“目标清楚”再播种，然后往下拆任务：

- 按 `Enter` 新建任务，`Tab` 缩进成子任务，`Shift+Tab` 提回上一级
- 每个任务回答几个问题，比如目标清不清楚、结果好不好检验、能不能撤回。果园会据此建议把它归为“派”（交给 agent）、“人”（自己做）、“想”（还要想）或“拆”（继续拆）
- 归为“派”的任务会生成一段给 agent 的指令，复制就能用
- 每棵树有自己的**土壤**，用来写课题背景、试过的路、术语约定和数据位置。派发指令时会自动带上

叶子的样子就是任务的状态：嫩芽是待处理，绿叶是进行中，花苞是等你验收，果子是已经通过，黄叶是需要返工。

**朝夕**：把一天排成几段：巡园（验收、处理返工、派发）、深耕（专注做自己的事）、漫想（想还没想清楚的问题）、修枝（整理种子袋、安排明天）。每段可以计时。

- 巡园的“在路上”列出等待 agent 返回的任务。点开可查看上次成功复制派发的指令。拿到结果后点“收到结果，待检验”，再选择通过或返工。复制失败会保留原状态，手动复制后可自行改成“进行中”。
- 修枝时点“定位到树上”展开对应任务，或点“继续拆分”直接添加子任务。
- 深耕中完成、搁置或移走正在做的任务会自动停止该任务的计时。跨过午夜的时段仍属于开始当天，统计工时按实际日期计算。

**四时**：按今天、本周、本月看收获了多少果子，派出去多少，返工多少。只统计通过的叶子任务，避免分支与子任务重复计果。查看全部收获时，跨度超过 24 个月的图表按年汇总。

**种子袋**：右上角的小袋子，或者按 `Alt+S`。突然想到什么，先丢进去，修枝的时候再整理。

**语言**：右上角“⋯ → 设置”里可以切换中文和英文。

## 让 agent 通过 MCP 管理任务

连接后，可以直接用自然语言让 agent 建计划或回写结果。

> 在果园里查找“论文复现”。没有就建一棵树，按数据准备、复现实验、结果核对拆分任务。每项写清完成标准和检验方式。把可交给你的任务归为“派”，最后的结果核对留给我。这次只做计划。

> 只处理我刚派发的这项任务。先按指令中的任务 ID 读取最新内容和土壤。开始时标为进行中，完成后追加结果、文件位置和检验依据，改为待检验。遇到阻塞就写下原因。

在网页中点“复制指令，派出去”，把复制的内容发给 agent 即可。指令中包含稳定的任务 ID，同名任务也能区分。agent 回写后，打开的网页会自动同步。叶子任务进入“朝夕 → 巡园”等待你验收。MCP 无法设为“通过”、改写已通过的叶子、改动果仓或删除任务。

**连接 Codex 时**，在 Orchard 源码目录运行一次下面的命令。它使用当前目录的版本，移动目录后需要更新配置。

```sh
codex mcp add orchard -- "$(command -v node)" "$PWD/bin/guoyuan.js" --mcp
```

若已安装支持 `--mcp` 的全局命令，也可用 `codex mcp add orchard -- guoyuan --mcp`。用 `codex mcp get orchard` 核对配置。要断开连接，运行 `codex mcp remove orchard`，果园里的数据会保留。

**其他支持 stdio 的客户端**可使用以下配置，把路径换成本机的绝对路径。

```json
{
  "mcpServers": {
    "orchard": {
      "command": "node",
      "args": ["/absolute/path/to/Orchard/bin/guoyuan.js", "--mcp"]
    }
  }
}
```

客户端会自行启动 MCP，无需先打开网页，也无需开放网络端口。默认共用 `~/.guoyuan`。如果网页使用了自定义目录，请在 MCP 启动参数末尾也加上 `--data` 和相同的绝对路径。想试用时可以给两边指定一个单独的空目录。

**请只连接你信任的客户端。** 接入的客户端可以读取该目录下所有树、任务、检验记录、土壤和种子袋。工具返回的文字可能进入其云端模型的上下文。

## macOS 状态栏图标

在 Mac 上启动果园后，状态栏会出现一个图标：空闲时是橘子，进入时段后换成对应的图形（花篮是巡园，苗是深耕，蒲公英是漫想，枝剪是修枝）。点开可以看到还剩多久，并能：

- 点某个时段：打开网页并按默认时长开始；做完的时段只进去看看，不计时
- 打开果园：回到“林间”
- 退出果园：停掉整个果园，和在终端里按 `Ctrl+C` 一样

果园停止后图标自动消失。不想要图标就加 `--no-menubar`。菜单的语言跟系统走。

## 数据存在哪

所有数据都存在你电脑上的 `~/.guoyuan` 文件夹里：

- `guoyuan.db`：果园的全部数据
- `snapshots/`：每天自动留一份备份，保留最近 30 天

想手动备份，可以在“⋯ → 备份与导入”里点“下载文件”。恢复时点“从文件导入”，选一份备份文件（自动快照也可以），核对预览后点“确认导入”。树和种子袋只补上缺的内容。备份中的设置和活动时段会替换当前配置。

多个标签页或设备同时改动同一字段时，果园保留服务端版本并提示核对草稿。可在原标签页“⋯ → 查看冲突草稿”找回本地修改。草稿只留在该标签页会话中，关闭前请复制需要保留的内容。

换电脑时，把整个 `~/.guoyuan` 文件夹拷过去就行。

## 用手机打开

```
guoyuan --host 0.0.0.0
```

终端会显示一个局域网地址，在同一个 Wi-Fi 下的手机上打开它即可。注意果园没有密码，同一网络里的任何人都能打开和修改，只在你信任的网络里这样用。

## 更多选项

| 选项 | 说明 |
|---|---|
| `--port 8766` | 换一个端口（默认 8765） |
| `--host 0.0.0.0` | 允许局域网里的其他设备访问（默认只有本机） |
| `--data <文件夹>` | 把数据存到别的地方，比如移动硬盘 |
| `--background` | 在后台运行，关掉终端也不退出。日志在数据文件夹的 `guoyuan.log` |
| `--mcp` | 由 agent 客户端启动本地 stdio 服务，不打开网页。不能与 `--background` 同用 |
| `--no-open` | 启动后不自动打开浏览器 |
| `--no-menubar` | 不在 macOS 状态栏显示图标 |
| `--help` | 查看所有选项 |

## 常见问题

**打开后是空的，之前的数据去哪了？** 数据存在 `--data` 指定的文件夹里，默认是 `~/.guoyuan`。如果之前用 `--data` 换过位置，请带上同样的参数再打开。

**提示端口被占用？** 换一个端口，比如 `guoyuan --port 8766`。

**字体看起来不一样？** 果园的手写字体是从网上加载的，没有网络时会换成系统自带的楷体，不影响使用。

**怎么升级？** 用 `npx` 的话每次都会用最新版。装成命令的，运行 `npm install -g @amazingumi/guoyuan` 就会升级。

**怎么卸载？** 运行 `npm uninstall -g @amazingumi/guoyuan`。数据还留在 `~/.guoyuan`，不需要的话手动删掉这个文件夹。

---

## English

**Orchard** helps you break research work down into trees of tasks and decide which ones to hand to an AI agent and which to do yourself. It runs locally and requires no account. If you connect an agent, the client receives the results of the tools it calls.

### Install and open

You need [Node.js](https://nodejs.org) 22.13 or newer. Then run:

```
npx @amazingumi/guoyuan
```

Your browser opens Orchard at http://127.0.0.1:8765. Press `Ctrl+C` in the terminal to stop it. To install it as a command: `npm install -g @amazingumi/guoyuan`, then run `guoyuan`.

Closing the terminal also stops Orchard. To keep it running, start it with `guoyuan --background`; quit it from the menu bar icon or with the `kill` command it prints.

The interface is available in English and Chinese. Switch in **⋯ → Settings**.

### Manage tasks from an agent with MCP

From the Orchard source directory, register the local version with Codex once.

```sh
codex mcp add orchard -- "$(command -v node)" "$PWD/bin/guoyuan.js" --mcp
```

Other stdio clients can launch `node /absolute/path/to/Orchard/bin/guoyuan.js --mcp`. The client starts the process as needed. It uses the same local database as the web app, even when the web app is closed. If you set `--data`, use the same absolute path for both.

Try asking your agent to “Find or create a tree for reproducing the paper. Break it into data preparation, experiments and review. Add acceptance criteria and leave the final review to me.” You can also paste instructions copied from Orchard. They include a task ID so the agent can read the context, append results and submit the task for review. Open pages refresh automatically. Review leaf tasks in Patrol. MCP cannot approve work, edit accepted leaves or archived trees, or delete tasks.

Only connect trusted clients. They can read all tasks, project context and seed bag entries in the selected data directory. Tool results may be sent to the client's model provider.

### macOS menu bar icon

On a Mac, a menu bar icon appears while Orchard is running. It shows an orange when you are idle and changes with the block you are in (basket: Patrol, seedling: Deep work, dandelion: Wander, shears: Prune). From its menu you can start one of today’s blocks with its default length, open Orchard, or quit it (the same as pressing `Ctrl+C`). Use `--no-menubar` to turn it off. The menu follows the system language.

### How it works

- **Grove**: all your trees. Plant a seed (a research question), then split it into tasks. For each task, Orchard suggests whether to send it to an agent, do it yourself, think more, or split it further, and writes the instructions for the agent. Each tree has **soil**: background, past attempts, terms and data locations that are added to every instruction.
- **Day**: plan your day in blocks: Patrol (review and send), Deep work, Wander and Prune, each with an optional timer.
- In Patrol, open **Out with agents** to check the last instructions and mark results ready for review. In Prune, **Show in tree** locates a task and **Split further** adds a subtask.
- **Seasons**: what you harvested today, this week and this month.
- **Seed bag** (`Alt+S`): capture ideas quickly and sort them later.

### Your data

Everything is stored in `~/.guoyuan`: `guoyuan.db` holds the data, and `snapshots/` keeps a daily backup for 30 days. You can also download a backup file from **⋯ → Backup & import** and import it again later. To move to another computer, copy the whole `~/.guoyuan` folder.

Review the import preview before confirming. Imports add missing items and restore settings and the active block. If edits conflict across devices, the server value is kept. Copy any local edits you need from **⋯ → View conflicting drafts** before closing that tab.

### Options

| Option | Meaning |
|---|---|
| `--port 8766` | Use another port (default 8765) |
| `--host 0.0.0.0` | Allow other devices on your network (default: this computer only). There is no password. |
| `--data <folder>` | Keep the data somewhere else |
| `--background` | Keep running after the terminal is closed. Output goes to `guoyuan.log` in the data folder |
| `--mcp` | Start the stdio MCP server. Incompatible with `--background`. |
| `--no-open` | Don't open the browser |
| `--no-menubar` | No macOS menu bar icon |

## License

MIT
