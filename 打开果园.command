#!/bin/bash
# 双击运行：启动果园并用默认浏览器打开。关掉这个终端窗口就停止。
# 需要 Node.js 22.13 或更新的版本。
cd "$(dirname "$0")" || exit 1
exec node bin/guoyuan.js "$@"
