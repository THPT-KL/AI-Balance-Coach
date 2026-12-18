#!/usr/bin/env bash
# Chạy toàn bộ kiểm thử database trên PostgreSQL 16 thật cài sẵn trong hệ thống (không cần pgserver). Cần quyền root để chạy initdb qua user postgres.
set -euo pipefail
cd "$(dirname "$0")/.."
PGB=${PGB:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/pgt.XXXX); chown postgres:postgres "$D"; PORT=${PORT:-54330}
trap 'runuser -u postgres -- $PGB/pg_ctl -D $D/data stop -m immediate >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
runuser -u postgres -- $PGB/initdb -D $D/data -A trust >/dev/null
runuser -u postgres -- $PGB/pg_ctl -D $D/data -o "-p $PORT -k $D" -l $D/log -w start >/dev/null
P="psql -h $D -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
for f in tests/supabase_stub.sql schema.sql policies.sql seed.sql seed_dev.sql; do $P -f $f 2>&1 | grep -v NOTICE || true; done
( $P -f tests/rls_test.sql; $P -f tests/phase21_test.sql ) 2>&1 | grep -E "NOTICE: +(PASS|FAIL)|ERROR|FAIL" | sed -E 's/.*NOTICE: +//' | tee /tmp/pg_results.txt
echo; echo "PASS: $(grep -c '^PASS' /tmp/pg_results.txt)  FAIL/ERROR: $(grep -cE '^FAIL|ERROR' /tmp/pg_results.txt || true)"
