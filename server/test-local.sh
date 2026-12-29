#!/bin/sh
set -eu
cd "$(dirname "$0")"
db="$(mktemp -d /private/tmp/shrimp-db-XXXXXXXX)"
initdb -D "$db/data" --username=shrimp_test --locale=C -E UTF8 --auth-local=trust --auth-host=reject >/dev/null
pg_ctl -D "$db/data" -l "$db/postgres.log" -o "-h '' -k $db" -w start
trap 'pg_ctl -D "$db/data" -m fast -w stop' EXIT
if [ "${1:-}" = "browser" ]; then
  cd ..
  VITE_RANK_ENDPOINT=https://score.invalid/ SHRIMP_TEST_HOST="$db" node server/browser.mjs
else
  SHRIMP_TEST_HOST="$db" npm test
fi
