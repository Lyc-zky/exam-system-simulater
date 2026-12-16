@echo off
chcp 65001 >nul
setlocal
title 广州中考公办高中录取模拟系统

cd /d "%~dp0"
set "PYTHONHOME="
set "PYTHONPATH="

echo ========================================
echo   广州中考公办高中录取模拟系统
echo ========================================
echo.

powershell -NoProfile -Command "if (Test-NetConnection -ComputerName 127.0.0.1 -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
  echo 检测到前端已在 http://127.0.0.1:5173/ 运行，正在打开浏览器...
  start "" "http://127.0.0.1:5173/"
  exit /b 0
)

if exist "backend\app\main.py" (
  echo [1/2] 检测到后端入口，正在新窗口启动 FastAPI...
  start "录取模拟系统-后端" /D "%~dp0backend" cmd /k "set PYTHONHOME=& set PYTHONPATH=& python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
) else (
  echo [1/2] 未检测到 backend\app\main.py，以 Mock 仿真模式启动前端
)

echo [2/2] 正在启动前端服务 (http://127.0.0.1:5173/)...
cd /d "%~dp0frontend"
if not exist "node_modules" (
  echo 首次运行，正在安装前端依赖...
  call npm install
  if errorlevel 1 (
    echo 依赖安装失败，请检查 Node.js 与网络环境。
    pause
    exit /b 1
  )
)

start "" /B powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 30; $i++) { Start-Sleep -Milliseconds 500; try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 5173); $c.Close(); Start-Process 'http://127.0.0.1:5173/'; break } catch {} }"

echo 服务启动后将自动打开浏览器；按 Ctrl+C 或关闭窗口可停止服务。
echo.
call npm run dev -- --host 127.0.0.1 --port 5173
if errorlevel 1 (
  echo 前端服务异常退出。
  pause
)
endlocal
