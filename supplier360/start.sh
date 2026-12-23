#!/usr/bin/env bash
# Sets up and starts Supplier360 without Docker (Linux or macOS). PostgreSQL must already be running.
set -euo pipefail
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r backend/requirements.txt
(cd frontend && { [ -d node_modules ] || npm ci; } && npm run build)
cd backend
PY=../.venv/bin/python
$PY -m alembic upgrade head
$PY -m app.cli init
[ "${1:-}" = "--demo" ] && { $PY -m app.cli demo || true; }
echo "Open http://localhost:8000"
exec $PY -m uvicorn app.main:app --port 8000
