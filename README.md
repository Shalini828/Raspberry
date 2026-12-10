# Swiggy Campus Pantry

Self-service pantries in university hostels. Students verify that they are enrolled, scan a
pantry's QR code, order snacks and essentials, pay, and collect the order at the counter with a
QR receipt. Pantry staff manage stock and pickups; admins manage pantries, products, offers,
suppliers, student verification and reports.

| Part | Tech | Folder |
|---|---|---|
| Web app | React 18, TypeScript, Vite, Tailwind, Zustand | `frontend/` |
| API | FastAPI, SQLAlchemy 2, Alembic, PostgreSQL | `backend/` |
| Android app | Capacitor 9 (wraps the web app) | `frontend/android/`, `frontend/capacitor.config.ts` |

## What it does

**Students**
- Sign up with their university and roll number.
- Get verified by uploading a photo of their student ID card. The card is read with OCR and
  checked against the university's records; unclear cards go to an admin. Only students with a
  verified ID card can order. Confirming the university email with a one-time code is an
  optional first step.
- Scan a pantry QR code, browse what is in stock, apply offers, order and pay.
- Get a QR receipt, follow the order status, cancel (with refund if paid), and see past orders.
- Receive notifications (verification result, order ready, order expired).

**Pantry staff** (attendant, pantry manager)
- Order queue for their own pantries: mark orders ready, scan the receipt QR at pickup.
- Managers: stock in, adjustments, stock counts, expiry write-offs, stock history,
  "Notify staff" about stock alerts, and the pantry QR poster (download as PNG).

**Admins**
- Pantries (with QR codes), products, offers and bundles, suppliers and restock orders.
- Low-stock and expiry alerts with restock suggestions. Alerts are also checked on a schedule
  (every `ALERT_CHECK_INTERVAL_MINUTES`, default 60) and sent to admins and that pantry's managers.
- Rotate a pantry's QR code (old printed posters stop working).
- Refunds needing attention (Orders page): cancelled paid orders whose refund failed, with Retry.
- University access (Settings page): share one of your universities with another admin, or
  remove one; every university keeps at least one admin.
- Student ID card review queue and sales/stock/verification reports, limited to the
  universities assigned to that admin.

## Run it locally

You need:
- **Python 3.14**
- **PostgreSQL 18**
- **Node.js 24**
- **Tesseract OCR**, for ID card reading. On Windows, install it from the
  [UB Mannheim build](https://github.com/UB-Mannheim/tesseract/wiki).

### 1. Backend (http://localhost:8000)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend\.env`:
- set `DB_PASSWORD` to your PostgreSQL password;
- replace `JWT_SECRET_KEY` and `PAYMENT_WEBHOOK_SECRET` with the random values from the
  commands written above them;
- set `TESSERACT_CMD` to where `tesseract.exe` is installed.

Then create the database and load the demo data:

```powershell
createdb -U postgres campus_pantry
alembic upgrade head
python scripts/seed_demo.py
python scripts/seed_verification.py
uvicorn app.main:app --reload --port 8000
```

Check that it is running: http://localhost:8000/health should say `"database": "ok"`.
Interactive API docs: http://localhost:8000/docs.

### 2. Frontend (http://localhost:5173)

In a second terminal:

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

`frontend/.env` chooses where the data comes from:

| `VITE_APP_MODE` | Data | Needs the backend? |
|---|---|---|
| `mock` (default) | Demo data stored in the browser | No |
| `api` | The real backend at `VITE_API_BASE_URL` | Yes |

Set `VITE_APP_MODE=api` to use the backend, then restart `npm run dev`.

### Demo accounts (API mode)

All demo accounts use the password `password123`. They are created by the seed scripts, which
only run when `APP_ENV` is `development` or `test`.

| Email | Role |
|---|---|
| `arjun.sharma@gbu.ac.in` | student, verified |
| `ananya.verma@gbu.ac.in` | student, waiting for verification |
| `rohan.mehta@gbu.ac.in` | student, rejected |
| `ramesh.pantry@campuspantry.demo` | attendant |
| `meera.manager@campuspantry.demo` | pantry manager |
| `kavya.ops@campuspantry.demo` | admin (all demo universities) |

To try ID card verification, register a new student with one of the free roll numbers in
`backend/scripts/seed_verification.py` (e.g. `GBU2026001`, name "Test Student") and upload a card
made with:

```powershell
python scripts/make_test_id_card.py "Test Student" GBU2026001 card.png
```

With `EMAIL_DEBUG=true` (development only), the email code is shown in the API response
instead of being emailed.

## Run with Docker

For a demo without installing Python, PostgreSQL or Tesseract. Needs Docker with Compose v2.

```sh
cp .env.docker.example .env       # in the repo root; replace every "replace-me" value
docker compose up --build
```

This starts PostgreSQL 16, the API (it runs `alembic upgrade head` on every start) and the web
app in API mode. Open http://localhost:8080; the API is at http://localhost:8000
(http://localhost:8000/health, http://localhost:8000/docs).

Demo data is not loaded automatically. Once the stack is up, run each seed script once (they
only run when `APP_ENV` is `development` or `test`, the default in `.env.docker.example`):

```sh
docker compose run --rm backend python scripts/seed_demo.py
docker compose run --rm backend python scripts/seed_verification.py
```

- The root `.env` is git-ignored. `docker-compose.yml` refuses to start if `DB_PASSWORD`,
  `JWT_SECRET_KEY` or `PAYMENT_WEBHOOK_SECRET` is missing.
- The database lives in the `pgdata` volume and uploaded ID cards in `id_uploads`. The database
  password is only applied when the volume is first created; `docker compose down -v` deletes
  both volumes (and all data).
- Ports come from `BACKEND_PORT`, `FRONTEND_PORT` and `DB_HOST_PORT` in `.env`. The API address
  is built into the web app, so after changing `BACKEND_PORT` or `FRONTEND_PORT` run
  `docker compose up --build`.
- This setup is for local development and demos only (demo payments and `EMAIL_DEBUG` are on).

## Tests

```powershell
cd backend
python -m pytest -q
```

```powershell
cd frontend
npm test
```

Backend tests run against the database in `backend/.env`; each test is rolled back, so your data
is not changed. GitHub Actions runs the backend tests (with PostgreSQL and Tesseract) on every
push to `main`, and the frontend tests and build whenever `frontend/` changes.

## Project layout

```text
backend/
  app/
    core/        settings, password hashing and JWT, role and scope checks, rate limits
    models/      database tables (SQLAlchemy)
    routers/     API endpoints, all under /api/v1
    schemas/     request and response shapes
    services/    business logic (verification, OCR, inventory, orders, payments, pickup, ...)
    workers/     background job that releases unpaid reservations
  alembic/       database migrations
  scripts/       demo data and test ID card generator
  tests/
frontend/
  src/
    pages/       student, attendant, admin and sign-in screens
    services/    API client (services/api/) and demo-mode services
      store/       app state (Zustand)
  android/       Capacitor Android project (`npm run cap:sync` from frontend/)
  capacitor.config.ts
```

## More documentation

- [`backend/FRONTEND_INTEGRATION.md`](backend/FRONTEND_INTEGRATION.md): sign-up, verification
  and admin review API, with real request and response examples.
- [`BACKEND2_GUIDE.md`](BACKEND2_GUIDE.md): pantries, catalogue, inventory and alerts API.
- [`backend/BACKEND_AUDIT_REPORT.md`](backend/BACKEND_AUDIT_REPORT.md): backend status and
  remaining work.
- [`CAPACITOR_READINESS.md`](CAPACITOR_READINESS.md): building the Android app.

## Security notes

- Never commit `.env` files or anything in `backend/private_uploads/`.
- Student ID card photos are kept only while an admin needs to review them, and are only served
  to admins of that student's university.
- `EMAIL_DEBUG` and demo payments (`DEMO_PAYMENTS_ENABLED`) are refused in production, and the
  seed scripts refuse to run outside development and test.
