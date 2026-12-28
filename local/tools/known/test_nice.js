// Nice-to-have mods of a goal (targets.nice in dashboard/craft_engine.js) on known items: node local/tools/known/test_nice.js
// Held to: a missing extra never costs anything or counts as a miss, a must-have is always taken first, and filling free slots takes nothing off.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const T1 = {}; for (const b of E.filterBases()) T1[b.slug] = b.t1[0];
const goal = (slug, must, nice) => { const r = L => L.map(([f, t]) => E.resolveTarget(slug, f, t)), T = r(must); if (nice) T.nice = r(nice); return T; };
const start = (slug, mods, base) => { const st = E.freshState(slug, base || T1[slug] || [...E.G[slug].bases.keys()].pop(), 82); st.rarity = mods ? 'rare' : 'normal'; st.mods = (mods || []).map(([f, t]) => ({ m: E.G[slug].pools.normal.find(m => m.fam === f && m.tier === t), fr: false, de: false })); return st; };
const plan = (st, T) => { const o = { budgetDiv: 200, capDiv: 200, currentValueDiv: 0, hassleDiv: 0.1, n1: 80, n2: 1500, adaptive: true, rankBy: 'fit' }; return E.planAll(st, T, o).ranked[0]; };
let bad = 0; const say = (ok, what) => { console.log((ok ? 'ok    ' : 'WRONG ') + what); bad += !ok; };
const CASES = [
  ['white ring, life, with fire resistance as an extra', 'Rings', null, [['IncreasedLife', 3]], [['FireResistance', 3]]],
  ['white boots, speed and life, with two resistances as extras', 'Boots_int', null, [['MovementVelocity', 3], ['IncreasedLife', 4]], [['FireResistance', 4], ['ColdResistance', 4]]],
  ['a rare ring with the extra on it already', 'Rings', [['FireResistance', 2], ['IncreasedMana', 6]], [['IncreasedLife', 3]], [['FireResistance', 3]]],
];
for (const [name, slug, mods, must, nice] of CASES) {
  const st = start(slug, mods), T = goal(slug, must, nice), a = plan(st, T), b = plan(st, goal(slug, must)), c = plan(st, goal(slug, must.concat(nice))), n = E.niceOdds(a.A0.wins, T.nice), cost = r => (r && r.comb.expected != null ? r.comb.expected : Infinity);
  say(Math.abs(cost(a) / cost(b) - 1) < 0.15, `${name}: ${cost(a).toFixed(0)} ex, against ${cost(b).toFixed(0)} without the extras`);
  if (!mods) say(cost(c) > 1.5 * cost(a), `  all of them as must-haves: ${cost(c).toFixed(0)} ex`);
  say(n.each.every(x => x.p >= x.had && x.p <= 1) && n.all <= Math.min(...n.each.map(x => x.p)), `  extras on finished ones: ${n.each.map(x => Math.round(100 * x.had) + '%, filled ' + Math.round(100 * x.p) + '%').join('; ')}; filling costs ${n.cost.toFixed(1)} ex`);
  say(a.A0.wins.every(s => E.allSatisfied(s, T)), '  every finished one has the must-haves');
}
{ // filling: from life on a ring with free slots, until none is left
  const T = goal('Rings', [['IncreasedLife', 3]], [['FireResistance', 3]]), rng = C.mulberry32(5); let lost = 0, landed = 0, said = 0; const N = 4000, st = start('Rings', [['IncreasedLife', 2], ['IncreasedMana', 6], ['Intelligence', 5]]), one = E.niceStep(st, T.nice);
  for (let i = 0; i < N; i++) { const r = E.applyOp(st, one.op, one.omens, rng, null); if (!st.mods.every(x => r.state.mods.includes(x))) lost++; if (E.targetSatisfied(r.state, T.nice[0])) landed++; }
  say(!lost && Math.abs(landed / N - one.p) < 0.02, `filling a ring: ${one.op}${one.omens.length ? ' + ' + one.omens : ''} says ${(100 * one.p).toFixed(1)}%, lands ${(100 * landed / N).toFixed(1)}%, takes nothing off`);
  const full = start('Rings', [['IncreasedLife', 2], ['IncreasedMana', 6], ['ColdResistance', 5], ['Intelligence', 5], ['LightningResistance', 6]]); full.mods.push({ m: E.G.Rings.pools.normal.find(m => m.isP && !full.mods.some(x => x.m.fams.some(f => m.fams.includes(f)))), fr: false, de: false });
  say(E.niceStep(full, T.nice) === null, 'a full ring: nothing to fill');
}
{ // a reveal: the must-have when it is offered, else the extra; a Forgemark never on an extra while junk is there
  const T = goal('Rings', [['ColdResistance', 8]], [['FireResistance', 8]]), want = E.wantSet(T), bare = E.wantSet(goal('Rings', [['ColdResistance', 8]])), st = start('Rings', [['IncreasedLife', 2], ['IncreasedMana', 6]]), bone = E.bonesFor('Rings')[0].name;
  const go = w => { const rng = C.mulberry32(9), n = [0, 0]; for (let i = 0; i < 6000; i++) { const s = E.applyOp(st, bone, ['Omen of Dextral Necromancy'], rng, w).state; if (E.targetSatisfied(s, T[0])) n[0]++; else if (E.targetSatisfied(s, T.nice[0])) n[1]++; } return n; }, p = go(want), q = go(bare);
  say(p[0] === q[0] && p[1] > q[1], `a reveal: the must-have ${p[0]} times either way, the extra ${p[1]} times, ${q[1]} when it is not asked for`);
  const f = start('Rings', [['FireResistance', 2], ['IncreasedMana', 6]]), m = E.forgeMarks(f, T); say(m.length === 1 && m[0] === 1, 'a Forgemark goes on the junk, not on the extra');
}
console.log(bad ? bad + ' wrong' : 'every nice-to-have rule holds'); process.exit(bad ? 1 : 0);
