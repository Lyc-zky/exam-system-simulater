# -*- coding: utf-8 -*-
"""pytest 公共夹具：仓库根目录加入 sys.path，并提供 golden 目录。"""
import os
import sys

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(TESTS_DIR))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

GOLDEN_DIR = os.path.join(TESTS_DIR, 'golden')
