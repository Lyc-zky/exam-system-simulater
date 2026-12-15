<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">投档运行控制台</h1>
        <p class="page-subtitle">配置控制线与梯度线参数，执行运行前体检、完整/按批投档，实时核验五条系统不变量与一二批结转账本</p>
      </div>
      <div class="toolbar-actions">
        <el-button :loading="validating" @click="handleValidate">
          <el-icon><CircleCheck /></el-icon>
          <span>运行前体检</span>
        </el-button>
        <el-button type="primary" :loading="running" @click="handleRunFull">
          <el-icon><VideoPlay /></el-icon>
          <span>完整一键运行（第 1–4 批）</span>
        </el-button>
      </div>
    </div>

    <!-- 规则参数配置与梯度预览 -->
    <section class="surface-card">
      <div class="section-head">
        <h2 class="section-title">规则参数与梯度线预览</h2>
        <span class="rule-badge">
          控制线口径：总分 <span class="mono">{{ ruleForm.control_line_op }}</span> 计划控制线（不低于 L）
        </span>
      </div>

      <div class="params-grid">
        <el-form :model="ruleForm" label-position="top" class="params-form">
          <el-form-item label="最低控制线 L">
            <el-input-number v-model="ruleForm.line_min" :min="0" :max="810" />
          </el-form-item>
          <el-form-item label="第一梯度线 G1">
            <el-input-number v-model="ruleForm.line_g1" :min="ruleForm.line_min" :max="810" />
          </el-form-item>
          <el-form-item label="梯度间隔 Δ">
            <el-input-number v-model="ruleForm.line_delta" :min="10" :max="100" :step="5" />
          </el-form-item>
          <el-form-item label="按批逐步执行" class="full-span">
            <div class="step-btns">
              <el-button
                v-for="b in [1, 2, 3, 4]"
                :key="b"
                size="small"
                :loading="running"
                @click="handleRunBatch(b)"
              >
                执行第 {{ b }} 批
              </el-button>
            </div>
          </el-form-item>
        </el-form>

        <div class="band-preview">
          <div class="band-label">当前梯度分档（等于梯度线归入较高档，低于 L 记 BELOW_L）：</div>
          <div class="band-chips">
            <span v-for="band in bandPreview" :key="band.idx" class="band-chip mono">
              第{{ band.idx }}档 {{ band.range }}
            </span>
          </div>
        </div>
      </div>

      <!-- 体检报告 -->
      <div v-if="validateReport" class="validate-box" :class="validateReport.valid ? 'is-pass' : 'is-fail'" role="status">
        <div class="validate-head">
          <el-icon>
            <SuccessFilled v-if="validateReport.valid" />
            <CircleCloseFilled v-else />
          </el-icon>
          <span v-if="validateReport.valid">
            运行前体检通过：已核查 {{ validateReport.checked_candidates }} 名考生、{{ validateReport.checked_plans }} 条计划，无阻断冲突
          </span>
          <span v-else>
            体检发现 {{ validateReport.issues.length }} 项阻断问题，请修复后再运行
          </span>
        </div>
        <ul v-if="!validateReport.valid" class="issue-list">
          <li v-for="(item, i) in validateReport.issues" :key="i">
            <span class="mono">{{ item.field }}</span>：{{ item.message }}
          </li>
        </ul>
      </div>
    </section>

    <!-- 实时状态、五条不变量与账本 -->
    <section v-if="activeRun" class="surface-card">
      <div class="section-head">
        <div class="run-meta-head">
          <h2 class="section-title">运行快照 #{{ activeRun.id }}</h2>
          <el-tag size="small" :type="activeRun.status === 'SUCCESS' ? 'success' : 'danger'">
            {{ activeRun.status }}
          </el-tag>
          <el-tag size="small" type="info">
            {{ activeRun.mode === 'FULL' ? '完整 1–4 批' : `按批至第 ${activeRun.target_batch} 批` }}
          </el-tag>
          <span class="readonly-hint">只读冻结快照</span>
        </div>
        <div class="hash-strip mono">
          <span>data_version: {{ (activeRun.data_version || '').slice(0, 12) }}</span>
          <span>result_hash: {{ (activeRun.result_hash || '').slice(0, 12) }}</span>
        </div>
      </div>

      <!-- 5 条系统不变量断言 -->
      <div class="invariants-grid">
        <div
          v-for="inv in INVARIANT_LABELS"
          :key="inv.key"
          class="inv-card"
          :class="activeRun.invariants?.[inv.key] ? 'inv-ok' : 'inv-err'"
        >
          <div class="inv-top">
            <el-icon class="inv-icon">
              <SuccessFilled v-if="activeRun.invariants?.[inv.key]" />
              <CircleCloseFilled v-else />
            </el-icon>
            <span class="inv-title">{{ inv.title }}</span>
          </div>
          <p class="inv-desc">{{ inv.desc }}</p>
        </div>
      </div>

      <!-- 各批计划余额表 -->
      <div class="ledger-block">
        <h3 class="sub-title">各批计划余额账本（守恒公式：初始 + 转入 − 转出 = 已录 + 剩余）</h3>
        <el-table :data="activeRun.plan_states || []" border stripe size="small">
          <el-table-column label="批次" width="84">
            <template #default="{ row }">第 {{ row.batch }} 批</template>
          </el-table-column>
          <el-table-column prop="school_name" label="高中" min-width="160" />
          <el-table-column prop="junior_name" label="所属初中（二批隔离）" min-width="160" />
          <el-table-column prop="initial" label="初始" width="76" align="right" class-name="mono" />
          <el-table-column prop="transferred_in" label="转入" width="76" align="right" class-name="mono" />
          <el-table-column prop="transferred_out" label="转出" width="76" align="right" class-name="mono" />
          <el-table-column prop="effective" label="有效名额" width="90" align="right" class-name="mono" />
          <el-table-column prop="admitted" label="已录取" width="80" align="right" class-name="mono" />
          <el-table-column prop="remain" label="剩余" width="76" align="right" class-name="mono" />
          <el-table-column label="守恒校验" width="96" align="center">
            <template #default="{ row }">
              <el-tag
                size="small"
                :type="row.initial + row.transferred_in - row.transferred_out === row.admitted + row.remain ? 'success' : 'danger'"
              >
                {{ row.initial + row.transferred_in - row.transferred_out === row.admitted + row.remain ? '平衡' : '异常' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 一二批结转流水 -->
      <div class="ledger-block">
        <h3 class="sub-title">一、二批余额结转流水（只结转一次，统一转入本校第三批）</h3>
        <el-table
          :data="activeRun.transfer_logs || []"
          border
          stripe
          size="small"
          empty-text="本次运行无剩余名额结转"
        >
          <el-table-column label="来源批次" width="100">
            <template #default="{ row }">第 {{ row.source_batch }} 批</template>
          </el-table-column>
          <el-table-column prop="school_name" label="高中" min-width="160" />
          <el-table-column prop="junior_name" label="来源初中" min-width="160" />
          <el-table-column label="目标批次" width="100">
            <template #default="{ row }">第 {{ row.target_batch }} 批</template>
          </el-table-column>
          <el-table-column prop="amount" label="转入名额" width="100" align="right" class-name="mono" />
          <el-table-column prop="reason" label="流水原因" width="170" class-name="mono" />
        </el-table>
      </div>
    </section>

    <!-- 历史运行快照列表 -->
    <section class="surface-card">
      <div class="section-head">
        <h2 class="section-title">历史运行快照（只增不改，支持只读切换）</h2>
        <el-button size="small" :loading="appStore.loadingRuns" @click="appStore.refreshRuns">刷新列表</el-button>
      </div>
      <el-table :data="appStore.runs" border size="small" empty-text="尚无历史运行记录">
        <el-table-column prop="id" label="Run ID" width="90" class-name="mono" />
        <el-table-column label="模式" width="140">
          <template #default="{ row }">
            {{ row.mode === 'FULL' ? '完整 1–4 批' : `按批至第 ${row.target_batch} 批` }}
          </template>
        </el-table-column>
        <el-table-column label="data_version" width="150" class-name="mono">
          <template #default="{ row }">{{ (row.data_version || '').slice(0, 12) }}</template>
        </el-table-column>
        <el-table-column label="result_hash" width="150" class-name="mono">
          <template #default="{ row }">{{ (row.result_hash || '').slice(0, 12) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'SUCCESS' ? 'success' : 'danger'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              :disabled="activeRun?.id === row.id"
              @click="selectRun(row.id)"
            >
              {{ activeRun?.id === row.id ? '当前查看' : '查看快照' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '@/api/client'
import { INVARIANT_LABELS } from '@/constants/reasons'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const ruleForm = ref({
  line_min: 492,
  line_g1: 712,
  line_delta: 40,
  control_line_op: '>='
})

const validating = ref(false)
const validateReport = ref(null)
const running = ref(false)
const activeRun = ref(null)
const chainParentId = ref(null)

const bandPreview = computed(() => {
  const { line_g1: g1, line_delta: delta, line_min: l } = ruleForm.value
  const list = [{ idx: 1, range: `>= ${g1}` }]
  let upper = g1
  let idx = 2
  while (upper - delta > l && idx < 12) {
    const lower = upper - delta
    list.push({ idx, range: `${lower}–${upper - 1}` })
    upper = lower
    idx++
  }
  list.push({ idx, range: `${l}–${upper - 1}` })
  return list
})

async function handleValidate() {
  validating.value = true
  try {
    validateReport.value = await api.validateRun({ year: 2026, rule_params: ruleForm.value })
  } finally {
    validating.value = false
  }
}

async function handleRunFull() {
  running.value = true
  try {
    const res = await api.createRun({
      year: 2026,
      mode: 'FULL',
      target_batch: 4,
      rule_params: ruleForm.value
    })
    activeRun.value = res
    chainParentId.value = null
    appStore.setActiveRun(res.id)
    await appStore.refreshRuns()
    ElMessage.success(`运行 #${res.id} 完成，5 条不变量已校验`)
  } finally {
    running.value = false
  }
}

async function handleRunBatch(batch) {
  running.value = true
  try {
    const parentId = batch === 1 ? null : chainParentId.value
    const res = await api.createRun({
      year: 2026,
      mode: 'BATCH',
      target_batch: batch,
      parent_run_id: parentId,
      rule_params: ruleForm.value
    })
    activeRun.value = res
    chainParentId.value = batch < 4 ? res.id : null
    appStore.setActiveRun(res.id)
    await appStore.refreshRuns()
    ElMessage.success(`第 ${batch} 批执行完成（Run #${res.id}）`)
  } finally {
    running.value = false
  }
}

async function selectRun(id) {
  activeRun.value = await api.getRun(id)
  appStore.setActiveRun(id)
}

onMounted(async () => {
  await appStore.refreshRuns()
  if (appStore.activeRunId) {
    await selectRun(appStore.activeRunId)
  }
})
</script>

<style scoped>
.rule-badge {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
  background: var(--color-bg-subtle);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
}

.params-grid {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.params-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-4);
}

.full-span {
  grid-column: 1 / -1;
}

.step-btns {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.step-btns :deep(.el-button) {
  margin-left: 0;
}

.band-preview {
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-subtle);
  border-radius: var(--radius-md);
}

.band-label {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
  margin-bottom: var(--space-2);
}

.band-chips {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.band-chip {
  font-size: 0.75rem;
  padding: 3px 8px;
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-primary);
}

.validate-box {
  margin-top: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-size: 0.875rem;
}

.validate-box.is-pass {
  background: var(--color-status-success-bg);
  border: 1px solid var(--color-status-success-border);
  color: var(--color-status-success);
}

.validate-box.is-fail {
  background: var(--color-status-danger-bg);
  border: 1px solid var(--color-status-danger-border);
  color: var(--color-status-danger);
}

.validate-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: 600;
}

.issue-list {
  margin: var(--space-2) 0 0;
  padding-inline-start: 20px;
}

.run-meta-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.readonly-hint {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.hash-strip {
  display: flex;
  gap: var(--space-4);
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
  flex-wrap: wrap;
}

.invariants-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.inv-card {
  padding: var(--space-3);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
}

.inv-ok {
  background: var(--color-status-success-bg);
  border-color: var(--color-status-success-border);
}

.inv-err {
  background: var(--color-status-danger-bg);
  border-color: var(--color-status-danger-border);
}

.inv-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 0.875rem;
}

.inv-ok .inv-top {
  color: var(--color-status-success);
}

.inv-err .inv-top {
  color: var(--color-status-danger);
}

.inv-desc {
  margin: 4px 0 0;
  font-size: 0.75rem;
  color: var(--color-text-secondary);
}

.ledger-block {
  margin-top: var(--space-5);
}

.sub-title {
  margin: 0 0 var(--space-3);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text-primary);
}
</style>
