<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h1 class="page-title">数据与计划管理</h1>
        <p class="page-subtitle">维护高中、初中、考生、招生计划、名额分配、自招资格与志愿，支持批量校验导入与固定 seed 数据生成</p>
      </div>
      <div class="toolbar-actions">
        <el-dropdown @command="handleDownloadTemplate">
          <el-button>
            <el-icon><Download /></el-icon>
            <span>模板下载</span>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="schools">学校模板（高中/初中）</el-dropdown-item>
              <el-dropdown-item command="candidates">考生模板</el-dropdown-item>
              <el-dropdown-item command="plans">招生计划模板</el-dropdown-item>
              <el-dropdown-item command="volunteers">志愿模板</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button @click="importVisible = true">
          <el-icon><Upload /></el-icon>
          <span>批量导入</span>
        </el-button>

        <el-button @click="genVisible = true">
          <el-icon><MagicStick /></el-icon>
          <span>生成虚构数据</span>
        </el-button>

        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          <span>新增{{ currentTabLabel }}</span>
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
    />

    <section class="surface-card">
      <div class="tab-toolbar">
        <el-tabs v-model="activeTab" class="entity-tabs" @tab-change="handleTabChange">
          <el-tab-pane label="高中" name="high_schools" />
          <el-tab-pane label="初中" name="junior_schools" />
          <el-tab-pane label="考生" name="candidates" />
          <el-tab-pane label="招生计划与名额分配" name="plans" />
          <el-tab-pane label="自主招生资格" name="qualifications" />
          <el-tab-pane label="志愿" name="volunteers" />
        </el-tabs>

        <div class="filter-bar">
          <el-input
            v-model="keyword"
            placeholder="输入关键字筛选"
            clearable
            style="width: 220px"
            @keyup.enter="loadTable"
            @clear="loadTable"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-button :loading="loading" @click="loadTable">
            <el-icon><Refresh /></el-icon>
            <span>刷新</span>
          </el-button>
        </div>
      </div>

      <!-- 主表格 -->
      <div class="table-wrap" role="region" :aria-label="`${currentTabLabel}数据表`" tabindex="0">
        <el-table v-loading="loading" :data="rows" border stripe empty-text="暂无数据，可点击上方新增或生成虚构数据">
          <template v-if="activeTab === 'high_schools'">
            <el-table-column prop="code" label="学校编号" width="110" class-name="mono" />
            <el-table-column prop="name" label="高中名称" min-width="200" />
            <el-table-column label="统招接收批次" width="140">
              <template #default="{ row }">
                <el-tag size="small" :type="row.unified_batch === 3 ? 'primary' : 'info'">
                  第 {{ row.unified_batch }} 批
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="自主招生资格" width="130">
              <template #default="{ row }">
                <el-tag size="small" :type="row.self_recruit_flag ? 'success' : 'info'">
                  {{ row.self_recruit_flag ? '有自招' : '无' }}
                </el-tag>
              </template>
            </el-table-column>
          </template>

          <template v-else-if="activeTab === 'junior_schools'">
            <el-table-column prop="code" label="初中编号" width="120" class-name="mono" />
            <el-table-column prop="name" label="初中名称" min-width="240" />
            <el-table-column label="类型" width="120">
              <template #default><el-tag size="small" type="info">生源初中</el-tag></template>
            </el-table-column>
          </template>

          <template v-else-if="activeTab === 'candidates'">
            <el-table-column prop="exam_no" label="考生号" width="130" class-name="mono" />
            <el-table-column prop="name" label="虚构姓名" min-width="150" />
            <el-table-column label="所属初中" min-width="180">
              <template #default="{ row }">{{ schoolName(row.junior_id) }}</template>
            </el-table-column>
            <el-table-column prop="total_score" label="中考总分" width="110" align="right" class-name="mono" />
            <el-table-column prop="tie_seq" label="同分序号" width="100" align="right" class-name="mono" />
          </template>

          <template v-else-if="activeTab === 'plans'">
            <el-table-column label="高中" min-width="170">
              <template #default="{ row }">{{ schoolName(row.school_id) }}</template>
            </el-table-column>
            <el-table-column label="批次" width="110">
              <template #default="{ row }">第 {{ row.batch }} 批</template>
            </el-table-column>
            <el-table-column prop="category" label="计划类别" width="130" />
            <el-table-column prop="initial_quota" label="初始名额" width="110" align="right" class-name="mono" />
            <el-table-column prop="control_line" label="计划控制线" width="120" align="right" class-name="mono" />
          </template>

          <template v-else-if="activeTab === 'qualifications'">
            <el-table-column label="考生" min-width="150">
              <template #default="{ row }">{{ candidateName(row.candidate_id) }}</template>
            </el-table-column>
            <el-table-column label="目标高中" min-width="170">
              <template #default="{ row }">{{ schoolName(row.school_id) }}</template>
            </el-table-column>
            <el-table-column label="资格状态" width="110">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'PASS' ? 'success' : 'danger'">
                  {{ row.status === 'PASS' ? '通过' : '未通过' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="rank" label="校内考核排名" width="130" align="right" class-name="mono" />
          </template>

          <template v-else-if="activeTab === 'volunteers'">
            <el-table-column label="考生" min-width="150">
              <template #default="{ row }">{{ candidateName(row.candidate_id) }}</template>
            </el-table-column>
            <el-table-column label="批次" width="110">
              <template #default="{ row }">第 {{ row.batch }} 批</template>
            </el-table-column>
            <el-table-column prop="seq" label="志愿序号" width="100" align="right" class-name="mono" />
            <el-table-column label="目标高中" min-width="180">
              <template #default="{ row }">{{ schoolName(row.target_school_id) }}</template>
            </el-table-column>
          </template>

          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-popconfirm title="确认删除该记录？" @confirm="handleDelete(row.id)">
                <template #reference>
                  <el-button link type="danger">删除</el-button>
                </template>
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="pagination-row">
        <span class="total-hint tabular">共 {{ total }} 条记录</span>
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="sizes, prev, pager, next"
          @current-change="loadTable"
          @size-change="loadTable"
        />
      </div>

      <!-- 第二批名额分配明细子表（在招生计划页签下方展示） -->
      <div v-if="activeTab === 'plans'" class="sub-section">
        <div class="section-head">
          <h2 class="section-title">第二批名额分配明细（按高中 × 初中隔离）</h2>
          <el-button size="small" @click="openQuotaCreate">
            <el-icon><Plus /></el-icon>
            <span>新增名额分配</span>
          </el-button>
        </div>
        <el-table :data="quotaRows" border stripe size="small" empty-text="暂无第二批名额分配记录">
          <el-table-column label="高中" min-width="170">
            <template #default="{ row }">{{ schoolName(row.school_id) }}</template>
          </el-table-column>
          <el-table-column label="所属初中" min-width="190">
            <template #default="{ row }">{{ schoolName(row.junior_id) }}</template>
          </el-table-column>
          <el-table-column prop="initial_quota" label="分配名额" width="120" align="right" class-name="mono" />
          <el-table-column label="操作" width="90">
            <template #default="{ row }">
              <el-popconfirm title="确认删除？" @confirm="handleDeleteQuota(row.id)">
                <template #reference>
                  <el-button link type="danger" size="small">删除</el-button>
                </template>
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </section>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog v-model="formVisible" :title="`${editingId ? '编辑' : '新增'}${currentTabLabel}`" width="520px">
      <el-form :model="formModel" label-width="110px">
        <template v-if="activeTab === 'high_schools' || activeTab === 'junior_schools'">
          <el-form-item label="学校编号"><el-input v-model="formModel.code" placeholder="如 H1 / J1" /></el-form-item>
          <el-form-item label="学校名称"><el-input v-model="formModel.name" /></el-form-item>
          <template v-if="activeTab === 'high_schools'">
            <el-form-item label="统招接收批次">
              <el-radio-group v-model="formModel.unified_batch">
                <el-radio :value="3">第三批</el-radio>
                <el-radio :value="4">第四批</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item v-if="formModel.unified_batch === 3" label="自招资格">
              <el-switch v-model="formModel.self_recruit_flag" />
            </el-form-item>
          </template>
        </template>

        <template v-else-if="activeTab === 'candidates'">
          <el-form-item label="考生号"><el-input v-model="formModel.exam_no" /></el-form-item>
          <el-form-item label="虚构姓名"><el-input v-model="formModel.name" /></el-form-item>
          <el-form-item label="所属初中">
            <el-select v-model="formModel.junior_id" style="width: 100%">
              <el-option v-for="s in juniorOptions" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="中考总分"><el-input-number v-model="formModel.total_score" :min="0" :max="810" /></el-form-item>
          <el-form-item label="同分序号"><el-input-number v-model="formModel.tie_seq" :min="1" /></el-form-item>
        </template>

        <template v-else-if="activeTab === 'plans'">
          <el-form-item label="高中">
            <el-select v-model="formModel.school_id" style="width: 100%">
              <el-option v-for="s in highOptions" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="批次">
            <el-select v-model="formModel.batch" style="width: 100%">
              <el-option v-for="b in BATCH_OPTIONS" :key="b.value" :label="b.label" :value="b.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="计划类别">
            <el-select v-model="formModel.category" style="width: 100%">
              <el-option label="SELF（自主招生）" value="SELF" />
              <el-option label="QUOTA_POOL（名额分配池）" value="QUOTA_POOL" />
              <el-option label="UNIFIED（统招）" value="UNIFIED" />
            </el-select>
          </el-form-item>
          <el-form-item label="初始名额"><el-input-number v-model="formModel.initial_quota" :min="0" /></el-form-item>
          <el-form-item label="计划控制线"><el-input-number v-model="formModel.control_line" :min="492" :max="810" /></el-form-item>
        </template>

        <template v-else-if="activeTab === 'qualifications'">
          <el-form-item label="考生">
            <el-select v-model="formModel.candidate_id" filterable style="width: 100%">
              <el-option v-for="c in allCandidates" :key="c.id" :label="`${c.exam_no} ${c.name}`" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="高中">
            <el-select v-model="formModel.school_id" style="width: 100%">
              <el-option v-for="s in highOptions" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-radio-group v-model="formModel.status">
              <el-radio value="PASS">通过</el-radio>
              <el-radio value="FAIL">未通过</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="考核排名"><el-input-number v-model="formModel.rank" :min="1" /></el-form-item>
        </template>

        <template v-else-if="activeTab === 'volunteers'">
          <el-form-item label="考生">
            <el-select v-model="formModel.candidate_id" filterable style="width: 100%">
              <el-option v-for="c in allCandidates" :key="c.id" :label="`${c.exam_no} ${c.name}`" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="批次">
            <el-select v-model="formModel.batch" style="width: 100%">
              <el-option v-for="b in BATCH_OPTIONS" :key="b.value" :label="b.label" :value="b.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="志愿序号"><el-input-number v-model="formModel.seq" :min="1" :max="6" /></el-form-item>
          <el-form-item label="目标高中">
            <el-select v-model="formModel.target_school_id" style="width: 100%">
              <el-option v-for="s in highOptions" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <!-- 新增第二批名额分配弹窗 -->
    <el-dialog v-model="quotaDialogVisible" title="新增第二批名额分配" width="460px">
      <el-form :model="quotaForm" label-width="100px">
        <el-form-item label="目标高中">
          <el-select v-model="quotaForm.school_id" style="width: 100%">
            <el-option v-for="s in highOptions" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="生源初中">
          <el-select v-model="quotaForm.junior_id" style="width: 100%">
            <el-option v-for="s in juniorOptions" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="分配名额"><el-input-number v-model="quotaForm.initial_quota" :min="1" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="quotaDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitQuota">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入弹窗（含 T11 逐行错误明细） -->
    <el-dialog v-model="importVisible" title="Excel / CSV 批量导入与逐行校验" width="660px">
      <div class="import-box">
        <input ref="fileInputRef" type="file" accept=".xlsx,.csv" @change="onFilePick" />
        <div class="toolbar-actions" style="margin-top: 12px">
          <el-button type="primary" :loading="importing" @click="submitImport(false)">上传并校验导入</el-button>
          <el-button type="warning" plain :loading="importing" @click="submitImport(true)">
            演示脏数据拦截（T11）
          </el-button>
        </div>
      </div>

      <div
        v-if="importErrors.length > 0"
        ref="errorSummaryRef"
        class="error-summary"
        role="alert"
        tabindex="-1"
      >
        <div class="error-summary-title">
          <el-icon><CircleCloseFilled /></el-icon>
          <span>校验未通过：共拦截 {{ importErrors.length }} 处异常（整批未写入）</span>
        </div>
        <el-table :data="importErrors" border size="small">
          <el-table-column prop="row" label="行号" width="80" align="right" class-name="mono" />
          <el-table-column prop="field" label="字段" width="130" class-name="mono" />
          <el-table-column prop="code" label="错误码" width="160" class-name="mono" />
          <el-table-column prop="message" label="拒绝原因" min-width="200" />
        </el-table>
      </div>
    </el-dialog>

    <!-- 一键生成虚构数据弹窗 -->
    <el-dialog v-model="genVisible" title="可复现虚构数据生成" width="480px">
      <el-form :model="genForm" label-width="96px">
        <el-form-item label="数据档位">
          <el-radio-group v-model="genForm.scale">
            <el-radio value="small">small（16 考生手算验证集）</el-radio>
            <el-radio value="medium">medium（2000 考生默认演示）</el-radio>
            <el-radio value="large">large（15 万考生压测）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="随机种子">
          <el-input-number v-model="genForm.seed" :min="1" :max="999999" />
        </el-form-item>
      </el-form>
      <div v-if="genResult" class="gen-summary">
        <p><strong>已生成：</strong>档位 <span class="mono">{{ genResult.scale }}</span> · 种子 <span class="mono">{{ genResult.seed }}</span></p>
        <p class="tabular">
          学校 {{ genResult.summary?.schools }} 所 · 考生 {{ genResult.summary?.candidates }} 人 · 计划 {{ genResult.summary?.plans }} 条 · 志愿 {{ genResult.summary?.volunteers }} 条
        </p>
      </div>
      <template #footer>
        <el-button @click="genVisible = false">关闭</el-button>
        <el-button type="primary" :loading="generating" @click="submitGenerate">立即生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '@/api/client'
import { BATCH_OPTIONS } from '@/constants/reasons'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const activeTab = ref('high_schools')
const keyword = ref('')
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const rows = ref([])
const quotaRows = ref([])
const allSchools = ref([])
const allCandidates = ref([])
const loading = ref(false)
const loadError = ref('')

const formVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)
const formModel = ref({})

const quotaDialogVisible = ref(false)
const quotaForm = ref({ school_id: null, junior_id: null, initial_quota: 1 })

const importVisible = ref(false)
const importing = ref(false)
const selectedFile = ref(null)
const importErrors = ref([])
const errorSummaryRef = ref(null)

const genVisible = ref(false)
const generating = ref(false)
const genForm = ref({ scale: 'small', seed: 2026 })
const genResult = ref(null)

const tabLabels = {
  high_schools: '高中',
  junior_schools: '初中',
  candidates: '考生',
  plans: '招生计划',
  qualifications: '自招资格',
  volunteers: '志愿'
}

const currentTabLabel = computed(() => tabLabels[activeTab.value] || '')
const highOptions = computed(() => allSchools.value.filter((s) => s.type === 'HIGH'))
const juniorOptions = computed(() => allSchools.value.filter((s) => s.type === 'JUNIOR'))

function schoolName(id) {
  const s = allSchools.value.find((x) => x.id === id)
  return s ? `${s.code} ${s.name}` : `#${id}`
}

function candidateName(id) {
  const c = allCandidates.value.find((x) => x.id === id)
  return c ? `${c.name} (${c.total_score}分)` : `#${id}`
}

function entityApiPath() {
  if (activeTab.value === 'high_schools' || activeTab.value === 'junior_schools') return 'schools'
  return activeTab.value
}

async function loadLookups() {
  const [sRes, cRes] = await Promise.all([
    api.listEntities('schools', { page: 1, page_size: 500 }),
    api.listEntities('candidates', { page: 1, page_size: 500 })
  ])
  allSchools.value = sRes.items || []
  allCandidates.value = cRes.items || []
}

async function loadTable() {
  loading.value = true
  loadError.value = ''
  try {
    await loadLookups()
    const params = { page: page.value, page_size: pageSize.value }
    if (keyword.value.trim()) params.keyword = keyword.value.trim()
    if (activeTab.value === 'high_schools') params.type = 'HIGH'
    if (activeTab.value === 'junior_schools') params.type = 'JUNIOR'
    const res = await api.listEntities(entityApiPath(), params)
    rows.value = res.items || []
    total.value = res.total ?? rows.value.length

    if (activeTab.value === 'plans') {
      const qRes = await api.listEntities('quota-allocations', { page: 1, page_size: 200 })
      quotaRows.value = qRes.items || []
    }
  } catch (err) {
    loadError.value = err.message || '加载基础数据失败'
  } finally {
    loading.value = false
  }
}

function handleTabChange() {
  page.value = 1
  keyword.value = ''
  loadTable()
}

function openCreate() {
  editingId.value = null
  if (activeTab.value === 'high_schools') {
    formModel.value = { code: '', name: '', type: 'HIGH', unified_batch: 3, self_recruit_flag: false }
  } else if (activeTab.value === 'junior_schools') {
    formModel.value = { code: '', name: '', type: 'JUNIOR', unified_batch: null, self_recruit_flag: false }
  } else if (activeTab.value === 'candidates') {
    formModel.value = { exam_no: '', name: '', junior_id: juniorOptions.value[0]?.id, total_score: 650, tie_seq: 1 }
  } else if (activeTab.value === 'plans') {
    formModel.value = { school_id: highOptions.value[0]?.id, batch: 3, category: 'UNIFIED', initial_quota: 2, control_line: 492 }
  } else if (activeTab.value === 'qualifications') {
    formModel.value = { candidate_id: allCandidates.value[0]?.id, school_id: highOptions.value[0]?.id, status: 'PASS', rank: 1 }
  } else {
    formModel.value = { candidate_id: allCandidates.value[0]?.id, batch: 3, seq: 1, target_school_id: highOptions.value[0]?.id }
  }
  formVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  formModel.value = { ...row }
  formVisible.value = true
}

async function submitForm() {
  saving.value = true
  try {
    const path = entityApiPath()
    if (editingId.value) {
      await api.updateEntity(path, editingId.value, formModel.value)
    } else {
      await api.createEntity(path, formModel.value)
    }
    ElMessage.success('已保存')
    formVisible.value = false
    loadTable()
  } finally {
    saving.value = false
  }
}

async function handleDelete(id) {
  await api.deleteEntity(entityApiPath(), id)
  ElMessage.success('已删除')
  loadTable()
}

function openQuotaCreate() {
  quotaForm.value = {
    plan_id: 2,
    school_id: highOptions.value[0]?.id,
    junior_id: juniorOptions.value[0]?.id,
    initial_quota: 1
  }
  quotaDialogVisible.value = true
}

async function submitQuota() {
  await api.createEntity('quota-allocations', quotaForm.value)
  ElMessage.success('已添加名额分配')
  quotaDialogVisible.value = false
  loadTable()
}

async function handleDeleteQuota(id) {
  await api.deleteEntity('quota-allocations', id)
  ElMessage.success('已删除')
  loadTable()
}

async function handleDownloadTemplate(entity) {
  const blob = await api.downloadTemplate(entity, 'csv')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${entity}_template.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function onFilePick(e) {
  selectedFile.value = e.target.files?.[0] || null
}

async function submitImport(demoDirty) {
  importing.value = true
  importErrors.value = []
  try {
    const fd = new FormData()
    if (selectedFile.value) fd.append('file', selectedFile.value)
    if (demoDirty) fd.append('demo_dirty', 'true')
    const res = await api.importData(fd)
    ElMessage.success(res.message || '导入校验通过')
    importVisible.value = false
    loadTable()
  } catch (err) {
    const errs = err.response?.data?.errors
    if (Array.isArray(errs)) {
      importErrors.value = errs
      await nextTick()
      errorSummaryRef.value?.focus()
    }
  } finally {
    importing.value = false
  }
}

async function submitGenerate() {
  generating.value = true
  try {
    genResult.value = await api.generateData(genForm.value)
    ElMessage.success('虚构数据已生成')
    await loadTable()
    appStore.refreshRuns()
  } finally {
    generating.value = false
  }
}

onMounted(loadTable)
</script>

<style scoped>
.tab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
  margin-bottom: var(--space-3);
}

.entity-tabs {
  flex: 1;
  min-width: 0;
}

.entity-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.table-wrap {
  overflow-x: auto;
}

.pagination-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-4);
  flex-wrap: wrap;
  gap: var(--space-3);
}

.total-hint {
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

.sub-section {
  margin-top: var(--space-6);
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border);
}

.import-box {
  padding: var(--space-4);
  background: var(--color-bg-subtle);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
}

.error-summary {
  margin-top: var(--space-4);
  padding: var(--space-4);
  background: var(--color-status-danger-bg);
  border: 1px solid var(--color-status-danger-border);
  border-radius: var(--radius-md);
}

.error-summary-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-status-danger);
  font-weight: 600;
  font-size: 0.875rem;
  margin-bottom: var(--space-3);
}

.gen-summary {
  margin-top: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-accent-soft);
  font-size: 0.875rem;
}

.gen-summary p {
  margin: 0 0 4px;
}
</style>
