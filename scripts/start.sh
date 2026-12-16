#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
unset PYTHONHOME PYTHONPATH

echo "[1/2] 检查后端服务..."
if [ -f "$ROOT_DIR/backend/app/main.py" ]; then
  (cd "$ROOT_DIR/backend" && python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload) &
  BACKEND_PID=$!
  trap 'kill "$BACKEND_PID" 2>/dev/null || true' EXIT
  echo "后端已启动: http://localhost:8000"
else
  echo "未检测到 backend/app/main.py，跳过后端启动（前端可切换 Mock 模式演示）"
fi

echo "[2/2] 启动前端服务..."
cd "$ROOT_DIR/frontend"
if [ ! -f node_modules/vite/package.json ] ||
   [ ! -f node_modules/papaparse/package.json ] ||
   [ ! -f node_modules/read-excel-file/package.json ]; then
  npm install
fi
echo "前端地址: http://localhost:5173"
npm run dev
