"""第二～四批投档。

严格顺序：梯度高→低 → 志愿 1→n → 计划池内 总分↓、同分序号↑。
第二批按 (target_school_id, candidate.junior_id) 隔离初中名额，无名额记 NOT_IN_POOL。
禁止按考生逐人扫描全部志愿：扫描方向是「梯度 → 志愿序 → 计划池」。
"""
from .rollover import rollover_batch2


def run_batch234(sim, batch):
    snapshot = sim.snapshot

    # 前序批次已录取、但填了本批志愿的考生：先记 ALREADY_ADMITTED（按考生号、志愿序）
    prev_admitted_vols = sorted(
        (v for v in snapshot['volunteers']
         if v['batch'] == batch and v['candidate_id'] in sim.admitted),
        key=lambda v: (v['candidate_id'], v['seq']))
    for v in prev_admitted_vols:
        c = sim.cand_map[v['candidate_id']]
        ps = next((p for p in sim.plan_states
                   if p['batch'] == batch and p['school_id'] == v['target_school_id']
                   and (batch != 2 or p.get('junior_id') == c['junior_id'])), None)
        remain = ps['remain'] if ps else 0
        sim.logs.append({
            'step_seq': sim.next_step(), 'batch': batch, 'band_idx': None,
            'vol_seq': v['seq'], 'school_id': v['target_school_id'],
            'junior_id': c['junior_id'], 'candidate_id': c['id'],
            'action': 'SKIP', 'reason_code': 'ALREADY_ADMITTED',
            'remain_before': remain, 'remain_after': remain,
        })

    max_vol = 3 if batch == 2 else 6

    for band in sim.bands:
        band_min = band['min']
        band_max = float('inf') if band['max'] is None else band['max']
        for vol_seq in range(1, max_vol + 1):
            pools = [ps for ps in sim.plan_states if ps['batch'] == batch]

            if batch == 2:
                # 无名额（NOT_IN_POOL）提示：只对「未录、在本梯度带、有该志愿」的考生
                for c in snapshot['candidates']:
                    if c['id'] in sim.admitted:
                        continue
                    if c['total_score'] < band_min or c['total_score'] >= band_max:
                        continue
                    v = sim.vol(c['id'], 2, vol_seq)
                    if v:
                        has_pool = any(p['school_id'] == v['target_school_id']
                                       and p['junior_id'] == c['junior_id'] for p in pools)
                        if not has_pool:
                            sim.logs.append({
                                'step_seq': sim.next_step(), 'batch': batch,
                                'band_idx': band['idx'], 'vol_seq': vol_seq,
                                'school_id': v['target_school_id'],
                                'junior_id': c['junior_id'], 'candidate_id': c['id'],
                                'action': 'SKIP', 'reason_code': 'NOT_IN_POOL',
                                'remain_before': 0, 'remain_after': 0,
                            })

            for ps in pools:
                group = [c for c in snapshot['candidates']
                         if c['id'] not in sim.admitted
                         and band_min <= c['total_score'] < band_max
                         and (sim.vol(c['id'], batch, vol_seq) or {}).get('target_school_id') == ps['school_id']
                         and (batch != 2 or c['junior_id'] == ps['junior_id'])]
                group.sort(key=lambda c: (-c['total_score'], c['tie_seq']))

                for c in group:
                    before = ps['remain']
                    if not sim.meets_control(c['total_score'], ps['control_line']):
                        sim.logs.append({
                            'step_seq': sim.next_step(), 'batch': batch,
                            'band_idx': band['idx'], 'vol_seq': vol_seq,
                            'school_id': ps['school_id'], 'junior_id': c['junior_id'],
                            'candidate_id': c['id'], 'action': 'SKIP',
                            'reason_code': 'BELOW_CONTROL',
                            'remain_before': before, 'remain_after': before,
                        })
                        continue
                    if ps['remain'] > 0:
                        sim.admit(c, ps, batch, vol_seq)
                        sim.logs.append({
                            'step_seq': sim.next_step(), 'batch': batch,
                            'band_idx': band['idx'], 'vol_seq': vol_seq,
                            'school_id': ps['school_id'], 'junior_id': c['junior_id'],
                            'candidate_id': c['id'], 'action': 'ADMIT',
                            'reason_code': None,
                            'remain_before': before, 'remain_after': ps['remain'],
                        })
                    else:
                        sim.logs.append({
                            'step_seq': sim.next_step(), 'batch': batch,
                            'band_idx': band['idx'], 'vol_seq': vol_seq,
                            'school_id': ps['school_id'], 'junior_id': c['junior_id'],
                            'candidate_id': c['id'], 'action': 'SKIP',
                            'reason_code': 'QUOTA_FULL',
                            'remain_before': before, 'remain_after': before,
                        })

    if batch == 2:
        rollover_batch2(sim)
