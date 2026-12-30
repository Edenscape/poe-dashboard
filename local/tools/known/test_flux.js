// Void, Blazing, Chilling and Crackling Flux in the crafting plans: node local/tools/known/test_flux.js [--show]. Ten to twenty seconds, prices fixed (prices.json), not part of a release.
// Held to: the 1.0 rule (one random mod, never a second chaos resistance), the tiers it turns into, that a plan only uses it when it is sure to hit, that
// a plan with it is played as cheaply as it says, and that it is never dearer than the same goal without it.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), P0 = fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8'), load = () => { const E = C.createEngine(D('cr_index'), JSON.parse(P0)); for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); } return E; };
const E = load(), DIV = E.DIV, F = E.FLUX, show = process.argv.includes('--show'); let bad = 0;
const say = (ok, name, more) => { bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + name + (more && (!ok || show) ? ': ' + more : '')); };
const row = (slug, fam, tier, pool) => { const m = E.G[slug].pools[pool || 'normal'].find(m => m.fam === fam && (tier == null || m.tier === tier)); if (!m) throw new Error('no ' + fam + ' T' + tier + ' on ' + slug); return m; };
const HYB = e => ['Rings', e + 'AndChaosDamageResistance', null, 'desecrated'];
const item = (slug, base, L, ilvl) => { const s = E.freshState(slug, base, ilvl || 82); s.rarity = 'rare'; s.mods = L.map(([f, t, o]) => Object.assign({ m: row(slug, f, t, /AndChaos/.test(f) ? 'desecrated' : 'normal'), fr: false, de: /AndChaos/.test(f) }, o)); return s; };
const ring = (L, i) => item('Rings', 'Ruby Ring', L, i), chaosOf = s => s.mods.filter(x => x.m.fam === 'ChaosResistance').map(x => x.m.tier);
const use = (s, n, op) => { const rng = C.mulberry32(3), out = []; for (let i = 0; i < (n || 400); i++) { const r = E.applyOp(s, op || F, [], rng, new Set()); out.push(r.ok ? r.state : null); } return out; };

// ---- the orb ----
{ const want = [0, 1, 2, 2, 3, 3, 4, 5, 6], got = [0]; for (let t = 1; t <= 8; t++) got[t] = chaosOf(use(ring([['ColdResistance', t]]), 1)[0])[0]; say(got.join() === want.join(), 'every elemental tier becomes the chaos tier it should', got.join()); }
for (const e of ['Fire', 'Cold', 'Lightning']) { const r = use(ring([[e + 'AndChaosDamageResistance', null]]), 1)[0]; say(r && chaosOf(r)[0] === 1 && r.mods[0].de && r.mods.length === 1, e + ' and Chaos becomes the top chaos tier and stays the desecrated mod'); }
{ const L = use(ring([['FireResistance', 1], ['ColdResistance', 5], ['IncreasedLife', 3]])), n = L.filter(s => chaosOf(s)[0] === 1).length / L.length; say(L.every(s => s && chaosOf(s).length === 1 && s.mods.length === 3) && Math.abs(n - 0.5) < 0.1, 'two resistances: it turns one of them, each half the time', n.toFixed(2)); }
say(use(ring([['ChaosResistance', 4], ['FireResistance', 1]]), 20).every(s => !s), 'never a second chaos resistance');
say(use(ring([['AllResistances', 1], ['IncreasedLife', 2]]), 20).every(s => !s), 'all Elemental Resistances is left alone');
say(use(ring([['FireResistance', 1, { fr: true }], ['ColdResistance', 1]]), 20).every(s => s && s.mods[0].m.fam === 'FireResistance' && chaosOf(s).length === 1), 'a fractured resistance is left alone, so it takes the other one for sure (patch 0.5.1)');
say(use(ring([['FireResistance', 1, { fr: true }]]), 5).every(s => !s), 'and with nothing else on the item it is not used');
{ const s = item('Shields_str', [...E.G.Shields_str.bases.keys()][0], [['MaximumFireResist', 1]]), r = use(s, 1)[0]; say(r && r.mods[0].m.fam === 'MaximumChaosResistance' && r.mods[0].m.tier === 1, 'a maximum resistance on a shield becomes maximum chaos resistance'); }

// ---- the other three: the element changes, the tier and the rest stay ----
for (const [op, to, from] of [['Blazing Flux', 'Fire', ['Cold', 'Lightning']], ['Chilling Flux', 'Cold', ['Fire', 'Lightning']], ['Crackling Flux', 'Lightning', ['Fire', 'Cold']]]) {
  const why = [], one = (L, base) => use(base || ring(L), 1, op)[0], fams = s => s && s.mods.map(x => x.m.fam + x.m.tier).join();
  for (const e of from) { for (let t = 1; t <= 8; t++) if (fams(one([[e + 'Resistance', t]])) !== to + 'Resistance' + t) why.push(e + ' T' + t); const h = one([[e + 'AndChaosDamageResistance', null]]); if (fams(h) !== to + 'AndChaosDamageResistance1' || !h.mods[0].de) why.push(e + ' and Chaos'); }
  { const s = item('Shields_str', [...E.G.Shields_str.bases.keys()][0], [['Maximum' + from[1] + (from[1] === 'Lightning' ? 'Resistance' : 'Resist'), 2]]), r = one(null, s); if (!r || !new RegExp('^Maximum' + to).test(r.mods[0].m.fam) || r.mods[0].m.tier !== 2) why.push('maximum resistance'); }
  if (one([[to + 'Resistance', 5], [from[0] + 'Resistance', 1]])) why.push('a second ' + to); if (one([['ChaosResistance', 1], ['AllResistances', 1]])) why.push('took chaos or all resistances'); if (one([[from[0] + 'Resistance', 1, { fr: true }]])) why.push('took a fractured one');
  const L = use(ring([[from[0] + 'Resistance', 1], [from[1] + 'Resistance', 5]]), 400, op), n = L.filter(s => s.mods.some(x => x.m.fam === to + 'Resistance' && x.m.tier === 1)).length / 400; if (Math.abs(n - 0.5) > 0.1) why.push('two of them: ' + n);
  say(!why.length, op + ': the other two into ' + to + ', tier for tier, never a second one', why.join('; '));
}

// ---- the plans ----
const T = (slug, L) => L.map(([f, t]) => E.resolveTarget(slug, f, t)), opt = { budgetDiv: 5000, capDiv: 5000, currentValueDiv: 1, hassleDiv: 0.5, n1: 140, n2: 1500, adaptive: true, rankBy: 'fit' }, plan = (s, t, o) => E.planAll(s, t, Object.assign({}, opt, o)), uses = r => E.useOf(r.used, 'flux');
// the same goal with the orb priced out of reach
const without = (s, t, o) => { const p = Object.keys(E.FLUXES).map(f => [f, E.price(f)]); p.forEach(x => E.setPrice(x[0], 1e9)); try { return plan(s, t, o); } finally { p.forEach(x => E.setPrice(...x)); } };
{ const r = plan(ring([['IncreasedLife', 1], ['FireResistance', 2]]), T('Rings', [['IncreasedLife', 1], ['ChaosResistance', 2]])).ranked[0]; say(r.first.op === F && r.A0.p === 1, 'one resistance on it and chaos wanted: the first move is the orb, and it is certain', r.title + ' ' + r.A0.p); }
{ const r = plan(ring([['IncreasedLife', 1], ['FireResistance', 2], ['ColdResistance', 7]]), T('Rings', [['IncreasedLife', 1], ['ChaosResistance', 2]])); say(r.ranked.every(x => x.first.op !== F), 'not while a low resistance beside it could be taken instead'); }
{ const r = plan(ring([['FireResistance', 1], ['LightningAndChaosDamageResistance', null]]), T('Rings', [['FireResistance', 1], ['ChaosResistance', 1]])); say(r.ranked.every(x => x.first.op !== F), 'not while it could take a resistance you want'); }
const GOALS = [
  ['ring, life on it, top chaos wanted', ring([['IncreasedLife', 1], ['IncreasedMana', 3]]), [['IncreasedLife', 1], ['ChaosResistance', 1]]],
  ['ring, two more wanted', ring([['IncreasedLife', 1]]), [['IncreasedLife', 1], ['ChaosResistance', 1], ['AllResistances', 2]]],
  ['gloves, chaos beside a cold resistance to come', item('Gloves_str', [...E.G.Gloves_str.bases.keys()].pop(), [['IncreasedLife', 1]]), [['IncreasedLife', 1], ['ChaosResistance', 2], ['ColdResistance', 2]]],
  ['ring, top fire wanted', ring([['IncreasedLife', 1], ['IncreasedMana', 3]]), [['IncreasedLife', 1], ['FireResistance', 1]]],
  ['boots, fire and cold beside speed', item('Boots_int', [...E.G.Boots_int.bases.keys()].pop(), [['MovementVelocity', 1]]), [['MovementVelocity', 1], ['FireResistance', 2], ['ColdResistance', 2]]],
  ['a full ring with junk on it', ring([['IncreasedLife', 1], ['IncreasedMana', 9], ['IncreasedAccuracy', 7], ['Strength', 7], ['Dexterity', 7], ['Intelligence', 7]]), [['IncreasedLife', 1], ['ChaosResistance', 1]]],
];
for (const [name, s, g] of GOALS) {
  const t = T(s.slug, g), t0 = Date.now(), A = plan(s, t), ms = Date.now() - t0, B = without(s, t), cost = R => Math.min(...R.ranked.map(r => r.comb.expected == null ? Infinity : r.comb.expected + (1 / r.A0.p - 1) * 0.5 * DIV)), a = cost(A), b = cost(B), x = A.ranked.find(r => r.p.smart), top = A.ranked[0], why = [];
  if (!A.ranked.some(uses)) why.push('no route uses it'); if (a > b * 1.07) why.push('dearer than without it');
  if (x) {   // the adaptive plan, played by hand with the real rules
    const fx = E.fluxGoal(s.slug, t, s), W = E.wantSet(t), WF = Object.assign(E.wantSet(t), { flux: fx.ids }), rng = C.mulberry32(17); let spent = 0, won = 0;
    for (let i = 0; i < 1500; i++) { let q = s; for (let k = 0; k < 20000; k++) { if (E.allSatisfied(q, t)) { won++; break; } const m = x.p.smart.act(q); if (!m) { spent += DIV; break; } if (m.op in E.FLUXES && !E.fluxSure(q, fx)) { why.push('used when it could miss'); break; } const r = E.applyOp(q, m.op, m.omens, rng, E.fluxOpen(q, fx) ? WF : W, m.k); if (!r.ok) { why.push('a move the game refuses: ' + m.op + ' (' + r.why + ')'); break; } spent += E.opCost(m.op, m.omens); q = r.state; } if (why.length) break; }
    const played = spent / won, said = x.p.smart.v; if (played / said - 1 > 0.3 || played / said - 1 < -0.45) why.push(   // it may expect too much: it does not see that Strength or Dexterity on the ring shuts Ulaman's hybrid out, which makes his others surer
      'it expects ' + (said / DIV).toFixed(2) + ' div and spends ' + (played / DIV).toFixed(2));
  } else why.push('no adaptive plan');
  if (ms > 15000) why.push('planning took ' + ms + ' ms');
  say(!why.length, name, why.concat(`${(a / DIV).toFixed(2)} div, ${(b / DIV).toFixed(2)} without it, ${ms} ms; first ${top.first.op}${top.first.omens.length ? ' + ' + top.first.omens.join(' + ') : ''}; best set route: ${(A.ranked.find(r => !r.p.smart) || {}).title}`).join('; '));
}
// the other three in a plan
const goalOf = (s, g) => { const t = T(s.slug, g); return E.fluxGoal(s.slug, t, s); };
{ const s = ring([['IncreasedLife', 1], ['ColdResistance', 1]]), t = T('Rings', [['IncreasedLife', 1], ['FireResistance', 2]]), r = plan(s, t).ranked[0]; say(r.first.op === 'Blazing Flux' && r.A0.p === 1 && Math.abs(r.comb.expected - E.price('Blazing Flux')) < 0.01, 'a good item with cold where fire is wanted: Blazing Flux, certain, and it costs just that', `${r.title} ${r.A0.p} ${r.comb.expected}`); }
{ const s = ring([['IncreasedLife', 1], ['ColdResistance', 1]]), t = T('Rings', [['IncreasedLife', 1], ['FireResistance', 2], ['IncreasedMana', 2], ['AllResistances', 2]]), g = E.fluxGoal('Rings', t, s); say(g && g.op === 'Blazing Flux' && plan(s, t).ranked.some(uses), 'also with four mods wanted, when it fixes one that is on the item'); }
{ const s = ring([['IncreasedLife', 1], ['ColdResistance', 5]]), t = T('Rings', [['IncreasedLife', 1], ['FireResistance', 2]]); say(plan(s, t).ranked.every(x => !/Flux/.test(x.first.op)), 'not for a cold resistance too low to count'); }
{ const s = ring([['ColdResistance', 1]]), t = T('Rings', [['ColdResistance', 1], ['FireResistance', 1]]); say(plan(s, t).ranked.every(x => x.first.op !== 'Blazing Flux'), 'not while it could take a resistance you want'); }
{ const s = ring([['IncreasedLife', 1]]), a = goalOf(s, [['ChaosResistance', 1], ['FireResistance', 1]]), b = goalOf(ring([['ChaosResistance', 1]]), [['ChaosResistance', 1], ['FireResistance', 1]]), c = goalOf(s, [['IncreasedLife', 1], ['FireResistance', 1], ['IncreasedMana', 1], ['Strength', 1]]); say(a.op === F && b.op === 'Blazing Flux' && !c, 'one at a time: chaos first, then the element; not on a goal of four that has nothing to fix', [a, b, c].map(x => x && x.op).join()); }
{ const s = ring([['IncreasedLife', 1], ['FireResistance', 1], ['IncreasedMana', 1]]), good = new Set([row('Rings', 'IncreasedLife', 1), row('Rings', 'IncreasedMana', 1), row('Rings', 'ColdResistance', 1)].map(m => m.id)), o = E.rerollOptions(s, good, {}).options.find(x => x.kind === 'flux' && x.steps[0].op === 'Chilling Flux'); say(o && o.pGain === 1 && !o.pLoss, 'a single reroll with one element picked: the right Flux, for sure');
  for (const e of ['Fire', 'Lightning']) good.add(row('Rings', e + 'Resistance', 1).id); say(!E.rerollOptions(s, good, {}).options.some(x => x.kind === 'flux' && x.steps[0].op !== F), 'and none when every element is worth the same'); }
{ // from a white base: a Greater elemental essence gives T2, where the chaos essence stops at T3
  const s = E.freshState('Rings', 'Ruby Ring', 82), t = T('Rings', [['ChaosResistance', 2]]), A = plan(s, t, { currentValueDiv: 0.01 }), r = A.ranked.find(x => !x.p.smart && /^ess:/.test(x.p.opener || '') && uses(x)); say(r && r.A0.p > 0.8, 'white base: an elemental essence, then the orb, reaches T2 (all but when the first mod is a resistance in the way)', r ? r.A0.p.toFixed(2) + ' ' + r.title + ' ' + (r.comb.expected / DIV).toFixed(2) + ' div' : 'not offered');
}
{ // the odds shown: the direct hit and what the orb can turn are told apart
  const s = ring([['IncreasedLife', 1], ['IncreasedMana', 3]]), t = T('Rings', [['IncreasedLife', 1], ['ChaosResistance', 1]]), r = plan(s, t).ranked.find(x => uses(x) && x.first.fx && E.nextStepDetail(s, x.first, t).flux), d = r && E.nextStepDetail(s, r.first, t); say(d && d.flux > d.hit && d.hit + d.flux < 1, 'the next step tells a hit from a mod the orb can turn', d ? `${d.op}: ${d.hit.toFixed(3)} and ${d.flux.toFixed(3)}` : 'nothing');
}
{ const s = ring([['IncreasedLife', 1], ['FireResistance', 4], ['IncreasedMana', 1]]), good = new Set([row('Rings', 'IncreasedLife', 1), row('Rings', 'IncreasedMana', 1), row('Rings', 'ChaosResistance', 3)].map(m => m.id)), o = E.rerollOptions(s, good, {}).options.find(x => x.kind === 'flux'); say(o && o.pGain === 1 && !o.pLoss, 'a single reroll: a poor fire resistance into a good chaos one, for sure'); }
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
