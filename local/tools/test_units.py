#!/usr/bin/env python3
"""test_units.py: quick known answers for faults found on builds of other classes (27 Dec 2026), so they stay fixed.
Needs no Path of Building and no poe2brain: it reads the functions out of the analysis scripts and tries them. A few seconds.

  python3 -X utf8 local/tools/test_units.py

Add a case here whenever a fault is found on a build that is not in the repository."""
import ast, base64, html, json, os, re, subprocess, sys, tempfile, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(HERE, '..', '..', 'analysis', 'scripts'); bad = []
def must(ok, what):
    print(('ok    ' if ok else 'WRONG ') + what)
    if not ok: bad.append(what)
def run_js(js):
    """the script goes in through stdin: Windows allows 32 thousand characters on a command line, and these hold whole page files"""
    return subprocess.run(['node', '-'], input=js, capture_output=True, text=True, encoding='utf-8')
def fn(script, name, env=None):
    """one function of a script that cannot be imported (it reads its arguments as it loads)"""
    src = open(os.path.join(S, script), encoding='utf-8').read()
    node = next(n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == name)
    sys.path.insert(0, S) if S not in sys.path else None; import knobs
    g = dict(re=re, html=html, json=json, os=os, knobs=knobs); g.update(env or {}); exec(compile(ast.Module([node], []), script, 'exec'), g); return g[name]

# ---- what the app sees by itself (local/seen.js) and the lines of the two test lists it stands for (2 Jan 2027)
rd_ = lambda *p: open(os.path.join(HERE, '..', '..', *p), encoding='utf-8').read(); ids_ = set(re.findall(r"\['(\w+)', \d+, '", rd_('local', 'seen.js').split('const DEF = [')[1].split('\n  ];')[0]))
said_ = {x for d in ('not-tried.md', 'release-test.md') for m in re.findall(r'\[seen: ([a-z, ]+)\]$', rd_('docs', d), re.M) for x in m.split(', ')}
must(len(ids_) > 30 and said_ == ids_ - {'level'}, 'every part the app can see stands behind a line of the test lists, and the other way round: %s' % sorted(said_ ^ ids_))
must(all(re.search(r'\[(seen|window|eye)[^\]]*\]$', l) for l in rd_('docs', 'not-tried.md').splitlines() if re.match(r'- (\*\*|Tap|Paste|The Temple)', l) and not re.match(r'- \*\*(A new line|Names|At the end)', l)), 'every line of not-tried.md says who can see it')

# ---- passives the player marked on the tree (treepath.mark): in or out of the code, in the weapon set they were marked for
sys.path.insert(0, S); import treepath
HT = {str(i): {'name': 'N%d' % i, 'connections': []} for i in range(1, 12)}
HX = '<Spec classId="1" nodes="2,3,4,8"><WeaponSet1 nodes="8"/><Sockets><Socket itemId="5" nodeId="3"/></Sockets></Spec>'
hx, hd = treepath.mark(HX, treepath.Tree(HT), {'have': {'9': 0, '7': 2, '8': 0}, 'gone': [3]})
must('nodes="2,4,9,7,8"' in hx and '<WeaponSet1 nodes=""/>' in hx and '<WeaponSet2 nodes="7"/>' in hx and '<Socket ' not in hx, 'marked passives go in and out of the code: main tree, a weapon set, a move between them, and a jewel leaves with its socket')
must(hd == {'add': [9, 7, 8], 'drop': {3: 0, 8: 1}}, 'what the marks changed is told, with the weapon set each one had')
must(treepath.mark(hx, treepath.Tree(HT), {'have': {'9': 0, '7': 2}, 'gone': [3]}) == (hx, {'add': [], 'drop': {}}) and treepath.mark(HX, treepath.Tree(HT), {'have': {'77': 0}, 'gone': [5]})[0] == HX, 'marks the code agrees with, or on passives that do not exist, change nothing')

HA = dict(HT, **{'10': {'name': 'Attribute', 'isAttribute': True, 'connections': []}, '11': {'name': 'Attribute', 'isAttribute': True, 'connections': []}}); at_ = {'have': {'10': 0, '11': 1, '9': 0}, 'gone': [], 'attr': {'10': 'Dex', '11': 'Str', '9': 'Int', '3': 'Int'}}
for hx_, say_ in ((HX, 'none yet'), (HX.replace('</Spec>', '<Overrides/></Spec>'), 'an empty list'), (HX.replace('</Spec>', '<Overrides>\n<VariantOverride effectId="1" nodeId="2"/><AttributeOverride dexNodes="4" intNodes="10" strNodes=""/></Overrides></Spec>'), 'a choice of its own'), ('<Spec classId="1" nodes="2"/>', 'a tree with nothing in it')):
    r_ = treepath.mark(hx_, treepath.Tree(HA), at_)[0]; ET_ = __import__('xml.etree.ElementTree', fromlist=['x']).fromstring(r_); O_ = ET_.findall('Overrides/AttributeOverride')
    must(len(O_) == 1 and len(ET_.findall('Overrides')) == 1 and O_[0].get('strNodes') == '11' and O_[0].get('dexNodes') == ('4,10' if 'dexNodes' in hx_ else '10') and O_[0].get('intNodes') == '', 'the attribute picked on a marked passive goes into the code: ' + say_)

hx2_ = treepath.mark('<Tree activeSpec="2"><Spec classId="1" nodes="2"/><Spec classId="1" nodes="3"/></Tree>', treepath.Tree(HA), at_)[0]
must('<Spec classId="1" nodes="2"/>' in hx2_ and 'nodes="3,10,11,9"' in hx2_, 'marks go on the tree in use when a code holds several')

# ---- advice the player followed is not undone for a small gain (followed.py, 28 Dec 2026: passives swapped for EHP, then the next run sent them back to DPS)
import followed, knobs
def fcode(nodes, level=90, gems=('Spark', 'Rapid Casting I'), ring='Life Ring\nRuby Ring\n+80 to maximum Life\n+30% to Fire Resistance', helm='Rarity: UNIQUE\nOld Hat\nCap\n+10 to maximum Life', amulet='Allocates First Light'):
    x = '<PathOfBuilding2><Build level="%d" className="Sorceress"/><Skills><Skill>%s</Skill></Skills><Items activeItemSet="1"><Item id="1">\nRarity: RARE\n%s\n</Item><Item id="2">\n%s\n</Item><Item id="3">\nRarity: RARE\nNeck\nGold Amulet\n+20 to Spirit\n%s\n</Item><ItemSet id="1"><Slot name="Ring 1" itemId="1"/><Slot name="Helmet" itemId="2"/><Slot name="Amulet" itemId="3"/></ItemSet></Items><Tree activeSpec="1"><Spec nodes="%s"></Spec></Tree></PathOfBuilding2>' % (
        level, ''.join('<Gem nameSpec="%s" level="20"/>' % g for g in gems), ring, helm, amulet, ','.join(map(str, nodes)))
    return base64.b64encode(zlib.compress(x.encode())).decode().replace('+', '-').replace('/', '_')
fu = lambda name, slot='Passives', cost='Points', **k: dict({'rank': k.pop('rank', 1), 'upgrade': name, 'slot': slot, 'cost': cost, 'gain_dps': '-1.0%', 'gain_ehp': '+6.0%'}, **k)
F0 = fcode([1, 2, 3, 4]); F1 = fcode([1, 2, 5, 6]); FP = {'was': {'done_at': 'x', 'upgrades': [fu('Thick Skin (2 points)', nodes={'add': [5, 6], 'drop': [3, 4]}), fu('Not Taken (1 point)', rank=2, nodes={'add': [9], 'drop': []})]}}
FL = followed.ledger(FP, F0, F1); must([(e['n'], e['add'], e['drop']) for e in FL] == [('Thick Skin', [5, 6], [3, 4])], 'a passive swap the player made is known as followed, one he did not make is not')
P_ = {'kind': 'passive', 'name': 'Sharp Mind'}
must([bool(followed.undoes(FL, e, P_)) for e in ({'alloc': [3, 4], 'dealloc': [5, 6]}, {'alloc': [3, 4], 'dealloc': [2]}, {'alloc': [8], 'dealloc': [6]}, {'alloc': [8], 'dealloc': [2]}, {'alloc': [6, 8], 'dealloc': [6], 'set': 1}, {'alloc': [3, 8]}, {'alloc': [3, 7, 8, 9], 'dealloc': [2]})] == [True, True, True, False, False, False, False], 'paying for what it dropped, or with what it added, undoes it; other points, a move to a weapon set and a path over one dropped passive do not')
must(followed.ledger({'followed': FL, 'was': {'upgrades': []}}, F1, F1) == FL and followed.ledger({'followed': FL}, F1, fcode([1, 2, 5, 6, 7])) == FL, 'it is still known two analyses later')
must(followed.ledger({'followed': FL}, F1, F0) == [] and followed.ledger(None, '', F1) == [] and followed.ledger({}, F0, F1) == [], 'advice the player undid himself is forgotten, and a first analysis has none')
FB = followed.ledger({'followed': FL, 'was': {'done_at': 'y', 'upgrades': [fu('Sharp Mind (2 points)', nodes={'add': [3, 4], 'drop': [2]})]}}, F1, fcode([1, 3, 4, 5, 6])); must([(e['n'], e['add'], e['drop']) for e in FB] == [('Thick Skin', [5, 6], []), ('Sharp Mind', [3, 4], [2])], 'a way back that was followed is no longer guarded against')
G1 = fcode([1, 2, 3, 4], gems=('Spark', 'Rapid Casting II'), ring='New Ring\nRuby Ring\n+90 to maximum Mana\n+30% to Fire Resistance', helm='Rarity: UNIQUE\nNew Hat\nCap\n+50 to maximum Life', amulet='Allocates Second Wind')
GU = [fu('Rapid Casting II in place of Rapid Casting I', 'Spark', 'Free'), fu('Ring 1 with +95 to maximum Mana', 'Ring 1', 'Gear', rank=2), fu('Cheaper: Ring 1 with +60 to maximum Mana', 'Ring 1', 'Cheap', rank=3), fu('New Hat', 'Helmet', 'Gear', rank=4), fu('Anoint your amulet with Second Wind', 'Amulet', 'Cheap', rank=5)]
GL = followed.ledger({'was': {'done_at': 'x', 'upgrades': GU}}, F0, G1); must([next(e[k] for k in ('gem', 'words', 'item', 'notable') if k in e) for e in GL] == ['Rapid Casting II', ['to maximum mana'], 'New Hat', 'Second Wind'], 'a gem, a rare, a unique and an anoint that were followed are found, a rare once')
pt_ = lambda a, b: {'kind': 'gear', 'slot': 'Ring 1', 'parts': [{'old': a, 'new': b}]}
must([len(followed.undoes(GL, {}, m)) for m in ({'kind': 'gem', 'name': 'Rapid Casting I', 'old': 'Rapid Casting II'}, {'kind': 'gem', 'name': 'Other', 'old': 'Spare'}, pt_('+90 to maximum Mana', '+90 to maximum Life'), pt_('+90 to maximum Mana', '+140 to maximum Mana'), pt_('+30% to Fire Resistance', '+90 to maximum Life'),
    {'kind': 'unique', 'slot': 'Helmet', 'name': 'Old Hat'}, {'kind': 'unique', 'slot': 'Boots', 'name': 'Shoes'}, {'kind': 'anoint', 'slot': 'Amulet', 'name': 'First Light', 'old': 'Second Wind'})] == [1, 0, 1, 0, 0, 1, 0, 1], 'only a step that takes the followed gem, line, unique or anoint out goes back on it: a better roll of the same line does not')
wf_ = lambda p, a, b, s=('Spark', 'spark'), f='map', d='even': followed.why_free(p, a, b, s, f, d)
must(not wf_({'focus': 'map', 'safety': 'even'}, 90, 90) and not wf_({}, 90, 90) and 'level 90 then and are 91' in wf_({}, 90, 91) and wf_({}, 90, 90, ('Spark', 'Comet')) and wf_({'focus': 'boss'}, 90, 90) and wf_({'safety': 'glass'}, 90, 90), 'advice may turn round when the character levelled, or the skill, focus or Damage or defence changed, and it says which')
must(followed.level(F0) == 90, 'the level is read from the code')

# ---- the track record (track.py, owned.py) and why a plan changed (moved.py, rulesv.py), 29 Dec 2026: a rare the player chose is judged by itself, and what moved is told apart
import shutil, track, owned, moved, rulesv
R0_ = 'Life Ring\nRuby Ring\n+80 to maximum Life\n+30% to Fire Resistance'; R1_ = 'New Ring\nRuby Ring\n+95 to maximum Mana\n+30% to Fire Resistance'; HAT_ = 'Rarity: UNIQUE\nNew Hat\nCap\n+50 to maximum Life'
T0_, T1_ = fcode([1, 2]), fcode([1, 2, 5], ring=R1_, helm=HAT_)
TU_ = [dict(fu('Rare ring with maximum Mana and Fire resistance', 'Ring 1', 'Gear'), gain_dps='+4.0%', gain_ehp='+1.0%', range={'from': 'cheap', 'to': 'good', 'dps': [.98, 1.05], 'ehp': [1, 1.02]}, step=True), dict(fu('New Hat', 'Helmet', 'Gear', rank=2), gain_dps='+10.0%', gain_ehp='+5.0%', step=True), dict(fu('Quick (1 point)', rank=3, nodes={'add': [5], 'drop': []}), gain_dps='+2.0%', gain_ehp='0.0%', step=True), dict(fu('Other (1 point)', rank=4, nodes={'add': [9], 'drop': []}), step=True)]
KP_ = lambda d, e: {'sustainable_dps': d, 'ehp': e}; MK_ = {'rules': {'id': 'aa', 'v': '2026-12-20'}, 'data': {'engine': 'poe2brain 0.10.2, Path of Building abc1234', 'top': '2026-12-20', 'prices': '2026-12-20', 'odds': 'x'}}
OLD_ = {'code_analysed': T0_, 'config_hash': 'h', 'made': MK_, 'was': {'done_at': 'x', 'kpis': KP_(1000, 1000), 'upgrades': TU_}}; NEW_ = {'code_analysed': T1_, 'config_hash': 'h', 'done_at': 'y', 'detail': {'kpis': KP_(1000 * 1.05 * 1.11 * 1.02, 1000 * 1.02 * 1.05)}}
t1_ = track.add(OLD_, NEW_, {}, {}, {'Ring 1': {'dps': 5.0, 'ehp': 2.0}})[-1]
must([(t['kind'], t.get('gave'), t.get('range')) for t in t1_['took']] == [('rare', [5.0, 2.0], [[1.9, 9.2], [1.0, 3.0]]), ('unique', None, None), ('passive', None, None)] and t1_['fair'] and t1_['rest'] == {'said': [12.2, 5.0], 'got': [13.2, 5.0]} and t1_['rules'] == '2026-12-20' and 'why' not in t1_, 'a rare the player chose is judged by itself, and what it gave is taken out before the others are')
t2_ = track.add(OLD_, NEW_, {}, {})[-1]; must(not t2_['fair'] and 'could not be measured' in t2_['why'] and 'rest' not in t2_, 'a rare that could not be measured by itself leaves the others uncounted')
OR_ = dict(OLD_, was=dict(OLD_['was'], upgrades=[TU_[0]])); t3_ = track.add(OR_, dict(NEW_, code_analysed=fcode([1, 2], ring=R1_)), {}, {}, {'Ring 1': {'dps': 5.0, 'ehp': 2.0}})[-1]
must(not t3_['fair'] and 'why' not in t3_ and t3_['took'][0]['gave'] == [5.0, 2.0], 'a rare on its own is judged, with nothing else to compare')
R2_ = 'Odd Ring\nRuby Ring\n+12 to Strength\n+30% to Cold Resistance'; od_ = lambda done: track.match(dict(OR_, was={'done_at': 'x', 'upgrades': [dict(TU_[0], done=done)]}), fcode([1, 2], ring=R2_)); must(od_(False)['took'] == [] and od_(True)['took'][0]['at'] == 'Ring 1', 'a rare with none of the lines asked for is that upgrade only when the player ticked it off')
AN_ = [dict(fu('Anoint your amulet with Second Wind', 'Amulet', 'Cheap'), step=True)]; ao_ = lambda ups: track.match(dict(OLD_, was={'done_at': 'x', 'upgrades': ups}), fcode([1, 2], amulet='Allocates Second Wind')); must([t['kind'] for t in ao_(AN_)['took']] == ['anoint'] and not ao_(AN_)['other'] and ao_(TU_[1:2])['other'] == ['another anoint'], 'an anoint that was followed is counted, and any other one is a change')
must(track.add(dict(OLD_, track=[{'from': 'x'}]), NEW_, {}, {}) == [{'from': 'x'}] and track.add(OLD_, dict(NEW_, code_analysed=T0_), {}, {}) == [], 'one analysis is compared once, and the same build not at all')
ow_ = owned.items(T1_); ch_ = owned.chain(['Helmet', 'Ring 1'], ['Ring 1'], owned.items(T0_), ow_, ''); must([(c['key'], c['item'].split('\n')[1 if c['item'].startswith('\n') else 0:][1] if 'item' in c else None) for c in ch_] == [('old Helmet', 'Old Hat'), ('old Ring 1', 'Life Ring'), ('new Ring 1', 'New Ring'), ('off Ring 1', 'Life Ring')], 'the gear worn before goes back on whole, and the new rare on top of it')
sl_ = '<Slot name="Ring 2" itemId="7"/>'; cb_ = owned.chain(['Ring 1', 'Ring 2'], ['Ring 1', 'Ring 2'], {'Ring 1': 'a'}, {'Ring 1': 'b', 'Ring 2': 'c'}, sl_); must([c['key'] for c in cb_] == ['old Ring 1', 'old Ring 2', 'new Ring 1', 'off Ring 1', 'new Ring 2'] and cb_[1]['sub'] == [[sl_, sl_.replace('7', '0')]], 'a slot that was empty is emptied again, and its piece goes on last')
def mv_(old=OLD_, ups=(), code=T0_, made=MK_, **k): return moved.build(old, dict({'code_analysed': code, 'config_hash': 'h', 'detail': {'made': made, 'upgrades': list(ups)}}, **k), {}, {})
NU_ = [dict(TU_[1], rank=1), dict(fu('Fresh (2 points)', rank=2, nodes={'add': [7], 'drop': []}), step=True), dict(TU_[2], rank=3), dict(TU_[3], rank=4, step=False), dict(TU_[0], upgrade='Rare ring with maximum Life and +2 to Level', rank=5)]
o_ = mv_(ups=NU_); must([[x['n'] for x in o_[k]] for k in ('new', 'back', 'out')] == [['Fresh (2 points)'], [], ['Other (1 point)']] and [(x['n'], x['by']) for x in o_['order']] == [('Rare ring with maximum Life and +2 to Level', -2)] and o_['out'][0]['rank'] == 4 and not o_['causes'], 'new, gone and moved steps are found, and a rare for a slot is the same step with other lines')
must('close call' in o_['new'][0]['why'], 'with the same build, data and rules a change is called a close call')
RU_ = dict(MK_, rules={'id': 'bb', 'v': '2026-12-29'}); DA_ = dict(MK_, data=dict(MK_['data'], engine='poe2brain 0.10.2, Path of Building fff0000', top='2026-12-28'))
must([(lambda o: ([c['k'] for c in o['causes']], o['new'][0]['why'].split(':')[0]))(mv_(ups=NU_, made=m, code=c)) for m, c in ((RU_, T0_), (DA_, T0_), (MK_, T1_), (dict(DA_, rules=RU_['rules']), T0_), (RU_, T1_))] == [(['rules'], "The app's rules"), (['data'], 'The data'), (['build'], 'Your build'), (['data', 'rules'], "It may be the data or the app's rules"), (['build', 'rules'], 'Most likely your build')], 'the build, the data and the rules are told apart, and with more than one it says it may be either')
must('Path of Building was updated and what top players use was read again (28 Dec)' in mv_(ups=NU_, made=DA_)['causes'][0]['t'], 'what moved in the data is named')
PR_ = dict(MK_, data=dict(MK_['data'], prices='2026-12-28')); po_ = mv_(ups=NU_ + [dict(fu('Dear Hat', 'Helmet', 'Gear', rank=6), step=True)], made=PR_)['new']; must(['Prices moved' in x['why'] for x in po_] == [False, True], 'prices are a reason only for something that has one')
un_o = mv_(dict(OLD_, made=None), NU_); must(un_o.get('unknown') and 'kept no note' in un_o['new'][0]['why'], 'an older analysis with no note of its rules is not guessed at')
tk_ = mv_(ups=NU_[1:2], code=T1_); must(tk_['took'] == 3 and [x['n'] for x in tk_['out']] == ['Other (1 point)'], 'a step the player took is not one that went missing')
must(moved.build({'basic': True}, NEW_) is None and moved.build({}, NEW_) is None and mv_(dict(OLD_, was=dict(OLD_['was'], upgrades=[dict(u, step=False) for u in TU_])), NU_) is None, 'nothing is said with no plan to compare')
# ---- the last plan's steps measured again (again.py, 31 Dec 2026): still good, done, or dropped and why
import again, types, wsets
AT_ = {str(i): {'name': 'P%d' % i, 'connections': [{'id': i + 1}] if i < 12 else [], **({'classesStart': ['Sorceress']} if i == 1 else {}), 'isNotable': i in (5, 8)} for i in range(1, 13)}
AX_ = '<Build level="98" className="Sorceress"/><Spec classId="1" nodes="1,2,3,4"/><Item id="1">\n+80 to maximum Life\n</Item>'
def aw_(**k):
    """what autoplan.py hands over, with a Path of Building that reads its answers from `says`: {what the entry holds: (boss DPS, EHP, breaks)}"""
    says, calls = k.pop('says', {}), []
    def measure(plan, out):
        calls.append(plan); one = lambda e: (lambda d: dict({'key': e['key'], 'dps_pct': d[0], 'ehp_pct': d[1], 'breaks': list(d[2:])}) if d else {'key': e['key'], 'error': 'x'})(next((v for q, v in says.items() if q in json.dumps(e)), None))
        return {'steps': [one(e) for e in plan['steps']], 'alone': [one(e) for e in plan['alone']]}
    st_ = wsets.State(AX_, wsets.Tree(AT_, AX_)); w = dict(META={}, RES={}, E={}, BASE={'res': {'fire': 75, 'cold': 60}, 'sus': 100, 'ehp': 100}, steps=[], rows=[], score=lambda q: (q.get('dps_pct') or 0) + (q.get('ehp_pct') or 0), measure=measure, G=1, LV=2, ST0=st_, pay=lambda m: None, pay_set=lambda m: None,
        spec={1, 2, 3, 4}, nname=str, xml=AX_, body=lambda s: None, undone=set(), lines={'Ring 1': ['Rarity: RARE', 'Life Ring', 'Ruby Ring', '+80 to maximum Life']}, worn={'Ring 1': 'Life Ring', 'Helmet': 'Old Hat'}, gems={'Spark', 'Old Gem'}, sockets=5, every={'Spark', 'Old Gem'}, groups={1: 'Spark'}, notable='First Light', skill=None, took=set()); w.update(k); return types.SimpleNamespace(**w), calls
ASTEP = lambda key, row, kind, e, dps=5.0, slot='', cost='Gear', **m: ({'key': key, 'n': row, 'kind': kind, 'name': m.pop('name', row), 'slot': slot, 'e': e, 'f': [dps, 0, 0, 0], **m}, dict(fu(row, slot or 'Passives', cost), step=True, gain_dps='+%.1f%%' % dps, gain_ehp='0.0%'))
def ago_(L, **k):
    w, calls = aw_(**k); prev = {'made': {'steps': again.pack([x for x, _ in L])}, 'was': {'done_at': 'x', 'upgrades': [dict(u, rank=i) for i, (_, u) in enumerate(L, 1)]}}; return again.check(prev, w), calls
HATS_ = ASTEP('u1', 'New Hat', 'unique', {'slot': 'Helmet', 'item': 'New Hat text'}, slot='Helmet'); PAS_ = ASTEP('node_5', 'P5 (1 point)', 'passive', {'alloc': [5]}, cost='Points', name='P5')
g_ = ago_([HATS_, PAS_, ASTEP('g', 'Fine Gem in place of Old Gem', 'gem', {'gem_swap': ['Old Gem', 'Fine Gem'], 'gem_xml': '<Gem/>'}, name='Fine Gem', old='Old Gem', cost='Free')], says={'New Hat text': (4.9, 0), '5]': (.4, 0), 'Fine Gem': (6, 0, 'mana')})[0]
must([(x['state'], x.get('same')) for x in g_] == [('good', True), ('gone', False), ('gone', False)] and 'come next' in g_[0]['why'] and 'Less than a step' in g_[1]['why'] and 'short of Mana' in g_[2]['why'], 'each old step is measured again: still good, worth too little now, or short of something')
d_ = ago_([HATS_, PAS_, ASTEP('g', 'Fine Gem in place of Old Gem', 'gem', {'gem_swap': ['Old Gem', 'Fine Gem']}, name='Fine Gem', old='Old Gem'), ASTEP('f', 'Ring 1 with fire', 'gear', {'slot': 'Ring 1', 'item': 'x'}, slot='Ring 1', tier='fix', el='fire'), ASTEP('a', 'Anoint your amulet with First Light', 'anoint', {'slot': 'Amulet', 'replace': [['a', 'b']]}, slot='Amulet', name='First Light')],
           worn={'Helmet': 'New Hat'}, gems={'Spark', 'Fine Gem'}, took={'P5 (1 point)'})
must([x['state'] for x in d_[0]] == ['done'] * 5 and d_[0][1]['why'] == 'You took it.' and 'at its cap' in d_[0][3]['why'] and not d_[1], 'what the build has now is done, and nothing is measured for it')
n_ = ago_([ASTEP('g', 'Fine Gem in place of Lost Gem', 'gem', {'gem_swap': ['Lost Gem', 'Fine Gem']}, name='Fine Gem', old='Lost Gem'), ASTEP('node_8', 'P8 (4 points)', 'passive', {'alloc': [5, 6, 7, 8]}, name='P8', cost='Points'), ASTEP('node_12', 'P12 (1 point)', 'passive', {'alloc': [12]}, name='P12', cost='Points')])
must([x['state'] for x in n_[0]] == ['gone'] * 3 and 'Lost Gem, which it was to replace' in n_[0][0]['why'] and 'pay for its passives' in n_[0][1]['why'] and 'hangs together' in n_[0][2]['why'] and not n_[1], 'a step that no longer fits says what stands in its way')
k_ = ago_([ASTEP('a', 'Anoint your amulet with Second Wind', 'anoint', {'slot': 'Amulet', 'replace': [['Allocates Gone', 'Allocates Second Wind']]}, name='Second Wind'), ASTEP('r', 'Fine Rune in place of Old Rune', 'rune', {'slot': 'Helmet', 'sub': [['<Item id="1">', 'x']]}, slot='Helmet', name='Fine Rune')],
           says={'Allocates First Light': (6, 0)}, lines={'Amulet': ['Neck', '{enchant}Allocates First Light', '+5 to Spirit']})
must(k_[0][0]['now'][0] == 6 and k_[0][1]['state'] == 'gone' and 'helmet has changed' in k_[0][1]['why'], 'an anoint is tried on the amulet worn now, and what a code holds unworn is not taken for what is worn')
py_ = ago_([ASTEP('node_8', 'P8 (4 points)', 'passive', {'alloc': [5, 6, 7, 8]}, name='P8', cost='Points')], says={'8]': (3, -4)}, spec={1, 2, 3, 4, 20, 21, 22, 23}, pay=lambda m: [20, 21, 22, 23], ST0=(lambda x: wsets.State(x, wsets.Tree(dict(AT_, **{str(i): {'name': 'Q', 'connections': [{'id': 3}] if i == 20 else [{'id': i - 1}]} for i in (20, 21, 22, 23)}), x)))(AX_.replace('1,2,3,4', '1,2,3,4,20,21,22,23')), LV=3)[0]
must(py_[0]['state'] == 'gone' and 'other passives have to now' in py_[0]['why'], 'a passive whose points are gone says that others have to pay for it')
bt_ = ago_([PAS_], says={'5]': (4, 0)}, META={'s1': {'kind': 'passive', 'name': 'P5', 'set': 1}}, E={'s1': {'key': 's1', 'alloc': [5], 'set': 1}}, steps=['s1'], rows=[dict(fu('P5 in weapon set 1 (1 point)'), key='s1')])[0]
must(bt_[0]['state'] == 'good' and bt_[0]['why'] == 'Step 1 (P5 in weapon set 1) takes it another way now.', 'a passive the new plan puts in a weapon set names that step')
RNEW_ = dict(META={'ring_best': {'kind': 'gear', 'slot': 'Ring 1'}}, RES={'ring_best': {'dps_pct': 9, 'ehp_pct': 0}}, E={'ring_best': {'key': 'ring_best', 'slot': 'Ring 1', 'replace': []}}, steps=['ring_best'], rows=[dict(fu('Ring 1 with +90 to maximum Mana', 'Ring 1', 'Gear'), key='ring_best')])
s_ = ago_([ASTEP('u2', 'Fancy Ring', 'unique', {'slot': 'Ring 1', 'item': 'Fancy Ring text'}, slot='Ring 1'), ASTEP('ring_best', 'Ring 1 with +50 to maximum Life', 'gear', {'slot': 'Ring 1', 'item': 'Good Ring text'}, slot='Ring 1', tier='best')], says={'Ring text': (5, 0)}, **RNEW_)[0]
must(s_[0]['state'] == 'good' and 'Step 1 (Ring 1 with +90 to maximum Mana) has that slot now. By itself that one gives +9.0% boss DPS.' in s_[0]['why'] and s_[1].get('step') and s_[1]['state'] == 'good', 'a step that lost its place names the one that has it, and a rare for the same slot is the same step')
w_, _c = aw_(steps=['r'], META={'r': {'kind': 'gear', 'slot': 'Ring 1', 'tier': 'best'}}, E={'r': {'key': 'r', 'slot': 'Ring 1', 'replace': [['+80 to maximum Life', '+95 to maximum Mana']]}}, RES={'r': {'dps_pct': 4.04}}, rows=[{'key': 'r', 'upgrade': 'Ring 1 with +95 to maximum Mana'}])
kp_ = again.unpack(again.keep(w_)); must(kp_[0]['e'] == {'slot': 'Ring 1', 'item': 'Rarity: RARE\nLife Ring\nRuby Ring\n+95 to maximum Mana'} and kp_[0]['f'][0] == 4.0 and again.unpack('rubbish') == [], 'a gear step is kept as the whole item, so it can be worn again over another one')
OA_ = {'was': {'upgrades': [dict(PAS_[1], nodes={'add': [5], 'drop': []}), dict(HATS_[1], rank=2)]}}; o1_ = again.check(OA_, aw_(says={'5]': (5, 0)})[0]); must([(x['state'], x.get('rough')) for x in o1_] == [('good', True), ('unknown', True)], 'an analysis from before this keeps only its passives, and the rest says it could not be measured')
WQ_ = lambda q, C, un=False: moved.weighed(q, TU_[3], C, None, False, un); CB_, CR_, CP_ = {'k': 'build', 't': 'x'}, {'k': 'rules', 't': 'x'}, {'k': 'data', 't': 'x', 'pob': True}; GQ_ = {'state': 'gone', 'now': [0, 0], 'same': False}
must(WQ_(GQ_, [CB_, CR_]).startswith('Your build:') and 'Path of Building both' in WQ_(GQ_, [CB_, CP_]) and 'reads it differently' in WQ_(GQ_, [CP_, CR_]) and "the app's rules moved it" in WQ_(dict(GQ_, state='good', same=True), [CR_]) and WQ_(dict(GQ_, state='good', same=True), [CB_, CR_]) == 'It measures the same as then.' and 'close call' in WQ_(dict(GQ_, state='good', same=True), []), 'the old step measured again tells the build from the rules')
mo_ = moved.build(OLD_, {'code_analysed': T0_, 'config_hash': 'h', 'detail': {'made': MK_, 'upgrades': NU_}}, {'again': [{'n': 'New Hat', 'state': 'good', 'step': True, 'was': [10, 5, 0, 0], 'now': [10, 5, 0, 0], 'same': True, 'why': ''}, {'n': 'Other (1 point)', 'state': 'gone', 'was': [2, 0], 'now': [.1, 0], 'same': False, 'why': 'Less than a step has to give.'}]}, {})
must([(x['n'], x['state'], x.get('step'), x.get('rank'), x['why']) for x in mo_['old']] == [('New Hat', 'good', True, 1, ''), ('Other (1 point)', 'gone', None, 4, 'Less than a step has to give.')] and mo_['out'][0]['why'] == mo_['old'][1]['why'], 'the page gets every old step with where it stands today, and one reason for it')
must(rulesv.RULES['id'] == rulesv.now(), 'the mark of the choosing rules is up to date (python3 build.py writes it)')
ce_ = open(os.path.join(HERE, '..', '..', 'dashboard', 'craft_engine.js'), encoding='utf-8').read(); cl_ = re.search(r"(?m)^  const RULES = '(\w*)';.*$", ce_); must(cl_[1] == rulesv.of([ce_.replace(cl_[0], '')]), 'the mark of the crafting odds is up to date (python3 build.py writes it)')
must(rulesv.of(['a = 1\n# x\n\n']) == rulesv.of(['a = 1\r\n']) != rulesv.of(['a = 2\n']), 'a comment does not make new rules')
if shutil.which('node'):   # the page's words for it (src/record.js)
    js_ = open(os.path.join(HERE, '..', '..', 'src', 'record.js'), encoding='utf-8').read()
    pre_ = "const window = {}, dash = { draw() {} }, fmtDec = (v) => String(Math.round(v * 10) / 10), signPct = (v) => (v > 0 ? '+' : v < 0 ? '-' : '') + fmtDec(Math.abs(v)) + '%'; let A = {}; const guideA = () => A;\n"
    H_ = lambda n, h, p=.3, k='exalt', r='n': [{'p': p, 'h': int(i < h), 'k': k, 'r': r} for i in range(n)]
    ask_ = {'a': [[], None, [t1_], [t1_, dict(t1_, **{'from': 'z'})], [t2_]], 'l': [[H_(0, 0), 'exalt'], [H_(4, 1), 'exalt'], [H_(40, 12), 'exalt'], [H_(40, 1), 'exalt'], [H_(40, 12), 'chaos'], [H_(40, 12), 'fix']], 'r': [H_(0, 0), H_(40, 12) + H_(40, 1, k='chaos', r='o')]}
    r = run_js(pre_ + js_ + "\nconst Q = %s; console.log(JSON.stringify({ a: Q.a.map((t) => { A = { track: t, done_at: 'x' }; return rcLine(rcSum()); }), l: Q.l.map(([h, k]) => window.craftRecLine(h, k)), r: Q.r.map((h) => window.craftRecord(h, 'n')) }))" % json.dumps(ask_)); w_ = json.loads(r.stdout) if not r.returncode else {'a': [''] * 5, 'l': [''] * 6, 'r': [''] * 2}; print(r.stderr[-400:]) if r.returncode else None
    must(w_['a'][0] == w_['a'][1] and w_['a'][0].startswith('nothing to go by yet') and w_['a'][2].startswith('3 upgrades checked so far') and 'Too few' in w_['a'][2] and w_['a'][3].startswith('6 upgrades checked. Boss DPS landed within') and w_['a'][4].startswith('nothing could be judged'), 'the line beside the plan says when there is too little to judge by')
    must([x.split(' ')[0] for x in w_['l']] == ['', '4', '40', '40', '', ''] and 'Too few' in w_['l'][1] and 'In line' in w_['l'][2] and 'too kind' in w_['l'][3], 'the line under a crafting move is about that kind of orb, and not there with none recorded')
    must('none yet' in w_['r'][0] and 'By kind' not in w_['r'][0] and 'weak spot is Chaos Orbs: fewer' in w_['r'][1] and '40 are from an earlier version' in w_['r'][1], 'the crafting record names the kind of orb the odds are off for, and how much of it is from older odds')

    r = run_js(pre_ + js_ + "\nconst O = %s; console.log(JSON.stringify([O.map(oldSay), oldCount(O), O.map((x) => OLD_G.filter(([, is]) => is(x)).length)]))" % json.dumps([{'n': 'a', 'state': 'gone', 'was': [5, 0], 'now': [.4, 0], 'why': 'W.'}, {'n': 'b', 'state': 'good', 'step': True, 'was': [5, 0], 'now': [5, 0], 'why': ''}, {'n': 'c', 'state': 'done', 'was': [5, 1], 'why': 'You took it.'}, {'n': 'd', 'state': 'good', 'rough': True, 'was': [5, 0], 'now': [3, 0], 'why': 'W.'}, {'n': 'e', 'state': 'unknown', 'was': [5, 0], 'why': 'U.'}, {'n': 'f', 'state': 'good', 'was': [0, 0], 'now': [0, 0], 'why': 'M.'}])); o_ = json.loads(r.stdout) if not r.returncode else [[''] * 6, '', []]; print(r.stderr[-400:]) if r.returncode else None
    must(o_[0][0].startswith('Gave +5') and o_[0][0].endswith('now. W.') and 'as it did then' in o_[0][1] and o_[0][2].startswith('Gave +5') and 'on top of the steps before it' in o_[0][3] and o_[0][4:] == ['U.', 'M.'] and o_[1] == '1 done, 3 still good, 1 dropped' and o_[2] == [1] * 6, 'the page says of every old step what it gave, what it gives and why, once')

# ---- whatif.py asks several settings at once: what does something is still found, and so is a pair that interacts
with tempfile.TemporaryDirectory() as wd_:
    w_ = lambda n, t: (open(os.path.join(wd_, n), 'w', encoding='utf-8').write(t), os.path.join(wd_, n))[1]
    eng_ = w_('poe2', '''import sys, json
c = [v.split('=')[0] for k, v in zip(sys.argv, sys.argv[1:]) if k == '--config']; d, e = 1000., 5000.
open(__file__ + '.n', 'a').write('.')
for k, a, b in (('rare3', 1.5, 1), ('conditionEnemyShocked', 1.2, 1), ('buffOnslaught', 1.1, 1), ('conditionFullLife', 1, 1.3), ('conditionLowLife', 1, .5), ('conditionMoving', 1.05, 1)): d, e = (d * a, e * b) if k in c else (d, e)
if 'conditionEnemyShocked' in c and 'conditionFullLife' in c: d *= 1.25
if 'buffOnslaught' in c and 'conditionMoving' in c: d *= 1.1
print(json.dumps({'after_stats': {'effective_dps': d, 'total_ehp': e, 'phys_max_hit': e / 2}}))''')
    names_ = ['conditionEnemyShocked', 'buffOnslaught', 'conditionFullLife', 'conditionLowLife', 'conditionMoving'] + ['rare%d' % i for i in range(20)]
    co_ = w_('o.json', json.dumps({'rows': [{'var': v, 'label': v, 'type': 'check'} for v in names_]})); bx_ = w_('b.xml', '<PathOfBuilding2><Config><ConfigSet id="1"></ConfigSet></Config></PathOfBuilding2>')
    src_ = open(os.path.join(S, 'whatif.py'), encoding='utf-8').read().replace("[POE2, 'pob'", "[sys.executable, POE2, 'pob'"); ws_ = w_('whatif.py', src_)
    r_ = subprocess.run([sys.executable, ws_, '--poe2', eng_, '--slot', 'x', '--build', bx_, '--configopts', co_, '--out', os.path.join(wd_, 'out.json')], capture_output=True, text=True, env=dict(os.environ, PYTHONPATH=S))
    o_ = json.load(open(os.path.join(wd_, 'out.json'), encoding='utf-8')) if not r_.returncode else {}; T_ = o_.get('toggles') or []
    must({t['var'] for t in T_ if not t.get('quest')} == {'rare3', 'conditionEnemyShocked', 'buffOnslaught', 'conditionFullLife', 'conditionLowLife', 'conditionMoving'} and len(o_['flat']) == 19, 'a setting that does something is found inside a group of ones that do nothing')
    must({tuple(sorted((T_[p[0]]['var'], T_[p[1]]['var']))): p[2] for p in o_.get('pairs') or []} == {('conditionEnemyShocked', 'conditionFullLife'): 1.25, ('buffOnslaught', 'conditionMoving'): 1.1}, 'two settings that interact are found when pairs are measured in groups')

# ---- what else clears a map (clears.py) and how the mapping score counts it
import clears, mapping
EX = clears.explosions([('Ring', 'Enemies you kill have a 10% chance to explode, dealing a quarter of their maximum Life as Chaos damage'), ('Rupture', 'Cursed Enemies killed by you, or by Allies in your Presence, have a 33% chance to explode, dealing a quarter of their maximum Life as Chaos damage'),
    ('Rite', '10% chance for Enemies you Kill to Explode, dealing 100% of their maximum Life as Physical Damage'), ('Helm', 'Minions explode on death, dealing 10% of their maximum life as Physical Damage to enemies within 2 metres'), ('Node', 'Allocates Primed to Explode')], {'curse'})
must([(k['name'], k['extra'], 'needs' in k) for k in EX] == [('Ring', .15, False), ('Rupture', round(.33 * .25 * 6, 2), False), ('Rite', .6, False)], 'explosions on a kill are read with their chance and size, and minions blowing up are not one of them')
must(clears.explosions([('Rupture', 'Cursed Enemies killed by you, or by Allies in your Presence, have a 33% chance to explode, dealing a quarter of their maximum Life as Chaos damage')], set())[0].get('needs') == 'a curse', 'an explosion the build cannot set off says what it needs')
must('needs' not in clears.herald('Herald of Ice', 12426, 24852, {'freeze'}, True) and clears.herald('Herald of Ice', 12426, 24852, {'freeze'}, True)['extra'] == 3 and clears.herald('Herald of Ice', 12426, 24852, {'freeze'}, False)['needs'].startswith('an attack') and clears.herald('Herald of Ash', 5, 9, set(), True) is None, 'a Herald counts for what its blast does, for an attack build that sets it off')
PK_ = {'area': 0, 'proj': 0, 'chain': 0, 'pierce': 0, 'fork': 0, 'radius': 0}; mb_ = lambda c, **k: mapping.build(dict({'sus': 50000, 'move': 20, 'pack': PK_}, **k), None, None, {'attacks_per_s': 2}, [], None, 'Strike', monster=(1000, 100), clears=c)
part_ = lambda o, k: next(p for p in o['parts'] if p['key'] == k)
m0_, m1_ = mb_(None), mb_({'others': [{'skill': 'Wave', 'share': .5, 'per_s': 2, 'pack': dict(PK_, area=1.5, radius=5)}], 'kills': [], })
must('with' not in m0_ and m1_.get('with') == 'Wave' and 'With Wave' in part_(m1_, 'kill')['how'] and part_(m1_, 'reach')['score'] > part_(m0_, 'reach')['score'] and part_(m1_, 'kill')['score'] < part_(m0_, 'kill')['score'], 'a second skill that clears better is scored in place of the main one, with its own damage')
must('with' not in mb_({'others': [{'skill': 'Poke', 'share': .01, 'per_s': 2, 'pack': dict(PK_, area=1, radius=1.5)}]}), 'a second skill that hardly does damage is not')
must(part_(mb_({'kills': [{'name': 'Rite', 'how': 'x', 'extra': .6}]}), 'reach')['score'] > part_(m0_, 'reach')['score'] and mb_({'kills': [{'name': 'Rite', 'how': 'x', 'extra': 2, 'needs': 'Shock'}]})['also'] == ['Rite (needs Shock)'], 'what explodes adds to reach only when the build sets it off')
must(part_(mb_({'minions': {'skill': 'Archer', 'count': 6, 'radius': 0, 'proj': 1, 'chain': 0}}), 'reach')['value'] == '6 minions' and part_(mb_({'minions': {'skill': 'Archer', 'count': 6, 'radius': 0, 'proj': 1, 'chain': 0}}), 'reach')['score'] > 50, 'six minions reach more than one enemy at a time')

# ---- Glory, Rage, charges from a mark and too many curses in How to play it (rotation.py)
import rotation as rt_
q_ = lambda types, sup=False, cd=None, const=None: {'types': set(types.split()), 'sup': sup, 'desc': '', 'cd': {20: cd} if cd else {}, 'const': const or {}, 'uses': 1}
QG = {'Hit': q_('Attack Melee Hit'), 'Bolt': q_('Spell Hit'), 'Fury': q_('', True, const={'gain_x_rage_on_melee_hit': 2}), 'Half': q_('', True, const={'support_glory_required_+%_final': -50}),
      'Flag': q_('Banner Persistent', const={'active_skill_requires_X_glory': 100, 'active_skill_generates_mp_%_glory_per_attack_hit': 100, 'glory_generated_from_unique_monsters_+%_final': -50, 'base_skill_effect_duration': 10000}),
      'Mark': q_('Mark', cd=6, const={'base_skill_effect_duration': 8000}), 'Hex': q_('AppliesCurse', const={'base_skill_effect_duration': 9000}), 'Doom': q_('AppliesCurse', const={'base_skill_effect_duration': 9000}), 'Idol': q_('SummonsTotem', const={'base_totem_duration': 8000})}
qx_ = lambda *G: ''.join('<Skill enabled="true" x="1">' + ''.join('<Gem enabled="true" level="20" nameSpec="%s"/>' % n for n in g) + '</Skill>' for g in G)
QC = [{'var': 'bannerPlanted', 'label': 'Is Banner Planted?', 'state': 'sometimes', 'by': ['Flag'], 'why': ''}, {'var': 'multiplierRage', 'label': 'Rage', 'state': 'on', 'by': ['Fury'], 'max': 30, 'why': ''}, {'var': 'useFrenzyCharges', 'label': 'Do you use Frenzy Charges?', 'state': 'sometimes', 'by': ['Mark'], 'why': ''}]
QA = lambda g, keys: {'Speed': 2, 'EnemyCurseLimit': 1} if g == 1 else {}
QR = rt_.build(qx_(['Hit', 'Fury'], ['Flag', 'Half'], ['Mark'], ['Hex'], ['Doom'], ['Idol']), 1, QC, QG, QA, [('Belt', 'Gain 1 Rage on Melee Hit'), ('Node', '25% increased Glory generation')]); qu_ = {u['var']: u for u in QR['uptime']}; qo_ = {w['skill']: w for w in QR['order']}
must(qo_['Flag']['glory'] == 50 and qo_['Flag']['fills_s'] == 4 and qu_['bannerPlanted']['pct'] == 100, 'a banner fills from attack hits: 10 Glory a hit on a boss, one hit a second, a quarter more from passives')
must(qu_['multiplierRage']['per_s'] == 6 and qu_['multiplierRage']['fill_s'] == 5, 'Rage from the support and from gear add up: three a hit, two hits a second')
must('pct' not in qu_['useFrenzyCharges'] and len(QR['notes']) == 1 and qo_['Idol'].get('lasts_s') == 8, 'charges from a mark get no percentage, a second curse is warned about, and a totem says how long it stands')
QS = rt_.build(qx_(['Bolt'], ['Flag']), 1, QC[:1], QG, QA); must('fills_s' not in QS['order'][0] and 'pct' not in QS['uptime'][0], 'a spell does not fill a banner that wants attack hits')

# ---- a Banner counts on a boss once its Glory fills as fast as it runs out (banner.py, ahead.py)
import banner
bw_ = lambda gx, sp=2, L=(): banner.work(gx, 1, QG, lambda g, keys: {'Speed': sp} if g == 1 else {}, list(L))
must(bw_(qx_(['Hit'], ['Flag', 'Half'])) == {'share': 2.0, 'fill': 5.0, 'lasts': 10.0, 'by': ['Flag', 'Half']} and bw_(qx_(['Hit'], ['Flag']), 1)['share'] == .5, 'how long a Banner takes to fill against how long it lasts, and the support it rests on is named')
QG['Flag2'] = QG['Flag']; must(bw_(qx_(['Hit'], ['Flag'], ['Flag2'])) == {'many': 2} and 'share' in bw_(qx_(['Hit'], ['Flag'], ['Flag2']), 2, [('Node', '+1 to maximum number of placed Banners')]), 'two Banners do not count where one can be placed, and do with room for both')
must(bw_(qx_(['Bolt'], ['Flag'])) == {} and bw_(qx_(['Hit'])) == {}, 'a spell build, or one with no Banner, has no answer')
PL = fn('ahead.py', 'planted'); bn_ = lambda **k: dict({'var': 'bannerPlanted', 'state': 'sometimes', 'value': True, 'by': ['Flag'], 'why': ''}, **k); up_ = {'share': 1.2, 'fill': 8.3, 'lasts': 10, 'by': ['Flag']}
r1_, r2_, r3_, r4_ = bn_(), bn_(), bn_(assumed=True), bn_(off_by_player=True)
must(PL([r1_], up_) is True and r1_['state'] == 'on' and 'Flag' in r1_['why'], 'a Banner that holds is counted')
must(PL([r2_], dict(up_, share=.89)) is None and r2_['state'] == 'sometimes' and PL([r3_], {}) is False and 'assumed' not in r3_, 'under 90% it is not, and one an earlier analysis counted is taken off again')
r5_ = bn_(); must(PL([r5_], {'many': 2}) is None and 'one Banner' in r5_['why'], 'a build with more Banners than it can place is told so')
must(PL([r4_], up_) is None and r4_['state'] == 'sometimes', 'a Banner the player switched off stays off')

# ---- Exposure that does not run out on a Shocked boss (Aspect of the Sisters): counted only when the hits keep it Shocked and something applies Exposure
LF = fn('ahead.py', 'lasting'); ex_ = lambda **k: dict({'var': 'conditionEnemyFireExposure', 'state': 'sometimes', 'by': ['Exposing Cry'], 'lasting': 'Aspect of the Sisters'}, **k); on_ = {'state': 'on'}
a_, b_, c_, d_ = ex_(), ex_(off_by_player=True), ex_(state='mapping'), {'var': 'conditionEnemyColdExposure', 'state': 'sometimes', 'by': ['Expose']}
must(LF([a_, b_, c_, d_], on_, .99) == [a_] and a_['state'] == 'on' and 'Aspect of the Sisters' in a_['by'], 'lasting Exposure counts on a boss kept Shocked, and not when the player switched it off, when it needs kills, or without the passive')
must(LF([ex_()], on_, .72) == [] and LF([ex_()], {'state': 'sometimes'}, 1) == [], 'lasting Exposure is not counted when Shock comes and goes')
LX = '<Config activeConfigSet="2"><ConfigSet id="1"><Input name="fx" boolean="false"/></ConfigSet><ConfigSet id="2"></ConfigSet></Config>'
must(fn('stack_plan.py', 'switch_on')(LX, ['fx']).endswith('<ConfigSet id="2"><Input name="fx" boolean="true"/></ConfigSet></Config>'), 'a config option is switched on in the config set in use')

# ---- the order to press skills, and how often a condition is up (rotation.py): a number only where the figures give one
sys.path.insert(0, S); import rotation
g_ = lambda types, sup=False, cd=None, const=None: {'types': set(types.split()), 'sup': sup, 'desc': '', 'cd': {20: cd} if cd else {}, 'const': const or {}, 'uses': 1}
RG = {'Strike': g_('Attack Hit Melee ConsumesCharges'), 'Roar': g_('Warcry Cooldown', cd=8), 'Expose': g_('', True, const={'all_exposure_on_hit_for_duration_ms': 5000}), 'Aura': g_('Persistent HasReservation Buff'),
      'Flag': g_('Banner Persistent HasReservation Duration'), 'Poke': g_('Attack Hit GeneratesCharges'), 'Guard': g_('Attack AppliesParried'), 'Slash': g_('Attack Hit')}
gem_ = lambda n: '<Gem enabled="true" level="20" nameSpec="%s"/>' % n; grp_ = lambda *n: '<Skill enabled="true" x="1">' + ''.join(map(gem_, n)) + '</Skill>'
RX = grp_('Strike') + grp_('Roar', 'Expose') + grp_('Aura') + grp_('Flag') + grp_('Poke') + grp_('Guard') + grp_('Guard') + grp_('Slash')
RC = [{'var': 'conditionEnemyFireExposure', 'label': 'Is the enemy Exposed to Fire?', 'state': 'sometimes', 'by': ['Expose'], 'why': ''}, {'var': 'bannerPlanted', 'label': 'Is Banner Planted?', 'state': 'sometimes', 'by': ['Flag'], 'why': ''},
      {'var': 'useFrenzyCharges', 'label': 'Do you use Frenzy Charges?', 'state': 'on', 'by': ['Poke'], 'why': ''}, {'var': 'parryActive', 'label': 'Enemy has Parry Debuff', 'state': 'sometimes', 'by': ['Guard'], 'why': ''},
      {'var': 'conditionSurrounded', 'label': 'Are you surrounded?', 'state': 'auto', 'by': ['Ring'], 'why': ''}, {'var': 'conditionKilledRecently', 'label': 'Killed recently', 'state': 'mapping', 'by': ['Node'], 'why': ''}]
RO = rotation.build(RX, 1, RC, RG); up = {u['var']: u for u in RO['uptime']}
must([w['skill'] for w in RO['order']] == ['Flag', 'Roar', 'Guard', 'Poke', 'Strike'], 'skills are pressed in order: what is ready, what the boss allows, the builder, then the main skill last; a plain attack and a second copy are left out')
must(RO['always'] == ['Aura'], 'a buff that reserves Spirit is always on and is not in the order')
must(up['conditionEnemyFireExposure'].get('pct') == 62 and up['conditionEnemyFireExposure']['basis'] == 'estimate', 'five seconds of Exposure from a warcry ready every eight is up 62% of the time')
must(all('pct' not in up[k] and up[k]['basis'] == 'timing' for k in ('bannerPlanted', 'useFrenzyCharges', 'parryActive')), 'a banner, charges a skill spends and a parry get no made-up percentage')
must(up['conditionSurrounded'].get('pct') == 100 and 'conditionKilledRecently' not in up, 'what Path of Building counts by itself is always up, and what needs kills is not listed for a boss')

# ---- the mapping score (mapping.py): from what was measured, with the boss taken away and what needs kills switched on
import mapping
MW = {'base': {'dps': 1000}, 'config_used': {}, 'unset': {'enemyIsBoss': 'Pinnacle'}, 'presets': [{'name': 'Pinnacle boss', 'set': {'enemyIsBoss': 'Pinnacle'}, 'dps': 1000}],
      'toggles': [{'var': 'enemyIsBoss', 'value': 'None', 'dps': 1500}, {'var': 'conditionKilledRecently', 'value': True, 'dps': 1200}, {'var': 'bannerPlanted', 'value': True, 'dps': 3000}]}
MC = [{'var': 'conditionKilledRecently', 'value': True, 'label': 'Have you Killed Recently?', 'state': 'mapping'}, {'var': 'bannerPlanted', 'value': True, 'label': 'Is Banner Planted?', 'state': 'sometimes'}]
MB = {'sus': 800, 'move': 17.5, 'mana': [10, 50, False], 'pack': {'area': 1.2, 'radius': 2, 'proj': 4, 'chain': 3, 'pierce': 0, 'fork': 0}}
d_, on_, same_ = mapping.map_dps(MB, MW, MC)
must(round(d_) == 1440 and on_ == ['Killed Recently'] and not same_, 'damage while mapping is the boss figure with the boss taken away and what needs kills switched on, and nothing a boss fight only sometimes allows')
must(round(mapping.map_dps(MB, dict(MW, config_used={'conditionKilledRecently': True}, toggles=[MW['toggles'][0], {'var': 'conditionKilledRecently', 'value': False, 'dps': 800}]), MC)[0]) == 1500, 'what needs kills and was ticked by the player is put back as it was measured, not counted twice')
must(mapping.map_dps(MB, None, MC) == (800.0, [], True), 'with no what-ifs the boss figure is used, and the score says so')
MO = mapping.build(MB, MW, MC, {'attacks_per_s': 2}, [{'type': 'Fire', 'max_hit': 4000}, {'type': 'Chaos', 'max_hit': 1000}], grp_('Herald of Ice') + grp_('Strike'), 'Strike', monster=(1000, 100))
mp = {p['key']: p for p in MO['parts']}
must([mp[k]['score'] for k in ('kill', 'reach', 'speed', 'safe')] == [20, 100, 35, 46] and MO['score'] == 48 and MO['word'] == 'Steady' and MO['weakest'] == 'kill', 'the four parts and the score have their known answers: %s %s' % ([p['score'] for p in MO['parts']], MO.get('score')))
must(mp['kill']['value'] == '2 uses a monster, 6 seconds a rare' and mp['kill']['basis'] == 'estimate' and mp['safe']['value'] == 'Chaos hit of 1,000' and mp['reach']['basis'] == 'estimate', 'each part says what it was worked out from, and reach is always an estimate')
must(MO['also'] == ['Herald of Ice'] and len(MO['watch']) == 1 and 'Mana' in MO['watch'][0], 'a Herald is named and not scored, and Mana that runs out is flagged')
ks_ = lambda d: {p['key']: p for p in mapping.build({'sus': d, 'move': 35}, None, None, {'attacks_per_s': 2}, [], None, monster=(1000, 100))['parts']}
must([ks_(d)['kill']['score'] for d in (1e5, 1e6, 4e6, 4e7)] == [63, 86, 100, 100] and ks_(1e5)['kill']['value'] == 'One use kills a rare' and ks_(3000)['kill']['value'] == 'One use a monster, 6 a rare (3 seconds)' and '4 million' in ks_(1e5)['kill']['how'],
     'killing does not stop at a hundred monsters a second: ten times the damage still scores more, up to 4,000 a second, and the value counts the uses a rare takes')
sp_ = lambda mv, gem=None: next(p for p in mapping.build({'sus': 5000, 'move': mv}, None, None, {}, [], grp_(gem) if gem else None, monster=(1000, 100))['parts'] if p['key'] == 'speed')
must([sp_(m)['score'] for m in (-10, 0, 20, 35, 60, 75, 120)] == [0, 0, 39, 60, 87, 100, 100] and sp_(35)['basis'] == 'measured', 'speed is the travel time saved: boots alone are 60 of the 100 and full marks are at 75%')
must(sp_(35, 'Blink')['score'] == 72 and sp_(35, 'Blink')['basis'] == 'estimate' and sp_(35, 'Blink')['value'] == '+35% movement speed, Blink' and sp_(35, 'Disengage')['score'] == 60 and sp_(35, 'Strike')['score'] == 60,
     'a travel skill counts as 10% more movement speed, as an estimate, and a jump backwards or an ordinary skill does not')
must('score' not in mapping.build({'move': 30}, None, None, {}, [], monster=(1000, 100)) and mapping.log_score(0, 1, 8) == 0 and mapping.log_score(99, 1, 8) == 100, 'no damage figure gives no score, and a part stays between 0 and 100')

# ---- Waystone modifiers to avoid (waystone.py): only what this build's own figures make dangerous, and a search that finds exactly those
import waystone
WJ = re.search(r'const WAY = \[(.*?)\n\];', open(os.path.join(HERE, '..', '..', 'dashboard', 'strats_maps.js'), encoding='utf-8').read(), re.S).group(1)
must([(r[0], r[2]) for r in json.loads('[' + WJ + ']')] == [tuple(w) for w in waystone.WAY], 'waystone.py has the same Waystone modifiers, word for word, as the Strats page')
wreal = lambda t: re.sub(r'\((\d+)\u2013(\d+)\)', r'\1', t).replace('; ', '\n')
must(all([m for m, x in waystone.WAY if re.search(waystone.token(n), wreal(x), re.I)] == [n] for n, _ in waystone.WAY), 'every search piece finds its own modifier and no other')
must(all(re.fullmatch(r'[a-z]+( [a-z]+)*', waystone.token(n)) and waystone.token(n) not in waystone.OTHER for n, _ in waystone.WAY), 'a search piece is whole words, and not wording every Waystone has')
wchk = lambda f, c, l, ch, o=20: [{'check': k + ' resistance', 'value': v, 'over_cap': o if v >= 75 else 0} for k, v in (('Fire', f), ('Cold', c), ('Lightning', l), ('Chaos', ch))]
wdef = lambda p, f, c, l, ch: [{'type': t, 'max_hit': v} for t, v in (('Physical', p), ('Fire', f), ('Cold', c), ('Lightning', l), ('Chaos', ch))]
WT = waystone.build({'kpis': {'life': 3000, 'es': 0, 'crit_chance': 10}, 'checks': wchk(75, 75, 75, 30), 'defence': wdef(9000, 9000, 9000, 9000, 5000)}, {'mana': [50, 10, True]}, grp_('Strike'), monster=(1000, 100))
must(WT['avoid'] == [] and WT['slow'] == [] and 'regex' not in WT, 'a build with nothing to avoid gets no modifiers and no search')
WG = waystone.build({'kpis': {'life': 1000, 'es': 1500, 'crit_chance': 55}, 'checks': wchk(60, 75, 75, -10, 5), 'defence': wdef(900, 2000, 2000, 2000, 800),
                     'rotation': {'order': [{'skill': 'Roar', 'every_s': 8}, {'skill': 'Strike', 'step': 'main'}]}}, {'mana': [10, 50, False]}, grp_('Strike', 'Despair') + '<Item id="1">Ring\n5% of Physical Damage Leeched as Life</Item>', monster=(1000, 100))
wn = lambda L: [x['name'] for x in L]
must(wn(WG['avoid']) == ['Infernal', 'Profane', 'of Erosion', 'Painful', 'Destructive', 'Fleeting', 'of Smothering', 'of Drought'], 'a thin build gets the modifiers its own figures make dangerous, and not penetration when its elemental hits hold')
must(wn(WG['slow']) == ['of Hexwarding', 'of Obstruction', 'of Fatigue'] and all(t['tok'] not in WG['regex'] for t in WG['slow']), 'what only slows a build is listed apart and is not in the search')
must(WG['regex'] == '"extra fire|chaos|weakness|increased monster|bonus|speed|rate of|flask"' and len(WG['regex']) <= waystone.LIMIT, 'the search is the pieces joined with | in quotes, inside the game\u2019s limit')
must('60%' in WG['avoid'][0]['why'] and 'Energy Shield' in WG['avoid'][6]['why'] and all(x['why'] and x['text'] for x in WG['avoid'] + WG['slow']), 'every modifier says which figure of the build makes it a problem')
must(wn(waystone.build({'kpis': {'life': 3000}, 'checks': wchk(75, 75, 75, 30, 5), 'defence': wdef(9000, 5000, 5000, 5000, 5000)}, None, '', monster=(1000, 100))['avoid']) == [], 'thin overcap is no reason to avoid Elemental Weakness on a build whose elemental hits are three times the bar')
must(wn(waystone.build({'kpis': {'life': 3000}, 'checks': wchk(75, 75, 75, 30), 'defence': wdef(9000, 9000, 1100, 9000, 5000)}, None, '<Item id="1">Ring\nRecoup 10% of Damage taken as Life</Item>', monster=(1000, 100))['avoid']) == ['Frostbitten', 'Penetrating', 'of Exposure', 'Painful', 'Destructive', 'Fleeting', 'of Smothering'], 'one weak element brings the modifiers that hit it, and recoup counts as recovery')
must(waystone.plain('-(10–8)% maximum; Monsters have +(26–30)% and (40–36)% less') == '-8 to -10% maximum. Monsters have +26 to 30% and 36 to 40% less', 'a range is written smaller number first, and a lowered one keeps its minus')
must(waystone.search(['x' * 30] * 9) is None and waystone.search([]) is None, 'a search that would not fit, or with nothing in it, is not written')

# ---- a skill that spends charges is measured with them (Falling Thunder read 180 thousand in place of 5 million)
spends = fn('conditions.py', 'spends')
must(spends('Consumes all Power Charges to fire lightning projectiles. Deals more damage per Power Charge consumed.', 'Power'), 'a skill that consumes Power Charges spends them')
must(spends('Expends your Frenzy Charges to strike again.', 'Frenzy'), 'a skill that expends Frenzy Charges spends them')
must(not spends('Consumes all Power Charges to fire lightning projectiles.', 'Frenzy'), 'Power Charges spent are not Frenzy Charges spent')
must(not spends('Cooldown can be bypassed by consuming a Power Charge.', 'Power'), 'skipping a cooldown with a charge is not spending it for damage')
must(not spends('Gain a Frenzy Charge when you consume a Frenzy Charge.', 'Frenzy'), 'a line that gives a charge is not spending')
must(not spends('Supports skills that consume Endurance Charges.', 'Endurance'), 'a support that only names such skills is not spending')
must(not spends('', 'Power') and not spends(None, 'Power'), 'a skill with no text spends nothing')

# ---- what the build does not keep up is not in the boss numbers: Rage from melee hits for a bow or a spell, charges that hang on luck or on a Heavy Stun (the review of 1 Jan 2027)
def conds(gem, *lines, config='{}', sup='', prev=None, more=(), pick=False, rows=None):
    with tempfile.TemporaryDirectory() as d:
        f = lambda n: os.path.join(d, n); os.makedirs(f('Data/Skills')); T = lambda *t: '{ ' + ' '.join('[SkillType.%s] = true,' % x for x in t) + ' }'
        open(f('Data/Skills/a.lua'), 'w').write(''.join('\nskills["%s"] = {\n\tname = "%s",\n\tdescription = "%s",\n\tskillTypes = %s,\n}' % x for x in (('a', 'Lightning Arrow', 'Fire a charged arrow with your bow.', T('Attack', 'RangedAttack')), ('b', 'Spark', 'Launch sparks.', T('Spell')),
            ('c', 'Boneshatter', 'Attack enemies with a melee Strike.', T('Attack', 'Melee')), ('d', 'Falling Thunder', 'Slam the ground. Consumes your Power Charges to fire Projectiles.', T('Attack', 'Melee')), ('f', 'Combat Frenzy', 'While active, grants you a Frenzy Charge when you Freeze, Electrocute or Pin an enemy. This can only occur once every few seconds.', T('Buff')), ('g', 'Ferocity', 'Supported Skills will consume a Frenzy Charge on use if possible, but cannot generate Frenzy Charges.', '{}'),
            ('h', 'Rageforged II', 'Supports any damaging Skill, causing it to spend Rage to deal more damage.', '{}'), ('i', 'Devour', 'Devour a Corpse. For each enemy or corpse devoured, you gain a Power Charge.', T('Attack')), ('j', 'Blood Rage', 'Overcome the fury of battle to consume all your current Rage to gain Frenzy Charges.', T('Buff')))))
        json.dump({'rows': [{'var': v, 'label': v} for v in ('multiplierRage', 'usePowerCharges', 'useFrenzyCharges')]}, open(f('o.json'), 'w')); json.dump({'nodes': {}}, open(f('t.json'), 'w'))
        open(f('b.xml'), 'w').write('<PathOfBuilding2><Skills><Skill enabled="true"><Gem nameSpec="%s"/>%s</Skill>%s</Skills><Items><Item id="1">\nRarity: RARE\nDoom Grip\nGloves\n%s\n</Item><ItemSet id="1"><Slot name="Gloves" itemId="1"/></ItemSet></Items><Tree><Spec nodes=""/></Tree></PathOfBuilding2>' % (gem, sup and '<Gem nameSpec="%s"/>' % sup, ''.join('<Skill enabled="true"><Gem nameSpec="%s"/></Skill>' % m for m in more), '\n'.join(lines)))
        if prev: json.dump({'analysis': {'detail': {'conditions': [{'var': v, 'assumed': True} for v in prev]}}}, open(f('p.json'), 'w'))
        subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'conditions.py'), '--build', f('b.xml'), '--tree', f('t.json'), '--group', '1', '--configopts', f('o.json'), '--config-json', config, '--pob', d, '--config-out', f('c.json'), '--out', f('r.json')] + (['--prev', f('p.json')] if prev else []) + (['--pick'] if pick else []), check=True, capture_output=True)
        if rows is not None: rows.update({r['var']: r for r in json.load(open(f('r.json'), encoding='utf-8'))})
        return {r['var']: r['state'] for r in json.load(open(f('r.json'), encoding='utf-8')) if r['var'] != 'enemyDistance'}, json.load(open(f('c.json')))
MR, LOW, STUN, SURE = 'Gain 3 Rage on Melee Hit', '3% chance to gain a Power Charge on Critical Hit', 'Gain a Power Charge when you Heavy Stun a Rare or Unique Enemy', 'Gain a Power Charge when you consume an Elemental Infusion'
must(conds('Boneshatter', MR)[1].get('multiplierRage') == 30, 'a melee skill keeps Rage from melee hits up')
must(all(conds(g, MR)[0] == {'multiplierRage': 'sometimes'} and 'multiplierRage' not in conds(g, MR)[1] for g in ('Lightning Arrow', 'Spark')), 'a bow or a spell does not')
must(conds('Lightning Arrow', 'Grants 2 Rage on Hit')[1].get('multiplierRage') == 30 and 'multiplierRage' not in conds('Spark', 'Grants 2 Rage on Hit')[1], 'Rage on any hit counts for an attack, not for a spell')
must(conds('Falling Thunder', SURE)[1].get('usePowerCharges') is True and conds('Falling Thunder', LOW, SURE)[1].get('usePowerCharges') is True, 'charges a skill spends count when the build makes them often')
must(all(conds('Falling Thunder', x)[0] == {'usePowerCharges': 'sometimes'} and 'usePowerCharges' not in conds('Falling Thunder', x)[1] for x in (LOW, STUN)), 'and are shown both ways when they hang on a small chance or a Heavy Stun')
must(conds('Falling Thunder', LOW, config='{"usePowerCharges": true}')[1].get('usePowerCharges') is True, 'what the player set stays')
# (2 Jan 2027, from 42 public builds) what only looks like a source of charges, and what a boss may not allow
ON_ = lambda *l, **k: conds('Falling Thunder', *l, **k); off_ = lambda r: 'usePowerCharges' not in r[1]
must(all(ON_(l)[0] == {} for l in ('50% chance when you gain a Power Charge to gain an additional Power Charge', '10% chance to grant a Power Charge to Allies in your Presence on Hit', '10% chance that if you would gain Power Charges, you instead gain up to maximum Power Charges', 'Gain 3 Scales for each Power Charge you consume', 'Gain 5% of Damage as Extra Cold Damage per Power Charge', 'Gain Power Charges instead of Frenzy Charges')), 'a line that only adds to, counts, converts or gives away charges makes none')
must(off_(ON_('25% chance to gain a Power Charge on Hit')) and ON_('25% chance to gain a Power Charge on Hit')[0] == {'usePowerCharges': 'sometimes'}, 'a chance of 25% is one charge in four uses, not a full set for each')
must(all(off_(ON_(l)) for l in ('30% chance to gain a Power Charge when you Stun', '50% chance to gain a Power Charge when you Block', 'Gain a Power Charge on reaching Low Life')) and off_(ON_(more=['Devour'])), 'nor does a Stun, a Block, Low Life or a corpse give one for every use on a boss')
must(ON_('25% chance to gain a Power Charge on Hit', pick=True)[1].get('usePowerCharges') is True, 'but the main skill is still chosen for what it does with them')
must(ON_(SURE, 'Cannot gain Power Charges')[0] == {} and ON_(SURE, 'If you would gain a Power Charge, Allies in your Presence gain that Charge instead')[0] == {}, 'charges you cannot have, or that go to allies, are left off')
# (2 Jan 2027) Path of Building reads Ambushing since 1 Jan, at nothing while its Stealth switch is off: what puts you in Stealth is shown both ways, and what only speaks of Stealth is no source of it
HI_ = lambda l, **k: conds('Lightning Arrow', l, **k)
must(all(HI_(l)[0] == {'conditionInStealth': 'sometimes'} and 'conditionInStealth' not in HI_(l)[1] for l in ('Cloak yourself in shadow, dash in the target direction and enter Stealth, creating a Shade.', 'Supports Melee Attacks, causing them to spend Darkness to count as Attacking from Stealth.', 'Blinds nearby audience members, grants you Stealth, and leaves a Shade.', 'teleport behind them in Stealth, leaving a Shade')), 'what puts you in Stealth is shown both ways, and not counted on a boss')
must(all('conditionInStealth' not in HI_(l)[0] for l in ('Gain 1 Tailwind when you enter Stealth', '10% increased Movement Speed while in Stealth', 'Supports Skills which can put you into Stealth, causing them to grant you Darkness.', '20% increased Damage with Ambushing Skills', 'Does not break Stealth')), 'what only speaks of Stealth is no source of it')
must(HI_('enter Stealth', config='{"conditionInStealth": true}')[1].get('conditionInStealth') is True, 'and the switch stays when the player set it')
def hid_(cond, cfg, unread=()):
    """hidden_worth and unread_say of autoplan.py on a tree with one Ambush notable (1), a small one (2) and a plain one (3)"""
    t = open(os.path.join(S, 'autoplan.py'), encoding='utf-8').read(); t = t[t.index('hidden_worth = lambda ids:'):]; t = t[:t.index('UNSEEN = ')]; u = {i: ['x'] for i in unread}
    g = {'re': re, 'COND': cond, 'CFG': cfg, 'UNREAD': u, 'TR': {'1': {'name': 'Silent', 'isNotable': True, 'stats': ['40% increased Critical Damage Bonus with Ambushing Skills', '8% increased Movement Speed while in Stealth']}, '2': {'name': 'Ambush Damage', 'stats': ['15% increased Damage with Ambushing Skills']}, '3': {'name': 'Plain', 'stats': ['10% increased Damage']}}}
    g['node'] = lambda i: g['TR'].get(str(i)) or {}; g['nname'] = lambda i: g['node'](i)['name']; exec(t, g); g['unread_of'] = lambda ids: [[g['nname'](i), u[i]] for i in ids if i in u]; return g['hidden_worth'], fn('autoplan.py', 'unread_say', g)
hw_, us_ = hid_([{'var': 'conditionInStealth', 'state': 'sometimes'}], {})
must(hw_([1, 2, 3]) == 3.5 and us_([1, 3], 'so X') == ' Silent (\u201c40% increased Critical Damage Bonus with Ambushing Skills\u201d) only counts when you attack from Stealth, so X.' and us_([3], 'so X') == '', 'Ambush passives of a build with Stealth are not the first to pay, and the row says what its figure leaves out: %s' % us_([1, 3], 'so X'))
must(hid_([], {})[0]([1, 2]) == 0 and hid_([{'var': 'conditionInStealth'}], {'conditionInStealth': True})[0]([1, 2]) == 0, 'without Stealth they are free to go, and with the switch on Path of Building measures them')
must(hid_([{'var': 'conditionInStealth'}], {}, [1])[0]([1]) == 3, 'and one an older Path of Building cannot read counts once')
RES_ = ['Gain Power Charges instead of Frenzy Charges', 'Gain Frenzy Charges instead of Endurance Charges', 'Gain Endurance Charges instead of Power Charges']
must(ON_('Gain a Frenzy Charge on Critical Hit', *RES_)[1].get('usePowerCharges') is True and off_(ON_(SURE, *RES_)), 'with Resonance the Power Charges come from what makes Frenzy Charges')
must(conds('Lightning Arrow', more=['Combat Frenzy'], sup='Ferocity')[0] == {'useFrenzyCharges': 'sometimes'}, 'Combat Frenzy hangs on a Freeze, which a boss allows less each time')
must(conds('Lightning Arrow', sup='Ferocity')[0] == {}, 'a support that cannot generate charges makes none')
# what an earlier analysis counted and this one does not is taken out of the settings again; what the player set stays (it came back as if it were theirs)
rw_ = {}; r_ = ON_(LOW, config='{"usePowerCharges": true}', prev=['usePowerCharges'], rows=rw_); must(off_(r_) and 'assumed' not in rw_['usePowerCharges'] and 'off_by_player' not in rw_['usePowerCharges'], 'a correction reaches a character that was analysed before')
must(ON_(SURE, config='{"usePowerCharges": true}', prev=['usePowerCharges'])[1].get('usePowerCharges') is True, 'and what still holds stays on')
must(off_(ON_('50% chance when you gain a Power Charge to gain an additional Power Charge', config='{"usePowerCharges": true}', prev=['usePowerCharges'])) and ON_(config='{"usePowerCharges": true}')[1].get('usePowerCharges') is True, 'nor does one that nothing makes any more, unless the player set it')
# Rage that is used up
must(all(conds('Boneshatter', *l, **k)[0]['multiplierRage'] == 'sometimes' for l, k in (((MR, 'Lose all Rage on reaching Maximum Rage'), {}), ((MR,), {'more': ['Blood Rage']}))), 'Rage that is emptied again and again is not full')
must(conds('Boneshatter', '12% chance that if you would gain Rage on Hit, you instead gain up to your maximum Rage')[0].get('multiplierRage') != 'on', 'a chance to gain more Rage is no source of it')
rw_ = {}; conds('Boneshatter', MR, sup='Rageforged II', rows=rw_); must(rw_['multiplierRage']['spent_by'] == ['Rageforged II'], 'a support that spends Rage is named, for ragekept.py')
QG.update({'Forged': q_('', True, const={'support_rageforged_consumes_X_rage_to_enrage_skill_use': 10, 'rage_skip_consume_chance_%': 30}), 'Flicker': q_('Attack Melee Hit ConsumesCharges', const={'eviscerate_number_of_flickers_per_frenzy_charges_consumed': 3, 'eviscerate_attack_speed_+%_final_while_flickering': 400})})
import ragekept
rk_ = lambda gems_, o, L=(): ragekept.work(qx_(gems_), 1, QG, lambda g, keys: o, list(L))
must(rk_(['Hit', 'Fury', 'Forged'], {'Speed': 1.5}) == {'made': 3.0, 'spent': 10.5, 'by': ['Forged']}, 'Rage made and spent a second: two a hit against seven a use')
must(rk_(['Hit', 'Fury'], {'Speed': 5})['made'] == 4, 'only one hit every half a second gives Rage')
ev_ = rk_(['Flicker', 'Fury', 'Forged'], {'Speed': 10, 'AverageBurstHits': 30}, [('Node', 'Gain 5 Rage on Melee Hit if you\u2019ve spent a Frenzy Charge Recently')]); must(ev_['made'] == 12 and ev_['spent'] == 2.3, 'a skill of many Strikes pays once for all of them: %s' % ev_)
SP_ = fn('ahead.py', 'spends'); sr_ = lambda **k: dict({'var': 'multiplierRage', 'state': 'on', 'spent_by': ['Forged'], 'why': ''}, **k); a1_, a2_, a3_ = sr_(assumed=True), sr_(assumed=True), sr_()
must(SP_([a1_], {'made': 3, 'spent': 10.5}) is False and a1_['state'] == 'sometimes' and 'assumed' not in a1_, 'Rage spent faster than it is made is not counted')
must(SP_([a2_], {'made': 12, 'spent': 2}) is None and a2_['state'] == 'on' and SP_([a3_], {'made': 3, 'spent': 10}) is None and a3_['state'] == 'on', 'Rage that keeps up is, and what the player set stays')

# ---- a code with several gear sets is analysed on the one in use (a Titan with five item sets)
ITEM = '<Item id="%d">\nRarity: RARE\n%s\nIron Ring\nItem Level: 60\nImplicits: 0\n+40 to maximum Life\n</Item>'
XML = ('<?xml version="1.0" encoding="UTF-8"?><PathOfBuilding2><Build level="60" targetVersion="0_1" className="Warrior" ascendClassName="Titan" mainSocketGroup="1" viewMode="IMPORT"></Build>'
       '<Skills activeSkillSet="2"><SkillSet id="1" title="Act 1"><Skill enabled="true" slot="Weapon 1" mainActiveSkill="1"><Gem nameSpec="Boneshatter" level="1" quality="0" enabled="true" count="1"/></Skill></SkillSet>'
       '<SkillSet id="2" title="Maps"><Skill enabled="true" slot="Weapon 1" mainActiveSkill="1"><Gem nameSpec="Earthquake" level="12" quality="0" enabled="true" count="1"/></Skill></SkillSet></Skills>'
       '<Tree activeSpec="2"><Spec title="Act 1" treeVersion="0_1" ascendClassId="0" classId="0" nodes="" masteryEffects=""></Spec><Spec title="Maps" treeVersion="0_1" ascendClassId="0" classId="0" nodes="" masteryEffects=""></Spec></Tree>'
       '<Items activeItemSet="3" useSecondWeaponSet="false">' + ITEM % (1, 'Old Loop') + ITEM % (2, 'Worn Loop')
       + '<ItemSet id="1" title="Act 1"><Slot name="Ring 1" itemId="1"/></ItemSet><ItemSet id="3" title="Maps"><Slot name="Ring 1" itemId="2"/></ItemSet></Items>'
       '<Config activeConfigSet="1"><ConfigSet id="1" title="Default"></ConfigSet></Config></PathOfBuilding2>')
only_active = fn('prep_build.py', 'only_active')
x, gone = only_active(XML)
must(gone == 3, 'three sets not in use are left out (%s)' % gone)
must(len(re.findall(r'<ItemSet\b', x)) == 1 and 'title="Maps"><Slot name="Ring 1" itemId="2"' in x, 'the item set you wear is the one kept')
must('Earthquake' in x and 'Boneshatter' not in x, 'the skill set in use is the one kept')
must(len(re.findall(r'<Spec\b', x)) == 1 and 'title="Maps"' in re.search(r'<Spec\b[^>]*>', x)[0] and 'activeSpec="1"' in x, 'the tree in use is kept, and is now the first')
must(re.search(r'activeItemSet="3"', x) is not None, 'the code still points at the set that was kept')
y, none = only_active(x)
must(none == 0 and y == x, 'a code with one of each is left as it is')

# the same through the script itself, as an analysis runs it
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'in.xml'); open(f, 'w', encoding='utf-8').write(XML)
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'prep_build.py'), '--poe2', 'none', '--out', d, '--xml', f, '--no-check'], capture_output=True, text=True)
    out = os.path.join(d, 'build.xml'); got = open(out, encoding='utf-8').read() if os.path.exists(out) else ''
    must(r.returncode == 0 and got.count('<ItemSet') == 1 and 'Earthquake' in got, 'prep_build.py writes a build with only the sets in use' + ('' if r.returncode == 0 else ': ' + (r.stderr or r.stdout)[-300:]))

# ---- minion builds: minion lines are never thrown away, and a sword build is still not asked about minions
src = open(os.path.join(S, 'autoplan.py'), encoding='utf-8').read()
m = re.search(r"^NEVER = re\.compile\((.*)\)\s*$", src, re.M)
must(m is not None, 'autoplan.py still has its list of lines it never weighs')
if m:
    for minion, want in ((True, False), (False, True)):
        NEVER = eval('re.compile(%s)' % m[1], dict(re=re, MINION=minion))
        must(bool(NEVER.search('Minions deal 30% increased Damage')) == want, 'a minion line is %s on a build whose damage %s from minions' % ('kept' if not want else 'left out', 'comes' if minion else 'does not come'))

# ---- a skill another gem casts is a main skill candidate, with that skill selected in its group (a Spellslinger build read the trigger as its main skill)
sys.path.insert(0, S)
try:
    import main_skill as MS_, gaps as G_
    SK = ('<PathOfBuilding2><Build mainSocketGroup="1"/><Skills activeSkillSet="1"><SkillSet id="1">'
          '<Skill enabled="true" slot="Weapon 1" mainActiveSkill="2" source="Item:4:A Wand"><Gem nameSpec="Spellslinger" skillId="MetaSpellslingerPlayer"/><Gem nameSpec="Comet" skillId="CometPlayer"/><Gem nameSpec="Cold Mastery" skillId="SupportColdMasteryPlayer"/></Skill>'
          '<Skill enabled="true" mainActiveSkill="1"><Gem nameSpec="Ice Nova" skillId="IceNovaPlayer"/><Gem nameSpec="Ice Bite II" skillId="SupportIceBitePlayerTwo"/></Skill>'
          '<Skill enabled="true" mainActiveSkill="1" source="Tree:1"><Gem nameSpec="Mirage Deadeye" skillId="MetaMirageDeadeyePlayer"/><Gem nameSpec="Ice Shot" skillId="IceShotPlayer"/></Skill>'
          '</SkillSet></Skills></PathOfBuilding2>')
    found, sel = MS_.candidates(SK); by = {r['group']: r for r in found}
    must(by.get(1, {}).get('skill') == 'Comet' and by[1].get('via') == 'Spellslinger' and by[1].get('main_active') == 2, 'Comet behind a Spellslinger that a wand grants can be the main skill: ' + json.dumps(by.get(1)))
    must(by.get(2, {}).get('skill') == 'Ice Nova' and not by[2].get('via'), 'an ordinary skill is still a candidate')
    must(3 not in by, 'a skill the tree casts for you is not a main skill')
    grp = G_.skill_groups(SK)
    must(G_.attr(G_.main_gem(grp[0][1], grp[0][2]), 'nameSpec') == 'Comet' and G_.attr(G_.main_gem(grp[1][1], grp[1][2]), 'nameSpec') == 'Ice Nova', 'the gem a group\'s damage comes from is the one selected in it')
    it = {'lines': ['Rarity: RARE', 'A', 'B', 'Sockets: S S', 'Implicits: 2', '{enchant}{rune}64% increased Armour, Evasion and Energy Shield', '{suffix}{crafted}60% increased effect of Socketed Augment Items']}
    iron = {'name': 'Iron', 'lines': ['20% increased Armour, Evasion and Energy Shield'], 'bonded': []}
    got = G_.worn_runes(it, [iron])
    must(got is not None and [r['name'] for r in got] == ['Iron', 'Iron'] and G_.augment(it) == 1.6, 'runes are read in an item that makes its runes 60% stronger')
except Exception as e: must(False, 'the main skill and rune cases ran: %r' % (e,))
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'in.xml'); open(f, 'w', encoding='utf-8').write(XML.replace('<Skill enabled="true" slot="Weapon 1" mainActiveSkill="1"><Gem nameSpec="Earthquake"', '<Skill enabled="true" slot="Weapon 1" mainActiveSkill="1"><Gem nameSpec="Spellslinger" level="1" quality="0" enabled="true" count="1"/><Gem nameSpec="Earthquake"'))
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'prep_build.py'), '--poe2', 'none', '--out', d, '--xml', f, '--no-check', '--skill-group', '1', '--main-active', '2'], capture_output=True, text=True)
    got = open(os.path.join(d, 'build.xml'), encoding='utf-8').read() if r.returncode == 0 else ''
    must('mainActiveSkill="2"' in got and 'mainActiveSkillCalcs="2"' in got, 'prep_build.py selects the cast skill in its group' + ('' if r.returncode == 0 else ': ' + (r.stderr or r.stdout)[-300:]))
AP = ''.join(open(os.path.join(S, f), encoding='utf-8').read() for f in ('autoplan.py', 'autoplan_words.py')); m = re.search(r"^FAR = re\.compile\((.*)\)\s*$", AP, re.M)
must(m is not None, 'autoplan.py still knows which picks depend on distance')
if m:
    FAR = eval('re.compile(%s)' % m[1], dict(re=re))
    must(FAR.search('Projectiles deal 20% more Hit damage to targets in the first 3.5 metres of their movement, scaling down with distance travelled') and not FAR.search('20% increased Projectile Damage'), 'Point Blank and Far Shot depend on distance, plain projectile damage does not')
m = re.search(r"^bare_ = (lambda .*?)\s*(#.*)?$", AP, re.M)
must(bool(m) and eval(m[1], dict(re=re))('Do you use Frenzy Charges') == 'Frenzy Charges' and eval(m[1], dict(re=re))('Is the enemy Blinded') == 'enemy Blinded', 'a condition is named without its question words')

# ---- a passive is recommended outright only where top players and Path of Building agree (agree.py, 28 Dec 2026)
import agree
TA = {'notables': {'1': 80, '2': 40, '3': 60}, 'keystones': {'Big Rule': 29, 'Old Rule': 70}, 'ascendancy': {'First Pick': 97}, 'n': 38, 'of': 'Titan Sunder', 'any': False}
ju = lambda t, g=(), T=TA: agree.judge(T, t, g); no_ = lambda i: ('notables', i, 'N%d' % i)
must([ju([no_(1)])['state'], ju([no_(2)])['state'], ju([no_(9)])['state'], ju([no_(1)], [no_(3)])['state'], ju([no_(1)], [no_(2)])['state'], ju([])['state']] == ['agree', 'agree', 'clash', 'clash', 'agree', ''], 'few top players take it, or it gives up what most of them take: a clash. A small passive gets no opinion')
TT_ = {'notables': {'1': 25, '2': 33}, 'n': 12, 'all': True}; TL_ = {'notables': {'1': 25, '2': 33}, 'n': 60, 'all': True}
must([ju([no_(i)], (), T)['state'] for T in (TT_, TL_) for i in (1, 2, 9)] == ['clash', '', 'clash', 'clash', 'clash', 'clash'] and ju([no_(2)], (), TT_)['thin'][0][1] == 33 and ju([no_(9)], (), {'notables': {'1': 80}, 'n': 12})['state'] == '' and ju([no_(9)], (), {'notables': {'1': 80}, 'n': 38})['state'] == 'clash', 'with twelve trees read a share of a third is too few to say, with sixty it is a no, and one that is not on a short list is only a no when enough were read')
must(abs(agree.upto(50, 100) - 56.3) < .5 and agree.upto(0, 12) < 15 and agree.upto(33, 12) > 50, 'the highest share that could lie behind what was read')
must(ju([no_(9)], [no_(3)], dict(TA, notables=None))['state'] == '' and ju([('keystones', 'Big Rule', 'Big Rule')], (), dict(TA, notables=None))['state'] == 'clash', 'a build whose trees nobody has read gets no opinion on its notables, while keystones are counted for it')
must(agree.line(TA, ju([no_(9)], [no_(3)]), '+5.2% boss DPS') == 'Path of Building measures +5.2% boss DPS, but fewer than 35% of the 38 top players compared take N9, and 60% of them take N3, which this gives up.', 'both sides are in one sentence')
must(agree.says(TA, ju([('keystones', 'Big Rule', 'Big Rule')])) == 'only 29% of top Titan Sunder players take Big Rule' and agree.says(dict(TA, any=True, of='Titan'), ju([('ascendancy', 'Other', 'Other')], [('ascendancy', 'First Pick', 'First Pick')])) == 'fewer than 10% of top Titan players, whatever their main skill, take Other, and 97% of them take First Pick, which this gives up', 'a keystone and an ascendancy pick are told by who was counted')
must(agree.backed(TA, ju([no_(3)])) == '60% of the 38 top players compared take N3', 'the other way round: what top players take')

# ---- every top player's main tree (poe.ninja's heatmap): it can back a passive, and never rule one out by itself, as weapon sets are not in it (31 Dec 2026)
TM_ = {'main': {'1': 80, '2': 40, '3': 60, '4': 11}, 'main_n': 3171, 'of': 'Titan Sunder', 'any': False}; TB_ = dict(TM_, notables={'4': 92, '5': 20, '2': 25}, n=60, all=True)
must([ju([no_(i)], (), TM_)['state'] for i in (1, 2, 4, 9)] == ['agree', 'agree', '', ''] and ju([no_(4)], (), TM_)['thin'][0][:2] == ('N4', 11) and ju([no_(1)], [no_(3)], TM_)['state'] == 'clash', 'main trees back a passive and speak for one that is given up; few having it there is no verdict')
must([ju([no_(i)], (), TB_)['state'] for i in (4, 5, 2, 9)] == ['agree', 'clash', 'agree', 'clash'] and agree.shares(TB_) == {'4': 92, '1': 80, '3': 60, '2': 40, '5': 20}, 'with whole trees read as well the higher share counts, and those can say that few take it')
must(agree.backed(TM_, ju([no_(1)], (), TM_)) == '80% of the 3,171 top players compared take N1' and agree.backed(TB_, ju([no_(4)], (), TB_)) == '92% of the 60 top players compared take N4' and agree.why_thin(TM_, ju([no_(4)], (), TM_)).startswith('Only 11% of the 3,171 top players compared have N4 in their main tree. Weapon sets are not'), 'each share is told with the players it was counted over')
must(agree.why_thin(TM_, ju([no_(9)], (), TM_)).startswith('Fewer than 5% of the 3,171 top players compared have N9'), 'one the main trees list leaves out is under its cut')
TBF_ = json.load(open(os.path.join(HERE, '..', 'data', 'top_builds.json'), encoding='utf-8'))['builds']; must(all(v.get('main') and v['main_n'] >= 40 and min(v['main'].values()) >= agree.MAIN and max(v['main'].values()) <= 100 for k, v in TBF_.items() if not k.endswith('|*')), 'every build with a main skill has its main trees counted')
must(agree.says(TB_, ju([no_(5)], [no_(3)], TB_)) == 'only 20% of the 60 top players compared take N5, and 60% of the 3,171 top players compared take N3, which this gives up', 'two shares counted over different players are not called the same ones')
must(agree.says(dict(TM_, notables={'1': 80}, n=38), ju([no_(4)], (), dict(TM_, notables={'1': 80}, n=38))) == 'fewer than 35% of the 38 top players compared take N4', 'a no is told by the whole trees that say it, not by the main trees')
must(not agree.alone(TM_, [no_(4)], '') and agree.now(TM_, 'Old', 'Old', 'New')[0]['main'] is None and agree.now(TM_, 'New', 'Old', 'New')[0]['main'], 'a build with main trees counted is not resting on Path of Building alone, and last league\'s do not count')

# ---- lines Path of Building cannot read (unread.py): a line put in by hand is left out once a newer Path of Building reads it, and the list shipped is of the pinned one
import unread
_r = unread.reads; FZ = 'Skills that have consumed a Frenzy Charge Gain 10% of Damage as Extra Cold Damage'; got_ = []
for v in (False, None, True): unread.reads = lambda l, v=v: v; got_.append(treepath.readable(FZ, 'Consumes a Frenzy Charge'))
unread.reads = _r; must(got_ == ['Gain 10% of Damage as Extra Cold Damage'] * 2 + [None], 'a line put in by hand does not count twice once Path of Building reads it')
_a = unread.ask; unread.ask = lambda L: {l: 'bad' not in l for l in map(lambda t: unread.clean(t).replace('\n', ' ').strip(), L)}
must(unread.table({'1': {'stats': ['fine', 'bad [Shock|thing]']}, '2': {'stats': ['fine\nalso fine']}, '3': {'stats': ['good\nbad two']}, '4': {}}) == {1: ['bad thing'], 3: ['bad two']}, 'the lines it cannot read, by passive, a stat over two lines read line by line'); unread.ask = _a
UR_ = json.load(open(os.path.join(S, '..', 'references', 'unread.json'), encoding='utf-8')); must(UR_['pob'] == json.load(open(os.path.join(S, '..', 'references', 'engine.json'), encoding='utf-8'))['reads']['2']['pob'] and len(UR_['nodes']) > 300, 'the list of unread passives was made with the pinned Path of Building (local/tools/unread.py)')

# ---- what a check of a whole analysis by hand found wrong (1 Jan 2027)
import gaps as GK_
with tempfile.TemporaryDirectory() as d_:
    os.makedirs(os.path.join(d_, 'Data', 'Skills')); os.makedirs(os.path.join(d_, 'Modules')); D_ = os.path.join(d_, 'Data')
    open(os.path.join(D_, 'Gems.lua'), 'w').write('return {\n\t["Metadata/Items/Gems/A"] = {\n\t\tname = "Weaken",\n\t\tvariantId = "W",\n\t\tgrantedEffectId = "WeakenPlayer",\n\t\treqStr = 0,\n\t\treqDex = 0,\n\t\treqInt = 100,\n\t\tTier = 3,\n\t},\n}')
    open(os.path.join(D_, 'Skills', 'act_int.lua'), 'w').write('\nskills["WeakenPlayer"] = {\n\tlevels = {\n' + ''.join('\t\t[%d] = { levelRequirement = %d, cost = { Mana = 4, }, },\n' % (i + 1, l) for i, l in enumerate((0, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90))) + '\t},\n}')
    open(os.path.join(d_, 'Modules', 'CalcTools.lua'), 'w').write('local req = round( ( 5 + ( level - 3 ) * 1.7 ) * ( multi / 100 ) ^ 0.9 ) + 4')
    wk = GK_.gem_list(D_)['Weaken']; gs = GK_.gem_steps(D_); lv_ = lambda have, top=20, level=97: GK_.gem_level(wk, gs, have, top, level)
    must(lv_({'int': 51}) == (8, {'int': 48}, {'int': 157}), 'a skill gem is tried at the highest level your attributes allow: %s' % (lv_({'int': 51}),))
    must(lv_({'int': 200})[0] == 20 and lv_({'int': 200}, level=60)[0] == 14 and lv_({'int': 5})[0] == 1 and lv_({})[0] == 20 and GK_.gem_level(wk, ({}, None), {'int': 5}, 20)[0] == 20, 'enough of it, a low character level, next to none, and nothing known')
br_ = fn('stack_plan.py', 'breaks'); R0_ = lambda need, have=51: {'attrs': {'int': [have, need]}, 'res': {'fire': 75, 'cold': 75, 'lightning': 75}, 'spirit': [0, 0]}
must([br_(R0_(n), R0_(80)) for n in (80, 157)] == [[], ['int']] and br_(R0_(60), R0_(40)) == ['int'] and br_(R0_(40), R0_(40)) == [], 'a gem that needs more than there is breaks, also when another weapon set is short already')
must([GK_.unhit(s) for s in (["30% reduced Evasion Rating if you have been Hit Recently", "100% increased Evasion Rating if you haven't been Hit Recently"], ["20% increased Armour and Evasion Rating", "40% increased Armour if you haven't been Hit Recently"],
    ["100% increased Evasion Rating if you have been Hit Recently", "30% reduced Evasion Rating if you haven't been Hit Recently"], [], None)] == [True, False, False, False, False], 'a passive that only works while nothing hits you is told from one that does more')
must('you have not been hit' in agree.doubt({'flags': ['unhit']}), 'and is unsure for that reason')
must(', and fewer than 35% of' in agree.line(TA, ju([no_(9)], []), '-3.3% boss DPS', False), 'a loss that top players do not take either has no "but"')
AP_ = open(os.path.join(S, 'autoplan.py'), encoding='utf-8').read()
must("'corrupted': 'any'}]" in AP_ and "'any' if l['corrupted'] == 'any' else 'yes'" in AP_ and "if l.get('corrupted') is True: u" in AP_, 'the search for a unique jewel takes corrupted ones, as most only drop that way')
KR_ = re.search(r'KILLS, KILLED, MAPS, ONMAP = 10, (re\.compile\(.*?re\.I\))', AP_); KR_ = eval(KR_[1])
must([bool(KR_.search(s)) for s in ('2% increased Attack Speed with Swords per Enemy killed Recently, up to a maximum of 20%', "8% increased Attack Speed if you've killed Recently", '40% increased Spell Damage if a Minion has been killed Recently')] == [True, True, False], 'passives that grow with your kills are known by their text')

# ---- a protection that went with a piece of gear or a passive is named (protect.py, 1 Jan 2027)
import protect as PR_
must([PR_.says(l) for l in ('{tags:x}Corrupted Blood cannot be inflicted on you', 'You are Immune to Bleeding', 'You cannot be Chilled or Frozen', 'Your speed is unaffected by Slows', 'Body Armour grants Unaffected by Damaging Ailments', 'Immune to Freeze and Chill while Ignited')] ==
    [[('Corrupted Blood', '')], [('Bleeding', '')], [('Chill', ''), ('Freeze', '')], [('Slows', '')], [('Bleeding', ''), ('Poison', ''), ('Ignite', '')], [('Freeze', 'while Ignited'), ('Chill', 'while Ignited')]], 'what a line protects you from, and when')
must(not any(PR_.says(l) for l in ('Totems cannot be Stunned', 'Minions cannot be Blinded', 'Fire Resistance is unaffected by Area Penalties', 'Bells you create are Immune to Elemental Ailments', 'Skills cannot be used', '+20% to Fire Resistance', "Enemies Pinned by you cannot deal Critical Hits")), 'and not what protects something else')
def pc_(boots, nodes, charm=None, helm='Evasion: 200', jewel='', ws=''):
    it = ['Rarity: RARE\nGrip\nBoots\n' + boots, 'Rarity: RARE\nHead\nCap\n' + helm + '\n+5 to Strength', 'Rarity: MAGIC\nCharm\n' + (charm or ''), 'Rarity: RARE\nEye\nRuby\n' + jewel]
    x = '<PathOfBuilding2><Build level="90"/><Tree activeSpec="1"><Spec nodes="%s">%s<Sockets><Socket itemId="4" nodeId="9"/></Sockets></Spec></Tree><Items activeItemSet="1">%s<ItemSet id="1"><Slot itemId="1" name="Boots"/><Slot itemId="2" name="Helmet"/>%s</ItemSet></Items></PathOfBuilding2>' % (nodes, ws,
        ''.join('<Item id="%d">\n%s\n</Item>' % (i + 1, t_) for i, t_ in enumerate(it)), '<Slot itemId="3" name="Charm 1"/>' if charm else '')
    return base64.urlsafe_b64encode(zlib.compress(x.encode())).decode()
PN_ = {'1': {'name': 'Tolerant', 'isNotable': True, 'stats': ['Immune to Bleeding if Equipped Helmet has higher Armour than Evasion Rating', 'Immune to Poison if Equipped Helmet has higher Evasion Rating than Armour']}, '2': {'name': 'Plain', 'stats': ['+5 to Strength']}, '9': {'name': 'Socket', 'stats': []}}
CB_ = 'Corrupted Blood cannot be inflicted on you'; ps_ = lambda a, b, **k: PR_.lost(dict({'code_analysed': a, 'done_at': '2026-12-28T03:00:00Z'}, **k), {'code_analysed': b}, PN_); wh_ = lambda p: [(q['t'], q.get('k') or q.get('charm') or '') for q in (p or {}).get('L') or []]
p1 = ps_(pc_(CB_, '1,2,9', 'Used when you become Stunned'), pc_('+80 to maximum Life', '2,9'))
must(wh_(p1) == [('Corrupted Blood', ''), ('Poison', ''), ('Stun', 'charm')], 'boots, a passive whose condition the helmet meets, and a charm: %s' % wh_(p1))
must(PR_.words(p1) == 'You lost protection since the analysis of 28 Dec: Corrupted Blood (from your old boots); Poison (from Tolerant). Nothing on the build stops Corrupted Blood or Poison now, and EHP does not show it. You also no longer wear a charm against Stun (your old charm).', 'and the words: %s' % PR_.words(p1))
must(ps_(pc_(CB_, '2,9'), pc_('+80 to maximum Life', '2,9', jewel=CB_)) is None and ps_(pc_('', '2,9'), pc_(CB_, '1,2,9')) is None and ps_(pc_('', '2,9'), pc_('', '2,9')) is None, 'nothing is said when another piece has it, when one is gained, or the first time the same code is seen')
must(wh_(ps_(pc_('', '1,2,9', helm='Armour: 300'), pc_('', '1,2,9'))) == [('Bleeding', '')], 'another helmet can take it away too')
v_ = 'Variant: Old\nVariant: Current\nSelected Variant: %d\n{variant:1}Immune to Freeze\n{variant:1,2}Cannot be Poisoned'
must([sorted(PR_.read(pc_(v_ % n_, '2,9'), PN_)['stop']) for n_ in (1, 2)] == [['Freeze', 'Poison'], ['Poison']], 'of a unique with variants only the chosen one protects')
must(wh_(ps_(pc_('', '1,2,9'), pc_('', '2,9', 'Used when you become Poisoned'))) == [('Poison', 'your charm')], 'a charm that still answers it is told apart from nothing at all')
b1 = pc_('+80 to maximum Life', '2,9'); must(ps_(b1, b1, made={'lost': p1}) == p1, 'the same code analysed again still says it')
must(PR_.words(None) == '' and PR_.lost({}, {'code_analysed': b1}, PN_) is None, 'and a first analysis has nothing to compare')

# ---- unsure suggestions say why, and what is only hard to find is not one of them (agree.doubt, 29 Dec 2026)
must([bool(agree.doubt({'flags': f, 'old': 'Ice Bite II'})) for f in (['distance'], ['conditional'], ['top support'], ['kept unique'], ['blind'], ['by text'], [], None, ['random mods'], ['must drop'], ['short of Spirit'], ['later'])] == [True] * 6 + [False] * 6, 'distance, a condition, or something Path of Building cannot judge makes a suggestion unsure; a rare drop does not')
must(agree.doubt({'flags': ['must drop', 'top support', 'top support'], 'old': 'Ice Bite II'}) == 'Most top players keep Ice Bite II, and Path of Building cannot see what it does.', 'the reason is one sentence, said once')
must([agree.alone(T, [t], s) for T, t, s in ((dict(TA, notables=None), no_(1), ''), (TA, no_(1), ''), (dict(TA, notables=None), no_(1), 'top'), (dict(TA, notables=None), ('keystones', 'Big Rule', 'Big Rule'), ''))] == [True, False, False, False], 'a notable rests on Path of Building alone only when nobody has read the trees')
must(all("'%s'" % f in AP for f in agree.DOUBT), 'autoplan.py still sets every flag that makes a suggestion unsure')

# ---- top players' passives, read on demand for one build: only notables most of them take are kept, and too few codes keep nothing
with tempfile.TemporaryDirectory() as d:
    tree = os.path.join(d, 'tree.json'); json.dump({'nodes': {'1': {'name': 'Big One', 'isNotable': True}, '2': {'name': 'Small'}, '3': {'name': 'Key', 'isKeystone': True, 'isNotable': True},
                                                         '4': {'name': 'Asc', 'isNotable': True, 'ascendancyName': 'Titan'}, '5': {'name': 'Rare One', 'isNotable': True}}}, open(tree, 'w'))
    run = lambda ans: subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'top_counts.py'), '--dir', os.path.join(d, 'run'), '--tree', tree, '--ascendancy', 'Titan', '--skill', 'Sunder', '--json', json.dumps(ans), '--day', '2026-12-27'], capture_output=True, text=True)
    r = run({'n': 4, 'blocked': True, 'c': {'1': 100}})
    must(r.returncode != 0 and not os.path.exists(os.path.join(d, 'run', 'top_counts.json')), 'four codes are too few to say what top players take: nothing is kept')
    r = run({'n': 30, 'c': {'1': 80, '2': 99, '3': 90, '4': 95, '5': 20}}); got = json.load(open(os.path.join(d, 'run', 'top_counts.json'))) if r.returncode == 0 else {}
    must(got.get('notables') == {'1': 80, '5': 20} and got.get('all') and got.get('n') == 30 and got.get('skill') == 'Sunder', 'the shares of notables are kept, not small passives, keystones or ascendancy picks' + ('' if r.returncode == 0 else ': ' + r.stderr[-200:]))

# ---- the live dashboard runs each script file in a scope of its own: no file may read a let, const or class of a file that loads after it
import shutil
DASH = os.path.join(HERE, '..', '..', 'dashboard')
if shutil.which('node'):
    with tempfile.TemporaryDirectory() as d:   # the files as the live dashboard gets them (live_fold.py puts pics.js into main.js, craft_data.js into more.js)
        open(os.path.join(d, 'no_pics.js'), 'w').write('{}')   # the pictures are data, and not in the repository
        f_ = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'live_fold.py'), DASH, os.path.join(d, 'no_pics.js'), os.path.join(d, 'live')], capture_output=True, text=True); d = os.path.join(d, 'live')
        if f_.returncode: must(False, 'live_fold.py made the live copies: ' + (f_.stderr or f_.stdout)[-300:])
        else:
            order = re.findall(r'<script[^>]*src="([^"]+)"', open(os.path.join(d, 'index.html'), encoding='utf-8').read())
            r = subprocess.run(['node', os.path.join(HERE, 'scope_check.js')] + [os.path.join(d, f) if os.path.exists(os.path.join(d, f)) else os.path.join(DASH, f) for f in order], capture_output=True, text=True)
            if r.stdout.startswith('skip'): print('skip  ' + r.stdout.strip()[6:] + ', so the page files were not checked for reading each other\'s variables')
            else: must(r.returncode == 0, 'no page file reads a variable of a file that loads after it' + ('' if r.returncode == 0 else ': ' + r.stdout.strip()[:400]))
else: print('skip  node is not installed, so the page files were not checked for reading each other\'s variables')

# ---- known items through the crafting advisor's reader (known/items.js): hybrids, plain and detailed copies, what takes a slot
if shutil.which('node'):
    r = subprocess.run(['node', os.path.join(HERE, 'known', 'test_items.js')], capture_output=True, text=True, encoding='utf-8')
    must(r.returncode == 0, 'the crafting advisor reads every known item right' + ('' if r.returncode == 0 else ': ' + ' / '.join(l[6:] for l in r.stdout.splitlines() if l.startswith('WRONG'))[:900] + r.stderr[-300:]))
else: print('skip  node is not installed, so the known items were not read')

# ---- the change log covers the tools, not anybody's build
LOG = json.load(open(os.path.join(HERE, '..', 'data', 'changelog.json'), encoding='utf-8'))
odd = sorted({x.get('area') for x in LOG} - {'Dashboard', 'Crafting advisor', 'Analysis', 'Windows app'})
must(not odd, 'every change log entry is about one of the tools' + (': ' + ', '.join(map(str, odd)) if odd else ''))
must(all(x.get('title') and x.get('detail') and x.get('at') and not x.get('character') for x in LOG), 'every change log entry has a title, a text and a date, and names no character')
must(len({x['id'] for x in LOG}) == len(LOG), 'no change log id is used twice')
must(all(len(x['short']) <= 90 and x['short'].endswith('.') for x in LOG if 'short' in x), 'a change log highlight is one short line')
must(any('short' in x for x in LOG[:12]), 'the newest change log entries have a highlight for people who skip the details')

# ---- the gear score in parts, and the quicker passive tree (27 Dec 2026: a caster with twelve jewels in the tree lost its gear score, and the check of the build tested nothing)
import gear_lines, tempfile
GJ = [('Ring 1', 'a'), ('Ring 1', 'b'), ('Jewel 7960', 'c'), ('Gloves Jewel Socket 1', 'd'), ('Jewel 1', 'e'), ('Jewel 2', 'f'), ('Jewel 3', 'g'), ('Belt', 'h')]
must(gear_lines.split([s_ for s_, _ in GJ])[0] == ['Ring 1', 'Ring 1', 'Gloves Jewel Socket 1', 'Belt'], 'worn gear is scored before the jewels in the tree')
must([t_ for _, t_ in gear_lines.touches(GJ)] == ['a', 'd', 'h', 'c', 'e', 'f'], 'the check of the build swaps every worn item once and three jewels')
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(gear_lines.__file__)), 'quick')); import quickpob
with tempfile.TemporaryDirectory() as d_:
    f_ = os.path.join(d_, 'bridge.lua'); open(f_, 'w').write('\n'.join((quickpob.HERE, quickpob.HELP, quickpob.OBJ, quickpob.RUN)))
    for q_ in (False, True):
        t_ = open(quickpob.path(f_, quick=q_), encoding='utf-8').read()
        must(all(t_.count(k_) == 1 for k_ in (quickpob.TREE, quickpob.RUN)) and t_.index(quickpob.TREE) < t_.index('ctx.mainObj') < t_.index(quickpob.RUN), 'the engine opens with the quicker tree in place' + (' (quick)' if q_ else ''))

# ---- shared with other players: nothing of the author's own may be in the app (after local/build_download.py has made app/web)
WEB = os.path.join(HERE, '..', '..', 'app', 'web')
if os.path.isdir(WEB):
    import hashlib
    OWN = {'3d24dcb351a694f5d0f8516074301ee9', 'aa47f8215c6f30a0dcdb2a36a9f4168e'}   # md5 of words that must not ship; add one with: python3 -c "import hashlib;print(hashlib.md5(b'word').hexdigest())"
    SAMPLE = 'e391e9e9c50b11bfbe6461d51b978277'   # the one build that may ship: the invented sample character, without its saved figures (28 Dec 2026). Another build in its place fails; change this only for another invented one
    codes, own = [], []
    for r_, _, fs in os.walk(WEB):
        for f in fs:
            if not f.endswith(('.js', '.json', '.html', '.md', '.css', '.py', '.txt')): continue
            t = open(os.path.join(r_, f), encoding='utf-8', errors='replace').read()
            for m_ in re.finditer(r'e[AFJN][A-Za-z0-9+/_-]{900,}={0,2}', t):   # a Path of Building code: zlib at any level, then base64 of either kind
                try:
                    c = m_[0].replace('-', '+').replace('_', '/')
                    x_ = zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4)))
                    if b'<PathOfBuilding' in x_[:200] and not (f == 'sample.json' and hashlib.md5(re.sub(rb'<PlayerStat[^>]*/>', b'', x_)).hexdigest() == SAMPLE): codes.append(f)
                except Exception: pass
            if f == 'LICENSES.txt' or f.endswith('.min.js'): continue   # other people's licences and libraries name their own authors
            own += [f for w in set(re.findall(r'[a-z]{4,}', t.lower())) if hashlib.md5(w.encode()).hexdigest() in OWN]
    must(not codes, 'no character of the author is built into the app' + (': ' + ', '.join(sorted(set(codes))) if codes else ''))
    must(not own, 'no name of the author or his friends is built into the app' + (': ' + ', '.join(sorted(set(own))) if own else ''))
else: print('skip  app/web is not built, so the shared app was not looked through (python3 local/build_download.py)')

# ---- this repository is public: no link to the live dashboard, no mail address, no notes on the owner's build in any file of it (1 Jan 2027: all but the second were)
TR_ = subprocess.run(['git', 'ls-files', '-z'], cwd=os.path.join(HERE, '..', '..'), capture_output=True, text=True, encoding='utf-8')
if TR_.returncode == 0 and TR_.stdout:
    PRIV = re.compile(r"claude\.ai/(?:artifact|public|share|chat|code)/[\w-]{8,}|[\w.+-]+@(?:gmail|outlook|hotmail|icloud|xtra)\.|Builds/Unnamed[ ]build")
    found_ = sorted({f_ + ': ' + m_[0][:30] for f_ in TR_.stdout.split('\0') if f_.endswith(('.py', '.js', '.md', '.json', '.html', '.css', '.yml', '.go', '.txt', '.sh')) and os.path.exists(os.path.join(HERE, '..', '..', f_)) for m_ in PRIV.finditer(open(os.path.join(HERE, '..', '..', f_), encoding='utf-8', errors='replace').read())})
    must(not found_, 'no private link, address or path of the owner is in the repository' + (': ' + ', '.join(found_)[:400] if found_ else ''))
else: print('skip  not a git checkout, so its files were not looked through for private details')

# ---- catalyst quality and a magnitude line raise what a ring reads over what rolled (the numbers a player read off the game)
try:
    import gaps as GR_
    ring = {'corrupted': False, 'lines': ['Rarity: RARE', 'Test Loop', 'Sapphire Ring', "Catalyst: Tul's", 'CatalystQuality: 20', 'Implicits: 1',
            '{tags:cold_resistance,elemental_resistance,elemental,cold,resistance}{range:0.4}+(20-30)% to Cold Resistance',
            '{tags:resource,life}{prefix}{range:0.315789}+(100-119) to maximum Life',
            '{tags:cold_resistance,elemental_resistance,fire_resistance,lightning_resistance,elemental,fire,cold,lightning,resistance}{suffix}{range:1}+(15-16)% to all Elemental Resistances',
            '{tags:elemental_resistance,fire_resistance,elemental,fire,resistance}{suffix}{range:1}+(31-35)% to Fire Resistance',
            '{tags:cold_resistance,elemental_resistance,elemental,cold,resistance}{suffix}{range:0.75}+(41-45)% to Cold Resistance',
            '{prefix}{crafted}{range:0.7}(20-30)% increased Explicit Resistance Modifier magnitudes']}
    got = GR_.raised(ring)
    must(got == [('+24% to Cold Resistance', '+28% to Cold Resistance', True), ('+16% to all Elemental Resistances', '+23% to all Elemental Resistances', False), ('+35% to Fire Resistance', '+44% to Fire Resistance', False), ('+44% to Cold Resistance', '+64% to Cold Resistance', False)], 'a ring with cold quality and a resistance magnitude line reads as the game shows it: ' + json.dumps(got))
    must(GR_.raised({'corrupted': False, 'lines': [l for l in ring['lines'] if 'Catalyst' not in l and 'magnitudes' not in l]}) == [], 'a ring with neither reads as it rolled')
except Exception as e: must(False, 'the raised lines of an item could not be worked out: %r' % e)
# ---- a gear step's first search weighs the whole piece (gaps.whole, gaps.res_floor)
try:
    WW_ = {'life': ('e.1', .05, 139), 'cold': ('e.2', .03, 45), 'phys': ('e.3', .4, 25.5), 'acc': ('e.4', .0001, 450), 'odd': (None, 1, 10)}
    got = GR_.whole([('life', 40), ('cold', 25), ('junk', 10)], WW_, [('junk', 10, 'phys', 15)])
    must(got == {'now': 2.75, 'aim': 8.75, 'min': 7.85, 'stats': [('e.3', .4), ('e.1', .05), ('e.2', .03)]}, 'the bar of a whole-item search is the worn piece plus 85%% of what the swap adds, and it weighs the worn lines too: %r' % (got,))
    must(GR_.whole([('life', 40)], WW_, [('life', 40, 'acc', 100)]) is None, 'no whole-item search when the weights see no gain in the swap')
    got = GR_.res_floor([('+25% to Cold Resistance', {'MissingColdResist': 25}), ('+10% to all Elemental Resistances', {'MissingColdResist': 10, 'MissingFireResist': 4}), ('+40 to maximum Life', {})])
    must(got == {'fire': 4, 'cold': 35}, 'a replacement must bring the resistance the build is short of without the piece, and no more: %r' % (got,))
    must(GR_.res_floor([('+30% to Fire Resistance', {'MissingFireResist': 0})]) == {}, 'resistance over the cap is not asked for again')
except Exception as e: must(False, 'the whole-item search could not be worked out: %r' % e)
# ---- a gear step is measured with whole rares (whole.py), and a pasted item as a whole (measure_item.py)
try:
    import plans, whole as WR_, measure_item as MI_
    T_ = lambda text, fam, tags='': [{'text': text % r, 'fam': fam, 'tags': tags} for r in ('(90-100)', '(70-80)', '(50-60)', '(30-40)', '(10-20)')]
    PL_ = [{'n': n, 'label': n, 'side': sd, 'tiers': T_(tx, fm, tg), 'w': w} for n, sd, tx, fm, tg, w in (('life', 'Prefix', '+%s to maximum Life', 'Life', 'life', 1), ('mana', 'Prefix', '+%s to maximum Mana', 'Mana', 'mana', .9), ('phys', 'Prefix', '%s%% increased Physical Damage', 'Phys', '', .5),
        ('flat', 'Prefix', 'Adds %s Fire Damage', 'Phys', '', .4), ('speed', 'Suffix', '%s%% increased Attack Speed', 'Speed', '', .3), ('crit', 'Suffix', '%s%% increased Critical Hit Chance', 'Crit', '', .2), ('dull', 'Suffix', '+%s to Accuracy Rating', 'Acc', '', .0001))]
    MU_ = [{'n': 'fire', 'side': 'Suffix', 'fams': {'FireRes'}, 'text': ''}, {'n': 'str', 'side': 'Suffix', 'fams': {'Str'}, 'text': ''}]
    got = [[p['text'] for p in WR_.pick(MU_, PL_, g)] for g in ('cheap', 'fair', 'good')]
    must(got == [['+35 to maximum Life'], ['+55 to maximum Life', '+55 to maximum Mana'], ['+75 to maximum Life', '+75 to maximum Mana', '75% increased Physical Damage']], 'a cheap, a fair and a strong rare: better tiers and more lines that help, beside what has to stay: %r' % (got,))
    got = [p['n'] for p in WR_.pick([], [p for p in PL_ if p['n'] != 'mana'], 'good')]
    must(got == ['life', 'phys', 'speed', 'crit'], 'one mod of a family, three a side, and no line that does nothing: %r' % (got,))
    got = [p['n'] for p in WR_.pick(MU_, PL_, 'cheap', lambda n: {'life': 1, 'mana': 3}.get(n, 0))]; must(got == ['mana'], 'of two that gain about as much, the one that rolls more often: %r' % (got,))
    must(WR_.res_line('+44% to Cold Resistance', 50, T_('+%s%% to Cold Resistance', 'x'), 3) == '+55% to Cold Resistance' and WR_.res_line('+44% to Cold Resistance', 10, T_('+%s%% to Cold Resistance', 'x'), 3) == '+35% to Cold Resistance' and WR_.res_line('+99% to Cold Resistance', 99, T_('+%s%% to Cold Resistance', 'x'), 3) == '+99% to Cold Resistance', 'a resistance the build needs is never brought lower than it needs')
    IT_ = ['Rarity: RARE', 'Old Ring', 'Ruby Ring', 'Catalyst: Flesh', 'CatalystQuality: 20', 'Item Level: 80', 'Implicits: 3', '{enchant}{rune}+5 to Strength', '{enchant}10% increased Mana', '{tags:fire}+20% to Fire Resistance', '{tags:life}+80 to maximum Life', '{fractured}+10 to Accuracy Rating', '{tags:cold}+30% to Cold Resistance', 'Corrupted']
    PR_ = WR_.build(IT_, {IT_[12]: '+30% to Cold Resistance'}, [('+60 to maximum Life', 'life'), ('12% increased Cast Speed', ''), ('+5 to maximum Mana', 'mana')]); got = PR_ and WR_.apply(IT_, PR_)
    must(got == IT_[:6] + ['Implicits: 2', IT_[7], IT_[9], '{tags:life}+60 to maximum Life', '12% increased Cast Speed', IT_[12], '{tags:mana}+5 to maximum Mana', 'Corrupted'], 'the worn item becomes the new one: what stays stays, a Vaal enchantment goes, a rune does not, and an extra line finds a place: %r' % (got,))
    PR_ = WR_.build(IT_[:-1], {}, [('+60 to maximum Life', 'life')]); got = PR_ and WR_.apply(IT_[:-1], PR_); must(got == IT_[:10] + ['{tags:life}+60 to maximum Life'], 'fewer lines than before leave no gaps, and what is not corrupted keeps its enchantment: %r' % (got,))
    must(WR_.build(['Rarity: RARE', 'x'], {}, [('y', '')]) is None and WR_.build(IT_[:7] + ['A&quot;B', 'c', 'd', '{x}e&quot;'], {}, [('y', '')]) is None, 'an item that cannot be changed exactly is left to the old way')
    WS_ = {'life': ('e.1', .1, 139), 'cast': ('e.2', 1, 20), 'odd': (None, 5, 5)}; got = GR_.search(WS_, [('life', 100)], [('cast', 15), ('life', 50)], {'cast', 'life'})
    must(got == {'now': 10, 'aim': 20, 'min': 19, 'stats': [('e.2', 1), ('e.1', .1)]} and GR_.search(WS_, [('cast', 20)], [('cast', 20)], {'cast'})['min'] == 20.4, 'the search starts just under the least piece that beat the worn one, and always over the worn one: %r' % (got,))
    must_ = plans.lines_apart; must(must_({'replace': [['Allocates A', 'Allocates B']]}, {'replace': [['{tags:x}+1 Life', '']]}) and must_({'replace': [['+1 Life', '+1 Life\nAllocates B']]}, {'replace': [['+1 Life', '']]}) and not must_({'replace': [['a', 'b']]}, {'replace': [['c', 'd']]}), 'an anoint and a new amulet always go together, two new amulets never')
    ED_ = fn('live.py', 'edit'); must(ED_('{tags:life}+80 to maximum Life', '') == ['--remove-mod', '+80 to maximum Life'] and ED_('a', 'b\n{tags:x}c') == ['--remove-mod', 'a', '--add-mod', 'b', '--add-mod', 'c'] and ED_('Implicits: 3', 'Implicits: 2') == [], 'the live figures read a line that goes and a line that becomes two')
    CP_ = 'Item Class: Rings\r\nRarity: Rare\nDoom Loop\nRuby Ring\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Hale" (Tier: 3) \u2014 Life }\n+75(70-84) to maximum Life\n(a note)\n-5(-7--3)% to Fire Resistance\nQuality (Life Modifiers): +20% (augmented)\n20% increased Explicit Fire Modifier magnitudes\nNote: ~price 1 divine'
    CL_ = MI_.clean(CP_); must(CL_.split('\n')[-2:] == ['+75 to maximum Life', '-5% to Fire Resistance'] and '\r' not in CL_, 'an item copied with the advanced view reads as plain lines: %r' % CL_.split('\n')[-3:])
    TG_ = {'#% to fire resistance': 'elemental,fire', 'item level: #': 'x'}; must(MI_.tagged('Item Level: 80\n-5% to Fire Resistance\n+5% to Fire Resistance (implicit)\nOther', TG_) == 'Item Level: 80\n{tags:elemental,fire}-5% to Fire Resistance\n{tags:elemental,fire}+5% to Fire Resistance (implicit)\nOther', 'a pasted item gets the tags of its mods, which catalysts and some passives read')
    DR_ = MI_.dressed(CL_, ['{enchant}{rune}+5 to Strength', '{enchant}Allocates Acceleration', '{enchant}10% increased Mana', '+1 to Dexterity']); must('+5 to Strength (rune)\nAllocates Acceleration (enchant)' in DR_ and 'increased Mana' not in DR_ and 'Dexterity' not in DR_ and MI_.dressed(CL_ + '\nX (rune)\nAllocates Y', ['{enchant}{rune}Z']) == CL_ + '\nX (rune)\nAllocates Y', 'your runes and anoint are put on an item that has none, and nothing else of yours')
except Exception as e: must(False, 'the whole items could not be worked out: %r' % e)
# ---- defence is more than EHP (defence.py): the weakest hit, the chaos hit, thresholds and recovery steer the plan with it
import defence, plans
dm_ = lambda ehp=10000, p=3000, f=2000, c=2500, l=2600, ch=1500, stun=1000, ail=1000, regen=0, leech=0, life=2000, es=0: {'ehp': ehp, 'sus': 1000, 'life': life, 'es': es, 'hits': {'physical': p, 'fire': f, 'cold': c, 'lightning': l, 'chaos': ch}, 'stun': stun, 'ail': ail, 'regen': [regen, 0], 'leech': leech, 'esregen': 0}
DB = dm_()
must(defence.parts(DB)['hit_type'] == 'fire' and defence.parts(DB)['hit'] == 2000, 'the weakest hit is the smallest of physical, fire, cold and lightning; chaos is weighed apart')
must(defence.pct(dm_(ehp=11000, p=3300, f=2200, c=2750, l=2860, ch=1650, stun=1100, ail=1100), DB) == 10.0, 'everything 10% up is 10% more defence, as EHP alone would say')
must(defence.pct({'ehp': 11000, 'sus': 1}, DB) == 10.0 and defence.pct({'ehp': 11000}, {'ehp': 10000, 'phys': 3000}) == 10.0, 'a measurement with nothing but EHP is judged on EHP')
must(defence.pct(dm_(ehp=11000), DB) == 4.9, 'EHP up 10% with every hit and threshold where it was is worth half of that')
must(defence.pct(dm_(ehp=11000, f=1600), DB) == -1.9, 'EHP up 10% while the weakest hit drops 20% leaves you worse off')
must(defence.pct(dm_(p=6000), DB) == 0.0 and defence.pct(dm_(f=2400), DB) == 5.6, 'a bigger hit of a type that is not the weakest changes nothing; the weakest one does')
must(defence.pct(dm_(regen=20), DB) == 2.0 and defence.pct(dm_(leech=40), DB) == 2.0, '1% of your pool back a second is 2% more defence, and leech counts half')
must(defence.pct(dm_(ch=float('inf')), DB) == 0.0, 'a chaos hit with no limit (Chaos Inoculation) is left out, not counted as endless defence')
mv_ = defence.moved(dm_(ehp=11000, f=1600), DB)
must(len(mv_) == 1 and 'fire' in mv_[0] and '2,000 to 1,600' in mv_[0], 'a row that raises EHP and lowers the weakest hit says so: ' + ' '.join(mv_))
must(defence.moved(dm_(ehp=11000, p=3300, f=2200, c=2750, l=2860, ch=1650, stun=1100, ail=1100), DB) == [], 'a row where everything moves with EHP adds no sentence')
must(any('is then cold (2,500)' in t for t in defence.moved(dm_(f=2700), DB)) and any('20 more' in t for t in defence.moved(dm_(regen=20), DB)), 'a new weakest type and a change in recovery are named')
must(defence.moved(dm_(regen=-94), dm_(regen=-69)) == ['The life you lose a second, after regeneration and leech, goes from 69 to 94.'] and defence.pct(dm_(regen=-94), dm_(regen=-69)) == -2.7, 'a build that pays life each second is told when a change makes it pay more, and it counts against the change')
# the three plans weigh it too: of two pieces for one slot, the Survival plan takes the one that lifts the weakest hit over the one that only lifts EHP
pp_ = {'steps': [], 'alone': [{'key': 'a', 'slot': 'Helmet', 'replace': [['x', 'y']]}, {'key': 'b', 'slot': 'Helmet', 'replace': [['x', 'z']]}], 'rows': [{'key': 'a', 'cap': 1}, {'key': 'b', 'cap': 1}]}
pa_ = {'a': dict(dm_(ehp=11200), key='a', dps_pct=0, ehp_pct=12.0, def_pct=defence.pct(dm_(ehp=11200), DB)), 'b': dict(dm_(ehp=10600, f=2400), key='b', dps_pct=0, ehp_pct=6.0, def_pct=defence.pct(dm_(ehp=10600, f=2400), DB))}
pl_ = plans.build(pp_, DB, pa_, lambda seqs: [[pa_[k] for k in ks] for ks in seqs], lambda ks: True, 0, 5)
must(pl_ and [s['key'] for s in next(p for p in pl_['list'] if p['id'] == 'ehp')['steps']] == ['b'], 'the Survival plan picks the piece that raises the weakest hit over the one with more EHP')

# ---- no step that loses (29 Dec 2026): a chaos piece raised the figure the plan weighs while EHP fell, and stood in every plan at 0% DPS and -2.3% EHP
must([defence.costs(*a) for a in ((0, -2.3, 1, .5), (0, 0, 1, .5), (3.5, -.3, 1, .5), (0, -.04, 1, .5), (0, -.3, 1, .5, .6), (-.3, 4, .1, 1), (14.8, -11, 1, .5))] == [True, False, False, False, False, False, False], 'a step loses when DPS and EHP as shown come out below nothing; a paid-for loss, no change at all and speed while mapping do not')
la_ = {'a': dm_(ehp=9770, ch=2600), 'b': dm_(ehp=10500, p=3100, f=2060)}; la_ = {k: dict(v, key=k, dps_pct=0, ehp_pct=round(v['ehp'] / 100 - 100, 1), def_pct=defence.pct(v, DB)) for k, v in la_.items()}
must(la_['a']['def_pct'] > la_['b']['def_pct'] > 1, 'the test\'s chaos piece is the better one by the figure the plan weighs (%s, %s)' % (la_['a']['def_pct'], la_['b']['def_pct']))
lp_ = plans.build(pp_, DB, la_, lambda seqs: [[la_[k] for k in ks] for ks in seqs], lambda ks: True, 0, 5)
must(lp_ and all([s['key'] for s in p['steps']] == ['b'] for p in lp_['list']) and next(p for p in lp_['list'] if p['id'] == 'ehp')['lost'] == [{'rank': 1, 'dps': 0.0, 'ehp': -2.3}], 'the plans leave it out, say so, and take the next piece for the slot')
# ---- what very different builds broke (31 Dec 2026)
must([round(followed.spent(L_), 3) for L_ in ([], [{'ehp': -10}, {'ehp': -5}, {}], [{'ehp': -10}, {'ehp': 30}])] == [1.0, .855, 1.0], 'what followed advice cost in EHP counts against what the next plan may cost')
WL_ = [{'n': 'Gloves', 'slot': 'Gloves', 'words': ['x']}, {'n': 'Rune', 'slot': 'Weapon 1', 'rune': 'R', 'gone': 'Q'}, {'n': 'Boots', 'slot': 'Boots', 'words': ['x'], 'cheap': True}]
must([followed.undoes(WL_, {}, m) for m in ({'kind': 'gear', 'slot': 'Gloves', 'whole': {'up': []}}, {'kind': 'gear', 'slot': 'Weapon 1', 'whole': {'up': []}}, {'kind': 'unique', 'slot': 'Weapon 1', 'name': 'U'}, {'kind': 'gear', 'slot': 'Boots', 'whole': {'up': []}}, {'kind': 'gear', 'slot': 'Ring 1', 'whole': {'up': []}})] == [['Gloves'], ['Rune'], ['Rune'], [], []],
     'another whole item where the last plan put one, or a rune, goes back on advice; the next step up from a cheap one does not')
GR2_ = __import__('gaps'); GB_ = '<Gem nameSpec="Essence Drain" skillId="EssenceDrainPlayer" level="20">\n<StatSetIndex index="2"/>\n</Gem>\n<Gem nameSpec="Swift Affliction II" skillId="SupportSwift"/>'
must(GR2_.attr(GR2_.main_gem('', GB_), 'nameSpec') == 'Essence Drain' and GR2_.attr(GR2_.gem(GB_), 'level') == '20', 'a gem with a part chosen inside it is the main skill, not the support behind it')
GS_ = '<Skill mainActiveSkill="1">' + GB_ + '</Skill>'; got = fn('stack_plan.py', 'gem_swap', {'G': '1'})(GS_, 'Swift Affliction II', 'X', '<Gem nameSpec="X"/>'), fn('stack_plan.py', 'gem_swap', {'G': '1'})(GS_, 'Essence Drain', 'X', '<Gem nameSpec="X"/>')
must('</Gem>\n<Gem nameSpec="X"/></Skill>' in got[0] and got[1].startswith('<Skill mainActiveSkill="1"><Gem nameSpec="X"/>\n<Gem nameSpec="Swift'), 'and a swap takes the whole gem out, with what is inside it')
with tempfile.TemporaryDirectory() as d:   # a real export writes &apos; and &quot; in its items, where every change looks for ' and "
    f = os.path.join(d, 'in.xml'); open(f, 'w', encoding='utf-8').write(XML.replace('<Items ', '<Items ', 1).replace('</Items>', '<Item id="77">\nRarity: RARE\nX\nRuby Ring\nImplicits: 0\nMinions deal 9% increased Damage if you&apos;ve Hit Recently\nA &quot;B&quot; &amp; C\n</Item></Items>', 1))
    subprocess.run([sys.executable, '-X', 'utf8', os.path.join(S, 'prep_build.py'), '--poe2', 'none', '--out', d, '--xml', f, '--no-check'], capture_output=True, text=True)
    got = open(os.path.join(d, 'build.xml'), encoding='utf-8').read(); must("if you've Hit Recently\nA \"B\" &amp; C" in got, 'an apostrophe in an item line is written the way the changes look for it')
AM_ = '<Slot name="Amulet" itemId="5"/><Item id="5">\nRarity: RARE\nX\nJade Amulet\nImplicits: 0\n+9 to Strength\n<ModRange id="1" range="0.5"/>\n</Item>'
RL_ = fn('stack_plan.py', 'replace_lines', {'slot_item': lambda x, s: '5'}); got = RL_(AM_, 'Amulet', [['+5 to maximum Life', '+5 to maximum Life\nAllocates Fervour']]), RL_(AM_, 'Amulet', [['Allocates Old', 'Allocates Fervour']])
must(got[0] == got[1] and '+9 to Strength\nAllocates Fervour\n<ModRange' in got[0], 'an anoint goes on the amulet worn by then, also when its old line is gone')
try: RL_(AM_, 'Amulet', [['+5 to maximum Life', '+6 to maximum Life']]); must(False, 'any other line that is not there still stops')
except SystemExit: must(True, 'any other line that is not there still stops')
ow_ = [dict(dm_(ehp=10500), key='a', dps_pct=0, ehp_pct=5.0)]; op_ = dict(pp_, goal='balanced'); ol_ = plans.build(op_, DB, pa_, lambda seqs: [[pa_[k] for k in ks] for ks in seqs], lambda ks: True, 0, 5, 9, ow_); bal_ = next(p for p in ol_['list'] if p['id'] == 'balanced')
must(ol_['default'] == 'balanced' and [s['key'] for s in bal_['steps']] == ['a'] and bal_['ehp_pct'] == 5.0 and [s['key'] for s in next(p for p in ol_['list'] if p['id'] == 'ehp')['steps']] == ['b'], 'the page opens on the plan the headline speaks of, with the numbers it was measured with; the other goals keep their own')
must(plans.build(op_, DB, pa_, lambda seqs: [[pa_[k] for k in ks] for ks in seqs], lambda ks: True, 0, 5, 9, [dict(dm_(ehp=13000), key='a')])['list'][-1]['steps'][0]['key'] == 'a', 'a Survival plan with less EHP than the main plan is not offered: the main one stands there')
TH_ = lambda now, then, d: fn('autoplan.py', 'thirsty', {'BASE': {'mana': [100, 400, now]}, 'RES': {'k': {'mana': [100, then, False], 'dps_pct': d}}})('k')
must([TH_(False, 480, 4), TH_(False, 420, 4), TH_(False, 480, 15), TH_(True, 480, 4)] == [True, False, False, False], 'on a build out of Mana, a step that adds much more to the cost than to the damage is no step; one in proportion is, and a build that holds is judged by its breaks')
def BT_(steps, items, lv=8, bud=50, **k):
    """better() on made-up ideas: name -> (worth, kind, slot or passives, points from levels?, price)"""
    ME_ = {n: {'kind': v[1], 'name': n, 'slot': v[2] if isinstance(v[2], str) else None, 'ids': v[2] if isinstance(v[2], list) else [], 'price': v[4] if len(v) > 4 else 0, 'old': 'x' if v[1] in ('gem', 'anoint') else ''} for n, v in items.items()}
    EN_ = {n: dict({'key': n}, **({'slot': v[2], 'replace': [['a', 'Allocates ' + n if v[1] == 'anoint' else 'b']]} if isinstance(v[2], str) else dict(alloc=v[2], points_from='levels'))) for n, v in items.items()}; val_ = lambda n: items[n][0]
    env = dict({'FIX': [], 'NEED': [], 'META': ME_, 'E': EN_, 'plans': plans, 'val': val_, 'kinds': lambda *t: sorted((n for n in items if items[n][1] in t), key=lambda n: -val_(n)), 'SHAKY': lambda n: False, 'free_set': lambda n: False, 'SOLO': False, 'BUD': bud, 'LV': lv, 'holds': lambda ks: True}, **k)
    for n in ('lv', 'pay_', 'same', 'fresh_', 'moves', 'better', 'hands_'): env[n] = fn('autoplan.py', n, env)
    return env if steps is None else env['better'](steps)
IT2_ = {'gun': (3.6, 'gear', 'Weapon 1'), 'rune': (8, 'rune', 'Weapon 1', 0, 1), 'boots': (6, 'gear', 'Boots'), 'bootrune': (6.5, 'rune', 'Boots', 0, 1), 'ano': (4, 'anoint', 'Amulet', 0, 1), 'ano2': (9, 'anoint', 'Amulet', 0, 2), 'amu': (5, 'gear', 'Amulet')}
got = BT_(['ano', 'gun', 'boots', 'amu'], IT2_); must(sorted(got) == ['amu', 'ano2', 'boots', 'rune'], 'an idea worth clearly more than what it takes the place of is the step, one worth about the same is not: %s' % got)
got = BT_(['big'], {'big': (10.7, 'passive', [1, 2, 3, 4, 5]), 'x': (7.5, 'passive', [6, 7, 8]), 'y': (5.9, 'passive', [9, 10, 11])}, lv=6); must(sorted(got) == ['x', 'y'], 'two passives that do more with the same points than the best one alone: %s' % got)

# whole plans are compared, never sums: 'bare' takes the enemy's resistance away, which leaves 'pen' and 'pen2' with nothing to do (1 Jan 2027)
IT3_ = {'bare': (50, 'unique', 'Body Armour', 0, 1), 'pen': (30, 'passive', [1, 2, 3]), 'crit': (20, 'passive', [4, 5, 6]), 'pen2': (25, 'passive', [7, 8, 9])}; env_ = BT_(None, IT3_, lv=3, bud=50)
def all_(ks): x = 1.0; [x := x * (1 + (1 if n in ('pen', 'pen2') and 'bare' in ks else IT3_[n][0]) / 100) for n in ks]; return {'dps_pct': round((x - 1) * 100, 1), 'ehp_pct': 0, 'def_pct': 0, 'res': {}, 'key': 'w'}
def seq_(ks): return list(ks), {'steps': [dict(all_(ks[:i + 1]), key=k, dps_pct=((1 + all_(ks[:i + 1])['dps_pct'] / 100) / (1 + all_(ks[:i])['dps_pct'] / 100) - 1) * 100) for i, k in enumerate(ks)]}
import types, math
env_.update(WD=1, WE=.6, WM=.1, WC=0, SHORT=[], FOL={}, FOCUS='both', G=1, math=math, followed=types.SimpleNamespace(spent=lambda f: 1), DEFP=lambda r: 0, score=lambda r: r['dps_pct'], settle=seq_, arrange=lambda ks: ks,
            measure=lambda p, o: {'alone': [dict(all_([e['key'] for e in a['all']]), key=a['key']) for a in p['alone']]}, print=lambda *a, **k: None); env_['TOTAL'] = fn('autoplan.py', 'TOTAL', env_)
got = fn('autoplan.py', 'polish', env_)(*seq_(['bare', 'pen'])); must(got[0] == ['bare', 'crit'], 'the finished plan gives up a step that another one left with nothing to do, for one that still does something: %s' % got[0])
got = fn('autoplan.py', 'polish', dict(env_, measure=lambda *a: 1 / 0))(*seq_(['bare', 'crit'])); must(got[0] == ['bare', 'crit'], 'and a plan whose steps all do what they did alone costs no measurement')

# what only works on an enemy near you is no step for a build that hits from afar (1 Jan 2027)
nr_ = lambda kind, **m: fn('autoplan.py', 'near_line', {'META': {'k': dict({'kind': kind, 'name': 'N'}, **m)}, 'node': lambda i: {'isNotable': i == 1, 'stats': ['25% increased Damage with Hits against Enemies within 2m'] if i < 3 else ['10% increased Damage']}, 'UTEXT': {'N': 'N\nBow\n{tags:cold}Enemies in your Presence have no Elemental Resistances', 'A': 'A\nBow\nAllies in your Presence deal more Damage\nCurses you inflict spread to enemies within 3 metres when Cursed enemy dies'},
       'treepath': __import__('types').SimpleNamespace(support_text=lambda n: 'dealing more damage based on how close they are to you' if n == 'N' else 'dealing more damage'), 'NEAR': eval(re.search(r'^NEAR = (re\.compile\(.*?re\.I\));', AP, re.M)[1])})('k')
must([bool(nr_('passive', ids=[1])), bool(nr_('passive', ids=[2])), bool(nr_('passive', ids=[3])), bool(nr_('unique')), bool(nr_('unique', name='A')), bool(nr_('gem')), bool(nr_('gem', name='A')), bool(nr_('rune'))] == [True, False, False, True, False, True, False, False],
     'a notable, a unique and a support that need the enemy close are found, small passives on the way and what helps allies are not')

# a weapon that takes both hands leaves nothing for the other one (1 Jan 2027: a staff was advised beside a focus)
import hands
hands._B.update({'Oak Staff': ('Staff', True), 'Old Bow': ('Bow', True), 'Big Axe': ('Two Hand Axe', True), 'Small Wand': ('Wand', False), 'Blue Focus': ('Focus', False), 'Full Quiver': ('Quiver', False), 'Iron Targe': ('Targe', False)})
hx_ = lambda main, off, nodes='1,2': '<Spec nodes="%s"/><Items><Item id="1">\nRarity: RARE\nA\n%s\n</Item><Item id="2">\nRarity: RARE\nB\n%s\n</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 2" itemId="2"/></ItemSet></Items>' % (nodes, main, off)
un_ = lambda base: 'Rarity: UNIQUE\nThing\n' + base
must([hands.frees(hx_('Small Wand', 'Blue Focus'), 'Weapon 1', un_('Oak Staff')), hands.frees(hx_('Small Wand', 'Blue Focus', '1,20701'), 'Weapon 1', un_('Oak Staff')), hands.frees(hx_('Old Bow', 'Full Quiver'), 'Weapon 1', un_('Old Bow')), hands.frees(hx_('Old Bow', 'Full Quiver'), 'Weapon 1', un_('Small Wand')),
      hands.frees(hx_('Big Axe', 'Iron Targe'), 'Weapon 1', un_('Big Axe')), hands.frees(hx_('Big Axe', 'Iron Targe', '32349'), 'Weapon 1', un_('Big Axe')), hands.frees(hx_('Small Wand', 'Blue Focus'), 'Weapon 1', un_('Small Wand')), hands.frees(hx_('Small Wand', 'Blue Focus'), 'Weapon 2', un_('Blue Focus'))]
     == ['Weapon 2', None, None, 'Weapon 2', 'Weapon 2', None, None, None], 'a two-hander empties the other hand, but for a quiver with a bow and what three keystones allow')
must('itemId="0"' in hands.empty(hx_('Small Wand', 'Blue Focus'), 'Weapon 2') and hands.held(hands.empty(hx_('Small Wand', 'Blue Focus'), 'Weapon 2'), 'Weapon 2') == (None, ''), 'and that slot then holds nothing')
must(plans.clash({'e': {'off': 'Weapon 2'}, 'slot': 'Weapon 1'}, {'e': {}, 'slot': 'Weapon 2'}) and not plans.clash({'e': {}, 'slot': 'Weapon 1'}, {'e': {}, 'slot': 'Weapon 2'}), 'no plan has a two-hander and an off-hand')

# light or dark (30 Dec 2026): a colour with no light partner is a dark patch on a light page, and nothing else would say so
sys.path.insert(0, HERE); import light; bare_ = []
for f in light.FILES:
    t_ = open(os.path.join(light.HERE, f), encoding='utf-8').read(); [light.pairs(x, bare_) for x in (re.findall(r'<style>(.*?)</style>', t_, re.S) if f.endswith('.html') else [t_])]
must(not bare_, 'every colour in the stylesheets has a light partner: run build.py (%s)' % bare_[:3])
must(light.pairs('a { color: #fff; background: rgba(0,0,0,.2) url("x#fff"); mask: linear-gradient(#000, #0000); } b { color: light-dark(#123, #456) }') == 'a { color: light-dark(#18141a, #fff); background: light-dark(rgba(40,32,48,.06), rgba(0,0,0,.2)) url("x#fff"); mask: linear-gradient(#000, #0000); } b { color: light-dark(#123, #456) }', 'a colour gets its partner by what it is for, and a pair is left as it is')
nest_ = 'a { background: light-dark(#ffffff, var(--x, var(--y, light-dark(#eee, #16161c)))); }'
must(light.pairs(nest_) == nest_, 'a pair with variables in it is left as it is (30 Dec 2026: the shortcuts card came out dark on a light page)')

def settled(kinds_, gives, base=None):
    """autoplan.py's settle on made-up steps: kinds_ {key: slot}, gives(keys before, key) -> what the step measures there"""
    M_ = {k: {'kind': 'gear', 'slot': s} for k, s in kinds_.items()}; sc = lambda r: r['dps_pct'] + .5 * r['def_pct']; one = {k: gives([], k) for k in kinds_}; v = lambda k: sc(one[k])
    g = dict(META=M_, BUD=50, RES=one, E={k: k for k in kinds_}, G=1, FIX=[], good=list(kinds_), BASE=base or {}, SHORT=['fire'], OUT=set(), LOST={}, val=v, score=sc, floor=lambda k: .5, holds=lambda ks: True, SHAKY=lambda k: False, kinds=lambda *t: sorted(kinds_, key=lambda k: -v(k)),
             costs=lambda r: defence.costs(r['dps_pct'], r['ehp_pct'], 1, .5), measure=lambda p, o: {'steps': [dict(gives(p['steps'][:i], k), key=k) for i, k in enumerate(p['steps'])]})
    g['instead'] = fn('autoplan.py', 'instead', g); st = fn('autoplan.py', 'settle', g); return lambda ks: (lambda out: (out[0], [s['key'] for s in out[1]['steps']], sorted(g['LOST'])))(st(ks))
gv_ = lambda before, k: {'dps_pct': 10 if k == 'ring' else 0, 'ehp_pct': {'chaos': -2.3 if before else 1.5, 'life': 3, 'ring': 0}[k], 'def_pct': {'chaos': 8, 'life': 3, 'ring': 0}[k]}
must(settled({'ring': 'Ring 1', 'chaos': 'Body Armour', 'life': 'Body Armour'}, gv_)(['ring', 'chaos']) == (['ring', 'life'], ['ring', 'life'], ['chaos']), 'a step that only loses on top of the others gives its place to the next best piece for that slot')
must(settled({'ring': 'Ring 1', 'chaos': 'Body Armour'}, gv_)(['ring', 'chaos']) == (['ring'], ['ring'], ['chaos']), 'and with no other piece it is dropped')
rs_ = lambda b, k: {'dps_pct': 9, 'ehp_pct': 0, 'def_pct': 0, 'res': {'fire': 60 if k == 'uniq' else 75 if 'fix' in b or k == 'fix' else 65}}
must(settled({'fix': 'Boots', 'ring': 'Ring 1', 'uniq': 'Belt'}, rs_)(['fix', 'ring', 'uniq'])[0] == ['fix', 'ring'], 'a step that takes back the resistance a step before it closed is no step (31 Dec 2026)')
over_ = {'big': 20, 'small': 15, 'other': 0}; wo_ = {'big': 90, 'small': 6, 'other': 8}
def rv_(b, k): left = 30 - sum(over_[q] for q in b + [k]); return {'dps_pct': wo_[k], 'ehp_pct': 0, 'def_pct': 0, 'res': {'fire': min(75, 75 + left)}, 'over': {'fire': max(0, left)}, 'breaks': ['fire res'] if left < 0 else []}
must(settled({'small': 'Ring 1', 'other': 'Belt', 'big': 'Weapon 1'}, rv_, base={'res': {'fire': 75}, 'over': {'fire': 30}})(['small', 'other', 'big'])[0] == ['other', 'big'], 'when a resistance falls under its cap, the step worth least of those that took from it goes, not the last one')
SK_ = fn('autoplan.py', 'sinks', {'RES': {'u': {'res': {'fire': 20, 'cold': 40}}, 'v': {'res': {'fire': 34, 'cold': 20}}}, 'BASE': {'res': {'fire': 34, 'cold': 40}}, 'SHORT': ['fire', 'cold'], 'META': {'u': {'kind': 'unique'}, 'v': {'kind': 'gear'}, 'f': {'el': 'cold'}}, 'FIX': ['f'], 'shut': lambda f: True})
must((SK_('u'), SK_('v')) == (['fire'], []), 'what lowers a resistance that is short and stays short is no step; one the plan closes is judged on top of that')
must([knobs.penalty(l) for l in (5, 15, 16, 34, 60, 64, 65, 97)] == [0, 0, -10, -20, -40, -50, None, None], 'in the campaign the resistances are read with what the act takes off, from level 65 with the endgame penalty')
wk_ = {'p%d' % i: 'S%d' % i for i in range(14)}; must(settled(wk_, lambda b, k: {'dps_pct': 0 if b else 5, 'ehp_pct': 0, 'def_pct': 0})(list(wk_)) == (['p0'], ['p0'], []), 'however many steps stop paying, the steps returned are the ones measured')

# ---- how far the plan moves when our own weights do (knobs.py, sway.py): today's weights give today's plan, and a close call is named with its weight
import knobs, sway
must(knobs.focus('both') == (1, .6, .3, .15) and knobs.focus('boss') == (1, .4, 0, 0) and knobs.focus('map') == (1, .5, .6, .3) and knobs.W == {'ehp': .5, 'hit': .3, 'chaos': .1, 'stun': .1} and (knobs.REC, knobs.LEECH, knobs.BAR) == (2.0, .5, .9) and not knobs.SET, 'the weights are the ones every known answer was read with, and nothing moves them outside a test')
must(defence.pct(dm_(ehp=11000), DB, {'ehp': 1}, 0) == 10.0 and defence.pct(dm_(ehp=11000, f=1600), DB, sway.HIT_FIRST) == -8.0 and defence.pct(dm_(regen=20), DB, None, 4.0) == 4.0, 'the defence figure can be made another way for one question: EHP alone, the weakest hit first, recovery double')
sw_ = lambda d, e, m=0, c=0: {'dps_pct': d, 'ehp_pct': e, 'def_pct': e, 'move_d': m, 'clear_d': c}
st_ = [{'key': 'a', 'name': 'Sure', 'r': sw_(10, 0), 'on': None, 'bar': .5}, {'key': 'b', 'name': 'Glass', 'r': sw_(4, -5), 'on': None, 'bar': .5}, {'key': 'c', 'name': 'Boots', 'r': sw_(0, 0, 3), 'on': None, 'bar': .5},
       {'key': 'f', 'name': 'Fix', 'r': sw_(-2, 1), 'on': None, 'bar': None}]
sc_ = sway.check(st_, (1, .6, .3, .15))
must([x['key'] for x in sc_['close']] == ['b', 'c'] and sc_['firm'] == 2 and sc_['tried'] == 10, 'a step that pays damage with defence, and one that lives on movement speed, are close calls; a sure one and one kept to close a resistance are not')
must('more than 0.7% of boss DPS (0.6% here)' in sc_['close'][0]['why'] and 'less than 0.17% of boss DPS (0.3% here)' in sc_['close'][1]['why'], 'the row says from which weight it would be no step: 4 - 5w = 0.5 at 0.7, and 3w = 0.5 at 0.17')
must([r['out'] for r in sc_['runs'] if r['kind'] == 'we'] == [[], ['b']] and next(r['knobs'] for r in sc_['runs'] if r['kind'] == 'def' and r['x'] == 'ehp') == {'w': {'ehp': 1}, 'rec': 0}, 'each weight tried says what it moved and how a whole run is given the same weight')
must(sway.check(st_, (1, .4, 0, 0))['tried'] == 6 and [x['key'] for x in sway.check(st_, (1, .4, 0, 0))['close']] == ['b'], 'on a boss, where movement speed and clear count for nothing, they are not tried, and a step today\'s weights would not keep is not called a close call')
pk_ = lambda K, w, rec: ['a', 'b', 'c', 'f'] if K[1] < 1 else ['a', 'c', 'f', 'tank']   # the picking with defence counted double takes another piece for a slot
sp_ = sway.check(st_, (1, .6, .3, .15), pk_, {'tank': 'Tank ring'})
must([x['name'] for x in sp_['swaps']] == ['Tank ring'] and 'would be tried as a step' in sp_['swaps'][0]['why'] and 'more than 1% of boss DPS' in sp_['swaps'][0]['why'], 'what the picking would take in a step\'s place is named, with the weight from which it would')
# an entry of the change log dated later than now is new at every visit, so What's new stands over the page each time (2 Jan 2027: it covered a button in test_pace.py)
import datetime as dt_; late_ = [e['id'] for e in json.load(open(os.path.join(HERE, '..', 'data', 'changelog.json'), encoding='utf-8')) if dt_.datetime.fromisoformat(e['at'].replace('Z', '+00:00')) > dt_.datetime.now(dt_.timezone.utc)]
must(not late_, 'no entry of the change log is dated in the future (%s)' % late_)
# ---- the whole choosing again with each weight (reweigh.py, the app's "Check the weights"): a made-up autoplan.py, so no Path of Building
import reweigh, tempfile
must([reweigh.label(k, x) for k, x in reweigh.tries((1, .4, 0, 0))] == ['Defence counted half', 'Defence counted double', 'Defence judged on EHP alone', 'Defence judged mostly on your weakest hit', 'Life and energy shield recovery counted half', 'Life and energy shield recovery counted double']
     and len(reweigh.tries((1, .6, .3, .15))) == 10 and reweigh.tries((1, .6, .3, .15), ['wm']) == [('wm', .5), ('wm', 2.0)], 'a whole run tries the weights sway.py does, in words, and leaves out the ones that are zero for the focus')
with tempfile.TemporaryDirectory() as rw_:
    rs_ = os.path.join(rw_, 'scripts'); rd_ = os.path.join(rw_, 'run'); os.makedirs(rs_); os.makedirs(rd_)
    open(os.path.join(rs_, 'autoplan.py'), 'w').write('import json, os, sys\nk = json.loads(os.environ.get("POE2_KNOBS") or "{}"); a = sys.argv; assert "--plan-only" in a\n'
        's = ["a", "c", "tank"] if k.get("we") == 2 else ["b", "a", "c"] if k.get("rec") == 4 else ["a", "b", "c"]\n'
        'json.dump({"steps": [{"key": x} for x in s], "rows": [{"key": x, "upgrade": "Row " + x} for x in s + ["z"]]}, open(a[a.index("--plan-to") + 1], "w"))\n')
    jd_ = lambda n, o: json.dump(o, open(os.path.join(rd_, n), 'w')); jd_('ahead_kept.json', {'dir': rd_}); jd_('request_kept.json', {'focus': 'boss'}); jd_('plan.json', {'steps': [{'key': x} for x in 'abc']})
    jd_('sway.json', {'runs': [{'kind': 'we', 'x': 2.0, 'out': ['b', 'c'], 'in': []}, {'kind': 'we', 'x': .5, 'out': [], 'in': []}]}); seen_ = []
    rw = reweigh.check(os.path.join(rd_, 'ahead_kept.json'), os.path.join(rd_, 'request_kept.json'), rs_, None, lambda **k: seen_.append((k['done'], k['total'])))
    w2_ = next(r for r in rw['runs'] if (r['kind'], r['x']) == ('we', 2.0)); r2_ = next(r for r in rw['runs'] if (r['kind'], r['x']) == ('rec', 2.0))
    must(rw['steps'] == 3 and rw['firm'] == 2 and rw['same'] and len(rw['runs']) == 6 and seen_[0] == (0, 7) and seen_[-1] == (6, 7), 'three steps, two of them in the plan whatever the weight, and it says how far it is')
    must(w2_['stay'] == 2 and w2_['out'] == [{'key': 'b', 'name': 'Row b'}] and w2_['in'] == [{'key': 'tank', 'name': 'Row tank'}] and not w2_['order'] and w2_['miss'] == ['c'] and w2_['unsaid'] == ['tank'], 'defence doubled: one step out, one in, by name, and what sway.py had said of it')
    must(r2_['stay'] == 3 and r2_['order'] and not r2_['out'] and [o['out'] for o in rw['plan']] == [[], ['Defence counted double'], []], 'another order is said, and each step says for which weight it leaves')
    must(json.load(open(os.path.join(rd_, 'plan.json'))) == {'steps': [{'key': x} for x in 'abc']} and sorted(os.listdir(rd_)) == ['ahead_kept.json', 'plan.json', 'request_kept.json', 'sway.json'], 'the analysis\'s own plan is not touched and nothing is left behind')
    jd_('plan.json', {'steps': [{'key': 'a'}]}); must(not reweigh.check(os.path.join(rd_, 'ahead_kept.json'), os.path.join(rd_, 'request_kept.json'), rs_, ['wm'])['same'], 'a plan that today\'s weights no longer choose is said')
    try: reweigh.check(os.path.join(rd_, 'gone.json'), os.path.join(rd_, 'request_kept.json'), rs_); must(False, 'an analysis that is gone is refused')
    except RuntimeError as x_: must('again first' in str(x_), 'an analysis that is gone says to run it again')
fs_ = sway.finding(sp_)
must('2 of the 4 steps would not be steps' in fs_ and 'Glass and Boots' in fs_ and 'Tried in their place: Tank ring' in fs_ and 'so more may move' in fs_ and '1% of defence counts as 0.6% of boss DPS' in fs_, 'the finding says the weights, how many steps lean on them, and that it is a floor')
must('none of the 2 steps would be dropped' in sway.finding(sway.check(st_[:1] + st_[3:], (1, .6, .3, .15))), 'a plan nothing moves says so')
# the one weight the player sets (knobs.SAFE, the request's safety): glass cannon halves what defence is worth, tank doubles it, and nothing else moves
must(knobs.focus('both', 'tank') == (1, 1.2, .3, .15) and knobs.focus('map', 'glass') == (1, .25, .6, .3) and knobs.focus('boss', 'even') == knobs.focus('boss') == knobs.focus('boss', 'nonsense') == knobs.focus('boss', None)
     and knobs.safe('tank') == 'tank' and knobs.safe(None) == knobs.safe('x') == 'even', 'the player\'s setting moves what defence is worth, and only that; none or an unknown one is balanced')
must(sway.finding(sp_, 'tank').startswith('You set what defence is worth (Settings > Damage or defence: Tank); the plan\'s other weights are our own choice. Here 1% of defence counts as')
     and sway.finding(sp_, 'even').startswith('What defence is worth is yours to set (Settings > Damage or defence: Balanced)') and sway.finding(sp_) == fs_ and sway.finding(sp_, 'tank')[-60:] == fs_[-60:], 'the finding names the player\'s setting, and reads as before for a plan made without one')
ks_ = [l for l in open(os.path.join(HERE, '..', 'local.js'), encoding='utf-8') if 'safety:' in l]; pg_ = open(os.path.join(HERE, '..', '..', 'dashboard', 'index.html'), encoding='utf-8').read()
must(ks_ and all('value="%s"' % k in pg_.split('id="set-safety"')[1][:300] for k in knobs.SAFE) and "'glass'" in ks_[0] and "'tank'" in ks_[0] and "'even'" in ks_[0], 'the settings screen offers the settings the analysis knows, and the app\'s request sends one of them')
# ---- no trade (solo self-found) and the campaign (28 Dec 2026)
must([knobs.points_ahead(l) for l in (30, 64, 65, 92, 100, 0)] == [10, 10, 35, 8, 0, 100] and knobs.young(64) and not knobs.young(65) and not knobs.young(0), 'a character in the campaign plans the next 10 levels, one past it plans to level 100')
ap_ = open(os.path.join(S, 'autoplan.py'), encoding='utf-8').read(); un_ = next(n for n in ast.parse(ap_).body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'UNPRICED')
ug_ = {'re': re}; exec(compile(ast.Module([un_], []), 'autoplan.py', 'exec'), ug_); unp_ = fn('autoplan.py', 'unpriced', ug_)
CASH = re.compile(r'\bdivs?\b|poe\.ninja|\bbuy|budget|\bprice|listing|cheaper|costs more', re.I)
for t_, w_ in (('+5% DPS. Budget share 12 div, a cap and not a price.', '+5% DPS.'), ('X with middle rolls, in place of Y. poe.ninja has it at about 3.5 div.', 'X with middle rolls, in place of Y.'), ('X. It takes A, B, less than 0.1 div on poe.ninja.', 'X. It takes A, B.'), ('+20 Life: +2% EHP. About 3.0 Exalted Orbs.', '+20 Life: +2% EHP.'),
               ('20% quality of this kind: +3%. About 1.5 Exalted Orbs for ten of them.', '20% quality of this kind: +3%. It takes about ten of them.'), ('Cheaper: Ring 1 with +60 Life', 'Easier: Ring 1 with +60 Life'), ('+5% DPS. Any Megalomaniac is about 0.2 div; the right one costs more.', '+5% DPS.'), ('then gear by gain per divine, with gear caps adding up to {cap_total} div.', 'then gear by gain.')):
    g_ = unp_({'a': [t_]})['a'][0]; must((w_ is None or g_ == w_) and not CASH.search(g_), 'no trade: "%s" says nothing about money' % t_[:48])
must(unp_({'key': 'buy', 'n': 3, 'x': None}) == {'key': 'buy', 'n': 3, 'x': None}, 'no trade: keys and numbers are left alone')
rl_ = fn('autoplan.py', 'rolls'); must(rl_('Adds (4-6) to (10-12) Fire Damage') == [(4, 6), (10, 12)] and rl_('+1 to Level of all Spell Skills') == [(1, 1)], 'the rolls of a mod are read, ranges and fixed numbers alike')
must(ks_ and "'none'" in ks_[0] and 'trade:' in ks_[0] and all('value="%s"' % k in pg_.split('id="set-solo"')[1][:260] for k in ('yes', 'none')) and "R.get('trade') == 'none'" in ap_, 'the settings screen, the app\'s request and the analysis agree on the word for no trade')
cb_ = [{'var': 'conditionEnemyShocked', 'state': 'on', 'share': .939}, {'var': 'bannerPlanted', 'state': 'sometimes', 'share': .84}, {'var': 'x', 'label': 'Far', 'state': 'sometimes', 'share': .5}, {'var': 'y', 'label': 'Always', 'state': 'on', 'share': 1.4}, {'var': 'z', 'state': 'on'}]
bs_ = sway.bars(cb_)
must('Shock counts because your build holds it about 94% of a boss fight; held to 97% it would not' in bs_ and 'Your planted Banner is left out at about 84%' in bs_ and 'Far' not in bs_ and 'Always' not in bs_ and sway.bars(cb_[2:]) == '', 'a condition near the 90% bar is named with how much of the fight it is held; one far from it is not')
must(sway.bars([{'var': 'conditionEnemyShocked', 'state': 'sometimes', 'share': .8999}]).count('about 89%') == 1, 'a share just under the bar never reads as the bar')
# what a condition near the bar is worth: boss DPS with it counted the other way, from the what-ifs (each setting alone, times how far two land from their product)
cw_ = cb_[:2] + [{'var': 'conditionEnemyLightningExposure', 'label': 'Is the enemy Exposed to Lightning?', 'state': 'on', 'rests': 'conditionEnemyShocked'}, {'var': 'conditionEnemyFireExposure', 'state': 'on'}]; cw_[1] = dict(cw_[1], value=True)
wf_ = {'base': {'dps': 17200000}, 'toggles': [{'var': 'conditionEnemyShocked', 'value': False, 'dps': 14000000}, {'var': 'conditionEnemyLightningExposure', 'value': False, 'dps': 16300000}, {'var': 'bannerPlanted', 'value': True, 'dps': 24000000}, {'var': 'conditionEnemyFireExposure', 'value': False, 'dps': 1}], 'pairs': [[0, 1, 1.002, 1, 1], [0, 2, 3, 1, 1]], 'flat': []}
bw2_ = sway.bars(cw_, whatif=wf_)
must(abs(sway.other(cw_[0], cw_, wf_)[0] - 14 / 17.2 * 16.3 / 17.2 * 1.002) < 1e-9 and sway.other(cw_[0], cw_, wf_)[1] == ['Lightning Exposure'], 'Shock is worth what the build loses without it and without the Exposure it holds up, and no other Exposure')
must('held to 97% it would not, and boss DPS would be about 13.3 million, not 17.2 million (Lightning Exposure, which it keeps from running out, goes with it)' in bw2_ and 'Your planted Banner is left out at about 84% of a boss fight; a bar of 80% would count it, for about 24 million boss DPS, not 17.2 million.' in bw2_, 'a condition near the bar says the boss DPS it stands for, counted and left out')
must('(Fire, Cold and Lightning Exposure, which it keeps from running out, go with it)' in sway.bars(cw_[:1] + [dict(cw_[2], var='conditionEnemy%sExposure' % e) for e in ('Fire', 'Cold', 'Lightning')], whatif=dict(wf_, flat=['conditionEnemyFireExposure', 'conditionEnemyColdExposure'], toggles=wf_['toggles'][:3])), 'three kinds of Exposure are named in one go')
must('about 6.6 million, not 8.6 million' in sway.bars(cw_, whatif=wf_, now=8600000), 'the figure is said against the boss DPS of the result')
must(sway.other(cw_[0], cw_, dict(wf_, toggles=wf_['toggles'][1:], pairs=[])) is None and sway.other(cw_[0], cw_[:2], dict(wf_, toggles=[], flat=['conditionEnemyShocked'])) == (1.0, []) and 'would leave boss DPS where it is' in sway.bars(cw_[:1], whatif=dict(wf_, toggles=[], flat=['conditionEnemyShocked'])), 'a condition the what-ifs did not measure gets no figure; one that moves nothing says so')
must(sway.bars(cw_, whatif={'base': {'dps': 5}}) == sway.bars(cw_) and 'the Config tab shows what it adds' in sway.bars(cw_) and sway.amount(632000) == '632 thousand' and sway.amount(123456789) == '123 million', 'with no what-ifs the sentence is the old one')
LS = fn('ahead.py', 'lasting'); lr_ = [{'var': 'conditionEnemyColdExposure', 'state': 'sometimes', 'lasting': 'Aspect', 'by': ['Cry']}]
must(LS(lr_, {'var': 'conditionEnemyShocked', 'state': 'on'}, .95) and lr_[0].get('rests') == 'conditionEnemyShocked', 'Exposure that Shock holds up says what it rests on')

# ---- good mods: a build counts by how many play its ascendancy (worn_weight.py), not the same for each
sys.path.insert(0, HERE); import worn_weight as ww_
wr_ = ww_.rel({'A': 60, 'B': 30, 'C': 10}, {'A': 4, 'B': 4, 'C': 4})
must([round(wr_[a], 2) for a in 'ABC'] == [1.8, .9, .3] and abs(sum(wr_[a] * 4 for a in 'ABC') - 12) < 1e-9, 'four builds each of ascendancies with 60, 30 and 10% of players count 1.8, 0.9 and 0.3: the mean stays 1')
must(all(abs(v - 1) < 1e-9 for v in ww_.rel({'A': 60, 'B': 30, 'C': 10}, {'A': 6, 'B': 3, 'C': 1}).values()) and ww_.rel(None, {'A': 4, 'B': 2}) == {'A': 1.0, 'B': 1.0}, 'builds read in proportion to the players all count 1, and so do all of them when no shares are known')
must(ww_.rel({'A': 50, 'B': 50}, {'A': 4, 'B': 4, 'C': 4})['C'] == 0 and ww_.rel({'A': 1}, {'A': 0, 'B': 0}) == {'A': 1.0, 'B': 1.0}, 'an ascendancy with no share listed counts for nothing; nothing read is no fault')
must(round(ww_.kish([(1.8, 4), (.9, 4), (.3, 4)])) == 9 and round(ww_.kish([(1, 12)])) == 12, 'twelve items at uneven weights are worth nine equal ones as evidence')
must(abs(ww_.masked(6, [0, 1], [1.8, .9, .3]) - 8.1) < 1e-9 and ww_.masked(6, [], [1.8]) == 6.0, 'a count known only by which ascendancies wore the mod is spread evenly over them')
must(ww_.share({'A': 23, 'B': 2}, {'A': 28006, 'B': 2100}, ['A', 'B']) == {'A': 28006, 'B': 2100} and ww_.share({'A': 23, 'B': 2}, {'A': 28006}, ['A', 'B']) == {'A': 23, 'B': 2} and ww_.share(None, {}, ['A']) is None, 'the exact counts of players are used once every ascendancy has one, the rounded percentages until then')

# ---- currency per hour is read from the guide pages (earn.py), on made-up pages with known answers: the range, the middle, one run on two pages, a claim, a page that breaks
sys.path.insert(0, HERE); import earn as EA
def ev_(rows, head='Abyss + Delirium'): return '<h3>%s</h3><table><tr><th>Creator</th><th>Run</th><th>Spent</th><th>Profit</th><th>Per hour</th><th>Proof</th></tr>%s</table>' % (head, ''.join('<tr>' + ''.join('<td>%s</td>' % c for c in r) + '</tr>' for r in rows))
EV = '<script>{"dateModified":"2026-12-25"}</script>' + ev_([['Ann checked Dec 20', '71 maps, 5.9 h', '335 chaos', '3,108 chaos', '26.3 div', 'x'], ['Bob checked Dec 18', '20 maps', '\u2013', '777 chaos', '22.9 div', 'x'],
    ['Cy checked Dec 19', '\u2013', '~3 div a Tablet', '\u2013', '30\u201340 div', 'x'], ['Old checked 0.5 \u00b7 Jun 18', '100 maps', '\u2013', '9 div', '90 div', 'x'], ['Dee checked Dec 20', '5 h', '\u2013', '90 div', '\u2013', 'x']]) + \
    ev_([['Eve checked Dec 18', '66 maps, 7 h', '13.5 div', '178 div', '25.5 div', 'x'], ['Eve checked Dec 22', '67 maps', '86 div', '325 div', '45 div', 'x']], 'Grand Expeditions, Olroth &amp; The Aberration') + \
    ev_([['Fay checked Dec 21', '3 h', '\u2013', '73 div', '20+ div', 'x']], 'Citadel &amp; Anomaly Boss Rush') + ev_([['Gus checked Dec 21', '9 maps', '\u2013', '7 div', '~34 div', 'x']], 'A Farm Nobody Has Seen')
def ef_(rows): return '<p>Browse Strategies</p><span>12</span><span>strategies</span>' + ''.join('<a>%s</a><b>%s</b><i>divines</i><i>/h</i>%s<u>%s</u>%s<span>Difficulty </span><span>4</span><span>/5</span>' % (n, v, '<em>(+3%)</em>' if i % 2 else '', k, '<u>%s</u>' % w if w else '') for i, (n, v, k, w) in enumerate(rows)) + '<p>Latest Strategies</p><a>Ritual Farming in Cities</a><b>99</b><i>divines</i><i>/h</i><u>Ritual</u><span>Difficulty </span>'
EF = ef_([('Juiced Grand Expedition Farm', '44.5', 'Expedition', 'Eve'), ('Ritual Farming in Cities', '35.1', 'Ritual', 'Hal'), ('Amanamu Abyss Farming', '20.9', 'Abyss', 'Bob'), ('Abyss City Farm with Ulaman', '16.1', 'Abyss', 'Ida'),
          ('The Raven Trickster', '\u221211.2', 'Boss', ''), ('Essence Farming While Progressing the Atlas', '8.5', 'Essence', 'Jo')])
EH = json.load(open(os.path.join(HERE, '..', 'data', 'earn_hand.json'), encoding='utf-8'))
es, ee, esaid = EA.build(EH, {}, {'v': EV, 'f': EF, 'k': '<p>About 20 Divines, then 3 to 5 div</p>'}, '2026-12-28', 24)
ef = ee['farms']; ab = ef['abyss']
must((ab['lo'], ab['hi'], ab['mid'], ab['n']) == (3, 26, 21, 4), 'currency per hour: lowest report (a per-map one at 8 maps an hour) to highest, the dot on the middle of the timed ones (abyss 3 to 26, most near 21: %s)' % ((ab['lo'], ab['hi'], ab['mid'], ab['n']),))
must(sum('22.9' in r[0] for r in ab['r']) == 0 and sum('22 to 23' in r[0] for r in ab['r']) == 0, 'one run on two pages counts once: the creator\u2019s own figure and the typed-in copy of it give way to today\u2019s pricing')
must(any('30 to 40' in r[0] and 'not counted' in r[0] for r in ab['r']) and not any('90 div' in r[0] for r in ab['r']), 'a claim with no run behind it is shown and not counted; a run from before 1.0 is not read at all')
must((ef['grand']['lo'], ef['grand']['hi'], ef['grand']['mid']) == (25, 45, 35) and '25 to 45' in ef['exped']['note'], 'two runs by one creator stay two when the figures differ (grand 25 to 45), and a note that quotes another farm follows it')
must((ef['boss']['lo'], ef['boss']['hi']) == (2, 20) and (ef['rush']['lo'], ef['rush']['hi'], ef['rush']['mid']) == (5, 13, 10), 'chaos per boss goes through today\u2019s chaos price, a temple run through its hour and a half')
must(any('A Farm Nobody Has Seen' in x for x in esaid) and not any('Raven' in x for x in esaid), 'a farm the tool has never seen is named; one known and left out on purpose is not')
es2, ee2, esaid2 = EA.build(EH, es, {'v': '<html>new layout</html>', 'f': None, 'k': '<p>About 25 Divines, then 3 to 5 div</p>'}, '2026-12-30', 24)
must(ee2['farms'] == ef and ee2['src']['v'] == dict(ee['src']['v'], ok=False) and ee2['src']['f']['ok'] is False and ee2['src']['f']['read'] == '2026-12-28', 'a page that breaks or cannot be read keeps its last good reports, and says since when')
must(ee2['src']['k'].get('changed') == '2026-12-30' and any('kami-labs changed' in x for x in esaid2) and not ee['src']['k'].get('changed'), 'a prose page whose figures moved is flagged for a read by hand')
e3 = EA.build(EH, {}, {'v': EV + ev_([['Ann checked Dec 24', '60 maps, 3 h', '6.5 div', '102.5 div', '~34 div', 'x']], 'Cleansed Maps &amp; Summoning Circles') + ev_([['Kit checked Dec 23', '5 h', '50 exalted', '80 div', '16 div', 'x']], 'Trial of Chaos &amp; Trialmaster') + ev_([['Lee checked Dec 23', '5 h', '', '80 div', '16 div', 'x']], 'Trial of the Sekhemas'),
    'f': EF.replace('<p>Latest', ef_([('Trial of Chaos 30-Round Farm', '18.8', 'Boss', 'Kit')]).split('</span>', 2)[2].split('<p>Latest')[0] + '<p>Latest'), 'k': None}, '2026-12-29', 24)[1]['farms']
must((e3['cleansed']['lo'], e3['cleansed']['hi'], e3['cleansed']['n']) == (34, 34, 1) and (e3['trial']['lo'], e3['trial']['hi'], e3['trial']['n']) == (19, 19, 1), 'Cleansed maps and the Trial of Chaos are read, one run on two pages counts once, and the Sekhemas trial stays out: %s' % (e3.get('trial'),))
must(ee['map']['abyss'] == [.333, 2.875, 2.186, 4, 4] and not {'boss', 'exped', 'rush', 'farm', 'trial'} & set(ee['map']), 'what a farm makes a map: a run\u2019s hourly figure over its own maps an hour; a farm that does not follow maps, or whose reports give no pace, has none (%s)' % (ee['map'],))
must([EA.pace_v(50, None, '30.6 div', '82.8 div', 19.9), EA.pace_v(50, None, '24.2 div', '127.9 div loot', 25), EA.pace_v(20, None, '42 chaos', '777 chaos', 22.9), EA.pace_v(60, 3.0, '', '', 34), EA.pace_v(None, 5.0, '', '90 div', 18), EA.pace_v(50, None, '', '', 25), EA.pace_v(50, None, '2\u201312 div', '34 div loot', 20)] == [12.02, 12.05, None, 20.0, None, None, None], 'maps an hour of a run: from its hours, or from what it made (loot before what was spent), and none when neither says')
es4 = EA.build(EH, {}, {'v': ev_([['Gus checked Dec 20', '9 h', '', '90 div', '10 div', 'x'], ['Hob checked Dec 20', '9 h', '', '99 div', '11 div', 'x'], ['Ann checked Dec 20', '71 maps, 5.9 h', '', '', '26.3 div', 'x']], 'Ritual'), 'f': None, 'k': None}, '2026-12-28', 24)[1]
must('ritual' in es4['farms'] and 'ritual' not in es4['map'], 'one run of three with a pace is not enough to scale a farm by')
SM = open(os.path.join(HERE, '..', '..', 'dashboard', 'strats_maps.js'), encoding='utf-8').read()
OM_ = set(re.findall(r'(\w+): \[', re.search(r'const EARN_MAP = \{(.*?)\};', SM).group(1))); ON_ = set(re.findall(r"(\w+): '", re.search(r'const OWN_NOT = \{(.*?)\}', SM).group(1)))
must(OM_ <= set(EH['by_map']) and ON_ == set(EH['farms']) - set(EH['by_map']), 'the page scales no farm the reader does not, and says why for each that follows something else than maps')
must(re.search(r'const EARN_PACE = (\d+)', SM).group(1) == str(EH['pace']) and re.search(r'const EARN_TEMPLE = ([\d.]+)', SM).group(1) == str(EH['temple']), 'the page and the reader count a map and a temple run the same')
EP = json.load(open(os.path.join(HERE, '..', 'data', 'cr_prices.json'), encoding='utf-8')).get('earn') or {}
EID = set(re.findall(r'^  (\w+): \{ lo:', SM, re.M))
must(EID == set(EH['farms']) and set(EP.get('farms', {})) <= EID and len(EP.get('farms', {})) >= 6 and all(0 <= f['lo'] <= f['mid'] <= f['hi'] and f['r'] for f in EP['farms'].values()), 'the figures sent with the prices are whole, for farms the page knows')

# the next steps (28 Dec 2026): what is broken first, then the most missing resistance, then the plan; what waits for levels or another step comes last
if shutil.which('node'):
    _cs = open(os.path.join(HERE, '..', '..', 'src', 'characters.js'), encoding='utf-8').read(); _cs = _cs[_cs.index('// ----- The next steps'):_cs.index('// The first step the player')]
    _js = "const fmtInt = String, doneKey = (d) => d.rank + ':' + d.upgrade;\n" + _cs + """
const bad = [{ check: 'Intelligence', value: 112, target: 157, status: 'bad', note: '45 short.' }, { check: 'Spirit used', value: 130, target: 100, status: 'bad', note: 'Aura 100, Herald 30.' }, { check: 'Strength', value: 9, target: 0, status: 'ok' }];
const res = (f, c, l) => [['Fire', f], ['Cold', c], ['Lightning', l]].map(([k, v]) => ({ check: k + ' resistance', value: v, target: 75, status: v < 75 ? 'warn' : 'ok' }));
const plan = [{ rank: 1, upgrade: 'Far passive', nodes: { from_levels: 6 } }, { rank: 2, upgrade: 'Needs four', needs: [4] }, { rank: 3, upgrade: 'Helmet with +38% to Fire Resistance', detail: '+38% to Fire Resistance instead of +40% to Cold Resistance' }, { rank: 4, upgrade: 'Belt', detail: '+33% to Fire Resistance, +33% to Cold Resistance' }, { rank: 5, upgrade: 'Support' }];
const r = (c, d, n, p) => nextSteps(c, p || plan, d || {}, n || 3).map((x) => x.rank === 'fix' ? x.upgrade : x.rank);
console.log(JSON.stringify([r(bad.concat(res(0, 5, 75))), r(bad, { 'fix:Get 45 more Intelligence': 1 }, 1), r(res(75, 75, 75), {}, 5), r(res(75, 0, 75)), r(res(70, 75, 75)), r([], {}, 3, [plan[0]]), r(res(40, 75, 75), {}, 1)]));
const hit = (v) => [{ check: 'Largest physical hit survived', value: v, target: 6000, status: 'warn' }], U = { 1: { r: [0, 900, 900] }, 3: { r: [900, 0, 90] }, 4: { r: [0, 300, 250] }, 5: { r: [0, 500, 394] } }, h = (c, u) => nextSteps(c, plan, {}, 2, u).map((x) => x.rank === 'fix' ? x.upgrade : x.rank);
console.log(JSON.stringify([h(hit(3612), U), h(hit(4300), U), h(hit(3612)), h(hit(3612).concat(res(0, 5, 75)), U), h(hit(3612).concat(bad), U)[0], h(hit(3612), { 3: { r: [900, 0, 90] } })]));"""
    r = run_js(_js); got2 = json.loads(r.stdout.strip().split('\n')[1]) if not r.returncode else r.stderr[-300:]
    must(got2 == [[5, 3], [3, 4], [3, 4], [4, 2], 'Get 45 more Intelligence', [3, 4]], 'a build that dies to one hit starts with the step that raises it most, unless something is broken, a resistance is short or nothing raises it (%s)' % (got2,))
    got = json.loads(r.stdout.split('\n')[0]) if not r.returncode else r.stderr[-300:]
    must(got == [['Get 45 more Intelligence', 'Free up 30 Spirit', 4], ['Free up 30 Spirit'], [3, 4, 5, 1, 2], [4, 2, 3], [3, 4, 5], [1], [3]], 'the next 3 steps: broken things, then the most missing resistance, then the plan (%s)' % (got,))

# guidance (29 Dec 2026): the doubts the page looks for are sentences autoplan.py still writes, and the steps in game come out right
GD = open(os.path.join(HERE, '..', '..', 'src', 'guide.js'), encoding='utf-8').read(); AP_ = open(os.path.join(HERE, '..', '..', 'analysis', 'scripts', 'autoplan.py'), encoding='utf-8').read() + open(os.path.join(S, 'autoplan_words.py'), encoding='utf-8').read()
CO_ = open(os.path.join(HERE, '..', '..', 'src', 'core.js'), encoding='utf-8').read(); CO_ = CO_[CO_.index('const DOUBTS = ['):CO_.index('function apart(d)')]
gone = [x for x in re.findall(r"^  \[/(.+?)/i, '", CO_, re.M) if not re.search(x.replace('\\b', ''), AP_, re.I)]
must(len(re.findall(r"^  \[/(.+?)/i, '", CO_, re.M)) >= 5 and not gone, 'every doubt the page looks for is still written by the analysis (%s)' % (gone or 'all found'))
whole_ = fn('autoplan.py', 'whole')
must(whole_(['15% increased Armour', 'Immune to Bleeding if Equipped Helmet has higher Armour than Evasion Rating.', 'Third'], 60) == '15% increased Armour; and more' and whole_(['A.', 'B'], 60) == 'A; B' and whole_(['x' * 90], 60) == 'x' * 90, 'a list of lines is cut between lines, never inside one')
if shutil.which('node'):
    _js = """const dash = { draw() {}, data() { return {}; } }, window = {}, UP_DRAWS = [], A = { detail: { top_players: { list: [{ rank: 2, pct: 97 }] } } }, whatifOf = () => ({ a: A }), rowsOf = () => [], noTrade = () => false, pointsSource = () => '', fmtDec = String, safeTradeUrl = (u) => u || '', make = (t, c, x) => x, signPct = (v) => (v > 0 ? '+' : '') + v + '%';
""" + CO_ + GD + r"""
const pob = 'PoB-measured, sustainable setup, stacked in plan order', T = { rank: 2, upgrade: 'Battle Trance in weapon set 1 (4 points)', slot: 'Passives', cost: 'Points', pay: 'Paid for by dropping Tempered Defences, Armour, Armour.', nodes: { add: [1, 2, 3, 4] }, confidence: pob, gain_map: 15, why: 'It is there.' };
const L = howTo(T), G = howTo({ rank: 5, upgrade: 'Ring 2 with Life', slot: 'Ring 2', cost: 'Gear', link1_url: 'x', tradeoff: 'You lose: +44% to Cold Resistance. Keep the rest.' });
const e_ = { rank: 15, upgrade: 'Add Enfeeble', confidence: 'PoB-measured, sustainable setup', tradeoff: 'Path of Building counts it as always up.' }, E = sureOf(Object.assign(e_, { unsure: doubtOf(e_) }));
console.log(JSON.stringify([L.length, L[0], L[1], L[2], G[1], sureOf(T).n, sureOf({ rank: 9, confidence: pob }).n, E.n, sureOf({ rank: 9, confidence: '' }).n, sureOf({ rank: 9, confidence: pob, clash: 'top' }).n, whyLine(T), window.craftWhy({ kind: 'exalt', open: 1, good: 2, p: .9, alt: .5 }), window.craftWhy({ kind: 'nope' }), [rangeLine({ gain_map: 10, gain_ehp: 0, range: { dps: [.9273, 1.02], ehp: [.99, 1], from: 'cheap', to: 'good' } }), rangeLine({ gain_map: 1 })]]));"""
    r = run_js(_js); got = json.loads(r.stdout) if not r.returncode else [r.stderr[-400:]]
    must(got[-1] == ['Depends on the item: +2% DPS, -1% EHP for a cheap one, +12.2% DPS for a strong one.', None], 'the range of a gear step follows the row\'s own gain: %s' % (got[-1],)); got = got[:-1]
    must(got == [4, 'In town, talk to the Hooded One and choose Refund Passives. Refund Tempered Defences, Armour \u00d72. Each point costs gold.', 'Open the passive tree and pick weapon set 1, so the points only count with those weapons out.', 'Take Battle Trance and the 3 passives on the way. Show me lights the path up.', 'Before you pay, hover it in the seller\u2019s shop, press Ctrl+C and paste it under Check an item. It says whether it beats yours. Fire, cold and lightning resistance have to stay at 75% with it on: yours gives +44% to Cold Resistance.', 3, 2, 1, 1, 1, '97% of top players of this build take it, and it gains on yours too.', 'It has one open slot, and this orb only adds, so the 2 good mods on it are safe. The next best way gets there 50% of the time, this one 90%.', ''], 'how sure, how to do it and why this orb (%s)' % (got,))

    # rough prices of a gear step (1 Jan 2027): the pieces are read out of the words whole_words in autoplan.py writes, so a run of that function is what the page is given
    _ns = {'re': re, 'WD': 1, 'WE': .5, 'html': html, 'GRADE': {'cheap': 'a cheap one', 'fair': 'a fair one', 'good': 'a strong one'}, 'ITEMS': {'Ring 1': {'lines': []}}, 'E': {'k': {'replace': []}}, 'say': lambda r: '+9% boss DPS', 'rarer': lambda p: '', 'whole': whole_, 'short': lambda t: t}
    exec('\n'.join(AP_[AP_.index('def %s(' % n):].split('\nNOTABLE' if n == 'whole_words' else '\ndef ', 1)[0] for n in ('pcts', 'stacked_range', 'whole_words')), _ns); _R = []
    for main, up in (('fair', ['cheap', 'fair', 'good']), ('good', ['good']), ('fair', ['fair', 'good'])):
        o_ = {'upgrade': 'Ring 1 with Life'}; G_ = {g: {'dps': d, 'ehp': 0, 'lines': L} for g, d, L in (('cheap', 2, ['+70 to maximum Life', '1.5% increased Global Armour, Evasion and Energy Shield']), ('fair', 5, ['+90 to maximum Life', 'Adds 5 to 9 Cold Damage to Attacks']), ('good', 9, ['+110 to maximum Life', '20% increased Global Armour, Evasion and Energy Shield', '+40% to Cold Resistance']))}
        _ns['whole_words'](o_, {'key': 'k', 'slot': 'Ring 1', 'tier': 'best', 'cap': 5, 'parts': [], 'whole': {'main': main, 'up': up, 'new': G_[main]['lines'], 'keep': [], 'lost': ['x'], 'grades': G_}}, {'dps_pct': G_[main]['dps'], 'ehp_pct': 0}, ''); _R.append(o_)
    _jr = "const dash = { draw() {}, data() { return {}; } }, window = {}, UP_DRAWS = [], rowsOf = () => [], make = () => ({}), charKey = () => '';\n" + CO_ + GD + '\nconst R = ' + json.dumps(_R) + r""";
console.log(JSON.stringify([R.map((d) => { const P = piecesOf(d); return [P.main, P.by.map(([g, l]) => g + l.length)]; }), piecesOf({ upgrade: 'x', detail: '+16% boss DPS with middle rolls.' }), [[2, '1 div', '6 div'], [.6, '5 c', '2 div'], [.1, '1 c', '5 c'], [320, '160 div', '960 div'], [.5, '4 c', '27 c']].map(roughTxt)]));"""
    r = run_js(_jr); got = json.loads(r.stdout) if not r.returncode else r.stderr[-400:]
    must(got == [[['fair', ['cheap2', 'fair2', 'good3']], ['good', ['good3']], ['fair', ['fair2', 'good3']]], None, ['1 to 6 div', '5 c to 2 div', 'under 10 c', 'over 150 div', '4 to 27 c']], 'the page reads the whole items a gear step was measured with out of its words, line by line (%s)' % (got,))

    # why a good idea is not in the plan, and how to use an orb: from the sentences autoplan.py writes
    must('On its own it leaves you %s short%s, so' in AP_ and 'On its own it leaves you short of %s, so' in AP_ and re.search(r'points? from levelling|from levelling', AP_), 'the analysis still writes what an idea leaves you short of and which levels pay for it')
    _js = _js[:_js.index('const pob = ')].replace('const dash', 'const apart = (d) => !!(d.unsure || d.clash), dash') + r"""
const P = { id: 'dps', steps: [{ rank: 1 }, { rank: 2 }], lost: [{ rank: 7, dps: 0, ehp: -2.3 }] }, R = [{ rank: 1, upgrade: 'Trance (4 points)', slot: 'Passives', nodes: { drop: [7, 8] } }, { rank: 2, upgrade: 'Ring 2 with Life', slot: 'Ring 2' }], w = (d) => whyNot(Object.assign({ rank: 9, upgrade: 'X', cost: 'Gear' }, d), P, R);
const c = (k, o, m) => window.craftHow({ kind: k, use: 'Orb', omens: o || [], marks: m || 0 });
console.log(JSON.stringify([w({ rank: 1 }), w({ tradeoff: 'A. On its own it leaves you 36 Strength and 36 Dexterity short, so find that first.' }), w({ tradeoff: 'On its own it leaves you short of fire resistance, so cover that first.' }), w({ pay: 'Paid for by 3 points from levelling (level 98 to 100).' }), w({ slot: 'Passives', nodes: { drop: [8] } }), w({ slot: 'Ring 2' }), w({ slot: 'Ring 2', upgrade: 'Cheaper: Ring 2' }), w({ upgrade: 'Your next ring, already corrupted with Y' }), w({ gain_ehp: 5 }), w({ unsure: 'x' }), w({}), w({ rank: 7 }),
  sureOf({ rank: 2, confidence: 'PoB-measured', tradeoff: 'On its own it leaves you 5 Strength short, so find that first.' }).n, c('exalt').length, c('exalt', ['Omen of the Sovereign'])[1].slice(0, 46), c('forgemark', [], 2)[1].includes('once for each'), c('reveal').length, c('').length]));"""
    r = run_js(_js); got = json.loads(r.stdout) if not r.returncode else [r.stderr[-400:]]
    must(got == ['', 'on its own it leaves you 36 Strength and 36 Dexterity short.', 'on its own it leaves you short of fire resistance.', 'it waits for 3 points from levelling (level 98 to 100).', 'it is paid for with the same passives as Trance.', 'the plan already has another change for your ring 2.', 'it is the cheaper version of a step that is.', 'it only helps on the day you replace that piece.', 'it adds EHP, and you follow Damage.', '', '', 'on top of its other steps it costs more than it gives (-2.3% EHP).', 2, 3, 'Move Omen of the Sovereign to your inventory (', True, 4, 0], 'why an idea is not in the plan, and how to use an orb (%s)' % (got,))

# ---- a new league, and what was written by hand (refresh.py, 29 Dec 2026)
TN_ = {'notables': {'1': 80}, 'keystones': {'Big Rule': 90}, 'ascendancy': {'Pick': 90}, 'n': 15}
got_ = [agree.now(TN_, *a) for a in (('Old', 'Old', 'New'), ('Old', 'New', 'New'), ('New', 'Old', 'New'), ('New', 'New', 'New'), ('Old', 'Old', ''), ('Old', 'Old', 'Standard'))]
must([[bool(t['notables']), bool(t['keystones']), o] for t, o in got_] == [[False, False, 'Old'], [True, False, 'Old'], [False, True, 'Old'], [True, True, ''], [True, True, ''], [True, True, '']], 'last league\'s top players neither back a passive nor speak against it, trees read this league still count, and with no league to go by nothing is called old')
must([agree.judge(got_[0][0], [('notables', i, 'x')], [])['state'] for i in (1, 9)] == ['', ''] and agree.alone(got_[0][0], [('notables', 1, 'x')], ''), 'a notable then rests on Path of Building alone, and says so')
newest_ = fn('engine.py', 'newest'); must([newest_(l) for l in (['0_5', '1_0', 'legion'], ['1_0', '1_1', '0_9'], ['1_9', '1_10'], [])] == ['1_0', '1_1', '1_10', '1_0'], 'the newest passive tree is found whatever its folder is called')
PIN_ = fn('engine.py', 'pins'); PF_ = open(os.path.join(S, '..', 'references', 'engine.json'), encoding='utf-8').read()
must(PIN_(PF_) and not PIN_('<html>') and not PIN_('{"poe2brain": "main", "pob": "dev"}') and not PIN_('[]'), 'the versions the analysis runs on are two whole commits, and a page that is no pin file counts as none')
_pw = json.dumps({'poe2brain': 'a' * 40, 'pob': 'b' * 40, 'patch': '1', 'reads': {'2': {'poe2brain': 'c' * 40, 'pob': 'd' * 40, 'patch': '2'}}}); must(PIN_(_pw) == ('c' * 40, 'd' * 40) and PIN_(json.dumps({'poe2brain': 'a' * 40, 'pob': 'b' * 40})) == ('a' * 40, 'b' * 40) and fn('levelplan.py', 'patch_of')('d' * 10, [lambda: _pw]) == '2', 'scripts take the versions made for them, and a pin file without any gives its one pair')
held_ = fn('finish.py', 'held'); must(held_('') == held_(None) == '' and 'the copy of poe2brain already' in held_('poe2brain') and 'poe2brain, the passive tree and Path of Building' in held_('poe2brain, tree, Path of Building'), 'an analysis on tools that could not be updated says so')

# ---- a bad night at poe.ninja leaves the last prices (prices.py, 29 Dec 2026: 607 prices came down to 4, every unique was gone and the league read Standard)
sys.path.insert(0, HERE); import prices as px_, contextlib, io
def night_(league='Now', down=(), n=10):
    def get(path, **q):
        if 'index-state' in path: return {'economyLeagues': [{'name': league, 'indexed': True}] if league else []}
        if q['type'] in down: raise OSError('503')
        ids = ['%s %d' % (q['type'], i) for i in range(n)]
        return {'core': {'rates': {'exalted': 200, 'chaos': 20}}, 'items': [{'id': i, 'name': i} for i in ids], 'lines': [{'id': i, 'name': i, 'primaryValue': 1, 'listingCount': 1} for i in ids]}
    with tempfile.TemporaryDirectory() as d_:
        o_ = lambda n_: os.path.join(d_, n_ + '.json')
        for n_, v_ in (('cr_prices', {'league': 'Now', 'divine_ex': 1, 'prices': {'Old %d' % i: 1 for i in range(100)}, 'earn': 1}), ('uniq_prices', [{'name': 'Hat %d' % i, 'div': 1} for i in range(50)]), ('lineage_prices', [{'name': 'Gem', 'div': 1}])): json.dump(v_, open(o_(n_), 'w'))
        was_, av_, px_.get, sys.argv = px_.get, sys.argv, get, ['prices.py', '--out', d_]; end_ = 'ok'
        try:
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()): px_.main()
        except SystemExit as e_: end_ = 'stopped'
        finally: px_.get, sys.argv = was_, av_
        c_ = json.load(open(o_('cr_prices'))); return [end_, c_['league'], 'Old 1' in c_['prices'], 'Essences 1' in c_['prices'], len(json.load(open(o_('uniq_prices')))), c_.get('earn')]
must(night_(None) == ['stopped', 'Now', True, False, 50, 1] and night_(down=('Currency',) + tuple(px_.UNIQUES))[:5] == ['stopped', 'Now', True, True, 50] and night_(down=px_.EXCHANGE) == ['stopped', 'Now', True, False, 50, 1], 'a list of prices that cannot be read keeps its last ones, and with no league or no rate nothing is written')
must(night_('Next') == ['ok', 'Next', False, True, 60, 1] and night_('Next', down=('Essences',))[:2] == ['stopped', 'Now'] and night_(n=20) == ['ok', 'Now', False, True, 120, 1], 'a new league starts its own prices once every list can be read, and on a good night what is no longer sold goes')

# ---- what rose and fell (price_moves.py, 30 Dec 2026)
import price_moves as pm_
def nights_(rows, vol=500, days=None, ex=None):
    """a made-up league: {name: [price a night]}, with ten steady things beside them so that there is a market"""
    n_ = len(next(iter(rows.values()))); D_ = None; days = days or ['2026-12-%02d' % (i + 1) for i in range(n_)]
    for i_, d_ in enumerate(days): D_ = pm_.add(D_, 'Now', d_, (ex or [300] * n_)[i_], 20, {**{'Steady %d' % k: (1 + .01 * ((i_ + k) % 2), 500) for k in range(12)}, **{k: (v[i_], vol) for k, v in rows.items() if v[i_]}})
    return D_
ups_ = lambda D_: [[r[0] for r in pm_.moves(D_).get(k, ['none'])] for k in ('up', 'down')]
up_, spike_, noisy_ = [1, 1, 1, 1.1, 1.2, 1.3, 1.4, 1.5], [1, 1, 1, 1, 1, 1, 1, 1.6], [1, 1.7, .8, 1.6, .7, 1.8, 1.3, 1.5]
must(ups_(nights_({'Up': up_, 'Down': up_[::-1], 'Spike': spike_, 'Noisy': noisy_, 'Small': [1, 1, 1, 1.02, 1.05, 1.08, 1.1, 1.15]})) == [['Up'], ['Down']], 'a price that rose or fell and stayed there is a move; one night, its ordinary swing or 15%% is not: %s' % ups_(nights_({'Up': up_, 'Down': up_[::-1], 'Spike': spike_, 'Noisy': noisy_})))
must(ups_(nights_({'Up': up_}, vol=60)) == [[], []] and pm_.moves(nights_({'Up': up_}, vol=60))['thin'] == 1 and ups_(nights_({'Up': [40 * x for x in up_]}, vol=500)) == [[], []], 'nor is one that hardly trades, by worth or by pieces')
must('up' not in pm_.moves(nights_({'Up': up_[:5]})) and pm_.moves(nights_({'Up': up_[:5]}))['n'] == 5 and 'up' not in pm_.moves(nights_({'Up': up_}, days=['2026-12-%02d' % d for d in (1, 2, 3, 4, 5, 6, 7, 20)])), 'too few nights, or a hole in them, say nothing')
D1_ = nights_({'Up': up_}); D2_ = pm_.add(D1_, 'Now', '2026-12-08', 300, 20, {'Up': (3, 700)}); D3_ = pm_.add(D1_, 'Next', '2026-12-09', 300, 20, {'Up': (3, 700)})
must(len(D2_['days']) == 8 and D2_['p']['Up'][-1] == 3 and D2_['vol']['Up'] == [500, 500, 700] and D2_['p']['Steady 1'][-1] is None and D3_['days'] == ['2026-12-09'] and list(D3_['p']) == ['Up'], 'a second read on one day replaces the first, a list that was not read leaves a gap, and a new league starts empty')
L_ = nights_({'Up': up_ * 5}, days=[str(__import__('datetime').date(2026, 11, 1) + __import__('datetime').timedelta(i)) for i in range(40)]); must(len(L_['days']) == pm_.DAYS == len(L_['p']['Up']) == len(L_['ex']) and all(len(r[4]) == pm_.LINE for k in ('up', 'down') for r in pm_.moves(L_)[k]), 'four weeks are kept, and a line has two')
all_ = pm_.moves(nights_({'Up': up_, **{'Same %d' % i: [x ** .8 for x in up_] for i in range(30)}})); must([r[0] for r in all_['up']] == ['Up'] and all_['typ'] > .3 and all_['with'] == 30, 'what only moved as everything did is counted apart: the divine moved, not the thing')
PD_ = pm_.load(os.path.join(HERE, '..', 'data')); CR_ = json.load(open(os.path.join(HERE, '..', 'data', 'cr_prices.json'), encoding='utf-8')); must(PD_ and PD_['league'] == CR_['league'] and pm_.moves(PD_) == CR_.get('moves'), 'the moves on the page are the ones the saved nights give')

# ---- saves of one document reach the app in order (runtime.js, 29 Dec 2026: the older of two could end up on disk)
if shutil.which('node'):
    _rt = open(os.path.join(HERE, '..', 'runtime.js'), encoding='utf-8').read()
    _js = """const got = [], wait = {}; globalThis.window = { LOCAL_APP: true, addEventListener() {} }; globalThis.document = { addEventListener() {}, querySelectorAll: () => [] }; globalThis.sessionStorage = { getItem: () => null, setItem() {} };
let n = 0; globalThis.fetch = (u, o) => { if (!o) return Promise.resolve({ ok: true, json: async () => ({}) }); const b = JSON.parse(o.body), k = ++n; return new Promise((r, no) => setTimeout(() => { if (b.data && b.data.bad) { no(new Error('gone')); return; } got.push(b.path + (b.data ? b.data.v : '-')); r({ ok: true }); }, [40, 1, 5, 1, 1][k - 1] || 1)); };
""" + _rt + """;(async () => { const db = await window.claude.use('db'), a = db.doc('x/a'), b = db.doc('x/b'); let err = '';
await Promise.all([a.set({ v: 1 }), a.set({ v: 2 }), b.set({ v: 1 }), a.set({ bad: 1 }).catch((e) => { err = e.message; }), a.set({ v: 3 }), a.delete()]); console.log(JSON.stringify([got.filter((x) => x.startsWith('x/a')), got[0], err])); process.exit(0); })();"""
    r = run_js(_js); got = json.loads(r.stdout) if r.stdout.strip() else [r.stderr[-400:]]
    must(got == [['x/a1', 'x/a2', 'x/a3', 'x/a-'], 'x/b1', 'gone'], 'saves of one character reach the disk in order, one that fails does not hold up the next, and another character does not wait: %s' % got)
sys.path.insert(0, HERE); import refresh
RL_ = refresh.load(refresh.RULES)['rules']; SN_ = refresh.load(refresh.SEEN); must(len({r['id'] for r in RL_}) == len(RL_) and all(r['when'] and all(w in ('text', 'patch', 'league') or isinstance(w, int) for w in r['when']) and ('text' in r['when']) == bool(r.get('watch')) for r in RL_), 'every hand-written rule in rules.json says when it gets old')
must(not [w for r in RL_ for w in refresh.judge(dict(r, when=[]), {}, SN_, {}) if 'not there any more' in w], 'and is where rules.json says it is: ' + str([w for r in RL_ for w in refresh.judge(dict(r, when=[]), {}, SN_, {}) if 'not there' in w]))
R_ = {'id': 'x', 'where': ['build.py'], 'when': ['text', 'patch', 'league', 21], 'watch': {'item': ['/Orb$/']}}; NW_ = {'patch': '1.0.1.3', 'league': 'A'}
S_ = lambda **k: {'rules': {'x': dict({'patch': '1.0.1.2', 'league': 'A', 'at': '2026-12-01', 'text': {'item:Chaos Orb': 'one'}}, **k)}}; why_ = lambda W, s=None, n=NW_, day='2026-12-10': refresh.judge(R_, {'item': W}, s or S_(), n, today=day)
must(why_({'Chaos Orb': 'one', 'Ring': 'x'}) == [] and why_({'Chaos Orb': 'two'}) == ['Chaos Orb was "one" and is now "two"'] and why_({'Chaos Orb': 'one', 'Red Orb': 'new'})[0].startswith('new in the game: Red Orb') and why_({})[0].startswith('gone from the game: Chaos Orb'), 'a rule is quiet while the game\'s words stand (a hotfix too), and says what changed, came or went')
must(['patch' in w for w in why_({'Chaos Orb': 'one'}, n=dict(NW_, patch='1.1.0'))] == [True] and 'the league is B' in why_({'Chaos Orb': 'one'}, n=dict(NW_, league='B'))[0] and why_({'Chaos Orb': 'one'}, n=dict(NW_, league=None)) == [] and '30 days ago' in why_({'Chaos Orb': 'one'}, day='2026-12-31')[0] and 'nobody has looked' in why_({}, {'rules': {}})[0], 'a new patch, a new league, too many days or never looked at: each is a reason')
must(not [f for f in ('local/tools/read_worn.js', 'local/tools/read_top_builds.js', 'local/tools/top_builds.py', 'local/tools/worn.py', 'analysis/references/top-trees.md') if re.search('conquerors ?-?of', open(os.path.join(HERE, '..', '..', f), encoding='utf-8').read(), re.I)], 'no script has the league typed in: prices.py finds it')

# the Overview and the live figures (src/overview.js, dashboard/live.js)
OV_ = open(os.path.join(HERE, '..', '..', 'src', 'overview.js'), encoding='utf-8').read(); LV_ = open(os.path.join(HERE, '..', '..', 'dashboard', 'live.js'), encoding='utf-8').read(); IX_ = open(os.path.join(HERE, '..', '..', 'dashboard', 'index.html'), encoding='utf-8').read()
keys_ = set(re.findall(r'nj-log-meta" data-k="(\w+)"', IX_)); must(keys_ and all(re.search(r'^  %s: \(' % k, OV_, re.M) for k in keys_), 'every closed section of the Overview has its few words (%s)' % sorted(keys_))
must(not [i for i in re.findall(r"\['(sec-[a-z]+)', '", open(os.path.join(HERE, '..', '..', 'src', 'qol.js'), encoding='utf-8').read()) if 'id="%s"' % i not in IX_], 'every section that can be arranged is on the page')
if shutil.which('node'):
    _js = LV_[LV_.index('const LV_OK ='):LV_.index('function lvData(')] + OV_[OV_.index('const riskSaid ='):OV_.index('window.riskSaid =')] + r"""
const C = [{ check: 'Chaos resistance', status: 'warn' }, { check: 'Largest physical hit survived', status: 'warn' }, { check: 'Fire resistance', status: 'ok' }]; function rowsOf() { return C; }
const L = { v: 1, ups: { 2: { r: [1, 2, 3], add: [5], drop: [6], slot: 'Body Armour' }, 8: { r: [0, 5, 4], add: [7], drop: [], slot: 'Boots' }, 9: { r: [1, 1, 1], add: [8], drop: [], slot: 'Boots' }, 40: { r: [1, 0, 0] } } }, ok = { v: 1, ups: { 2: { r: [1, 2, 3], add: [5], drop: [] } } };
const R = [{ rank: 2, cost: 'Points', slot: 'Passives', nodes: { add: [5] } }, { rank: 8, cost: 'Gear', slot: 'Boots' }, { rank: 9, cost: 'Gear', slot: 'Boots', nodes: { add: [8] } }], o = lvOwn(L, R);
console.log(JSON.stringify([o.ups, lvOwn(L, R) === o && lvOwn(o, R) === o, lvOwn(ok, R) === ok, ['Low Chaos Mitigation', 'Pinnacle Physical Slam One-Shot Risk', 'Net Life Degeneration', 'Pinnacle Fire Slam'].map((title) => riskSaid({ title }))]));"""
    r = run_js(_js); got = json.loads(r.stdout) if not r.returncode else [r.stderr[-400:]]
    must(got == [{'2': {'r': [1, 2, 3], 'add': [5], 'drop': [6]}, '8': {'r': [0, 5, 4], 'slot': 'Boots'}, '9': {'r': [1, 1, 1], 'add': [8], 'drop': [], 'slot': 'Boots'}}, True, True, [True, True, False, False]], 'a row keeps no passives or slot of an older analysis, and a risk a check already flags is not said twice (%s)' % (got,))
# a save for the live dashboard takes out what the last analysis had and this one has not
with tempfile.TemporaryDirectory() as d_:
    os.makedirs(os.path.join(d_, 'kit', 'scripts')); W_ = lambda n, o: json.dump(o, open(os.path.join(d_, n), 'w', encoding='utf-8'))
    open(os.path.join(d_, 'kit', 'scripts', 'ahead.py'), 'w').write("import json, os, sys\njson.dump({'analysis': {'detail': {'upgrades': [], 'live': {'ups': {'8': {'r': [0, 1, 1], 'slot': 'Boots'}}}}}}, open(os.path.join(os.path.dirname(sys.argv[2]), 'result.json'), 'w'))")
    W_('doc.json', {'code': 'x', 'analysis': {'detail': {'upgrades': [], 'gone': 1, 'live': {'ups': {'2': {'r': [1]}, '8': {'r': [1, 1, 1], 'add': [7]}}}}}})
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, '..', '..', 'analysis', 'scripts', 'live_run.py'), '--kit', os.path.join(d_, 'kit'), '--doc', os.path.join(d_, 'doc.json'), '--id', 'main', '--focus', 'map', '--trade', 'none', '--out', os.path.join(d_, 'out')], capture_output=True, text=True, encoding='utf-8')
    got = json.load(open(os.path.join(d_, 'out', 'merge.json'), encoding='utf-8'))['analysis']['detail'] if not r.returncode else r.stderr[-300:]; X_ = {'__delete__': True}
    must(got == {'upgrades': [], 'gone': X_, 'live': {'ups': {'2': X_, '8': {'r': [0, 1, 1], 'slot': 'Boots', 'add': X_}}}}, 'a live save deletes what the last analysis left behind (%s)' % (got,))

# a newer poe2brain is listed when what we use of it changed, not for its README or tests (refresh.py)
with tempfile.TemporaryDirectory() as d_:
    G_ = lambda *a: subprocess.run(['git', '-C', d_, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', *a], capture_output=True, text=True, check=True).stdout.strip()
    def C_(f, t, m):
        os.makedirs(os.path.dirname(os.path.join(d_, f)), exist_ok=True); open(os.path.join(d_, f), 'w').write(t); G_('add', '-A'); G_('commit', '-q', '-m', m); return G_('rev-parse', 'HEAD')
    G_('init', '-q'); p_ = C_('src/a.py', '1', 'start'); C_('README.md', 'x', 'docs'); C_('tests/t.py', 'x', 'tests'); n_ = [refresh.brain_news(d_, p_)]
    C_('src/a.py', '2', 'a fix'); n_.append([x[11:] for x in refresh.brain_news(d_, p_)]); C_('src/a.py', '1', 'taken back'); n_ += [refresh.brain_news(d_, p_), refresh.brain_news(d_, 'f' * 40)]
    cut_ = [refresh.brain_cut(d_)]; C_(refresh.pin.NEEDS, 'x', 'the engine is back'); cut_.append(refresh.brain_cut(d_))
must(n_ == [[], ['a fix'], [], None], 'only a change to what we use of poe2brain counts, one taken back does not, and what cannot be compared is not "nothing" (%s)' % (n_,))
must(cut_ == [True, False], 'a poe2brain without the engine the analysis runs on is nothing to move to (%s)' % cut_)
ag_ = lambda b: [w for n, w, h in refresh.ages({'patch': SN_['patch'], 'league': None, 'pob': None, 'brain_news': b}) if n == 'The tools the analysis runs on']
must(ag_([]) == [] and 'changed 1 time since: a fix' in ag_(['a fix'])[0] and 'could not be compared' in ag_(None)[0], 'and the list says so (%s)' % (ag_(['a fix']),))

# the line that says the game has moved on (refresh.py --night, game_moved in guide.js)
RB_ = [{'id': 'a', 'when': ['patch']}, {'id': 'b', 'when': ['text', 'league']}, {'id': 'q', 'when': ['patch', 'league'], 'quiet': True}]
SB_ = lambda a='1.0.1.2', b='A', data='1.0.1.2': {'patch': data, 'league': 'A', 'at': '2026-12-29', 'rules': {'a': {'patch': a, 'league': 'A', 'at': '2026-12-29'}, 'b': {'patch': a, 'league': b, 'at': '2026-12-29'}, 'q': {'patch': '0.9', 'league': 'Z', 'at': '2026-01-01'}}}
bh_ = lambda s, *a: refresh.behind(s, RB_, *a)['due']
must([bh_(SB_(), '1.0.1.2', 'A'), bh_(SB_(), '1.0.1.3', 'A'), bh_(SB_(), '1.0.1.3', 'A', True), bh_(SB_(), '1.0.2.1', 'A'), bh_(SB_(), '1.1.0', 'B'), bh_(SB_(), '1.0.1.2', '')] == [[], [], ['small'], ['patch'], ['patch', 'league'], []], 'the page is told of a patch and of a league, of a small update only when it changed something, and of nothing between two leagues')
must([bh_(SB_('1.0.2.1'), '1.0.2.1', 'A'), bh_(SB_('1.0.2.1', data='1.0.2.1'), '1.0.2.1', 'A'), bh_(SB_('1.0.2.1', data='1.0.2.1'), '1.0.2.1', 'B')] == [['patch'], [], ['league']], 'it stays until the data and every rule have been looked at, and pictures or the sample do not keep it up')
must(refresh.behind(SB_(), RB_, '1.0.2.1', 'A')['tools'] == json.loads(PF_)['reads']['2']['patch'] and re.fullmatch(r'\d+(\.\d+){2,5}', json.loads(PF_)['reads']['2']['patch']), 'and which patch the tools are on, for the saved levelling plans')
# a saved levelling plan from before a patch or from another league (src/level.js, 30 Dec 2026)
# whose passives a levelling plan goes by: every top player's notables, and the way to them (levelplan.py lanes and every, 2 Jan 2027)
LA_ = fn('levelplan.py', 'lanes'); EV_ = fn('levelplan.py', 'every', {'lanes': LA_}); AD_ = {0: [1, 7], 1: [0, 2], 2: [1, 3, 10], 3: [2, 20], 7: [0, 30], 10: [2], 20: [3], 30: [7]}   # 0 is the start; 10, 20 and 30 are notables
def WAY_(have, to):
    q = [[h] for h in sorted(have)]; seen = set(have)
    if to in seen: return []
    for p in q:
        for v in AD_[p[-1]]:
            if v == to: return p[1:] + [v]
            if v not in seen: seen.add(v); q.append(p + [v])
NB_ = lambda n: n in (10, 20, 30)
must(EV_({'10': 90, '20': 60, '30': 10}, {}, NB_, WAY_, 0) == {10: .9, 20: .6, 30: .1, 1: .9, 2: .9, 3: .6}, 'a small passive gets the share of the notable it first leads to, and none on the way to one that few take')
must(EV_({'10': 90, '20': 6}, {'1': 100, '10': 80, '20': 100, '3': 90}, NB_, WAY_, 0) == {1: 1, 10: .9, 20: 1, 3: .9}, 'whole trees of the same build keep their small passives and the notables that sit in a weapon set')
must(EV_({'10': 90}, {'20': 100}, NB_, WAY_, 0) == {10: .9, 20: 1, 1: 1, 2: 1, 3: 1}, 'notables read from whole trees, without small ones, get their way worked out too')
_lp = json.load(open(os.path.join(HERE, '..', 'data', 'level_plans.json'), encoding='utf-8')); _tb = json.load(open(os.path.join(HERE, '..', 'data', 'top_builds.json'), encoding='utf-8'))
_off = [p['asc'] + ' ' + p['skill'] for p in _lp['plans'] if (p.get('goal') or {}).get('main') and p['league'] == _tb['league'] and _lp['trees'].get(p['asc'] + '|' + p['skill']) != [p['goal']['n'], p['goal']['league']]]
must(not _off, 'the list of builds says the same of whose passives a ready plan follows as the plan does: %s' % _off[:5])
PO_ = fn('levelplan.py', 'patch_of', {'HERE': S, 'urllib': __import__('urllib')}); src_ = lambda **k: (lambda: json.dumps(k))
must([PO_('abc', (src_(pob='abcdef', patch='1.0.1.2'), src_(pob='fffff', patch='1.0.2'))), PO_('fff', (src_(pob='abcdef', patch='1.0.1.2'), src_(pob='fffff', patch='1.0.2'))), PO_('123', (src_(pob='abcdef', patch='1.0.1.2'), src_(pob='abc'))), PO_('', (src_(pob='abcdef', patch='1'),))] == ['1.0.1.2', '1.0.2', '', ''], 'a plan keeps the patch of the Path of Building it was measured on, and none when that is not known')
if shutil.which('node'):
    _lv = open(os.path.join(HERE, '..', '..', 'src', 'level.js'), encoding='utf-8').read(); _lv = _lv[_lv.index('  function merge(old, r, ticks)'):_lv.index('  async function afresh(id)')]
    _js = """const DATA = { league: 'A' }; let G = null; const dash = { data: () => ({ status: 'ok', data: { game: G } }) }, actOf = (p, n) => p.acts.find((a) => a.act === n), takenBy = (p, n) => new Set((p.have || []).concat(...p.acts.filter((a) => a.act < n && a.act >= (p.have ? p.first : 1)).map((a) => [].concat(...a.tree.map((t) => t.ids)))));
""" + _lv + """
const ag = (g, p) => { G = g; const x = aged(Object.assign({ league: 'A' }, p)); return x ? (x.can ? 'can ' : 'wait ') + x.short : '-'; }, out = [];
out.push([ag({ now: '1.0.1.9', tools: '1.0.1.2', league: 'A' }, {}), ag({ now: '1.0.2', tools: '1.0.1.2', league: 'A' }, {}), ag({ now: '1.0.2', tools: '1.0.2', league: 'A' }, {}), ag({ now: '1.0.2', tools: '1.0.2', league: 'A' }, { patch: '1.0.2.1' }), ag({ now: '1.0.10', tools: '1.0.10', league: 'A' }, { patch: '1.0.9' }),
  ag({ now: '1.0.2', league: 'A' }, {}), ag({ now: '1.0.2', tools: '1.0.2', league: 'A' }, { patch: '' }), ag({ now: '1.1.0', tools: '1.1.0', league: 'B' }, {}), ag({ now: '1.0.1', tools: '1.0.1', league: 'A' }, { league: 'Z' }), ag({ now: '1.0.1', tools: '1.0.1', league: '' }, {}), ag(null, {}), ag({ now: '1.0.1', tools: '1.0.2', league: 'A' }, { patch: '1.0.2' })]);
const t = (id, ...ids) => ({ id, ids }), plan = () => ({ first: 1, act: 2, league: 'Z', done: { 1: 1, 3: 1, 9: 1, 5: 1 }, acts: [{ act: 1, tree: [t(1, 11, 1)], ascend: [] }, { act: 2, tree: [t(2, 2), t(3, 13, 3), t(5, 5)], ascend: [t(9, 9)] }, { act: 3, tree: [t(4, 4)], ascend: [] }] });
const P = plan(), S = sofar(P), R = () => ({ first: 2, league: 'A', patch: '1.0.2', have: [11, 1, 13, 3, 9], acts: [{ act: 2, tree: [t(5, 5), t(6, 6)], ascend: [t(8, 8)] }, { act: 3, tree: [t(2, 2)], ascend: [] }] });
P.acts[1].lvl = 31; const rows = (q) => q.acts.map((a) => a.tree.concat(a.ascend).map((s) => s.id + (q.done[s.id] ? '*' : '')).join(' ')); merge(P, R(), true); const Q = plan(); merge(Q, R()); const N = plan(); N.act = 1; N.done = {}; out.push([S.nodes.sort((a, b) => a - b).join(), rows(P), P.patch, P.league, rows(Q), sofar(N)]);
console.log(JSON.stringify(out));"""
    _o = run_js(_js); must(_o.returncode == 0, 'the levelling plan checks run: ' + _o.stderr[-600:]); _a, _b = json.loads(_o.stdout)
    must(_a == ['-', 'wait From before patch 1.0.2', 'can From before patch 1.0.2', '-', 'can From before patch 1.0.10', 'wait From before patch 1.0.2', '-', 'wait From A', 'can From Z', '-', '-', '-'], 'an old plan says so, not for a small update, and offers to be made again only once the planner is on the new patch and league: ' + str(_a))
    must(_b == ['1,3,5,9,11,13', ['1*', '3* 5* 6 9* 8', '2'], '1.0.2', 'A', ['1*', '3* 5 6 9* 8', '2'], None], 'made again, what was ticked stays in its act, also what was ticked meanwhile; from a build code only what is in it: ' + str(_b))
MV_ = lambda name, now, w=(): refresh.moved([{'name': name, 'state': 'old'}], [(RB_[1], list(w))], SB_(), {'patch': now})
must([MV_('Passive tree', '1.0.1.3'), MV_('How often mods roll', '1.0.1.3'), MV_('Passive tree', '1.0.1.2'), MV_('What top players wear', '1.0.1.3', ['x'])] == [True, False, False, True], 'what moves without the game is no update of the game')
_gm = open(os.path.join(HERE, '..', '..', 'src', 'guide.js'), encoding='utf-8').read(); _gm = _gm[_gm.index('window.gameMoved ='):_gm.index("dash.draw('game_moved'")]
_g = lambda due: {'now': '1.0.2.1.4', 'was': '1.0.1.2', 'league': 'B', 'was_league': 'A', 'at': '2026-12-29', 'due': due}
r = run_js('const window = {};' + _gm + 'console.log(JSON.stringify(%s.map(window.gameMoved)))' % json.dumps([None, {}, _g([]), _g(['patch']), _g(['patch', 'league']), _g(['small'])])); got = json.loads(r.stdout) if not r.returncode else [r.stderr[-300:]]
must(got[:3] == ['', '', ''] and got[3].startswith('Path of Exile 2 is now on 1.0.2. The advice here was last checked for 1.0.1.') and got[4].startswith('A new league is on: B, with patch 1.0.2. The advice here was last checked in A.') and got[5].startswith('A small update changed something'), 'the line on the page: ' + str(got[3:]))

# ---- a passive the game swaps for one class (31 Dec 2026): the analysis (treepath.as_class) and the page (forClass in core.js) name the one that class has
_c = lambda: {'1': {'name': 'Remorseless', 'stats': ['a'], 'options': {'Duelist': {'name': 'Guts and Glory', 'stats': ['b']}}}, '2': {'name': 'Same', 'stats': ['c'], 'options': [{'name': 'no'}]}, 'x': 3}
must([[treepath.as_class(_c(), k)[i]['name'] for i in '12'] for k in ('Duelist', 'Monk', '')] == [['Guts and Glory', 'Same'], ['Remorseless', 'Same'], ['Remorseless', 'Same']] and treepath.as_class(_c(), 'Duelist')['1']['stats'] == ['b'], 'a swapped passive has the name and the lines of its class')
_co = open(os.path.join(HERE, '..', '..', 'src', 'core.js'), encoding='utf-8').read(); _co = _co[_co.index('let CLS_BY ='):_co.index('window.forClass =')]
r = run_js("const window = {CLASS_NODES: '1||Remorseless|a~2|Witch|Entropy|e'};" + _co + "console.log(JSON.stringify([[1,'Mercenary','Tactician'],[1,'Duelist','Knight'],[2,'Witch','Lich'],[2,'Monk','Invoker'],[1,'','']].map(a => (forClass(...a) || {}).name || '')))")
must(not r.returncode and json.loads(r.stdout) == ['Remorseless', '', 'Entropy', '', ''], 'the tree of a character shows its own class\'s passives: %s' % (r.stdout or r.stderr)[-200:].strip())

# ---- one set of steps (31 Dec 2026): every gap in the stylesheets is 4 8 12 16 24 32 48 or 64, and every text size one of the scale's
import steps
_st = []; [steps.run(open(os.path.join(steps.D, f), encoding='utf-8').read(), False, lambda *x, f=f: _st.append((f,) + x[:3])) for f in steps.FILES]
must(not _st, 'gaps that are not a step (local/tools/steps.py --fix): %s' % _st[:4]); must([steps.step(v) for v in (1, 2, 3, 6, 10, 14, 20, 26, -31, 44, 90)] == [1, 2, 4, 8, 8, 16, 24, 24, -32, 48, 90], 'the nearest step')
_px = set(re.findall(r'--fs-[\w]+: (\d+)px', open(os.path.join(steps.D, 'pics.css'), encoding='utf-8').read())); must(_px == {'12', '13', '14', '15', '16', '17', '20', '22', '28', '34'}, 'five text sizes on a phone and five on a computer: %s' % sorted(_px))

# ---- a Knight's Squire (1 Jan 2027): what he uses, whether the build is made around him, and his skills are never the player's
import squire, main_skill as ms_
_sn = {str(i): {'name': 'p%d' % i, 'stats': ['Companions deal 12% increased Damage' if i <= 12 else '10% increased [Armour]']} for i in range(1, 101)}; _sn['12']['stats'] = ['[Companion|Companions] gain your [Strength|Strength]']
_gm_ = lambda n, k, s='': '<Gem nameSpec="%s" skillId="%s" gemId="%s" enabled="true"/>' % (n, k, s)
def _sx(n, own=True, src=' source="Tree:52006"', hit='Sunder'): return ('<Build level="90" mainSocketGroup="1"></Build><Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true"%s>%s</Skill>%s</SkillSet></Skills><Tree activeSpec="1"><Spec nodes="%s"></Spec></Tree>'
    % (src, _gm_('Summon Squire', squire.SKILL, 'Gems/SkillGemAscendancySquireCompanion') + _gm_(hit, 'X') + _gm_('Rage III', 'SupportRage', 'SupportGemRageThree'), '<Skill enabled="true">%s</Skill>' % _gm_('Leap Slam', 'LeapSlamPlayer') if own else '', ','.join(map(str, range(13 - n, 101)))))
q_ = squire.look(_sx(12), _sn); must(q_ and q_['skills'] == ['Sunder'] and q_['supports'] == ['Rage III'] and q_['main'] and q_['passives'] == 12 and q_['gets_strength'], 'a build made around the Squire is seen: %s' % q_)
must([squire.look(_sx(4), _sn)['main'], squire.look(_sx(12, hit="Sniper's Mark"), _sn)['main'], squire.look('<Skills></Skills>', _sn)] == [False, False, None], 'a Squire without the passives, or with nothing that hits, is not what a build is made around')
must([[c['skill'] for c in ms_.candidates(_sx(12, src=s_))[0]] for s_ in (' source="Tree:52006"', '')] == [['Leap Slam'], ['Leap Slam']], 'what the Squire uses is never taken for your own skill')
must([squire.gives(t) for t in ('Allies in your Presence deal 8% increased Damage', 'Minions have 15% increased Critical Damage Bonus', 'Increases and Reductions to Companion Damage also apply to you', '+15 to Strength')] == [True, True, False, False], 'which lines do something for him')
_py = open(os.path.join(HERE, '..', '..', 'analysis', 'scripts', 'autoplan.py'), encoding='utf-8').read(); _py = _py[_py.index('def pay(m, taken=()):'):_py.index('more = []\nfor m in NEEDPAY')]
_ns = {'drops': ['a', 'b', 'c'], 'META': {'a': {'ids': [1, 2, 3]}, 'b': {'ids': [4, 3]}, 'c': {'ids': [5]}}, 'ST0': type('S', (), {'cuts': staticmethod(lambda x: False), 'apply': staticmethod(lambda c: (c, None))}), 'ADJ': {}, 'score': lambda r: 0, 'RES': {'a': 0, 'b': 0, 'c': 0}}; exec(_py, _ns)
must(_ns['pay']({'ids': [7, 8, 9, 10, 11]}) == [1, 2, 3, 4, 5], 'passives two ends share pay once')

# ---- what nobody looked at (1 Jan 2027): "Poison you inflict" is not "on you", and a rune of Aldur turns every element of a weapon into one, at the same tier
import gaps as GA_
must([bool(GA_.DULL.search(t)) for t in ('(8-12)% increased Magnitude of Poison you inflict', '50% reduced effect of Curses on you', 'Debuffs on you expire 8% faster')] == [False, True, True], 'poison you inflict is worth asking about, what is on you is not')
with tempfile.TemporaryDirectory() as d_:   # Path of Building wrote its jewel mods another way from 31 Dec 2026, and the analysis read none of them without a word
    _jl = lambda fam: '\n\t["JewelX%d"] = { type = "Prefix", affix = "A", "(6-9)%% increased Accuracy Rating", statOrder = { 1 }, level = 1, group = "G", %sweightKey = { "dexjewel", "jewel", }, weightVal = { 1, 0 }, modTags = { }, },'
    open(os.path.join(d_, 'ModJewel.lua'), 'w').write('return {' + _jl('') % (1, '') + _jl('') % (2, 'families = { "F", }, ') + '\n}')
    must([(m['id'], m['group'], m['bases']) for m in GA_.jewel_mods(d_)] == [('JewelX1', 'G', ['Emerald']), ('JewelX2', 'F', ['Emerald'])], "Path of Building's jewel mods are read, written the old way and the new")
_am = {'LocalAddedFireDamageTwoHand10': 'Adds (123-143) to (187-216) Fire Damage', 'LocalAddedColdDamageTwoHand10': 'Adds (102-114) to (154-173) Cold Damage', 'LocalAddedColdDamage10': 'Adds (72-81) to (110-123) Cold Damage', 'LocalAddedFireDamage10': 'Adds (88-101) to (133-154) Fire Damage',
       'ConvertedLocalAddedChaosDamageTwoHand10': 'Adds (137-157) to (199-239) Chaos damage', 'GlobalColdSpellGemsLevelWeaponPrefix4': '+4 to Level of all Cold Spell Skills', 'GlobalChaosSpellGemsLevelWeaponPrefix4': '+4 to Level of all Chaos Spell Skills'}
_ai = '\nPrefix: {range:0.5}LocalAddedColdDamageTwoHand10\nImplicits: 1\n{enchant}{rune}Gain 5% of Damage as Extra Cold Damage\n{tags:cold_damage,attack}{range:0.5}Adds (102-114) to (154-173) Cold Damage\n+4 to Level of all Cold Spell Skills\n12% increased Attack Speed\n'
_an, _aw = GA_.converted(_ai, 'Fire', _am, True)
must([b for _, b in _aw] == ['Adds 133 to 202 Fire Damage'] and '{range:0.5}LocalAddedFireDamageTwoHand10\n' in _an and '{tags:fire_damage,attack}Adds 133 to 202 Fire Damage' in _an and '{rune}Gain 5% of Damage as Extra Cold Damage' in _an, 'a Cold mod becomes the Fire one of its tier, as high in it, and what a rune gives stays: %s' % _aw)
must([b for _, b in GA_.converted(_ai, 'Chaos', _am, True)[1]] == ['Adds 147 to 219 Chaos damage', '+4 to Level of all Chaos Spell Skills'] and GA_.converted(_ai, 'Cold', _am, True)[1] == [], 'Chaos has names of its own, and a weapon that is Cold already has nothing to turn')
must([b for _, b in GA_.converted('\nAdds 76 to 116 Cold Damage\n', 'Fire', _am, False)[1]] == ['Adds 94 to 143 Fire Damage'], 'a one-handed weapon is read by its own tiers')
# the catalyst that lifts the most, by the game's own tags: desecrated and essence mods count (craft_engine.js, game_data.py)
_cj = """const fs = require('fs'), R = process.cwd() + '/', D = n => JSON.parse(fs.readFileSync(R + 'local/data/' + n + '.json', 'utf8')), E = require(R + 'dashboard/craft_engine.js').createEngine(D('cr_index'), JSON.parse(fs.readFileSync(R + 'local/tools/known/prices.json', 'utf8')));
for (const f of ['cr_g_jewellery', 'cr_g_weapons2']) { const j = D(f); for (const s in j) E.loadGroup(s, j[s]); } Object.entries({ 'Passion of Aldur': 4, 'Breath of Aldur': 6, 'Ire of Aldur': 5 }).forEach(([n, v]) => E.setPrice(n, v));
const it = (c, b, L) => ['Item Class: ' + c, 'Rarity: Rare', 'Dread Loop', b, '--------', 'Item Level: 82', '--------', ...L].join('\\n'), fin = t => E.finish(t, E.parseItem(t), [], null), cat = (b, L) => { const q = fin(it(b.split(' ')[1] + 's', b, L)).quality; return q ? q.orb : null; };
const W = L => it('Quarterstaves', 'Gothic Quarterstaff', L), two = ['Adds 130 to 200 Fire Damage', 'Adds 126 to 210 Fire Damage'];
console.log(JSON.stringify([cat('Iron Ring', ['+42% to Lightning Resistance', '+42% to Cold Resistance', '+16% to Lightning and Chaos Resistances']), cat('Gold Amulet', ['20% increased Global Armour, Evasion and Energy Shield']), cat('Gold Amulet', ['8% increased Intelligence']),
  fin(W(['Adds 108 to 164 Cold Damage'])).turn.map(x => x.to + ' ' + x.swaps[0][1].id), (fin(W(['25% increased Attack Speed'])).turn || []).length, E.parseItem(W(two)).mods.filter(x => x.m.fam !== '__unknown').length, E.parseItem(W(['Transforms all Cold and Lightning modifiers on the item into equivalent Fire modifiers (rune)', ...two])).mods.filter(x => x.m.fam !== '__unknown').length, !!fin(W(['Transforms all Cold and Lightning modifiers on the item into equivalent Fire modifiers (rune)', ...two])).turn]));"""
r = subprocess.run(['node', '-e', _cj], cwd=os.path.join(HERE, '..', '..'), capture_output=True, text=True, encoding='utf-8'); got = json.loads(r.stdout) if not r.returncode else r.stderr[-500:]
must(got == ["Esh's Catalyst", 'Carapace Catalyst', 'Adaptive Catalyst', ['Fire LocalAddedFireDamageTwoHand10', 'Lightning LocalAddedLightningDamageTwoHand10'], 0, 1, 2, False], 'catalysts count every mod, and a weapon turned into one element is offered once and read right: %s' % got)
with tempfile.TemporaryDirectory() as d_:
    G_ = lambda *a: subprocess.run(['git', '-C', d_ + '/up', '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', *a], capture_output=True, text=True, check=True).stdout.strip(); os.makedirs(d_ + '/up/src/Modules'); G_('init', '-q'); G_('config', 'uploadpack.allowAnySHA1InWant', 'true'); G_('config', 'uploadpack.allowFilter', 'true'); h_ = []
    for f, m in (('src/Modules/a.lua', 'start'), ('README.md', 'docs'), ('src/Modules/a.lua', 'a fix')): open(d_ + '/up/' + f, 'a').write(m); G_('add', '-A'); G_('commit', '-q', '-m', m); h_.append(G_('rev-parse', 'HEAD'))
    w_ = refresh.POBGIT; refresh.POBGIT = d_ + '/up'; n_ = [refresh.pob_news(d_ + '/c', h_[0], h_[2]), refresh.pob_news(d_ + '/c', 'f' * 40, h_[2])]; refresh.POBGIT = d_ + '/gone'; n_.append(refresh.pob_news(d_ + '/e', h_[0], h_[2])); refresh.POBGIT = w_
ap_ = lambda f: [w for n, w, h in refresh.ages({'patch': SN_['patch'], 'league': None, 'pob': 'e' * 40, 'pob_news': f}) if n == 'The tools the analysis runs on']
must([x[11:] for x in n_[0]] == ['a fix'] and n_[1:] == [None, None] and ap_(['x'] * 4) == [] and '5 of its changes since can move a number' in ap_(['x'] * 5)[0] and 'there is a newer one' in ap_(None)[0], 'Path of Building is asked about by what changed in it, not by its age: %s' % n_)

# ---- publishing (publish.py): a made-up live dashboard that is the same as this copy reads level, and each thing that is behind is named, with a write that puts it right
sys.path.insert(0, HERE); import publish as live_
if shutil.which('terser') or os.environ.get('TERSER'):
    with tempfile.TemporaryDirectory() as d_:
        P_ = live_.make(d_, 'window.SKILL_ART = {};\n', 'https://claude.ai/test/x'); A_ = []; R_ = {}
        for (k, i), v in P_.items():
            if k == 'datasets': A_.append({'url': '/_blob/' + i, 'sha256': live_.sha(v)}); v = {'title': i, 'source': {'kind': 'file', 'url': '/_blob/' + i}}
            R_[k, i] = {'id': i, 'version': 3, 'updatedAt': '2027-01-01T00:00:00.5Z', 'data': v}
        def look_(rows, assets):   # through saved files, as a chat hands them over
            f = [os.path.join(d_, 'rows.txt'), os.path.join(d_, 'assets.txt')]; open(f[0], 'w', encoding='utf-8').write('\n'.join(json.dumps(r) for r in rows.values())); json.dump({'assets': assets}, open(f[1], 'w'))
            return live_.compare(P_, *live_.read(f), 'NOW')
        must(look_(R_, A_) == [], 'a live dashboard that is the same as main reads level')
        art_ = P_['files', 'asc_art.js']['text']; must(live_.LINK.search(art_)[1].endswith('/test/x') and live_.LINK.sub('', art_.split(live_.MARK, 1)[1]) == 'window.SKILL_ART = {};\n', 'the picture sheets and the address are taken back out of the live copy unchanged')
        B_ = json.loads(json.dumps({'|'.join(k): v for k, v in R_.items()})); B_ = {tuple(k.split('|')): v for k, v in B_.items()}; log_ = [i for k, i in P_ if k == 'data/team/changelog']
        B_['files', 'main.js']['data']['text'] += ' '; B_['data/team', 'analysis_kit']['data']['files']['SKILL.md'] = 'old'; B_['data/team', 'analysis_kit_2']['data'].update(built_at='x', version='x')
        B_['data/team/level', 'plans_2']['data']['plans'] = []; del B_['data/team/changelog', log_[0]]; B_['data/team/changelog', log_[1]]['id'] = 'by_hand'; B_['data/team/changelog', log_[2]]['data']['detail'] = 'old'; del B_['files', 'live.js']['data']
        two_ = [dict(x, sha256='old') if x['url'] in ('/_blob/modtiers', '/_blob/explain') else x for x in A_] + [dict(x, url='/_blob/new') for x in A_ if x['url'] == '/_blob/explain']
        got = {b['path']: b for b in look_(B_, two_)}; name_ = 'data/team/changelog/'
        must(sorted(got) == sorted(['files/main.js', 'files/live.js', 'data/team/analysis_kit', 'data/team/level/plans_2', name_ + log_[0], name_ + log_[2], 'datasets/modtiers', 'datasets/explain']), 'everything that is behind is named, and nothing else: %s' % sorted(got))
        must(got['files/live.js'].get('unread') and 'doc' not in got['files/live.js'] and 'SKILL.md' in got['data/team/analysis_kit']['why'], 'a document that was not handed over whole is not called behind, and the guide says which file')
        must('upload' in got['datasets/modtiers'] and 'doc' not in got['datasets/modtiers'] and got['datasets/explain']['doc']['source']['url'] == '/_blob/new', 'a data file is uploaded first, then its dataset points at the new copy')
        ups_, calls_ = live_.publish(d_, list(got.values())); flat_ = [w for c in calls_ for w in c]
        must(len(ups_) == 1 and len(flat_) == 6 and [w['path'] for w in flat_ if 'ifVersion' not in w] == [name_ + log_[0]] and flat_[-1]['path'].startswith(name_) and all(json.load(open(w['file_path'], encoding='utf-8')) for w in flat_), 'the writes name the version they replace, and the change log goes last')
        must(all(sum(os.path.getsize(w['file_path']) for w in c) < 983040 for c in live_.publish(d_, [{'path': '/'.join(k), 'list': k[0], 'row': None, 'doc': v} for k, v in P_.items() if k[0] != 'datasets'])[1]), 'no call is bigger than the tool takes')
else: print('skip  terser is not installed, so publishing was not tried')

# ---- the build file in Path of Building's order (a spear gives Spear Throw, and every skill behind it got another number)
try:
    import order as OR, gaps
    g_ = lambda n, a='', more='': '<Skill enabled="true"%s><Gem nameSpec="%s" skillId="%s"/>%s</Skill>' % (a, n, n.replace(' ', ''), more)
    frost_ = '<Gem nameSpec="Frost Nexus" skillId="SupportFrostNexus"/>'; wrap_ = lambda main, G: '<P><Build level="90" mainSocketGroup="%d"></Build><Skills activeSkillSet="2"><SkillSet id="1"><Skill enabled="true"></Skill></SkillSet><SkillSet id="2">%s</SkillSet></Skills></P>' % (main, ''.join(G))
    OX = wrap_(4, [g_('Spear Throw', ' label="mine"', frost_), g_('Rend'), g_('Spear Throw'), g_('Twister', ' label="main one"'), g_('Spear Throw', ' source="Item:4:A Spear" slot="Weapon 1"')])
    def pob_(x):
        """Path of Building, as far as this goes: a later copy of Spear Throw takes the support of the first, the first goes, and the weapon's own copy with it"""
        G = [[a, b] for _, a, b, *_ in gaps.skill_groups(x)]; C = [q for q in G if 'nameSpec="Spear Throw"' in q[1] and 'source=' not in q[0]]
        for q in C[:-1]: C[-1][1] += ''.join(re.findall(r'<Gem [^>]*Support[^>]*>', q[1])); G.remove(q)
        if C: C[-1][0] = OR.attr(OR.attr(OR.attr(C[-1][0], 'source', 'Default Attack'), 'slot', 'Weapon 1'), 'set2', 'false'); G = [q for q in G if 'Item:4' not in q[0]]
        if not any('Spear Stab' in q[1] for q in G): G.append([' enabled="true" source="Default Attack" slot="Weapon 1"', '<Gem nameSpec="Spear Stab" skillId="SpearStab"/>'])
        return wrap_(1, ['<Skill %s>%s</Skill>' % tuple(q) for q in G])
    oz_, os_ = OR.work(OX, pob_); og_ = gaps.skill_groups(oz_ or OX); on_ = [[gaps.attr(t, 'nameSpec') for t in OR.gems(b)] for _, a, b, *_ in og_]
    must(os_ == {'moved': True, 'from': [2, 3, 4, 0]} and on_ == [['Rend'], ['Spear Throw', 'Frost Nexus'], ['Twister'], ['Spear Stab']], 'the skills stand in Path of Building\'s order, and a support it moves to the other copy moves along: %s %s' % (os_, on_))
    must('mainSocketGroup="3"' in (oz_ or '') and 'label="main one"' in (oz_ or '') and OR.MARK not in (oz_ or OR.MARK) and 'source="' not in og_[1][1] and 'set2="false"' in og_[1][1] and '<SkillSet id="1"><Skill enabled="true"></Skill></SkillSet>' in (oz_ or ''), 'the selected skill is still selected, names stay, no mark is left, and a skill set that is not in use is not touched')
    must(OR.work(oz_ or OX, pob_) == (None, {'moved': False}), 'a build in the right order is left alone')
    ol_ = OR.work(OX, lambda x: pob_(x) if 'Frost' in x and x.count('Spear Throw') > 2 else pob_(x).replace('Frost Nexus', 'Gone').replace('SupportFrostNexus', 'Gone'))
    must(ol_[0] is None and 'another build' in ol_[1].get('left', ''), 'an order from which Path of Building reads something else is not used: ' + str(ol_[1]))
    oc_, _ = MS_.candidates(oz_ or OX); must([(c['group'], c['skill']) for c in oc_ if c['supports']] == [(2, 'Spear Throw')] and (3, 'Twister') in [(c['group'], c['skill']) for c in oc_], 'your own copy of a skill that the weapon gives can still be the main skill')
except Exception as e: must(False, 'the order of the skills was tried: %r' % (e,))

print('%d wrong' % len(bad) if bad else 'all known answers hold'); sys.exit(bool(bad))
