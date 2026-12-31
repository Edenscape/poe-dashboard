// Goals that rarely land, and goals that never can: node local/tools/known/test_rare.js (about a minute)
// A real pair of gloves pasted as the goal was once called impossible (1 Jan 2027). Held to: five and six good mods get a plan that finishes, for about what it says, and only a rule of the game says never.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const DIV = E.price('Divine Orb'), text = (b, m) => `Item Class: Gloves\nRarity: Rare\nDread Grip\n${b}\n--------\nItem Level: 82\n--------\n${m.join('\n')}`; let bad = 0;
const say = (ok, t) => { console.log((ok ? 'ok    ' : 'WRONG ') + t); bad += !ok; }, goal = i => i.mods.map(x => E.resolveTarget(i.slug, x.m.fam, x.m.tier));
const CASES = [['five mods, under 1 in 200 finish', 'Vaal Mitts', ['+130 to maximum Life', 'Adds 25 to 40 Fire damage to Attacks', '+42% to Cold Resistance', '16% increased Attack Speed', '+2 to Level of all Melee Skills']],
  ['six mods', 'Sirenscale Gloves', ['+58 to maximum Energy Shield', '90% increased Energy Shield', '+120 to maximum Life', '+42% to Fire Resistance', '+42% to Lightning Resistance', '+25% to Chaos Resistance']]];
(async () => {
  for (const [name, base, mods] of CASES) {
    const i = E.parseItem(text(base, mods)), T = goal(i), s = E.freshState(i.slug, i.base.n, 82), t0 = Date.now(), r = await E.planAsync(s, T, { adaptive: true, rankBy: 'fit', currentValueDiv: 0, hassleDiv: 0.1, budgetDiv: 150, capDiv: 150, n1: 80, n2: 1500 });
    say(!E.cannotBe(s, T), name + ': no rule forbids it'); say(r.ranked.length > 0, name + ': has a plan (' + Math.round((Date.now() - t0) / 1000) + ' s)'); if (!r.adapt) { say(false, name + ': no adaptive plan'); continue; }
    const a = E.simulate(r.adapt, r.ctx, s, 60000, 5, 1500 * DIV, 20000), got = a.meanCost / a.p / DIV, said = r.adapt.smart.v / DIV; say(a.p > 0 && got / said < 1.35 && got / said > 0.75, `${name}: says ${said.toFixed(0)} div a finished one, played ${got.toFixed(0)}`);
    if (r.ranked.length) { const page = r.ranked[0].comb.expected / DIV; say(page / said < 1.5 && page / said > 0.67, `${name}: the page says ${page.toFixed(0)}`); }
  }
  const rare = (m, f) => { const i = E.parseItem(text('Vaal Mitts', m)); return Object.assign(E.stateFromInfo(i), {}); }, T = goal(E.parseItem(text('Vaal Mitts', CASES[0][2]))), three = goal(E.parseItem(text('Vaal Mitts', ['+42% to Fire Resistance', '+42% to Cold Resistance', '16% increased Attack Speed'])));
  say((E.cannotBe(rare(['+20 to Strength (fractured)', '+130 to maximum Life']), three) || {}).lock, 'a fractured suffix nobody wants shuts out three wanted suffixes');
  say(!E.cannotBe(rare(['+20 to Strength (fractured)', '+130 to maximum Life']), three.slice(0, 2)), 'and leaves room for two');
  say((E.cannotBe(rare(['+12% to Fire Resistance (fractured)']), three.slice(0, 1)) || {}).lock, 'a fractured low roll of a wanted mod is in its way');
  say(!E.cannotBe(rare(['+20 to Strength', '+12% to Fire Resistance']), three), 'the same mods not fractured are not');
  say((E.cannotBe(E.freshState('Gloves_str', 'Vaal Mitts', 82), three.concat(T.filter(t => t.fam === 'IncreaseSocketedGemLevel'))) || {}).side === 'suffix', 'four suffixes do not fit');
  say((E.cannotBe(E.freshState('Gloves_str', 'Vaal Mitts', 82), [three[0], three[0]]) || {}).pair, 'the same kind twice does not');
  console.log(bad ? bad + ' wrong' : 'every rare goal holds'); process.exit(bad ? 1 : 0);
})();
