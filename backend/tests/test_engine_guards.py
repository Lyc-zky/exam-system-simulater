# -*- coding: utf-8 -*-
"""成员 1：参数校验与续跑快照一致性（Issue #6 P1）。"""
import copy
import json
import os

import pytest

from backend.app.engine import ValidationError, run_batches, run_full
from backend.app.engine.runner import resolve_rule_params

GOLDEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'golden')


def load_small():
    with open(os.path.join(GOLDEN, 'small_dataset.json'), encoding='utf-8') as fh:
        return json.load(fh)


@pytest.mark.parametrize('raw,code', [
    ({'line_min': 'abc'}, 'INVALID_L'),
    ({'line_min': None}, 'INVALID_L'),
    ({'line_min': True}, 'INVALID_L'),
    ({'line_g1': 'abc'}, 'INVALID_G1'),
    ({'line_delta': 'abc'}, 'INVALID_DELTA'),
    ({'control_line_op': '='}, 'INVALID_OP'),
    ({'g1_mode': 'AUTO'}, 'INVALID_MODE'),
])
def test_resolve_rule_params_reports_validation_error(raw, code):
    ds = load_small()
    with pytest.raises(ValidationError) as ei:
        resolve_rule_params(ds, raw)
    assert code in {i['code'] for i in ei.value.issues}


def test_run_full_invalid_param_raises_validation_error():
    with pytest.raises(ValidationError) as ei:
        run_full(load_small(), {'line_min': 'abc'})
    assert 'INVALID_L' in {i['code'] for i in ei.value.issues}


def test_data_version_is_stable_and_content_sensitive():
    ds = load_small()
    a = run_full(copy.deepcopy(ds))
    b = run_full(copy.deepcopy(ds))
    assert isinstance(a['data_version'], str) and len(a['data_version']) == 64
    assert a['data_version'] == b['data_version']

    changed = copy.deepcopy(ds)
    changed['candidates'][0]['total_score'] -= 1
    assert run_full(changed)['data_version'] != a['data_version']


def test_resume_rejects_changed_snapshot():
    ds = load_small()
    r1 = run_batches(ds, None, target_batch=1)
    changed = copy.deepcopy(ds)
    changed['candidates'][0]['total_score'] -= 1
    with pytest.raises(ValidationError) as ei:
        run_batches(changed, None, target_batch=2, prev_state=r1)
    assert 'DATA_VERSION_MISMATCH' in {i['code'] for i in ei.value.issues}


def test_resume_same_snapshot_succeeds():
    ds = load_small()
    r1 = run_batches(ds, None, target_batch=1)
    r2 = run_batches(ds, None, target_batch=2, prev_state=r1)
    assert r2['completed_batch'] == 2
    assert r2['data_version'] == r1['data_version']
