<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">投档运行控制台</h1>
        <p class="page-subtitle">配置控制线与梯度线参数，执行运行前体检、完整或按批投档，核验五条系统不变量与结转账本</p>
      </div>
      <div class="toolbar-actions">
        <el-button :loading="validating" @click="handleValidate">
          <el-icon><CircleCheck /></el-icon>
          <span>运行前体检</span>
        </el-button>
        <el-button type="primary" :loading="running" @click="handleRunFull">
          <el-icon><VideoPlay /></el-icon>
          <span>完整一键运行</span>
        </el-button>
      </div>
    </div>

    <el-alert
      v-if="loadError"
      type="error"
      :title="loadError"
      show-icon
      closable
      @close="loadError = ''"
    >
      <template #default>
        <el-button link type="danger" @click="initPage">重试</el-button>
      </template>
    </el-alert>

    <!-- 规则参数配置与梯度预览 -->
    <section class="surface-card">
      <div class="section-head">
        <h2 class="section-title">规则参数与梯度预览</h2>
        <span class="rule-badge">
          控制线口径：总分 <span class="mono">{{ ruleForm.control_line_op }}</span> 计划控制线（不低于 L）
        </span>
      </div>

      <div class="params-grid">
        <el-form :model="ruleForm" label-position="top" class="params-form">
          <el-form-item label="最低控制线 L">
            <el-input-number v-model="ruleForm.line_min" :min="0" :max="810" />
          </el-form-item>

          <el-form-item label="第一梯度线 G1 模式">
            <el-radio-group v-model="ruleForm.g1_mode" size="small">
              <el-radio-button value="MANUAL">手动输入</el-radio-button>
              <el-radio-button value="AUTO_TOP10">前 10% 自动</el-radio-button>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="第一梯度线 G1">
            <el-input-number
              v-if="ruleForm.g1_mode === 'MANUAL'"
              v-model="ruleForm.line_g1"
              :min="ruleForm.line_min"
              :max="810"
            />
            <div v-else class="auto-g1-box mono">
              <span>{{ effectiveG1 }}</span>
              <span class="auto-g1-note">ceil(N × 10%) 同分并入第一档</span>
            </div>
          </el-form-item>

          <el-form-item label="梯度间隔 Δ">
            <el-input-number v-model="ruleForm.line_delta" :min="10" :max="100" :step="5" />
          </el-form-item>

          <el-form-item label="控制线比较符">
            <el-select v-model="ruleForm.control_line_op" style="width: 170px">
              <el-option label=">=（达到，任务书默认）" value=">=" />
              <el-option label=">（高于，边界验证）" value=">" />
            </el-select>
          </el-form-item>

          <el-form-item label="按批逐步执行" class="full-span">
            <div class="step-controls">
              <el-steps :active="activeBatchStep" finish-status="success" simple class="batch-steps">
                <el-step title="第 1 批 自招" />
                <el-step title="第 2 批 名额分配" />
                <el-step title="第 3 批 统招" />
                <el-step title="第 4 批 统招" />
              </el-steps>
              <div class="step-btns">
                <el-button
                  v-for="b in [1, 2, 3, 4]"
                  :key="b"
                  size="small"
                  :type="b === nextAllowedBatch ? 'primary' : ''"
                  :disabled="!isBatchAllowed(b)"
                  :loading="running"
                  @click="handleRunBatch(b)"
                >
                  {{ b === 1 && nextAllowedBatch > 1 ? '重跑第 1 批' : `执行第 ${b} 批` }}
                </el-button>
                <span v-if="rulesChanged" class="step-hint">参数已修改，请重跑第 1 批或完整运行</span>
                <span v-else class="step-hint">
                  {{ nextAllowedBatch <= 4 ? `当前可执行：第 ${nextAllowedBatch} 批${nextAllowedBatch > 1 ? '（或重跑第 1 批）' : ''}` : '四批已全部完成，可重跑第 1 批' }}
                </span>
              </div>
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

    <!-- 运行快照、五条不变量与账本 -->
    <section v-loading="loadingRun" class="surface-card">
      <el-empty v-if="!activeRun && !loadingRun" description="暂无运行快照，请先执行完整运行或按批运行" />

      <template v-else-if="activeRun">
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

        <!-- 计划余额账本 -->
        <div class="ledger-block">
          <div class="sub-head">
            <h3 class="sub-title">计划余额账本</h3>
            <span class="sub-note mono">初始 + 转入 − 转出 = 已录 + 剩余</span>
          </div>
          <div class="table-wrap" role="region" aria-label="计划余额账本" tabindex="0">
            <el-table :data="activeRun.plan_states || []" border stripe size="small">
              <el-table-column label="批次" width="84">
                <template #default="{ row }">第 {{ row.batch }} 批</template>
              </el-table-column>
              <el-table-column prop="school_name" label="高中" min-width="150" />
              <el-table-column prop="junior_name" label="所属初中" min-width="150" />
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
        </div>

        <!-- 一二批结转流水 -->
        <div class="ledger-block">
          <div class="sub-head">
            <h3 class="sub-title">一二批结转流水</h3>
            <span class="sub-note">每批余缺只结转一次，统一转入本校第三批</span>
          </div>
          <div class="table-wrap" role="region" aria-label="一二批结转流水" tabindex="0">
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
              <el-table-column prop="school_name" label="高中" min-width="150" />
              <el-table-column prop="junior_name" label="来源初中" min-width="150" />
              <el-table-column label="目标批次" width="100">
                <template #default="{ row }">第 {{ row.target_batch }} 批</template>
              </el-table-column>
              <el-table-column prop="amount" label="转入名额" width="100" align="right" class-name="mono" />
              <el-table-column label="流水原因" width="170">
                <template #default="{ row }">{{ row.reason === 'INIT_ADJUST' ? '未分配名额回补' : row.reason }}</template>
              </el-table-column>
            </el-table>
          </div>
        </div>
      </template>
    </section>

    <!-- 历史运行快照 -->
    <section class="surface-card">
      <div class="section-head">
        <div>
          <h2 class="section-title">历史运行快照</h2>
          <p class="sub-note">只增不改，切换查看只读冻结结果</p>
        </div>
        <el-button size="small" :loading="appStore.loadingRuns" @click="appStore.refreshRuns">刷新列表</el-button>
      </div>
      <div class="table-wrap" role="region" aria-label="历史运行快照" tabindex="0">
        <el-table :data="appStore.runs" border size="small" empty-text="尚无历史运行记录">
          <el-table-column prop="id" label="Run ID" width="84" class-name="mono" />
          <el-table-column label="运行时间" width="168" class-name="mono">
            <template #default="{ row }">{{ formatTime(row.started_at) }}</template>
          </el-table-column>
          <el-table-column label="模式" width="128">
            <template #default="{ row }">
              {{ row.mode === 'FULL' ? '完整 1–4 批' : `按批至第 ${row.target_batch} 批` }}
            </template>
          </el-table-column>
          <el-table-column label="规则参数" min-width="200" class-name="mono">
            <template #default="{ row }">{{ formatRuleParams(row.rule_params) }}</template>
          </el-table-column>
          <el-table-column label="父运行" width="84" class-name="mono">
            <template #default="{ row }">{{ row.parent_run_id ? `#${row.parent_run_id}` : '-' }}</template>
          </el-table-column>
          <el-table-column label="data_version" width="132" class-name="mono">
            <template #default="{ row }">{{ (row.data_version || '').slice(0, 12) }}</template>
          </el-table-column>
          <el-table-column label="result_hash" width="132" class-name="mono">
            <template #default="{ row }">{{ (row.result_hash || '').slice(0, 12) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="94">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 'SUCCESS' ? 'success' : 'danger'">{{ row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right">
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
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '@/api/client'
import { INVARIANT_LABELS } from '@/constants/reasons'
import { buildGradientBands, calcAutoG1 } from '@/utils/bands'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const ruleForm = ref({
  line_min: 492,
  line_g1: 712,
  line_delta: 40,
  control_line_op: '>=',
  g1_mode: 'MANUAL'
})

const candidateSamples = ref([])
const validating = ref(false)
const validateReport = ref(null)
const running = ref(false)
const loadingRun = ref(false)
const loadError = ref('')
const activeRun = ref(null)
const chainParentId = ref(null)
const nextAllowedBatch = ref(1)

const autoG1Preview = computed(() => calcAutoG1(candidateSamples.value, ruleForm.value.line_min))
const effectiveG1 = computed(() => {
  if (ruleForm.value.g1_mode !== 'AUTO_TOP10') return ruleForm.value.line_g1
  if (chainParentId.value && !rulesChanged.value) return activeRun.value.rule_params.line_g1
  return autoG1Preview.value
})

const bandPreview = computed(() =>
  buildGradientBands(effectiveG1.value, ruleForm.value.line_delta, ruleForm.value.line_min)
)

const activeBatchStep = computed(() => {
  if (!activeRun.value) return 0
  if (activeRun.value.mode === 'FULL') return 4
  return Number(activeRun.value.target_batch || 0)
})

const rulesChanged = computed(() => {
  if (!chainParentId.value) return false
  const original = activeRun.value.rule_params
  return Object.keys(ruleForm.value).some((key) =>
    !(key === 'line_g1' && original.g1_mode === 'AUTO_TOP10') && ruleForm.value[key] !== original[key]
  )
})

watch(ruleForm, () => { validateReport.value = null }, { deep: true })

function isBatchAllowed(batch) {
  if (running.value || loadingRun.value) return false
  if (batch === 1) return true
  return !rulesChanged.value && batch === nextAllowedBatch.value
}

function formatTime(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function formatRuleParams(rp) {
  if (!rp) return '-'
  return `L=${rp.line_min} / G1=${rp.line_g1} / Δ=${rp.line_delta} / ${rp.control_line_op || '>='}`
}

function syncBatchStateFromRun(run) {
  if (run?.mode === 'BATCH' && run.status === 'SUCCESS' && Number(run.target_batch) < 4) {
    ruleForm.value = { ...run.rule_params }
    chainParentId.value = run.id
    nextAllowedBatch.value = Number(run.target_batch) + 1
  } else {
    chainParentId.value = null
    nextAllowedBatch.value = 1
  }
}

async function loadCandidatePreview() {
  try {
    const items = []
    for (let page = 1; ; page++) {
      const res = await api.listEntities('candidates', { page, page_size: 500 })
      if (!res.items?.length) break
      items.push(...res.items)
      if (items.length >= (res.total ?? items.length)) break
    }
    candidateSamples.value = items
  } catch {
    candidateSamples.value = []
  }
}

async function handleValidate() {
  loadError.value = ''
  validating.value = true
  try {
    validateReport.value = await api.validateRun({
      year: 2026,
      rule_params: { ...ruleForm.value, line_g1: effectiveG1.value }
    })
  } catch (err) {
    loadError.value = err.message || '运行前体检失败'
  } finally {
    validating.value = false
  }
}

function reportFailure(err, fallback) {
  const issues = err.response?.data?.errors
  if (issues?.length) validateReport.value = { valid: false, issues }
  loadError.value = err.message || fallback
}

async function handleRunFull() {
  running.value = true
  loadError.value = ''
  try {
    const res = await api.createRun({
      year: 2026,
      mode: 'FULL',
      target_batch: 4,
      rule_params: { ...ruleForm.value, line_g1: effectiveG1.value }
    })
    activeRun.value = res
    if (res.rule_params?.line_g1) ruleForm.value.line_g1 = res.rule_params.line_g1
    syncBatchStateFromRun(res)
    appStore.setActiveRun(res.id)
    await appStore.refreshRuns()
    if (res.status === 'FAILED') loadError.value = '投档约束校验失败，请检查账本'
    else ElMessage.success(`运行 #${res.id} 完成，5 条不变量已校验`)
  } catch (err) {
    reportFailure(err, '完整运行失败')
  } finally {
    running.value = false
  }
}

async function handleRunBatch(batch) {
  if (!isBatchAllowed(batch)) return
  running.value = true
  loadError.value = ''
  try {
    const parentId = batch === 1 ? null : chainParentId.value
    const res = await api.createRun({
      year: 2026,
      mode: 'BATCH',
      target_batch: batch,
      parent_run_id: parentId,
      rule_params: parentId ? { ...activeRun.value.rule_params } : { ...ruleForm.value, line_g1: effectiveG1.value }
    })
    activeRun.value = res
    if (res.rule_params?.line_g1) ruleForm.value.line_g1 = res.rule_params.line_g1
    syncBatchStateFromRun(res)
    appStore.setActiveRun(res.id)
    await appStore.refreshRuns()
    if (res.status === 'FAILED') loadError.value = '投档约束校验失败，请检查账本'
    else ElMessage.success(`第 ${batch} 批执行完成（Run #${res.id}）`)
  } catch (err) {
    reportFailure(err, `第 ${batch} 批执行失败`)
  } finally {
    running.value = false
  }
}

async function selectRun(id) {
  loadingRun.value = true
  loadError.value = ''
  try {
    const run = await api.getRun(id)
    activeRun.value = run
    if (run.rule_params) ruleForm.value = { ...run.rule_params }
    appStore.setActiveRun(id)
    syncBatchStateFromRun(run)
  } catch (err) {
    loadError.value = err.message || '加载运行快照失败'
  } finally {
    loadingRun.value = false
  }
}

async function initPage() {
  loadError.value = ''
  loadingRun.value = true
  try {
    await Promise.all([appStore.refreshRuns(), loadCandidatePreview()])
    if (appStore.activeRunId) {
      await selectRun(appStore.activeRunId)
    } else {
      activeRun.value = null
      syncBatchStateFromRun(null)
    }
  } catch (err) {
    loadError.value = err.message || '初始化控制台失败'
  } finally {
    loadingRun.value = false
  }
}

watch(
  () => appStore.mockMode,
  () => {
    validateReport.value = null
    initPage()
  }
)

onMounted(initPage)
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

.auto-g1-box {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  min-height: 32px;
  padding: 4px 10px;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-weight: 600;
}

.auto-g1-note {
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--color-text-muted);
}

.step-controls {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.batch-steps {
  padding: 8px 14px;
  border-radius: var(--radius-md);
}

.step-btns {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.step-btns :deep(.el-button) {
  margin-left: 0;
}

.step-hint {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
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

.sub-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
  margin-bottom: var(--space-3);
}

.sub-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.sub-note {
  margin: 4px 0 0;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.table-wrap {
  overflow-x: auto;
}
</style>
