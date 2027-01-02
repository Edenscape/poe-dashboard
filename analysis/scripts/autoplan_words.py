"""autoplan_words.py: the last part of autoplan.py, in a file of its own because the live dashboard keeps the scripts in documents of 256 KB (1 Jan 2027).
It is no module: autoplan.py runs these lines in its own place, with its own names. The headline, the summary, the findings, what is said about each row, and how far
the plan moves with other weights (sway.py)."""
# ---------- the words ----------
risks = [x for x in HC.get('rip_risks') or [] if x['severity'] in ('critical', 'high') and not re.search(r'Item Rarity|Charm Slots|Bonded|Sekhemas|Unmodeled|Unmet Attribute|One-Shot', x['title']) and 'removes 2x Energy Shield' not in str(x.get('summary'))]
prev = (R.get('previous') or {}).get('sus'); main_skill = load_.get('main_skill') or 'Your main skill'
top = FIN['steps'][-1] if FIN['steps'] else BASE; gain = (top['sus'] / BASE['sus'] - 1) * 100 if BASE['sus'] else 0
capped = [k for k in ('fire', 'cold', 'lightning') if BASE['res'][k] < 75]
rows_at = {o.get('key'): i for i, o in enumerate(rows, 1)}
for o in rows:
    nk = o.pop('needs_keys', None)
    if nk and any(k in rows_at for k in nk): o['after'] = sorted(rows_at[k] for k in nk if k in rows_at and rows_at[k] != rows_at.get(o.get('key')))   # ranks; 'needs' (keys) is plans.py's
first = rows[0]['upgrade'] if rows else ''
head = ('%s does {sus} boss DPS with {ehp} EHP. ' % main_skill) + (('The plan adds {top_pct} DPS and {top_ehp_pct} EHP, starting with %s.' % first) if steps else 'Nothing measured clearly better inside your budget.')
summ = ['%s: {sus} boss DPS and {ehp} EHP. The Path of Building sheet reads {sheet}, which counts bonuses a boss fight does not hold.' % main_skill]
if steps: summ.append('The plan has %d steps, what costs nothing first, then gear by gain per divine%s. Together: {top_sus} boss DPS ({top_pct}) and {top_ehp_pct} EHP, with gear caps adding up to {cap_total} div.' % (len(steps), ', and passives that wait for levels last' if not YOUNG and any(E[k].get('points_from') == 'levels' for k in steps) else ''))
DP = defence.parts(BASE); weak_ = DP.get('hit_type')
summ.append(('You die first to %s: the biggest hit of it you survive is %s. ' % (weak_, format(round(DP['hit']), ',')) if weak_ and weak_ != 'physical' else '') + 'Your biggest physical hit survived is {phys}%s.' % (', below the 6,000 worth aiming for' if not YOUNG and (HC.get('max_hits') or {}).get('physical', 9e9) < 6000 else ''))
if capped:
    end = top.get('res') or {}; still = ['%s (%d short)' % (k, 75 - end[k]) for k in capped if k in end and end[k] < 75]; fx = {META[k].get('el'): rows_at.get(k) for k in FIX if rows_at.get(k) and k in steps}; by_ = {}
    for el in SHORT:   # another step that closes it by itself
        k = next((k for k in steps if k in ST and el not in fx and 'res' in ST[k] and ST[k]['res'][el] >= 75 > PREV[k]['res'][el]), None)
        if k and rows_at.get(k): fx[el] = by_[el] = rows_at[k]
    for el, n_ in by_.items():   # the row itself says it as well: someone who buys the piece for its first lines would leave the gap open (1 Jan 2027)
        o_ = next((o for o in rows if rows_at.get(o['key']) == n_), None)
        if o_ and META[o_['key']]['kind'] in ('gear', 'unique'): o_['why'] = ((o_.get('why') or '') + ' It also closes the gap in your %s resistance%s.' % (el, '' if META[o_['key']]['kind'] == 'unique' else ', so the new one needs that line too: %s is what was measured' % next((short(t) for t in (META[o_['key']].get('whole') or {}).get('new', []) + (META[o_['key']].get('whole') or {}).get('keep', []) if re.search(r'\b(%s|all elemental) (and \w+ )?resist' % el, t, re.I)), 'enough to reach 75%'))).strip()
    summ.append('Fix first: %s resistance is under 75%%.%s%s' % (' and '.join(capped), ''.join(' Step %d %s %s.' % (n, 'closes' if el in by_ or any(META[k].get('el') == el and shut(k) for k in FIX) else 'closes part of', el) for el, n in fx.items() if el) if fx else '',
                (' After the whole plan %s %s still under the cap.' % (' and '.join(still), 'is' if len(still) == 1 else 'are')) if still else (' The whole plan ends with all three at the cap.' if end else '')))
if SQM: head = 'Without your Squire, ' + head; summ[0] = 'Without your Squire, ' + summ[0]
find = []; dr_added = (H.get('dropped') or {}).get('added')
KSAY = [k for k in KEEP if k != 'customMods' and not (k == 'multiplierRage' and MINION)]   # your own Rage does nothing for a minion
PK = H.get('main_skill_pick') or {}; RK = PK.get('ranked') or []; PSEL = next((q for q in RK if q['group'] == PK.get('selected')), None)
if PK.get('held') and PK.get('how') != 'chosen by the player': find.append('Your code has %s with %s selected, which this analysis cannot measure, so all of this is measured for %s. Read the damage part with that in mind; the defence part holds either way.' % (*PK['held'], PK['skill']))
elif RK and PK.get('how') != 'chosen by the player':   # a guess has to say it is one: everything below is measured for this skill
    near_ = [q['skill'] for q in RK if q['group'] != PK['group'] and q['skill'] != PK['skill'] and q['dps'] >= .7 * max(1, RK[0]['dps'])][:2]
    if PSEL and PSEL['group'] != PK['group'] and PSEL['skill'] != PK['skill'] and PSEL['supports'] >= 3:
        find.append('All of this is measured for %s, the skill that does the most damage here. Your code has %s selected%s. If that is the one you play, pick it under Measuring for before you analyse, and the advice will change.' % (PK['skill'], PSEL['skill'], ', which Path of Building cannot put a number on' if not PSEL['dps'] else ', which reads %.0f%% of that' % (100 * PSEL['dps'] / max(1, RK[0]['dps']))))
    elif near_: find.append('All of this is measured for %s, but %s come%s close to it. If you play another one, pick it under Measuring for before you analyse.' % (PK['skill'], ' and '.join(near_), '' if len(near_) > 1 else 's'))
TH = H.get('tree_marks') or {}
if TH.get('add') or TH.get('drop'):
    on_, off_ = TH.get('add') or [], [i for i in TH.get('drop') or {} if int(i) not in (TH.get('add') or [])]; say_n = lambda L, n: '%d passive%s%s' % (n, '' if n == 1 else 's', ' (%s%s)' % (', '.join(L[:4]), ' and more' if len(L) > 4 else '') if L else '')
    find.append('This is measured for the tree you marked, not the one in your build code: ' + ' and '.join(filter(None, ['%s counted as taken' % say_n(TH.get('names') or [], len(on_)) if on_ else '', '%s as not taken' % say_n(TH.get('names_off') or [], len(off_)) if off_ else ''])) + '.' + (' That is %d more than you marked as given up, so the numbers may be a little high if you refunded others to pay for them.' % (len(on_) - len(off_)) if len(on_) > len(off_) else ''))
if dr_added: find.append('Path of Building cannot place some of your passives, so their stats were added back by hand and are counted here.')
if KSAY: find.append('These numbers count %s as up in a boss fight, because %s.' % ((lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1])([{'useFrenzyCharges': 'Frenzy Charges', 'usePowerCharges': 'Power Charges', 'useEnduranceCharges': 'Endurance Charges', 'multiplierRage': 'Rage', 'customMods': 'your custom modifiers', 'conditionSurrounded': 'being Surrounded', 'conditionEnemyShocked': 'Shock', 'bannerPlanted': 'your planted Banner'}.get(k) or next((c['label'] for c in COND if c['var'] == k), k) for k in KSAY if not k.endswith('Exposure')] + ['Exposure'] * any(k.endswith('Exposure') for k in KSAY)), 'you set it or your build makes it'))
bare_ = lambda l: 'being in Stealth' if 'in Stealth' in l else re.sub(r'^(Is|Are|Have|Has|Do you have|Do you use|Did) (the |you |your )?', '', l)   # Path of Building words them as questions
big = sorted(((f.get('dps_inflation_pct') or 0, f['flag']) for f in AU.get('stripped_flags') or [] if f['flag'] not in KEEP and (f.get('dps_inflation_pct') or 0) >= 40), reverse=True)[:2]
off = [bare_(c['label']) for c in COND if c.get('state') == 'sometimes' and c['var'] not in {v for _, v in big}][:4]
if off: find.append('Not counted, as a boss may not allow it: ' + ', '.join(off) + '. Switch them on in the Config tab to see what they add.')
if big:   # one switch that makes most of the damage has to be said out loud: either the player keeps it up, or the sheet is dreaming
    lab_ = lambda v: next((bare_(c['label']) for c in COND if c['var'] == v), (lambda t: t[:1].upper() + t[1:])(re.sub(r'(?<!^)(?=[A-Z])', ' ', re.sub(r'^(condition|multiplier|buff|use)', '', v))))
    find.insert(0, 'Your sheet counts %s, and these boss numbers do not. It makes %s the damage by itself, so if you do keep it up in a boss fight, switch it on in the Config tab and analyse again: the advice may change.' % (' and '.join(lab_(v) for _, v in big), 'about %.1f times' % (1 + big[0][0] / 100)))
if ONEEACH: find.insert(0, 'Your code counts one of each minion, as an import from the game does not know how many you have. So boss DPS here is that of one %s, and %d of your %d Spirit reads as free. Set Count on your minions in Path of Building and export again for the real numbers; what is compared here stands, as every change was measured on the same one.' % (re.sub(r' Minion$', '', load_.get('main_skill') or 'minion'), SP_CAP - SP_SUM, SP_CAP))
if BASE['spirit'][0] > BASE['spirit'][1] or SP_OVER:
    sp_ = SPM; dup_ = [n for n in sp_.get('duplicate_granted_skills') or [] if isinstance(n, str)]
    # the game's export does not say which buffs are running, so a code often holds more than fit. Blaming campaign rewards sent players the wrong way.
    find.append('Your code has buffs for %d Spirit and you have %d. %s' % (max(BASE['spirit'][0], SP_SUM), BASE['spirit'][1],
        ('%s is there twice, as a gem and from an item that grants it for no Spirit: the game runs only one, so the gem is counted as out. ' % ' and '.join(dup_) if dup_ else '')
        + 'The code does not say which ones you run, so the Skills tab shows the set that fits and is worth most. Switch off there what you do not run and analyse again. If you do run them all, tick your campaign rewards in Path of Building.'))
if BASE.get('mana') and (top.get('mana') or [0, 0, True])[1] > BASE['mana'][1] * 1.05 + .5 and not (top.get('mana') or [0, 0, True])[2]: find.append('With the whole plan your main skill spends %g Mana a second and %g comes back%s. Plan a Mana flask, Mana on kill or more regeneration with it.' % (top['mana'][1], top['mana'][0], '' if BASE['mana'][2] else ' (today: %g spent)' % BASE['mana'][1]))
if globals().get('ALTSK') and ALTSK[0][0] >= 25: find.append('With your supports and gear as they are, %s as the main skill reads %+.0f%% boss DPS against %s. It plays differently and wants its own supports, so try it in Path of Building before you change anything.' % (ALTSK[0][1], ALTSK[0][0], main_skill))
if steps and defence.moved(top, BASE): find.append('With the whole plan, beyond the EHP: ' + ' '.join(defence.moved(top, BASE)))
if WM and not YOUNG: find.append('Mapping is judged here on boss DPS, EHP, movement speed and a rough clear estimate from your main skill\'s area, projectiles, chaining and piercing. What happens on a kill, and other skills that clear for you, are not counted, so weigh those yourself.')
if (not BASE['mana'][2] if BASE.get('mana') else load_.get('mana_sustainable') is False) and not any(f.startswith('With the whole plan your main skill spends') for f in find): find.append('Path of Building has your main skill using Mana faster than it comes back, so a long fight may run it dry.')
for x in risks[:3]:
    if 'BOTH Bleeding' in str(x.get('summary')): find.append('Bleeding and Poison go past Energy Shield to your Life, and you have only %s Life to take them%s.' % (format(int(x.get('metric_value') or 0), ','), ''.join(', with ' + q.replace(', no', ' or') + ' on' for q in re.findall(r'\((no [^()]*Charm)\)', str(x.get('summary')))))); continue
    one = re.split(r'(?<=[a-z)])[.:;] ', ' '.join(str(x.get('summary') or x['title']).split()))[0].rstrip('.'); find.append((one if 20 < len(one) <= 200 else x['title']) + '.')
q = (H.get('prep') or {}).get('quest_keys_unread')
if q: find.append('Path of Building could not read %d quest choice%s in your code, so their bonuses are missing here.' % (len(q), '' if len(q) == 1 else 's'))
dr = H.get('dropped') or {}
if dr.get('dropped') and not dr.get('added') and dr.get('note'): find.append('Path of Building drops %d of your passives when it loads the code, so the real numbers are a little higher.' % len(dr.get('dropped') or []))
find += SETSAY
if HELD:
    hn_ = list(dict.fromkeys((META[k].get('name') or 'another ' + (META[k].get('slot') or k).lower()).strip() for k in sorted(HELD, key=lambda k: -val(k)))); un_ = list(dict.fromkeys(n for k in HELD for n in undo(k)))
    find.append('Advice you followed stands: %s. %s would undo some of it for less than %g%% by this plan\'s weights, so %s left out (the most was %.1f%%: %s).' % (', '.join(un_[:3]) + (' and %d more' % (len(un_) - 3) if len(un_) > 3 else ''),
        '1 measured change' if len(HELD) == 1 else '%d measured changes' % len(HELD), knobs.BACK, 'it is' if len(HELD) == 1 else 'they are', max(map(val, HELD)), hn_[0]))
CL = [o for o in rows if o.get('clash')]
MK = max((o for o in rows if o['key'] in MAPS and o['key'] not in steps and not META[o['key']].get('drop') and not META[o['key']].get('set')), key=lambda o: MAPS[o['key']][0] / len(META[o['key']]['ids']), default=None)
if FOCUS == 'map' and LV and MK and MAPS[MK['key']][0] / len(META[MK['key']]['ids']) >= 2: find.append('For mapping, %s is the best use of your next level%s: %+.1f%% DPS with %d recent kills. The boss numbers count no kills, so it is no step of the plan.' % (META[MK['key']]['name'], 's' if len(META[MK['key']]['ids']) > 1 else '', MAPS[MK['key']][0], KILLS))
if CL:
    cn_ = [META[o['key']]['name'].split(',')[0].strip() for o in CL]
    find.append('Path of Building and top players disagree on %s (%s). Each is shown with both sides, and none is in the plan.' % ('1 passive change' if len(CL) == 1 else '%d passive changes' % len(CL), ', '.join(cn_[:3]) + (' and %d more' % (len(cn_) - 3) if len(cn_) > 3 else '')))
if not YOUNG and not TOPS_['notables'] and not TOPS_['main'] and any(META[k]['kind'] in ('passive', 'respec') and any(node(i).get('isNotable') for i in META[k]['ids']) for k in steps): find.append('Nobody has read the passive trees of this league\'s top %s players yet, so the notables in this plan rest on Path of Building alone.' % ('%s %s' % (ASCN, TOPS)).strip())
if SQ and SQ['hits']:
    use_ = squire.names(SQ['hits'])
    if SQM: find.insert(0, 'This build looks made around your Squire: he uses %s, and %d of your %d passives give something to companions, minions or allies. Path of Building has no damage for him and your code does not hold his gear, so every damage number here is for %s alone. %s%s' % (
        use_, SQ['passives'], SQ['of'], main_skill, 'So the plan holds no step that only raises your own damage: those are under Unsure. If you do most of the damage yourself, pick your skill under Measuring for and analyse again.' if OWNDMG else 'You chose that skill, so its damage counts in the plan; what feeds your Squire is left alone.', ' He also gets your Strength, so weigh that before you swap any of it out.' if SQ['gets_strength'] else ''))
    else: find.append('Your Squire uses %s. Path of Building has no damage for him and your code does not hold his gear, so what he does comes on top of these numbers.' % use_)
if YOUNG: find.insert(0, 'You are level %d, so this plans the next %d levels and not the end of the game. The boss here is a Pinnacle boss of your level, which is tougher than what the campaign sends at you. Paste a new code every 10 levels or so.%s' % (LEVEL, LV, ' Your elemental resistances are read with the %d%% the campaign takes off by about your level, not the 60%% of the endgame.' % -H['penalty'] if H.get('penalty') is not None else ''))
if SOLO: find.insert(0, 'You do not trade, so nothing here has to be bought. The plan is passives, gems, and rare items to find or craft; each says how to get it. Uniques are listed only as good drops to keep.')
# how far the plan moves when our own weights do (sway.py): from what was measured, nothing is measured again. It never stops the analysis
try:
    import copy
    PICK = compile(rd(os.path.abspath(__file__)).split('\n# <pick>', 1)[1].split('\n', 1)[1].split('\n# </pick>', 1)[0], 'autoplan.py picking', 'exec')
    def picked(K, w=None, rec=None):
        """the steps the picking above would send to stacking with other weights: the same lines, on a copy, with measuring switched off"""
        ns = dict(globals()); ns.update(WD=K[0], WE=K[1], WM=K[2], WC=K[3], META=copy.deepcopy(META), RES=dict(RES), E=dict(E), measure=lambda *a, **k: {'alone': [], 'steps': []}, score=lambda r: sway.score(r, BASE, K, w, rec))
        exec(PICK, ns); return list(ns['steps'])
    nm_ = lambda k: re.sub(r'\s*\([^()]*\)\s*$', '', next((o.get('upgrade') for o in rows if o['key'] == k), None) or META.get(k, {}).get('name') or ('%s%s' % ({'tank': 'a tankier ', 'cheap': 'a cheaper ', 'cover': 'a resistance on the ', 'fix': 'a resistance on the '}.get(META[k].get('tier'), 'another '), META[k]['slot'].lower()) if META.get(k, {}).get('slot') else k)); keepc_ = set(FIX) | {c for k in steps for c in META[k].get('with') or []}
    SWAY = sway.check([{'key': k, 'name': nm_(k), 'r': ST[k], 'on': PREV[k], 'bar': None if k in keepc_ else floor(k)} for k in steps if k in ST], (WD, WE, WM, WC), picked, {k: nm_(k) for k in RES})
    why_ = {x['key']: x['why'] for x in SWAY['close'] + SWAY['swaps']}
    for o in rows:
        if o['key'] in why_: o['tradeoff'] = ((o.get('tradeoff') or '') + ' ' + why_[o['key']]).strip()
    for t_ in (sway.finding(SWAY, SAFE), sway.bars(COND)):
        if t_: find.append(t_)
    json.dump(dict(SWAY, focus=FOCUS, safety=SAFE, plan=steps, knobs=knobs.SET), open(os.path.join(OUTD, 'sway.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception as e: print('sway: %s: %s' % (type(e).__name__, e), flush=True)
find.append('The app chose these by measuring them. It does not know how you play%s, so read the trade-offs. Claude can review the result if you want a second opinion.' % ('' if TOP_ else ' or what top players take'))
for o in rows:   # why a measured pick is no step of the plan
    m_ = META.get(o.get('key')) or {}
    if o['key'] in LOST and o['key'] not in steps: o['tradeoff'] = ((o.get('tradeoff') or '') + ' With other upgrades in, it can cost more than it gives (%s there), so take it only for what else it does.' % both(LOST[o['key']])).strip()
    if o['key'] not in steps and o['key'] in RES and sinks(o['key']): o['tradeoff'] = 'Not part of the plan: it takes more off your %s resistance, which is already under the cap and comes first. ' % ' and '.join(sinks(o['key'])) + (o.get('tradeoff') or '')
    if o['key'] not in steps and o['key'] in RES and thirsty(o['key']) and not o.get('clash'): o['tradeoff'] = 'Not part of the plan: your main skill already runs out of Mana, and this adds more to what it spends than to its damage. ' + (o.get('tradeoff') or '')
    if 'minion spirit' in (m_.get('flags') or []): o['tradeoff'] = 'Not part of the plan: it makes every minion take more Spirit, and your code does not say how many you have, so some may no longer fit. ' + (o.get('tradeoff') or '')
    if 'charm slot' in (m_.get('flags') or []): o['tradeoff'] = 'Not part of the plan: with the old rune goes a charm slot, and Path of Building does not count what a charm does. ' + (o.get('tradeoff') or '')
    if 'kept unique' in (m_.get('flags') or []): o['tradeoff'] = 'You wear %s there: %s, so its worth to you is not in these numbers. Not part of the plan: swap it only if you know you do not need it. ' % (ITEMS[m_['slot']]['name'], KEPT[m_['slot']]) + (o.get('tradeoff') or '')
    if 'top support' in (m_.get('flags') or []): o['tradeoff'] = '%d%% of%s top players of this build use %s, and Path of Building cannot see what it does. Not part of the plan: this gain is what the sheet shows, not what you would feel. ' % (TOPB['supports'][m_['old']], ' last league\'s' if OLDTOP else '', m_['old']) + (o.get('tradeoff') or '')
    if 'squire' in (m_.get('flags') or []): o['tradeoff'] = '%s does something for your Squire, and his damage is in none of these numbers. Not part of the plan: what this takes from him is not known. ' % m_['his'] + (o.get('tradeoff') or '')
    if 'near' in (m_.get('flags') or []): o['tradeoff'] = 'It needs the enemy near you (\u201c%s\u201d), and Path of Building measures as if the boss stood right beside you. Not part of the plan: take it only if you fight that close. ' % m_['near'] + (o.get('tradeoff') or '')
    if 'distance' in (m_.get('flags') or []): o['tradeoff'] = 'This depends on how far you stand from the enemy, and Path of Building measures at one distance (%s). Not part of the plan: choose it by how you fight. ' % ('%g metres' % float(CFG['enemyDistance']) if str(CFG.get('enemyDistance') or '').replace('.', '', 1).isdigit() else 'its default') + (o.get('tradeoff') or '')
# an idea shows what it gives by itself. After the plan it can be worth far less: a curse on the enemy's resistance does nothing once a unique has taken all of it away (1 Jan 2027: such a
# curse stood there with +51% boss DPS). So the best ones are measured once more on top of the finished plan, and those that lose most of it say so
RIVAL, AFTER = {}, {}; seen_ = lambda r: WD * (r.get('dps_pct') or 0) + WE * (r.get('ehp_pct') or 0)   # by the two figures the row shows
try:
    now_ = [k for k in dict.fromkeys(o.get('key') for o in rows) if k in RES and k in E and k not in steps and k not in FIX and META[k]['kind'] not in ('up', 'util') and not META[k].get('with') and score(RES[k]) >= 5 and not E[k].get('dealloc') and not any(same(k, s) or META[k]['kind'] == 'gem' and E[k].get('gem_add') and E[s].get('gem_add') for s in steps)][:24] if steps else []
    # and one that would take the place of a step while it reads higher than that step: what the whole plan does with it there instead
    for k in dict.fromkeys(o.get('key') for o in rows) if steps else []:
        if k not in RES or k not in E or k in steps or k in FIX or META[k]['kind'] not in ('gear', 'unique', 'anoint', 'gem', 'rune') or META[k].get('with') or META[k].get('tier') in ('cheap', 'cover'): continue
        at_ = [s for s in steps if same(k, s)]
        if (len(at_) == 1 or len(at_) == 2 and E[k].get('off')) and all(s in ST and s not in FIX and not META[s].get('with') for s in at_) and seen_(RES[k]) > max(seen_(ST[s]) for s in at_) + 1: RIVAL[k] = at_   # two: what takes both hands
    RIVAL = dict(list(RIVAL.items())[:12])
    if now_ or RIVAL:
        q_ = measure({'skill_group': G, 'steps': [], 'alone': [{'key': 'plan', 'all': [E[k] for k in steps]}] + [{'key': k, 'all': [E[s] for s in steps if s not in RIVAL.get(k, ())] + [E[k]]} for k in now_ + list(RIVAL)]}, 'auto_after')['alone']
        if 'error' not in q_[0]:
            for r_ in q_[1:]:
                if 'error' not in r_: AFTER[r_['key']] = dict(r_, dps_pct=round((r_['sus'] / q_[0]['sus'] - 1) * 100, 1), ehp_pct=round((r_['ehp'] / q_[0]['ehp'] - 1) * 100, 1), def_pct=defence.pct(r_, q_[0]), move_d=0, clear_d=0)
    for o in rows:
        k = o.get('key'); r_ = AFTER.get(k)
        if not r_: continue
        if k in RIVAL:
            low_ = [e for e in ('fire', 'cold', 'lightning') if r_['res'][e] < min(75, q_[0]['res'][e]) - .5]; there = ' and '.join(x['upgrade'] for x in rows if x.get('key') in RIVAL[k]) or 'that step'
            if seen_(r_) < 0: o['tradeoff'] = ((o.get('tradeoff') or '') + ' With the rest of the plan in, it does less there than %s: %s.' % (there, both(r_))).strip()
            elif low_: o['tradeoff'] = ((o.get('tradeoff') or '') + ' In place of %s it would leave the whole plan short of %s resistance.' % (there, ' and '.join(low_))).strip()
            continue
        was_, is_ = seen_(RES[k]), seen_(r_)
        if was_ - is_ > max(3, .5 * was_):
            gone_ = (RES[k].get('dps_pct') or 0) > 1 and (r_.get('dps_pct') or 0) < .5 * RES[k]['dps_pct']
            o['tradeoff'] = ((o.get('tradeoff') or '') + (' After the whole plan it gives only %s%s.' % (both(r_), ', as the plan already does most of what it does' if gone_ else '') if is_ >= .5 else ' After the whole plan it gives nothing, as the plan already does what it does.' if abs(is_) < .5 else ' After the whole plan it is a loss: %s.' % both(r_))).strip()
except (Exception, SystemExit) as e: print('after the plan: %s: %s' % (type(e).__name__, e), flush=True)
for o in rows:   # a step shows what it adds on top of the steps before it and an idea what it gives by itself, so an idea can read higher than the better step in its place (31 Dec 2026)
    k = o.get('key'); m_ = META.get(k) or {}
    if k in steps or k not in RES or m_.get('kind') not in ('gem', 'anoint', 'gear', 'unique', 'rune', 'catalyst', 'buff') or 'Not part of the plan' in (o.get('tradeoff') or ''): continue
    s_ = next((s for s in steps if s in RES and s in ST and s in E and (plans.clash({'e': E[k], 'slot': E[k].get('slot') or ''}, {'e': E[s], 'slot': E[s].get('slot') or ''}) or m_['kind'] == 'gem' and E[k].get('gem_add') and E[s].get('gem_add')) and val(k) > score(ST[s]) and val(s) >= val(k)), None)
    if s_ and not (k in RIVAL and k in AFTER and seen_(AFTER[k]) < 0): o['tradeoff'] = ((o.get('tradeoff') or '') + ' The plan has %s there, which by itself gives more: %s. Its own row shows less because it counts on top of the steps before it.' % (next(r_['upgrade'] for r_ in rows if r_.get('key') == s_), both(RES[s_]))).strip()
for o in rows:
    if o.get('clash'): o['tradeoff'] = (('Not part of the plan, because top players do not back it. ' if gains_(RES[o['key']]) else 'Not part of the plan, because it loses on a boss and top players do not back it. ') if o['clash'] == 'top' else 'Not part of the plan, because %s. Look at how top players build around it before you decide. ' % ('your build as it stands would lose by it' if min(RES[o['key']].get('dps_pct') or 0, RES[o['key']].get('ehp_pct') or 0) < -5 else 'Path of Building sees no gain in it')) + (o.get('tradeoff') or '')
for o in rows:   # what makes a suggestion unsure (agree.py): shown under the others with the reason. A clash has both sides in Why already
    m_ = META[o['key']]
    if o['key'] in steps or o.get('clash'): t_ = ''
    else: t_ = agree.doubt(m_).replace('ost top players keep', 'ost top players of last league kept' if OLDTOP else 'ost top players keep')
    if t_: o['unsure'] = t_
    if m_['kind'] in ('passive', 'respec') and not YOUNG and not t_ and agree.alone(TOPS_, [x for x in map(listed, m_['ids']) if x], o.get('clash')): o['alone'] = True
UN = [o for o in rows if o.get('unsure')]
if OLDTOP: find.insert(len(find) - 1, 'What top players use is still from %s, the league before. It gave this analysis ideas to measure, but it backs nothing and rules nothing out here.' % OLDTOP)
if UN: find.insert(len(find) - 1, '%s marked Unsure, with the reason (%s). %s under the others and not in the plan.' % ('1 suggestion is' if len(UN) == 1 else '%d suggestions are' % len(UN), ', '.join(o['upgrade'].split(' (')[0] for o in UN[:3]) + (' and %d more' % (len(UN) - 3) if len(UN) > 3 else ''), 'It is' if len(UN) == 1 else 'They are'))   # before the closing line
for o in rows:   # plans.py: what has to be in a plan with it, and what is no part of one (charms and flasks PoB cannot score)
    if META[o['key']].get('with'): o['needs'] = META[o['key']]['with']
    if META[o['key']]['kind'] == 'util' or o.get('clash') or o['key'] in ONMAP or SHAKY(o['key']) and not META[o['key']].get('with'): o['plans'] = False
for o in rows:
    how = getting(o)
    if how: o['get'] = how
    if 'later' in (META[o['key']].get('flags') or []): o['do_now'] = False; o['tradeoff'] = 'Not part of the plan yet: the gem it is cut from drops in later areas. ' + (o.get('tradeoff') or '')
    if 'must drop' in (META[o['key']].get('flags') or []): o['do_now'] = False; o['tradeoff'] = 'Not part of the plan, as you cannot count on finding it. ' + (o.get('tradeoff') or '')
if SOLO: rows, cov, CHECKED, TOP_, head, summ, find = (unpriced(v) for v in (rows, cov, CHECKED, TOP_, head, summ, find))
def mark(f):   # which copy of a data file this is, for moved.py
    try: import zlib; return '%08x' % zlib.crc32(open(f, 'rb').read())
    except OSError: return ''
KEPT_, AGAIN = '', []   # the steps of this plan for the next analysis, and those of the last one measured on the build of now (again.py): it chooses nothing and never stops the analysis
if not A.plan_only:
    try:
        import again, track, types
        mg_ = [gaps.attr(t_, 'nameSpec') for g in GROUPS if g[0] == G for t_ in re.findall(r'<Gem [^>]*>', g[2])]; sk_ = (H.get('last_skill') or '', H.get('main_skill') or '')
        W_ = types.SimpleNamespace(META=META, RES=RES, E=E, BASE=BASE, steps=steps, rows=rows, score=score, measure=measure, G=G, LV=LV, ST0=ST0, pay=pay, pay_set=pay_set, spec=set(spec), nname=nname, xml=X, undone=set(HELD), body=body_of, lines={s_: it['lines'] for s_, it in ITEMS.items()},
            worn={s_: it['name'] for s_, it in ITEMS.items()}, gems=set(mg_), sockets=SG.get('max_support_sockets') or 5, every={gaps.attr(t_, 'nameSpec') for g in GROUPS for t_ in re.findall(r'<Gem [^>]*>', g[2])}, groups={g[0]: gaps.attr(gaps.gem(g[2]), 'nameSpec') for g in GROUPS},
            notable=followed.notable('\n'.join((ITEMS.get('Amulet') or {}).get('lines') or [])), skill=sk_ if all(sk_) and sk_[0].lower() != sk_[1].lower() else None, took={t_['n'] for t_ in (track.match(dict(PV, code_analysed=WASC), NOWC, TR) or {}).get('took') or []} if WASC else set())
        KEPT_ = again.keep(W_); t_ = time.time(); AGAIN = again.check(PV, W_)
        if AGAIN: LOG(D, 'the last plan measured again', time.time() - t_, ', '.join('%d %s' % (sum(r_['state'] == s_ for r_ in AGAIN), s_) for s_ in ('done', 'good', 'gone', 'unknown')))
    except (Exception, SystemExit) as e: print('the last plan: %s: %s' % (type(e).__name__, e), flush=True)
DATA = {'prices': str(CUR.get('fetchedAt') or '')[:10], 'top': str((TOP_ or {}).get('at') or '')[:10], 'odds': mark(os.path.join(os.path.dirname(HERE), 'references', 'mod_odds.json'))}   # what the choosing rests on beside the build
PLAN = {'skill_group': G, 'by': 'app', 'data': DATA, 'trade': 'none' if SOLO else 'yes', 'young': YOUNG, 'budget': 99 if SOLO else BUD, 'safety': SAFE, 'focus': FOCUS, 'goal': 'dps' if FOCUS == 'boss' else 'balanced', 'followed': FOL, 'squire': SQ, 'steps': [E[k] for k in steps], 'alone': [E[o['key']] for o in rows if o['key'] not in steps], 'rows': rows, 'coverage': cov, 'checked': CHECKED, 'top_players': TOP_, 'top_shares': {'main': bool(TOPS_['main'] and not TOPS_['notables']), 'both': bool(TOPS_['main'] and TOPS_['notables']), 'n': TOPS_['main_n'] or TOPS_['n'], 'by': {nname(int(i)): p for i, p in agree.shares(TOPS_).items()}} if TOPS_['notables'] or TOPS_['main'] else None, 'notes': {},
        'kept': KEPT_, 'again': AGAIN, 'text': {'headline': head, 'summary': summ, 'findings': find}, 'basis_extra': 'Chosen by the app\'s own rules, without Claude: %d changes were measured and the ones that gained are listed.' % len(RES)}
if isinstance(dr.get('in_code'), int): PLAN['points'] = {'in_code': dr['in_code'], 'dropped': [n.get('name') for n in dr.get('dropped') or []]}
pf = A.plan_to or os.path.join(D, 'plan.json'); json.dump(PLAN, open(pf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('chose %d steps and %d options from %d measured, %ds' % (len(steps), len(rows) - len(steps), len(RES), time.time() - T0), flush=True)
LOG(D, 'choosing upgrades', time.time() - T0, '%d measured%s' % (len(RES), ', %d at once' % AT_ONCE if AT_ONCE else ''))
if A.plan_only: sys.exit(0)

