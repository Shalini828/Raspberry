# Swiggy Campus Pantry: Backend Integration Plan

## Current frontend architecture

- React 18 + TypeScript + Vite; `src/App.tsx` owns the route tree and lazy loads page chunks.
- Three route groups share the same persisted Zustand demo store in `src/store/useAppStore.ts`.
- `src/types/index.ts` defines the domain models. `src/data/mockData.ts` supplies seed data.
- `src/services/` contains auth, pantry/catalogue, order/payment simulation, admin calculations, and a configurable HTTP client. The UI currently calls mock services/store actions; API mode is configuration groundwork, not a complete live adapter.
- Zustand persists demo accounts and operational data under `swiggy-campus-pantry-storage`. ID card previews and credentials remain memory-only. Do not persist JWTs in this store; use a short-lived in-memory access token and a secure HttpOnly refresh cookie in production.

## Suggested backend modules

1. `auth`: registration, login, refresh/logout, JWT issuance and role claims.
2. `students` and `universities`: campus identity, hostel membership, email verification and document review status.
3. `pantries`: campus-scoped pantry records, QR/code validation, operating status and catalogue reads.
4. `catalogue` and `inventory`: products, pantry stock, expiry, reservations, adjustments, restocking and alerts.
5. `orders`: price/tax/promotion calculation, inventory reservation, idempotency and order history.
6. `payments`: provider intent creation, signed webhook verification, refunds and payment state transitions.
7. `receipts`: signed/opaque receipt payload lookup and atomic one-time redemption.
8. `admin`: analytics, operational search and audited management actions.

## Frontend service to API mapping

| Frontend capability | Target endpoint | Request | Response |
| --- | --- | --- | --- |
| `authService.registerStudent` | `POST /auth/register` | `{name,email,password,university_id,hostel_id,student_roll_no}` | `{access_token,token_type,user,verification_status}` (never return/store password) |
| `authService.authenticateStudent` | `POST /auth/login` | `{email,password}` | `{access_token,token_type,user,expires_in}` |
| Verification submission/status | `POST /students/verify`, `GET /students/status` | multipart document upload / no body | `{status,rejection_reason?,institutional_email_verified}` |
| University chooser | `GET /universities` | query optional | `{items:[{id,name,short_name,city,email_domain,hostels:[...]}]}` |
| Pantry discovery | `GET /pantries` | `?university_id=...` | `{items:[{id,code,name,university_id,hostel_id?,location,status,operating_hours}]}` |
| QR/manual code scan | `POST /pantries/scan` | `{code}` | `{pantry,catalogue_url}`; return 404/409 for unknown/inactive |
| Student catalogue | `GET /pantries/{id}/products` | `?search=&category=` | `{items:[{product,available_qty,reorder_threshold,expiry_date,purchasable}]}` |
| Order placement | `POST /orders` | `Idempotency-Key` header; `{pantry_id,items:[{product_id,quantity}],promo_code?}` | `{order_id,payment_id,payment_required,amount, currency}` |
| Payment intent | `POST /payments/initiate` | `{order_id,method,return_url?}` | `{payment_id,status,provider_reference?,client_action?}` |
| Payment webhook | `POST /payments/webhook` | provider-signed event | `{received:true}`; provider signature is mandatory |
| Digital receipt | `GET /orders/{id}/receipt` | none | `{receipt_code,qr_payload,order,collection_status}` |
| Attendant redemption | `POST /receipts/redeem` | `{receipt_code}` plus authenticated attendant identity | `{order,collection_status:"collected",collected_at}` |
| Inventory list | `GET /admin/inventory` | pantry/search/status/page filters | `{items:[{id,pantry_id,product_id,available_qty,reserved_qty,expiry_date,...}],total}` |
| Inventory adjustment | `PATCH /admin/inventory/{id}` | `{available_qty?,reserved_qty?,reorder_threshold?,expiry_date?,reason}` | updated inventory row |
| Analytics | `GET /admin/analytics` | date range and optional pantry | `{sales,orders,average_order_value,series,top_products,pantries}` |
| Alerts | `GET /admin/alerts` | optional pantry | `{low_stock:[],near_expiry:[],expired:[],discrepancies:[]}` |

All list endpoints should use consistent pagination (`page`, `page_size`) and an envelope such as `{items,total,page,page_size}`. Dates should be ISO 8601; monetary values should be integer minor units or fixed-precision decimal strings with an explicit currency. Define Pydantic request/response schemas rather than returning SQLAlchemy objects.

## Authentication and authorization

- Use HTTPS and short-lived signed JWT access tokens. Validate signature, issuer, audience, expiry, and role on every protected endpoint.
- Keep refresh credentials in Secure, HttpOnly, SameSite cookies; never put passwords, ID documents, payment details, or production tokens in localStorage.
- Enforce student verification and university membership on the server for catalogue/order operations.
- Restrict admin endpoints to admins. Bind attendant redemption to the attendant's assigned pantry.
- Add rate limits and audit events for login, verification decisions, inventory adjustments, and redemptions.

## Important database relationships

- `University 1—many Hostels`, `University 1—many Pantries`, `Hostel 1—many Students`.
- `Student 1—many Orders`; `Pantry 1—many Orders`.
- `Product many—many Pantry` through `Inventory` (unique `(pantry_id, product_id)`, quantities and expiry are pantry-specific).
- `Order 1—many OrderItems`; order items snapshot name, unit price, tax rate and quantity at purchase time.
- `Order 1—many PaymentAttempts`; enforce unique provider reference and an idempotency record keyed by user + idempotency key.
- `Offer` can be referenced by orders; `Attendant` is assigned to a pantry; redemption stores the unique order, time and attendant.

## Server-enforced business rules

- Recalculate prices, discounts, taxes and offer eligibility from server-owned records; ignore client-supplied totals.
- In one database transaction, validate active product, pantry status, campus access, expiry and available quantity; reserve/deduct the correct pantry stock only as part of the payment state machine. Never let inventory go negative.
- Failed/cancelled payment must release reservations. Verify payment webhooks cryptographically and process them idempotently.
- Honor `Idempotency-Key` for order creation and payment initiation to prevent duplicate charges/orders on retries.
- Receipt redemption must atomically transition only a paid, ready order from `ready_for_collection` to `collected`, and verify the assigned pantry. Concurrent attempts must have one winner.
- Keep an inventory adjustment ledger and audit trail; do not hard-delete products referenced by historical orders.
- Enforce role, university and pantry scoping independently of frontend route guards.

## Recommended implementation order

1. Define SQLAlchemy models, migrations, Pydantic schemas, shared error format and seed fixtures.
2. Implement auth/JWT and university/student verification status.
3. Implement pantry/product catalogue and pantry-scoped inventory reads.
4. Implement transactional order validation, idempotency, reservations and payment adapter/webhook state transitions.
5. Implement receipt lookup and atomic attendant redemption.
6. Implement admin inventory adjustment, product/pantry CRUD, alerts and audit history.
7. Implement analytics, pagination, rate limits, observability, and integration tests.
8. Add frontend API adapters behind `VITE_APP_MODE=api`; preserve the mock adapter for demo and tests. Centralize token attachment, loading/error mapping, and response validation in `apiClient.ts`.
