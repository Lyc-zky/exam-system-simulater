<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">高分滑档 A/B 对照分析</h1>
        <p class="page-subtitle">保持所有考生成绩、计划与其他考生志愿锁定不变，仅调整目标高分考生志愿并重跑完整投档，直观对比结果变化</p>
      </div>
      <div class="toolbar-actions">
        <el-button
          :type="activePreset === 'case1' ? 'primary' : 'default'"
          @click="loadPreset('case1')"
        >
          案例一：同梯度志愿顺序滑档
        </el-button>
        <el-button
          :type="activePreset === 'case2' ? 'primary' : 'default'"
          @click="loadPreset('case2')"
        >
          案例二：全批次无保底滑档
        </el-button>
      </div>
    </div>

    <div class="compare-grid">
      <!-- 左侧：基准锁定态 + 在线志愿调整 -->
      <section class="surface-card">
        <div class="section-head">
          <h2 class="section-title">A 组基准与 B 组志愿调整</h2>
          <el-tag size="small" type="info">成绩 / 计划 / 他人志愿已锁定</el-tag>
        </div>

        <div v-if="targetCandidate" class="candidate-lock-card">
          <div class="lock-row">
            <span class="lock-name">{{ targetCandidate.name }}</span>
            <span class="lock-score mono">{{ targetCandidate.total_score }} 分</span>
          </div>
          <p class="lock-desc">{{ currentCaseDesc }}</p>
        </div>

        <div class="vol-editor">
          <div class="section-head" style="margin-bottom: 10px">
            <h3 class="sub-title">调整该生志愿（B 组输入）</h3>
            <div class="toolbar-actions">
              <el-button size="small" @click="applySuggestedFix">应用推荐志愿调整</el-button>
              <el-button size="small" @click="resetToBaseline">还原基准</el-button>
              <el-button size="small" @click="addVolunteerRow">
                <el-icon><Plus /></el-icon>
                <span>加志愿</span>
              </el-button>
            </div>
          </div>

          <el-table :data="editedVolunteers" border size="small" empty-text="暂无志愿">
            <el-table-column label="批次" width="120">
              <template #default="{ row }">
                <el-select v-model="row.batch" size="small">
                  <el-option v-for="b in BATCH_OPTIONS" :key="b.value" :label="`第 ${b.value} 批`" :value="b.value" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="志愿序" width="82" align="center" class-name="mono">
              <template #default="{ row }">{{ row.seq }}</template>
            </el-table-column>
            <el-table-column label="目标高中" min-width="160">
              <template #default="{ row }">
                <el-select v-model="row.target_school_id" size="small" style="width: 100%">
                  <el-option v-for="s in highSchools" :key="s.id" :label="`${s.code} ${s.name}`" :value="s.id" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="顺序与操作" width="136">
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

          <div class="run-compare-bar">
            <el-button type="primary" :loading="comparing" @click="runCompare">
              <el-icon><Switch /></el-icon>
              <span>重新完整投档对比</span>
            </el-button>
          </div>
        </div>
      </section>

      <!-- 右侧：A/B 并排差异对照 -->
      <section class="surface-card">
        <div class="section-head">
          <h2 class="section-title">A / B 投档结果并排对照</h2>
        </div>

        <el-empty v-if="!compareResult" description="点击左侧「重新完整投档对比」查看差异" />

        <template v-else>
          <div class="ab-cards">
            <div class="ab-box ab-before">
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

            <div class="ab-box ab-after">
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

          <h3 class="sub-title" style="margin-top: 20px">目标考生与连带受影响考生差异表</h3>
          <el-table :data="compareResult.affected_diffs || []" border stripe size="small">
            <el-table-column prop="name" label="考生" min-width="130" />
            <el-table-column prop="total_score" label="总分" width="76" align="right" class-name="mono" />
            <el-table-column label="调整前（A 组）" min-width="150">
              <template #default="{ row }">
                <span v-if="row.before.admitted">
                  第{{ row.before.batch }}批 · {{ row.before.school_name }}（志愿{{ row.before.vol_seq }}）
                </span>
                <el-tag v-else size="small" type="danger">
                  未录（{{ reasonText(row.before.reason_code) }}）
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="调整后（B 组）" min-width="150">
              <template #default="{ row }">
                <span v-if="row.after.admitted" class="diff-gain">
                  第{{ row.after.batch }}批 · {{ row.after.school_name }}（志愿{{ row.after.vol_seq }}）
                </span>
                <el-tag v-else size="small" type="warning">
                  未录（{{ reasonText(row.after.reason_code) }}）
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '@/api/client'
import { BATCH_OPTIONS, reasonText, reasonTagType } from '@/constants/reasons'

const activePreset = ref('case1')
const highSchools = ref([])
const allCandidates = ref([])
const allVolunteers = ref([])
const editedVolunteers = ref([])
const comparing = ref(false)
const compareResult = ref(null)

const PRESETS = {
  case1: {
    candidateId: 6,
    desc: '同处第二梯度：乙（710 分）第三批第 2 志愿报执信实验高中（H2，仅 1 名额），被同梯度第 1 志愿甲（690 分）抢占导致滑档；将 H2 调至第 1 志愿后乙反超甲录取。',
    suggested: [
      { batch: 3, seq: 1, target_school_id: 4 },
      { batch: 3, seq: 2, target_school_id: 3 }
    ]
  },
  case2: {
    candidateId: 3,
    desc: '周悦（715 分，第一梯度）第三批仅填报热门校广雅示范高中（H1，被 722/718 分占满）且第四批未填报导致全批次滑档；仅在第四批补填保底校东山公办高中（H3）后顺利录取。',
    suggested: [
      { batch: 3, seq: 1, target_school_id: 3 },
      { batch: 4, seq: 1, target_school_id: 5 }
    ]
  }
}

const currentPreset = computed(() => PRESETS[activePreset.value])
const currentCaseDesc = computed(() => currentPreset.value.desc)
const targetCandidate = computed(() => allCandidates.value.find((c) => c.id === currentPreset.value.candidateId))

function reindexVols() {
  const byBatch = {}
  for (const v of editedVolunteers.value) {
    byBatch[v.batch] = (byBatch[v.batch] || 0) + 1
    v.seq = byBatch[v.batch]
  }
}

function resetToBaseline() {
  const cid = currentPreset.value.candidateId
  editedVolunteers.value = allVolunteers.value
    .filter((v) => v.candidate_id === cid)
    .sort((a, b) => a.batch - b.batch || a.seq - b.seq)
    .map((v) => ({ batch: v.batch, seq: v.seq, target_school_id: v.target_school_id }))
  reindexVols()
}

function applySuggestedFix() {
  editedVolunteers.value = currentPreset.value.suggested.map((v) => ({ ...v }))
  reindexVols()
}

function addVolunteerRow() {
  editedVolunteers.value.push({
    batch: 4,
    seq: 1,
    target_school_id: highSchools.value[0]?.id || 5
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

async function runCompare() {
  comparing.value = true
  try {
    reindexVols()
    compareResult.value = await api.compareCase({
      candidate_id: currentPreset.value.candidateId,
      adjusted_volunteers: editedVolunteers.value
    })
  } finally {
    comparing.value = false
  }
}

async function loadPreset(key) {
  activePreset.value = key
  applySuggestedFix()
  await runCompare()
}

onMounted(async () => {
  const [sRes, cRes, vRes] = await Promise.all([
    api.listEntities('schools', { page: 1, page_size: 200 }),
    api.listEntities('candidates', { page: 1, page_size: 200 }),
    api.listEntities('volunteers', { page: 1, page_size: 500 })
  ])
  highSchools.value = (sRes.items || []).filter((s) => s.type === 'HIGH')
  allCandidates.value = cRes.items || []
  allVolunteers.value = vRes.items || []
  await loadPreset('case1')
})
</script>

<style scoped>
.compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: var(--space-5);
}

.candidate-lock-card {
  padding: var(--space-4);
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

.sub-title {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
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
</style>
