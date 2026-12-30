// The plan that adapts after every roll, on known goals, played out with the real rules: node local/tools/known/test_smart.js [--random N] [--show]
// Held to: every move is legal, what it expects to spend is close to what it spends, it is no dearer than the set routes, and the search stays quick.
// Prices are fixed (prices.json). Not part of a release: about two minutes. --random adds goals picked at random on every kind of item (with --parts: part-made bases for them).
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8')), arg = n => { const i = process.argv.indexOf(n); return i < 0 ? 0 : +process.argv[i + 1]; };
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8'))), DIV = E.DIV;
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const T1 = {}; for (const b of E.filterBases()) T1[b.slug] = b.t1[0];
const mod = (slug, f, t, o) => { const m = E.G[slug].pools.normal.find(m => m.fam === f && m.tier === t); if (!m) throw new Error('no ' + f + ' T' + t + ' on ' + slug); return Object.assign({ m, fr: false, de: false }, o); };
// name, item type, worth in divine, mods on it [group, tier, F = fractured], goal [group, tier or better], rarity
const CASES = [
  ['boots, one great mod, three more wanted', 'Boots_int', 1, [['MovementVelocity', 1], ['IncreasedMana', 6], ['Intelligence', 5], ['StunThreshold', 7]], [['MovementVelocity', 1], ['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2]]],
  ['the same, dear to replace', 'Boots_int', 5, [['MovementVelocity', 1], ['IncreasedMana', 6], ['Intelligence', 5], ['StunThreshold', 7]], [['MovementVelocity', 1], ['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2]]],
  ['the great mod locked already', 'Boots_int', 5, [['MovementVelocity', 1, 'F'], ['IncreasedMana', 6], ['Intelligence', 5]], [['MovementVelocity', 1], ['IncreasedLife', 2], ['FireResistance', 2]]],
  ['one mod to go, a low roll of it in the way', 'Boots_int', 1, [['MovementVelocity', 2], ['IncreasedLife', 8], ['Intelligence', 5]], [['MovementVelocity', 2], ['IncreasedLife', 2]]],
  ['a white base', 'Boots_int', 0.1, [], [['MovementVelocity', 2], ['IncreasedLife', 2]], 'normal'],
  ['ring, two resistances and life', 'Rings', 1, [['IncreasedLife', 2], ['IncreasedMana', 6], ['FireResistance', 6]], [['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2]]],
];
let bad = 0; const show = process.argv.includes('--show');
function run(name, slug, worth, mods, goal, rarity, base) {
  const why = [], bn = base || T1[slug] || [...E.G[slug].bases.keys()].pop(), st = E.freshState(slug, bn, 82); st.rarity = rarity || 'rare'; st.mods = mods.map(([f, t, k]) => mod(slug, f, t, { fr: k === 'F' }));
  const targets = goal.map(([f, t]) => E.resolveTarget(slug, f, t)), S = worth * DIV, t0 = Date.now(), o = { budgetDiv: 5000, capDiv: 5000, currentValueDiv: worth, hassleDiv: 0.5, n1: 140, n2: 1500, adaptive: true };
  const res = E.planAll(st, targets, o), ms = Date.now() - t0, x = res.ranked.find(r => r.p.smart), set = res.ranked.filter(r => !r.p.smart && r.comb.expected != null);
  if (!x) return { skip: true, name };
  const want = E.wantSet(targets), fx = E.fluxGoal(slug, targets, st), wantF = fx && Object.assign(E.wantSet(targets), { flux: fx.ids }), rng = C.mulberry32(11), full = r => r.comb.expected + (1 / r.A0.p - 1) * 0.5 * DIV; let spent = 0, won = 0, moves = 0;
  if (st.rarity === 'rare') {
    for (let i = 0; i < 1500; i++) { let s = st; for (let k = 0; k < 20000; k++) { if (E.allSatisfied(s, targets)) { won++; break; } const a = x.p.smart.act(s); if (!a) { spent += S; break; } const q = E.applyOp(s, a.op, a.omens, rng, fx && E.fluxOpen(s, fx) ? wantF : want, a.k); if (!q.ok) { why.push('a move the game refuses: ' + a.op + (a.omens.length ? ' + ' + a.omens.join(' + ') : '') + ' (' + q.why + ')'); break; } spent += E.opCost(a.op, a.omens); moves++; s = q.state; } if (why.length) break; }
  }
  const played = won ? spent / won : x.comb.expected, said = x.p.smart.v; if (Math.abs(played / said - 1) > 0.3) why.push('it expects ' + (said / DIV).toFixed(2) + ' div and spends ' + (played / DIV).toFixed(2));
  const best = Math.min(...set.map(full)); if (full(x) > best * 1.15) why.push('a set route does it for ' + (best / DIV).toFixed(2) + ' div, bother counted, and it takes ' + (full(x) / DIV).toFixed(2));
  if (ms > (goal.length > 3 ? 20000 : 12000)) why.push('planning took ' + ms + ' ms'); bad += !!why.length;
  console.log((why.length ? 'WRONG ' : 'ok    ') + name + (why.length ? ': ' + why.join('; ') : '') + (show || why.length ? '\n        ' + `${(x.comb.expected / DIV).toFixed(2)} div, ${(1 / x.A0.p).toFixed(1)} items, ${won ? Math.round(moves / won) : '?'} moves, ${x.p.smart.n} groups, ${ms} ms; set routes from ${(Math.min(...set.map(r => r.comb.expected)) / DIV).toFixed(2)} div with ${set.length ? (1 / set.sort((a, b) => a.comb.expected - b.comb.expected)[0].A0.p).toFixed(0) : '?'} items; now ${x.first && x.first.op}` : '')); return {};
}
for (const c of CASES) run(...c);
// Start from a goal: what a white base may cost. Held to: the price found is one the plan breaks even at (a finished one's sale less the profit kept and
// the currency, times the chance to finish), it is never under the first round's, and a dearer sale never lowers it.
{
  const slug = 'Boots_int', st = E.freshState(slug, T1[slug], 82), targets = [['MovementVelocity', 1], ['IncreasedLife', 2], ['FireResistance', 2]].map(([f, t]) => E.resolveTarget(slug, f, t)), why = [];
  const res = E.planAll(st, targets, { budgetDiv: 5000, capDiv: 5000, currentValueDiv: 0.01, hassleDiv: 1, n1: 80, n2: 1500, adaptive: true }), r = res.ranked.find(x => x.p.smart), keep = DIV;
  const buy = sell => { const g = E.buySteps(st, res, r, { sell: () => sell * DIV, keep, capEx: 5000 * DIV }); let x; while (!(x = g.next()).done); return x.value; };
  if (!r) why.push('no adaptive plan for a white base'); else {
    const a = buy(60), b = buy(90), first = r.A0.p * (60 * DIV - keep) - r.A0.meanCost, even = a.p * (60 * DIV - keep) - a.cost;
    if (!(a.pay > 0)) why.push('nothing to pay at a sale of 60 div'); if (a.pay < first - 1) why.push('the price fell under the first round\'s');
    if (Math.abs(a.pay - even) > 1) why.push('the price is not the one its plan breaks even at'); if (b.pay < a.pay) why.push('a dearer sale lowered the price');
    if (!(a.each >= 1 && a.n90 >= 1 && a.at.each >= a.each - 0.5)) why.push('the count of bases is off: ' + JSON.stringify([a.each, a.n90, a.at]));
    if (show) console.log('        pay ' + (a.pay / DIV).toFixed(1) + ' div at 60, ' + (b.pay / DIV).toFixed(1) + ' at 90; ' + a.at.each.toFixed(1) + ' bases a finished one at a free base, ' + a.each.toFixed(1) + ' at that price');
  }
  bad += !!why.length; console.log((why.length ? 'WRONG ' : 'ok    ') + 'what a white base may cost' + (why.length ? ': ' + why.join('; ') : ''));
}
// A base with a wanted mod on it already (partSteps). Held to: bought at its price and planned from there, with white bases to go back to, a finished one costs
// what it costs from white (no more than 6% over, and no price that leaves over a quarter on the table); two of the mods are never worth less than one of them.
function parts(name, slug, goal, base) {
  const bn = base || T1[slug] || [...E.G[slug].bases.keys()].pop(), st = E.freshState(slug, bn, 82), targets = goal.map(([f, t]) => E.resolveTarget(slug, f, t)), why = [], o = { rankBy: 'fit', budgetDiv: 150, capDiv: 150, currentValueDiv: 0, hassleDiv: 0.1, n1: 80, n2: 1500, adaptive: true };
  const res = E.planAll(st, targets, o), top = res.ranked.find(r => r.A0.p > 0); if (!top || !res.adapt) return null;
  const white = top.comb.expected, all = (() => { const g = E.partSteps(st, res, { white, capEx: Math.max(150 * DIV, 3 * white) }); let x; while (!(x = g.next()).done); return x.value; })(), L = all.filter(p => p.pay >= Math.max(1, white * 0.05)), said = [];
  for (const p of all) if (!(p.pay > 0 && p.pay <= white + 1 && p.p > 0 && p.p <= 1)) why.push('a price that cannot be: ' + p.pay.toFixed(1) + ' of ' + white.toFixed(1));
  for (const two of all.filter(p => p.kind === 'two')) for (const one of all.filter(p => p.kind === 'one' && two.T.includes(p.T[0]))) if (one.pay > two.pay + 3 * (one.se + two.se)) why.push('one mod is worth more than two');
  for (const p of L.slice(0, 3)) {
    let sum = 0, n = 0; const rng = C.mulberry32(5);
    for (let i = 0; i < 6; i++) {   // six of them, each with other things on it
      const x = E.freshState(slug, bn, 82), junk = side => { const L = E.eligiblePool(x, side ? { side } : {}); let tot = 0; const ok = m => !targets.some(t => t.ids.has(m.id)); L.mods.forEach((m, j) => { if (ok(m)) tot += L.ws[j]; }); let r = rng() * tot, m = null; for (let j = 0; j < L.mods.length && r >= 0; j++) if (ok(L.mods[j])) { m = L.mods[j]; r -= L.ws[j]; } if (m) x.mods.push({ m, fr: false, de: false }); };
      x.rarity = p.kind === 'frac' ? 'rare' : 'magic'; x.mods = p.mods.map(m => ({ m, fr: p.kind === 'frac', de: false })); if (p.kind === 'frac') { junk(); junk(); junk(); } else if (p.kind === 'one') junk(p.mods[0].side === 'prefix' ? 'suffix' : 'prefix');
      const r = E.planAll(x, targets, Object.assign({}, o, { fallDiv: white / DIV, capDiv: Math.max(150, 3 * white / DIV), refine: 0 })).ranked[0]; sum += Math.min(white, r ? r.comb.expected : white); n++;
    }
    const at = (sum / n + p.pay) / white; said.push(p.kind + ' ' + p.mods.map(m => m.fam).join('+') + ' ' + (100 * p.pay / white).toFixed(0) + '%: ' + at.toFixed(2)); if (at > 1.06 + 3 * p.se / white || at < 0.75) why.push(p.kind + ' ' + p.mods.map(m => m.fam).join('+') + ' at ' + p.pay.toFixed(0) + ' ex: a finished one then takes ' + at.toFixed(2) + ' of what it takes from white');
  }
  bad += !!why.length; console.log((why.length ? 'WRONG ' : 'ok    ') + name + (why.length ? ': ' + why.join('; ') : '') + (show || why.length ? '\n        white ' + (white / DIV).toFixed(2) + ' div; ' + said.join(', ') : '')); return res;
}
parts('part-made ring, two resistances and life', 'Rings', [['IncreasedLife', 3], ['FireResistance', 3], ['ColdResistance', 3]]);
parts('part-made body armour', 'Body_Armours_str', [['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2]]);
{ // a goal one base in a hundred reaches: the adaptive plan stays on the list, at a tenth of the set routes (it was dropped after 60 misses, and the page said 128 div)
  const res = parts('part-made boots, four mods', 'Boots_int', [['MovementVelocity', 1], ['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2]]), x = res && res.ranked[0], ok = x && x.p.smart && x.A0.N * x.A0.p > 60;
  bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + 'four mods from a white base: the plan that adapts leads' + (ok ? '' : ', it does not, or on too few tries'));
}
const N = arg('--random'), rnd = C.mulberry32(arg('--seed') || 3), any = L => L[Math.floor(rnd() * L.length)]; let skip = 0;
const slugs = Object.keys(E.G).filter(s => E.G[s].pools && E.G[s].pools.normal.length);
for (let i = 0; i < N; i++) {
  const slug = any(slugs), base = any([...E.G[slug].bases.keys()]), st = E.freshState(slug, base, 82); st.rarity = 'rare'; const n = 2 + Math.floor(rnd() * 5);
  for (let k = 0; k < n; k++) { const L = E.eligiblePool(st, {}); if (!L.total) break; let r = rnd() * L.total, j = 0; while (j < L.mods.length - 1 && (r -= L.ws[j]) >= 0) j++; st.mods.push({ m: L.mods[j], fr: false, de: false }); }
  const taken = new Set(), goal = [], room = { prefix: st.base.mp, suffix: st.base.ms }, add = m => { if (!room[m.side] || m.fams.some(f => taken.has(f))) return; m.fams.forEach(f => taken.add(f)); room[m.side]--; goal.push([m.fam, Math.max(m.tier, 2)]); };
  if (st.mods.length) add(any(st.mods).m); for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) add(any(E.G[slug].pools.normal.filter(m => m.tier <= 2 && m.lvl <= 82)));
  if (process.argv.includes('--parts')) { try { if (!parts('part ' + i + ': ' + base + ', ' + goal.map(g => g.join(' T')).join(', '), slug, goal, base)) skip++; } catch (e) { bad++; console.log('WRONG part ' + i + ' ' + base + ' ' + JSON.stringify(goal) + ': stopped, ' + e.stack.split('\n').slice(0, 3).join(' ')); } continue; }
  const t = goal.map(([f, q]) => E.resolveTarget(slug, f, q)); if (E.allSatisfied(st, t) || !goal.length) continue;
  try { const r = run('random ' + i + ': ' + base + ', ' + goal.map(g => g.join(' T')).join(', '), slug, any([0.05, 0.5, 3]), st.mods.map(x => [x.m.fam, x.m.tier]), goal, 'rare', base); if (r.skip) skip++; } catch (e) { bad++; console.log('WRONG random ' + i + ' ' + base + ' ' + JSON.stringify(goal) + ': stopped, ' + e.stack.split('\n').slice(0, 3).join(' ')); }
}
if (N) console.log(skip + ' goals the adaptive plan does not take on');
console.log(bad ? bad + ' goals are wrong' : 'every goal holds'); process.exit(bad ? 1 : 0);
