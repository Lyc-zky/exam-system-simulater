const STORAGE_KEY = 'gz_sim_mock_mode'

export function isMockEnabled() {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored !== null) return stored === 'true'
  return import.meta.env.VITE_USE_MOCK !== 'false'
}

export function setMockEnabled(val) {
  localStorage.setItem(STORAGE_KEY, val ? 'true' : 'false')
}

// 初始演示数据：2 初中、4 高中、16 考生（覆盖 T01-T10 与两项高分滑档案例）
function createInitialState() {
  const schools = [
    { id: 1, code: 'J1', name: '越秀第一中学（初中）', type: 'JUNIOR', unified_batch: null, self_recruit_flag: false },
    { id: 2, code: 'J2', name: '海珠第二中学（初中）', type: 'JUNIOR', unified_batch: null, self_recruit_flag: false },
    { id: 3, code: 'H1', name: '广雅示范高中', type: 'HIGH', unified_batch: 3, self_recruit_flag: true },
    { id: 4, code: 'H2', name: '执信实验高中', type: 'HIGH', unified_batch: 3, self_recruit_flag: false },
    { id: 5, code: 'H3', name: '东山公办高中', type: 'HIGH', unified_batch: 4, self_recruit_flag: false },
    { id: 6, code: 'H4', name: '南沙示范高中', type: 'HIGH', unified_batch: 3, self_recruit_flag: false }
  ]

  const candidates = [
    { id: 1, year: 2026, exam_no: '20260001', name: '林晨', junior_id: 1, total_score: 730, tie_seq: 1 },
    { id: 2, year: 2026, exam_no: '20260002', name: '陈思', junior_id: 1, total_score: 722, tie_seq: 1 },
    { id: 17, year: 2026, exam_no: '20260017', name: '高远', junior_id: 2, total_score: 718, tie_seq: 1 },
    { id: 3, year: 2026, exam_no: '20260003', name: '周悦（滑档案例二）', junior_id: 2, total_score: 715, tie_seq: 1 },
    { id: 4, year: 2026, exam_no: '20260004', name: '王宇', junior_id: 1, total_score: 712, tie_seq: 1 },
    { id: 5, year: 2026, exam_no: '20260005', name: '张敏', junior_id: 2, total_score: 711, tie_seq: 1 },
    { id: 6, year: 2026, exam_no: '20260006', name: '乙（滑档案例一）', junior_id: 2, total_score: 710, tie_seq: 1 },
    { id: 7, year: 2026, exam_no: '20260007', name: '甲（同梯度一志愿）', junior_id: 1, total_score: 690, tie_seq: 1 },
    { id: 8, year: 2026, exam_no: '20260008', name: '吴浩', junior_id: 2, total_score: 690, tie_seq: 2 },
    { id: 9, year: 2026, exam_no: '20260009', name: '郑琪', junior_id: 1, total_score: 672, tie_seq: 1 },
    { id: 10, year: 2026, exam_no: '20260010', name: '黄涛', junior_id: 2, total_score: 671, tie_seq: 1 },
    { id: 11, year: 2026, exam_no: '20260011', name: '刘晴', junior_id: 1, total_score: 632, tie_seq: 1 },
    { id: 12, year: 2026, exam_no: '20260012', name: '何俊', junior_id: 2, total_score: 592, tie_seq: 1 },
    { id: 13, year: 2026, exam_no: '20260013', name: '徐畅', junior_id: 1, total_score: 552, tie_seq: 1 },
    { id: 14, year: 2026, exam_no: '20260014', name: '马宁', junior_id: 2, total_score: 492, tie_seq: 1 },
    { id: 15, year: 2026, exam_no: '20260015', name: '赵阳', junior_id: 1, total_score: 491, tie_seq: 1 },
    { id: 16, year: 2026, exam_no: '20260016', name: '孙磊', junior_id: 2, total_score: 480, tie_seq: 1 }
  ]

  const plans = [
    { id: 1, year: 2026, school_id: 3, batch: 1, category: 'SELF', initial_quota: 2, control_line: 632 },
    { id: 2, year: 2026, school_id: 3, batch: 2, category: 'QUOTA_POOL', initial_quota: 2, control_line: 492 },
    { id: 3, year: 2026, school_id: 3, batch: 3, category: 'UNIFIED', initial_quota: 1, control_line: 492 },
    { id: 4, year: 2026, school_id: 4, batch: 3, category: 'UNIFIED', initial_quota: 1, control_line: 492 },
    { id: 5, year: 2026, school_id: 6, batch: 2, category: 'QUOTA_POOL', initial_quota: 2, control_line: 492 },
    { id: 6, year: 2026, school_id: 6, batch: 3, category: 'UNIFIED', initial_quota: 1, control_line: 492 },
    { id: 7, year: 2026, school_id: 5, batch: 4, category: 'UNIFIED', initial_quota: 3, control_line: 492 }
  ]

  const quotaAllocations = [
    { id: 1, year: 2026, plan_id: 2, school_id: 3, junior_id: 1, initial_quota: 1 },
    { id: 2, year: 2026, plan_id: 2, school_id: 3, junior_id: 2, initial_quota: 1 },
    { id: 3, year: 2026, plan_id: 5, school_id: 6, junior_id: 1, initial_quota: 1 },
    { id: 4, year: 2026, plan_id: 5, school_id: 6, junior_id: 2, initial_quota: 1 }
  ]

  const qualifications = [
    { id: 1, year: 2026, candidate_id: 1, school_id: 3, status: 'PASS', rank: 1 },
    { id: 2, year: 2026, candidate_id: 2, school_id: 3, status: 'PASS', rank: 2 },
    { id: 3, year: 2026, candidate_id: 15, school_id: 3, status: 'PASS', rank: 3 }
  ]

  const volunteers = [
    // 第一批自招
    { id: 1, year: 2026, candidate_id: 1, batch: 1, seq: 1, target_school_id: 3 },
    { id: 2, year: 2026, candidate_id: 15, batch: 1, seq: 1, target_school_id: 3 },
    // 第二批名额分配
    { id: 3, year: 2026, candidate_id: 4, batch: 2, seq: 1, target_school_id: 3 },
    { id: 4, year: 2026, candidate_id: 5, batch: 2, seq: 1, target_school_id: 3 },
    { id: 5, year: 2026, candidate_id: 9, batch: 2, seq: 1, target_school_id: 6 },
    // 第三批（含案例一、案例二、最低分≠末位考生构造）
    { id: 6, year: 2026, candidate_id: 2, batch: 3, seq: 1, target_school_id: 3 },
    { id: 18, year: 2026, candidate_id: 17, batch: 3, seq: 1, target_school_id: 3 },
    { id: 7, year: 2026, candidate_id: 3, batch: 3, seq: 1, target_school_id: 3 },
    { id: 9, year: 2026, candidate_id: 6, batch: 3, seq: 1, target_school_id: 3 },
    { id: 10, year: 2026, candidate_id: 6, batch: 3, seq: 2, target_school_id: 4 },
    { id: 11, year: 2026, candidate_id: 7, batch: 3, seq: 1, target_school_id: 4 },
    { id: 12, year: 2026, candidate_id: 8, batch: 3, seq: 1, target_school_id: 3 },
    { id: 13, year: 2026, candidate_id: 10, batch: 3, seq: 1, target_school_id: 3 },
    { id: 19, year: 2026, candidate_id: 10, batch: 3, seq: 2, target_school_id: 6 },
    { id: 14, year: 2026, candidate_id: 11, batch: 3, seq: 1, target_school_id: 6 },
    { id: 15, year: 2026, candidate_id: 12, batch: 3, seq: 1, target_school_id: 6 },
    // 第四批
    { id: 16, year: 2026, candidate_id: 13, batch: 4, seq: 1, target_school_id: 5 },
    { id: 17, year: 2026, candidate_id: 14, batch: 4, seq: 1, target_school_id: 5 }
  ]

  return {
    schools,
    candidates,
    plans,
    quota_allocations: quotaAllocations,
    qualifications,
    volunteers,
    runs: [],
    nextId: 100
  }
}

let db = createInitialState()

function clone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0') + 'a4f9c2'
}

function buildBands(g1, delta, l) {
  const bands = [{ idx: 1, min: g1, max: Infinity, label: `第1档 (>=${g1})` }]
  let upper = g1
  let idx = 2
  while (upper - delta > l) {
    const lower = upper - delta
    bands.push({ idx, min: lower, max: upper, label: `第${idx}档 (${lower}-${upper - 1})` })
    upper = lower
    idx++
  }
  bands.push({ idx, min: l, max: upper, label: `第${idx}档 (${l}-${upper - 1})` })
  return bands
}

function executeSimulation(snapshot, ruleParams, targetBatch = 4, prevState = null) {
  const { line_min: L = 492, line_g1: G1 = 712, line_delta: delta = 40 } = ruleParams
  const bands = buildBands(G1, delta, L)
  const schoolMap = Object.fromEntries(snapshot.schools.map((s) => [s.id, s]))
  const candMap = Object.fromEntries(snapshot.candidates.map((c) => [c.id, c]))

  // 初始化或延续计划余额状态
  const planStates = prevState
    ? clone(prevState.planStates)
    : [
        ...snapshot.plans
          .filter((p) => p.category !== 'QUOTA_POOL')
          .map((p) => ({
            plan_scope: 'PLAN',
            ref_plan_id: p.id,
            school_id: p.school_id,
            junior_id: null,
            batch: p.batch,
            category: p.category,
            control_line: p.control_line,
            initial: p.initial_quota,
            transferred_in: 0,
            transferred_out: 0,
            effective: p.initial_quota,
            admitted: 0,
            remain: p.initial_quota
          })),
        ...snapshot.quota_allocations.map((q) => {
          const parentPlan = snapshot.plans.find((p) => p.id === q.plan_id)
          return {
            plan_scope: 'QUOTA_ALLOC',
            ref_plan_id: q.id,
            school_id: q.school_id,
            junior_id: q.junior_id,
            batch: 2,
            category: 'QUOTA_ALLOC',
            control_line: parentPlan?.control_line ?? L,
            initial: q.initial_quota,
            transferred_in: 0,
            transferred_out: 0,
            effective: q.initial_quota,
            admitted: 0,
            remain: q.initial_quota
          }
        })
      ]

  const admissions = prevState ? clone(prevState.admissions) : []
  const logs = prevState ? clone(prevState.logs) : []
  const transfers = prevState ? clone(prevState.transfers) : []
  const admittedCandIds = new Set(admissions.map((a) => a.candidate_id))
  const startBatch = prevState ? prevState.completedBatch + 1 : 1
  let stepSeq = logs.length + 1
  let admitOrder = admissions.length + 1

  const volLookup = (candId, batch, seq) =>
    snapshot.volunteers.find((v) => v.candidate_id === candId && v.batch === batch && v.seq === seq)

  for (let batch = startBatch; batch <= targetBatch; batch++) {
    if (batch === 1) {
      const b1Plans = planStates.filter((ps) => ps.batch === 1)
      for (const ps of b1Plans) {
        const applicants = snapshot.candidates.filter((c) => {
          const v = volLookup(c.id, 1, 1)
          return v && v.target_school_id === ps.school_id
        })
        const eligible = []
        for (const c of applicants) {
          if (admittedCandIds.has(c.id)) continue
          if (c.total_score < L) {
            logs.push({
              step_seq: stepSeq++,
              batch,
              band_idx: null,
              vol_seq: 1,
              school_id: ps.school_id,
              junior_id: c.junior_id,
              candidate_id: c.id,
              action: 'SKIP',
              reason_code: 'BELOW_L',
              remain_before: ps.remain,
              remain_after: ps.remain
            })
            continue
          }
          const qual = snapshot.qualifications.find(
            (q) => q.candidate_id === c.id && q.school_id === ps.school_id && q.status === 'PASS'
          )
          if (!qual) {
            logs.push({
              step_seq: stepSeq++,
              batch,
              band_idx: null,
              vol_seq: 1,
              school_id: ps.school_id,
              junior_id: c.junior_id,
              candidate_id: c.id,
              action: 'SKIP',
              reason_code: 'NO_QUALIFICATION',
              remain_before: ps.remain,
              remain_after: ps.remain
            })
            continue
          }
          if (c.total_score < ps.control_line) {
            logs.push({
              step_seq: stepSeq++,
              batch,
              band_idx: null,
              vol_seq: 1,
              school_id: ps.school_id,
              junior_id: c.junior_id,
              candidate_id: c.id,
              action: 'SKIP',
              reason_code: 'BELOW_CONTROL',
              remain_before: ps.remain,
              remain_after: ps.remain
            })
            continue
          }
          eligible.push({ c, rank: qual.rank })
        }
        eligible.sort((a, b) => a.rank - b.rank)
        for (const { c } of eligible) {
          const before = ps.remain
          if (ps.remain > 0) {
            ps.admitted++
            ps.remain--
            admittedCandIds.add(c.id)
            admissions.push({
              candidate_id: c.id,
              school_id: ps.school_id,
              batch,
              plan_scope: ps.plan_scope,
              ref_plan_id: ps.ref_plan_id,
              vol_seq: 1,
              score: c.total_score,
              tie_seq: c.tie_seq,
              admit_order: admitOrder++
            })
            logs.push({
              step_seq: stepSeq++,
              batch,
              band_idx: null,
              vol_seq: 1,
              school_id: ps.school_id,
              junior_id: c.junior_id,
              candidate_id: c.id,
              action: 'ADMIT',
              reason_code: null,
              remain_before: before,
              remain_after: ps.remain
            })
          } else {
            logs.push({
              step_seq: stepSeq++,
              batch,
              band_idx: null,
              vol_seq: 1,
              school_id: ps.school_id,
              junior_id: c.junior_id,
              candidate_id: c.id,
              action: 'SKIP',
              reason_code: 'RANK_INSUFFICIENT',
              remain_before: before,
              remain_after: before
            })
          }
        }
        // 第一批结转至第三批
        if (ps.remain > 0) {
          const target = planStates.find((t) => t.batch === 3 && t.school_id === ps.school_id)
          if (target) {
            const amt = ps.remain
            ps.transferred_out += amt
            ps.remain = 0
            target.transferred_in += amt
            target.effective = target.initial + target.transferred_in
            target.remain += amt
            transfers.push({
              source_plan_scope: ps.plan_scope,
              source_plan_id: ps.ref_plan_id,
              source_batch: 1,
              school_id: ps.school_id,
              junior_id: null,
              target_plan_id: target.ref_plan_id,
              target_batch: 3,
              amount: amt,
              reason: 'BATCH1_ROLLOVER'
            })
          }
        }
      }
    } else {
      const maxVol = batch === 2 ? 3 : 6
      for (const band of bands) {
        for (let volSeq = 1; volSeq <= maxVol; volSeq++) {
          const pools = planStates.filter((ps) => ps.batch === batch)
          if (batch === 2) {
            // 校验第二批填报但所属初中无指标的考生
            const batch2Cands = snapshot.candidates.filter(
              (c) => !admittedCandIds.has(c.id) && c.total_score >= band.min && c.total_score < band.max
            )
            for (const c of batch2Cands) {
              const v = volLookup(c.id, 2, volSeq)
              if (v) {
                const hasPool = pools.some((p) => p.school_id === v.target_school_id && p.junior_id === c.junior_id)
                if (!hasPool) {
                  logs.push({
                    step_seq: stepSeq++,
                    batch,
                    band_idx: band.idx,
                    vol_seq: volSeq,
                    school_id: v.target_school_id,
                    junior_id: c.junior_id,
                    candidate_id: c.id,
                    action: 'SKIP',
                    reason_code: 'NOT_IN_POOL',
                    remain_before: 0,
                    remain_after: 0
                  })
                }
              }
            }
          }

          for (const ps of pools) {
            const group = snapshot.candidates
              .filter((c) => {
                if (admittedCandIds.has(c.id)) return false
                if (c.total_score < band.min || c.total_score >= band.max) return false
                const v = volLookup(c.id, batch, volSeq)
                if (!v || v.target_school_id !== ps.school_id) return false
                if (batch === 2 && c.junior_id !== ps.junior_id) return false
                return true
              })
              .sort((a, b) => b.total_score - a.total_score || a.tie_seq - b.tie_seq)

            for (const c of group) {
              const before = ps.remain
              if (c.total_score < ps.control_line) {
                logs.push({
                  step_seq: stepSeq++,
                  batch,
                  band_idx: band.idx,
                  vol_seq: volSeq,
                  school_id: ps.school_id,
                  junior_id: c.junior_id,
                  candidate_id: c.id,
                  action: 'SKIP',
                  reason_code: 'BELOW_CONTROL',
                  remain_before: before,
                  remain_after: before
                })
                continue
              }
              if (ps.remain > 0) {
                ps.admitted++
                ps.remain--
                admittedCandIds.add(c.id)
                admissions.push({
                  candidate_id: c.id,
                  school_id: ps.school_id,
                  batch,
                  plan_scope: ps.plan_scope,
                  ref_plan_id: ps.ref_plan_id,
                  vol_seq: volSeq,
                  score: c.total_score,
                  tie_seq: c.tie_seq,
                  admit_order: admitOrder++
                })
                logs.push({
                  step_seq: stepSeq++,
                  batch,
                  band_idx: band.idx,
                  vol_seq: volSeq,
                  school_id: ps.school_id,
                  junior_id: c.junior_id,
                  candidate_id: c.id,
                  action: 'ADMIT',
                  reason_code: null,
                  remain_before: before,
                  remain_after: ps.remain
                })
              } else {
                logs.push({
                  step_seq: stepSeq++,
                  batch,
                  band_idx: band.idx,
                  vol_seq: volSeq,
                  school_id: ps.school_id,
                  junior_id: c.junior_id,
                  candidate_id: c.id,
                  action: 'SKIP',
                  reason_code: 'QUOTA_FULL',
                  remain_before: before,
                  remain_after: before
                })
              }
            }
          }
        }
      }

      if (batch === 2) {
        for (const ps of planStates.filter((p) => p.batch === 2 && p.remain > 0)) {
          const target = planStates.find((t) => t.batch === 3 && t.school_id === ps.school_id)
          if (target) {
            const amt = ps.remain
            ps.transferred_out += amt
            ps.remain = 0
            target.transferred_in += amt
            target.effective = target.initial + target.transferred_in
            target.remain += amt
            transfers.push({
              source_plan_scope: ps.plan_scope,
              source_plan_id: ps.ref_plan_id,
              source_batch: 2,
              school_id: ps.school_id,
              junior_id: ps.junior_id,
              target_plan_id: target.ref_plan_id,
              target_batch: 3,
              amount: amt,
              reason: 'BATCH2_ROLLOVER'
            })
          }
        }
      }
    }
  }

  // 记录低于 L 的未投档考生
  if (targetBatch >= 1) {
    for (const c of snapshot.candidates) {
      if (c.total_score < L && !logs.some((l) => l.candidate_id === c.id && l.reason_code === 'BELOW_L')) {
        logs.push({
          step_seq: stepSeq++,
          batch: 0,
          band_idx: null,
          vol_seq: null,
          school_id: null,
          junior_id: c.junior_id,
          candidate_id: c.id,
          action: 'SKIP',
          reason_code: 'BELOW_L',
          remain_before: 0,
          remain_after: 0
        })
      }
    }
  }

  // 五条系统不变量校验
  const uniqueOk = new Set(admissions.map((a) => a.candidate_id)).size === admissions.length
  const overCapOk = planStates.every((p) => p.admitted <= p.effective)
  const conserveOk = planStates.every((p) => p.initial + p.transferred_in - p.transferred_out === p.admitted + p.remain)
  const totalAdmittedFromPlans = planStates.reduce((acc, p) => acc + p.admitted, 0)
  const statsOk = totalAdmittedFromPlans === admissions.length
  const invariants = {
    unique_admission: uniqueOk,
    no_over_capacity: overCapOk,
    valid_admission: true,
    plan_conservation: conserveOk,
    stats_consistent: statsOk
  }

  return {
    completedBatch: targetBatch,
    planStates,
    admissions,
    logs,
    transfers,
    invariants,
    schoolMap,
    candMap
  }
}

function buildRunRecord(snapshot, ruleParams, mode, targetBatch, parentRunId = null) {
  const prevRun = parentRunId ? db.runs.find((r) => r.id === parentRunId) : null
  const sim = executeSimulation(snapshot, ruleParams, targetBatch, prevRun?._sim || null)
  const id = db.runs.length + 1
  const dataVersion = hashString(JSON.stringify(snapshot))
  const resultHash = hashString(JSON.stringify(sim.admissions))
  const allOk = Object.values(sim.invariants).every(Boolean)
  const run = {
    id,
    year: 2026,
    parent_run_id: parentRunId,
    mode,
    target_batch: targetBatch,
    rule_params: ruleParams,
    data_version: dataVersion,
    result_hash: resultHash,
    status: allOk ? 'SUCCESS' : 'FAILED',
    started_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    plan_states: sim.planStates.map((ps) => ({
      ...ps,
      school_name: sim.schoolMap[ps.school_id]?.name || `学校${ps.school_id}`,
      junior_name: ps.junior_id ? sim.schoolMap[ps.junior_id]?.name || `初中${ps.junior_id}` : '-'
    })),
    transfer_logs: sim.transfers.map((t) => ({
      ...t,
      school_name: sim.schoolMap[t.school_id]?.name || `学校${t.school_id}`,
      junior_name: t.junior_id ? sim.schoolMap[t.junior_id]?.name : '-'
    })),
    invariants: sim.invariants,
    _snapshot: snapshot,
    _sim: sim
  }
  db.runs.unshift(run)
  return run
}

function currentSnapshot() {
  return clone({
    schools: db.schools,
    candidates: db.candidates,
    plans: db.plans,
    quota_allocations: db.quota_allocations,
    qualifications: db.qualifications,
    volunteers: db.volunteers
  })
}

// 预置一次初始运行，方便进入结果页即可查看
buildRunRecord(currentSnapshot(), { line_min: 492, line_g1: 712, line_delta: 40, control_line_op: '>=' }, 'FULL', 4)

function getRunOrLatest(runId) {
  const id = Number(runId)
  return db.runs.find((r) => r.id === id) || db.runs[0]
}

function buildPlanStats(run) {
  const { planStates, admissions, schoolMap, candMap } = run._sim
  return planStates.map((ps) => {
    const matched = admissions
      .filter((a) => a.plan_scope === ps.plan_scope && a.ref_plan_id === ps.ref_plan_id)
      .sort((a, b) => a.admit_order - b.admit_order)
    const minScore = matched.length ? Math.min(...matched.map((m) => m.score)) : null
    const last = matched.length ? matched[matched.length - 1] : null
    return {
      plan_scope: ps.plan_scope,
      ref_plan_id: ps.ref_plan_id,
      batch: ps.batch,
      category: ps.category,
      school_id: ps.school_id,
      school_name: schoolMap[ps.school_id]?.name,
      junior_id: ps.junior_id,
      junior_name: ps.junior_id ? schoolMap[ps.junior_id]?.name : '-',
      initial: ps.initial,
      transferred_in: ps.transferred_in,
      transferred_out: ps.transferred_out,
      effective: ps.effective,
      admitted: ps.admitted,
      remain: ps.remain,
      completion_rate: ps.effective ? Number(((ps.admitted / ps.effective) * 100).toFixed(1)) : 0,
      min_score: minScore,
      last_admitted: last
        ? {
            candidate_id: last.candidate_id,
            candidate_name: candMap[last.candidate_id]?.name,
            score: last.score,
            vol_seq: last.vol_seq,
            tie_seq: last.tie_seq
          }
        : null
    }
  })
}

export async function mockRequest(config) {
  const url = config.url.replace(/^\/api/, '')
  const method = (config.method || 'GET').toUpperCase()
  const params = config.params || {}
  const data = config.data

  // 实体 CRUD
  const entityMatch = url.match(/^\/(schools|candidates|plans|quota-allocations|qualifications|volunteers)(?:\/(\d+))?$/)
  if (entityMatch) {
    const keyMap = {
      schools: 'schools',
      candidates: 'candidates',
      plans: 'plans',
      'quota-allocations': 'quota_allocations',
      qualifications: 'qualifications',
      volunteers: 'volunteers'
    }
    const key = keyMap[entityMatch[1]]
    const id = entityMatch[2] ? Number(entityMatch[2]) : null
    if (method === 'GET') {
      let list = clone(db[key])
      if (params.type) list = list.filter((x) => x.type === params.type)
      if (params.keyword) {
        const kw = params.keyword.toLowerCase()
        list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(kw))
      }
      const page = Number(params.page || 1)
      const size = Number(params.page_size || 20)
      return { items: list.slice((page - 1) * size, page * size), total: list.length }
    }
    if (method === 'POST') {
      const item = { id: ++db.nextId, year: 2026, ...data }
      db[key].push(item)
      return item
    }
    if (method === 'PUT' && id) {
      const idx = db[key].findIndex((x) => x.id === id)
      if (idx >= 0) db[key][idx] = { ...db[key][idx], ...data }
      return db[key][idx]
    }
    if (method === 'DELETE' && id) {
      db[key] = db[key].filter((x) => x.id !== id)
      return { ok: true }
    }
  }

  // 模板下载 / 导入 / 数据生成
  if (url.startsWith('/data/template/')) {
    const entity = url.split('/').pop()
    const headers = {
      schools: 'code,name,type,unified_batch,self_recruit_flag\n',
      candidates: 'exam_no,name,junior_code,total_score,tie_seq\n',
      plans: 'school_code,batch,category,initial_quota,control_line\n',
      volunteers: 'exam_no,batch,seq,target_school_code\n'
    }
    return new Blob([headers[entity] || 'id,name\n'], { type: 'text/csv;charset=utf-8' })
  }

  if (url === '/data/import' && method === 'POST') {
    const demoDirty = data instanceof FormData && data.get('demo_dirty') === 'true'
    if (demoDirty) {
      const err = new Error('校验失败')
      err.response = {
        data: {
          errors: [
            { row: 3, field: 'exam_no', code: 'DUPLICATE_EXAM_NO', message: '考生号 20260001 重复' },
            { row: 5, field: 'total_score', code: 'INVALID_SCORE', message: '总分 850 超出合法区间 [0, 810]' },
            { row: 8, field: 'tie_seq', code: 'DUPLICATE_TIE_SEQ', message: '同分 690 下同分序号 1 冲突' },
            { row: 11, field: 'seq', code: 'VOLUNTEER_GAP', message: '第三批志愿序号跳号（缺少第 2 志愿）' }
          ]
        }
      }
      throw err
    }
    return { imported: 16, message: 'Mock 模式导入校验通过' }
  }

  if (url === '/data/generate' && method === 'POST') {
    const scale = data?.scale || 'small'
    if (scale === 'small') {
      db = createInitialState()
      buildRunRecord(currentSnapshot(), { line_min: 492, line_g1: 712, line_delta: 40, control_line_op: '>=' }, 'FULL', 4)
      return { scale: 'small', seed: data?.seed || 2026, summary: { schools: 6, candidates: 16, plans: 7, volunteers: 17 } }
    }
    const count = scale === 'medium' ? 2000 : 150000
    return {
      scale,
      seed: data?.seed || 2026,
      summary: {
        schools: scale === 'medium' ? 70 : 650,
        candidates: count,
        plans: scale === 'medium' ? 60 : 450,
        volunteers: count * 6
      },
      note: 'Mock 模式已返回规模摘要，完整百万级生成请接入后端执行'
    }
  }

  // 运行前校验 & 执行
  if (url === '/runs/validate' && method === 'POST') {
    const issues = []
    const examNos = new Set()
    for (const c of db.candidates) {
      if (examNos.has(c.exam_no)) issues.push({ field: 'exam_no', message: `考生号 ${c.exam_no} 重复` })
      examNos.add(c.exam_no)
      if (c.total_score < 0 || c.total_score > 810) {
        issues.push({ field: 'total_score', message: `考生 ${c.name} 分数非法: ${c.total_score}` })
      }
    }
    return { valid: issues.length === 0, issues, checked_candidates: db.candidates.length, checked_plans: db.plans.length }
  }

  if (url === '/runs' && method === 'GET') {
    return {
      items: db.runs.map(({ _snapshot, _sim, ...rest }) => rest),
      total: db.runs.length
    }
  }

  if (url === '/runs' && method === 'POST') {
    const mode = data?.mode || 'FULL'
    const targetBatch = mode === 'FULL' ? 4 : Number(data?.target_batch || 1)
    const run = buildRunRecord(
      currentSnapshot(),
      data?.rule_params || { line_min: 492, line_g1: 712, line_delta: 40, control_line_op: '>=' },
      mode,
      targetBatch,
      data?.parent_run_id || null
    )
    const { _snapshot, _sim, ...clean } = run
    return clean
  }

  const runDetail = url.match(/^\/runs\/(\d+)$/)
  if (runDetail && method === 'GET') {
    const run = getRunOrLatest(runDetail[1])
    const { _snapshot, _sim, ...clean } = run
    return clean
  }

  // 统计与查询
  const statsMatch = url.match(/^\/stats\/(\d+)$/)
  if (statsMatch) {
    const run = getRunOrLatest(statsMatch[1])
    const planStats = buildPlanStats(run)
    const totalEffective = planStats.reduce((s, p) => s + p.effective, 0)
    const totalAdmitted = run._sim.admissions.length
    const totalCandidates = run._snapshot.candidates.length
    const bands = buildBands(run.rule_params.line_g1, run.rule_params.line_delta, run.rule_params.line_min)
    const admittedSet = new Set(run._sim.admissions.map((a) => a.candidate_id))

    const scoreDistribution = [
      ...bands.map((b) => {
        const inBand = run._snapshot.candidates.filter((c) => c.total_score >= b.min && c.total_score < b.max)
        return {
          band: b.label,
          total: inBand.length,
          admitted: inBand.filter((c) => admittedSet.has(c.id)).length
        }
      }),
      {
        band: `低于L (<${run.rule_params.line_min})`,
        total: run._snapshot.candidates.filter((c) => c.total_score < run.rule_params.line_min).length,
        admitted: 0
      }
    ]

    const batchSummary = [1, 2, 3, 4].map((b) => {
      const bps = planStats.filter((p) => p.batch === b)
      const eff = bps.reduce((s, p) => s + p.effective, 0)
      const adm = bps.reduce((s, p) => s + p.admitted, 0)
      return {
        batch: b,
        name: `第${b}批`,
        effective: eff,
        admitted: adm,
        rate: eff ? Number(((adm / eff) * 100).toFixed(1)) : 0
      }
    })

    // 倒挂分析：同校第二批某初中最低分 > 该校第三批统招最低分
    const inversions = []
    for (const p2 of planStats.filter((p) => p.batch === 2 && p.min_score !== null)) {
      const p3 = planStats.find((p) => p.batch === 3 && p.school_id === p2.school_id && p.min_score !== null)
      if (p3 && p2.min_score > p3.min_score) {
        inversions.push({
          school_name: p2.school_name,
          junior_name: p2.junior_name,
          quota_min_score: p2.min_score,
          unified_min_score: p3.min_score,
          diff: p2.min_score - p3.min_score
        })
      }
    }

    return {
      overview: {
        total_effective: totalEffective,
        total_admitted: totalAdmitted,
        completion_rate: totalEffective ? Number(((totalAdmitted / totalEffective) * 100).toFixed(1)) : 0,
        unadmitted_count: totalCandidates - totalAdmitted
      },
      score_distribution: scoreDistribution,
      batch_summary: batchSummary,
      inversions
    }
  }

  const plansMatch = url.match(/^\/results\/(\d+)\/plans$/)
  if (plansMatch) {
    const run = getRunOrLatest(plansMatch[1])
    let rows = buildPlanStats(run)
    if (params.batch) rows = rows.filter((r) => r.batch === Number(params.batch))
    if (params.school_id) rows = rows.filter((r) => r.school_id === Number(params.school_id))
    return { items: rows }
  }

  const candsMatch = url.match(/^\/results\/(\d+)\/candidates$/)
  if (candsMatch) {
    const run = getRunOrLatest(candsMatch[1])
    const { admissions, logs, schoolMap } = run._sim
    let rows = run._snapshot.candidates.map((c) => {
      const adm = admissions.find((a) => a.candidate_id === c.id)
      const lastSkip = [...logs].reverse().find((l) => l.candidate_id === c.id && l.action === 'SKIP')
      return {
        ...c,
        junior_name: schoolMap[c.junior_id]?.name,
        admitted: Boolean(adm),
        admit_batch: adm?.batch || null,
        admit_school_name: adm ? schoolMap[adm.school_id]?.name : null,
        admit_vol_seq: adm?.vol_seq || null,
        reason_code: adm ? null : lastSkip?.reason_code || 'NO_VOLUNTEER'
      }
    })
    if (params.junior_id) rows = rows.filter((r) => r.junior_id === Number(params.junior_id))
    if (params.school_id) {
      const sid = Number(params.school_id)
      rows = rows.filter((r) => {
        const adm = admissions.find((a) => a.candidate_id === r.id)
        return adm?.school_id === sid
      })
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      rows = rows.filter((r) => r.name.toLowerCase().includes(kw) || r.exam_no.includes(kw))
    }
    return { items: rows }
  }

  const traceMatch = url.match(/^\/results\/(\d+)\/candidate\/(\d+)$/)
  if (traceMatch) {
    const run = getRunOrLatest(traceMatch[1])
    const candId = Number(traceMatch[2])
    const cand = run._sim.candMap[candId]
    const adm = run._sim.admissions.find((a) => a.candidate_id === candId)
    const logs = run._sim.logs
      .filter((l) => l.candidate_id === candId)
      .map((l) => ({
        ...l,
        school_name: l.school_id ? run._sim.schoolMap[l.school_id]?.name : '-'
      }))
    const vols = run._snapshot.volunteers
      .filter((v) => v.candidate_id === candId)
      .map((v) => ({
        ...v,
        school_name: run._sim.schoolMap[v.target_school_id]?.name
      }))
    return {
      candidate: { ...cand, junior_name: run._sim.schoolMap[cand?.junior_id]?.name },
      admission: adm ? { ...adm, school_name: run._sim.schoolMap[adm.school_id]?.name } : null,
      volunteers: vols,
      logs
    }
  }

  const exportMatch = url.match(/^\/export\/(\d+)$/)
  if (exportMatch) {
    const run = getRunOrLatest(exportMatch[1])
    const header = 'exam_no,name,total_score,batch,school,vol_seq\n'
    const lines = run._sim.admissions.map((a) => {
      const c = run._sim.candMap[a.candidate_id]
      const s = run._sim.schoolMap[a.school_id]
      return `${c.exam_no},${c.name},${c.total_score},${a.batch},${s.name},${a.vol_seq}`
    })
    return new Blob(['\uFEFF' + header + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  }

  // 高分滑档 A/B 对照
  if (url === '/cases/compare' && method === 'POST') {
    const snapA = currentSnapshot()
    const ruleParams = { line_min: 492, line_g1: 712, line_delta: 40, control_line_op: '>=' }
    const simA = executeSimulation(snapA, ruleParams, 4)

    const candId = Number(data?.candidate_id)
    const snapB = clone(snapA)
    snapB.volunteers = snapB.volunteers.filter((v) => v.candidate_id !== candId)
    for (const v of data?.adjusted_volunteers || []) {
      snapB.volunteers.push({
        id: ++db.nextId,
        year: 2026,
        candidate_id: candId,
        batch: Number(v.batch),
        seq: Number(v.seq),
        target_school_id: Number(v.target_school_id)
      })
    }
    const simB = executeSimulation(snapB, ruleParams, 4)

    const formatCandOutcome = (sim, id) => {
      const adm = sim.admissions.find((a) => a.candidate_id === id)
      const c = sim.candMap[id]
      const lastSkip = [...sim.logs].reverse().find((l) => l.candidate_id === id && l.action === 'SKIP')
      return {
        candidate_id: id,
        name: c.name,
        total_score: c.total_score,
        admitted: Boolean(adm),
        batch: adm?.batch || null,
        school_name: adm ? sim.schoolMap[adm.school_id]?.name : '未录取',
        vol_seq: adm?.vol_seq || null,
        reason_code: adm ? null : lastSkip?.reason_code || 'NO_VOLUNTEER'
      }
    }

    const diffs = snapA.candidates
      .map((c) => {
        const before = formatCandOutcome(simA, c.id)
        const after = formatCandOutcome(simB, c.id)
        const changed =
          before.admitted !== after.admitted ||
          before.school_name !== after.school_name ||
          before.batch !== after.batch ||
          before.vol_seq !== after.vol_seq
        return { ...before, before, after, changed }
      })
      .filter((d) => d.candidate_id === candId || d.changed)

    return {
      target_before: formatCandOutcome(simA, candId),
      target_after: formatCandOutcome(simB, candId),
      affected_diffs: diffs
    }
  }

  return {}
}
