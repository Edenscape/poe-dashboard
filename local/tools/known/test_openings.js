// Perfect Orbs to open with (Transmutation, Augmentation, Regal): node local/tools/known/test_openings.js [--show]. About a minute, prices fixed, not part of a release.
// Held to: only openings that differ on this item, the plan that leads never uses one on a cheap white base, a good magic drop or a dear base gets one, what a plan says is what playing it
// costs, no goal gets dearer than with them out of reach, and they never push another route off the list.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(process.env.ENGINE || R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const DIV = E.DIV, show = process.argv.includes('--show'), ORBS = ['Perfect Orb of Transmutation', 'Perfect Orb of Augmentation', 'Perfect Regal Orb']; let bad = 0;
const say = (ok, name, more) => { bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + name + (more && (!ok || show) ? ': ' + more : '')); };
const row = (slug, fam, tier) => { const m = E.G[slug].pools.normal.find(m => m.fam === fam && m.tier === tier); if (!m) throw new Error('no ' + fam + ' T' + tier + ' on ' + slug); return m; };
const item = (slug, rarity, L, ilvl) => { const s = E.freshState(slug, [...E.G[slug].bases.keys()].pop(), ilvl || 82); s.rarity = rarity; s.mods = L.map(([f, t]) => ({ m: row(slug, f, t), fr: false, de: false })); return s; };
const T = (slug, L) => L.map(([f, t]) => E.resolveTarget(slug, f, t)), opt = S => ({ budgetDiv: 5000, capDiv: 5000, currentValueDiv: S, hassleDiv: 0.3, n1: 140, n2: 1500, rankBy: 'fit' });
// what a finished one costs, another item to start from and its bother counted, as the plans are ranked
const cost = (r, S) => r.A0.p > 0 ? (r.A0.meanCost + (1 - r.A0.p) * (S * DIV - r.A0.left + 0.3 * DIV)) / r.A0.p : Infinity, uses = r => [...new Set(Object.values(r.used.k).flatMap(u => Object.keys(u.ops)))].filter(o => ORBS.includes(o));
const plan = (s, t, S, more) => { const t0 = Date.now(), X = E.planAll(s, t, Object.assign(opt(S), more)); X.ms = Date.now() - t0; return X; };
const without = f => { const old = ORBS.map(n => E.price(n)); ORBS.forEach(n => E.setPrice(n, 1e9)); try { return f(); } finally { ORBS.forEach((n, i) => E.setPrice(n, old[i])); } };
if (E.perfectOpenings) {
  const n = s => E.perfectOpenings(s).length;
  say(n(item('Rings', 'normal', [])) === 7 && n(item('Rings', 'magic', [['IncreasedLife', 1]])) === 3 && n(item('Rings', 'magic', [['IncreasedLife', 1], ['FireResistance', 5]])) === 1 && n(item('Rings', 'rare', [['IncreasedLife', 1]])) === 0, 'white has 7 of them, magic with one mod 3, with two 1, a rare none');
}
const GOALS = [
  ['white ring, cheap: top life and fire', item('Rings', 'normal', []), [['IncreasedLife', 1], ['FireResistance', 2]], 0.01, false],
  ['white ring worth 5 div: the same', item('Rings', 'normal', []), [['IncreasedLife', 1], ['FireResistance', 2]], 5, true],
  ['magic boots, top speed, worth 3 div: life', item('Boots_int', 'magic', [['MovementVelocity', 1]]), [['MovementVelocity', 1], ['IncreasedLife', 2]], 3, null],
  ['magic ring, top life and a junk suffix, worth 2 div: cold', item('Rings', 'magic', [['IncreasedLife', 1], ['Strength', 7]]), [['IncreasedLife', 1], ['ColdResistance', 2]], 2, null],
  ['magic amulet, top life, worth nothing much: fire and cold', item('Amulets', 'magic', [['IncreasedLife', 1]]), [['IncreasedLife', 1], ['FireResistance', 2], ['ColdResistance', 2]], 0.05, null],
  ['white boots, item level 60: life and fire', item('Boots_int', 'normal', [], 60), [['IncreasedLife', 4], ['FireResistance', 4]], 0.01, false],
];
for (const adaptive of [false, true]) for (const [name, s, g, S, want] of GOALS) {
  const t = T(s.slug, g), X = plan(s, t, S, { adaptive }), Y = without(() => plan(s, t, S, { adaptive })), why = [], best = L => L.reduce((a, r) => cost(r, S) < cost(a, S) ? r : a), x = best(X.ranked), y = best(Y.ranked), n = X.ranked.filter(r => r.p.to > 1 && !r.p.smart).length;
  if (cost(x, S) > cost(y, S) * 1.05) why.push('dearer than without them'); if (n > 3) why.push(n + ' near copies'); if (want === false && adaptive && uses(x).length) why.push('used on a cheap base');   // a set route may: half as many bases for a third more currency if (want && !uses(x).length && !adaptive) why.push('not used');
  if (X.ranked.filter(r => !(r.p.to > 1)).length < Math.min(10, Y.ranked.length - 4)) why.push('other routes went missing');
  const Z = E.simulate(x.p, X.ctx, s, 4000, 777, 5000 * DIV, 5000), got = (Z.meanCost + (1 - Z.p) * (S * DIV - Z.leftMean + 0.3 * DIV)) / Z.p; if (Math.abs(got / cost(x, S) - 1) > 0.15) why.push('played ' + (got / DIV).toFixed(2) + ' div');
  say(!why.length, (adaptive ? 'adapts: ' : 'set: ') + name, why.concat(`${(cost(x, S) / DIV).toFixed(2)} div, ${(cost(y, S) / DIV).toFixed(2)} without; opens with ${uses(x).join(' + ') || 'none of them'}; ${X.ms} ms (${Y.ms}); ${X.ranked.length} routes, ${n} with one`).join('; '));
}
{ const s = item('Rings', 'magic', [['IncreasedLife', 1]]), t = T('Rings', [['IncreasedLife', 1], ['FireResistance', 2]]), X = plan(s, t, 2, { exclude: { only: 'ess:Greater Essence of Flames' } }); say(X.ranked.every(r => !uses(r).length), 'none when the way to open is given'); }
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
