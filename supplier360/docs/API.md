# API

The running server has interactive documentation at `/api/docs`. The same description is in [openapi.json](openapi.json). All paths start with `/api`.

## Authentication

The browser uses an `httpOnly`, `SameSite=Strict` cookie. Requests that change data must also send the header `X-Requested-With`. Other programs can use a token:

```bash
curl -X POST http://localhost:8000/api/auth/token -d "username=auditor@example.com" -d "password=YOUR_PASSWORD"
```

Send it as `Authorization: Bearer TOKEN`. A token ends after 8 hours, at sign-out, or when the password changes.

## Errors

`{"detail": "message"}`, or `{"detail": {"message": "...", "problems": ["..."]}}` when several things need fixing. 401 means not signed in, 403 not allowed, 404 not found (also for records of another institution), 409 a conflict with the current state, 422 invalid input.

## Endpoints

### Authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Sign in and receive a session cookie |
| POST | `/api/auth/token` | Sign in with a form and receive a bearer token for API clients |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Me |
| PATCH | `/api/auth/me` | Preferences |
| POST | `/api/auth/change-password` | Change Password |

### Administration

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/users` | List Users |
| POST | `/api/users` | Create an account and return its one-time temporary password |
| PATCH | `/api/users/{user_id}` | Update User |
| POST | `/api/users/{user_id}/reset-password` | Issue a new one-time temporary password and unlock the account |
| GET | `/api/roles` | Roles |
| PUT | `/api/roles/{code}/permissions` | Set Permissions |
| GET | `/api/entities` | Entities |
| POST | `/api/entities` | Create Entity |
| PUT | `/api/entities/{entity_id}` | Update Entity |
| GET | `/api/periods` | Periods |
| POST | `/api/periods` | Create Period |
| GET | `/api/criteria` | Criteria |
| POST | `/api/criteria` | Create Criterion |
| PUT | `/api/criteria/{criterion_id}` | Update Criterion |
| GET | `/api/settings` | Read Settings |
| PUT | `/api/settings/{key}` | Write Setting |
| POST | `/api/settings/run-checks` | Run the alert scan and refresh insights now |

### Suppliers

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/suppliers` | List Suppliers |
| POST | `/api/suppliers` | Create Supplier |
| GET | `/api/suppliers/{supplier_id}` | Get Supplier |
| PUT | `/api/suppliers/{supplier_id}` | Update Supplier |
| POST | `/api/suppliers/{supplier_id}/status` | Activate or deactivate a supplier record, with a reason |
| GET | `/api/suppliers/{supplier_id}/scorecard` | Get Scorecard |
| GET | `/api/suppliers/{supplier_id}/scorecard.pdf` | Scorecard Pdf |

### Contracts and deliveries

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/contracts` | List Contracts |
| POST | `/api/contracts` | Create Contract |
| GET | `/api/staff` | Active staff that can be assigned to a contract or evaluation |
| GET | `/api/contracts/{contract_id}` | Get Contract |
| PATCH | `/api/contracts/{contract_id}` | Update Contract |
| POST | `/api/contracts/{contract_id}/purchase-orders` | Add Po |
| POST | `/api/contracts/{contract_id}/milestones` | Add Milestone |
| POST | `/api/milestones/{milestone_id}/complete` | Verify that a milestone or obligation was met |
| POST | `/api/contracts/{contract_id}/amendments` | Add Amendment |
| POST | `/api/contracts/{contract_id}/breaches` | Add Breach |
| POST | `/api/breaches/{breach_id}/resolve` | Resolve Breach |
| POST | `/api/contracts/{contract_id}/deliveries` | Add Delivery |
| POST | `/api/deliveries/{delivery_id}/receive` | Record the arrival of a planned delivery, or correct it |
| POST | `/api/deliveries/{delivery_id}/inspections` | Inspect |
| POST | `/api/contracts/{contract_id}/quality` | Add Quality |
| POST | `/api/contracts/{contract_id}/compliance` | Add Compliance |
| POST | `/api/contracts/{contract_id}/costs` | Add Cost |

### Evaluations

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/evaluations` | List Evaluations |
| POST | `/api/evaluations` | Open one evaluation per evaluator for a contract and period |
| GET | `/api/evaluations/{evaluation_id}` | Get Evaluation |
| PUT | `/api/evaluations/{evaluation_id}` | Save a draft |
| POST | `/api/evaluations/{evaluation_id}/preview` | Calculate the score of unsaved ratings |
| POST | `/api/evaluations/{evaluation_id}/submit` | Submit |
| POST | `/api/evaluations/{evaluation_id}/approve` | Approve |
| POST | `/api/evaluations/{evaluation_id}/return` | Send a submitted evaluation back to the evaluator |
| POST | `/api/evaluations/{evaluation_id}/publish` | Show an approved evaluation to the supplier |
| POST | `/api/evaluations/{evaluation_id}/correct` | Open a new version of an approved evaluation |

### Documents

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/documents` | List Documents |
| POST | `/api/documents` | Upload a PDF, image, DOCX or XLSX file |
| GET | `/api/documents/{document_id}/download` | Download |

### Corrective actions and supplier messages

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/corrective-actions` | Actions |
| POST | `/api/corrective-actions` | Create Action |
| POST | `/api/corrective-actions/{action_id}/close` | Close Action |
| GET | `/api/disputes` | Disputes |
| POST | `/api/disputes/{dispute_id}/reply` | Reply |

### Supplier portal

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/portal/overview` | Overview |
| GET | `/api/portal/evaluations/{evaluation_id}` | A published evaluation, without evaluator identity or internal comments |
| PUT | `/api/portal/profile` | Update Profile |
| POST | `/api/portal/actions/{action_id}/respond` | Respond |
| POST | `/api/portal/messages` | Send feedback, a clarification request, a dispute or a complaint |

### Reference data

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/meta` | Meta |
| GET | `/api/public-info` | Shown on the sign-in page |
| GET | `/api/health` | Health |

### Analytics

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/dashboard` | Dashboard |
| GET | `/api/ranking` | Ranked suppliers with the rule used |
| GET | `/api/compare` | Compare two to four suppliers over periods they share |
| GET | `/api/value-for-money` | Vfm |

### Insights

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/insights` | List Insights |
| GET | `/api/insights/overview` | Risk level and delay probability for every supplier, with a check of past predictions |
| GET | `/api/insights/scoring-consistency` | Consistency |
| POST | `/api/insights/{insight_id}/review` | Record the human decision on a finding |
| POST | `/api/insights/narrative/{supplier_id}` | Language-model narrative; needs an API key on the server |

### Reports

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/reports` | Report List |
| GET | `/api/reports/{key}` | Preview a report, or export it as pdf, xlsx or csv |

### Notifications

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/notifications` | Notifications |
| POST | `/api/notifications/read` | Mark one notification, or all of them, as read |

### Audit

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/audit` | Audit Log |
| GET | `/api/audit/verify` | Recalculate the hash chain and report the first break |
