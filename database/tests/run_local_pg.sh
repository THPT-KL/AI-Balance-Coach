#!/usr/bin/env bash
# Chạy toàn bộ kiểm thử CSDL trên PostgreSQL 16 thật cài sẵn (cần quyền root để initdb qua user postgres).
# Hai kịch bản:
#   A) NÂNG CẤP: dựng CSDL giai đoạn 2 + dữ liệu cũ (rls_test, phase21_test) -> chạy 002_v3.sql -> v3_test (dữ liệu cũ phải còn nguyên).
#   B) CÀI MỚI : schema + policies + seed + 002_v3.sql -> chạy lại rls_test, phase21_test, v3_test.
# Cả hai chạy 002_v3.sql 2 lần để kiểm tra chạy lại an toàn.
set -euo pipefail
cd "$(dirname "$0")/.."
PGB=${PGB:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/pgt.XXXX); chown postgres:postgres "$D"; PORT=${PORT:-54330}
trap 'runuser -u postgres -- $PGB/pg_ctl -D $D/data stop -m immediate >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
runuser -u postgres -- $PGB/initdb -D $D/data -A trust >/dev/null
runuser -u postgres -- $PGB/pg_ctl -D $D/data -o "-p $PORT -k $D" -l $D/log -w start >/dev/null
: > /tmp/pg_results.txt
scenario() {   # $1 = tên, $2... = các file chạy theo thứ tự
  local name=$1; shift
  local db=aib_$name; psql -h $D -p $PORT -U postgres -q -c "create database $db" >/dev/null
  local P="psql -h $D -p $PORT -U postgres -d $db -v ON_ERROR_STOP=1 -q"
  echo "=== Kịch bản $name ===" | tee -a /tmp/pg_results.txt
  for f in "$@"; do
    out=$($P -f $f 2>&1) || { echo "LỖI khi chạy $f"; echo "$out" | grep -v NOTICE; exit 1; }
    { echo "$out" | grep -E "NOTICE: +(PASS|FAIL)" || true; } | sed -E "s/.*NOTICE: +//" | sed "s/^/[$name] /" | tee -a /tmp/pg_results.txt
  done
  psql -h $D -p $PORT -U postgres -q -c "drop database $db" -c "drop role if exists anon" -c "drop role if exists authenticated" >/dev/null   # roles là của cả cụm: dọn để kịch bản sau bắt đầu sạch
}
scenario upgrade tests/supabase_stub.sql schema.sql policies.sql seed.sql seed_dev.sql tests/rls_test.sql tests/phase21_test.sql migrations/002_v3.sql migrations/002_v3.sql tests/v3_test.sql research_export.sql
scenario fresh   tests/supabase_stub.sql schema.sql policies.sql seed.sql seed_dev.sql migrations/002_v3.sql migrations/002_v3.sql tests/rls_test.sql tests/phase21_test.sql tests/v3_test.sql research_export.sql research_export.sql
echo; echo "PASS: $(grep -c ' PASS' /tmp/pg_results.txt)  FAIL: $(grep -c ' FAIL' /tmp/pg_results.txt || true)"
