# -*- coding: utf-8 -*-
"""不变量、边界分数、名额隔离、幂等结转、可重复运行、400 人计划切分。"""
import copy
import json
import os

import pytest

from backend.app.engine import (run_batches, run_full, build_gradient_bands,
                                 calc_auto_g1, band_of)
from backend.app.engine.results import candidate_reasons_map

GOLDEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'golden')


def load_small():
    with open(os.path.join(GOLDEN, 'small_dataset.json'), encoding='utf-8') as fh:
        return json.load(fh)


INV_KEYS = ['unique_admission', 'no_over_capacity', 'valid_admission',
            'plan_conservation', 'stats_consistent']


def test_five_invariants_on_baseline():
    r = run_full(load_small())
    for k in INV_KEYS:
        assert r['invariants'][k] is True, k
    assert sum(p['admitted'] for p in r['plan_states']) == len(r['admissions']) == 11


def test_bands_boundary_values():
    bands = build_gradient_bands(712, 40, 492)
    assert [[b['min'], b['max']] for b in bands] == [
        [712, None], [672, 712], [632, 672], [592, 632], [552, 592], [512, 552], [492, 512]]

    # 边界：=G1 归高档，G1-1 属下一档；=L 仍有效（末档），L-1 不属于任何档（BELOW_L）
    assert band_of(712, bands, 492) == 1      # = G1
    assert band_of(711, bands, 492) == 2      # G1-1
    assert band_of(672, bands, 492) == 2      # 档下界归本档
    assert band_of(671, bands, 492) == 3
    assert band_of(492, bands, 492) == 7      # = L，末档
    assert band_of(491, bands, 492) is None   # L-1 → BELOW_L
    assert band_of(730, bands, 492) == 1
    assert band_of(810, bands, 492) == 1


def test_auto_g1_top10_percent():
    ds = load_small()
    # 16 人 → 前 10% 向上取整 = 第 2 名 = 722
    assert calc_auto_g1(ds['candidates'], 492) == 722
    r = run_full(ds, {'g1_mode': 'AUTO_TOP10'})
    assert r['rule_params']['line_g1'] == 722
    assert all(r['invariants'].values())


def test_control_line_boundary_ge_vs_gt():
    ds = load_small()
    # 默认 >=：492 分的马宁达到控制线 492，可被第四批录取
    r_ge = run_full(ds)
    assert any(a['candidate_id'] == 15 for a in r_ge['admissions'])
    # 改为 >：492 分不再满足 492，SKIP BELOW_CONTROL，其余结果不变
    r_gt = run_full(ds, {'control_line_op': '>'})
    assert not any(a['candidate_id'] == 15 for a in r_gt['admissions'])
    assert candidate_reasons_map(r_gt, ds)[15] == 'BELOW_CONTROL'
    assert len(r_gt['admissions']) == len(r_ge['admissions']) - 1
    assert all(r_gt['invariants'].values())


def _isolation_dataset():
    return {
        'schools': [
            {'id': 1, 'code': 'J1', 'name': '初中1', 'type': 'JUNIOR', 'unified_batch': None, 'self_recruit_flag': False},
            {'id': 2, 'code': 'J2', 'name': '初中2', 'type': 'JUNIOR', 'unified_batch': None, 'self_recruit_flag': False},
            {'id': 3, 'code': 'H1', 'name': '高中1', 'type': 'HIGH', 'unified_batch': 3, 'self_recruit_flag': False},
        ],
        'candidates': [
            {'id': 1, 'year': 2026, 'exam_no': 'A1', 'name': '甲', 'junior_id': 2, 'total_score': 720, 'tie_seq': 1},
            {'id': 2, 'year': 2026, 'exam_no': 'A2', 'name': '乙', 'junior_id': 1, 'total_score': 700, 'tie_seq': 1},
        ],
        'plans': [
            {'id': 1, 'year': 2026, 'school_id': 3, 'batch': 2, 'category': 'QUOTA_POOL', 'initial_quota': 2, 'control_line': 492},
            {'id': 2, 'year': 2026, 'school_id': 3, 'batch': 3, 'category': 'UNIFIED', 'initial_quota': 1, 'control_line': 492},
        ],
        'quota_allocations': [
            {'id': 1, 'year': 2026, 'plan_id': 1, 'school_id': 3, 'junior_id': 1, 'initial_quota': 1},
            {'id': 2, 'year': 2026, 'plan_id': 1, 'school_id': 3, 'junior_id': 2, 'initial_quota': 1},
        ],
        'qualifications': [],
        'volunteers': [
            {'id': 1, 'year': 2026, 'candidate_id': 1, 'batch': 2, 'seq': 1, 'target_school_id': 3},
            {'id': 2, 'year': 2026, 'candidate_id': 2, 'batch': 2, 'seq': 1, 'target_school_id': 3},
        ],
    }


def test_quota_isolation_by_junior():
    """第二批名额按 (school_id, junior_id) 隔离：不同初中各用各自的池子，互不挤占。"""
    ds = _isolation_dataset()
    r = run_full(ds)
    assert all(r['invariants'].values())
    adm = {a['candidate_id']: a for a in r['admissions']}
    assert set(adm) == {1, 2}
    # 甲(J2) 用 J2 的名额池 → allocation id 2；乙(J1) 用 J1 的池 → id 1
    assert adm[1]['plan_scope'] == 'QUOTA_ALLOC' and adm[1]['ref_plan_id'] == 2
    assert adm[2]['plan_scope'] == 'QUOTA_ALLOC' and adm[2]['ref_plan_id'] == 1

    # 若 J2 没有名额：甲即使 720 分也不能用 J1 的池 → NOT_IN_POOL
    ds2 = copy.deepcopy(ds)
    ds2['quota_allocations'] = [q for q in ds2['quota_allocations'] if q['id'] != 2]
    r2 = run_full(ds2)
    assert not any(a['candidate_id'] == 1 for a in r2['admissions'])
    logs_c1_b2 = [l for l in r2['logs'] if l['candidate_id'] == 1 and l['batch'] == 2]
    assert logs_c1_b2 and logs_c1_b2[0]['reason_code'] == 'NOT_IN_POOL'


def test_rollover_is_idempotent():
    """结转只发生一次：第 1 批后 plan3 有效名额 = 1 + 1 = 2，不因续跑重复累加。"""
    ds = load_small()
    r1 = run_batches(ds, None, target_batch=1)
    roll = [t for t in r1['transfers'] if t['reason'] == 'BATCH1_ROLLOVER']
    assert len(roll) == 1 and roll[0]['amount'] == 1
    ps3 = next(p for p in r1['plan_states'] if p['plan_scope'] == 'PLAN' and p['ref_plan_id'] == 3)
    assert ps3['transferred_in'] == 1 and ps3['effective'] == 2

    # 用同一父快照重复跑第 2 批：结果一致（幂等），不会二次结转
    r2a = run_batches(ds, None, target_batch=2, prev_state=r1)
    r2b = run_batches(ds, None, target_batch=2, prev_state=r1)
    assert r2a['transfers'] == r2b['transfers']
    assert len([t for t in r2a['transfers'] if t['reason'] == 'BATCH1_ROLLOVER']) == 1
    ps3b = next(p for p in r2a['plan_states'] if p['plan_scope'] == 'PLAN' and p['ref_plan_id'] == 3)
    assert ps3b['transferred_in'] == 1 and ps3b['effective'] == 2

    # 逐批跑完全程后，第一批结转仍只有一笔
    prev = r1
    for step in (2, 3, 4):
        prev = run_batches(ds, None, target_batch=step, prev_state=prev)
    assert len([t for t in prev['transfers'] if t['reason'] == 'BATCH1_ROLLOVER']) == 1
    assert all(prev['invariants'].values())


def test_repeatable_runs():
    ds = load_small()
    a = run_full(copy.deepcopy(ds))
    b = run_full(copy.deepcopy(ds))
    assert a['admissions'] == b['admissions']
    assert a['transfers'] == b['transfers']
    assert a['plan_states'] == b['plan_states']
    assert a['logs'] == b['logs']


@pytest.mark.parametrize('rules', [
    None,
    {'control_line_op': '>'},
    {'line_g1': 700},
    {'line_g1': 700, 'line_delta': 30},
    {'line_min': 400, 'line_g1': 712},
    {'g1_mode': 'AUTO_TOP10'},
])
def test_invariants_hold_under_rule_variants(rules):
    r = run_full(load_small(), rules)
    for k in INV_KEYS:
        assert r['invariants'][k] is True, (rules, k)


def _big_dataset(n=400, quota=37):
    schools = [
        {'id': 1, 'code': 'J1', 'name': '初中1', 'type': 'JUNIOR', 'unified_batch': None, 'self_recruit_flag': False},
        {'id': 2, 'code': 'H1', 'name': '高中1', 'type': 'HIGH', 'unified_batch': 3, 'self_recruit_flag': False},
    ]
    candidates = []
    for i in range(1, n + 1):
        candidates.append({
            'id': i, 'year': 2026, 'exam_no': '2026%04d' % i, 'name': '考生%d' % i,
            'junior_id': 1, 'total_score': 700 - (i - 1) // 4, 'tie_seq': (i - 1) % 4 + 1,
        })
    plans = [{'id': 1, 'year': 2026, 'school_id': 2, 'batch': 3, 'category': 'UNIFIED',
              'initial_quota': quota, 'control_line': 492}]
    volunteers = [{'id': i, 'year': 2026, 'candidate_id': i, 'batch': 3, 'seq': 1,
                   'target_school_id': 2} for i in range(1, n + 1)]
    return {'schools': schools, 'candidates': candidates, 'plans': plans,
            'quota_allocations': [], 'qualifications': [], 'volunteers': volunteers}


def test_400_candidates_plan_split():
    """400 名考生抢 37 个名额：按 梯度→志愿→总分↓同分序号↑ 取前 37，边界不多录也不少录。"""
    n, quota = 400, 37
    ds = _big_dataset(n, quota)
    r = run_full(ds)
    assert all(r['invariants'].values())

    adm = r['admissions']
    assert len(adm) == quota == 37
    # 按 (总分降序, 同分序号升序) 的前 37 名：i=1..37（700 分 4 人…691 分第 1 人）
    assert {a['candidate_id'] for a in adm} == set(range(1, 38))
    assert adm[-1]['candidate_id'] == 37 and adm[-1]['score'] == 691
    assert adm[-1]['tie_seq'] == 1

    ps = r['plan_states'][0]
    assert ps['admitted'] == quota and ps['remain'] == 0 and ps['effective'] == quota

    reasons = candidate_reasons_map(r, ds)
    assert reasons[38] == 'QUOTA_FULL'
    assert all(reasons[i] == 'QUOTA_FULL' for i in range(38, n + 1))
    assert all(reasons[i] is None for i in range(1, 38))
