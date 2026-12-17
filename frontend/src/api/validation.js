import { BATCH_VOL_LIMIT } from '../utils/bands.js'

const integer = (value, min = 1, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max

export function rejectIssues(errors) {
  if (!errors.length) return
  const error = new Error(errors[0].message)
  error.response = { status: 422, data: { errors } }
  throw error
}

export function fail(field, code, message, row = 0) {
  rejectIssues([{ row, field, code, message }])
}

export function validateData(data, rules, rows = new Map()) {
  const issues = []
  const add = (item, field, code, message) =>
    issues.push({ row: rows.get(item) ?? 0, field, code, message })
  const seen = new Set()
  function unique(item, key, field, code, message) {
    const id = code + ':' + key
    if (seen.has(id)) add(item, field, code, message)
    seen.add(id)
  }

  // 控制线随运行确定，编辑基础数据时只核验字段和关联。
  if (rules) {
    if (!integer(rules.line_min, 0, 810)) add(null, 'line_min', 'INVALID_L', '最低控制线应为 0 至 810 的整数')
    if (!integer(rules.line_g1, rules.line_min, 810)) add(null, 'line_g1', 'INVALID_G1', '第一梯度线须在最低控制线至 810 分之间')
    if (!integer(rules.line_delta)) add(null, 'line_delta', 'INVALID_DELTA', '梯度间隔应为正整数')
    if (!['>=', '>'].includes(rules.control_line_op)) add(null, 'control_line_op', 'INVALID_OP', '控制线比较符无效')
    if (!['MANUAL', 'AUTO_TOP10'].includes(rules.g1_mode)) add(null, 'g1_mode', 'INVALID_MODE', '梯度模式无效')
  }

  const schools = new Map(data.schools.map((s) => [s.id, s]))
  const isJunior = (id) => schools.get(id)?.type === 'JUNIOR'
  for (const s of data.schools) {
    if (!s.code?.trim()) add(s, 'code', 'MISSING_CODE', '学校编号不能为空')
    if (!s.name?.trim()) add(s, 'name', 'MISSING_NAME', '学校名称不能为空')
    unique(s, s.code, 'code', 'DUPLICATE_SCHOOL', `学校编号 ${s.code} 重复`)
    if (!['JUNIOR', 'HIGH'].includes(s.type)) add(s, 'type', 'INVALID_TYPE', '学校类型应为 HIGH 或 JUNIOR')
    if (s.type === 'HIGH' && ![3, 4].includes(s.unified_batch)) {
      add(s, 'unified_batch', 'INVALID_BATCH', '高中统招接收批次应为 3 或 4')
    }
    if (s.type === 'JUNIOR' && s.unified_batch != null) add(s, 'unified_batch', 'INVALID_BATCH', '初中不能设置统招批次')
    if (s.self_recruit_flag && s.unified_batch !== 3) add(s, 'self_recruit_flag', 'INVALID_SELF', '只有第三批高中可设置自招')
  }

  const candidates = new Set(data.candidates.map((c) => c.id))
  for (const c of data.candidates) {
    if (!c.exam_no?.trim()) add(c, 'exam_no', 'MISSING_EXAM_NO', '考生号不能为空')
    if (!c.name?.trim()) add(c, 'name', 'MISSING_NAME', '考生姓名不能为空')
    if (!isJunior(c.junior_id)) add(c, 'junior_id', 'INVALID_JUNIOR', '所属初中不存在')
    if (!integer(c.total_score, 0, 810)) add(c, 'total_score', 'INVALID_SCORE', '总分应为 0 至 810 的整数')
    if (!integer(c.tie_seq)) add(c, 'tie_seq', 'INVALID_TIE_SEQ', '同分序号应为正整数')
    unique(c, c.exam_no, 'exam_no', 'DUPLICATE_EXAM_NO', `考生号 ${c.exam_no} 重复`)
    unique(c, [c.total_score, c.tie_seq], 'tie_seq', 'DUPLICATE_TIE_SEQ', `${c.total_score} 分的同分序号 ${c.tie_seq} 重复`)
  }

  const plans = new Map()
  for (const p of data.plans) {
    const school = schools.get(p.school_id)
    const category = [null, 'SELF', 'QUOTA_POOL', 'UNIFIED', 'UNIFIED'][p.batch]
    if (!integer(p.batch, 1, 4) || category !== p.category || school?.type !== 'HIGH' ||
        school.unified_batch !== (p.batch === 4 ? 4 : 3) || (p.batch === 1 && !school.self_recruit_flag)) {
      add(p, 'batch', 'INVALID_PLAN', '计划的学校、批次或类别不匹配')
    }
    if (!integer(p.initial_quota, 0)) add(p, 'initial_quota', 'INVALID_QUOTA', '初始名额应为非负整数')
    if (!integer(p.control_line, 0, 810)) add(p, 'control_line', 'INVALID_LINE', '计划控制线应为 0 至 810 的整数')
    else if (rules && p.control_line < rules.line_min) {
      add(p, 'control_line', 'BELOW_MIN', `${school?.name}第 ${p.batch} 批控制线低于本次最低控制线 ${rules.line_min}`)
    }
    const key = p.school_id + ':' + p.batch
    unique(p, key, 'batch', 'DUPLICATE_PLAN', '同一高中同一批次只能有一条招生计划')
    plans.set(key, p)
  }
  if (rules) {
    for (const p of data.plans) {
      if (p.batch < 3 && !plans.has(p.school_id + ':3')) add(p, 'school_id', 'NO_TARGET', '第一、二批须有本校第三批接收计划')
    }
  }

  const allocated = new Map()
  for (const q of data.quota_allocations) {
    const pool = plans.get(q.school_id + ':2')
    if (!pool || pool.id !== q.plan_id) add(q, 'plan_id', 'INVALID_POOL', '高中与名额分配池不匹配')
    if (!isJunior(q.junior_id)) add(q, 'junior_id', 'INVALID_JUNIOR', '生源初中不存在')
    if (!integer(q.initial_quota)) add(q, 'initial_quota', 'INVALID_QUOTA', '分配名额应为正整数')
    unique(q, [q.school_id, q.junior_id], 'junior_id', 'DUPLICATE_ALLOCATION', '该高中已向此初中分配名额')
    const sum = (allocated.get(q.plan_id) || 0) + q.initial_quota
    allocated.set(q.plan_id, sum)
    if (pool && sum > pool.initial_quota) {
      add(q, 'initial_quota', 'QUOTA_OVERFLOW', `${schools.get(q.school_id)?.name}已分配 ${sum} 人，超过第二批计划 ${pool.initial_quota} 人`)
    }
  }

  for (const q of data.qualifications) {
    if (!candidates.has(q.candidate_id)) add(q, 'candidate_id', 'INVALID_CANDIDATE', '资格对应的考生不存在')
    if (!plans.has(q.school_id + ':1')) add(q, 'school_id', 'INVALID_PLAN', '该高中没有自主招生计划')
    if (!['PASS', 'FAIL'].includes(q.status)) add(q, 'status', 'INVALID_STATUS', '资格状态应为 PASS 或 FAIL')
    unique(q, [q.school_id, q.candidate_id], 'candidate_id', 'DUPLICATE_QUALIFICATION', '该考生的校内资格重复')
    if (q.status === 'PASS') {
      if (!integer(q.rank)) add(q, 'rank', 'INVALID_RANK', '考核排名应为正整数')
      unique(q, [q.school_id, q.rank], 'rank', 'DUPLICATE_RANK', `校内考核排名 ${q.rank} 重复`)
    }
  }

  const groups = new Map()
  for (const v of data.volunteers) {
    if (!candidates.has(v.candidate_id)) add(v, 'candidate_id', 'INVALID_CANDIDATE', '志愿对应的考生不存在')
    if (!integer(v.batch, 1, 4) || !plans.has(v.target_school_id + ':' + v.batch)) {
      add(v, 'target_school_id', 'INVALID_PLAN', `目标高中没有第 ${v.batch} 批招生计划`)
    }
    if (!integer(v.seq, 1, BATCH_VOL_LIMIT[v.batch])) add(v, 'seq', 'INVALID_SEQ', '志愿序号超出本批次范围')
    const key = v.candidate_id + ':' + v.batch
    unique(v, [key, v.target_school_id], 'target_school_id', 'DUPLICATE_VOLUNTEER', '同一考生同批次不能重复填报同一高中')
    unique(v, [key, v.seq], 'seq', 'DUPLICATE_SEQ', '同一考生同批次的志愿序号重复')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(v)
  }
  for (const group of groups.values()) {
    const gap = group.sort((a, b) => a.seq - b.seq).find((v, i) => v.seq > i + 1)
    if (gap) add(gap, 'seq', 'VOLUNTEER_GAP', '同一考生同批次的志愿序号应从 1 连续填写')
  }

  return { issues, valid: issues.length === 0, checked_candidates: data.candidates.length, checked_plans: data.plans.length }
}
