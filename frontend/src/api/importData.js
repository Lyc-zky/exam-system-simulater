import { fail, rejectIssues, validateData } from './validation.js'

const columns = {
  schools: ['code', 'name', 'type', 'unified_batch', 'self_recruit_flag'],
  candidates: ['exam_no', 'name', 'junior_code', 'total_score', 'tie_seq'],
  plans: ['school_code', 'batch', 'category', 'initial_quota', 'control_line'],
  quota_allocations: ['school_code', 'junior_code', 'initial_quota'],
  qualifications: ['exam_no', 'school_code', 'status', 'rank'],
  volunteers: ['exam_no', 'batch', 'seq', 'target_school_code']
}

function fieldsFor(key) {
  if (!Object.hasOwn(columns, key)) fail('entity', 'INVALID_ENTITY', '请选择导入实体')
  return columns[key]
}

export function template(entity) {
  const header = fieldsFor(entity.replace('-', '_')).join(',')
  return new Blob(['\uFEFF' + header + '\r\n'], { type: 'text/csv;charset=utf-8' })
}

async function readFile(file) {
  if (!file?.size) fail('file', 'EMPTY_FILE', '请选择非空文件')
  if (/\.xlsx$/i.test(file.name)) {
    const { default: readExcel } = await import('read-excel-file')
    try {
      return await readExcel(file)
    } catch {
      fail('file', 'INVALID_XLSX', '无法读取 Excel 工作簿，请检查首张工作表')
    }
  }
  if (!/\.csv$/i.test(file.name)) fail('file', 'INVALID_FORMAT', '请选择 CSV 或 XLSX 文件')
  const { default: csv } = await import('papaparse')
  const content = (await file.text()).replace(/\r\n?/g, '\n')
  const result = csv.parse(content, { delimiter: ',', newline: '\n' })
  rejectIssues(result.errors.map((e) => ({
    row: (e.row ?? 0) + 1, field: 'file', code: e.code, message: 'CSV 格式错误，请检查引号和分隔符'
  })))
  return result.data
}

const number = (s) => /^\d+$/.test(s) ? Number(s) : NaN

function convert(key, v, refs, row, issues) {
  const school_id = refs.schools.get(v.school_code)
  const junior_id = refs.schools.get(v.junior_code)
  const candidate_id = refs.candidates.get(v.exam_no)
  switch (key) {
    case 'schools': {
      const flag = v.self_recruit_flag.toLowerCase()
      if (!['', '0', '1', 'false', 'true', '是', '否'].includes(flag)) {
        issues.push({ row, field: 'self_recruit_flag', code: 'INVALID_FLAG', message: '自招标记应为 true 或 false' })
      }
      return {
        code: v.code, name: v.name, type: v.type.toUpperCase(),
        unified_batch: v.unified_batch ? number(v.unified_batch) : null,
        self_recruit_flag: ['1', 'true', '是'].includes(flag)
      }
    }
    case 'candidates':
      return { exam_no: v.exam_no, name: v.name, junior_id, total_score: number(v.total_score), tie_seq: number(v.tie_seq) }
    case 'plans':
      return {
        school_id, batch: number(v.batch), category: v.category.toUpperCase(),
        initial_quota: number(v.initial_quota), control_line: number(v.control_line)
      }
    case 'quota_allocations':
      return { school_id, junior_id, plan_id: refs.pools.get(school_id), initial_quota: number(v.initial_quota) }
    case 'qualifications':
      return { candidate_id, school_id, status: v.status.toUpperCase(), rank: v.rank ? number(v.rank) : null }
    case 'volunteers':
      return { candidate_id, batch: number(v.batch), seq: number(v.seq), target_school_id: refs.schools.get(v.target_school_code) }
  }
}

export async function readImport(form) {
  if (!(form instanceof FormData)) fail('file', 'MISSING_FILE', '请上传数据文件')
  if (form.get('demo_dirty') === 'true') {
    return {
      key: 'candidates',
      table: [columns.candidates, ['20260001', '甲', 'J1', '850', '1'], ['20260017', '乙', 'J2', '690', '1']]
    }
  }
  const key = String(form.get('entity') || '').replace('-', '_')
  fieldsFor(key)
  return { key, table: await readFile(form.get('file')) }
}

export function appendImport(db, { key, table }) {
  const fields = fieldsFor(key)
  const header = (table[0] || []).map((value) => String(value ?? '').trim())
  if (header.length !== fields.length || !fields.every((field) => header.includes(field))) {
    fail('header', 'INVALID_HEADER', '请使用模板表头 ' + fields.join(','), 1)
  }
  const refs = {
    schools: new Map(db.schools.map((s) => [s.code, s.id])),
    candidates: new Map(db.candidates.map((c) => [c.exam_no, c.id])),
    pools: new Map(db.plans.filter((p) => p.batch === 2).map((p) => [p.school_id, p.id]))
  }
  const rows = new Map()
  const issues = []
  for (let i = 1; i < table.length; i++) {
    const cells = table[i].map((value) => String(value ?? '').trim())
    if (cells.every((value) => !value)) continue
    if (cells.length !== fields.length) {
      issues.push({ row: i + 1, field: 'file', code: 'INVALID_COLUMNS', message: '数据列数与表头不一致' })
      continue
    }
    const values = Object.fromEntries(header.map((field, index) => [field, cells[index]]))
    const item = convert(key, values, refs, i + 1, issues)
    rows.set({ id: db.nextId + rows.size + 1, year: 2026, ...item }, i + 1)
  }
  if (!rows.size && !issues.length) fail('file', 'EMPTY_FILE', '文件没有数据行')
  const list = db[key].concat([...rows.keys()])
  const column = { candidate_id: 'exam_no', school_id: 'school_code', junior_id: 'junior_code',
    target_school_id: 'target_school_code', plan_id: 'school_code' }
  const report = validateData({ ...db, [key]: list }, null, rows)
  for (const issue of report.issues) {
    issues.push({ ...issue, field: column[issue.field] ?? issue.field })
  }
  rejectIssues(issues.sort((a, b) => a.row - b.row))
  db[key] = list
  db.nextId += rows.size
  return { imported: rows.size, message: `已导入 ${rows.size} 条记录` }
}
