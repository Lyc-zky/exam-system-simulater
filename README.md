# exam-system-simulater

简化广州中考公办高中录取模拟系统。

## 技术栈

- 后端：Python 3.11+ / FastAPI / SQLAlchemy / SQLite（大规模压测切 PostgreSQL）
- 前端：Vue 3 / Vite / Element Plus / ECharts
- 测试：Node.js 内置测试工具（前端演示），pytest（后端）
- 部署：Docker Compose

## 目录结构

```text
backend/
  app/
    engine/    # 投档规则引擎（纯函数）
    models/    # 数据模型与迁移
    api/       # 接口路由
    services/  # 快照、编排、查询、统计
    data_io/   # 导入校验、数据生成、导出
  tests/
    golden/    # 人工预期黄金用例
frontend/      # Web 前端（4 核心页）
data/demo/     # 演示数据集
docs/          # 设计与测试文档
```

## 快速启动

Windows 双击根目录 `start.bat`（或运行 `.\scripts\create_shortcut.ps1` 生成带图标快捷方式 `start.lnk`），也可在终端执行：

```powershell
.\scripts\start.ps1
```

Docker Compose 一键部署（前端 `8080`，后端 `8000`）：

```bash
docker compose up --build -d
```

详见 [docs/deploy.md](docs/deploy.md) 与 [docs/demo_script.md](docs/demo_script.md)。

在仓库根目录运行前端回归测试，覆盖名额、快照、志愿和文件导入。

```powershell
npm --prefix frontend ci
npm --prefix frontend test
```

## 分支规范

- `main`：稳定主分支（仅通过 PR 合并）
- `dev`：日常集成分支
- `feat/<模块>`：功能开发分支
