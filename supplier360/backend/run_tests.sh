#!/usr/bin/env bash
# Runs the test files in parallel. Each needs its own empty database: supplier360_test, supplier360_test2, _test3, _test4.
set -u
cd "$(dirname "$0")"
PY=${PYTHON:-python}
BASE=${TEST_DATABASE_BASE:-postgresql+psycopg://supplier360:supplier360@localhost:5432/supplier360_test}
OUT=$(mktemp -d); pids=()
run() { TEST_DATABASE_URL="$BASE$1" "$PY" -m pytest -q -p no:cacheprovider "${@:2}" >"$OUT/db${1:-1}.log" 2>&1 & pids+=($!); }
run "" tests/test_workflow.py tests/test_scoring.py
run 2 tests/test_access.py
run 3 tests/test_demo_and_intelligence.py
run 4 tests/test_reports.py
status=0
for p in "${pids[@]}"; do wait "$p" || status=1; done
tail -n 40 "$OUT"/*.log
exit $status
