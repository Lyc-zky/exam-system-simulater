"""Deterministic test stub engine for exercising Member 2's orchestration, query, and compare APIs."""

from collections import defaultdict
from typing import Any

from app.services.engine_port import EngineInput, EngineOutput


def _compute_band_lines(g1: int, delta: int, l_line: int) -> list[int]:
    lines = []
    cur = g1
    while cur > l_line:
        lines.append(cur)
        cur -= delta
    lines.append(l_line)
    return lines


def _band_index(score: int, band_lines: list[int]) -> int | None:
    for idx, line in enumerate(band_lines, start=1):
        if score >= line:
            return idx
    return None


def fake_engine_runner(payload: EngineInput) -> EngineOutput:
    dataset = payload.dataset
    rules = payload.rule_params
    l_line = rules.L
    g1 = rules.G1 if rules.G1 is not None else 712
    band_lines = _compute_band_lines(g1, rules.delta, l_line)
    resolved_rules = {**rules.model_dump(), "G1": g1, "band_lines": band_lines}

    plans_by_id = {p["id"]: p for p in dataset.plans}
    plan_by_school_batch = {(p["school_id"], p["batch"]): p for p in dataset.plans}
    cands_by_id = {c["id"]: c for c in dataset.candidates}
    quals_by_cand_school = {(q["candidate_id"], q["school_id"]): q for q in dataset.qualifications}
    vols_by_batch: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for v in dataset.volunteers:
        vols_by_batch[v["batch"]].append(v)

    if payload.prior_state is not None:
        plan_states = [dict(ps) for ps in payload.prior_state.plan_states]
        admissions = [dict(a) for a in payload.prior_state.admissions]
        logs = [dict(lg) for lg in payload.prior_state.admission_logs]
        transfers = [dict(t) for t in payload.prior_state.transfer_logs]
        executed_batches = list(payload.prior_state.completed_batches)
    else:
        plan_states = []
        allocs_by_plan: dict[int, list[dict[str, Any]]] = defaultdict(list)
        for qa in dataset.quota_allocations:
            allocs_by_plan[qa["plan_id"]].append(qa)
        for p in sorted(dataset.plans, key=lambda x: (x["batch"], x["id"])):
            if p["batch"] == 2:
                for qa in sorted(allocs_by_plan.get(p["id"], []), key=lambda x: x["junior_id"]):
                    plan_states.append(
                        {
                            "plan_id": p["id"],
                            "quota_allocation_id": qa["id"],
                            "school_id": p["school_id"],
                            "junior_id": qa["junior_id"],
                            "batch": 2,
                            "initial_quota": qa["initial_quota"],
                            "transferred_in": 0,
                            "transferred_out": 0,
                            "admitted_count": 0,
                            "remaining_quota": qa["initial_quota"],
                            "rolled_over": False,
                        }
                    )
            else:
                plan_states.append(
                    {
                        "plan_id": p["id"],
                        "quota_allocation_id": None,
                        "school_id": p["school_id"],
                        "junior_id": None,
                        "batch": p["batch"],
                        "initial_quota": p["initial_quota"],
                        "transferred_in": 0,
                        "transferred_out": 0,
                        "admitted_count": 0,
                        "remaining_quota": p["initial_quota"],
                        "rolled_over": False,
                    }
                )
        admissions = []
        logs = []
        transfers = []
        executed_batches = []

    admitted_cands = {a["candidate_id"] for a in admissions}
    seq = max((lg["seq"] for lg in logs), default=0)
    admit_order = max((a["admit_order"] for a in admissions), default=0)
    plan_order_counter: dict[int, int] = defaultdict(int)
    for a in admissions:
        plan_order_counter[a["plan_id"]] = max(plan_order_counter[a["plan_id"]], a["plan_admit_order"])

    state_by_key: dict[tuple[int, int | None], dict[str, Any]] = {
        (ps["plan_id"], ps["junior_id"]): ps for ps in plan_states
    }

    batches_to_run = [1, 2, 3, 4] if payload.mode == "FULL" else [payload.target_batch or 1]

    def log_event(**kwargs: Any) -> None:
        nonlocal seq
        seq += 1
        logs.append({"seq": seq, **kwargs})

    def admit_cand(
        cand: dict[str, Any],
        plan: dict[str, Any],
        state: dict[str, Any],
        vol_order: int,
        b_idx: int | None,
        assess_rank: int | None = None,
    ) -> None:
        nonlocal admit_order
        before = state["remaining_quota"]
        state["admitted_count"] += 1
        state["remaining_quota"] -= 1
        admit_order += 1
        plan_order_counter[plan["id"]] += 1
        admitted_cands.add(cand["id"])
        admissions.append(
            {
                "candidate_id": cand["id"],
                "school_id": plan["school_id"],
                "plan_id": plan["id"],
                "quota_allocation_id": state["quota_allocation_id"],
                "junior_id": cand["junior_id"],
                "batch": plan["batch"],
                "vol_order": vol_order,
                "band_index": b_idx,
                "admit_order": admit_order,
                "plan_admit_order": plan_order_counter[plan["id"]],
                "candidate_score": cand["total_score"],
                "candidate_tie_rank": cand["tie_rank"],
                "assess_rank": assess_rank,
            }
        )
        log_event(
            candidate_id=cand["id"],
            batch=plan["batch"],
            band_index=b_idx,
            vol_order=vol_order,
            target_school_id=plan["school_id"],
            plan_id=plan["id"],
            action="ADMIT",
            reason_code="ADMITTED",
            reason_detail=f"第{plan['batch']}批第{vol_order}志愿录取",
            remaining_before=before,
            remaining_after=state["remaining_quota"],
        )

    for batch in batches_to_run:
        if batch in executed_batches:
            continue
        if batch == 1:
            by_school: dict[int, list[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]]] = defaultdict(list)
            for v in vols_by_batch.get(1, []):
                cand = cands_by_id[v["candidate_id"]]
                plan = plan_by_school_batch.get((v["target_school_id"], 1))
                if cand["id"] in admitted_cands or plan is None:
                    continue
                if cand["total_score"] < l_line:
                    log_event(
                        candidate_id=cand["id"],
                        batch=1,
                        band_index=None,
                        vol_order=v["vol_order"],
                        target_school_id=v["target_school_id"],
                        plan_id=plan["id"],
                        action="SKIP",
                        reason_code="BELOW_L",
                        reason_detail="低于全市最低控制线",
                        remaining_before=state_by_key[(plan["id"], None)]["remaining_quota"],
                        remaining_after=state_by_key[(plan["id"], None)]["remaining_quota"],
                    )
                    continue
                ctrl = plan["control_line"] if plan["control_line"] is not None else l_line
                qual = quals_by_cand_school.get((cand["id"], plan["school_id"]))
                if not qual or not qual["qualified"]:
                    log_event(
                        candidate_id=cand["id"],
                        batch=1,
                        band_index=None,
                        vol_order=v["vol_order"],
                        target_school_id=plan["school_id"],
                        plan_id=plan["id"],
                        action="SKIP",
                        reason_code="NOT_QUALIFIED",
                        reason_detail="未获自招资格",
                        remaining_before=state_by_key[(plan["id"], None)]["remaining_quota"],
                        remaining_after=state_by_key[(plan["id"], None)]["remaining_quota"],
                    )
                    continue
                if cand["total_score"] < ctrl:
                    log_event(
                        candidate_id=cand["id"],
                        batch=1,
                        band_index=None,
                        vol_order=v["vol_order"],
                        target_school_id=plan["school_id"],
                        plan_id=plan["id"],
                        action="SKIP",
                        reason_code="BELOW_CONTROL_LINE",
                        reason_detail="低于自招控制线",
                        remaining_before=state_by_key[(plan["id"], None)]["remaining_quota"],
                        remaining_after=state_by_key[(plan["id"], None)]["remaining_quota"],
                    )
                    continue
                by_school[plan["school_id"]].append((cand, plan, qual))

            for school_id in sorted(by_school):
                entries = sorted(by_school[school_id], key=lambda item: item[2]["assess_rank"])
                for cand, plan, qual in entries:
                    state = state_by_key[(plan["id"], None)]
                    if state["remaining_quota"] > 0:
                        admit_cand(cand, plan, state, 1, None, assess_rank=qual["assess_rank"])
                    else:
                        log_event(
                            candidate_id=cand["id"],
                            batch=1,
                            band_index=None,
                            vol_order=1,
                            target_school_id=plan["school_id"],
                            plan_id=plan["id"],
                            action="SKIP",
                            reason_code="QUOTA_FULL",
                            reason_detail="自招计划已满",
                            remaining_before=0,
                            remaining_after=0,
                        )

            # Rollover batch 1 -> batch 3
            for ps in plan_states:
                if ps["batch"] == 1 and not ps["rolled_over"]:
                    rem = ps["remaining_quota"]
                    target_plan = plan_by_school_batch.get((ps["school_id"], 3))
                    if rem > 0 and target_plan is not None:
                        target_state = state_by_key[(target_plan["id"], None)]
                        ps["transferred_out"] += rem
                        ps["remaining_quota"] = 0
                        target_state["transferred_in"] += rem
                        target_state["remaining_quota"] += rem
                        transfers.append(
                            {
                                "school_id": ps["school_id"],
                                "from_batch": 1,
                                "to_batch": 3,
                                "from_plan_id": ps["plan_id"],
                                "to_plan_id": target_plan["id"],
                                "from_junior_id": None,
                                "amount": rem,
                                "note": "第一批剩余转入第三批",
                            }
                        )
                    ps["rolled_over"] = True
        else:
            max_vol = 3 if batch == 2 else 6
            for b_idx in range(1, len(band_lines) + 1):
                for vol_order in range(1, max_vol + 1):
                    pool: dict[tuple[int, int | None], list[tuple[dict[str, Any], dict[str, Any]]]] = defaultdict(list)
                    for v in vols_by_batch.get(batch, []):
                        if v["vol_order"] != vol_order:
                            continue
                        cand = cands_by_id[v["candidate_id"]]
                        if cand["id"] in admitted_cands:
                            continue
                        if _band_index(cand["total_score"], band_lines) != b_idx:
                            continue
                        plan = plan_by_school_batch.get((v["target_school_id"], batch))
                        if plan is None:
                            continue
                        ctrl = plan["control_line"] if plan["control_line"] is not None else l_line
                        if cand["total_score"] < ctrl:
                            log_event(
                                candidate_id=cand["id"],
                                batch=batch,
                                band_index=b_idx,
                                vol_order=vol_order,
                                target_school_id=plan["school_id"],
                                plan_id=plan["id"],
                                action="SKIP",
                                reason_code="BELOW_CONTROL_LINE",
                                reason_detail="低于计划控制线",
                                remaining_before=None,
                                remaining_after=None,
                            )
                            continue
                        key = (plan["id"], cand["junior_id"] if batch == 2 else None)
                        if key not in state_by_key:
                            log_event(
                                candidate_id=cand["id"],
                                batch=batch,
                                band_index=b_idx,
                                vol_order=vol_order,
                                target_school_id=plan["school_id"],
                                plan_id=plan["id"],
                                action="SKIP",
                                reason_code="NOT_IN_POOL",
                                reason_detail="所属初中无该校名额分配指标",
                                remaining_before=0,
                                remaining_after=0,
                            )
                            continue
                        pool[key].append((cand, plan))

                    for key in sorted(pool, key=lambda k: (k[0], k[1] or 0)):
                        state = state_by_key[key]
                        entries = sorted(
                            pool[key],
                            key=lambda item: (-item[0]["total_score"], item[0]["tie_rank"]),
                        )
                        for cand, plan in entries:
                            if cand["id"] in admitted_cands:
                                continue
                            if state["remaining_quota"] > 0:
                                admit_cand(cand, plan, state, vol_order, b_idx)
                            else:
                                log_event(
                                    candidate_id=cand["id"],
                                    batch=batch,
                                    band_index=b_idx,
                                    vol_order=vol_order,
                                    target_school_id=plan["school_id"],
                                    plan_id=plan["id"],
                                    action="SKIP",
                                    reason_code="QUOTA_FULL",
                                    reason_detail=f"第{batch}批名额已满",
                                    remaining_before=0,
                                    remaining_after=0,
                                )

            if batch == 2:
                for ps in plan_states:
                    if ps["batch"] == 2 and not ps["rolled_over"]:
                        rem = ps["remaining_quota"]
                        target_plan = plan_by_school_batch.get((ps["school_id"], 3))
                        if rem > 0 and target_plan is not None:
                            target_state = state_by_key[(target_plan["id"], None)]
                            ps["transferred_out"] += rem
                            ps["remaining_quota"] = 0
                            target_state["transferred_in"] += rem
                            target_state["remaining_quota"] += rem
                            transfers.append(
                                {
                                    "school_id": ps["school_id"],
                                    "from_batch": 2,
                                    "to_batch": 3,
                                    "from_plan_id": ps["plan_id"],
                                    "to_plan_id": target_plan["id"],
                                    "from_junior_id": ps["junior_id"],
                                    "amount": rem,
                                    "note": "第二批初中剩余转入第三批",
                                }
                            )
                        ps["rolled_over"] = True

        executed_batches.append(batch)

    return EngineOutput(
        resolved_rule_params=resolved_rules,
        executed_batches=executed_batches,
        plan_states=plan_states,
        admissions=admissions,
        admission_logs=logs,
        transfer_logs=transfers,
        invariants_passed=True,
    )
