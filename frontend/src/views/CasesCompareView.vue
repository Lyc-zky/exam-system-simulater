<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">高分滑档 A/B 对照分析</h1>
        <p class="page-subtitle">锁定基准运行快照中的成绩、计划与他人志愿，仅调整目标考生志愿后重新投档对比差异</p>
      </div>
      <div class="toolbar-actions">
        <el-select
          v-model="selectedRunId"
          placeholder="选择基准快照"
          style="width: 195px"
          @change="handleRunChange"
        >
          <el-option
            v-for="r in appStore.runs"
            :key="r.id"
            :label="`Run #${r.id} (${r.mode === 'FULL' ? '完整' : `第${r.target_batch}批`})`"
            :value="r.id"
          />
        </el-select>
        <el-button
          :type="activePreset === 'case1' ? 'primary' : ''"
          @click="loadPreset('case1')"
        >
          案例一：同梯度志愿顺序
        </el-button>
        <el-button
          :type="activePreset === 'case2' ? 'primary' : ''"
          @click="loadPreset('case2')"
        >
          案例二：全批次无保底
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

    <div v-loading="initializing" class="compare-grid">
      <!-- 左侧：目标考生选择 + A 组原志愿（只读）+ B 组志愿编辑器 -->
      <section class="surface-card">
        <div class="section-head">
          <h2 class="section-title">A 组基准与 B 组志愿调整</h2>
          <el-tag size="small" type="info">成绩 / 计划 / 他人志愿已锁定</el-tag>
        </div>

        <div class="selector-row">
          <label class="selector-label" for="case-cand-select">目标考生</label>
          <el-select
            id="case-cand-select"
            v-model="targetCandidateId"
            filterable
            remote
            reserve-keyword
            placeholder="搜索考生姓名或考生号"
            :remote-method="searchCandidates"
            :loading="searchingCands"
            style="flex: 1"
            @change="handleCandidateChange"
          >
            <el-option
              v-for="c in candidateOptions"
              :key="c.id"
              :label="`${c.exam_no} ${c.name} (${c.total_score}分)`"
              :value="c.id"
            />
          </el-select>
        </div>

        <div v-if="targetCandidate" class="candidate-lock-card">
          <div class="lock-row">
            <span class="lock-name">{{ targetCandidate.name }} <span class="mono muted-id">({{ targetCandidate.exam_no }})</span></span>
            <span class="lock-score mono">{{ targetCandidate.total_score }} 分</span>
          </div>
          <p v-if="currentCaseDesc" class="lock-desc">{{ currentCaseDesc }}</p>
        </div>

        <!-- A 组原志愿（只读锁定） -->
        <div class="vol-section">
          <div class="section-head" style="margin-bottom: 8px">
            <h3 class="sub-title">A 组原志愿（只读锁定）</h3>
            <span class="sub-note">来自当前基准快照</span>
          </div>
          <div class="table-wrap">
            <el-table :data="baselineVolunteers" border size="small" empty-text="该考生原未填报志愿">
              <el-table-column label="批次" width="90">
                <template #default="{ row }">第 {{ row.batch }} 批</template>
              </el-table-column>
              <el-table-column prop="seq" label="志愿序" width="76" align="center" class-name="mono" />
              <el-table-column label="目标高中" min-width="170">
                <template #default="{ row }">{{ row.school_name || schoolName(row.target_school_id) }}</template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- B 组志愿调整 -->
        <div class="vol-section">
          <div class="section-head" style="margin-bottom: 10px">
            <h3 class="sub-title">B 组志愿调整</h3>
            <div class="toolbar-actions">
              <el-button v-if="activePreset !== 'custom'" size="small" @click="applySuggestedFix">
                应用推荐调整
              </el-button>
              <el-button size="small" @click="resetToBaseline">还原基准</el-button>
              <el-button size="small" @click="addVolunteerRow">
                <el-icon><Plus /></el-icon>
                <span>加志愿</span>
              </el-button>
            </div>
          </div>

          <div class="table-wrap">
            <el-table :data="editedVolunteers" border size="small" empty-text="暂无志愿">
              <el-table-column label="批次" width="116">
                <template #default="{ row }">
                  <el-select v-model="row.batch" size="small" @change="changeBatch(row)">
                    <el-option v-for="b in BATCH_OPTIONS" :key="b.value" :label="`第 ${b.value} 批`" :value="b.value" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="志愿序" width="72" align="center" class-name="mono">
                <template #default="{ row }">{{ row.seq }}</template>
              </el-table-column>
              <el-table-column label="目标高中" min-width="156">
                <template #default="{ row }">
                  <el-select v-model="row.target_school_id" size="small" style="width: 100%">
                    <el-option v-for="s in schoolsForBatch(row.batch)" :key="s.id" :label="`${s.code} ${s.name}`" :value="s.id" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="顺序与操作" width="132">
                <template #default="{ $index }">
                  <el-button
                    link
                    size="small"
                    :disabled="$index === 0"
                    aria-label="上移志愿"
                    @click="moveVol($index, -1)"
                  >
                    上移
                  </el-button>
                  <el-button
                    link
                    size="small"
                    :disabled="$index === editedVolunteers.length - 1"
                    aria-label="下移志愿"
                    @click="moveVol($index, 1)"
                  >
                    下移
                  </el-button>
                  <el-button link type="danger" size="small" @click="removeVol($index)">删</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <div class="run-compare-bar">
            <el-button type="primary" :disabled="!targetCandidateId" :loading="comparing" @click="runCompare">
              <el-icon><Switch /></el-icon>
              <span>重新完整投档对比</span>
            </el-button>
          </div>
        </div>
      </section>

      <!-- 右侧：A/B 并排差异对照 -->
      <section class="surface-card">
        <div class="section-head">
          <h2 class="section-title">A / B 投档结果对照</h2>
          <span v-if="compareResult?.rule_params" class="rule-meta mono">
            Run #{{ compareResult.run_id || '-' }} · L={{ compareResult.rule_params.line_min }} / G1={{ compareResult.rule_params.line_g1 }}
          </span>
        </div>

        <el-empty v-if="!compareResult && !comparing" description="点击左侧「重新完整投档对比」查看差异" />

        <div v-else v-loading="comparing">
          <template v-if="compareResult">
            <div class="ab-cards">
              <div class="ab-box" :class="compareResult.target_before.admitted ? 'ab-neutral' : 'ab-before'">
                <div class="ab-tag">A 组 · 原志愿基准</div>
                <div class="ab-school">{{ compareResult.target_before.school_name }}</div>
                <div class="ab-detail tabular">
                  <template v-if="compareResult.target_before.admitted">
                    第 {{ compareResult.target_before.batch }} 批 · 第 {{ compareResult.target_before.vol_seq }} 志愿录取
                  </template>
                  <template v-else>
                    <el-tag size="small" :type="reasonTagType(compareResult.target_before.reason_code)">
                      {{ reasonText(compareResult.target_before.reason_code) }}
                    </el-tag>
                  </template>
                </div>
              </div>

              <div class="ab-box" :class="compareResult.target_after.admitted ? 'ab-after' : 'ab-before'">
                <div class="ab-tag">B 组 · 仅调整志愿后</div>
                <div class="ab-school">{{ compareResult.target_after.school_name }}</div>
                <div class="ab-detail tabular">
                  <template v-if="compareResult.target_after.admitted">
                    第 {{ compareResult.target_after.batch }} 批 · 第 {{ compareResult.target_after.vol_seq }} 志愿录取
                  </template>
                  <template v-else>
                    <el-tag size="small" :type="reasonTagType(compareResult.target_after.reason_code)">
                      {{ reasonText(compareResult.target_after.reason_code) }}
                    </el-tag>
                  </template>
                </div>
              </div>
            </div>

            <div class="section-head" style="margin-top: 20px; margin-bottom: 10px">
              <h3 class="sub-title">目标考生与连带受影响考生差异表</h3>
              <span class="sub-note">点击“对比日志”查看 A/B 两组投档过程</span>
            </div>

            <div class="table-wrap" role="region" aria-label="受影响考生差异表" tabindex="0">
              <el-table :data="compareResult.affected_diffs || []" border stripe size="small" empty-text="本次调整未引起录取结果变化">
                <el-table-column prop="name" label="考生" min-width="110" />
                <el-table-column prop="total_score" label="总分" width="72" align="right" class-name="mono" />
                <el-table-column label="变化" width="82" align="center">
                  <template #default="{ row }">
                    <el-tag v-if="row.change_type === 'GAIN'" size="small" type="success">转为录取</el-tag>
                    <el-tag v-else-if="row.change_type === 'LOSS'" size="small" type="danger">转为未录</el-tag>
                    <el-tag v-else-if="row.change_type === 'SHIFT'" size="small" type="warning">结果变更</el-tag>
                    <el-tag v-else size="small" type="info">无变化</el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="调整前（A 组）" min-width="185">
                  <template #default="{ row }">
                    <span v-if="row.before.admitted">
                      第{{ row.before.batch }}批 · {{ row.before.school_name }}（志愿{{ row.before.vol_seq }}）
                    </span>
                    <el-tag v-else size="small" type="danger">
                      未录（{{ reasonText(row.before.reason_code) }}）
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="调整后（B 组）" min-width="185">
                  <template #default="{ row }">
                    <span v-if="row.after.admitted" :class="row.change_type === 'GAIN' ? 'diff-gain' : 'diff-shift'">
                      第{{ row.after.batch }}批 · {{ row.after.school_name }}（志愿{{ row.after.vol_seq }}）
                    </span>
                    <el-tag v-else size="small" :type="row.change_type === 'LOSS' ? 'danger' : 'warning'">
                      未录（{{ reasonText(row.after.reason_code) }}）
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="日志" width="84" fixed="right">
                  <template #default="{ row }">
                    <el-button link type="primary" size="small" @click="openDiffLogs(row)">对比日志</el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </template>
        </div>
      </section>
    </div>

    <!-- A/B 投档日志对比抽屉 -->
    <el-drawer v-model="logDrawerVisible" :title="`A / B 投档日志对比 · ${selectedDiffRow?.name || ''}`" size="min(640px, 94vw)">
      <template v-if="selectedDiffRow">
        <h3 class="drawer-sub">A 组（调整前）处理日志</h3>
        <el-table :data="selectedDiffRow.logs_before || []" border size="small" empty-text="无日志">
          <el-table-column prop="step_seq" label="步序" width="64" align="right" class-name="mono" />
          <el-table-column label="批次/志愿" width="108">
            <template #default="{ row }">
              {{ row.batch ? `第${row.batch}批` : '前置' }}{{ row.vol_seq ? ` · 志愿${row.vol_seq}` : '' }}
            </template>
          </el-table-column>
          <el-table-column prop="school_name" label="目标高中" min-width="120" />
          <el-table-column label="结果" min-width="140">
            <template #default="{ row }">
              <el-tag v-if="row.action === 'ADMIT'" size="small" type="success">录取</el-tag>
              <el-tag v-else size="small" :type="reasonTagType(row.reason_code)">
                跳过 · {{ reasonText(row.reason_code) }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <h3 class="drawer-sub">B 组（调整后）处理日志</h3>
        <el-table :data="selectedDiffRow.logs_after || []" border size="small" empty-text="无日志">
          <el-table-column prop="step_seq" label="步序" width="64" align="right" class-name="mono" />
          <el-table-column label="批次/志愿" width="108">
            <template #default="{ row }">
              {{ row.batch ? `第${row.batch}批` : '前置' }}{{ row.vol_seq ? ` · 志愿${row.vol_seq}` : '' }}
            </template>
          </el-table-column>
          <el-table-column prop="school_name" label="目标高中" min-width="120" />
          <el-table-column label="结果" min-width="140">
            <template #default="{ row }">
              <el-tag v-if="row.action === 'ADMIT'" size="small" type="success">录取</el-tag>
              <el-tag v-else size="small" :type="reasonTagType(row.reason_code)">
                跳过 · {{ reasonText(row.reason_code) }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '@/api/client'
import { BATCH_OPTIONS, reasonText, reasonTagType } from '@/constants/reasons'
import { BATCH_VOL_LIMIT } from '@/utils/bands'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const selectedRunId = ref(null)
const activePreset = ref('case1')
const highSchools = ref([])
const planStates = computed(() => appStore.runs.find((r) => r.id === selectedRunId.value)?.plan_states || [])
function schoolsForBatch(batch) {
  const ids = new Set(planStates.value.filter((p) => p.batch === batch).map((p) => p.school_id))
  return highSchools.value.filter((s) => planStates.value.length ? ids.has(s.id) : s.unified_batch === (batch === 4 ? 4 : 3))
}
function changeBatch(row) {
  if (!schoolsForBatch(row.batch).some((s) => s.id === row.target_school_id)) row.target_school_id = null
  reindexVols()
}
const candidateOptions = ref([])
const searchingCands = ref(false)
const targetCandidateId = ref(null)
const baselineVolunteers = ref([])
const editedVolunteers = ref([])

const initializing = ref(false)
const comparing = ref(false)
const loadError = ref('')
const compareResult = ref(null)

const logDrawerVisible = ref(false)
const selectedDiffRow = ref(null)

const targetCandidate = computed(() => candidateOptions.value.find((c) => c.id === targetCandidateId.value) || null)

const currentCaseDesc = computed(() => {
  if (activePreset.value === 'case1') {
    return '同处第二梯度：林乙（710 分）第三批第 2 志愿报执信实验高中（H2，仅 1 名额），被同梯度第 1 志愿陈甲（690 分）抢占滑档；将 H2 调至第 1 志愿后反超录取。'
  }
  if (activePreset.value === 'case2') {
    return '周悦（715 分，第一梯度）第三批仅填报热门校广雅示范高中（H1）且未填第四批保底志愿导致全批次滑档；补填第四批东山公办高中（H3）后顺利录取。'
  }
  return '自由对照模式：保持基准快照成绩、计划与其他考生志愿不变，调整下方 B 组志愿即可对比连带影响。'
})

function schoolByCode(code) {
  return highSchools.value.find((s) => s.code === code)
}

function schoolName(id) {
  const s = highSchools.value.find((x) => x.id === id)
  return s ? `${s.code} ${s.name}` : `#${id}`
}

function reindexVols() {
  const byBatch = {}
  for (const v of editedVolunteers.value) {
    byBatch[v.batch] = (byBatch[v.batch] || 0) + 1
    v.seq = byBatch[v.batch]
  }
}

async function searchCandidates(query = '') {
  searchingCands.value = true
  try {
    const params = { keyword: query?.trim() || undefined, page: 1, page_size: 50 }
    const res = selectedRunId.value
      ? await api.getCandidateResults(selectedRunId.value, params)
      : await api.listEntities('candidates', params)
    candidateOptions.value = res.items || []
  } catch {
    candidateOptions.value = []
  } finally {
    searchingCands.value = false
  }
}

async function loadBaselineForCandidate(candId) {
  if (!candId) {
    baselineVolunteers.value = []
    editedVolunteers.value = []
    return
  }
  if (selectedRunId.value) {
    const trace = await api.getCandidateTrace(selectedRunId.value, candId)
    baselineVolunteers.value = trace.volunteers || []
    return
  }
  const vRes = await api.listEntities('volunteers', { candidate_id: candId, page: 1, page_size: 50 })
  baselineVolunteers.value = (vRes.items || [])
    .filter((v) => v.candidate_id === candId)
    .sort((a, b) => a.batch - b.batch || a.seq - b.seq)
    .map((v) => ({
      batch: v.batch,
      seq: v.seq,
      target_school_id: v.target_school_id,
      school_name: v.school_name
    }))
}

function resetToBaseline() {
  editedVolunteers.value = baselineVolunteers.value.map((v) => ({
    batch: v.batch,
    seq: v.seq,
    target_school_id: v.target_school_id
  }))
  reindexVols()
}

function buildSuggestedVolunteers(presetKey) {
  const h1 = schoolByCode('H1')?.id || highSchools.value[0]?.id
  const h2 = schoolByCode('H2')?.id || highSchools.value[1]?.id || h1
  const h3 = schoolByCode('H3')?.id || highSchools.value[2]?.id || h1
  if (presetKey === 'case1') {
    return [
      { batch: 3, seq: 1, target_school_id: h2 },
      { batch: 3, seq: 2, target_school_id: h1 }
    ]
  }
  if (presetKey === 'case2') {
    return [
      { batch: 3, seq: 1, target_school_id: h1 },
      { batch: 4, seq: 1, target_school_id: h3 }
    ]
  }
  return baselineVolunteers.value.map((v) => ({ batch: v.batch, seq: v.seq, target_school_id: v.target_school_id }))
}

function applySuggestedFix() {
  editedVolunteers.value = buildSuggestedVolunteers(activePreset.value)
  reindexVols()
}

function addVolunteerRow() {
  editedVolunteers.value.push({
    batch: 4,
    seq: 1,
    target_school_id: schoolsForBatch(4)[0]?.id ?? null
  })
  reindexVols()
}

function moveVol(idx, delta) {
  const target = idx + delta
  if (target < 0 || target >= editedVolunteers.value.length) return
  const arr = [...editedVolunteers.value]
  ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
  editedVolunteers.value = arr
  reindexVols()
}

function removeVol(idx) {
  editedVolunteers.value.splice(idx, 1)
  reindexVols()
}

function validateEditedVolunteers() {
  const seen = new Set()
  const countByBatch = {}
  for (const v of editedVolunteers.value) {
    if (!v.target_school_id) {
      ElMessage.warning('存在未选择目标高中的志愿行')
      return false
    }
    if (!schoolsForBatch(v.batch).some((s) => s.id === v.target_school_id)) {
      ElMessage.warning(`目标高中没有第 ${v.batch} 批招生计划`)
      return false
    }
    const key = `${v.batch}:${v.target_school_id}`
    if (seen.has(key)) {
      ElMessage.warning(`第 ${v.batch} 批存在重复填报同一高中的志愿`)
      return false
    }
    seen.add(key)
    countByBatch[v.batch] = (countByBatch[v.batch] || 0) + 1
    const limit = BATCH_VOL_LIMIT[v.batch] || 6
    if (countByBatch[v.batch] > limit) {
      ElMessage.warning(`第 ${v.batch} 批志愿最多填报 ${limit} 个`)
      return false
    }
  }
  return true
}

async function runCompare() {
  if (!targetCandidateId.value) return
  reindexVols()
  if (!validateEditedVolunteers()) return
  comparing.value = true
  loadError.value = ''
  compareResult.value = null
  try {
    compareResult.value = await api.compareCase({
      run_id: selectedRunId.value || undefined,
      candidate_id: targetCandidateId.value,
      adjusted_volunteers: editedVolunteers.value
    })
  } catch (err) {
    loadError.value = err.message || '执行 A/B 对照失败'
  } finally {
    comparing.value = false
  }
}

async function resolvePresetCandidate(presetKey) {
  const targetExamNo = presetKey === 'case1' ? '20260007' : '20260004'
  let found = candidateOptions.value.find((c) => c.exam_no === targetExamNo)
  if (!found) {
    const params = { keyword: targetExamNo, page: 1, page_size: 10 }
    const res = selectedRunId.value
      ? await api.getCandidateResults(selectedRunId.value, params)
      : await api.listEntities('candidates', params)
    found = (res.items || []).find((c) => c.exam_no === targetExamNo)
    if (found && !candidateOptions.value.some((c) => c.id === found.id)) {
      candidateOptions.value = [found, ...candidateOptions.value]
    }
  }
  if (!found && selectedRunId.value) {
    // 若数据已重生成，回退到快照中分数最高的未录考生
    const res = await api.getCandidateResults(selectedRunId.value, { page: 1, page_size: 50 })
    const unadmitted = (res.items || [])
      .filter((c) => !c.admitted)
      .sort((a, b) => b.total_score - a.total_score)
    found = presetKey === 'case2' ? unadmitted[0] : unadmitted[1] || unadmitted[0]
    if (found && !candidateOptions.value.some((c) => c.id === found.id)) {
      candidateOptions.value = [found, ...candidateOptions.value]
    }
  }
  return found?.id || candidateOptions.value[0]?.id || null
}

async function loadPreset(key) {
  activePreset.value = key
  const cid = await resolvePresetCandidate(key)
  targetCandidateId.value = cid
  await loadBaselineForCandidate(cid)
  applySuggestedFix()
  if (cid) await runCompare()
}

async function handleCandidateChange(cid) {
  activePreset.value = 'custom'
  await loadBaselineForCandidate(cid)
  resetToBaseline()
  compareResult.value = null
}

async function handleRunChange() {
  appStore.setActiveRun(selectedRunId.value)
  await loadOptions()
  if (activePreset.value !== 'custom') {
    await loadPreset(activePreset.value)
  } else if (targetCandidateId.value) {
    await loadBaselineForCandidate(targetCandidateId.value)
    resetToBaseline()
    await runCompare()
  }
}

function openDiffLogs(row) {
  selectedDiffRow.value = row
  logDrawerVisible.value = true
}

async function loadOptions() {
  const [schools] = await Promise.all([
    selectedRunId.value
      ? api.getSchoolResults(selectedRunId.value)
      : api.listEntities('schools', { page: 1, page_size: 500 }),
    searchCandidates('')
  ])
  highSchools.value = selectedRunId.value
    ? schools.items.map((s) => ({ id: s.school_id, name: s.school_name, code: s.school_code, unified_batch: s.unified_batch }))
    : schools.items.filter((s) => s.type === 'HIGH')
}

async function initPage() {
  initializing.value = true
  loadError.value = ''
  try {
    await appStore.refreshRuns()
    selectedRunId.value = appStore.activeRunId || appStore.runs[0]?.id || null
    await loadOptions()
    await loadPreset('case1')
  } catch (err) {
    loadError.value = err.message || '加载滑档对照页面失败'
  } finally {
    initializing.value = false
  }
}

watch(
  () => appStore.mockMode,
  () => {
    compareResult.value = null
    initPage()
  }
)

onMounted(initPage)
</script>

<style scoped>
.compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: var(--space-5);
}

.selector-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
}

.selector-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.candidate-lock-card {
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-4);
}

.lock-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.lock-name {
  font-size: 1rem;
  font-weight: 600;
}

.muted-id {
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--color-text-muted);
}

.lock-score {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-accent);
}

.lock-desc {
  margin: var(--space-2) 0 0;
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

.vol-section {
  margin-top: var(--space-4);
}

.sub-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}

.sub-note {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.rule-meta {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.run-compare-bar {
  margin-top: var(--space-4);
  display: flex;
  justify-content: flex-end;
}

.ab-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.ab-box {
  padding: var(--space-4);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
}

.ab-before {
  background: var(--color-status-danger-bg);
  border-color: var(--color-status-danger-border);
}

.ab-after {
  background: var(--color-status-success-bg);
  border-color: var(--color-status-success-border);
}

.ab-neutral {
  background: var(--color-bg-subtle);
}

.ab-tag {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}

.ab-school {
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.ab-detail {
  margin-top: 6px;
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

.diff-gain {
  color: var(--color-status-success);
  font-weight: 600;
}

.diff-shift {
  color: var(--color-status-warning);
  font-weight: 600;
}

.table-wrap {
  overflow-x: auto;
}

.drawer-sub {
  margin: var(--space-4) 0 var(--space-2);
  font-size: 0.9375rem;
  font-weight: 600;
}
</style>
