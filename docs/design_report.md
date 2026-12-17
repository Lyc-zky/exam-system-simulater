# 简化广州中考公办高中录取模拟系统 · 设计报告

**课程**：软件质量保证与测试实验 · **项目**：exam-system-simulater · **版本**：v1.0（alpha1.0 之后）

---

## 1. 项目概述

本项目实现「简化广州中考公办高中录取模拟系统」：给定初中、高中、招生计划、名额分配、自主招生资格与考生志愿，按广州市中考录取规则逐批模拟投档，输出录取名单、计划完成情况、结转流水与逐考生投档轨迹，并支持「高分滑档」案例的 A/B 对照重跑。

系统当前形态：

- **前端**：Vue 3 + Vite + Element Plus + ECharts，4 个核心页面，内置一份「Mock 版」投档引擎（`frontend/src/api/mock.js`），可在无后端时完整演示。
- **后端**：`backend/app/` 已按 engine / models / api / services / data_io 分层建好骨架；
  本轮由成员 3 落地 **engine 的 Python 参考实现**（`backend/app/engine/`，规则移植自前端 mock，与 mock 同口径），用于黄金用例回归。
- **测试**：前端 `node --test` 11 项（`frontend/tests/admission.test.js`）；
  后端 `pytest` **51 项**（本次新增：golden 33 + invariants 18）。

## 2. 需求分析

### 2.1 四类业务对象

| 对象 | 说明 |
|---|---|
| 学校 | 初中（JUNIOR）、高中（HIGH）；高中带统招批次（3/4）、是否可自招 |
| 招生计划 | 每所高中每批次一条；类别 SELF / QUOTA_POOL / UNIFIED；有初始名额与控制线 |
| 名额分配 | 第二批名额池按 `(school_id, junior_id)` 分配给各初中（指标到校） |
| 考生 | 考号、姓名、所属初中、总分、同分序号；志愿按批次、序号填到学校 |

### 2.2 录取规则

1. **梯度带**：以 G1 为第一梯度线，Δ 为间隔向下切带，`=G1` 归第 1 档；末档截至 L；低于 L 不投档（BELOW_L）。
2. **第一批（自主招生）**：须有 PASS 资格、总分 ≥ L、达计划控制线；按校内考核排名 `rank` 升序录取至满额。
3. **第二～四批**：严格按「梯度高→低 → 志愿 1→n → 计划池内总分↓、同分序号↑」投档；
   第二批按 `(target_school_id, junior_id)` 隔离初中名额，无名额记 NOT_IN_POOL。
4. **余额结转**：第一批剩余 → 本校第三批（BATCH1_ROLLOVER）；第二批按高中汇总各初中池剩余 → 本校第三批（BATCH2_ROLLOVER）；初始化时「第二批总额 − 已分配」→ 本校第三批（INIT_ADJUST）。三、四批不互转，每笔只结转一次。
5. **五条不变量**：唯一录取、不超有效名额、录取资格合规、`initial + in − out == admitted + remain`、汇总与明细一致。
6. **控制线比较符**：默认 `>=`，可切换 `>` 验证边界。

### 2.3 页面（前端 4 页）

| 路由 | 页面 | 主要功能 |
|---|---|---|
| `/data` | 数据与计划管理 | 6 类基础数据页签、生成虚构数据（seed）、批量导入与异常样例 |
| `/run` | 投档运行控制台 | 规则参数、运行前体检、完整/按批执行、5 条不变量、结转流水 |
| `/results` | 结果查询与统计看板 | 指标卡、分布图、学校/计划/初中统计、考生轨迹、倒挂清单、导出 |
| `/cases` | 高分滑档 A/B 对照 | 两组经典案例、改志愿重跑对比、A/B 日志 |

## 3. 系统架构

```
frontend (Vue3/Vite)  ──HTTP──▶  backend (FastAPI)
  src/api/mock.js（演示引擎）        app/engine/   投档规则（纯函数）
  src/views/*.vue 4 页               app/models/   11 张表
  src/api/client.js 接口层           app/services/ 快照、编排、查询
                                     app/data_io/  导入校验、生成、导出
                                     tests/        pytest 黄金用例回归
data/demo/  演示数据集（small16）
docs/       设计、推演、对照、部署、演示文档
```

**分层原则**：

- 录取逻辑仅存在于 `backend/app/engine/`；`api/` 与 `services/` 不写投档判断。
- 引擎为纯函数：`run_full(snapshot, rule_params)` → `{admissions, logs, transfers, plan_states, invariants, ...}`，不依赖数据库。

## 4. 投档算法设计（engine）

### 4.1 模块

| 文件 | 职责 |
|---|---|
| `bands.py` | `build_gradient_bands(g1, delta, l)`、`calc_auto_g1`（前 10% 自动 G1）、`band_of` |
| `batch1.py` | 第一批自招：资格 / 控制线 / 排名 |
| `batch234.py` | 第二～四批：梯度→志愿→总分排序；第二批名额隔离 |
| `rollover.py` | INIT_ADJUST / BATCH1_ROLLOVER / BATCH2_ROLLOVER |
| `invariants.py` | 五条不变量断言 |
| `runner.py` | `run_full` / `run_batches`（完整与按批续跑） |
| `validation.py` | 基础数据与规则校验（错误码，T11 用） |
| `results.py` | 考生级结果与原因码派生（PENDING / NO_VOLUNTEER 等） |

### 4.2 关键流程（默认参数 L=492, G1=712, Δ=40）

- 梯度带：`[712,∞) [672,712) [632,672) [592,632) [552,592) [512,552) [492,512)`。
- 第二批处理 4 个 QUOTA_ALLOC 池；`NOT_IN_POOL` 在每档、每志愿序扫描前预判。
- 结转发生在批末：先 BATCH1，后 BATCH2；目标为「本校 batch=3 的 PLAN 状态」。
- 不变量在每次运行末尾统一计算，5 个布尔值随结果返回。

### 4.3 设计要点

- **禁止按考生逐人扫描全部志愿**：外层循环是「梯度带 → 志愿序 → 计划池」，保证同一志愿序下先到先得。
- **同分排序**：`key=(-total_score, tie_seq)`；同分序号小者优先。
- **幂等**：结转只在对应批次末尾执行一次，续跑从父快照的 plan_states 继承，不重复累加。

## 5. 数据模型（成员 2 负责，11 表）

`school` / `candidate` / `plan` / `quota_allocation` / `qualification` / `volunteer` / `run` / `run_plan_state` / `admission` / `admission_log` / `transfer_log`。
其中 `run_plan_state.transferred_out` 记录转出；`volunteer.target_school_id` 同批去重、序号连续。

## 6. 接口设计（规划，成员 2）

- `POST /api/runs/validate` 运行前体检（拦截重复、越界、跳号、名额超池、计划非法组合等）。
- `POST /api/runs`（FULL / BATCH，`parent_run_id` 关联）→ 调引擎、存 `result_hash`、历史只读。
- 查询：按考生（逐志愿轨迹与原因码）、计划、高中、初中；统计分列最低录取分与末位考生（总分/志愿号/同分序号），无人录取返回「无」。
- `POST /api/cases/compare` 滑档 A/B：同一快照仅改指定考生志愿重跑，返回前后变化。
- 数据：`GET /api/data/template/{entity}`、`POST /api/data/import`、`POST /api/data/generate`、`GET /api/export/{run_id}`。

> 当前仓库后端仅落地 engine（本次），api / models / services / data_io 仍为骨架，由成员 2、4 继续。

## 7. 测试设计（成员 3，本次完成）

| 产物 | 内容 |
|---|---|
| `backend/tests/golden/small_dataset.json` | 小数据集：2 初中、4 高中、16 考生、7 计划、4 名额、3 资格、20 志愿 |
| `backend/tests/golden/T01~T12.json` + `index.json` | 12 必测场景黄金期望，标记 frozen |
| `backend/tests/test_engine_golden.py` | 33 项：T01–T12 逐场景断言 + T11 十条脏数据 + 文件规范 |
| `backend/tests/test_invariants.py` | 18 项：5 条不变量、边界分数、名额隔离、幂等结转、可重复、400 人切分、6 组规则变体 |
| `backend/tests/test_cases_ab.py` | 4 项：两个高分滑档案例的 A/B 对照 |
| `docs/manual_dry_run.md` | 逐轮手工推演（先于编码）+ T02–T12 推演要点 |
| `docs/test_dataset.md` | 数据集设计与覆盖矩阵 |
| `docs/test_comparison.md` | 预期与实际对照表（51 项全通过） |

**结果**：`python -m pytest backend/tests -q` → **51 passed**。

## 8. 部署与运行

- 前端：`npm --prefix frontend ci && npm --prefix frontend test`（Node 内置测试）。
- 后端测试：`python -m pytest backend/tests -q`（需 Python 3.11+、pytest）。
- 一键：`docker compose up --build -d`（前端 8080 / 后端 8000）；或 `.\scripts\start.ps1`。

## 9. 当前进度与后续

| 成员 | 模块 | 状态 |
|---|---|---|
| 1 | engine/ 规则引擎、docs/rules.md | 前端 mock 已实现；Python 引擎为成员 3 移植的参考实现，待成员 1 确认 |
| 2 | models/api/services | 骨架已有，待实现 |
| 3 | 测试与报告 | **本次完成**：小数据集、T01–T12、三份测试、对照表、本报告 |
| 4 | data_io/导入导出/压测 | 骨架已有，待实现 |

**待办**：成员 1 核对 Python 引擎与最终规则；成员 2 接入接口；成员 4 提供全异常脏数据样例与压测；统稿补充 4 页界面截图；最终提交清单核对。

## 10. 总结

本次以「先人工推演、后黄金冻结、再回归验证」的方式完成了成员 3 的全部交付：
用 16 考生的最小数据集覆盖了梯度边界、控制线边界、同分、空志愿与名额隔离；12 个必测场景、51 项 pytest 断言全部通过；
并把投档规则做成了可执行的 Python 引擎（bands / batch1 / batch234 / rollover / invariants / runner）。
