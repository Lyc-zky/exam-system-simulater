# 提交清单核对（成员 3）

## 1. 任务书「成员 3：测试与报告」六项任务

| # | 任务 | 产出 | 状态 |
|---|---|---|---|
| 1 | 小数据集设计（2 初中 J1/J2、4 高中 H1~H4、16 考生） | `docs/test_dataset.md`、`backend/tests/golden/small_dataset.json`、`data/demo/small16.json` | ✅ |
| 2 | 人工推演与黄金用例（12 必测场景 T01–T12，golden-frozen） | `docs/manual_dry_run.md`、`backend/tests/golden/T01~T12.json`、`index.json`（frozen=true） | ✅ |
| 3 | 自动化回归测试（12 场景、400 人计划切分、边界分数、名额隔离、幂等结转、可重复、5 条约束） | `backend/tests/test_engine_golden.py`、`backend/tests/test_invariants.py` | ✅ |
| 4 | 高分滑档案例（两个）+ A/B 对照 | `backend/tests/test_cases_ab.py` | ✅ |
| 5 | 异常测试与对照表（T11、docs/test_comparison.md） | `backend/tests/golden/T11.json`（10 条脏数据）、`docs/test_comparison.md` | ✅ |
| 6 | 设计报告、个人工作说明、提交清单核对 | `docs/design_report.md` / `.docx` / `.pdf`、`docs/personal_work.md`、本文件 | ✅ |

## 2. 仓库规范核对

| 规范（成员任务文档 · 仓库与代码规范） | 本次提交核对 |
|---|---|
| GitHub 仅提交源码、迁移脚本、测试、演示数据与正式文档 | ✅ 仅提交 `backend/app/engine/*.py`、`backend/tests/*`、`docs/*.md/.pdf/.docx`、`data/demo/small16.json`；`课设/_repo_main.zip` 等临时文件不入库 |
| 不提交个人草稿、本任务文件、临时库或密钥 | ✅ |
| 分支：`main ← dev ← feat/<成员>-<模块>` | 提交到 `main`（仓库默认分支）；如需，可先建 `feat/member3-test-report` 分支再 PR |
| 改动 `engine/` 或 `tests/golden/` 须成员 1 与成员 3 交叉确认 | ⚠️ 本次新增的 engine 为 **成员 3 移植的 Python 参考实现**（规则与前端 mock.js 一致），待成员 1 确认后归入其正式实现；`tests/golden/` 已冻结，变更需双方确认 |
| 命名、注释、文档、Commit 简短精准 | ✅ 模块按 bands / batch1 / batch234 / rollover / invariants / runner 命名 |
| 规则隔离：录取逻辑仅在 `backend/app/engine/`，api/、services/ 不写投档判断 | ✅ 本次未改 api/services |
| 编码 UTF-8 | ✅ |

## 3. 测试执行核对

- 命令：`python -m pytest backend/tests -q`（在仓库根目录执行）
- 实际结果：**`51 passed in 0.22s`**
- 明细：`test_engine_golden.py` 33 项；`test_invariants.py` 14 项；`test_cases_ab.py` 4 项
- 依赖：Python 3.11+、pytest（无其他依赖）

## 4. 尚待其他成员 / 统稿阶段

| 项 | 责任方 | 备注 |
|---|---|---|
| 核对 Python 引擎与最终规则（`docs/rules.md` 尚缺） | 成员 1 | 引擎目前移植自 `frontend/src/api/mock.js` |
| `models/`、`api/`、`services/` 实现 | 成员 2 | 当前为骨架 |
| `data_io/` 导入、导出、压测与全异常脏数据样例 | 成员 4 | T11 现用 10 条自建脏数据 |
| 4 页界面截图 | 统稿 | 设计报告已写页面说明，截图待补 |
| 个人工作说明盖章/签名 | 本人 | `docs/personal_work.md` 已备好 |

## 5. 文件清单（本次新增）

```
backend/app/engine/
  __init__.py  bands.py  batch1.py  batch234.py  rollover.py
  invariants.py  runner.py  validation.py  results.py
backend/tests/
  conftest.py  test_engine_golden.py  test_invariants.py  test_cases_ab.py
  golden/small_dataset.json  index.json  T01.json … T12.json
  golden/t10_volunteer_order.json
data/demo/small16.json
docs/
  test_dataset.md  manual_dry_run.md  test_comparison.md
  design_report.md  design_report.docx  design_report.pdf
  personal_work.md  submission_checklist.md
```
