#!/usr/bin/env python3
"""build_download.py
Puts the page into app/web for the Windows app (app/, one .exe), with everything built in and no characters.
Run `python3 build.py` first (it joins src/ into dashboard/main.js and more.js); app/build.sh runs this script.

app/web:
  index.html               the page (dashboard/index.html inside a plain HTML document)
  runtime.js               the small runtime that replaces the Claude artifact
  local.js, app.js         what the app does differently from the artifact
  main.js, more.js, live.js, craft_*.js, strats*.js, pics.js, the stylesheets, d3.min.js, asc_art.js, pics_data.js
  data/<id>.js             the bundled datasets (crafting data, passive tree, prices, gem table, mod tiers, change log)
  art/                     ascendancy, gem and passive pictures
  claude-kit/              the deep-analysis kit for the player's own Claude (analysis/ plus DEEP_ANALYSIS.md)
  app-version.json         the version, for the updater
"""
import json, os, re, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DASH = os.path.join(ROOT, 'dashboard')

# dataset id -> bundled file in local/data
FILES = {
    'asctrees': 'asctrees', 'configopts': 'configopts', 'treemap': 'treemap',
    'cr_g_body_armours': 'cr_g_body_armours', 'cr_g_boots': 'cr_g_boots', 'cr_g_gloves': 'cr_g_gloves', 'cr_g_helmets': 'cr_g_helmets',
    'cr_g_jewellery': 'cr_g_jewellery', 'cr_g_jewels': 'cr_g_jewels', 'cr_g_offhand': 'cr_g_offhand', 'cr_g_weapons1': 'cr_g_weapons1',
    'cr_g_weapons2': 'cr_g_weapons2', 'cr_index': 'cr_index', 'cr_stats': 'cr_stats', 'cr_trade': 'cr_trade',
    'cr_prices': 'cr_prices', 'uniq_prices': 'uniq_prices', 'lineage_prices': 'lineage_prices', 'gems_db': 'gems',
    'modtiers': 'modtiers', 'changelog': 'changelog', 'explain': 'explain',
}
REMOTE = {'cr_prices', 'uniq_prices', 'lineage_prices'}   # refreshed nightly on GitHub by .github/workflows/prices.yml
STORE = {
    'uploads': 'data/users/me/dashboard/characters', 'budget': 'data/users/me/budget', 'settings': 'data/users/me/settings',
    'prices': 'data/users/me/prices', 'maindoc': 'data/team/meta',
}
WORDS = [  # plain substrings, each found exactly once in main.js or more.js
    ("About a minute, then Claude can analyse it.", "You get a quick result straight away."),
    ("Opens a Claude chat with the analysis request written: send it and this page fills in by itself", "Shows the quick result on this page now; the deep analysis is offered after it"),
    ("The codes could not be compared here; Claude works out what changed when it starts.", "The quick result reads the whole build each time."),
]
# live.js: in the app Analyse is the quick result, and these figures need the deep one (old text, new text, how many times)
LIVE_WORDS = [
    ('Tap Analyse once and', 'Run the deep analysis once and', 2), ('Tap Analyse to include them', 'Run the deep analysis to include them', 1),
    ('. Analyse again and it will.', '. Run the deep analysis again and it will.', 3), ('. Analyse again and I can.', '. Run the deep analysis again and I can.', 1),
    ('. Analyse again to get them.', '. Run the deep analysis to get them.', 1), (' Analyses from before 23 December did not measure it.', '', 1),
]
CSS = ['font.css', 'page.css', 'craft.css', 'strats.css', 'pics.css', 'look.css']
PAGE = ['pics.js', 'main.js', 'more.js', 'quick.js', 'guide.js', 'high.js', 'level.js', 'live.js', 'craft_data.js', 'craft_engine.js', 'craft_app.js', 'strats.js', 'strats_maps.js'] + CSS


def main():
    ver = json.load(open(os.path.join(HERE, 'version.json'), encoding='utf-8'))
    out = os.path.join(ROOT, 'app', 'web')
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(os.path.join(out, 'data')); os.makedirs(os.path.join(out, 'art'))

    # page files: unchanged, but for a few sentences that describe the artifact's Claude-chat flow
    for f in PAGE: shutil.copy(os.path.join(DASH, f), os.path.join(out, f))
    texts = {f: open(os.path.join(out, f), encoding='utf-8').read() for f in ('main.js', 'more.js')}
    for old, new in WORDS:
        old = old.encode().decode('unicode_escape') if '\\u' in old else old
        new = new.encode().decode('unicode_escape') if '\\u' in new else new
        hits = [f for f in texts if texts[f].count(old) == 1]
        if len(hits) != 1 or sum(t.count(old) for t in texts.values()) != 1: raise SystemExit('page script changed: expected one "%s"' % old[:60])
        texts[hits[0]] = texts[hits[0]].replace(old, new)
    live = open(os.path.join(out, 'live.js'), encoding='utf-8').read()
    for old, new, n in LIVE_WORDS:
        if live.count(old) != n: raise SystemExit('live.js changed: expected %d of "%s"' % (n, old))
        live = live.replace(old, new)
    texts['live.js'] = live
    for f, t in texts.items(): open(os.path.join(out, f), 'w', encoding='utf-8').write(t)
    for f in ['runtime.js', 'local.js', 'app.js', 'base.css']: shutil.copy(os.path.join(HERE, f), os.path.join(out, f))
    shutil.copy(os.path.join(HERE, 'vendor', 'd3.min.js'), os.path.join(out, 'd3.min.js'))

    # the sample character of the first screen (local/tools/make_sample.py): fetched only when someone opens it
    shutil.copy(os.path.join(HERE, 'data', 'sample.json'), os.path.join(out, 'sample.json'))

    # the game's names of passives and gems (local/tools/build_ids.py): fetched only when a plan is sent to the game
    shutil.copy(os.path.join(HERE, 'data', 'build_ids.json'), os.path.join(out, 'build_ids.json'))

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
    for ds, p in STORE.items(): sources[ds] = {'kind': 'store', 'path': p}
    with open(os.path.join(out, 'sources.js'), 'w', encoding='utf-8') as f:
        f.write('// Where each dataset comes from in the app (built by local/build_download.py)\n')
        f.write('window.LOCAL_SOURCES = ' + json.dumps(sources, indent=1) + ';\n')
        f.write('window.LOCAL_VERSION = ' + json.dumps({k: ver[k] for k in ('version', 'date', 'notes') if k in ver}) + ';\n')
        f.write('window.LOCAL_APP = true;\n')

    # pictures: ascendancy art bundled; items link to the game's icons (loaded from the web when online)
    asc = open(os.path.join(DASH, 'asc_art.js'), encoding='utf-8').read()
    sheet = json.loads(re.search(r'window\.ASC_SHEET\s*=\s*(\{.*?\}\});', asc, re.S).group(1)); sheet['url'] = 'art/classes.webp'; big = sheet['big'] = ['art/class/%d.webp' % i for i in range(max(sheet['at'].values()) + 1)]; os.makedirs(os.path.join(out, 'art', 'class'), exist_ok=True)
    for f in big: shutil.copy(os.path.join(HERE, f), os.path.join(out, f))
    for f in ('classes.webp', 'icon.webp'): shutil.copy(os.path.join(HERE, 'art', f), os.path.join(out, 'art', f))
    IA = json.load(open(os.path.join(HERE, 'data', 'item_art.json'), encoding='utf-8'))
    fn_m = re.search(r'(// Returns an <img>.*?\};)', asc, re.S)
    with open(os.path.join(out, 'asc_art.js'), 'w', encoding='utf-8') as f:
        f.write('// Ascendancy and class art (Path of Building PoE2 tree data), bundled in art/. Keys are lower-case names.\n')
        f.write('window.ASC_SHEET = ' + json.dumps(sheet) + ';\n')
        f.write(fn_m.group(1) + '\n')
        f.write('// Item pictures for every gear base and unique: the game\'s icons from RePoE (local/tools/art.py), shown when this PC is online.\n')
        f.write('window.ITEM_ART = ' + json.dumps(IA, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write("for (var k in window.ITEM_ART) window.ITEM_ART[k] = 'https://repoe-fork.github.io/poe2/' + window.ITEM_ART[k] + '.png';\n")

    # gem, passive and map-item pictures: sheets made by local/tools/skill_art.py (release.yml runs it; without them the page shows symbols)
    sa = os.path.join(HERE, 'skill_art'); sj = os.path.join(sa, 'skill_art.json')
    d = json.load(open(sj, encoding='utf-8')) if os.path.exists(sj) else {'sheets': 0}
    d['urls'] = ['art/skills%d.webp' % i for i in range(d.pop('sheets'))]
    for i in range(len(d['urls'])): shutil.copy(os.path.join(sa, 'skills%d.webp' % i), os.path.join(out, 'art'))
    if not d['urls']: print('note: no local/skill_art, so no gem or passive pictures')
    with open(os.path.join(out, 'pics_data.js'), 'w', encoding='utf-8') as f: f.write('window.SKILL_ART = ' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')

    # the page: the artifact's index.html inside a plain document, with the download's own parts added
    body = open(os.path.join(DASH, 'index.html'), encoding='utf-8').read()
    body = re.sub(r'<meta name="dash-[^"]*"[^>]*>\s*', '', body)
    body = re.sub(r'<link rel="stylesheet" href="[^"]+">\s*', '', body)
    body = body.replace('<script src="live.js"></script>', '<script src="live.js"></script>\n<script src="local.js"></script>\n<script src="app.js"></script>')
    # an update notice above the character list, and the deep-analysis box under a character's header
    body = body.replace('<div class="nj-view on" id="view-home" data-view="home">', '<div class="nj-view on" id="view-home" data-view="home">\n    <div class="lc-update nj-off" data-draw="lc_update" role="status"></div>', 1)
    body = body.replace('<div class="an-wrap" id="an-progress"', '<div class="lc-deepwrap" data-draw="lc_deep" data-source="uploads"></div>\n  <div class="an-wrap" id="an-progress"', 1)
    body = body.replace('<div class="lc-deepwrap"', '<div class="lc-deepwrap" data-draw="pob_note" data-source="uploads"></div>\n  <div class="lc-deepwrap"', 1)
    body = body.replace('<span class="nj-log-title">Windows app</span>', '<span class="nj-log-title">Updates and backup</span>')
    body = re.sub(r'<p class="pg-sub">The analysis runs the build through Path of Building and every poe2brain module[^<]*</p>',
                  '<p class="pg-sub">Its page has the same result with every check and trade searches within your divine budget. '
                  'For measured upgrades, run the deep analysis: this app does it by itself, and your own Claude can go over it afterwards if you want.</p>', body, count=1)
    body = body.replace('Save and analyse saves it and opens a Claude chat with the analysis request written: just send it.', 'Save and analyse saves it and shows the quick result.')
    body = body.replace('Reloads the saved data behind this page (characters, analysis results, prices), for when an analysis finished in another chat and the page hasn&rsquo;t caught up. It does not re-analyse anything.', 'Reloads the saved data behind this page (characters, analysis results, prices). It does not re-analyse anything.')
    body = body.replace('Once you save it, anyone who can open this dashboard can see the character.', 'It is saved on this PC only.')
    body = body.replace('The code is read in your browser. ', '').replace('</span>Copy the build</li>', '</span>Choose the build</li>')
    # the change log comes with each version, so there is nothing to add to here
    body = re.sub(r'<form class="nj-log-add" id="log-add">.*?</form>\s*', '', body, flags=re.S)
    for need in ['data-draw="lc_update"', 'data-draw="lc_deep"', 'src="local.js"', 'Updates and backup']:
        if need not in body: raise SystemExit('index.html changed: could not place ' + need)
    # dashboard/index.html already loads asc_art.js in its body; the head copy below is the one the app needs first
    body = body.replace('<script src="asc_art.js"></script>\n', '').replace('<script src="asc_art.js"></script>', '')
    # the loading screen (local/boot.html): first on its own at /start, then on top of the page until motion.js takes it away
    boot = open(os.path.join(HERE, 'boot.html'), encoding='utf-8').read().split('-->', 1)[1]
    boot_css, boot_div = [x.strip() for x in boot.split('<!--split-->')]
    # light or dark, as last picked in Settings, before anything is drawn (applyLook in core.js keeps it there)
    look = "<script>try { document.documentElement.style.colorScheme = localStorage.getItem('poe2-look') || 'light dark'; } catch (e) {}</script>"
    open(os.path.join(out, 'boot.html'), 'w', encoding='utf-8').write(
        '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>PoE2 Dashboard</title>\n' + look + boot_css +
        '\n</head>\n<body>\n<script>try { sessionStorage.setItem(\'pd.boot\', Date.now()); } catch (e) {}</script>\n' + boot_div +
        '\n<script>location.replace(\'/\');</script>\n</body>\n</html>\n')
    html = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<title>PoE2 characters dashboard</title>\n' + look + boot_css + '\n<link rel="icon" href="art/icon.webp">\n'
            '<link rel="stylesheet" href="base.css">\n' + ''.join('<link rel="stylesheet" href="%s">\n' % c for c in CSS) + 
            '<script src="d3.min.js"></script>\n<script src="sources.js"></script>\n<script src="runtime.js"></script>\n<script src="asc_art.js"></script>\n'
            '</head>\n<body>\n' + boot_div + '\n<div id="dash-root">\n' + body + '\n</div>\n</body>\n</html>\n')
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)

    # the deep-analysis kit
    kit = os.path.join(out, 'claude-kit')
    shutil.copytree(os.path.join(ROOT, 'analysis'), kit, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    shutil.copy(os.path.join(HERE, 'DEEP_ANALYSIS.md'), os.path.join(kit, 'DEEP_ANALYSIS.md'))
    # the owner's own Duelist setup (his PoB file path, quest nodes) stays out of a download others get
    sk = os.path.join(kit, 'SKILL.md'); t = open(sk, encoding='utf-8').read()
    if "## The Duelist's setup" in t: t = t[:t.index("## The Duelist's setup")].rstrip() + '\n'
    open(sk, 'w', encoding='utf-8').write(t)
    for ds in ('lineage_prices', 'uniq_prices', 'cr_prices', 'configopts', 'gems_db', 'top_builds'):   # top_builds is for the kit alone: no page reads it
        shutil.copy(os.path.join(HERE, 'data', FILES.get(ds, ds) + '.json'), os.path.join(kit, ds + '.json'))
    json.dump({'version': ver['version'], 'repo': ver['repo']}, open(os.path.join(out, 'app-version.json'), 'w'))

    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs)
    print(out, round(total / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
