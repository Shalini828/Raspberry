# Swiggy Campus Pantry Backend Audit Report

**Audit date:** 6 December 2026

**Scope:** Current working tree under `backend/`, `BACKEND_INTEGRATION.md`, and the frontend service/API contracts. Read-only audit; this report is the only intentional artifact created for this audit.

## A. Executive summary

The backend is an early implementation foundation, not a frontend-integration-ready API. It has a FastAPI application, SQLAlchemy models, a three-revision PostgreSQL Alembic chain, working-looking registration/login/current-user/university-list/student-status route code, and an order service that reserves inventory transactionally. The present application registers only five versioned business routes. There are no active pantry, catalogue, inventory, order, payment, receipt, attendant, or admin routers.

Several model/schema areas are scaffolding only. Email OTP and document verification have database models and settings but no route or service flow. Payment and receipt tables/schemas exist without creation, provider/webhook, refund, or redemption code. The reservation expiry service and a standalone APScheduler worker exist, but the worker is not started by the FastAPI app and has no deployment/startup integration. The low-stock alert module cannot be imported as written because it imports two modules that are absent from the repository.

**Major blockers:**

- The backend test suite cannot be meaningfully run without valid PostgreSQL credentials. The working tree has no `backend/.env`; placeholder credentials were rejected by the PostgreSQL server at `127.0.0.1:5432`.
- Application import/OpenAPI generation is blocked in this environment by missing `bcrypt`, although it is listed in `requirements.txt`.
- The frontend API client is not used by the frontend services/store. Setting `VITE_APP_MODE=api` changes a displayed config value but does not switch the application from mock data to the backend.
- Core API modules are absent: verification submission/review, pantry/catalogue/inventory, orders, payments, receipt redemption, admin, analytics, and operational history.
- The implemented order service does not enforce that the student and pantry belong to the same university. No order route currently exposes it, but this must be enforced before integration.

No live database state or migration state was changed. Alembic successfully generated the full SQL for the linear migration chain in offline mode; this does not prove that the migrations apply cleanly to a configured database.

## B. Backend architecture

### Current structure

```text
backend/
  app/
    core/       config.py, security.py, deps.py
    database/   base.py, connection.py
    models/     SQLAlchemy domain models; alert_service.py is also here
    routers/    auth.py, students.py, universities.py
    schemas/    Pydantic request/response models
    services/   order_service.py, reservation_service.py, audit.py
    workers/    reservation_worker.py
    main.py     FastAPI app and router registration
  alembic/versions/  three sequential migration revisions
  tests/       test_order_service.py
  test_db.py   standalone database connectivity probe, also pytest-discovered
  requirements.txt
  .env.example
  alembic.ini
```

### Frameworks and configuration

- FastAPI; SQLAlchemy ORM; Pydantic v2 and `pydantic-settings`; PostgreSQL through `psycopg`; Alembic migrations; PyJWT and bcrypt; APScheduler for reservation expiry.
- Configuration is loaded at module import from environment variables and `.env` relative to the process working directory. `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET_KEY` are required. `backend/.env.example` contains placeholders, not usable credentials. It does not list every configurable setting (for example CORS, OTP/upload limits, or `EMAIL_DEBUG`).
- CORS defaults to `http://localhost:5173`, matching the normal Vite development origin. Production origins must be explicitly configured.
- `requirements.txt` has no version pins. No lint or static type-check configuration/script was found.

### Router registration

`app/main.py` mounts `auth`, `universities`, and `students` under `/api/v1`, plus public `/` and `/health`. There are no other router registrations. The order service and many Pydantic schemas are not exposed as API operations.

### Model/service organization

`app/models/__init__.py` imports the SQLAlchemy domain models, and `alembic/env.py` imports `app.models` before setting `target_metadata = Base.metadata`. This makes the declared model set visible to Alembic metadata. Services are sparse and not organized around most domain models. `app/models/alert_service.py` is service code placed in the models directory and has unresolved imports.

## C. Module-wise status

Statuses below use the requested classification. “Implemented” means meaningful executable implementation was found; it does not imply a passing integration test. `BLOCKED` is used for verification checks that the available environment could not perform, while feature rows describe the code found.

| Module | Status | Evidence/files | Tests | Remaining work |
|---|---|---|---|---|
| 1. Authentication and authorization | **PARTIALLY COMPLETE** | `app/core/security.py` hashes passwords and creates/decodes signed JWTs; `app/core/deps.py` resolves active users and provides role/student/verified-student dependencies. Only `/auth/me` uses general auth and `/students/status` uses the student dependency. | No auth/RBAC tests found; runtime import blocked by missing bcrypt. | Add route-level role and ownership policies as domain routers are introduced; verify all gates with API tests. |
| 2. User registration and login | **IMPLEMENTED – NEEDS TESTING** | `app/routers/auth.py`: `POST /auth/register`, `POST /auth/login`; registration hard-codes `role="student"`, validates university and selected hostel relationship, checks roll number, hashes password, writes audit record, and returns a token. Login uses a generic error and dummy hash for unknown-email timing. | No auth tests; DB-backed tests could not run. | Add auth tests; validate institutional domain and actual email verification policy before granting verified status; handle concurrent unique conflicts. |
| 3. JWT access, refresh, and logout | **PARTIALLY COMPLETE** | `create_access_token`/`decode_access_token` include and validate signature algorithm, issuer, audience, expiry, issued-at, and subject. `get_current_user` reloads active user/role from DB. | No JWT tests. | Refresh-token/session lifecycle, rotation/revocation, and logout are absent. Align token lifecycle with the frontend security contract. |
| 4. Student management | **PARTIALLY COMPLETE** | Student creation is coupled to auth registration; `GET /students/status` reads status and expires verification when due. `Student`, `StudentProfile`, and status schemas exist. | No student API tests. | Add student profile/list/update operations as needed, verification submission and administrative review, and tests. |
| 5. University and hostel management | **PARTIALLY COMPLETE** | `GET /universities` returns a public list with nested hostels and optional name search. Models and basic create/update schemas exist. Registration verifies a selected hostel belongs to the chosen university. | No university/hostel tests. | Add admin CRUD and campus-scoped queries. API list schema omits frontend hostel `blockCode` and `universityId` fields and requires a mapping decision. |
| 6. Student email OTP verification | **NOT IMPLEMENTED** | `EmailOTP` model and OTP configuration values exist; no OTP router, verification service, mail sender, or tests found. `EMAIL_DEBUG=True` is a prototype default. | None. | Implement issue/verify/resend, expiry, attempt limits, one-time consumption, rate limits, delivery, and production-safe debug behavior. |
| 7. Student ID-card/document verification | **NOT IMPLEMENTED** | `VerificationAttempt` stores a path and extracted metadata; upload limits/path settings exist. No upload handler, file validation/storage service, or document workflow found. | None. | Implement safe upload/storage, file type/size checks, access controls, retention/deletion, and tests. |
| 8. Admin verification approval/rejection | **NOT IMPLEMENTED** | `StudentVerificationUpdate` schema and reviewer fields exist, but no admin router or review service. | None. | Implement admin-only decisions, attempt limits/status transitions, audit events, and student-safe response fields. |
| 9. Pantry management | **NOT IMPLEMENTED** | Pantry model and CRUD-like schemas exist; no pantry router/service. | None. | Implement admin CRUD, campus/hostel consistency validation, status changes, and tests. |
| 10. Pantry QR/code validation | **NOT IMPLEMENTED** | `Pantry` contains `code`/`qr_token` and `PantryResponse` exposes `qr_token`; no scan/validation route or QR token service exists. | None. | Implement opaque token generation/rotation and scan lookup; do not expose the secret QR token in ordinary pantry list responses. |
| 11. Product catalogue | **NOT IMPLEMENTED** | Product and bundle models/schemas exist; no catalogue/product router or read service. `models/catalogue.py` is a schema wrapper, not an endpoint. | None. | Add active-product listing and pantry availability projection with search, category filters, and pagination. |
| 12. Pantry-specific inventory management | **PARTIALLY COMPLETE** | `Inventory` has a unique `(pantry_id, product_id)` constraint, non-negative quantities/price and reorder checks; `order_service.create_order` reads and locks inventory rows. Inventory schemas exist, but no inventory API. | Order-service tests target inventory but could not reach a valid DB. | Add scoped list/create/update/adjustment endpoints and tests; align batch expiry with sellable stock. |
| 13. Reservations, adjustments, replenishment | **PARTIALLY COMPLETE** | `create_order` row-locks inventory and moves quantity from available to reserved; `expire_reservations` releases it transactionally. Replenishment models and schemas exist. No adjustment/replenishment service/router. | Tests name reservation and expiry cases; all DB-dependent outcomes blocked. | Add adjustment ledger operations, supplier/replenishment workflows, receive-stock handling, and ensure worker deployment. |
| 14. Expiry and low-stock alerts | **NOT IMPLEMENTED** | `InventoryBatch` has `expiry_date`; `models/alert_service.py` intends alert/recommendation/notification logic but imports absent `app.schemas.alerts` and `app.services.inventory_service`. Inventory itself has no expiry field, and the order service does not check batches. | No tests; alert module is not importable. | Restore missing dependencies/service, put alert service in service layer, implement batch-aware sellable stock and notifications, add tests. |
| 15. Order creation and history | **PARTIALLY COMPLETE** | `services/order_service.py:create_order` validates non-empty unique positive items, active pantry/product, availability, snapshots unit price/subtotal, reserves stock, writes ledger rows, and supports an idempotency key using PostgreSQL advisory lock + unique DB key. `Order`/`OrderItem` models and schemas exist. No order router/history endpoint. | `tests/test_order_service.py` has 11 tests; none passed in this environment. | Add protected order create/list/detail endpoints, campus boundary enforcement, cancellation state, and API tests. |
| 16. Server pricing, tax, coupons | **PARTIALLY COMPLETE** | Order service derives subtotal from DB `Inventory.selling_price`, not a client total. It explicitly sets discount and tax to zero; no offer lookup/calculator is called. Offers have model/schema only. | No pricing/offer tests. | Implement authoritative offer eligibility, discounts, taxes, currency/precision rules, and snapshots; reject client-supplied pricing. |
| 17. Payment initiation/status | **NOT IMPLEMENTED** | Payment model and schemas exist; no payment service/router/provider adapter or state transition found. | None. | Add payment intent/status flow, provider adapter, idempotency, and order-state coordination. |
| 18. Payment webhook verification | **NOT IMPLEMENTED** | No webhook route or signature-validation code found. | None. | Implement provider signature verification, replay/idempotency protection, and webhook tests. |
| 19. Cancellation and refunds | **NOT IMPLEMENTED** | No cancellation/refund routes or services. Reservation expiry is not a substitute for a user cancellation or refund flow. | None. | Implement permitted state transitions, reservation release, provider refund handling, and audit trail. |
| 20. Digital QR receipts | **NOT IMPLEMENTED** | Receipt model/schema and unique QR token constraint exist; order service does not create a receipt and there is no receipt lookup API. | None. | Generate receipt only after confirmed payment, return an opaque/signed payload, and test access boundaries. |
| 21. Attendant verification/redemption | **NOT IMPLEMENTED** | `ReceiptRedeem` schema and receipt redemption columns exist; no attendant assignment model/field, redemption route, or atomic consume service exists. | None. | Implement attendant identity/pantry assignment, paid-order validation, and an atomic one-time redemption transition with concurrency tests. |
| 22. Admin management APIs | **NOT IMPLEMENTED** | Admin-related models/schemas cover inventory, products, pantry, offers, supplier, replenishment, etc.; no admin router or management service found. | None. | Implement admin-only operations, preserve historical records, enforce tenant/pantry scope, and test permissions. |
| 23. Analytics and reports | **NOT IMPLEMENTED** | No analytics/report router or query service found. | None. | Add scoped aggregate endpoints and tests against representative data. |
| 24. Audit logs and operational history | **PARTIALLY COMPLETE** | `AuditLog` model and `services/audit.py:log_action` exist. Auth registration/login write events. No audit query API or coverage of review, inventory, payment, or redemption actions. | No audit tests. | Add append-only operational event coverage and admin-scoped history queries; avoid logging credentials, OTPs, or document contents. |

## D. API endpoint inventory

The versioned prefix is `/api/v1`. Authentication below describes the implemented dependency; application import/OpenAPI generation was blocked by missing `bcrypt`, so this inventory was checked against source registration rather than a generated live schema.

| Method | Endpoint | Implemented? | Authentication | Contract status |
|---|---|---|---|---|
| GET | `/` | Yes | Public | Informational root response; not a frontend domain operation. |
| GET | `/health` | Yes | Public | Static health response; does not check database health. |
| POST | `/api/v1/auth/register` | Yes | Public | Request fields align with integration doc; response is a token/user/student envelope requiring a frontend adapter. No email OTP step. |
| POST | `/api/v1/auth/login` | Yes | Public | Email/password request aligns; response needs mapping from API envelope to frontend `ApiResponse`/store account model. |
| GET | `/api/v1/auth/me` | Yes | Bearer token | User/student response exists; no frontend caller/adapter. |
| GET | `/api/v1/universities` | Yes | Public | `{items: [...]}` envelope aligns broadly. Nested hostel fields differ from frontend domain shape; backend search is by university name only. |
| GET | `/api/v1/students/status` | Yes | Student bearer token | Fields broadly align with verification-status mapping; no submission/upload endpoint exists. |

**Not registered:** pantry discovery/scan/catalogue, inventory, orders/history, payments/webhooks, receipts/redemption, offers, replenishment, alerts, admin CRUD, analytics, or audit history. Their schema/model files do not constitute API endpoints.

## E. Database and migration assessment

### Models and relationships

- `models/__init__.py` imports all listed ORM models; Alembic sets `target_metadata = Base.metadata` after importing `app.models`.
- Core foreign keys connect students to users/universities/hostels, pantries to university/hostel, inventory to pantry/product, orders to student/pantry, order items to order/product, payments and receipts to orders, and replenishment/notifications/audit records to their parent entities.
- Useful constraints include unique student enrollment per university, unique user email and student account, unique pantry/product inventory pair, non-negative inventory amounts, positive order item quantities, unique order idempotency key, unique payment transaction ID, unique receipt/order/token, and status/check constraints.
- ORM cascades are present from `Order` to items and from bundle/replenishment parents to their line items. Other foreign keys generally have no explicit database `ON DELETE` behavior. Historical order items do not snapshot product name/category/unit; they retain product FK, quantity, unit price, and subtotal.
- Campus consistency is partly enforced in registration code, not by composite constraints. `Student.hostel_id` and `Pantry.hostel_id` can reference a hostel from a different university when written outside that one registration path.
- Inventory expiry is represented by `InventoryBatch`, but reservation/order logic only reads aggregate `Inventory` quantities and never consumes/checks batches.

### Migration chain and state

The revisions are linear: `36d688c9613f` (initial schema) → `e6a79529089c` (pantry code and offer fields) → `ff23a5bfd4e6` (OTP, registry, verification attempts, email verification and university profile fields). `alembic/env.py` wires application metadata.

`python -m alembic --raiseerr upgrade head --sql` completed and generated the offline PostgreSQL SQL for all three revisions. This verifies that the migration scripts can be traversed/rendered offline. No migration was applied. A live `alembic current`/autogenerate comparison could not be done: no valid DB credentials are configured. Thus migration-vs-live-schema consistency is **BLOCKED**.

## F. Test execution results

### Discovered tests

There is one pytest test module, `tests/test_order_service.py`, with **11 test functions** covering DB session availability, fixture creation, successful order, insufficient stock, duplicate order, inactive pantry/product, concurrent duplicate requests, and reservation expiry/release behavior. `test_db.py` is also pytest-discovered by filename but defines no test function; it performs a DB connection attempt at import time.

### Results in this environment

| Run | Discovery/result | Outcome |
|---|---|---|
| `python -m pytest` with no environment values | 0 test items collected; 2 collection errors | `Settings` validation fails because `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET_KEY` are unset. |
| `python -m pytest tests/test_order_service.py -p no:cacheprovider` with temporary placeholder settings | 11 collected; 0 passed, 1 failed, 10 errors; 0 skipped | PostgreSQL at `127.0.0.1:5432` rejected placeholder password for `postgres`. The failure and fixture errors are DB connection failures, not evidence that order assertions passed or failed. |
| `python test_db.py` with the same placeholders | Connection failed | PostgreSQL responded but rejected the supplied password; no valid credentials were available. |
| App import + OpenAPI generation | Blocked | `ModuleNotFoundError: No module named 'bcrypt'`; `bcrypt` is listed in `requirements.txt` but absent from this Python environment. |
| `python -m alembic --raiseerr upgrade head --sql` with temporary settings | Completed | Offline SQL generation only; no database was contacted or modified. |

No tests passed, so no backend behavior is verified by test execution in this environment. Temporary environment variables used only non-secret placeholder values; no `.env` was created and no credentials/secrets were reported.

## G. Security and business logic findings

### Confirmed issues in current code

1. **Cross-university order boundary is not checked in `create_order`.** The service receives `student_id` and `pantry_id`, loads the pantry, then validates products/stock, but does not load the student or compare university IDs. No order route currently exposes this service; enforce the boundary before adding one.
2. **Attendant assignment/pantry scope is absent.** User roles exist, but there is no attendant profile/assigned-pantry field or redemption endpoint. The schema/model alone cannot enforce counter ownership.
3. **Student verified-state gate is currently unused by business endpoints.** `require_verified_student` exists, but no pantry/order endpoint is mounted to use it. Every future purchase/scan route must depend on it.
4. **Alert module is not importable.** `app/models/alert_service.py` imports missing `app.schemas.alerts` and `app.services.inventory_service`. Its planned alert behavior is not available to callers.
5. **Order service ignores expiry batches and promotions/tax.** It reserves aggregate quantity even if stock in an `InventoryBatch` is expired; it sets discount and tax to zero. This is incomplete business logic, not a proven current customer exploit because no order route is registered.
6. **Order creation commits internally and has no caller/API transaction policy.** The standalone service owns `commit()` and thus cannot be composed atomically with a later payment/provider transition without careful design. No payment workflow exists to demonstrate rollback/release behavior.

### Security controls present

- Passwords use bcrypt with a SHA-256 prehash to fit bcrypt's byte limit; hash comparison handles malformed stored hashes as a failed login.
- JWTs use a fixed configured algorithm and validate issuer, audience, expiry and required claims. Current user/active status is loaded from the database on protected requests.
- Registration does not accept a role and assigns `student`; duplicate email/roll conflicts are handled, including DB unique-conflict rollback.
- SQLAlchemy expression APIs and bound parameters are used in inspected queries; no raw user string interpolation into SQL was found.
- Receipt token schema/model constraints support opaque unique tokens and redemption consistency, but no runtime redemption logic exists.

### Recommendations (not confirmed exploitable routes today)

- Replace prototype `EMAIL_DEBUG=True` with an explicitly opt-in development setting and never return OTPs in production. No OTP route currently exists.
- Add login/registration/OTP rate limits, token refresh/revocation, CSRF-aware refresh-cookie strategy if cookies are adopted, and security/audit tests.
- Store uploads outside the web root, verify actual file content and image decoding, use generated filenames, enforce ownership for reads/deletes, and define retention. No upload route currently exists.
- Avoid returning `qr_token` in general pantry responses; expose only public pantry data and use separate scan endpoints.
- Use atomic conditional redemption (`UPDATE ... WHERE redemption_status='unused' ... RETURNING`) or row lock plus transaction; test concurrent scans.
- Enforce campus/pantry scope in every write and read, and use inventory row locks/constraints in all stock mutations.
- Keep production `JWT_SECRET_KEY`, DB credentials, CORS origins, and email configuration out of source/default placeholders.

## H. Frontend integration readiness

### Implemented and broadly compatible

- `GET /api/v1/universities` has an `{items: [...]}` envelope and can supply the university chooser with mapping.
- `POST /api/v1/auth/register` and `/login` accept broadly compatible snake_case/email/password fields and return access token/user data.
- `GET /api/v1/students/status` provides status, rejection reason, institutional email flag, validity, and attempt counts.
- Backend CORS default and frontend API base URL both target the local Vite/API development ports.

These are contract observations from code, not verified HTTP calls. The backend cannot currently be imported here due to the missing `bcrypt` package, and no valid database credentials are configured.

### Implemented but contract-incompatible or requiring mapping

- Frontend domain objects use camelCase/demo identifiers, while backend responses use integer IDs and snake_case. No response adapter is present.
- University hostels currently return `{id,name}`; frontend hostel data also expects `blockCode` and `universityId`.
- Backend auth returns a token/user/student envelope; frontend mock auth returns `{success,data,message}` and Zustand owns its own account state. No API-to-store adapter exists.
- FastAPI validation errors typically return `detail` as an array/object, while frontend `ApiErrorPayload.detail` is declared as a string.
- `apiRequest` always sets `Content-Type: application/json`, which is unsuitable for a future multipart ID upload unless overridden/omitted correctly.
- The frontend API client reads a sessionStorage bearer token but has no refresh flow. The integration plan calls for short-lived in-memory access tokens and secure HttpOnly refresh cookies.

### Missing/inactive integration

- `apiRequest` is only defined in `frontend/src/services/apiClient.ts`; no frontend service calls it. `authService`, `pantryService`, `orderService`, and `adminService` use mock data/local computation.
- `VITE_APP_MODE` is read for display/configuration, not used to choose API-backed behavior. API mode cannot currently switch the app to live backend behavior.
- No API endpoints exist for most frontend screens: pantry scanning/discovery, catalogue, cart/order, payment, receipts, attendant redemption, products/inventory/pantries/offers/admin/analytics.

**Readiness assessment:** not ready to switch from mock mode. A set of adapters and missing backend APIs are required; this is more than changing an environment variable.

## I. Confirmed remaining work

1. Restore a reproducible backend environment: install declared requirements in the intended interpreter, provide non-placeholder local PostgreSQL credentials, and isolate test DB configuration. Do not use a developer's production database for tests.
2. Make the app importable and produce OpenAPI; add smoke tests for app creation, route registration, and schema generation.
3. Finish authentication/verification: email OTP, document upload, admin decision flows, verification attempts/expiry, and proper verified-student enforcement.
4. Implement pantry, QR scan, catalogue, and inventory APIs with role/campus scoping; complete batch-aware expiry and alerts. Resolve the two missing alert imports/modules.
5. Expose order creation/history and enforce student/pantry university match. Add server-side offers/tax and define reservation/payment state ownership and transaction boundaries.
6. Implement payment provider intent/status, signed webhook, idempotent payment transitions, cancellation/refund, and reservation release.
7. Implement paid-order receipt generation and atomic attendant redemption with assigned-pantry checks.
8. Implement admin management, replenishment receive/adjustment, analytics, notification/audit history endpoints.
9. Add API contract/integration tests and frontend adapters, normalization, auth-token lifecycle, multipart support, and error mapping.
10. Validate migrations against a clean disposable PostgreSQL DB, then run the entire suite; establish lint/type-check and CI commands.

## J. Three-teammate task allocation

Assignments are split by domain. The absent router/service files below are proposed work locations, not files found in the tree. Teammates should coordinate request/response schemas before building consumers.

| Teammate | Task | Exact files/modules | Priority | Dependencies | Acceptance criteria |
|---|---|---|---|---|---|
| 1 — Authentication, users, verification | Complete auth lifecycle; OTP issue/verify/expiry/attempt limits; secure student ID upload; admin review and verification status; university/hostel admin operations; add API tests. | Existing: `app/routers/auth.py`, `students.py`, `universities.py`; `app/core/security.py`, `deps.py`, `config.py`; `app/models/email_otp.py`, `student_registry.py`, `verification_attempt.py`, `student.py`, `user.py`; `app/schemas/auth.py`, `student.py`, `university.py`. Add verification/admin router/service modules as agreed. Own final registration of routers in `app/main.py`. | P0 | Valid bcrypt install and disposable PostgreSQL; decide OTP email provider and document storage policy. | App imports; auth/OTP/verification tests pass; student cannot access protected shopping routes until verified; reviewer endpoints are admin-only; no OTP/document secrets leak; hostel/university ownership enforced. |
| 2 — Pantries, catalogue, inventory | Pantry CRUD/QR scan, product/catalogue, pantry-scoped inventory, stock adjustment/replenishment, batch expiry and alerts; tests. | Existing: models `pantry.py`, `product.py`, `inventory.py`, `inventory_batch.py`, `inventory_transaction.py`, `offer.py`, `supplier.py`, replenishment models, `alert_service.py`; schemas pantry/product/inventory/inventory_batch/inventory_transaction/offer/supplier/replenishment; add pantry/catalogue/inventory/admin routers and missing `app/services/inventory_service.py`, `app/schemas/alerts.py`; `app/workers/reservation_worker.py` deployment wiring coordinated with Teammate 3. | P1 | University/role scope contract from Teammate 1; order service's stock/reservation API from Teammate 3. | Campus/pantry boundaries enforced; no negative/sellable expired stock; inventory ledger records every adjustment; expiry/low-stock endpoints import and pass tests; replenishment receipt updates quantities and ledger atomically. |
| 3 — Orders, payments, receipts | Expose order create/history/detail; enforce verified student and campus constraints; pricing/promotions/tax; payment intent/webhook/refund/cancel; QR receipt and attendant redemption; tests. | Existing: `app/services/order_service.py`, `reservation_service.py`; models `order.py`, `order_item.py`, `payment.py`, `receipt.py`; schemas order/payment/receipt; add order/payment/receipt routers and provider/service modules; coordinate `app/main.py` registration with Teammate 1. | P1 | Teammate 1 auth/verified-student identity; Teammate 2 inventory locking/expiry API; payment-provider sandbox credentials. | Order prices recalculated server-side; idempotency and stock reservations hold under concurrency; failed/cancelled payments release reservations; signed webhooks are idempotent; one paid order is redeemable once only by its assigned pantry. |

### Shared integration tasks

- **Single-owner coordination:** Teammate 1 owns `app/main.py` route registration after the other router modules are ready; other teammates should not independently edit that file.
- Agree on integer ID/currency/time serialization, error envelope, and `{items,total,page,page_size}` pagination before frontend adapters begin.
- Add a test-only database URL and disposable PostgreSQL CI service; keep test DB separate from local/demo data. Include migration-upgrade tests and avoid `test_db.py` making a live connection during pytest collection.
- Frontend integration owner (assigned by the team): wire each existing frontend service to `apiRequest`, map snake_case API models, support multipart requests, implement token lifecycle/error normalization, and make `VITE_APP_MODE` actually select the adapter.
- Add CORS deployment config, secrets management, runtime dependency installation checks, logging/health readiness, and CI for test/lint/type checks.

## K. Completion estimate

**Weighted implementation estimate: 11.5% of the 24 audited modules.** This is a transparent planning score, not a claim of test-verified or production-ready behavior. Scoring rule: `COMPLETE = 1.0`, `IMPLEMENTED – NEEDS TESTING = 0.5`, `PARTIALLY COMPLETE = 0.25`, `NOT IMPLEMENTED = 0`, and `BLOCKED = 0`; divide the sum by 24. Current table contains one `IMPLEMENTED – NEEDS TESTING`, nine `PARTIALLY COMPLETE`, and fourteen `NOT IMPLEMENTED`: `(1×0.5 + 9×0.25) / 24 = 11.46%`, rounded to **11.5%**. No feature is scored complete.

- **Implemented code foundations:** 10 of 24 modules contain at least some meaningful code (the one implemented-needs-testing plus nine partial modules); several have schemas/models only, and the alert module is broken by missing imports.
- **Tested functionality:** 0 test functions passed in the available run. Eleven tests were discovered, but DB credentials were rejected (10 errors and 1 failed due to DB connectivity). There are no API/auth/verification/payment/redemption tests.
- **Integration-ready functionality:** No complete frontend-to-backend user workflow was verified. Four core versioned endpoint families exist (auth register/login, university list, student status, with `/auth/me` additionally), but frontend services do not call the API client, so the live API-mode integration is currently **0 end-to-end workflows**.

The estimate is intentionally low because a model, schema, or isolated service receives only partial credit until it is registered, scoped, exercised, and connected to the consuming frontend.

## L. Final recommendation

Do not switch the frontend to API mode yet. First make the backend importable in a clean environment, configure a disposable PostgreSQL database, verify the migration chain against that database, and get the existing order tests passing. Then complete the missing verification, pantry/catalogue/inventory, order/payment/receipt, and admin APIs with role/campus ownership checks. Add API contract tests before implementing the frontend adapters. Treat payment state transitions, inventory reservation/release, and one-time receipt redemption as transactional invariants and test them under retries/concurrency.

### Verification commands run

Commands were run from `backend/` unless noted. The following PowerShell block reproduces the environment-dependent commands using temporary placeholder values for `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET_KEY`; no `.env` was created.

```powershell
python -m pytest
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='5432'; $env:DB_NAME='campus_pantry'; $env:DB_USER='postgres'; $env:DB_PASSWORD='audit-placeholder'; $env:JWT_SECRET_KEY='audit-only-not-a-secret'; python -m pytest tests/test_order_service.py -p no:cacheprovider
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='5432'; $env:DB_NAME='campus_pantry'; $env:DB_USER='postgres'; $env:DB_PASSWORD='audit-placeholder'; $env:JWT_SECRET_KEY='audit-only-not-a-secret'; python -m pytest tests/test_order_service.py -p no:cacheprovider -k concurrent --tb=short -q
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='5432'; $env:DB_NAME='campus_pantry'; $env:DB_USER='postgres'; $env:DB_PASSWORD='audit-placeholder'; $env:JWT_SECRET_KEY='audit-only-not-a-secret'; python test_db.py
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='5432'; $env:DB_NAME='campus_pantry'; $env:DB_USER='postgres'; $env:DB_PASSWORD='audit-placeholder'; $env:JWT_SECRET_KEY='audit-only-not-a-secret'; python -c "from app.main import app; spec=app.openapi(); print('routes=', [(r.path, sorted(r.methods or [])) for r in app.routes if hasattr(r,'methods')]); print('openapi_paths=', len(spec.get('paths',{})))"
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='5432'; $env:DB_NAME='campus_pantry'; $env:DB_USER='postgres'; $env:DB_PASSWORD='audit-placeholder'; $env:JWT_SECRET_KEY='audit-only-not-a-secret'; python -m alembic --raiseerr upgrade head --sql
```

The pytest runs did not pass because required settings were absent in the first run and placeholder database credentials were rejected in the configured run. App/OpenAPI import was blocked by missing `bcrypt`. Offline Alembic SQL generation completed successfully; it did not apply migrations.
