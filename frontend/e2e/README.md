# End-to-end browser tests (Playwright)

These specs drive the real React app in Google Chrome against a **real local FastAPI
backend and Postgres database**. Nothing is mocked; payments use the backend's demo
payment mode (`DEMO_PAYMENTS_ENABLED=true`), so no money moves.

| Spec | Covers |
| --- | --- |
| `admin-catalogue.spec.ts` | Admin: pantries list, edit and create a pantry; create a product; inventory filter, "Adjust stock" (damaged −1 with note) and "Restock +20"; create a supplier; publish a promo offer |
| `manager-scope.spec.ts` | Pantry manager (Meera): only her pantry in the inventory filter and pantries page; "Notify staff" for her pantry |
| `student-signup.spec.ts` | New `@gbu.ac.in` student registers, confirms the email code; a second student uploads an ID card, the admin approves it in the verification queue, shopping unlocks |
| `order-lifecycle.spec.ts` | Student buys from Vivekananda Hostel Pantry with the demo payment and gets a QR receipt; the attendant verifies it, marks it ready and hands it over; the student sees "Collected". A second test pays then cancels (refunded, QR withdrawn). A third checks the seeded demo student can open the shop |

Every test creates its own data with a unique suffix, so the suite can be rerun against
the same database without a reset. (Each run collects one "Kurkure Masala Munch" from
Vivekananda Hostel Pantry; the seed has 33, so reset the database with `setup-backend.sh`
after about 30 reruns.)

## Prerequisites

- Node dependencies installed (`npm install` in `frontend/`). Playwright uses the installed
  **Google Chrome** (`channel: 'chrome'`), so no Playwright browser download is needed
  (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install` is fine).
- Postgres running, and the backend's Python environment (all of `backend/requirements.txt`).
- Run it during pantry opening hours: orders are only accepted while Vivekananda Hostel
  Pantry is open (7:00 AM – 2:30 AM, Asia/Kolkata).

## 1. Start the backend (fresh database + demo data)

`e2e/setup-backend.sh` drops and recreates the `e2e_playwright` database, runs
`alembic upgrade head`, `scripts/seed_demo.py`, `scripts/seed_verification.py` and then starts
uvicorn on port 8003 in the foreground (Ctrl-C stops it). It contains no secrets: pass your own
database credentials and a JWT secret in the environment.

```bash
export DB_HOST=127.0.0.1 DB_PORT=5432 DB_USER=postgres DB_PASSWORD='<your db password>'
export JWT_SECRET_KEY='<any long random string>'
export PYTHON=/path/to/backend/.venv/bin/python   # default: python
export PSQL=/path/to/psql                          # default: psql
frontend/e2e/setup-backend.sh
```

It sets, for the backend process only: `APP_ENV=development`, `DB_NAME=e2e_playwright`,
`DEMO_PAYMENTS_ENABLED=true`, `EMAIL_DEBUG=true` (the email-code response includes `dev_otp`,
which the page shows as "Development code"), `CORS_ORIGINS` for `http://127.0.0.1:5175`, and
`RATE_LIMIT_ENABLED=false` (the suite signs in many times per minute from one IP).
Options: `E2E_DB_NAME`, `E2E_API_PORT` (8003), `E2E_WEB_PORT` (5175), and `E2E_SKIP_RESET=1`
to keep the existing database and only start the API.

The equivalent manual steps, from `backend/`:

```bash
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres \
  -c "DROP DATABASE IF EXISTS e2e_playwright" -c "CREATE DATABASE e2e_playwright"
export APP_ENV=development DB_NAME=e2e_playwright DEMO_PAYMENTS_ENABLED=true EMAIL_DEBUG=true \
  RATE_LIMIT_ENABLED=false CORS_ORIGINS='["http://127.0.0.1:5175","http://localhost:5175"]'
python -m alembic upgrade head
python scripts/seed_demo.py
python scripts/seed_verification.py
python -m uvicorn app.main:app --host 127.0.0.1 --port 8003
```

## 2. Run the suite

```bash
cd frontend
npm run test:e2e            # = npx playwright test
npx playwright test e2e/order-lifecycle.spec.ts   # one file
npx playwright show-report  # HTML report (playwright-report/)
```

Playwright starts the Vite dev server itself (`webServer` in `playwright.config.ts`) on
`http://127.0.0.1:5175` with `VITE_APP_MODE=api` and
`VITE_API_BASE_URL=http://127.0.0.1:8003/api/v1`, or reuses one already running there.
A global setup checks `GET /health` on the API first and stops with a clear message if the
backend is not running. Override ports with `E2E_API_PORT`, `E2E_WEB_PORT` or `E2E_API_BASE_URL`.

Tests run serially (one worker) because they share the database. Failed tests keep a trace,
screenshot and error context under `test-results/`.

## Accounts used

Local demo data only (password `password123`, printed by the seed scripts):
admin `kavya.ops@campuspantry.demo`, pantry manager `meera.manager@campuspantry.demo` and
attendant `ramesh.pantry@campuspantry.demo` (both assigned to Vivekananda Hostel Pantry),
seeded student `arjun.sharma@gbu.ac.in`. New students are registered per test.

## How some steps work

- **Email code**: the test reads `dev_otp` from the `POST /students/verify/email/request`
  response and checks the page shows the same "Development code".
- **Shopping students**: `createShoppingStudent()` in `support.ts` registers a GBU / Swami
  Vivekananda Hostel student through the public API, uploads a blank ID-card image (no readable
  text, so the backend always sends it to manual review) and approves it as the admin.
  `student-signup.spec.ts` drives this same path through the UI.
- **Receipt QR**: in API mode the attendant screen accepts only the QR text
  (`SCP-RECEIPT:…`), not the receipt number. The test reads the QR text from the
  `GET /orders/{id}/receipt` response the student's page loaded (the same value the QR encodes)
  and types it into "Manual Receipt / Order Code", as an attendant would when the camera is
  unavailable.

## Known app issues found by the suite

1. **The SKU typed in "Add Product" is discarded.** The backend has no SKU field; the product
   table shows `P-<product id>` instead (likewise for seeded products).
