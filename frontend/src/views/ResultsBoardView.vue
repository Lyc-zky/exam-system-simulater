<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">结果查询与统计看板</h1>
        <p class="page-subtitle">分列展示最低录取分与末位考生口径，支持 ECharts 分布可视化、四维下钻与考生逐志愿投档轨迹回放</p>
      </div>
      <div class="toolbar-actions">
        <el-select
          v-model="selectedRunId"
          placeholder="选择运行快照"
          style="width: 190px"
          @change="loadAll"
        >
          <el-option
            v-for="r in appStore.runs"
            :key="r.id"
            :label="`Run #${r.id} (${r.mode === 'FULL' ? '完整' : `第${r.target_batch}批`})`"
            :value="r.id"
          />
        </el-select>

        <el-button :loading="loading" @click="loadAll">
          <el-icon><Refresh /></el-icon>
          <span>刷新</span>
        </el-button>

        <el-dropdown @command="handleExport">
          <el-button type="primary">
            <el-icon><Download /></el-icon>
            <span>导出结果</span>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="xlsx">导出 Excel (.xlsx)</el-dropdown-item>
              <el-dropdown-item command="csv">导出 CSV (.csv)</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>

    <el-empty v-if="!selectedRunId && !loading" description="暂无运行结果，请先在投档控制台执行模拟" />

    <template v-else>
      <!-- 顶部 4 张核心统计卡 -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">总计划数（有效）</span>
          <span class="kpi-value tabular">{{ overview.total_effective }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">已录取人数</span>
          <span class="kpi-value tabular is-success">{{ overview.total_admitted }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">计划完成率</span>
          <span class="kpi-value tabular is-accent">{{ overview.completion_rate }}%</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">未录取人数</span>
          <span class="kpi-value tabular is-warn">{{ overview.unadmitted_count }}</span>
        </div>
      </div>

      <!-- ECharts 双图 -->
      <div class="charts-grid">
        <section class="surface-card" role="region" aria-label="各梯度分数段考生分布与录取占比图">
          <div class="section-head">
            <h2 class="section-title">各梯度分数段分布与录取情况</h2>
          </div>
          <div ref="scoreChartRef" class="chart-canvas" />
        </section>

        <section class="surface-card" role="region" aria-label="各批次计划完成率对比图">
          <div class="section-head">
            <h2 class="section-title">各批次计划完成率对比</h2>
          </div>
          <div ref="batchChartRef" class="chart-canvas" />
        </section>
      </div>

      <!-- 计划统计 / 四维明细 / 倒挂分析 -->
      <section class="surface-card">
        <el-tabs v-model="activeView">
          <el-tab-pane label="分批/分类计划统计" name="plans">
            <div class="filter-inline">
              <el-select v-model="planBatchFilter" placeholder="全部批次" clearable style="width: 150px" @change="loadPlans">
                <el-option v-for="b in BATCH_OPTIONS" :key="b.value" :label="b.label" :value="b.value" />
              </el-select>
              <span class="note-text">注：最低录取分为已录考生总分最小值；末位考生为按投档顺序最后一名录取者；无人录取均显示“无”。</span>
            </div>

            <el-table v-loading="loading" :data="planStats" border stripe empty-text="暂无计划统计数据">
              <el-table-column label="批次" width="84">
                <template #default="{ row }">第 {{ row.batch }} 批</template>
              </el-table-column>
              <el-table-column prop="school_name" label="高中" min-width="150" />
              <el-table-column prop="junior_name" label="所属初中" min-width="150" />
              <el-table-column prop="effective" label="有效名额" width="90" align="right" class-name="mono" />
              <el-table-column prop="admitted" label="已录" width="76" align="right" class-name="mono" />
              <el-table-column prop="remain" label="剩余" width="76" align="right" class-name="mono" />
              <el-table-column label="完成率" width="88" align="right" class-name="mono">
                <template #default="{ row }">{{ row.completion_rate }}%</template>
              </el-table-column>
              <el-table-column label="最低录取分" width="110" align="right" class-name="mono">
                <template #default="{ row }">
                  {{ row.min_score !== null && row.min_score !== undefined ? row.min_score : '无' }}
                </template>
              </el-table-column>
              <el-table-column label="末位考生（总分 / 志愿序 / 同分序）" min-width="230">
                <template #default="{ row }">
                  <span v-if="row.last_admitted" class="tabular">
                    {{ row.last_admitted.candidate_name }} ·
                    <strong class="mono">{{ row.last_admitted.score }}</strong>分 ·
                    志愿<span class="mono">{{ row.last_admitted.vol_seq }}</span> ·
                    同分序<span class="mono">{{ row.last_admitted.tie_seq }}</span>
                  </span>
                  <span v-else class="muted-text">无</span>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane label="四维考生结果与轨迹查询" name="candidates">
            <div class="filter-inline">
              <el-input
                v-model="candKeyword"
                placeholder="搜考生姓名 / 考生号"
                clearable
                style="width: 210px"
                @keyup.enter="loadCandidates"
                @clear="loadCandidates"
              />
              <el-select v-model="candSchoolFilter" placeholder="按录取高中筛选" clearable style="width: 180px" @change="loadCandidates">
                <el-option v-for="s in highSchools" :key="s.id" :label="s.name" :value="s.id" />
              </el-select>
              <el-select v-model="candJuniorFilter" placeholder="按生源初中筛选" clearable style="width: 180px" @change="loadCandidates">
                <el-option v-for="s in juniorSchools" :key="s.id" :label="s.name" :value="s.id" />
              </el-select>
              <el-button @click="loadCandidates">查询</el-button>
            </div>

            <el-table
              v-loading="loading"
              :data="candidateRows"
              border
              stripe
              empty-text="无符合条件的考生"
              @row-click="openTrace"
            >
              <el-table-column prop="exam_no" label="考生号" width="120" class-name="mono" />
              <el-table-column prop="name" label="考生姓名" min-width="140" />
              <el-table-column prop="junior_name" label="所属初中" min-width="160" />
              <el-table-column prop="total_score" label="总分" width="84" align="right" class-name="mono" />
              <el-table-column prop="tie_seq" label="同分序" width="80" align="right" class-name="mono" />
              <el-table-column label="录取结果" min-width="180">
                <template #default="{ row }">
                  <el-tag v-if="row.admitted" size="small" type="success">
                    第{{ row.admit_batch }}批 · {{ row.admit_school_name }}（志愿{{ row.admit_vol_seq }}）
                  </el-tag>
                  <el-tag v-else size="small" :type="reasonTagType(row.reason_code)">
                    未录 · {{ reasonText(row.reason_code) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="投档轨迹" width="110" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click.stop="openTrace(row)">查看轨迹</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane label="名额分配 vs 统招倒挂清单" name="inversions">
            <el-table
              :data="inversions"
              border
              stripe
              empty-text="当前运行未出现第二批名额分配最低分高于同校第三批统招最低分的倒挂情况"
            >
              <el-table-column prop="school_name" label="高中" min-width="170" />
              <el-table-column prop="junior_name" label="所属初中" min-width="180" />
              <el-table-column prop="quota_min_score" label="名额分配最低分" width="140" align="right" class-name="mono" />
              <el-table-column prop="unified_min_score" label="第三批统招最低分" width="150" align="right" class-name="mono" />
              <el-table-column label="倒挂分差" width="110" align="right" class-name="mono">
                <template #default="{ row }">
                  <el-tag size="small" type="warning">+{{ row.diff }}</el-tag>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </section>
    </template>

    <!-- 考生投档轨迹抽屉 -->
    <el-drawer v-model="drawerVisible" title="考生逐志愿投档轨迹回放" size="min(560px, 92vw)">
      <template v-if="traceData">
        <div class="trace-header">
          <div class="trace-name">
            {{ traceData.candidate?.name }}
            <span class="mono">({{ traceData.candidate?.exam_no }})</span>
          </div>
          <div class="trace-meta tabular">
            {{ traceData.candidate?.junior_name }} · 总分 <strong>{{ traceData.candidate?.total_score }}</strong> · 同分序 {{ traceData.candidate?.tie_seq }}
          </div>
          <div style="margin-top: 8px">
            <el-tag v-if="traceData.admission" type="success">
              最终录取：第 {{ traceData.admission.batch }} 批 · {{ traceData.admission.school_name }}（第 {{ traceData.admission.vol_seq }} 志愿）
            </el-tag>
            <el-tag v-else type="danger">最终状态：未录取</el-tag>
          </div>
        </div>

        <h3 class="drawer-sub">已填报志愿</h3>
        <el-table :data="traceData.volunteers || []" border size="small" empty-text="未填报志愿">
          <el-table-column label="批次" width="84">
            <template #default="{ row }">第 {{ row.batch }} 批</template>
          </el-table-column>
          <el-table-column prop="seq" label="志愿序" width="80" align="right" class-name="mono" />
          <el-table-column prop="school_name" label="目标高中" />
        </el-table>

        <h3 class="drawer-sub">引擎处理日志（按投档步序）</h3>
        <el-table :data="traceData.logs || []" border size="small" empty-text="无处理日志（未填报志愿）">
          <el-table-column prop="step_seq" label="步序" width="66" align="right" class-name="mono" />
          <el-table-column label="批次/梯度" width="108">
            <template #default="{ row }">
              {{ row.batch ? `第${row.batch}批` : '前置' }}{{ row.band_idx ? ` / T${row.band_idx}` : '' }}
            </template>
          </el-table-column>
          <el-table-column prop="school_name" label="目标高中" min-width="120" />
          <el-table-column label="动作与原因" min-width="150">
            <template #default="{ row }">
              <el-tag v-if="row.action === 'ADMIT'" size="small" type="success">录取</el-tag>
              <el-tag v-else size="small" :type="reasonTagType(row.reason_code)">
                跳过 · {{ reasonText(row.reason_code) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="余额变化" width="90" align="right" class-name="mono">
            <template #default="{ row }">{{ row.remain_before }} → {{ row.remain_after }}</template>
          </el-table-column>
        </el-table>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts'
import { api } from '@/api/client'
import { BATCH_OPTIONS, reasonText, reasonTagType } from '@/constants/reasons'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const selectedRunId = ref(null)
const loading = ref(false)
const activeView = ref('plans')

const overview = ref({ total_effective: 0, total_admitted: 0, completion_rate: 0, unadmitted_count: 0 })
const inversions = ref([])
const planStats = ref([])
const candidateRows = ref([])
const highSchools = ref([])
const juniorSchools = ref([])

const planBatchFilter = ref(null)
const candKeyword = ref('')
const candSchoolFilter = ref(null)
const candJuniorFilter = ref(null)

const drawerVisible = ref(false)
const traceData = ref(null)

const scoreChartRef = ref(null)
const batchChartRef = ref(null)
let scoreChart = null
let batchChart = null

function handleResize() {
  scoreChart?.resize()
  batchChart?.resize()
}

function renderCharts(scoreDist, batchSum) {
  if (scoreChartRef.value) {
    if (!scoreChart) scoreChart = echarts.init(scoreChartRef.value)
    scoreChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['分段总人数', '已录取人数'], top: 0 },
      grid: { left: 40, right: 20, top: 38, bottom: 64 },
      xAxis: { type: 'category', data: scoreDist.map((d) => d.band), axisLabel: { fontSize: 11, interval: 0, rotate: 20 } },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        { name: '分段总人数', type: 'bar', data: scoreDist.map((d) => d.total), itemStyle: { color: '#94A3B8', borderRadius: [4, 4, 0, 0] } },
        { name: '已录取人数', type: 'bar', data: scoreDist.map((d) => d.admitted), itemStyle: { color: '#1E40AF', borderRadius: [4, 4, 0, 0] } }
      ]
    })
  }
  if (batchChartRef.value) {
    if (!batchChart) batchChart = echarts.init(batchChartRef.value)
    batchChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['有效名额', '已录取', '完成率(%)'], top: 0 },
      grid: { left: 44, right: 48, top: 48, bottom: 32 },
      xAxis: { type: 'category', data: batchSum.map((b) => b.name) },
      yAxis: [
        { type: 'value', minInterval: 1, name: '人数', nameGap: 12 },
        { type: 'value', max: 100, name: '%', nameGap: 12 }
      ],
      series: [
        { name: '有效名额', type: 'bar', data: batchSum.map((b) => b.effective), itemStyle: { color: '#CBD5E1', borderRadius: [4, 4, 0, 0] } },
        { name: '已录取', type: 'bar', data: batchSum.map((b) => b.admitted), itemStyle: { color: '#1E40AF', borderRadius: [4, 4, 0, 0] } },
        { name: '完成率(%)', type: 'line', yAxisIndex: 1, data: batchSum.map((b) => b.rate), itemStyle: { color: '#D97706' } }
      ]
    })
  }
}

async function loadPlans() {
  if (!selectedRunId.value) return
  const res = await api.getPlanResults(selectedRunId.value, { batch: planBatchFilter.value || undefined })
  planStats.value = res.items || []
}

async function loadCandidates() {
  if (!selectedRunId.value) return
  const res = await api.getCandidateResults(selectedRunId.value, {
    keyword: candKeyword.value || undefined,
    school_id: candSchoolFilter.value || undefined,
    junior_id: candJuniorFilter.value || undefined
  })
  candidateRows.value = res.items || []
}

async function loadAll() {
  if (!selectedRunId.value) return
  loading.value = true
  try {
    const [stats, schoolsRes] = await Promise.all([
      api.getStats(selectedRunId.value),
      api.listEntities('schools', { page: 1, page_size: 200 })
    ])
    overview.value = stats.overview || overview.value
    inversions.value = stats.inversions || []
    const allS = schoolsRes.items || []
    highSchools.value = allS.filter((s) => s.type === 'HIGH')
    juniorSchools.value = allS.filter((s) => s.type === 'JUNIOR')

    await Promise.all([loadPlans(), loadCandidates()])
    await nextTick()
    renderCharts(stats.score_distribution || [], stats.batch_summary || [])
  } finally {
    loading.value = false
  }
}

async function openTrace(row) {
  traceData.value = await api.getCandidateTrace(selectedRunId.value, row.id)
  drawerVisible.value = true
}

async function handleExport(format) {
  if (!selectedRunId.value) return
  const blob = await api.exportResults(selectedRunId.value, format)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `admission_run_${selectedRunId.value}.${format}`
  a.click()
  URL.revokeObjectURL(url)
}

onMounted(async () => {
  await appStore.refreshRuns()
  selectedRunId.value = appStore.activeRunId || appStore.runs[0]?.id || null
  if (selectedRunId.value) {
    await loadAll()
  }
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  scoreChart?.dispose()
  batchChart?.dispose()
})
</script>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: var(--space-4);
}

.kpi-card {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  padding: var(--space-4) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kpi-label {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

.kpi-value {
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.15;
  color: var(--color-text-primary);
}

.kpi-value.is-success {
  color: var(--color-status-success);
}

.kpi-value.is-accent {
  color: var(--color-accent);
}

.kpi-value.is-warn {
  color: var(--color-status-warning);
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  gap: var(--space-5);
}

.chart-canvas {
  width: 100%;
  height: 290px;
}

.filter-inline {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
  flex-wrap: wrap;
}

.note-text {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.muted-text {
  color: var(--color-text-muted);
}

.trace-header {
  padding: var(--space-4);
  background: var(--color-bg-subtle);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-4);
}

.trace-name {
  font-size: 1.0625rem;
  font-weight: 600;
}

.trace-meta {
  font-size: 0.875rem;
  color: var(--color-text-secondary);
  margin-top: 4px;
}

.drawer-sub {
  margin: var(--space-4) 0 var(--space-2);
  font-size: 0.9375rem;
  font-weight: 600;
}
</style>
