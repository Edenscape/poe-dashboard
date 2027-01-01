#!/usr/bin/env python3
"""publish.py <out dir> <saved reads of the live dashboard ...> [--pics pics_data.js] [--over]
Publishing to the live dashboard, and the check that it matches main: one command for both (2 Jan 2027). It makes every part of the live
dashboard from this repository, holds each against what the live dashboard has, and names what is behind. Only a chat can reach the live
dashboard, so the chat reads before and writes after; this changes nothing there.

1. Read it, each saved to a file (as_file; a list can stop early: go on with its cursor and give both files), in any order:
   db_list  files  datasets  data/team  data/team/level  data/team/changelog   and   list_assets
2. Run this on a clean, pushed main. It prints where every part goes and what is behind, and writes <out>/publish.json.
3. Publish from publish.json: "uploads" with upload_asset, then each list in "writes" with db_write_files, in that order, one call at a time.
   Refused, as a document changed in between? Another chat was publishing: start again at 1.
   Uploaded something? Read list_assets again and repeat 2: the address of the new file then goes into its dataset.
4. Do 1 and 2 again. Done when it says LEVEL (exit code 0; 1 something is behind; 2 something was not read, so it cannot say).

The picture sheets and the dashboard's own address are in no file here: both are taken from the live asc_art.js. --pics gives new sheets
(local/tools/skill_art.py --live). A part written on the live dashboard after its last change here is held back: find out whose work it is, then --over.
The three price files belong to the morning copy, and are left alone."""
import datetime, hashlib, json, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); DATA = os.path.join(ROOT, 'local', 'data')
sys.path.insert(0, os.path.join(ROOT, 'local')); sys.dont_write_bytecode = True; import build_download
CAP, CALL = 262144, 900000   # bytes: what one stored document may have, and what goes into one call (the tool takes 960 KiB)
MORNING = sorted(build_download.REMOTE)   # reshaped by the scheduled task
NOT_LIVE = {'gems_db': 'only the app has it', 'changelog': 'a collection of its own, one document an entry'}
MARK = '/* ===== pics_data.js (folded in by live_fold.py) ===== */\n'; LINK = re.compile(r'\nwindow\.DASH_LINK = "([^"\n]*)";\n')
KINDS = {'files': 'page files', 'data/team': 'analysis guide', 'data/team/level': 'levelling plans', 'datasets': 'crafting and tree data', 'data/team/changelog': 'change log'}
ORDER = ['datasets', 'data/team/level', 'data/team', 'files', 'data/team/changelog']   # a page that is new finds its data there already
SOURCE = {'files': ['dashboard', 'local/boot.html', 'local/tools/live_fold.py'], 'data/team': ['analysis', 'local/tools/live_kit.py'], 'data/team/level': ['local/data/level_plans.json', 'local/data/build_ids.json', 'local/tools/live_fold.py']}
rd = lambda p: open(p, encoding='utf-8').read()
when = lambda s: datetime.datetime.fromisoformat(re.sub(r'\.\d+', '', s).replace('Z', '+00:00')).timestamp()
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
size = lambda o: len(json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode())

def kind_of(row):
    """Which list a saved row came from: the saved file does not say."""
    i, d = row['id'], row.get('data') or {}
    if re.fullmatch(r'[\w-]+\.(js|css|html)', i): return 'files'
    if i.startswith('analysis_'): return 'data/team'
    if i == 'ids' or re.fullmatch(r'plans(_\d+)?', i): return 'data/team/level'
    if isinstance(d.get('source'), dict): return 'datasets'
    if 'at' in d and 'title' in d: return 'data/team/changelog'

def read(paths):
    """{list: {id: row}} and the uploaded files, from the saved reads"""
    live, assets = {}, None
    for p in paths:
        t = rd(p).strip()
        try: one = json.loads(t)
        except ValueError: one = None
        if isinstance(one, dict) and 'assets' in one: assets = (assets or []) + one['assets']; continue
        for l in t.split('\n'):
            if not l.startswith('{'): continue
            row = json.loads(l)
            if 'id' not in row: continue
            k = kind_of(row)
            if not k: print('not a part of this repository, left alone:', row['id']); continue
            was = live.setdefault(k, {}).get(row['id'])
            if not was or row.get('version', 0) >= was.get('version', 0): live[k][row['id']] = row
    return live, assets

def tool(name, *a):
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, name), *a], capture_output=True, text=True, encoding='utf-8')
    if r.returncode: sys.exit(name + ' failed: ' + (r.stderr or r.stdout)[-600:])

def make(out, pics, link):
    """Every part, as {(list, id): document}. The data files go up whole, so theirs is a path"""
    for d in ('page', 'kit'): shutil.rmtree(os.path.join(out, d), ignore_errors=True)
    os.makedirs(out, exist_ok=True); p = os.path.join(out, 'pics_data.js'); open(p, 'w', encoding='utf-8', newline='').write(pics)
    page, kit = os.path.join(out, 'page'), os.path.join(out, 'kit'); tool('live_fold.py', os.path.join(ROOT, 'dashboard'), p, page, *([link] if link else [])); tool('live_kit.py', kit); parts = {}
    for f in sorted(os.listdir(page)):
        if f.endswith('.json'): parts['data/team/level', f[:-5].replace('level_plans', 'plans')] = json.loads(rd(os.path.join(page, f)))
        elif re.fullmatch(r'[\w-]+\.(js|css|html)', f) and f != 'pics_data.js': parts['files', f] = {'text': rd(os.path.join(page, f))}
    parts['data/team/level', 'ids'] = json.loads(rd(os.path.join(DATA, 'build_ids.json')))
    for f in sorted(os.listdir(kit)): parts['data/team', f[:-5]] = json.loads(rd(os.path.join(kit, f)))
    for ds, f in build_download.FILES.items():
        if ds not in MORNING and ds not in NOT_LIVE: parts['datasets', ds] = os.path.join(DATA, f + '.json')
    for e in json.loads(rd(os.path.join(DATA, 'changelog.json'))): parts['data/team/changelog', e['id']] = {k: v for k, v in e.items() if k != 'id'}
    big = ['%s/%s has %d bytes' % (*k, size(v)) for k, v in parts.items() if isinstance(v, dict) and size(v) > CAP]
    if big: sys.exit('over the %d bytes a stored document may have: %s' % (CAP, ', '.join(big)))
    return parts

def compare(parts, live, assets, now):
    """What is behind: {path, why, and doc (what to write) or upload (the file to put up first)}"""
    behind, url = [], {a['url']: a for a in assets or []}; titles = {r['data'].get('title') for r in live.get('data/team/changelog', {}).values() if r.get('data')}
    clean = lambda k, d: {x: v for x, v in d.items() if not (k == 'data/team' and x in ('built_at', 'version'))}   # the guide's time of making says nothing
    for (k, i), want in parts.items():
        if k not in live or (k == 'datasets' and assets is None): continue   # not read: said by the caller
        row = live[k].get(i); have = (row or {}).get('data'); b = {'path': k + '/' + i, 'list': k, 'row': row}
        if row and have is None: b['why'] = 'could not be read whole: read it by itself with db_get'; b['unread'] = True
        elif k == 'datasets':
            s, a = sha(want), url.get(((have or {}).get('source') or {}).get('url'))
            if a and s in (a['sha256'], a.get('source_sha256')): continue
            b['why'] = 'another file than local/data/' + os.path.basename(want) if a else 'not there' if not row else 'points at a file that is not uploaded'
            up = next((u for u, x in url.items() if s in (x['sha256'], x.get('source_sha256'))), None)
            if not row: b['hand'] = 'a new dataset: write its document by hand (title, description, source), as the others have it'
            elif up: b['doc'] = dict(have, source=dict(have['source'], url=up), updated=dict(have.get('updated') or {}, at=now))
            if not up: b['upload'] = want
        elif k == 'data/team/changelog':
            if row and all(have.get(x) == v for x, v in want.items()) and ('short' in have) == ('short' in want): continue
            if not row and want['title'] in titles: continue   # written there by hand under another id, 22 and 23 Dec 2026
            b['doc'] = {'character': '', **{x: v for x, v in (have or {}).items() if x != 'short'}, **want}; b['why'] = 'other words or date' if row else 'not there'
        else:
            if row and clean(k, have) == clean(k, want): continue
            b['doc'] = want; b['why'] = 'different' if row else 'not there'
            if row and k == 'data/team': n = [f for f in {**have['files'], **want['files']} if have['files'].get(f) != want['files'].get(f)]; b['why'] += ': ' + ', '.join(sorted(n)[:12]) + (' and %d more' % (len(n) - 12) if len(n) > 12 else '')
        behind.append(b)
    return behind

def extra(parts, live):
    """On the live dashboard and not made here: what an older main left behind"""
    return [k + '/' + i for k in ('files', 'data/team', 'data/team/level') for i in live.get(k, {}) if (k, i) not in parts and i != 'analysis_own']

def lost(parts, assets):
    """Pictures the page names that are not uploaded"""
    have = {a['url'] for a in assets}; return sorted({u for (k, _), d in parts.items() if k == 'files' for u in re.findall(r'/_blob/[0-9a-f]{32}', d['text'])} - have)

def publish(out, behind):
    """publish.json: the files to upload, and the writes in calls that fit"""
    d = os.path.join(out, 'write'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d); calls, room = [], 0
    for b in sorted((b for b in behind if 'doc' in b), key=lambda b: ORDER.index(b['list'])):
        p = os.path.abspath(os.path.join(d, b['path'].replace('/', '__') + '.json')); open(p, 'w', encoding='utf-8').write(json.dumps(b['doc'], ensure_ascii=False, separators=(',', ':'))); n = size(b['doc'])
        if not calls or room + n > CALL or len(calls[-1]) == 50: calls.append([]); room = 0
        room += n; calls[-1].append(dict({'op': 'set', 'path': b['path'], 'file_path': p}, **({'ifVersion': b['row']['version']} if b['row'] else {})))
    ups = [{'path': b['upload'], 'name': os.path.basename(b['upload'])} for b in behind if 'upload' in b]
    json.dump({'uploads': ups, 'writes': calls}, open(os.path.join(out, 'publish.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1); return ups, calls

def git(*a): return subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True).stdout.strip()
def not_main():
    """Why this copy is not main as others have it, or ''"""
    if subprocess.run(['git', '-C', ROOT, 'fetch', '-q', 'origin', 'main'], capture_output=True).returncode: return 'GitHub could not be asked for the newest main'
    if git('status', '--porcelain'): return 'there are changes here that are not committed'
    if git('rev-parse', 'HEAD') != git('rev-parse', 'FETCH_HEAD'): return 'this copy is not the newest main: pull, or push what is here'
    return ''

def main():
    a = sys.argv[1:]; over = '--over' in a; a = [x for x in a if x != '--over']; pics = None
    if '--pics' in a: i = a.index('--pics'); pics = rd(a[i + 1]); del a[i:i + 2]
    if len(a) < 2: sys.exit(__doc__)
    want = re.search(r'terser@(\d[\d.]*\d)', rd(os.path.join(ROOT, 'README.md')))[1]; t = os.environ.get('TERSER') or shutil.which('terser')
    if not t or subprocess.run([t, '--version'], capture_output=True, text=True).stdout.split()[-1:] != [want]: sys.exit('this needs terser %s, as another one writes every file differently: npm install -g terser@%s' % (want, want))
    out = os.path.abspath(a[0]); live, assets = read(a[1:]); art = ((live.get('files', {}).get('asc_art.js') or {}).get('data') or {}).get('text', ''); link = LINK.search(art)
    if MARK not in art or not link: sys.exit('the live asc_art.js was not read, or has no picture sheets or address in it: read the list `files` whole. Nothing was made')
    if os.path.exists(os.path.join(out, 'publish.json')): os.remove(os.path.join(out, 'publish.json'))
    parts = make(out, pics if pics is not None else LINK.sub('', art.split(MARK, 1)[1]), link[1]); now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    unread = [k for k in KINDS if k not in live] + (['the uploaded files (list_assets)'] if assets is None else []); behind = compare(parts, live, assets, now)
    unread += [b['path'] + ', ' + b['why'] for b in behind if b.get('unread')]; behind = [b for b in behind if not b.get('unread')]
    print('main at', git('log', '-1', '--format=%h %s')); print('\nWhere each part goes:')
    for k in ORDER:
        ids = [i for (x, i) in parts if x == k]; print('  %-24s %-22s %s' % (KINDS[k], k + '/', '%d entries' % len(ids) if k == 'data/team/changelog' else ', '.join(ids)))
    for ds in MORNING:
        r = live.get('datasets', {}).get(ds)
        if r and r.get('data'): print('  left to the morning copy: %s, prices of %s' % (ds, (r['data'].get('updated') or {}).get('at', 'no date')))
    held = []
    for b in behind:
        src = SOURCE.get(b['list']) or (['local/data/' + build_download.FILES[b['path'].split('/')[1]] + '.json'] if b['list'] == 'datasets' else None); t = git('log', '-1', '--format=%ct', '--', *src) if src else ''
        if b['row'] and t and when(b['row']['updatedAt']) > int(t) and 'upload' not in b and not over and b['list'] != 'datasets': held.append(b)
    print('\n%d behind:' % len(behind) if behind else '\nNothing that was read is behind.')
    for b in behind: print('  %s: %s%s%s' % (b['path'], b['why'], '. ' + b['hand'] if 'hand' in b else '', '. HELD BACK: written there after its last change here. Find out whose work it is, then --over' if b in held else ''))
    for p in extra(parts, live): print('  not made here any more, an older main may have left it: ' + p)
    if assets is not None and lost(parts, assets): print('  pictures the page names that are not uploaded: ' + ', '.join(lost(parts, assets)))
    for u in unread: print('  NOT READ: ' + u)
    why = not_main()
    if why: print('\nNO publish.json: ' + why + '. What is published has to be on main first.')
    elif behind:
        ups, calls = publish(out, [b for b in behind if b not in held]); print('\n%s: %d to upload first, %d documents in %d calls' % (os.path.join(out, 'publish.json'), len(ups), sum(map(len, calls)), len(calls)))
    if not behind and not unread and not why: print('\nLEVEL: the live dashboard is the same as main.')
    sys.exit(1 if behind else 2 if unread or why else 0)

if __name__ == '__main__': main()
