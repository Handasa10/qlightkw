#!/usr/bin/env python3
"""Move the video studio from the hosted Supabase project to this server. Run on the server as root.

  python3 move_studio.py check   read only: what would be copied, conflicts, who still calls the old project
  python3 move_studio.py run     install functions, copy new files and rows, move the Telegram bot and the Codex publisher here

Both can be repeated: a row is only overwritten when the hosted copy is newer. Nothing is deleted on
either side, and no secret is printed. Rows come from the temporary `studio-export` function on the
hosted project, which accepts the STUDIO_TOKEN this server already has.
"""
import json, os, shutil, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

REF = 'yubebbfsmlopmnluajgf'
OLD = os.environ.get('OLD_URL', f'https://{REF}.supabase.co')
NEW = os.environ.get('NEW_URL', 'https://db.qlightkw.com')
COMPOSE = '/etc/dokploy/compose/supabase-supabase-ofee5p'
FUNCTIONS = ['content-studio', 'content-events', 'ql-studio-auto', 'send-auth-email']
PUBLISHER_DIR = '/opt/ql-studio'
PUBLISHER = f'{PUBLISHER_DIR}/publisher.cjs'
HERE = os.path.dirname(os.path.abspath(__file__))
# table -> (primary key, expression that tells which copy is newer); parents before children
TABLES = {
    'content_items': ('id', '{r}.updated_at'),
    'content_voices': ('id', '{r}.updated_at'),
    'content_questions': ('id', 'greatest({r}.created_at, {r}.sent_at, {r}.answered_at)'),
    'content_tg_messages': ('message_id', '{r}.created_at'),
    'ql_jobs': ('id', '{r}.updated_at'),
    'content_settings': ('id', '{r}.updated_at'),
    'ql_control': ('id', '{r}.updated_at'),
}


def sh(*cmd, stdin=None):
    p = subprocess.run(cmd, input=stdin, capture_output=True, text=True)
    if p.returncode:
        sys.exit(f'FAILED: {cmd[0]} {cmd[1] if len(cmd) > 1 else ""}\n{p.stderr.strip()[-1500:]}')
    return p.stdout


def container(service):
    for n in sh('docker', 'ps', '--format', '{{.Names}}').split():
        if n.startswith('supabase-supabase-') and n.endswith(f'-{service}-1'):
            return n
    sys.exit(f'container not found: {service}')


def psql(sql):
    if os.environ.get('PSQL_TEST'):
        return sh('psql', os.environ['PSQL_TEST'], '-v', 'ON_ERROR_STOP=1', '-qAt', stdin=sql)
    return sh('docker', 'exec', '-i', container('db'), 'sh', '-c',
              'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAt', stdin=sql)


def secret(name):
    return os.environ.get(name) or sh('docker', 'exec', container('functions'), 'printenv', name).strip()


def http(url, data=None, headers=None, method=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers={'User-Agent': 'qlight-move', **(headers or {})}, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def export(**body):
    try:
        return json.loads(http(f'{OLD}/functions/v1/studio-export', json.dumps(body).encode(),
                               {'Content-Type': 'application/json', 'x-studio-token': secret('STUDIO_TOKEN')}))
    except urllib.error.HTTPError as e:
        sys.exit(f'FAILED: export from the old project returned {e.code}')


def staged(tables):
    """SQL that loads the hosted rows into temp tables old_<table>, with storage links pointing here."""
    out = ['set client_min_messages = warning;']
    for t in TABLES:
        rows = json.dumps(tables[t], ensure_ascii=False).replace(f'{OLD}/storage/v1/', f'{NEW}/storage/v1/')
        tag = '$ql_move$'
        assert tag not in rows
        out.append(f'create temp table old_{t} as select * from jsonb_populate_recordset(null::public.{t}, {tag}{rows}{tag}::jsonb);')
    return '\n'.join(out) + '\n'


def newer(t):
    expr = TABLES[t][1]
    return f"{expr.format(r='o')} > {expr.format(r='n')}"


def report(tables):
    sql = staged(tables)
    for t, (pk, _) in TABLES.items():
        back = newer(t).replace(' > ', ' < ')
        sql += (f"select '{t}', count(*) filter (where n.{pk} is null), count(*) filter (where {newer(t)}), "
                f"count(*) filter (where {back}) from old_{t} o left join public.{t} n using ({pk});\n")
    sql += ("select 'id clash', count(*), 0, 0 from old_content_questions o join public.content_questions n using (id) "
            "where o.created_at <> n.created_at;\n")
    for t, (pk, _) in TABLES.items():
        sql += f"select 'only here: {t}', count(*), 0, 0 from public.{t} n where not exists (select 1 from old_{t} o where o.{pk} = n.{pk});\n"
    return [l.split('|') for l in psql(sql).splitlines() if '|' in l]


def show(rep):
    print(f"{'table':<22}{'missing here':>14}{'newer on old':>14}{'newer here':>12}")
    for name, a, b, c in rep:
        if name in TABLES:
            print(f'{name:<22}{a:>14}{b:>14}{c:>12}')
    for name, a, _, _ in rep:
        if name not in TABLES and a != '0':
            print(f'{name}: {a}')


def newer_here(tables):
    """What the 'newer here' items are: status on each side and when they changed here (Kuwait time)."""
    sql = staged(tables) + (
        "select o.status || ' -> ' || n.status, count(*), to_char(min(n.updated_at at time zone 'Asia/Kuwait'), 'DD Mon HH24:MI'), "
        "to_char(max(n.updated_at at time zone 'Asia/Kuwait'), 'DD Mon HH24:MI'), "
        "count(*) filter (where (to_jsonb(n) - 'updated_at' - 'status') is distinct from (to_jsonb(o) - 'updated_at' - 'status')) "
        "from old_content_items o join public.content_items n using (id) where n.updated_at > o.updated_at group by 1 order by 2 desc;")
    rows = [l.split('|') for l in psql(sql).splitlines() if '|' in l]
    if rows:
        print('\nitems changed here after the move (status on old -> status here):')
    for st, n, a, b, other in rows:
        print(f'  {n:>3}  {st}   {a} to {b}   other fields differ: {other}')


def missing_files(files):
    here = {}
    for l in psql("select bucket_id || '|' || coalesce(metadata->>'size','') || '|' || name from storage.objects "
                  "where bucket_id in ('content-media','ql-reel-drafts');").splitlines():
        b, size, name = l.split('|', 2)
        here[(b, name)] = size
    return [f for f in files if here.get((f['bucket'], f['name'])) != str(f['size'])]


def copy_files(todo):
    key = secret('SUPABASE_SERVICE_ROLE_KEY')
    for i, f in enumerate(todo, 1):
        path = f"{f['bucket']}/{urllib.parse.quote(f['name'])}"
        if f['public']:
            src = f'{OLD}/storage/v1/object/public/{path}'
        else:
            src = export(action='sign', bucket=f['bucket'], name=f['name'])['url']
        for attempt in (1, 2, 3):
            try:
                data = http(src)
                if len(data) != int(f['size']):
                    raise OSError('size differs')
                http(f'{NEW}/storage/v1/object/{path}', data, {
                    'Authorization': f'Bearer {key}', 'apikey': key, 'x-upsert': 'true',
                    'Content-Type': f['mime'] or 'application/octet-stream', 'Cache-Control': 'max-age=3600'}, 'POST')
                break
            except OSError as e:
                if attempt == 3:
                    sys.exit(f"FAILED: {f['name']}: {e}. Nothing was switched, run it again.")
                time.sleep(3 * attempt)
        print(f'\rfiles {i}/{len(todo)}', end='', flush=True)
    print()


def import_rows(tables):
    sql = staged(tables)
    # nothing may be half-written, and the owner's bot must keep pointing at the old project until the last step
    body = ['begin;']
    for t, (pk, _) in TABLES.items():
        cols = [c for c in tables[t][0] if not (t == 'content_settings' and c == 'telegram_webhook_url')] if tables[t] else [pk]
        names = ', '.join(cols)
        sets = ', '.join(f'{c} = excluded.{c}' for c in cols if c != pk) or f'{pk} = excluded.{pk}'
        body.append(f"insert into public.{t} as n ({names}) select {names} from old_{t} on conflict ({pk}) do update set {sets} "
                    f"where {newer(t).replace('o.', 'excluded.')};")
    body.append("select setval(pg_get_serial_sequence('public.content_questions','id'), (select max(id) from public.content_questions));")
    body.append('commit;')
    psql(sql + '\n'.join(body))


def install_functions(worker_hash):
    base = f'{COMPOSE}/files/volumes/functions'
    backup = f'/root/backups/functions-{time.strftime("%Y%m%d-%H%M%S")}'
    for f in FUNCTIONS:
        src, dst = f'{HERE}/../functions/{f}', f'{base}/{f}'
        if not os.path.isfile(f'{src}/index.ts'):
            sys.exit(f'FAILED: {src} not found')
        if os.path.isdir(dst):
            shutil.copytree(dst, f'{backup}/{f}')
        shutil.copytree(src, dst, dirs_exist_ok=True)
    env = f'{COMPOSE}/files/functions-secrets.env'
    text = open(env).read()
    if 'QL_WORKER_HASH=' not in text:
        with open(env, 'a') as fh:
            fh.write(('' if text.endswith('\n') else '\n') + f"QL_WORKER_HASH='{worker_hash}'\n")
    name = container('functions')
    label = lambda k: sh('docker', 'inspect', '-f', '{{index .Config.Labels "com.docker.compose.' + k + '"}}', name).strip()
    files = [x for f in label('project.config_files').split(',') for x in ('-f', f)]
    sh('docker', 'compose', '-p', label('project'), '--project-directory', label('project.working_dir'), *files,
       'up', '-d', '--no-deps', '--force-recreate', label('service'))
    for _ in range(40):
        try:
            http(f'{NEW}/functions/v1/content-events', b'{}', {'Content-Type': 'application/json'}, timeout=20)
        except urllib.error.HTTPError as e:
            if e.code == 401:
                print('functions installed (old copies in ' + backup + ')')
                return
        except OSError:
            pass
        time.sleep(3)
    sys.exit('FAILED: functions did not come back after the restart. Nothing was switched.')


def publisher_units():
    """How the Codex publisher is started: systemd units and containers that mention its folder."""
    p = subprocess.run(['grep', '-rlsF', PUBLISHER_DIR, '/etc/systemd/system'], capture_output=True, text=True)
    units = sorted({os.path.basename(f) for f in p.stdout.split() if f.endswith('.service')})
    boxes = []
    for n in sh('docker', 'ps', '--format', '{{.Names}}').split():
        if PUBLISHER_DIR in sh('docker', 'inspect', '-f', '{{json .Mounts}} {{json .Config.Cmd}}', n):
            boxes.append(n)
    return units, boxes


def show_publisher():
    print('\nCodex publisher:', 'uses the old project' if REF in open(PUBLISHER).read() else 'does not use the old project')
    units, boxes = publisher_units()
    print('  started by systemd:', ', '.join(units) or '-', '| containers:', ', '.join(boxes) or '-')
    p = subprocess.run(['ps', '-eo', 'pid,ppid,lstart,comm,args'], capture_output=True, text=True)
    for l in p.stdout.splitlines():
        if 'publisher.cjs' in l:
            print('  running:', l.split('publisher.cjs')[0].strip()[-90:] + 'publisher.cjs')


def move_publisher():
    text = open(PUBLISHER).read()
    if REF not in text:
        return
    units, boxes = publisher_units()
    if not units and not boxes:
        print('NOTE: the Codex publisher was left on the old project (unknown how it is started)')
        return
    shutil.copy2(PUBLISHER, f'/root/backups/publisher-{time.strftime("%Y%m%d-%H%M%S")}.cjs')
    # rewritten in place: keeps owner, mode and any container bind mount
    with open(PUBLISHER, 'w') as fh:
        fh.write(text.replace(OLD, NEW))
    for u in units:
        sh('systemctl', 'restart', u)
    for n in boxes:
        sh('docker', 'restart', n)
    print('Codex publisher moved')


def switch_bot():
    psql('update public.content_settings set telegram_webhook_url = null where id = 1;')
    http(f'{NEW}/functions/v1/content-studio', b'{"action":"tick"}', {'Content-Type': 'application/json'})
    url = psql('select telegram_webhook_url from public.content_settings where id = 1;').strip()
    if url != f'{NEW}/functions/v1/content-studio':
        sys.exit('FAILED: the bot did not move, it is still on the old project')
    print('Telegram bot now on', NEW)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode not in ('check', 'run'):
        sys.exit(__doc__)
    data = export(action='export')
    rep = report(data['tables'])
    show(rep)
    todo = missing_files(data['files'])
    print(f"files to copy: {len(todo)} ({sum(int(f['size']) for f in todo) / 1e6:.0f} MB)")
    if any(r[0] == 'id clash' and r[1] != '0' for r in rep):
        sys.exit('STOP: the same question numbers exist on both sides. Nothing was changed.')
    if mode == 'check':
        newer_here(data['tables'])
        show_publisher()
        print('\nCHECK DONE, nothing was changed')
        return
    install_functions(data['worker_hash'])
    copy_files(todo)
    # rows last, from a fresh export, so the gap before the bot moves is seconds
    import_rows(export(action='export')['tables'])
    switch_bot()
    move_publisher()
    show(report(export(action='export')['tables']))
    print('\nMOVE DONE')


if __name__ == '__main__':
    main()
