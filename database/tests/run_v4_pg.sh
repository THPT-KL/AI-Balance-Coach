#!/usr/bin/env bash
# Kiểm thử 003_v4.sql trên PostgreSQL 16 thật (cần root để initdb qua user postgres). Hai kịch bản:
#   oldproject: dựng bản sao tối thiểu của hệ thống cũ (classes/profiles/admin_accounts có dữ liệu) -> chạy 003 hai lần -> v4_test -> kiểm bảng cũ còn nguyên
#   fresh     : project trống -> chạy 003 hai lần -> v4_test
set -euo pipefail
cd "$(dirname "$0")/.."
PGB=${PGB:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d /tmp/pgv4.XXXX); chown postgres:postgres "$D"; PORT=${PORT:-54331}
trap 'runuser -u postgres -- $PGB/pg_ctl -D $D/data stop -m immediate >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
runuser -u postgres -- $PGB/initdb -D $D/data -A trust >/dev/null
runuser -u postgres -- $PGB/pg_ctl -D $D/data -o "-p $PORT -k $D" -l $D/log -w start >/dev/null
: > /tmp/pg_v4_results.txt
OLD=$(mktemp /tmp/old.XXXX.sql)
cat > $OLD <<'SQL'
-- Bản sao tối thiểu của hệ thống cũ trong project thật (cấu trúc theo kết quả truy vấn information_schema của người dùng)
create table public.classes (id serial primary key, grade int, name text, active boolean);
insert into public.classes(grade,name,active) select 10, '10A'||n, true from generate_series(1,34) n;
create table public.profiles (id uuid primary key, display_name text, class_id int, role text, recovery_hash text, created_at timestamptz, last_seen_at timestamptz, class_changed_at timestamptz);
create table public.admin_accounts (id serial primary key, username text, password_hash text, created_at timestamptz default now());
insert into public.admin_accounts(username,password_hash) values ('old_admin','x');
create table public.sessions (token_hash text primary key, subject_type text, subject_id text, created_at timestamptz, expires_at timestamptz);
create table public.mood_entries (id serial primary key, profile_id uuid, emotion text, intensity int, cause text, ai_urge text, note text, created_at timestamptz);
create table public.missions (id serial primary key, code text);
insert into public.missions(code) select 'M'||n from generate_series(1,13) n;
alter table public.profiles enable row level security; alter table public.admin_accounts enable row level security; alter table public.sessions enable row level security;
SQL
scenario() {
  local name=$1; shift; local db=aib4_$name
  psql -h $D -p $PORT -U postgres -q -c "create database $db" >/dev/null
  local P="psql -h $D -p $PORT -U postgres -d $db -v ON_ERROR_STOP=1 -q"
  echo "=== Kịch bản $name ===" | tee -a /tmp/pg_v4_results.txt
  for f in "$@"; do
    out=$($P -f $f 2>&1) || { echo "LỖI khi chạy $f"; echo "$out" | grep -v NOTICE; exit 1; }
    { echo "$out" | grep -E "NOTICE: +(PASS|FAIL)" || true; } | sed -E "s/.*NOTICE: +//" | sed "s/^/[$name] /" | tee -a /tmp/pg_v4_results.txt
  done
  if [ "$name" = oldproject ]; then
    n=$($P -At -c "select (select count(*) from public.classes)||'/'||(select count(*) from public.admin_accounts)||'/'||(select count(*) from public.missions)||'/'||(select count(*) from information_schema.columns where table_name='classes' and table_schema='public')")
    [ "$n" = "34/1/13/4" ] && echo "[oldproject] PASS: bảng cũ còn nguyên (classes 34 dòng 4 cột, admin_accounts 1, missions 13)" | tee -a /tmp/pg_v4_results.txt || { echo "[oldproject] FAIL: bảng cũ bị thay đổi ($n)" | tee -a /tmp/pg_v4_results.txt; }
  fi
  psql -h $D -p $PORT -U postgres -q -c "drop database $db" -c "drop role if exists anon" -c "drop role if exists authenticated" >/dev/null
}
scenario oldproject tests/supabase_stub.sql $OLD migrations/003_v4.sql migrations/003_v4.sql tests/v4_test.sql
scenario fresh      tests/supabase_stub.sql migrations/003_v4.sql migrations/003_v4.sql tests/v4_test.sql
rm -f $OLD
echo; echo "PASS: $(grep -c ' PASS' /tmp/pg_v4_results.txt)  FAIL: $(grep -c ' FAIL' /tmp/pg_v4_results.txt || true)"
