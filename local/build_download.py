#!/usr/bin/env python3
"""build_download.py [--out dist] [--zip] [--app]
Makes the downloadable dashboard: a folder that opens by double-clicking index.html, with everything built in and no
characters. Run `python3 build.py` first (it joins src/ into dashboard/main.js and more.js).

Folder layout (dist/PoE2 Dashboard/):
  index.html               the page (dashboard/index.html inside a plain HTML document)
  runtime.js, local.js     the small runtime that replaces the Claude artifact (local/runtime.js) and the download's own behaviour
  analyse.js               the basic analysis that runs in the page
  main.js, more.js, craft_*.js, page.css, craft.css, base.css, d3.min.js, asc_art.js
  data/<id>.js             the bundled datasets (crafting data, passive tree, prices, gem table)
  art/                     ascendancy pictures
  claude-kit/              the deep-analysis kit for the player's own Claude (analysis/ plus DEEP_ANALYSIS.md)
  README.txt

--app writes the same page into app/web instead, for the desktop app (app/, one .exe): LOCAL_APP is set, app.js is
added, and app-version.json carries the version. No zip and no README.txt.
"""
import argparse, json, os, re, shutil, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DASH = os.path.join(ROOT, 'dashboard')

# dataset id -> bundled file in local/data (None: starts empty; store: saved in the browser)
FILES = {
    'asctrees': 'asctrees', 'configopts': 'configopts', 'treemap': 'treemap',
    'cr_g_body_armours': 'cr_g_body_armours', 'cr_g_boots': 'cr_g_boots', 'cr_g_gloves': 'cr_g_gloves', 'cr_g_helmets': 'cr_g_helmets',
    'cr_g_jewellery': 'cr_g_jewellery', 'cr_g_jewels': 'cr_g_jewels', 'cr_g_offhand': 'cr_g_offhand', 'cr_g_weapons1': 'cr_g_weapons1',
    'cr_g_weapons2': 'cr_g_weapons2', 'cr_index': 'cr_index', 'cr_stats': 'cr_stats', 'cr_trade': 'cr_trade',
    'cr_prices': 'cr_prices', 'uniq_prices': 'uniq_prices', 'lineage_prices': 'lineage_prices', 'gems_db': 'gems',
}
REMOTE = {'cr_prices', 'uniq_prices', 'lineage_prices'}   # refreshed nightly on GitHub by .github/workflows/prices.yml
# the owner's own character in the artifact version: empty in a download
EMPTY = ['run', 'ladder', 'upgrades', 'gear', 'gems', 'checks', 'defence', 'tree', 'skills', 'tiers']
STORE = {
    'uploads': 'data/users/me/dashboard/characters', 'budget': 'data/users/me/budget', 'settings': 'data/users/me/settings',
    'prices': 'data/users/me/prices', 'maindoc': 'data/team/meta', 'changelog': 'data/team/changelog', 'release': 'data/release',
}
WORDS = [  # plain substrings, each found exactly once in main.js or more.js
    ("About a minute, then Claude can analyse it.", "It is checked here as soon as you press Analyse."),
    ("Opens a Claude chat with the analysis request written: send it and this page fills in by itself", "Runs the basic check in this page now; the deep analysis with Claude is offered after it"),
    ("Analysis requested: send the message in the Claude chat", "Running the basic check\u2026"),
    ("Send the message in the Claude chat that opened (it is also copied). ", "The basic check runs now; the deep analysis with Claude is offered under the header. "),
    ("Waiting for Claude", "Running the basic check"),
    (" \u00b7 send the analysis message in a Claude chat to start it", ""),
    ("The codes could not be compared here; Claude works out what changed when it starts.", "The basic check reads the whole build each time."),
]
# the desktop app really does hand over to a Claude chat, so these sentences stay as the page has them
KEEP_IN_APP = ("Analysis requested: send", "Waiting for Claude", " \u00b7 send the analysis message")
PAGE = ['main.js', 'more.js', 'craft_engine.js', 'craft_app.js', 'page.css', 'craft.css']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'dist'))
    ap.add_argument('--zip', action='store_true')
    ap.add_argument('--app', action='store_true')
    a = ap.parse_args()
    ver = json.load(open(os.path.join(HERE, 'version.json'), encoding='utf-8'))
    name = 'PoE2 Dashboard'
    out = os.path.join(ROOT, 'app', 'web') if a.app else os.path.join(a.out, name)
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(os.path.join(out, 'data')); os.makedirs(os.path.join(out, 'art'))

    # page files: unchanged, but for a few sentences that describe the artifact's Claude-chat flow
    for f in PAGE: shutil.copy(os.path.join(DASH, f), os.path.join(out, f))
    texts = {f: open(os.path.join(out, f), encoding='utf-8').read() for f in ('main.js', 'more.js')}
    for old, new in WORDS:
        if a.app and old.startswith(KEEP_IN_APP): continue
        old = old.encode().decode('unicode_escape') if '\\u' in old else old
        new = new.encode().decode('unicode_escape') if '\\u' in new else new
        hits = [f for f in texts if texts[f].count(old) == 1]
        if len(hits) != 1 or sum(t.count(old) for t in texts.values()) != 1: raise SystemExit('page script changed: expected one "%s"' % old[:60])
        texts[hits[0]] = texts[hits[0]].replace(old, new)
    for f, t in texts.items(): open(os.path.join(out, f), 'w', encoding='utf-8').write(t)
    if a.app: shutil.copy(os.path.join(HERE, 'app.js'), os.path.join(out, 'app.js'))
    for f in ['runtime.js', 'local.js', 'analyse.js', 'base.css']: shutil.copy(os.path.join(HERE, f), os.path.join(out, f))
    shutil.copy(os.path.join(HERE, 'vendor', 'd3.min.js'), os.path.join(out, 'd3.min.js'))

    # datasets
    sources = {}
    for ds, fn in FILES.items():
        src = os.path.join(HERE, 'data', fn + '.json')
        text = open(src, encoding='utf-8').read()
        json.loads(text)  # must be valid
        with open(os.path.join(out, 'data', ds + '.js'), 'w', encoding='utf-8') as f:
            f.write('__DS(' + json.dumps(ds) + ',' + text + ');\n')
        sources[ds] = {'kind': 'file'}
        if ds in REMOTE and ver.get('repo'):
            sources[ds]['remote'] = 'https://raw.githubusercontent.com/%s/main/local/data/%s.json' % (ver['repo'], fn)
    for ds in EMPTY: sources[ds] = {'kind': 'empty'}
    for ds, p in STORE.items(): sources[ds] = {'kind': 'store', 'path': p}
    with open(os.path.join(out, 'sources.js'), 'w', encoding='utf-8') as f:
        f.write('// Where each dataset comes from in the download (built by local/build_download.py)\n')
        f.write('window.LOCAL_SOURCES = ' + json.dumps(sources, indent=1) + ';\n')
        f.write('window.LOCAL_VERSION = ' + json.dumps({k: ver[k] for k in ('version', 'date', 'notes') if k in ver}) + ';\n')
        if a.app: f.write('window.LOCAL_APP = true;\n')
        f.write('window.LOCAL_REPO = ' + json.dumps(ver.get('repo', '')) + ';\n')

    # pictures: ascendancy art bundled; items link to the game's icons (loaded from the web when online)
    asc = open(os.path.join(DASH, 'asc_art.js'), encoding='utf-8').read()
    m = re.search(r'window\.ASC_ART\s*=\s*(\{.*?\});', asc, re.S)
    A = json.loads(m.group(1))
    for k, v in list(A.items()):
        bid = v.rsplit('/', 1)[-1]
        p = os.path.join(HERE, 'art', bid + '.webp')
        if os.path.exists(p): shutil.copy(p, os.path.join(out, 'art', bid + '.webp')); A[k] = 'art/' + bid + '.webp'
        else: del A[k]
    IA = json.load(open(os.path.join(HERE, 'data', 'item_art.json'), encoding='utf-8'))
    fn_m = re.search(r'(// Returns an <img>.*?\};)', asc, re.S)
    with open(os.path.join(out, 'asc_art.js'), 'w', encoding='utf-8') as f:
        f.write('// Ascendancy and class art (Path of Building PoE2 tree data), bundled in art/. Keys are lower-case names.\n')
        f.write('window.ASC_ART = ' + json.dumps(A) + ';\n')
        f.write(fn_m.group(1) + '\n')
        f.write('// Item pictures for every gear base and unique: the game\'s icons from RePoE (local/tools/art.py), shown when this PC is online.\n')
        f.write('window.ITEM_ART = ' + json.dumps(IA, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write("for (var k in window.ITEM_ART) window.ITEM_ART[k] = 'https://repoe-fork.github.io/poe2/' + window.ITEM_ART[k] + '.png';\n")

    # the page: the artifact's index.html inside a plain document, with the download's own parts added
    body = open(os.path.join(DASH, 'index.html'), encoding='utf-8').read()
    body = re.sub(r'<meta name="dash-[^"]*"[^>]*>\s*', '', body)
    body = re.sub(r'<link rel="stylesheet" href="[^"]+">\s*', '', body)
    body = body.replace('<script src="art.js"></script>\n', '')
    body = body.replace('<script src="craft_app.js"></script>', '<script src="craft_app.js"></script>\n<script src="analyse.js"></script>\n<script src="local.js"></script>' + ('\n<script src="app.js"></script>' if a.app else ''))
    # an update notice above the character list, and the deep-analysis box under a character's header
    body = body.replace('<div class="nj-view on" id="view-home" data-view="home">', '<div class="nj-view on" id="view-home" data-view="home">\n    <div class="lc-update nj-off" data-draw="lc_update" role="status"></div>', 1)
    body = body.replace('<div class="an-wrap" id="an-progress"', '<div class="lc-deepwrap" data-draw="lc_deep" data-source="uploads"></div>\n  <div class="an-wrap" id="an-progress"', 1)
    if a.app: body = body.replace('<div class="lc-deepwrap"', '<div class="lc-deepwrap" data-draw="pob_note" data-source="uploads"></div>\n  <div class="lc-deepwrap"', 1)
    body = body.replace('<span class="nj-log-title">Your own copy of this dashboard</span>', '<span class="nj-log-title">Updates and backup</span>')
    body = re.sub(r'<p class="pg-sub">The analysis runs the build through Path of Building and every poe2brain module[^<]*</p>',
                  '<p class="pg-sub">Analyse runs the basic check here at once: Path of Building&rsquo;s own numbers, resistance, attribute and Spirit checks, and trade searches within your divine budget. '
                  'For measured upgrades, the deep analysis runs on your own Claude (desktop app)' + (', and the result loads here by itself.' if a.app else ' with the kit in this folder, and you import its result.') + '</p>', body, count=1)
    body = body.replace('Save and analyse saves it and opens a Claude chat with the analysis request written: just send it.', 'Save and analyse saves it and runs the basic check.')
    body = body.replace('Reloads the saved data behind this page (characters, analysis results, prices), for when an analysis finished in another chat and the page hasn&rsquo;t caught up. It does not re-analyse anything.', 'Reloads the saved data behind this page (characters, analysis results, prices). It does not re-analyse anything.')
    body = body.replace('Once you save it, anyone who can open this dashboard can see the character.', 'It is saved on this PC only.')
    if a.app: body = body.replace('The code is read in your browser. ', '').replace('</span>Copy the build</li>', '</span>Choose the build</li>')
    for need in ['data-draw="lc_update"', 'data-draw="lc_deep"', 'src="local.js"', 'Updates and backup']:
        if need not in body: raise SystemExit('index.html changed: could not place ' + need)
    html = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<title>PoE2 characters dashboard</title>\n<link rel="icon" href="art/' + (A.get('warrior', '').rsplit('/', 1)[-1] or 'x') + '">\n'
            '<link rel="stylesheet" href="base.css">\n<link rel="stylesheet" href="page.css">\n<link rel="stylesheet" href="craft.css">\n'
            '<script src="d3.min.js"></script>\n<script src="sources.js"></script>\n<script src="runtime.js"></script>\n<script src="asc_art.js"></script>\n'
            '</head>\n<body>\n<div id="dash-root">\n' + body + '\n</div>\n</body>\n</html>\n')
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)

    # the deep-analysis kit
    kit = os.path.join(out, 'claude-kit')
    shutil.copytree(os.path.join(ROOT, 'analysis'), kit, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    shutil.copy(os.path.join(HERE, 'DEEP_ANALYSIS.md'), os.path.join(kit, 'DEEP_ANALYSIS.md'))
    # the owner's own Duelist setup (his PoB file path, quest nodes) stays out of a download others get
    sk = os.path.join(kit, 'SKILL.md'); t = open(sk, encoding='utf-8').read()
    if "## The Duelist's setup" in t: t = t[:t.index("## The Duelist's setup")].rstrip() + '\n'
    open(sk, 'w', encoding='utf-8').write(t)
    for ds in ('lineage_prices', 'configopts'):
        shutil.copy(os.path.join(HERE, 'data', FILES[ds] + '.json'), os.path.join(kit, ds + '.json'))
    if a.app: json.dump({'version': ver['version'], 'repo': ver['repo']}, open(os.path.join(out, 'app-version.json'), 'w'))
    else: shutil.copy(os.path.join(HERE, 'README.txt'), os.path.join(out, 'README.txt'))

    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs)
    print(out, round(total / 1e6, 1), 'MB')
    if a.zip:
        z = os.path.join(a.out, 'poe2-dashboard-%s.zip' % ver['version'])
        with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for d, _, fs in os.walk(out):
                for f in sorted(fs):
                    p = os.path.join(d, f)
                    zf.write(p, os.path.relpath(p, a.out))
        print(z, round(os.path.getsize(z) / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
