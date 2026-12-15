#!/bin/bash
# 双击运行：在本机 8765 端口启动果园，并用默认浏览器打开。
# 关掉这个终端窗口就停止。数据存在浏览器里，地址固定为 http://127.0.0.1:8765 才能每次读到同一份数据。
cd "$(dirname "$0")" || exit 1
PORT=8765
URL="http://127.0.0.1:$PORT/"
if curl -s -o /dev/null "$URL"; then
  echo "果园已经在运行，直接打开：$URL"
  open "$URL"; exit 0
fi
(sleep 1; open "$URL") &
echo "果园运行中：$URL"
echo "关掉这个窗口即可停止。"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
