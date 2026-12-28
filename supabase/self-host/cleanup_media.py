#!/usr/bin/env python3
"""Delete the owner-approved leftovers in content-media (cleanup_media_2026-12.tsv). Run on the server as root.

  python3 cleanup_media.py check    show what would be deleted and what would be skipped
  python3 cleanup_media.py delete   delete the files that pass every check

A file is skipped unless its size is unchanged, the reel's main video is in storage and stays, and nothing
uses it: old versions and copies must not be linked from any reel, previews only from published reels.
"""
import json, os, sys, urllib.request

import move_studio as m

LIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cleanup_media_2026-12.tsv')
BUCKET = 'content-media'


def path(url):
    return (url or '').split(f'/{BUCKET}/', 1)[-1].split('?')[0]


def plan():
    want = [l.rstrip('\n').split('\t') for l in open(LIST, encoding='utf-8') if l.strip() and l[0] != '#']
    names = {w[2] for w in want}
    have = dict(json.loads(m.psql(
        f"select coalesce(json_agg(json_build_array(name, metadata->>'size')), '[]') from storage.objects where bucket_id = '{BUCKET}';")))
    items = json.loads(m.psql(
        "select coalesce(json_agg(json_build_array(status, media_url, cover_url, preview_url)), '[]') from public.content_items;"))
    ok, skip = [], []
    for group, size, name, main in want:
        uses = [i for i in items if name in (path(i[1]), path(i[2]), path(i[3]))]
        if name not in have:
            why = 'already gone'
        elif have[name] != size:
            why = 'the file changed'
        elif group == 'preview':
            mains = [path(i[1]) for i in uses]
            if not uses or any(i[0] != 'published' for i in uses):
                why = 'not a published reel'
            elif any(name in (path(i[1]), path(i[2])) for i in uses):
                why = 'it is the main file'
            elif any(x not in have or x in names for x in mains):
                why = 'main video missing'
            else:
                why = ''
        elif uses:
            why = 'linked from a reel'
        elif main not in have or main in names:
            why = 'main video missing'
        else:
            why = ''
        (skip if why else ok).append((group, int(size), name, why))
    return ok, skip


def delete(names):
    key = m.secret('SUPABASE_SERVICE_ROLE_KEY')
    for i in range(0, len(names), 25):
        req = urllib.request.Request(f'{m.NEW}/storage/v1/object/{BUCKET}', json.dumps({'prefixes': names[i:i + 25]}).encode(),
                                     {'Authorization': f'Bearer {key}', 'apikey': key, 'Content-Type': 'application/json',
                                      'User-Agent': 'qlight-cleanup'}, method='DELETE')
        urllib.request.urlopen(req, timeout=120).read()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode not in ('check', 'delete'):
        sys.exit(__doc__)
    ok, skip = plan()
    for g in ('old', 'copy', 'preview'):
        l = [x for x in ok if x[0] == g]
        print(f'{g:<8} {len(l):>3} files {sum(x[1] for x in l) / 1e6:>5.0f} MB')
    for g, _, name, why in skip:
        print(f'SKIP {name}: {why}')
    if mode == 'check':
        print('CHECK DONE, nothing was deleted')
        return
    names = [x[2] for x in ok]
    delete(names)
    gone = "', '".join(n.replace("'", "''") for n in names if n)
    left = int(m.psql(f"select count(*) from storage.objects where bucket_id = '{BUCKET}' and name in ('{gone}');"))
    if left:
        sys.exit(f'FAILED: {left} of {len(names)} files are still there')
    # the bot falls back to the main video when a reel has no preview; updated_at stays as it is
    m.psql(f"update public.content_items set preview_url = null where status = 'published' "
           f"and split_part(split_part(preview_url, '/{BUCKET}/', 2), '?', 1) in ('{gone}');")
    print(f'DELETE DONE: {len(names)} files, {sum(x[1] for x in ok) / 1e6:.0f} MB, skipped {len(skip)}')


if __name__ == '__main__':
    main()
