// The odds of each good mod on its own (landOdds) against the engine's odds of a hit and against orbs used for real: node local/tools/known/test_odds.js
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const T1 = {}; for (const b of E.filterBases()) T1[b.slug] = b.t1[0];
const FEW = [['IncreasedLife', 8], ['FireResistance', 7]], FULL = [['IncreasedLife', 8], ['IncreasedMana', 9], ['FireResistance', 7], ['Intelligence', 8], ['ColdResistance', 7], null];
const names = [...E.OPS.keys()], bone = names.find(n => /Collarbone|Rib/.test(n) && E.OPS.get(n).kind === 'desecration_bone'), mark = names.find(n => E.OPS.get(n).kind === 'forgemark');
const CASES = [['white, transmute', 'normal', [], 'Orb of Transmutation'], ['magic, augment', 'magic', FEW.slice(0, 1), 'Orb of Augmentation'], ['magic, regal', 'magic', FEW, 'Regal Orb'], ['white, alchemy', 'normal', [], 'Orb of Alchemy'],
  ['exalt', 'rare', FEW, 'Exalted Orb'], ['perfect exalt', 'rare', FEW, 'Perfect Exalted Orb'], ['exalt, one side', 'rare', FEW, 'Exalted Orb', ['Omen of Dextral Exaltation']], ['exalt, two mods', 'rare', FEW, 'Exalted Orb', [C.DBL_OMEN]],
  ['chaos', 'rare', FULL, 'Chaos Orb'], ['chaos, whittling', 'rare', FULL, 'Chaos Orb', ['Omen of Whittling']], ['forgemark', 'rare', FULL, mark], ['bone, room', 'rare', FEW, bone], ['bone, full', 'rare', FULL, bone], ['bone, echoes', 'rare', FEW, bone, ['Omen of Abyssal Echoes']]];
let bad = 0; const near = (a, b, n) => Math.abs(a - b) < 4.5 * Math.sqrt(Math.max(b * (1 - b), 1e-4) / n) + 1e-9;
for (const slug of ['Rings', 'Amulets', 'Boots_int']) for (const [name, rarity, mods, op, omens = []] of CASES) {
  const why = [], st = E.freshState(slug, T1[slug], 82); st.rarity = rarity;
  for (const x of mods) { const m = x && E.G[slug].pools.normal.find(m => m.fam === x[0] && m.tier === Math.min(x[1], Math.max(...E.G[slug].pools.normal.filter(q => q.fam === x[0]).map(q => q.tier)))); if (m) st.mods.push({ m, fr: false, de: false }); }
  if (mods === FULL) for (const m of E.G[slug].pools.normal) { if (st.mods.length >= 6) break; const same = st.mods.filter(x => x.m.side === m.side).length; if (same < 3 && m.w > 0 && m.lvl < 20 && !st.mods.some(x => x.m.fams.some(f => m.fams.includes(f)))) st.mods.push({ m, fr: false, de: false }); }
  const o = E.OPS.get(op); if (!o || (o.slugs && !o.slugs.includes(slug))) { console.log('skip  ' + slug + ', ' + name + ': ' + op); continue; }
  const T = E.familyList(slug, 82, st.base).filter(f => !f.any).map(f => ({ side: f.side, ids: f.tiers.filter(t => t.tier <= 3).map(t => t.id) })).filter(g => g.ids.length), all = new Set(T.flatMap(g => g.ids));
  const act = { op, omens }; if (o.kind === 'forgemark') act.victimIdx = E.forgeBest(st, o.floor || 1, all, all).idx;
  const t0 = process.hrtime.bigint(), P = E.landOdds(st, act, T), ms = Number(process.hrtime.bigint() - t0) / 1e6, sum = P.reduce((a, b) => a + b, 0), hit = E.stepHitProb(st, op, omens, all, all), many = /bone|two|alchemy/.test(name);
  if (hit != null && (many ? sum < hit - 0.02 : Math.abs(sum - hit) > 1e-6)) why.push(`they add up to ${sum.toFixed(4)}, a hit is ${hit.toFixed(4)}`);
  // the same orb used 20000 times, for the five likeliest
  const top = P.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, 5);
  for (const [p, i] of top) { const rng = C.mulberry32(5 + i), g = T[i], want = o.kind === 'forgemark' ? all : new Set(g.ids), N = 20000; let k = 0; for (let n = 0; n < N; n++) { const r = E.applyOp(st, op, omens, rng, want); if (r.ok && r.state.mods.some(x => !st.mods.includes(x) && x.m.side === g.side && g.ids.includes(x.m.id))) k++; } if (!near(k / N, p, name.includes('alchemy') ? 4600 : N)) why.push(`${g.ids[0]}: ${p.toFixed(4)}, ${N} tries gave ${(k / N).toFixed(4)}`); }
  if (ms > 150) why.push('took ' + ms.toFixed(0) + ' ms');
  bad += !!why.length; console.log((why.length ? 'WRONG ' : 'ok    ') + `${slug}, ${name}: ${T.length} mods, sum ${sum.toFixed(3)}, hit ${hit == null ? '-' : hit.toFixed(3)}, ${ms.toFixed(0)} ms` + (why.length ? ': ' + why.join('; ') : ''));
}
process.exit(bad ? 1 : 0);
