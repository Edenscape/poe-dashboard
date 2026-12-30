// Astrid's Creativity in the crafting plans: node local/tools/known/test_astrid.js [--show]. About half a minute, prices fixed (prices.json), not part of a release.
// Held to: one essence or alloy mod without the rune and two with it, that a plan only pays for the rune when it needs it, that a plan with it is played as cheaply as it says.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8'))); for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const DIV = E.DIV, A = E.ASTRID, show = process.argv.includes('--show'); let bad = 0;
const say = (ok, name, more) => { bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + name + (more && (!ok || show) ? ': ' + more : '')); };
const row = (slug, fam, tier) => { const m = E.G[slug].pools.normal.find(m => m.fam === fam && m.tier === tier); if (!m) throw new Error('no ' + fam + ' T' + tier + ' on ' + slug); return m; };
const of = (slug, op) => E.forcedOptions(slug, E.OPS.get(op))[0], top = slug => [...E.G[slug].bases.keys()].pop();
const item = (slug, L, o) => { const s = E.freshState(slug, top(slug), 82); s.rarity = 'rare'; s.mods = L.map(([m, x]) => Object.assign({ m: Array.isArray(m) ? row(slug, ...m) : of(slug, m), fr: false, de: false }, typeof m === 'string' ? { cr: true } : {}, x)); return Object.assign(s, o); };
const goal = (slug, op) => { const m = of(slug, op); return E.resolveTarget(slug, m.fam, m.tier); }, T = (slug, L) => L.map(x => (typeof x === 'string' ? goal(slug, x) : E.resolveTarget(slug, x[0], x[1])));
const put = (s, op) => E.applyOp(s, op, [], C.mulberry32(5), new Set());

// ---- the rune ----
const B = 'Perfect Essence of Battle', H = 'Perfect Essence of Haste', sword = 'Two_Hand_Swords';
{ const s = item(sword, [[B], [['LocalPhysicalDamagePercent', 3]], [['IncreasedAccuracy', 5]]]), a = put(s, H), b = put(s, A), c = put(b.state, H), d = c.ok && put(c.state, 'Perfect Essence of Flames');
  say(!a.ok && b.ok && c.ok && c.state.mods.filter(x => x.cr).length <= 2 && d, 'a second essence mod is refused, and goes on once the rune is in', [a.why, b.why, c.why].join('; ')); say(b.ok && b.state.mods.length === s.mods.length && !put(b.state, A).ok, 'the rune changes no mod and goes on once');
  const two = item(sword, [[B], [H]], { xc: true }); say(!put(two, 'Perfect Essence of Flames').ok, 'never a third'); }
say(!put(item('Rings', [[['IncreasedLife', 1]]]), A).ok && !E.canSocket('Amulets') && !E.canSocket('Quivers') && E.canSocket('Boots_int') && E.canSocket('Wands'), 'not on what has no socket');
{ const m = of(sword, B), t = ['Item Class: Two Hand Swords', 'Rarity: Rare', 'Known Edge', top(sword), '--------', 'Item Level: 82', '--------', 'Sockets: S S', '--------', 'Can have 1 additional Crafted Modifier (rune)', '--------', m.txt.replace(/\((\d+)-\d+\)/g, '$1') + ' (crafted)'].join('\n'), i = E.parseItem(t), s = E.stateFromInfo(i); say(s && s.xc && s.mods.length === 1 && s.mods[0].cr, 'a copied item with the rune on it is read right', s && JSON.stringify([s.xc, s.mods.map(x => x.m && x.m.txt)]));
  const u = E.stateFromInfo(E.parseItem(t.replace(/Can have.*\n-+\n/, ''))); say(E.stepFits(u, s, { op: A, omens: [] }) && !E.stepFits(s, s, { op: A, omens: [] }), 'and counts as the step that put it on'); }

// ---- the plans ----
const opt = { budgetDiv: 5000, capDiv: 5000, currentValueDiv: 1, hassleDiv: 0.5, n1: 140, n2: 1500, adaptive: true, rankBy: 'fit' }, plan = (s, t, o) => E.planAll(s, t, Object.assign({}, opt, o)), uses = r => E.useOf(r.used, 'rune');
const cost = R => Math.min(...R.ranked.map(r => r.comb.expected == null ? Infinity : r.comb.expected + (1 / r.A0.p - 1) * 0.5 * DIV));
const GOALS = [
  ['two-hand sword: an essence mod on it, a second one wanted', item(sword, [[B], [['IncreasedAccuracy', 7]], [['Strength', 7]]]), [B, H], true],
  ['the same with neither on it yet', item(sword, [[['IncreasedAccuracy', 7]], [['Strength', 7]]]), [B, H], true],
  ['boots: speed kept, two alloys wanted', item('Boots_int', [[['MovementVelocity', 1]], [['Intelligence', 7]]]), [['MovementVelocity', 1], 'Mystic Alloy', 'Essence of Horror'], true],
  ['a second wanted, the first locked', item(sword, [[B, { fr: true }], [['IncreasedAccuracy', 7]]]), [B, H], true],
  ['one essence mod wanted: no rune', item(sword, [[['LocalPhysicalDamagePercent', 2]], [['Strength', 7]]]), [['LocalPhysicalDamagePercent', 2], B], false],
  ['an unwanted essence mod in the way: take it off instead', item(sword, [[H], [['Strength', 7]]]), [B], false],
];
for (const [name, s, g, need] of GOALS) {
  const t = T(s.slug, g), t0 = Date.now(), P = plan(s, t), ms = Date.now() - t0, why = [], x = P.ranked.find(r => r.p.smart), best = P.ranked[0]; if (!best) { say(false, name, 'no plan'); continue; }
  if (need && !P.ranked.some(uses)) why.push('no route uses the rune'); if (!need && P.ranked.slice(0, 3).some(uses)) why.push('a leading route pays for a rune it does not need');
  if (x) { const W = E.wantSet(t), rng = C.mulberry32(17); let spent = 0, won = 0; for (let i = 0; i < 1200 && !why.length; i++) { let q = s; for (let k = 0; k < 20000; k++) { if (E.allSatisfied(q, t)) { won++; break; } const m = x.p.smart.act(q); if (!m) { spent += DIV; break; } const r = E.applyOp(q, m.op, m.omens, rng, W, m.k); if (!r.ok) { why.push('a move the game refuses: ' + m.op + ' (' + r.why + ')'); break; } spent += E.opCost(m.op, m.omens); q = r.state; } }
    const played = spent / won, said = x.p.smart.v; if (!why.length && Math.abs(played / said - 1) > 0.3) why.push('it expects ' + (said / DIV).toFixed(2) + ' div and spends ' + (played / DIV).toFixed(2)); } else if (need) why.push('no adaptive plan');
  if (ms > 15000) why.push('planning took ' + ms + ' ms');
  say(!why.length, name, why.concat(`${(cost(P) / DIV).toFixed(2)} div, ${ms} ms, ${x ? x.p.smart.n + ' groups' : ''}; first ${best.first.op}; best set route: ${(P.ranked.find(r => !r.p.smart) || {}).title}`).join('; '));
}
{ // from a white base: a Greater essence first, a Perfect one later, as the sword guides do
  const s = E.freshState(sword, top(sword), 82), g = E.DATA.operators.find(o => o.name === 'Greater Essence of Abrasion'), m = E.forcedOptions(sword, g)[0], t = [E.resolveTarget(sword, m.fam, m.tier), goal(sword, B)], P = plan(s, t, { currentValueDiv: 0.01 }), r = P.ranked.find(uses); say(!!P.ranked.length, 'white sword: flat physical and +skills', P.ranked.slice(0, 3).map(x => x.title.slice(0, 260) + ' ' + (x.comb.expected / DIV).toFixed(2)).join(' || ') + (r ? ' ; with the rune ' + (r.comb.expected / DIV).toFixed(2) : ' ; no rune'));
}
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
