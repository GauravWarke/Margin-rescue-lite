#!/usr/bin/env bash
set -euo pipefail
node tests/v3.mjs
for name in core.test regression quotes release smoke; do node tests/$name.mjs; done
node tests/eval.mjs | cmp - data/evaluation.json
node tests/scenarios.mjs | cmp - data/scenarios.json
echo '60 matching labels and 250 invoice scenarios matched stored results'
for name in service extraction provider; do python tests/$name.py; done
python bundle.py
node tests/waste.mjs
python build_worker.py
node tests/gateway.mjs
node tests/order.mjs
node tests/roadmap.mjs
node tests/v2.mjs
