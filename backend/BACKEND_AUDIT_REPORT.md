# Swiggy Campus Pantry Backend Audit Report

**Audit date:** 11 December 2026 (replaces the 8 December 2026 audit)

**Scope:** `backend/` at commit `7c617cc` on `main`, the CI workflows, Docker Compose and the
frontend API services. Every claim below was checked against the code or a command run on
this date.

## A. Executive summary

The backend is feature-complete for the prototype and connected to the frontend:

- **99 API operations** are registered under `/api/v1` (OpenAPI generated from `app.main`).
- **271 tests pass, 1 skipped**, locally and in GitHub Actions on PostgreSQL 18. The frontend
  has its own CI job (166 Vitest tests and the build) and 4 Playwright specs that run against
  the real API.
- The Alembic chain applies cleanly to an empty database and has a **single head**
  (`a7c3e91d2b40`).
- The full student journey works through the API: register, verify (ID card, with admin
  review; email OTP is an optional first step), scan a pantry QR, browse, order, pay (demo),
  get a receipt, pick up at the counter, or cancel with an automatic refund.
- `docker compose up` starts PostgreSQL, the API and the built frontend.

What remains is small cleanup (section J) and production-only work: a real payment provider,
refresh tokens and an audit-log viewer.

## B. Architecture

```text
backend/
  app/
    core/       config.py (validated settings), security.py (bcrypt + JWT),
                deps.py (auth, role, verified-student and university-scope guards), rate_limit.py
    database/   base.py, connection.py
    models/     28 SQLAlchemy models
    routers/    17 routers: auth, students, universities, admin, admin_access, notifications,
                analytics, payments, refunds, pantries, products, inventory, alerts, suppliers,
                offers, orders, pantry_staff
    schemas/    Pydantic request/response models
    services/   22 services (verification, OCR, inventory, orders, payments, refunds, receipts, pickup, ...)
    workers/    reservation_worker.py: reservation expiry + scheduled stock-alert checks
                (started by the app lifespan when RUN_RESERVATION_WORKER=true)
    main.py
  alembic/versions/   migration chain, single head
  scripts/            seed_demo.py, seed_verification.py (development/test only), make_test_id_card.py
  tests/              19 test modules
  Dockerfile
  FRONTEND_INTEGRATION.md   auth/verification/admin contract for the frontend
docker-compose.yml          PostgreSQL + API + nginx frontend
.github/workflows/          backend-tests.yml (PostgreSQL 18 + Tesseract), frontend-tests.yml
```

- Stack: FastAPI, SQLAlchemy 2, Alembic, PostgreSQL (`psycopg`), pydantic-settings, PyJWT,
  bcrypt, APScheduler, pytesseract + Pillow + rapidfuzz (ID cards), qrcode.
- All 17 dependencies are pinned to exact versions in `requirements.txt`.
- Settings refuse unsafe combinations at startup: `EMAIL_DEBUG` outside development/test,
  demo payments in production, SMTP without TLS in production.
- `/health` runs `SELECT 1` and returns 503 when the database is unreachable.
- No lint or type-check step yet.

## C. Module-wise status

`COMPLETE` = working, covered by tests, and exposed through the API; `PARTIALLY COMPLETE` =
useful but missing a production piece.

| # | Module | Status | Evidence | Remaining |
|---|---|---|---|---|
| 1 | Authentication and authorization | **COMPLETE** | `deps.py`: user reloaded from DB on every request, role guards, verified-student guard, pantry scope for managers/attendants, university scope for admins. | — |
| 2 | Registration and login | **COMPLETE** | Role forced to `student`; timing-safe login; rate limits per IP and per account (`rate_limit.py`, `test_rate_limit.py`). | — |
| 3 | JWT refresh and logout | **PARTIALLY COMPLETE** | 60-minute access tokens with issuer/audience/expiry checks; frontend keeps them in memory only. | No refresh token or revocation. |
| 4 | Student management | **COMPLETE** | `GET /students/status`, verification expiry, attempt counters. | — |
| 5 | Universities, hostels, admin scope | **PARTIALLY COMPLETE** | Public `GET /universities`; `/admin/university-assignments` assigns admins to universities. | Universities and hostels are created by seed scripts only. |
| 6 | Email OTP | **COMPLETE** | Hashed codes, expiry, resend cooldown, account lockout, SMTP with 503 on failure, dev-only `dev_otp`. Optional first step: it does not unlock shopping. | — |
| 7 | ID card verification | **COMPLETE** | Image validation and re-encoding, OCR, registry match (roll, fuzzy name, course end), 5 attempts, last attempt goes to an admin. **Required to shop.** | — |
| 8 | Admin verification review | **COMPLETE** | `/admin/verifications/*` limited to the admin's universities (other campuses get 404); photo `no-store`, deleted after the decision. | — |
| 9 | Pantry management | **COMPLETE** | `/admin/pantries` CRUD, hostel/university consistency. | — |
| 10 | Pantry QR | **COMPLETE** | Scan, PNG poster, admin-only rotation; student responses omit the QR secret. | — |
| 11 | Product catalogue | **COMPLETE** | Products, categories, sellable-stock catalogue. | — |
| 12 | Pantry inventory | **COMPLETE** | Stock-in, manual adjust, reconcile, batches, movement ledger; managers scoped to their pantries. | — |
| 13 | Reservations and replenishment | **COMPLETE** | Row-locked reservations released by the worker; suppliers and restock orders with receive. | — |
| 14 | Expiry and low-stock alerts | **COMPLETE** | `/admin/alerts`, restock recommendations, "notify staff", and a scheduled check in the worker (`test_stock_alerts.py`). | — |
| 15 | Orders and history | **COMPLETE** | ID-card-verified students only; pantry must be in the student's university; idempotency key; only non-expired stock is reserved. | — |
| 16 | Pricing and offers | **COMPLETE** | Server-side prices; promo codes validated (`/offers/validate`) and applied at order time. | Tax fixed at zero by design. |
| 17 | Payment initiation | **PARTIALLY COMPLETE** | Demo payment (`DEMO_PAYMENTS_ENABLED`, refused in production); pending payment for a provider. | No real provider (Razorpay etc.). |
| 18 | Payment webhook | **COMPLETE** | HMAC signature, event-id idempotency, state checks. | — |
| 19 | Cancellation and refunds | **COMPLETE** | Student and staff cancel release stock and void the receipt; paid orders are refunded (demo); `/admin/refunds` lists stuck refunds and retries them. | Cancel paths should call `void_receipt` (cleanup, section J). |
| 20 | Digital receipts | **COMPLETE** | Issued with the payment; QR for the owner only; void on cancel/refund. | — |
| 21 | Attendant pickup | **COMPLETE** | Queue, lookup, ready, pickup with row locks; one-time redemption; pantry assignment checks. | — |
| 22 | Admin management | **COMPLETE** | Pantries, products, inventory, suppliers, offers, bundles, pantry staff, admin university access. | — |
| 23 | Analytics | **COMPLETE** | 7 reports under `/admin/analytics`, limited to the admin's universities. | — |
| 24 | Audit logs | **PARTIALLY COMPLETE** | `log_action` across auth, verification, admin, inventory, catalogue, orders, pickup. | No API to read the audit log. |

## D. API inventory (99 operations)

| Area | Operations | Who |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | public / signed in |
| Universities | `GET /universities` | public |
| Student verification | `GET /students/status`, `POST /students/verify/email/request`, `POST /students/verify/email/confirm`, `POST /students/verify/id-card` | student |
| Admin verification | `GET /admin/verifications/pending`, `GET .../{id}/document`, `POST .../{id}/approve`, `POST .../{id}/reject` | admin (own universities) |
| Admin access | `GET /admin/university-assignments`, `PUT` / `DELETE .../{university_id}/admins/{user_id}` | admin |
| Notifications | `GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all` | signed in |
| Pantries (student) | `GET /pantries`, `POST /pantries/scan`, `GET /pantries/{id}`, `/products`, `/offers`, `/bundles`, `POST /offers/validate`, `GET /products/categories` | ID-card-verified student |
| Orders (student) | `POST /orders`, `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/pay`, `POST /orders/{id}/cancel`, `GET /orders/{id}/receipt` | ID-card-verified student |
| Payments and refunds | `POST /payments/`, `POST /payments/webhook`, `GET /admin/refunds`, `POST /admin/refunds/{order_id}/retry` | student / provider (signed) / admin |
| Staff counter | `GET /admin/orders`, `GET /admin/orders/{id}`, `POST /admin/orders/lookup`, `/{id}/ready`, `/{id}/cancel`, `/pickup` | attendant, manager, admin (pantry-scoped) |
| Inventory | 10 operations under `/admin/inventory` | manager (scoped), admin |
| Admin catalogue | `/admin/pantries`, `/admin/products`, `/admin/offers`, `/admin/bundles`, `/admin/suppliers`, `/admin/replenishment-orders`, `/admin/alerts`, `/admin/pantry-staff` | admin |
| Analytics | 7 under `/admin/analytics` | admin (own universities) |
| Misc | `GET /`, `GET /health` | public |

Request/response examples: `backend/FRONTEND_INTEGRATION.md` (auth, verification, admin
review) and `BACKEND2_GUIDE.md` (pantries, catalogue, inventory, orders).

## E. Database and migrations

- 28 models, all imported by `app/models/__init__.py` for Alembic metadata.
- Single head `a7c3e91d2b40`; CI runs `alembic upgrade head` on an empty PostgreSQL 18
  database on every push.
- New since the last audit: refunds, admin university assignments, and a data migration that
  marks the seeded demo students as ID-card verified.
- Campus consistency (student ↔ pantry university, hostel ↔ university) is enforced in
  service code, not by composite foreign keys.

## F. Tests

| Run | Result |
|---|---|
| `python -m pytest -q` (local, PostgreSQL 18) | **271 passed, 1 skipped** in 77 s |
| GitHub Actions: `backend-tests.yml`, `frontend-tests.yml` | green on `main` |
| Skipped | `test_notifications_analytics.py:541` needs `TEST_POSTGRES_URL` (isolated DB) |

Test modules: `test_admin_access`, `test_admin_refunds`, `test_api`, `test_auth`,
`test_backend2`, `test_email_verification`, `test_health`, `test_id_verification`,
`test_notifications_analytics`, `test_order_service`, `test_pantry_staff`,
`test_pickup_receipts`, `test_rate_limit`, `test_seed_guard`, `test_shopping_needs_id_card`,
`test_stock_alerts`, `test_student_verification_api`, `test_verification_config`,
`test_webhook_security`.

Tests run inside a rolled-back transaction. The two concurrency tests in
`test_order_service.py` need real commits and delete their own rows afterwards.

## G. Security

### Controls in place

- bcrypt (with SHA-256 prehash) passwords; JWT with fixed algorithm, issuer, audience, expiry.
- Login and registration rate limits (per IP, and wrong passwords per account).
- User, role and active flag reloaded from the database on every request.
- Shopping requires a verified ID card; orders checked against the student's university;
  managers and attendants limited to their pantries; admins limited to their universities for
  verification and analytics (another campus's attempt returns 404).
- OTPs stored hashed, compared in constant time, shown in responses only in development.
- ID images: decoded and re-encoded, size and pixel limits, stored outside the web root with
  generated names, served to admins with `no-store`, deleted when no longer needed.
- Webhooks: HMAC signature and replay protection. Demo payments refused in production; seed
  scripts refuse to run outside development/test.
- Pickup redemption uses row locks so a receipt can be redeemed only once.

### Open items

1. No refresh tokens or token revocation; a stolen token works until it expires (60 min).
2. The rate limiter is in memory: it resets on restart and counts per server process.

## H. Frontend integration

Every backend feature used by the app is wired in API mode (`VITE_APP_MODE=api` in
`frontend/.env`): sign-up, email OTP, ID card upload, admin verification review, notifications,
pantries, catalogue, cart with promo check, orders, payment, receipts, cancellation, staff queue
and pickup, inventory, suppliers, restock, alerts, refunds, admin access and analytics. The token
stays in memory (`session.ts`). Not used by the app on purpose: `/payments/` and the webhook
(for a real provider), and `/health`.

## I. Changes since the 8 December audit

| Then | Now |
|---|---|
| No order cancellation or refunds | Student and staff cancel, automatic demo refunds, admin refund retry |
| No rate limiting | Per-IP and per-account limits on login and registration |
| `/health` static | Checks the database, 503 when it's down |
| Dependencies unpinned | All pinned |
| Verification queue visible to every admin | Limited to the admin's assigned universities; assignment API added |
| Duplicate document-review queue | Removed |
| Registration, verification, notifications not wired in the frontend | Wired, with Playwright tests against the real API |
| No frontend CI, no Docker | Both added |

## J. Remaining work

| Owner | Task | Priority |
|---|---|---|
| Backend 3 (orders) | Make both cancel paths call `receipt_service.void_receipt` instead of setting the status by hand | P2 |
| Frontend | Stub `ResizeObserver` in `src/test/setup.ts` (the analytics page test is flaky); test the Android app on a phone | P2 |
| Team | Full browser run in API mode before the demo | P1 |
| Any | Refresh tokens, audit-log viewer, university/hostel admin pages, real payment provider | P3 (production) |

## K. Completion estimate

`COMPLETE = 1`, `PARTIALLY COMPLETE = 0.25`, `NOT IMPLEMENTED = 0`, divided by 24 modules.

20 complete, 4 partial (3, 5, 17, 24): `(20 + 4 × 0.25) / 24 = 21 / 24` = **87.5%**
(83.3% on 8 December, 11.5% on 6 December). The four partial modules are production-only gaps;
for the prototype, the backend is complete.

### Commands run for this audit (from `backend/`)

```powershell
python -m pytest -q -p no:cacheprovider -rs
alembic heads
python -c "from app.main import app; print(sum(len(v) for v in app.openapi()['paths'].values()))"
```
