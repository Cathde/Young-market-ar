#!/bin/zsh
set -e

cd "$(dirname "$0")"

PORT=5173
URL="http://127.0.0.1:${PORT}/"

clear
echo "《今天你要买什么菜？》本地演示"
echo

if ! command -v npm >/dev/null 2>&1; then
  echo "没有找到 npm。请先安装 Node.js，再重新双击这个文件。"
  echo "下载地址：https://nodejs.org/"
  echo
  read "unused?按回车键关闭窗口。"
  exit 1
fi

if lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; then
  echo "检测到本地演示已经在运行，正在打开页面：${URL}"
  open -a "Microsoft Edge" "${URL}" 2>/dev/null || open "${URL}"
  exit 0
fi

if [ ! -d "node_modules" ]; then
  echo "首次运行需要准备本地依赖，请稍等..."
  npm install
  echo
fi

echo "正在启动本地演示：${URL}"
echo "请保持这个窗口打开；演示结束后，可以按 Control + C 停止。"
echo

(
  sleep 2
  open -a "Microsoft Edge" "${URL}" 2>/dev/null || open "${URL}"
) &

npm run dev -- --host 127.0.0.1 --port ${PORT} --strictPort
