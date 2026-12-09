#!/usr/bin/env bash
# Prepare a fresh local database for the Playwright suite and start the API.
#
# Contains no secrets: the database credentials and JWT secret come from YOUR
# environment. Required: DB_HOST, DB_USER, DB_PASSWORD, JWT_SECRET_KEY.
# Optional (defaults shown):
#   DB_PORT=5432  E2E_DB_NAME=e2e_playwright  E2E_API_PORT=8003  E2E_WEB_PORT=5175
#   PYTHON=python  PSQL=psql  E2E_SKIP_RESET=0 (1 = keep the existing database)
#   RATE_LIMIT_ENABLED=false (login/sign-up rate limits off for the suite)
#
# Usage (from anywhere):
#   export DB_HOST=127.0.0.1 DB_PORT=5432 DB_USER=postgres DB_PASSWORD=... JWT_SECRET_KEY=...
#   frontend/e2e/setup-backend.sh            # resets the DB, migrates, seeds, runs uvicorn (Ctrl-C to stop)
#
# Local development / demo data only: never point this at a real database.
set -euo pipefail

: "${DB_HOST:?set DB_HOST}"
: "${DB_USER:?set DB_USER}"
: "${DB_PASSWORD:?set DB_PASSWORD}"
: "${JWT_SECRET_KEY:?set JWT_SECRET_KEY}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$SCRIPT_DIR/../../backend" && pwd)"
PYTHON="${PYTHON:-python}"
PSQL="${PSQL:-psql}"
DB_PORT="${DB_PORT:-5432}"
E2E_DB_NAME="${E2E_DB_NAME:-e2e_playwright}"
E2E_API_PORT="${E2E_API_PORT:-8003}"
E2E_WEB_PORT="${E2E_WEB_PORT:-5175}"

case "$E2E_DB_NAME" in
  *[!A-Za-z0-9_]*) echo "E2E_DB_NAME may only contain letters, digits and _" >&2; exit 1 ;;
esac

export PGPASSWORD="$DB_PASSWORD"
if [ "${E2E_SKIP_RESET:-0}" != "1" ]; then
  echo "Recreating database $E2E_DB_NAME on $DB_HOST:$DB_PORT"
  "$PSQL" -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
    -c "DROP DATABASE IF EXISTS $E2E_DB_NAME" -c "CREATE DATABASE $E2E_DB_NAME" >/dev/null
fi
unset PGPASSWORD

export APP_ENV=development
export DB_PORT
export DB_NAME="$E2E_DB_NAME"
export DEMO_PAYMENTS_ENABLED=true   # simulated payments only, no real gateway
export EMAIL_DEBUG=true             # the email-code API returns dev_otp, which the signup spec reads
# The suite signs in ~20 times a minute from one IP and registers several students per run,
# which trips the per-IP limits. Local test database only; set RATE_LIMIT_ENABLED=true to keep them.
export RATE_LIMIT_ENABLED="${RATE_LIMIT_ENABLED:-false}"
export CORS_ORIGINS="[\"http://127.0.0.1:$E2E_WEB_PORT\",\"http://localhost:$E2E_WEB_PORT\"]"

cd "$BACKEND_DIR"
"$PYTHON" -m alembic upgrade head
if [ "${E2E_SKIP_RESET:-0}" != "1" ]; then
  "$PYTHON" scripts/seed_demo.py
  "$PYTHON" scripts/seed_verification.py
fi

echo "Starting API on http://127.0.0.1:$E2E_API_PORT (Ctrl-C to stop)"
exec "$PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port "$E2E_API_PORT"
