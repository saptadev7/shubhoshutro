#!/bin/sh
set -e

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  echo "[entrypoint] Applying database migrations..."
  node_modules/.bin/tsx scripts/migrate.ts
fi

echo "[entrypoint] Starting Shubhoshutro on port ${PORT:-3000}..."
exec node server.js
