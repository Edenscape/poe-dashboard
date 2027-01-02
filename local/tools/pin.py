#!/usr/bin/env python3
"""pin.py [--newest | --pob <commit> | --poe2brain <commit>] [--released]
Which versions of poe2brain and Path of Building the analysis runs on (analysis/references/engine.json, read by engine.py).
With nothing: what is pinned and how far each is behind. The options write the file; what was not named stays.

A move, as after a patch:  pin.py --newest, then the test builds with that file (Actions > Deep analysis on Windows > Run workflow on a branch,
or test_auto.py by hand with POE2_PINS=kit), and only then push it to main. From there every player gets it with their next analysis,
without a new app. To go back, put the old file back.
Apps already out fetch this file from main too, with the scripts they came with. When Path of Building changes how it writes its data, old scripts read nothing from it and say nothing (31 Dec 2026: its list
of jewel mods). So today's scripts have versions of their own, under "reads"; the ones on top are for copies released before 2 Jan 2027, and only --released moves those. The next time old scripts could not read a new version: "3" here,
in engine.py and levelplan.py.
`patch` is the game's patch the versions were taken on: run --newest after every patch, also when nothing newer is out, or saved levelling plans say that
the planner has not caught up (src/level.js, aged)."""
import datetime, json, os, re, subprocess, sys, urllib.error, urllib.request
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'analysis', 'references', 'engine.json')
REPO = {'poe2brain': ('https://github.com/lifan-builds/poe2brain.git', 'HEAD'), 'pob': ('https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git', 'refs/heads/dev')}
READS = '2'   # what today's scripts can read (engine.py and levelplan.py name it too)
def newest(k): return subprocess.run(['git', 'ls-remote', *REPO[k]], capture_output=True, text=True, check=True).stdout.split()[0]
NEEDS = 'src/poe2brain/pob/bridge.py'   # the engine the analysis runs on. poe2brain threw it out on 29 Dec 2026, so --newest leaves poe2brain where it is for as long as its newest version has none
def whole_(commit):
    """does this version of poe2brain still have what the analysis runs on? An answer that is neither yes nor no stops the move"""
    try: urllib.request.urlopen('https://raw.githubusercontent.com/lifan-builds/poe2brain/%s/%s' % (commit, NEEDS), timeout=60).close(); return True
    except urllib.error.HTTPError as e:
        if e.code == 404: return False
        raise
def patch(): return urllib.request.urlopen(urllib.request.Request('https://repoe-fork.github.io/poe2/version.txt', headers={'User-Agent': 'poe-dashboard'}), timeout=60).read().decode().strip()   # as refresh.py
def main():
    A = sys.argv[1:]; whole = json.load(open(F, encoding='utf-8')); d = whole if '--released' in A else whole['reads'][READS]; was = {k: d[k] for k in REPO}
    if '--newest' in A:
        d['pob'] = newest('pob'); n = newest('poe2brain')
        if whole_(n): d['poe2brain'] = n
        else: print('poe2brain stays on %s: its newest version (%s) no longer has the engine the analysis runs on' % (d['poe2brain'][:10], n[:10]))
    for k in REPO:
        if '--' + k in A: d[k] = A[A.index('--' + k) + 1]
        if not re.fullmatch('[0-9a-f]{40}', d[k]): sys.exit('%s: a whole commit is wanted (40 letters and digits), not %s' % (k, d[k]))
    if was != {k: d[k] for k in REPO}:
        d['at'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    if A:
        d['patch'] = patch()
        if not re.fullmatch(r'\d+(\.\d+){2,5}', d['patch']): sys.exit('that is no version of the game: ' + d['patch'][:80])
        open(F, 'w', encoding='utf-8', newline='\n').write(json.dumps(whole, indent=1, ensure_ascii=False) + '\n')
    print('for patch   %s' % d.get('patch'))
    for k in REPO:
        print('%-10s %s%s' % (k, d[k][:10], ', was %s: run the test builds before this goes to main' % was[k][:10] if d[k] != was[k] else ' (since %s), %s' % (d['at'], 'the newest' if d[k] == newest(k) else 'newer: %s' % newest(k)[:10])))
    if was != {k: d[k] for k in REPO}: print('then, with the new version installed: local/tools/unread.py (what Path of Building cannot read) and local/tools/build_ids.py (names for the game, passives by class)')
if __name__ == '__main__': main()
