// An adaptive plan that is followed is kept from step to step (smartFrom.smart, opts.lean): node local/tools/known/test_kept.js [--show]
// Crafts are played copy by copy. Held to: the kept plan names the step that planning afresh names, gives up where that does, with the same odds and cost to finish; it is not worked out
// again while it holds the item, and is after a price changed. Prices are fixed (prices.json). About two minutes.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8')), show = process.argv.includes('--show');
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8'))), DIV = E.DIV;
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const T1 = {}; for (const b of E.filterBases()) T1[b.slug] = b.t1[0];
const MV = ['MovementVelocity', 1], L = ['IncreasedLife', 2], F = ['FireResistance', 2], CO = ['ColdResistance', 2], CH = ['ChaosResistance', 3], MANA = ['IncreasedMana', 6], INT = ['Intelligence', 5];
// name, kind, worth in divine, mods on it, goal, rarity
const CASES = [['boots, two more wanted', 'Boots_int', 1, [MV, MANA, INT], [MV, L, F]], ['ring, two resistances and life', 'Rings', 1, [L, MANA, ['FireResistance', 6]], [L, F, CO]], ['ring with Chaos Resistance, so with a Void Flux', 'Rings', 0.5, [L, MANA], [L, CH]], ['white boots', 'Boots_int', 0.01, [], [MV, L, F], 'normal']];
let bad = 0; const say = (why, name, more) => { bad += !!why.length; console.log((why.length ? 'WRONG ' : 'ok    ') + name + (why.length ? ': ' + why.join('; ') : '') + (show && more ? '\n        ' + more : '')); };
const top = r => r.ranked.find(x => x.p.smart), move = (r, s) => { const a = top(r) && top(r).p.smart.act(s); return a ? a.op + (a.omens.length ? ' + ' + a.omens.join(' + ') : '') : r.startOver ? 'start over' : 'none'; };
for (const [name, slug, worth, mods, goal, rarity] of CASES) {
  const st = E.freshState(slug, T1[slug], 82), T = goal.map(([f, t]) => E.resolveTarget(slug, f, t)), o = { budgetDiv: 150, capDiv: 150, currentValueDiv: worth, hassleDiv: 0.5, n1: 140, n2: 1500, adaptive: true }, why = [], rng = C.mulberry32(5), want = E.wantSet(T);
  st.rarity = rarity || 'rare'; st.mods = mods.map(([f, t]) => ({ m: E.G[slug].pools.normal.find(m => m.fam === f && m.tier === t), fr: false, de: false }));
  const first = E.planAll(st, T, o), r = top(first); if (!r) { say(['no adaptive plan'], name); continue; }
  const F0 = { state: st, redo: worth * DIV, bother: r.p.smart.bother, open: r.p.opener ? r.p.opener + '|' + (r.p.to || 0) : null }; let n = 0, kept = 0, tk = 0, tf = 0, slow = 0;
  for (let k = 0; k < 3; k++) {
    let s = st, smart = r.p.smart, ceil = first.ceil;
    for (let i = 0; i < 5; i++) {
      const a = s.rarity === 'rare' ? smart.act(s) : s === st ? r.first : (top(E.planAll(s, T, Object.assign({}, o, { smartFrom: F0 }))) || {}).first; if (!a) break; const q = E.applyOp(s, a.op, a.omens, rng, want, a.k); if (!q.ok) { why.push('a move the game refuses: ' + a.op); break; } s = q.state;
      if (s.rarity !== 'rare') continue; if (E.allSatisfied(s, T)) break;
      let t = Date.now(); const x = E.planAll(s, T, Object.assign({}, o, { lean: true, smartFrom: Object.assign({ smart, ceil }, F0) })); t = Date.now() - t; tk += t; slow = Math.max(slow, t);
      t = Date.now(); const y = E.planAll(s, T, Object.assign({}, o, { smartFrom: F0 })); tf += Date.now() - t; n++;
      if (x.adapt && x.adapt.smart.act === smart.act) kept++; const A = move(x, s), B = move(y, s), u = top(x), v = top(y); if (A !== B) why.push('it says ' + A + ', and planned afresh ' + B);
      if (!!x.startOver !== !!y.startOver) why.push('only one of the two gives up');
      if (u && v && (Math.abs(u.A0.p - v.A0.p) > 0.05 || Math.abs(Math.log(u.comb.expected / v.comb.expected)) > 0.25)) why.push('it says ' + [u, v].map(z => (100 * z.A0.p).toFixed(0) + '% for ' + (z.comb.expected / DIV).toFixed(2) + ' div').join(', and planned afresh '));
      if (x.adapt) smart = x.adapt.smart; if (x.startOver) break;
    }
  }
  if (!n) why.push('no step was tried'); if (kept < n * 0.9) why.push('the plan was worked out again on ' + (n - kept) + ' of ' + n + ' steps');
  say(why, name, `${n} steps, ${kept} with the plan kept, ${Math.round(tk / n)} ms a step (slowest ${slow}), afresh ${Math.round(tf / n)} ms`);
  if (name === CASES[0][0]) { const op = 'Chaos Orb', was = E.price(op), go = () => E.planAll(st, T, Object.assign({}, o, { lean: true, smartFrom: Object.assign({ smart: r.p.smart }, F0) })).adapt.smart.act === r.p.smart.act, a = go(); E.setPrice(op, was); const b = go(); E.setPrice(op, was * 3); const c = go(); E.setPrice(op, was); say(a && b && !c ? [] : ['kept ' + a + ', same price ' + b + ', another price ' + c], 'a price that changed: worked out again'); }
}
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
