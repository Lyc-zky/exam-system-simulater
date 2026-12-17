"""余额结转：保证每个名额只结转一次。

- 第一批剩余 → 本校第三批（BATCH1_ROLLOVER），源计划 transferred_out 置为剩余归零；
- 第二批（按高中汇总各初中名额分配池剩余）→ 本校第三批（BATCH2_ROLLOVER）；
- 初始化时「第二批计划总额 − 已分配到初中」的未分配部分 → 本校第三批（INIT_ADJUST）；
- 三、四批之间不互转。
"""


def _transfer(sim, ps, target, amount, reason):
    ps['transferred_out'] += amount
    ps['remain'] = 0
    target['transferred_in'] += amount
    target['effective'] = target['initial'] + target['transferred_in']
    target['remain'] += amount
    sim.transfers.append({
        'source_plan_scope': ps['plan_scope'],
        'source_plan_id': ps['ref_plan_id'],
        'source_batch': ps['batch'],
        'school_id': ps['school_id'],
        'junior_id': ps.get('junior_id'),
        'target_plan_id': target['ref_plan_id'],
        'target_batch': 3,
        'amount': amount,
        'reason': reason,
    })


def apply_init_adjust(sim):
    """未分配到初中的名额只在初始化时回补本校统招一次（批前执行）。"""
    for pool in [p for p in sim.snapshot['plans'] if p['batch'] == 2]:
        assigned = sum(q['initial_quota'] for q in sim.snapshot['quota_allocations']
                       if q['plan_id'] == pool['id'])
        amount = pool['initial_quota'] - assigned
        if not amount:
            continue
        target = next((p for p in sim.plan_states
                       if p['batch'] == 3 and p['school_id'] == pool['school_id']), None)
        if target is None:
            continue
        target['initial'] += amount
        target['effective'] += amount
        target['remain'] += amount
        sim.transfers.append({
            'source_plan_scope': 'PLAN',
            'source_plan_id': pool['id'],
            'source_batch': 2,
            'school_id': pool['school_id'],
            'junior_id': None,
            'target_plan_id': target['ref_plan_id'],
            'target_batch': 3,
            'amount': amount,
            'reason': 'INIT_ADJUST',
        })


def rollover_batch1(sim):
    for ps in [p for p in sim.plan_states if p['batch'] == 1]:
        if ps['remain'] > 0:
            target = next((t for t in sim.plan_states
                           if t['batch'] == 3 and t['school_id'] == ps['school_id']), None)
            if target is not None:
                _transfer(sim, ps, target, ps['remain'], 'BATCH1_ROLLOVER')


def rollover_batch2(sim):
    for ps in [p for p in sim.plan_states if p['batch'] == 2 and p['remain'] > 0]:
        target = next((t for t in sim.plan_states
                       if t['batch'] == 3 and t['school_id'] == ps['school_id']), None)
        if target is not None:
            _transfer(sim, ps, target, ps['remain'], 'BATCH2_ROLLOVER')
