# 部署与运行说明

## 环境要求

- Node.js 20+（实测 v24.17.0） / npm 10+
- Python 3.11+（实测 Python 3.14.6）
- Docker & Docker Compose（容器化复现）

## 方式一：一键本地启动

Windows PowerShell：

```powershell
.\scripts\start.ps1
```

Linux / macOS：

```bash
bash scripts/start.sh
```

脚本会自动清除 `PYTHONHOME` 与 `PYTHONPATH` 干扰变量；若 `backend/app/main.py` 就绪则启动后端（`http://localhost:8000`），随后启动前端（`http://localhost:5173`）。后端尚未合并前，可在前端顶栏开启 Mock 模式完整演示 4 个核心页面。

## 方式二：Docker Compose 一键部署

```bash
docker compose up --build -d
```

- 前端入口：`http://localhost:8080`（Nginx 自动将 `/api` 代理至 `backend:8000`）
- 后端接口：`http://localhost:8000/docs`
- 停止并清理卷：

```bash
docker compose down -v
```

## 端口与环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./data/admission.db` | 数据库连接串（15 万压测可切 PostgreSQL） |
| `SNAPSHOT_DIR` | `/app/snapshots` | 运行快照目录 |
| `VITE_API_PROXY` | `http://localhost:8000` | 前端开发代理目标 |
| `VITE_USE_MOCK` | `false`（容器）/ `true`（本地独立预览） | 是否默认启用前端 Mock |

## 常见问题

1. **Windows 报 `No module named 'encodings'`**：清空全局环境变量 `PYTHONHOME`、`PYTHONPATH` 后重试，或直接使用 `scripts/start.ps1`。
2. **端口占用**：修改 `docker-compose.yml` 中的端口映射或释放 8000 / 5173 / 8080 端口。
