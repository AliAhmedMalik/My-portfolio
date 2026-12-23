# Testing

## Results

| Suite | What it covers | Result |
|---|---|---|
| Backend, 113 tests | Scoring, workflow, permissions, data integrity, risk, prediction, reports | All pass |
| Browser workflow, 30 steps | The full process in the real interface with six accounts | All pass |
| Page check | Every page at desktop and phone width: script errors, failed requests, sideways overflow | No problems |

## Backend

Each group needs an empty test database: `supplier360_test`, `supplier360_test2`, `supplier360_test3` and `supplier360_test4`, owned by `supplier360`. From `backend`, with `requirements-dev.txt` installed:

```bash
PYTHON=../.venv/bin/python ./run_tests.sh
```

| File | Examples |
|---|---|
| `test_scoring.py` | The 35/35/30 formula, weights that do not total 100%, band limits, criteria that do not apply |
| `test_access.py` | Each role's limits, other institutions' records, supplier sees only its own published results, account lock, sessions |
| `test_workflow.py` | Registration to correction; locked scores; no approval of own work; required explanations |
| `test_demo_and_intelligence.py` | Dashboard totals recalculated independently, risk points, prediction, findings, demo labels |
| `test_reports.py` | All reports in every format, filters, spreadsheet formula injection |

## Browser

This creates records, so use a **test** database with demo data. It needs Node.js and the `playwright` package:

```bash
BASE_URL=http://localhost:8000 node e2e/workflow.cjs
```

## Faults found by testing and corrected

- The dashboard's delivery, quality and compliance averages covered only the top-ranked suppliers. They now cover all, and a test protects this.
- A finding that had been reviewed could reappear as new.
- Generous scoring was hidden when the records already suggested the top rating.

## Not tested

- The Docker files: no Docker engine was available where the system was built.
- A real mail server, and a live AI service. Both were tested with stand-ins only.
- Many simultaneous users, large data volumes, and independent security testing.
- Use by real procurement staff. Plan a usability study and a pilot.
- A full accessibility audit with screen-reader users.
