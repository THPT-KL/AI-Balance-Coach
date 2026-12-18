#!/usr/bin/env python3
"""Dựng PostgreSQL tạm, nạp stub + schema + policies + seed, chạy rls_test.sql. Cần: pip install pgserver"""
import pgserver, subprocess, shutil, pathlib, sys, glob
base = pathlib.Path(__file__).resolve().parent.parent
shutil.rmtree('/tmp/pgtest', ignore_errors=True)
db = pgserver.get_server('/tmp/pgtest', cleanup_mode='delete')
psql = glob.glob(str(pathlib.Path(pgserver.__file__).parent / 'pginstall' / 'bin' / 'psql'))[0]
uri = db.get_uri()
def run(f):
    r = subprocess.run([psql, uri, '-v', 'ON_ERROR_STOP=1', '-q', '-f', str(f)], capture_output=True, text=True)
    return r
for f in ['tests/supabase_stub.sql', 'schema.sql', 'policies.sql', 'seed.sql', 'seed_dev.sql', 'tests/rls_test.sql']:
    r = run(base / f)
    out = [l.replace('psql:', '').split('NOTICE:')[-1].strip() for l in r.stderr.splitlines() if 'NOTICE' in l]
    if f.endswith('rls_test.sql'):
        print('\n'.join(out))
    if r.returncode != 0:
        print('LỖI khi chạy', f); print('\n'.join(l for l in r.stderr.splitlines() if 'NOTICE' not in l)); sys.exit(1)
    elif not f.endswith('rls_test.sql'):
        print('OK  ', f)
n = len([l for l in out if l.startswith('PASS')]); print(f'\nTất cả {n} kiểm tra đạt.')
