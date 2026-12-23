# Supplier360 Rwanda

A web application that evaluates supplier performance in public procurement from recorded evidence. It supports the research project *Development of an Intelligent Supplier Performance Evaluation System for Enhancing Value for Money in Public Procurement in Rwanda*.

![Dashboard with demo data](docs/screenshots/dashboard.png)

**What it is not.** The weights, criteria, rating rules, classifications and risk levels are this project's proposed framework. They are not official RPPA or Government of Rwanda procedures. The system is not connected to Umucyo, RPPA or any other government system. It never blacklists, sanctions, excludes or awards.

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Recharts |
| Backend | FastAPI (Python) |
| Database | PostgreSQL 16, with Alembic migrations |

## Install with Docker (easiest, also on Windows)

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/), then run these in the `supplier360` folder.

1. Copy `.env.example` to `.env`. Set `DB_PASSWORD` and `SECRET_KEY` in it.
2. Build and start:

   ```bash
   docker compose up --build -d
   ```

3. For a demonstration, load the invented demo data:

   ```bash
   docker compose exec app python -m app.cli demo
   ```

   For real use, create your administrator instead (choose one, on an empty system):

   ```bash
   docker compose exec app python -m app.cli create-admin you@example.com "Your Name"
   ```

4. Open <http://localhost:8000>. With demo data, the sign-in page has a button for each role. The shared demo password is `Demo-Rwanda-2028`.

## Install without Docker

You need Python 3.12 or later, Node.js 20 or later, and PostgreSQL 16.

1. Create the database:

   ```bash
   psql -U postgres -c "CREATE ROLE supplier360 LOGIN PASSWORD 'supplier360'" -c "CREATE DATABASE supplier360 OWNER supplier360"
   ```

   If you choose another password, put `DATABASE_URL` in `backend/.env`.

2. On Linux or macOS, set up and start everything. Leave out `--demo` for an empty system:

   ```bash
   ./start.sh --demo
   ```

   On Windows PowerShell, run these from the `supplier360` folder:

   ```powershell
   python -m venv .venv
   .venv\Scripts\pip install -r backend\requirements.txt
   cd frontend; npm ci; npm run build; cd ..\backend
   ..\.venv\Scripts\python -m alembic upgrade head
   ..\.venv\Scripts\python -m app.cli demo
   ..\.venv\Scripts\python -m uvicorn app.main:app --port 8000
   ```

For frontend development, run `npm run dev` in `frontend` while the backend runs on port 8000.

## Moving from demonstration to a pilot

1. Start with an **empty** database. Never add real records to a demo database.
2. Set `ENVIRONMENT=production`, `COOKIE_SECURE=true`, a random `SECRET_KEY` and the real `PUBLIC_URL`. The server refuses to start in production without a safe key and secure cookies.
3. Put it behind HTTPS with a reverse proxy such as Caddy or nginx. Set `FORWARDED_ALLOW_IPS` to the proxy's address so the audit trail records real client addresses.
4. Set up daily backups (below) and test a restore.
5. Have qualified people review the framework, the legal references in Settings, and personal data duties under Law No. 058/2021.
6. Arrange an independent security test before real supplier data is entered.

### Back up and restore

Uploaded files and the database belong together: back up both at the same time.

```bash
mkdir -p backups && docker compose exec -T db pg_dump -U supplier360 -Fc supplier360 > backups/db.dump && docker compose cp app:/data/uploads backups/uploads
```

Restore into a new, empty installation:

```bash
docker compose exec -T db pg_restore -U supplier360 -d supplier360 --clean --if-exists < backups/db.dump && docker compose cp backups/uploads/. app:/data/uploads
```

## Documentation

- [User guide](docs/USER_GUIDE.md): the workflow for each role
- [Methodology](docs/METHODOLOGY.md): every formula, threshold and limitation
- [Database](docs/DATABASE.md): schema, migrations and integrity rules
- [API](docs/API.md): endpoints and authentication
- [Testing](docs/TESTING.md): what is tested, results, and what is not

## Languages

English is complete. Menus and common labels also exist in Kinyarwanda and French; the rest falls back to English. A native speaker must review both before official use. Add entries in `frontend/src/lib/i18n.tsx`.
