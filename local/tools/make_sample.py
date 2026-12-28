#!/usr/bin/env python3
"""make_sample.py <request.json> <merge.json>
Writes local/data/sample.json, the invented character the Windows app offers on its first screen. To make it again (after the analysis or
the patch moved on): run live_run.py on a document with the sample's code, then this on the two files it writes. The build is made up:
never use a player's own. The few <PlayerStat> lines are what Path of Building would have saved, for the Energy shield and Mana tiles."""
import base64, json, os, re, sys, zlib
HERE = os.path.dirname(os.path.abspath(__file__))
R, M = (json.load(open(p, encoding='utf-8')) for p in sys.argv[1:3]); A = M['analysis']; K = A['detail']['kpis']
x = zlib.decompress(base64.b64decode(R['code'].replace('-', '+').replace('_', '/') + '==')).decode()
S = {'Life': K['life'], 'EnergyShield': K['es'], 'Mana': float(os.environ.get('SAMPLE_MANA', 1080)), 'Ward': 0, 'ManaRegenRecovery': K['mana_regen'], 'TotalEHP': K['ehp']}
x = re.sub(r'<PlayerStat[^>]*/>', '', x); x = re.sub(r'(<Build\b[^>]*>)', lambda m: m.group(1) + ''.join('<PlayerStat stat="%s" value="%s"/>' % i for i in S.items()), x, count=1)
code = base64.b64encode(zlib.compress(x.encode(), 9)).decode().replace('+', '-').replace('/', '_')
# the page's own hash, so this code counts as the one that was analysed
src = open(os.path.join(HERE, '..', '..', 'analysis', 'scripts', 'assemble.py'), encoding='utf-8').read()
m = re.search(r'^def fnv\(.*?(?=^\S)', src, re.S | re.M) or sys.exit('assemble.py has no fnv any more'); ns = {}; exec(m.group(0), ns)
A.update(code_hash=ns['fnv'](code), code_analysed=code, runs=[], track=[])
D = {'name': 'Sample Sorceress', 'cls': 'Sorceress', 'asc': 'Stormweaver', 'level': R['level'], 'main_skill': 'Spark', 'code': code, 'config_json': M.get('config_json') or '{}', 'sample': True,
     'added_at': A['done_at'], 'code_at': A['done_at'], 'analysis': A}
out = os.path.join(HERE, '..', 'data', 'sample.json'); json.dump(D, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(out), 'bytes', A['headline'])
