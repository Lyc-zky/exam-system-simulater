# 广州大学学生实验报告

**实验课程名称**：软件系统开发实践
**实验项目名称**：简化广州中考公办高中录取模拟系统 · 设计报告（成员 3 负责「测试与报告」部分）
**开课学院及实验室**：计算机科学与网络工程学院 · AI实验室
**年级/专业/班**：软件 243
**姓名 / 学号**：见线下提交包（公开仓库已脱敏）

> 成员 3 的负责范围是「测试与报告」：测试设计、测试结果与报告（第 4 章、`backend/tests/`、`docs/`）；
> 其余章节为汇总各成员模块内容。

**分工表**

| 成员 | 职责 | 负责目录 | 占比 |
|---|---|---|---|
| 成员 1 | 规则引擎 | `backend/app/engine/`、`docs/rules.md` | 21% |
| 成员 2 | 后端与数据库 | `backend/app/models/`、`api/`、`services/` | 20% |
| 成员 3 | 测试与报告 | `backend/tests/`、`docs/` | 20% |
| 成员 4 | 数据与仿真 | `backend/app/data_io/` | 18% |

---

## 第 1 章 项目概述与需求分析

### 1.1 项目目标

实现「简化广州中考公办高中录取模拟系统」：给定初中、高中、招生计划、名额分配、自主招生资格与考生志愿，按录取规则逐批模拟投档，输出录取名单、计划完成情况、结转流水与逐考生投档轨迹，并支持「高分滑档」案例的 A/B 对照重跑。

### 1.2 业务对象

| 对象 | 说明 |
|---|---|
| 学校 | 初中（JUNIOR）、高中（HIGH）；高中带统招批次（3/4）、是否可自招 |
| 招生计划 | 每所高中每批次一条；类别 SELF / QUOTA_POOL / UNIFIED；有初始名额与控制线 |
| 名额分配 | 第二批名额池按 `(school_id, junior_id)` 分配给各初中（指标到校） |
| 考生 | 考号、姓名、所属初中、总分、同分序号；志愿按批次、序号填到学校 |

### 1.3 录取规则

1. **梯度带**：以 G1 为第一梯度线，Δ 为间隔向下切带，`=G1` 归第 1 档；末档截至 L；低于 L 不投档（BELOW_L）。
2. **第一批（自主招生）**：须有 PASS 资格、总分 ≥ L、达计划控制线；按校内考核排名 `rank` 升序录取至满额。
3. **第二～四批**：严格按「梯度高→低 → 志愿 1→n → 计划池内总分↓、同分序号↑」投档；第二批按 `(target_school_id, junior_id)` 隔离初中名额，无名额记 NOT_IN_POOL。
4. **余额结转**：第一批剩余 → 本校第三批（BATCH1_ROLLOVER）；第二批按高中汇总各初中池剩余 → 本校第三批（BATCH2_ROLLOVER）；初始化时「第二批总额 − 已分配」→ 本校第三批（INIT_ADJUST）。三、四批不互转，每笔只结转一次。
5. **五条不变量**：唯一录取、不超有效名额、录取资格合规、`initial + in − out == admitted + remain`、账实一致。
6. **控制线比较符**：默认 `>=`，可切换 `>` 验证边界。
7. **比例切分**：第三批高中总计划 400 人 → 自招 40 / 名额分配 200 / 统招 160（10% / 50% / 40%）。

### 1.4 前端页面（4 页）

| 路由 | 页面 | 主要功能 |
|---|---|---|
| `/data` | 数据与计划管理 | 6 类基础数据页签、生成虚构数据（seed）、批量导入与异常样例 |
| `/run` | 投档运行控制台 | 规则参数、运行前体检、完整/按批执行、5 条不变量、结转流水 |
| `/results` | 结果查询与统计看板 | 指标卡、分布图、学校/计划/初中统计、考生轨迹、倒挂清单、导出 |
| `/cases` | 高分滑档 A/B 对照 | 两组经典案例、改志愿重跑对比、A/B 日志 |

## 第 2 章 系统总体设计

### 2.1 技术栈

Python 3.11+ / FastAPI / SQLAlchemy / SQLite（大规模压测切 PostgreSQL）；Vue 3 / Vite / Element Plus / ECharts；pytest 与 Node 内置测试；Docker Compose 部署。

### 2.2 总体架构

```
frontend (Vue3/Vite)  ──HTTP──▶  backend (FastAPI)
  src/api/mock.js（演示引擎）        app/engine/   投档规则（纯函数）
  src/views/*.vue 4 页               app/models/   11 张表
  src/api/client.js 接口层           app/services/ 快照、编排、查询
                                     app/data_io/  导入校验、生成、导出
                                     tests/        pytest 黄金用例回归
data/demo/  演示数据占位
docs/       设计、推演、对照、部署、演示文档
```

### 2.3 分层原则

- 录取逻辑仅存在于 `backend/app/engine/`；`api/` 与 `services/` 不写投档判断。
- 引擎为纯函数：`run_full(snapshot, rule_params)` → `{admissions, logs, transfers, plan_states, invariants, ...}`，不依赖数据库。

### 2.4 数据模型（11 表，成员 2）

`school` / `candidate` / `plan` / `quota_allocation` / `qualification` / `volunteer` / `run` / `run_plan_state` / `admission` / `admission_log` / `transfer_log`。其中 `run_plan_state.transferred_out` 记录转出；`volunteer.target_school_id` 同批去重、序号连续。

### 2.5 接口设计（成员 2 规划）

- `POST /api/runs/validate`：运行前体检（拦截重复、越界、跳号、名额超池、计划非法组合等）。
- `POST /api/runs`：FULL / BATCH，`parent_run_id` 关联；调引擎、存 `result_hash`；历史只读。
- 查询：按考生（逐志愿轨迹与原因码）、计划、高中、初中；统计分列最低录取分与末位考生（总分/志愿号/同分序号），无人录取返回「无」。
- `POST /api/cases/compare`：滑档 A/B，同一快照仅改指定考生志愿重跑。
- 数据：`GET /api/data/template/{entity}`、`POST /api/data/import`、`POST /api/data/generate`、`GET /api/export/{run_id}`。

> 当前仓库后端已落地 engine（成员 3 移植的参考实现，待成员 1 复核）；api / models / services / data_io 仍为骨架，由成员 2、4 继续。

## 第 3 章 投档算法设计

### 3.1 engine 模块

| 文件 | 职责 |
|---|---|
| `bands.py` | `build_gradient_bands(g1, delta, l)`、`calc_auto_g1`（前 10% 自动 G1）、`band_of` |
| `batch1.py` | 第一批自招：资格 / 控制线 / 排名 |
| `batch234.py` | 第二～四批：梯度→志愿→总分排序；第二批名额隔离 |
| `rollover.py` | INIT_ADJUST / BATCH1_ROLLOVER / BATCH2_ROLLOVER；显式防重结转校验 |
| `invariants.py` | 五条不变量断言（含余额与未录取人数核对） |
| `runner.py` | `run_full` / `run_batches`（续跑与批次校验） |
| `validation.py` | 基础数据与规则校验（issue 带 row / entity / id 定位） |
| `results.py` | 考生级结果与原因码派生（PENDING / NO_VOLUNTEER 等） |
| `stats.py` | 统计口径：最低录取分、末位考生（总分、志愿号、同分序号） |

### 3.2 梯度带（默认参数 L=492, G1=712, Δ=40）

`[712,∞) [672,712) [632,672) [592,632) [552,592) [512,552) [492,512)`
`=G1` 归第 1 档、`G1−1` 归第 2 档、末档下界为 L、`L−1` 为 BELOW_L。

### 3.3 第一批（自招）

资格（PASS）→ 总分 ≥ L → 达计划控制线 → 校内考核排名 `rank` 升序录取至满额；之后依次 QUOTA_FULL 之后的 `RANK_INSUFFICIENT`；无资格 `NO_QUALIFICATION`、未达线 `BELOW_CONTROL`。

### 3.4 第二～四批

外层固定为「梯度带 → 志愿序 → 计划池」；第二批额外按 junior 隔离名额（无名额 NOT_IN_POOL）。同分排序 `key=(-total_score, tie_seq)`。借「跨梯度多志愿优先」用例验证：高梯度第 6 志愿早于低梯度第 1 志愿（T13）。

### 3.5 余额结转

结转发生在批末：先 BATCH1，后 BATCH2，目标为「本校 batch=3 的 PLAN 状态」；初始化时对「第二批总额 − 已分配」执行 INIT_ADJUST。`transferred_out` 非 0 或存在同源同因记录时 `_assert_transfer_allowed` 报错（防重）。

### 3.6 五条不变量

`unique_admission` 唯一录取；`no_over_capacity` 不超有效名额；`valid_admission` 资格合规；`plan_conservation` `initial + in − out == admitted + remain`；`stats_consistent` 账实一致（admitted 合计 == 明细条数；remain 合计 == effective − out − admitted；未录取人数 == 考生数 − 录取数）。

### 3.7 续跑与批次校验

- 全新 BATCH 运行只能从第 1 批开始（或 FULL 一次跑完）；续跑只能执行 `completed_batch + 1`；
- 越界（不在 1~4）、跳批、回退、对已完成（已完成第 4 批）运行的续跑均抛 `ValidationError`（code `INVALID_BATCH`）；
- 续跑如传入 raw 规则参数且解析后与父运行不一致，抛 `ValidationError`（code `RULES_CHANGED`），不静默沿用父参数。

## 第 4 章 测试设计与结果

### 4.1 测试策略

先人工推演 → 冻结黄金期望（golden-frozen）→ 引擎对齐实现 → pytest 回归。任何不一致先查 `docs/manual_dry_run.md`，禁止用程序输出反填期望值。

### 4.2 小数据集

`backend/tests/golden/small_dataset.json`：2 初中（J1/J2）、4 高中（H1 三批全流程、H2 三批纯统招、H3 四批统招、H4 三批无自招）、16 考生、7 条计划、4 条名额分配、3 条自招资格、20 条志愿。覆盖梯度边界、控制线边界、同分、空志愿与已录取后仍填志愿。

### 4.3 黄金用例 T01–T14

| 编号 | 场景 |
|---|---|
| T01 | 基准：完整四批投档 |
| T02 | 梯度边界 |
| T03 | 控制线边界（`>`） |
| T04 | 同分序号 |
| T05 | 第一批自招（含 NO_QUALIFICATION / RANK_INSUFFICIENT 分支） |
| T06 | 第二批名额隔离 + INIT_ADJUST |
| T07 | 第一批余额结转 |
| T08 | 第二批余额结转 |
| T09 | 空志愿与待定 |
| T10 | 志愿序 |
| T11 | 异常拦截（10 条脏数据） |
| T12 | 可重复运行 / 逐批一致 |
| T13 | 跨梯度多志愿优先（高梯度第 6 志愿先于低梯度第 1 志愿） |
| T14 | 统计口径：最低录取分 711 ≠ 末位考生 718；无人录取返回「无」 |

### 4.4 自动化回归

- `test_engine_golden.py` **37 项**：T01–T14 逐场景断言、T11 十条脏数据、黄金文件规范。
- `test_invariants.py` **19 项**：5 条不变量、边界分数（=L/L-1/=G1/G1-1）、名额隔离、幂等结转、可重复运行、规则变体、**400 人比例切分（40/200/160）**、续跑/批次校验、统计口径、issue 定位、防重结转。
- `test_cases_ab.py` **4 项**：两个高分滑档 A/B 案例。

前端：`frontend/tests/admission.test.js` **12 项**（node:test）。

### 4.5 结果

`python -m pytest backend/tests -q` → **60 passed**（37 + 19 + 4）。

## 第 5 章 部署与运行

- 前端：`npm --prefix frontend ci && npm --prefix frontend test`。
- 后端测试：`python -m pytest backend/tests -q`（Python 3.11+、pytest，见 `backend/requirements-dev.txt`）。
- 一键：`docker compose up --build -d`（前端 8080 / 后端 8000）；或 `.\scripts\start.ps1`。

## 第 6 章 总结与展望

本项目以「先人工推演、后黄金冻结、再回归验证」的方式完成规则引擎与测试交付：16 考生的小数据集覆盖梯度边界、控制线边界、同分、空志愿与名额隔离；14 个黄金场景、60 项后端测试全部通过；投档规则实现为可执行引擎（bands / batch1 / batch234 / rollover / invariants / runner / stats）。

后续：成员 1 复核接管 engine 并补 `docs/rules.md`；成员 2 接入 api/models/services；成员 4 完成 data_io 与大规模压测；按课程报告模板补界面截图与最终统稿。
