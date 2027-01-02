#!/usr/bin/env python3
"""refresh.py: is everything still true? For after a patch, in a new league, or whenever the owner asks ("check it is still relevant").

  refresh.py                  changes nothing. Says what is out of date: the data (every data script is run on a copy and compared) and the
                              rules written by hand (rules.json), each with the reason, where it is and how to check it. 2 to 4 minutes
  refresh.py --update         the same, and keeps the new data; then builds the page and runs the unit checks. The rules are left to a person
  refresh.py --ok ID [ID..]   these rules were looked at and hold (or were corrected): the list is quiet about them until their ground moves
  refresh.py --night          for the nightly job: has the game moved on since the last look? Writes the answer to cr_prices.json ("game"), which the
                              page reads (game_moved in src/guide.js). Asks two small pages; only a small update of the game makes it look at everything
  --json FILE                 the answer as JSON too          --keep   use the game files fetched last time (for trying things out)

Needs git, node and the network; --update also terser (README). Ends with 0 when nothing is left to do, 1 when something is, 2 when something could
not be looked at: that is never the same as "still true".

How a hand-written rule is known to be old (rules.json, "when"):
  text      the game's own words it rests on ("watch") are not what they were when it was last looked at. The list shows both
  patch     a new patch: its first three numbers. For rules the game's files say nothing about
  league    a new league
  <number>  that many days have gone by. For what players find out as a league goes on
seen.json is what was true at the last look: written by this script only."""
import collections, datetime, hashlib, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import pin; ROOT = os.path.dirname(os.path.dirname(HERE)); TOOLS = os.path.join('local', 'tools')
RULES, SEEN = os.path.join(HERE, 'rules.json'), os.path.join(HERE, 'seen.json')
CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'poe-dashboard-refresh'); GAME = os.path.join(CACHE, 'game')
SITE = 'https://repoe-fork.github.io/poe2/'; RAW = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/'; POBGIT = 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git'
TODAY = datetime.date.today().isoformat()
FILES = {n: n for n in ('mods', 'base_items', 'skills', 'skill_gems', 'keywords', 'augments', 'default_monster_stats')}; FILES.update(atlas='passive_skill_trees/Atlas', genesis='passive_skill_trees/BrequelTree')
load = lambda p: json.load(open(p, encoding='utf-8'))
def dump(p, o, **k): open(p, 'w', encoding='utf-8', newline='\n').write(json.dumps(o, ensure_ascii=False, **k) + '\n')
def clean(t): return ' '.join(re.sub(r'\[(?:[^\]|]*\|)?([^\]]*)\]', r'\1', re.sub(r'<[^>]*>', '', str(t or ''))).split())
short = lambda v: '.'.join(str(v or '').split('.')[:3])
num = lambda v: [int(x) for x in re.findall(r'\d+', str(v or ''))]

def fetch(url, to=None):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'poe-dashboard'}), timeout=180) as r: b = r.read()
            if to: open(to, 'wb').write(b)
            return b.decode('utf-8', 'replace')
        except Exception:
            if i == 2: raise
            time.sleep(2 + 3 * i)

def latest_tree(names): return max((n for n in names if re.fullmatch(r'\d+_\d+', n)), key=num)
def sources(seen, keep):
    """the game's files, Path of Building's newest tree and the one our tree data was made from, and poe2brain. Returns what is live now"""
    now = os.path.join(CACHE, 'now.json')
    if keep and os.path.exists(now): return load(now)
    shutil.rmtree(GAME, ignore_errors=True); os.makedirs(GAME)
    N = {'patch': fetch(SITE + 'version.txt').strip()}
    for n, f in FILES.items(): fetch(SITE + f + '.min.json', os.path.join(GAME, n + '.json'))
    L = json.loads(fetch('https://poe.ninja/poe2/api/data/index-state')).get('economyLeagues', [])
    N['league'] = next((l['name'] for l in L if l.get('indexed') and not l.get('hardcore')), None)   # as prices.py
    N['pob'] = subprocess.run(['git', 'ls-remote', POBGIT, 'refs/heads/dev'], capture_output=True, text=True, check=True).stdout.split()[0]
    N['tree'] = latest_tree(re.findall(r'"(\d+_\d+)"', re.search(r'treeVersionList = \{([^}]*)\}', fetch(RAW + N['pob'] + '/src/GameVersions.lua')).group(1)))
    fetch(RAW + '%s/src/TreeData/%s/tree.json' % (N['pob'], N['tree']), os.path.join(GAME, 'tree_new.json'))
    fetch(RAW + '%s/src/TreeData/%s/tree.json' % (seen['pob'], seen['tree']), os.path.join(GAME, 'tree_old.json'))
    for f in ('crossbow', 'sceptre'): fetch(RAW + '%s/src/Data/Bases/%s.lua' % (N['pob'], f), os.path.join(GAME, f + '.lua'))
    b = os.path.join(CACHE, 'poe2brain')
    if os.path.isdir(os.path.join(b, '.git')): subprocess.run(['git', '-C', b, 'pull', '-q', '--ff-only'], check=True, capture_output=True)
    else: subprocess.run(['git', 'clone', '-q', '--depth', '1', 'https://github.com/lifan-builds/poe2brain.git', b], check=True, capture_output=True)
    import sqlite3
    N['brain'] = dict(sqlite3.connect(os.path.join(b, 'data', 'poe2.sqlite')).execute("select * from meta where key='patch'").fetchall()).get('patch', '')
    for f in os.listdir(GAME):
        if f.endswith('.json'): load(os.path.join(GAME, f))   # a page that is no data (a site that is down says so in HTML) stops it here
    dump(now, N); return N

BRAIN = ['src', 'data', 'pyproject.toml', 'scripts/gamedata', 'scripts/sync_gamedata.py']   # what the analysis installs or runs of poe2brain: its README, docs, tests and packaging are left out
def brain_news(b, pin):
    """what changed in poe2brain (the clone b) after the pinned commit, in what we use of it: [day and title, newest first]. [] when nothing did, or it was
    taken back since. None when it could not be compared"""
    g = lambda *a: subprocess.run(['git', '-C', b, *a], capture_output=True, text=True, encoding='utf-8', errors='replace', check=True).stdout.strip()
    try:
        if g('rev-parse', '--is-shallow-repository') == 'true': g('fetch', '-q', '--unshallow', '--filter=blob:none', 'origin')   # the titles need the history, not the old files
        if not g('diff', '--name-only', '--no-renames', pin, 'HEAD', '--', *BRAIN): return []
        return g('log', '--no-merges', '--date=short', '--format=%ad %s', pin + '..HEAD', '--', *BRAIN).splitlines() or ['an older or rewritten version']
    except (subprocess.CalledProcessError, OSError): return None

def brain_cut(b):
    """has the newest poe2brain (the clone b) lost the engine the analysis runs on? Then there is nothing to move to, whatever changed in it (since 29 Dec 2026)"""
    return subprocess.run(['git', '-C', b, 'cat-file', '-e', 'HEAD:' + pin.NEEDS], capture_output=True).returncode != 0
POBUSE = ['src/Modules', 'src/Data', 'src/Classes', 'src/TreeData']   # what moves a number: its looks, manifest and docs are left out
def pob_news(b, pin, new):
    """the same for Path of Building, from a clone without files (b) that goes back to the pinned commit"""
    g = lambda *a: subprocess.run(['git', '-C', b, *a], capture_output=True, text=True, encoding='utf-8', errors='replace', check=True, timeout=300).stdout.strip()
    try:
        if not os.path.isdir(b): os.makedirs(b); g('init', '-q'); g('remote', 'add', 'origin', POBGIT)
        g('fetch', '-q', '--filter=blob:none', '--depth=400', 'origin', new)
        return [l for l in g('log', '--no-merges', '--date=short', '--format=%ad %s', pin + '..' + new, '--', *POBUSE).splitlines()]
    except (subprocess.SubprocessError, OSError): return None

# ---------- the data: every script on a copy, in this order (each reads what the ones before it wrote) ----------
def steps(N):
    py = lambda f, *a: [sys.executable, '-X', 'utf8', os.path.join(TOOLS, f), *a]; db = os.path.join(CACHE, 'poe2brain', 'data', 'poe2.sqlite'); T, O = (os.path.join(GAME, 'tree_%s.json' % k) for k in ('new', 'old'))
    old = num(N['brain'])[:3] < num(N['patch'])[:3] and 'poe2brain\'s database is still from %s: it would bring back old words. words.py covers it from the game files' % N['brain']
    return [('Mods, tiers, bases and essences', py('game_data.py', '--from', GAME), None), ('Implicits', py('implicits.py', '--from', GAME), None), ('Which bases are worth crafting on', py('bases.py', '--from', GAME), None),
            ('Raw numbers of weapons and armour', py('base_stats.py', '--from', GAME), None), ('Passive tree', py('tree.py', T, O), None), ('Locked passives', py('locks.py', T), None),
            ('Gem table', py('gems.py', '--db', db), old), ('Explanations', py('explain.py', '--db', db), old), ('Gem and passive wording', py('words.py', GAME, T, O), None),
            ('How often mods roll', py('weights.py'), None), ('Trade filters', py('trade_ids.py', '--ee2', os.path.join(CACHE, 'poe2brain', 'data', 'ee2')), None), ('Mod odds for the analysis', ['node', os.path.join(TOOLS, 'mod_odds.js')], None),
            ('What top players wear', py('worn.py'), None)]
def copy(to):
    L = subprocess.run(['git', '-C', ROOT, 'ls-files', '-co', '--exclude-standard'], capture_output=True, text=True, check=True).stdout.splitlines()
    for f in L:
        if os.path.isfile(os.path.join(ROOT, f)): os.makedirs(os.path.join(to, os.path.dirname(f)), exist_ok=True); shutil.copy(os.path.join(ROOT, f), os.path.join(to, f))
    return L
def state(d, L): return {f: hashlib.sha1(open(os.path.join(d, f), 'rb').read()).hexdigest() for f in L if f.startswith(('local/data/', 'dashboard/', 'src/', 'analysis/references/')) and os.path.isfile(os.path.join(d, f))}
def data(N, tmp):
    L = copy(tmp); out, was = [], state(tmp, L)
    for name, cmd, skip in steps(N):
        if skip: out.append({'name': name, 'state': 'skipped', 'note': skip}); continue
        size = {f: os.path.getsize(os.path.join(tmp, f)) for f in was}
        try: r = subprocess.run(cmd, cwd=tmp, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900); bad = r.returncode and (r.stderr or r.stdout).strip()[-400:]; said = r.stdout
        except subprocess.TimeoutExpired: bad, said = 'it took over 15 minutes', ''
        now = state(tmp, L); moved = [f for f in now if now[f] != was[f]]
        lost = [f for f in was if f not in now or os.path.getsize(os.path.join(tmp, f)) < .7 * size[f]]   # a source that answers with half of it is not news
        if not bad and lost: bad = 'it would leave %s much smaller than it was' % ', '.join(lost)
        if bad:   # nothing of a step that failed stays: the ones after it work on what was there
            for f in was:
                if now.get(f) != was[f]: shutil.copy(os.path.join(ROOT, f) if f not in DONE else DONE[f], os.path.join(tmp, f))
            out.append({'name': name, 'state': 'failed', 'note': bad}); continue
        for f in moved: DONE[f] = os.path.join(tmp + '-ok', f.replace('/', '~')); os.makedirs(tmp + '-ok', exist_ok=True); shutil.copy(os.path.join(tmp, f), DONE[f])
        out.append({'name': name, 'state': 'old' if moved else 'ok', 'files': moved, 'note': '\n'.join(l[:300] for l in said.strip().splitlines()[-25:]) if moved else ''}); was = now
    return out
DONE = {}   # a file a step changed -> the copy it left

# ---------- the rules written by hand ----------
def words(G):
    """the game's own text for everything a rule can watch: kind -> name -> text"""
    W = collections.defaultdict(dict)
    for b in G('base_items').values():
        p = b.get('properties') or {}
        if b.get('release_state') == 'released' and p.get('description'): W['item'].setdefault(b['name'], clean(p['description'] + ' ' + (p.get('directions') or '')))
    for k in G('keywords').values():
        if k.get('term') and k.get('definition'): W['keyword'].setdefault(clean(k['term']), clean(k['definition']))
    S = G('skills')
    for g in G('skill_gems').values():
        b = g['base_item']; a = [(S.get(k) or {}).get('active_skill') or {} for k in g.get('grants_skills') or []]
        if b.get('release_state') != 'released' or not g.get('crafting_types'): continue
        W['gem'].setdefault(b['display_name'], clean(g.get('support_text') or (a[0].get('description') if a else '')))
        W['gem-name'][b['display_name']] = 'a gem'
        if any('Travel' in (x.get('types') or []) for x in a): W['travel'][b['display_name']] = 'a travel skill'
    for k, n in G('tree_new')['nodes'].items():
        o = n.get('options') or []; o = list(o.values()) if isinstance(o, dict) else o
        W['passive'][k] = clean(' / '.join([n.get('name') or ''] + (n.get('stats') or []) + [s for x in o if isinstance(x, dict) for s in x.get('stats') or []]))
    for t in ('atlas', 'genesis'):
        for k, n in G(t)['passives'].items():
            tx = n.get('stat_text'); W[t][k] = clean('%s: %s' % (n.get('name'), ' / '.join(tx) if tx else ', '.join('%s %s' % x for x in sorted((n.get('stats') or {}).items()))))
    M = G('mods')
    for k, m in M.items(): W['mod'][k] = clean(m.get('text')) + ' ' + ', '.join('%s %s to %s' % (s['id'], s['min'], s['max']) for s in m.get('stats') or [])
    for k, m in M.items():   # the top tier of every Waystone modifier, by its name: the tiers are numbered at the end of the id
        if k.startswith('Map') and m.get('domain') == 'area' and m.get('name') and m.get('text'):
            n, at = clean(m['name']), num(k)[-1:] or [0]
            if n not in W['waystone'] or at > W['waystone'][n][0]: W['waystone'][n] = (at, clean(m['text']))
    W['waystone'] = {k: v[1] for k, v in W['waystone'].items()}
    for l, r in (G('default_monster_stats')).items(): W['monster'][l] = 'life %s, damage %.2f' % (r['life'], r['physical_damage'])
    for n in load(os.path.join(ROOT, 'local', 'data', 'cr_prices.json'))['prices']: W['currency'][n] = 'traded'
    D = lambda n: load(os.path.join(ROOT, 'local', 'data', n + '.json')); art, lab, bases = {k.lower() for k in D('item_art')}, set(D('modtiers')['bases']), [b['n'] for b in D('cr_index')['bases']]
    for n in bases + [u['name'] for u in D('uniq_prices')]:
        if n.lower() not in art: W['picture'][n] = 'has no picture'
    for n in bases:
        if n not in lab: W['label'][n] = 'has no tier labels'
    return W
def watched(rule, W):
    """what a rule watches, with today's words. "*" is everything of a kind, /x/ is what matches"""
    out = {}
    for kind, names in (rule.get('watch') or {}).items():
        for n in names:
            hit = list(W[kind]) if n == '*' else [k for k in W[kind] if re.search(n[1:-1], k)] if n[0] == n[-1] == '/' else [n]
            for k in hit: out[kind + ':' + k] = W[kind].get(k)
    return out
def judge(rule, W, seen, N, root=ROOT, today=None):
    """why a rule has to be looked at: a list of reasons, empty when its ground has not moved"""
    s = (seen.get('rules') or {}).get(rule['id']); why = []
    for w in rule['where']:
        f, _, mark = w.partition('#'); p = os.path.join(root, f)
        if not os.path.exists(p) or mark and mark not in open(p, encoding='utf-8').read(): why.append('rules.json is out of date: %s is not there any more' % w)
    if not s: return why + ['nobody has looked at it since this list was made']
    now, was = (watched(rule, W), s.get('text') or {}) if 'text' in rule['when'] else ({}, {}); diff = [k for k in sorted(set(now) | set(was)) if now.get(k) != was.get(k)]
    if diff:
        name = lambda k: k.split(':', 1)[1] if not k.split(':', 1)[1].isdigit() else (now.get(k) or was.get(k) or k).split(':')[0].split(' / ')[0]
        if len(diff) > 12 and set(rule['watch']) <= {'currency', 'picture', 'label'}: why.append('%d new or gone: %s' % (len(diff), ', '.join(('' if now.get(k) else 'gone: ') + name(k) for k in diff[:60])))
        else:
            for k in diff[:12]: why.append('new in the game: %s (%s)' % (name(k), now[k][:200]) if k not in was else 'gone from the game: %s (%s)' % (name(k), (was[k] or '')[:200]) if not now.get(k) else '%s was "%s" and is now "%s"' % (name(k), (was[k] or '')[:260], now[k][:260]))
            if len(diff) > 12: why.append('and %d more' % (len(diff) - 12))
    if 'patch' in rule['when'] and short(s['patch']) != short(N['patch']): why.append('last looked at for patch %s, the game is on %s' % (short(s['patch']), short(N['patch'])))
    if 'league' in rule['when'] and N['league'] and s['league'] != N['league']: why.append('last looked at in %s, the league is %s' % (s['league'], N['league']))
    for d in rule['when']:
        if isinstance(d, int):
            age = (datetime.date.fromisoformat(today or TODAY) - datetime.date.fromisoformat(s['at'])).days
            if age > d: why.append('last looked at %s, %d days ago (every %d days)' % (s['at'], age, d))
    return why
POBFEW = 5   # so many changes to Path of Building's own sums or data before a move is asked for (our own figure: it changes most days)
def ages(N):
    """data that is read by hand in a browser, or by the nightly job: [name, why, how]"""
    D = lambda n: load(os.path.join(ROOT, 'local', 'data', n + '.json')); days = lambda d: (datetime.date.fromisoformat(TODAY) - datetime.date.fromisoformat(d[:10])).days; out = []
    p = D('cr_prices'); t = D('top_builds'); w = D('worn_counts'); L = N['league']
    if days(p['fetchedAt']) > 2 or L and p['league'] != L: out.append(['Prices', '%s, read %s' % (p['league'], p['fetchedAt'][:10]), 'the nightly job (prices.yml) has stopped: look at its last run under Actions'])
    at = min(b['at'] for b in t['builds'].values())
    if L and t['league'] != L or days(at) > 30: out.append(['What top players use', '%s, read %s' % (t['league'], at), 'analysis/references/top-trees.md, the last section: read_top_builds.js in a browser that can run a script, then top_builds.py'])
    if L and w['league'] != L or days(w['at']) > 30: out.append(['What top players wear', '%s, read %s' % (w['league'], w['at']), 'read_worn.js, six or seven visits 45 minutes apart (the top of that file)'])
    k = pinned()
    why = []; B = N.get('brain_news', [])
    F = N.get('pob_news', [])   # asked about its changes and not its age: 33 of them, one of which put passives back that it used to drop, went unsaid for the two weeks it was given (1 Jan 2027)
    if N.get('pob') and k['pob'] != N['pob'] and (F is None or len(F) >= POBFEW or short(N['patch']) != short(load(SEEN)['patch'])):
        why.append('Path of Building %s, pinned %s, and %s' % (k['pob'][:10], k['at'], 'there is a newer one' if not F else '%d of its changes since can move a number: %s%s' % (len(F), '; '.join(F[:6]), '; and %d more' % (len(F) - 6) if len(F) > 6 else '')))
    if short(k.get('patch')) != short(N['patch']): why.append('they are for patch %s and the game is on %s: also with nothing newer out, pin.py --newest notes that they were looked at, and saved levelling plans go by it' % (short(k.get('patch')), short(N['patch'])))
    if B is None: why.append('poe2brain %s could not be compared with the newest: look by hand' % k['poe2brain'][:10])
    elif B: why.append('poe2brain %s, pinned %s, and what we use of it changed %d time%s since: %s' % (k['poe2brain'][:10], k['at'], len(B), 's' * (len(B) > 1), '; '.join(B[:8]) + ('; and %d more' % (len(B) - 8) if len(B) > 8 else '')))
    if why: out.append(['The tools the analysis runs on', '. '.join(why), 'pin.py --newest, or --pob / --poe2brain <commit> for one of them, then the test builds, then push (the top of local/tools/pin.py)'])
    e = p.get('earn') or {}
    if days(e.get('at') or '2000-01-01') > 7: out.append(['Currency per hour', 'read %s' % e.get('at'), 'earn.py --check says which guide page it can no longer read'])
    return out

# ---------- the line on the page: the game has moved on since this was looked at ----------
OURS = ('How often mods roll', 'Trade filters', 'Mod odds for the analysis', 'What top players wear')   # these move without the game: not a reason to say it did
PINNED = os.path.join(ROOT, 'analysis', 'references', 'engine.json'); PRICES = os.path.join(ROOT, 'local', 'data', 'cr_prices.json')
def pinned(): d = load(PINNED); return (d.get('reads') or {}).get('2') or d   # the versions today's scripts run on (engine.py)
def behind(seen, R, patch, league, small=False):
    """what the page is told: {now, was, league, was_league, at, due, tools}. tools: the patch the analysis and the levelling planner run on (engine.json). due: "patch" (the first three numbers moved), "league", or "small" for a small update
    that did change something we rest on. It stays until every rule that a patch or a league makes old has been looked at (--ok) and the data is brought up to
    date (--update). Rules marked "quiet" in rules.json are not advice (pictures, the sample character) and keep nothing up."""
    S = seen.get('rules') or {}; L = [(r, S.get(r['id']) or {'patch': '0', 'league': '', 'at': seen['at']}) for r in R if not r.get('quiet')]
    P = [s['patch'] for r, s in L if 'patch' in r['when']] + [seen['patch']]; G = [s['league'] for r, s in L if 'league' in r['when']] + [seen['league']]
    was = min(P, key=lambda v: num(v)[:3]); old = next((g for g in G if league and g != league), ''); due = []
    if num(patch)[:3] > num(was)[:3]: due.append('patch')
    if old: due.append('league')
    if not due and small: due.append('small')
    return {'now': patch, 'was': was, 'league': league or seen['league'], 'was_league': old or league or seen['league'], 'at': min([s['at'] for r, s in L if 'patch' in r['when']] or [seen['at']]), 'due': due, 'tools': pinned().get('patch', '')}
def moved(D, J, seen, N):
    """did a small update change something we rest on: the game's data, or the words under a rule nobody has looked at since"""
    S = seen.get('rules') or {}
    return any(d['state'] == 'old' and d['name'] not in OURS for d in D) and N['patch'] != seen['patch'] or any(w and 'text' in r['when'] and not r.get('quiet') and (S.get(r['id']) or {}).get('patch') != N['patch'] for r, w in J)
def tell(g):
    p = load(PRICES)
    if p.get('game') != g: p['game'] = g; open(PRICES, 'w', encoding='utf-8').write(json.dumps(p, ensure_ascii=False, separators=(',', ':')))   # as prices.py writes it
    print('the page says: ' + (' and '.join(g['due']) + ' since %s, %s' % (g['was'], g['was_league']) if g['due'] else 'nothing, the game is where it was')); return 0
def night(seen, R):
    patch, league = fetch(SITE + 'version.txt').strip(), load(PRICES)['league']
    if not re.fullmatch(r'\d+(\.\d+){2,5}', patch): sys.exit('that is no version of the game: ' + patch[:80])
    league = '' if league == 'Standard' else league; g = behind(seen, R, patch, league)
    if g['due'] or patch == seen['patch'] and not any(s.get('patch') != patch and s.get('text') for s in (seen.get('rules') or {}).values()): return tell(g)
    N = sources(seen, False); top = tempfile.mkdtemp(prefix='refresh-'); tmp = os.path.join(top, 'copy'); os.makedirs(tmp)   # a small update: did it change anything here?
    try: D = data(N, tmp)
    finally: shutil.rmtree(top, ignore_errors=True)
    W = words(lambda n: load(os.path.join(GAME, n + '.json'))); return tell(behind(seen, R, N['patch'], league, moved(D, [(r, judge(r, W, seen, N)) for r in R], seen, N)))

def main():
    A = sys.argv[1:]; seen, R = load(SEEN), load(RULES)['rules']; ids = {r['id'] for r in R}
    if '--night' in A: return night(seen, R)
    if '--ok' in A:
        want = [a for a in A[A.index('--ok') + 1:] if not a.startswith('--')]; odd = [a for a in want if a not in ids]
        if odd or not want: sys.exit('no rule called %s. They are: %s' % (', '.join(odd) or '(none given)', ', '.join(sorted(ids))))
        if not os.path.exists(os.path.join(CACHE, 'now.json')): sys.exit('run refresh.py first: a rule is marked against the game files it was checked with')
        N = load(os.path.join(CACHE, 'now.json')); W = words(lambda n: load(os.path.join(GAME, n + '.json')))
        for r in R:
            if r['id'] in want: seen.setdefault('rules', {})[r['id']] = {'patch': N['patch'], 'league': N['league'], 'at': TODAY, 'text': watched(r, W) if 'text' in r['when'] else {}}
        dump(SEEN, seen, indent=0, sort_keys=True); print('noted for %s, %s: %s' % (N['patch'], N['league'], ', '.join(want))); return tell(behind(seen, R, N['patch'], N['league'], moved([{'state': 'old', 'name': ''}] if N.get('data_old', True) else [], [(r, judge(r, W, seen, N)) for r in R], seen, N)))
    try: N = sources(seen, '--keep' in A)
    except Exception as e: print('STOPPED: a source could not be read, so nothing was looked at: %s: %s' % (type(e).__name__, e)); return 2
    print('Game files %s (our data: %s). League: %s. Path of Building tree %s.' % (N['patch'], seen['patch'], N['league'] or 'not known: poe.ninja lists none', N['tree']))
    print('The game files come from RePoE, which can be days behind a patch: check that the game itself is not newer than %s.\n' % N['patch'])
    top = tempfile.mkdtemp(prefix='refresh-'); tmp = os.path.join(top, 'copy'); os.makedirs(tmp)
    try:
        D = data(N, tmp); N['data_old'] = any(d['state'] != 'ok' and d['state'] != 'skipped' and d['name'] not in OURS for d in D); dump(os.path.join(CACHE, 'now.json'), N)   # for --ok: a small update that left the data alone puts no line on the page (31 Dec 2026: it did)
        mark = {'ok': 'up to date', 'old': 'OUT OF DATE', 'failed': 'FAILED', 'skipped': 'left alone'}; up = '--update' in A
        print('DATA')
        for d in D:
            print('  %-12s %s' % ('UPDATED' if up and d['state'] == 'old' else mark[d['state']], d['name']) + (': ' + ', '.join(d['files']) if d.get('files') else ''))
            for l in (d['note'] or '').splitlines(): print('                 ' + l)
        if up:
            for f, c in DONE.items(): shutil.copy(c, os.path.join(ROOT, f))
            if not any(d['state'] == 'failed' for d in D): seen.update(patch=N['patch'], league=N['league'], pob=N['pob'], tree=N['tree'], at=TODAY); dump(SEEN, seen, indent=0, sort_keys=True)   # with a failure the next run starts from the old tree again
    finally: shutil.rmtree(top, ignore_errors=True)
    broke = []
    if up and DONE:
        for what, cmd in (('build.py', ['build.py']), ('the unit checks', [os.path.join(TOOLS, 'test_units.py')])):
            r = subprocess.run([sys.executable, '-X', 'utf8'] + cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
            if r.returncode: broke.append(what); print('\n%s FAILED after the update:\n%s' % (what, '\n'.join((r.stdout + r.stderr).strip().splitlines()[-12:])))
    cut = brain_cut(os.path.join(CACHE, 'poe2brain'))
    N['brain_news'] = [] if cut else brain_news(os.path.join(CACHE, 'poe2brain'), pinned()['poe2brain']); N['pob_news'] = pob_news(os.path.join(CACHE, 'pob'), pinned()['pob'], N['pob']) if N.get('pob') else []; old = ages(N)
    try: W = words(lambda n: load(os.path.join(GAME, n + '.json')))
    except Exception as e: print('\nSTOPPED: the game files are not laid out as they were, so no rule was looked at: %s: %s. words() in this script reads them' % (type(e).__name__, e)); return 2
    J = [(r, judge(r, W, seen, N)) for r in R]; todo = [(r, w) for r, w in J if w]
    if cut: print('\npoe2brain stays on %s: its newest version no longer has the engine the analysis runs on (docs/analysis.md)' % pinned()['poe2brain'][:10])
    if old:
        print('\nREAD BY HAND, AND OLD')
        for n, why, how in old: print('  %s (%s)\n      how: %s' % (n, why, how))
    print('\nRULES WRITTEN BY HAND: %d of %d to look at' % (len(todo), len(J)))
    for r, w in todo: print('  [%s] %s\n%s\n      where: %s\n      how: %s' % (r['id'], r['what'], '\n'.join('      why: ' + x for x in w), ', '.join(r['where']), r['how']))
    if todo: print('\nWhen one holds, or is corrected: refresh.py --ok <id>')
    failed = [d['name'] for d in D if d['state'] == 'failed']; left = todo or old or broke or not up and any(d['state'] == 'old' for d in D)
    if up: tell(behind(seen, R, N['patch'], N['league'], moved(D, J, seen, N)))
    if '--json' in A: dump(A[A.index('--json') + 1], {'now': N, 'data': D, 'by_hand': old, 'rules': [{'id': r['id'], 'what': r['what'], 'why': w} for r, w in todo], 'broke': broke}, indent=1)
    print('\n%s' % ('COULD NOT LOOK AT: ' + ', '.join(failed) if failed else 'Something is left to do.' if left else 'Everything is still true.')); return 2 if failed else 1 if left else 0
if __name__ == '__main__': sys.exit(main())
