$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

# 清除旧环境 PYTHONHOME/PYTHONPATH 干扰
$env:PYTHONHOME = $null
$env:PYTHONPATH = $null

Write-Host "[1/2] 检查后端服务..."
$BackendMain = Join-Path $Root "backend\app\main.py"
if (Test-Path $BackendMain) {
    $BackendDir = Join-Path $Root "backend"
    Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload" -WorkingDirectory $BackendDir
    Write-Host "后端已启动: http://localhost:8000"
} else {
    Write-Host "未检测到 backend/app/main.py，跳过后端启动（前端可切换 Mock 模式演示）"
}

Write-Host "[2/2] 启动前端服务..."
$FrontendDir = Join-Path $Root "frontend"
Push-Location $FrontendDir
if (-not (Test-Path "node_modules")) {
    npm install
}
Write-Host "前端地址: http://localhost:5173"
npm run dev
Pop-Location
