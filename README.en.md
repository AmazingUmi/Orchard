![Orchard, a little robot picking oranges beside a research notebook with a hand-drawn task tree](docs/images/orchard.jpg)

<p align="center">
  <strong>Orchard · Break research into tasks, share the work with AI, and review the results.</strong>
</p>
<p align="center">
  <a href="README.md">简体中文</a> · <a href="#quick-start">Quick start</a> · <a href="#connect-via-mcp">MCP</a> · <a href="#field-guide">Field guide</a> · <a href="https://www.npmjs.com/package/@amazingumi/guoyuan">npm</a>
</p>

## Quick start

With [Node.js](https://nodejs.org/) 22.13 or newer installed, run this in a terminal.

```sh
npx @amazingumi/guoyuan@latest
```

Your browser opens [Orchard locally](http://127.0.0.1:8765). No account needed. Data lives in `~/.guoyuan` by default. Try **See an example** on your first visit. Press `Ctrl+C` in the terminal to stop the server.

<details>
<summary>Install the command or run in the background</summary>

```sh
npm install -g @amazingumi/guoyuan@latest
guoyuan
```

To keep Orchard running after closing the terminal, start it with `guoyuan --background`. Choose **Quit Orchard** in the macOS menu bar or Windows tray, or run the command printed at startup, to stop it. Start it again after a reboot.

Repeat the install command to upgrade. Running `npm uninstall -g @amazingumi/guoyuan` leaves your data in place.

</details>

## Grove · Who does what?

You're mapping the **dawn chorus** in a park. Which tasks can an AI agent take on? Select a task, describe what counts as finished and how you'll check it, then tick the boxes that apply. Orchard suggests how to divide the work.

![The Dawn chorus map tree with Plot the dawn spectrograms selected. The task calls for one plot per site on a common scale and a check against three recordings.](docs/images/tree-en.png)

| How to divide the work | Example from the map |
| --- | --- |
| **Agent** · Clear goal, easy to verify | Plot one spectrogram per site |
| **Me** · Needs your judgment or practice | Listen again to ambiguous calls |
| **Think** · Still an open question | How should we label overlapping calls? |
| **Split** · Too much to check at once | Break recording prep into site checks, indexing and plotting |

<details>
<summary>Plant your first tree, add tasks and use keyboard shortcuts</summary>

In **Grove**, choose **Plant the first seed** and write down your research question. Tick **Clear goal**, then choose **Plant → Grow the first branch**. Use **Plant a new seed** for the next project.

![Two project trees in Grove with the option to plant a new seed on the right](docs/images/grove-en.png)

- Press `Enter` to add a sibling task, `Tab` to nest it, `Shift+Tab` to bring it up a level and `Alt+↑/↓` to reorder tasks.
- An idea without a home? Press `Alt+S` to drop it in the **Seed bag** and sort it during Prune.
- Buds are new tasks, green leaves are in progress, blossoms await review and yellow leaves need another pass. Accepted tasks bear fruit.

</details>

## Day · Send a task and review the result

Mark **Plot the dawn spectrograms** as **Agent**. Choose **Copy instructions and send**, then paste the instructions into your agent's chat. They include the task ID, acceptance criteria, review steps and any background or data locations you recorded in **Soil**. With [MCP](#connect-via-mcp), the agent can write results back to the same task.

<p align="center">
  <img src="docs/images/today-en.png" width="400" alt="Day divided into Patrol, Deep work, Wander and Prune">
  <img src="docs/images/inbox-en.png" width="400" alt="Patrol showing the spectrograms ready for review, with Passed and Redo actions">
</p>

In **Patrol → Pick blossoms**, click the task name to review the results. Listen to three clips and check that the calls line up with the plots. Choose **Passed** if they match. Otherwise, choose **Redo**, note what went wrong and send the task back.

Save **Deep work** for your own tasks and **Wander** for open questions. Use **Prune** to sort the seed bag and plan tomorrow. Each block has an optional timer.

<details>
<summary>Track a handoff without MCP</summary>

Once the instructions are copied, the task appears under **Patrol → Out with agents**. Open it to see the last instructions. When the agent replies, choose **Result received · review next**. If the browser blocks copying, the status stays unchanged. Copy the text manually and mark the task **In progress**.

</details>

## Seasons · What did you finish this week?

Approving the spectrograms adds one orange to the tree. This week the two trees show **16 completed tasks**, with 10 oranges from agents and 6 apples from your own work. Only accepted leaf tasks count, so parent branches never inflate the total.

![A week in Seasons with daily harvests, new branches, tasks sent out, redos and deep work hours](docs/images/harvest-en.png)

## Connect via MCP

An agent can turn a project brief into a tree, add subtasks, update progress and save ideas in the seed bag. See the [seven local tools and examples](DEVELOPMENT.md#mcp-工具) in Chinese.

For **Codex**, register Orchard once in your terminal. The client starts the MCP server on demand, even when the web app is closed.

```sh
codex mcp add orchard -- npx -y @amazingumi/guoyuan@latest --mcp
```

Try this prompt with your agent.

> Find “Dawn chorus map” in Orchard. If it doesn't exist, plant a tree with branches for preparing recordings, identifying species and building the map. Give each task acceptance criteria and a way to check the result. Assign the spectrograms to yourself and leave the listening checks to me. Only make the plan for now.

The agent can append results and evidence, then mark a task **To review**. You decide whether it passes in the web app. MCP cannot approve work, edit accepted leaves or archived trees, or delete tasks.

<details>
<summary>Ask the agent to update a task you've already sent</summary>

Include this with the instructions copied from Orchard.

> Use the task ID to read the latest task and its soil. Work only on this task. Mark it in progress when you start. When you're done, append the results, file locations and verification evidence, then mark it ready for review. If you're blocked, record why.

</details>

<details>
<summary>Global installs, local source and other MCP clients</summary>

For a global install, register with `codex mcp add orchard -- guoyuan --mcp`. To use a local checkout, run this from the repository root.

```sh
codex mcp add orchard -- "$(command -v node)" "$PWD/bin/guoyuan.js" --mcp
```

Check the configuration with `codex mcp get orchard`. To disconnect, run `codex mcp remove orchard`. Your data stays in place.

Other stdio clients can use this configuration.

```json
{
  "mcpServers": {
    "orchard": {
      "command": "npx",
      "args": ["-y", "@amazingumi/guoyuan@latest", "--mcp"]
    }
  }
}
```

MCP and the web app share `~/.guoyuan` by default. If you use `--data`, pass the same absolute path to both. Open pages refresh automatically. After a version conflict, ask the agent to reread the task and check what changed before trying again.

</details>

**Only connect clients you trust.** A client can read all tasks, soil, review notes and seed bag entries in the selected data directory. It may send tool results to its cloud model provider.

## Field guide

<details>
<summary>Pruning, timers and harvest totals</summary>

- In **Prune**, choose **Show in tree** to find a task or **Split further** to add a subtask.
- In **Deep work**, finishing, shelving or moving the current task out of the block stops its timer. A block that crosses midnight belongs to its start date. Hours count on the days you worked them.
- In **Seasons**, view today, this week, this month or the entire harvest. The full history groups periods longer than 24 months by year.

</details>

<details>
<summary>Language, fonts and the menu bar or tray icon</summary>

Switch between English and Chinese in **⋯ → Settings**. The handwriting font loads online. Orchard uses system fonts offline.

On a Mac, the orange in the menu bar changes with the current block. Open it to check the time left, start a block, return to Grove or quit Orchard. Selecting a completed block opens it without starting a timer. The menu follows the system language.

On Windows, the icon sits in the tray at the right of the taskbar. Right-click it for the same menu, or left-click to go straight to Grove. If you can't see it, click `^` on the taskbar and drag the icon out to keep it visible.

</details>

<details>
<summary>Backups, moving computers and recovering conflicting drafts</summary>

- **Storage.** The default database is `~/.guoyuan/guoyuan.db`. The `snapshots/` folder keeps the last 30 daily snapshots. If your orchard looks empty, check which `--data` path you used.
- **Backups.** In **⋯ → Backup & import**, download a backup or preview a file before confirming an import. Imports add missing tree and seed bag items. The backup replaces settings and the active block.
- **Moving computers.** Stop the web server and any connected MCP clients, then copy the whole data directory to the new computer.
- **Conflicts.** If two devices edit the same field, the server value is kept. Open **⋯ → View conflicting drafts** in the original tab and copy any edits you need before closing it.

</details>

<details>
<summary>Phone access, background logs and command-line options</summary>

On a trusted network, run `guoyuan --host 0.0.0.0`. Open the LAN address printed in the terminal on a phone connected to the same Wi-Fi. **Orchard has no password. Anyone on that network can read and change your data.**

| Option | Purpose |
| --- | --- |
| `--port 8766` | Choose another port if the default 8765 is in use |
| `--host 0.0.0.0` | Allow LAN access. The default is local access only |
| `--data <folder>` | Set a data directory, also available via `GUOYUAN_DATA` |
| `--background` | Run in the background and log to `guoyuan.log` in the data directory |
| `--mcp` | Run the stdio MCP server. Incompatible with `--background` |
| `--no-open` | Skip opening the browser |
| `--no-menubar` | Hide the macOS menu bar or Windows tray icon |
| `--help` | Show all options |

</details>

---

[GitHub](https://github.com/AmazingUmi/Orchard) · [Development and testing (Chinese)](DEVELOPMENT.md) · [MIT license](LICENSE) · [简体中文](README.md)
