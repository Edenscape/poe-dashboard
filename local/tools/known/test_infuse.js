// Vaal Infusers in Before you sell: node local/tools/known/test_infuse.js [--show]. A second, prices fixed.
// Held to: the odds the test they come from reported, the odds worked out against playing them, and which item gets which Infuser, or none.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(process.env.ENGINE || R + '/dashboard/craft_engine.js'), P = JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')), E = C.createEngine(D('cr_index'), P);
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const show = process.argv.includes('--show'); let bad = 0; const say = (ok, name, more) => { bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + name + (more && (!ok || show) ? ': ' + more : '')); };
Object.entries({ "Vaal Armourer's Infuser": 60, "Vaal Blacksmith's Infuser": 390, "Vaal Arcanist's Infuser": 1, 'Vaal Catalysing Infuser': 770 }).forEach(([n, v]) => E.setPrice(n, v));
const near = (a, b, d) => Math.abs(a - b) <= d, o0 = E.infuseOdds(0);
say(near(o0.open, 0.11, 0.005), 'from 20%, about 11% reach 30% and stay open (as reported)', JSON.stringify(o0));
{ const rnd = E.mulberry32(5), N = 200000; for (const past of [0, 3, 8]) { let u = 0, e = 0, f = 0, op = 0; for (let i = 0; i < N; i++) { let k = past, lock = false; while (k < 10 && !lock) { const c = 0.05 * k; k = Math.min(10, k + (rnd() < 0.2 ? 2 : 1)); u++; lock = rnd() < c; } e += k; f += k >= 10; op += k >= 10 && !lock; }
  const o = E.infuseOdds(past); say(near(u / N, o.uses, 0.02) && near(e / N, o.end, 0.02) && near(f / N, o.full, 0.005) && near(op / N, o.open, 0.005), 'played ' + N + ' times from ' + (20 + past) + '%: as worked out', JSON.stringify([u / N, e / N, f / N, op / N, o])); } }
const base = slug => [...E.G[slug].bases.keys()].pop(), text = (cls, slug, rar, lines, q, b) => ['Item Class: ' + cls, 'Rarity: ' + rar, ...(rar === 'Rare' ? ['Dread Loop'] : []), b || base(slug), '--------', ...(q ? [q, '--------'] : []), 'Item Level: 82', '--------', ...lines].join('\n');
const fin = t => { const i = E.parseItem(t); return i && i.base ? E.finish(t, i, [], null) : null; };
const LIFE = '+125 to maximum Life', FIRE = '+38% to Fire Resistance';
const CASES = [
  ['rare helmet, no quality yet: from 20 to 30', text('Helmets', 'Helmets', 'Rare', [LIFE, FIRE]), f => f && f.orb === "Vaal Armourer's Infuser" && f.from === 20 && f.max === 30 && !f.done],
  ['the same at 24%: from there', text('Helmets', 'Helmets', 'Rare', [LIFE, FIRE], 'Quality: +24% (augmented)'), f => f && f.from === 24 && f.max === 30 && f.uses < 4],
  ['the same at 30%: done', text('Helmets', 'Helmets', 'Rare', [LIFE, FIRE], 'Quality: +30% (augmented)'), f => f && f.done],
  ['magic helmet: not yet', text('Helmets', 'Helmets', 'Magic', [LIFE]), f => !f],
  ['ring with life: the Catalysing one', text('Rings', 'Rings', 'Rare', [LIFE, FIRE], null, 'Iron Ring'), f => f && f.orb === 'Vaal Catalysing Infuser' && f.max === 30],
  ['belt: none fits', text('Belts', 'Belts', 'Rare', [LIFE, FIRE]), f => !f],
  ['wand: only its granted skill, so none', text('Wands', 'Wands', 'Rare', ['80% increased Spell Damage']), f => !f],
  ['quarterstaff with physical damage: the Blacksmith one', text('Quarterstaves', 'Quarterstaves', 'Rare', ['140% increased Physical Damage'], null, 'Gothic Quarterstaff'), f => f && f.orb === "Vaal Blacksmith's Infuser"],
  ['quarterstaff without it: none', text('Quarterstaves', 'Quarterstaves', 'Rare', ['25% increased Attack Speed'], null, 'Gothic Quarterstaff'), f => !f],
  ['ring with a 40% maximum: up to 50', text('Rings', 'Rings', 'Rare', [LIFE, FIRE], null, 'Breach Ring'), f => f && f.max === 50 && f.raised && f.from === 40],
];
for (const [name, t, ok] of CASES) { let r = null, e = ''; try { r = fin(t); } catch (x) { e = x.message; } say(!!r && ok(r.infuse), name, e || (r ? JSON.stringify(r.infuse) : 'not read')); }
{ const r = fin(CASES[0][1]); say(r && near(r.infuse.cost, r.infuse.uses * 60, 0.01), 'the cost is the uses it takes'); }
{ const r = fin(CASES[0][1] + '\n--------\nCorrupted'); say(r && r.locked, 'a corrupted one is locked'); }
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
