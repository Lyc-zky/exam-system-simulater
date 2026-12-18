"""引擎包入口。"""

from .bands import build_gradient_bands, calc_auto_g1, band_of, BATCH_VOL_LIMIT
from .validation import validate_data, ValidationError, reject_issues
from .runner import run_full, run_batches, resolve_rule_params, Sim
from .stats import plan_statistics, school_statistics, junior_statistics, NO_ADMISSION

__all__ = [
    'build_gradient_bands', 'calc_auto_g1', 'band_of', 'BATCH_VOL_LIMIT',
    'validate_data', 'ValidationError', 'reject_issues',
    'run_full', 'run_batches', 'resolve_rule_params', 'Sim',
    'plan_statistics', 'school_statistics', 'junior_statistics', 'NO_ADMISSION',
]
