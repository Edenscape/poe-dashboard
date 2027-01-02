#!/usr/bin/env node
/* high.js [--saved <folder>] [--only <kind>] [--check] [--goals]
   What goes well together, and how to make a high-end item of each kind: writes local/data/high.json, which build.py puts in dashboard/high.js.
   1. The rares worn by the top ten of every ascendancy, from poe2brain's published build index (as worn.py; no page is scraped). While this league has under 100 builds there it is last
      league's: a mod the item can no longer roll is left out.
   2. For every kind of item, which mods sit on one item more often than chance (with), and the sets of three or four that are really worn (sets). Builds count by how many play their
      ascendancy, as in worn_weight.py, but never under a quarter or over three.
   3. Each set at tier 2 or better, planned by the crafting engine at today's prices and then played until RUNS are finished: what is used at each stage, how many bases, the lucky and the
      unlucky cost. It takes about ten minutes. --check prints and writes nothing; --saved keeps the downloads in a folder and reads them from there the next time.
   4. goals: for the ready-made goals (readyGoals in craft_engine.js), the plain mods worn together on each type of item, three at a time (two on a weapon). --goals writes that part alone, in
      seconds, and leaves the sets and their prices as they are.
   docs/crafting.md, High-end items and Ready-made goals. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), { execFileSync } = require('child_process');
const R = path.join(__dirname, '../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8')), arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const C = require(R + '/dashboard/craft_engine.js'), PR = D('cr_prices'), E = C.createEngine(D('cr_index'), PR), RUNS = 300, ILVL = 82, TIER = 2, MIN = 100;
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const REL = 'https://github.com/lifan-builds/poe2brain/releases/download/build-index/', dir = arg('--saved') || fs.mkdtempSync(path.join(os.tmpdir(), 'high-'));
const get = n => { const p = path.join(dir, n); fs.mkdirSync(dir, { recursive: true }); if (!fs.existsSync(p)) execFileSync('curl', ['-fsSL', '-m', '120', '-o', p, REL + n]); return fs.readFileSync(p); };
const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, '&');
const dec = c => { const b = Buffer.from(c.trim().replace(/-/g, '+').replace(/_/g, '/'), 'base64'); return zlib.inflateSync(b).toString('utf8'); };
// ----- 1. every worn rare, read by the crafting engine
const man = JSON.parse(get('manifest.json')), slices = man.slices.filter(s => s.mode === 'sc_trade').sort((a, b) => (b.league === PR.league) - (a.league === PR.league)); let builds = []; const from = [];
for (const s of slices) { if (builds.length >= MIN) break; const L = JSON.parse(zlib.gunzipSync(get(s.asset))).builds.filter(b => b.pob_code); if (L.length) from.push(s.league + ' (' + L.length + ')'); builds = builds.concat(L); }
const PLAY = D('worn_counts').play || {}, nb = {}; for (const b of builds) nb[b.ascendancy_name] = (nb[b.ascendancy_name] || 0) + 1;
const weigh = a => (PLAY[a] ? Math.min(3, Math.max(0.25, PLAY[a] / 100 * builds.length / nb[a])) : 0.25);
const group = s => (/^Body/.test(s) ? 'Body_Armours' : (/^(Gloves|Boots|Helmets|Shields)/.exec(s) || [s])[0]), RES = 'AnyOf:FireResistance+ColdResistance+LightningResistance', ele = f => (/^(Fire|Cold|Lightning)Resistance$/.test(f) ? RES : f);
const items = {}; let read = 0;
for (const b of builds) {
  const x = dec(b.pob_code), all = {}, worn = []; for (const m of x.matchAll(/<Item id="(\d+)"[^>]*>([\s\S]*?)<\/Item>/g)) all[m[1]] = un(m[2]);
  const act = (/<Items [^>]*activeItemSet="(\d+)"/.exec(x) || [0, '1'])[1], set = new RegExp('<ItemSet [^>]*id="' + act + '"[^>]*>([\\s\\S]*?)</ItemSet>').exec(x);
  for (const t of (set ? set[1] : '').match(/<Slot [^>]*>/g) || []) { const i = /itemId="(\d+)"/.exec(t); if (i && all[i[1]] && !/Swap/.test(t)) worn.push(all[i[1]]); }
  for (const t of worn) {
    if (!/Rarity: RARE/.test(t) || !/Implicits:/.test(t)) continue; const L = t.split('\n').map(l => l.trim()).filter(l => l && l[0] !== '<'), im = L.findIndex(l => /^Implicits:/.test(l)), lvl = (L.find(l => /^Item Level/.test(l)) || '').replace(/\D/g, '') || '82';
    const mods = L.slice(im + 1 + +L[im].split(':')[1]).filter(l => !/^(Corrupted|Twice Corrupted|Sanctified|Mirrored|Grants Skill)/.test(l) && !/\{(rune|enchant)\}/.test(l)).map(l => l.replace(/\{[^}]*\}/g, ''));
    let i; try { i = E.parseItem(['Rarity: Rare', L[1], L[2], '--------', 'Item Level: ' + lvl, '--------', ...mods].join('\n')); } catch (e) { i = null; } if (!i || !i.slug) continue; read++;
    const g = group(i.slug); (items[g] = items[g] || []).push({ slug: i.slug, a: b.ascendancy_name, w: weigh(b.ascendancy_name), s: new Set(i.mods.filter(q => q.m && q.m.fam !== '__unknown').map(q => ele(q.m.fam))) });
  }
}
console.log(builds.length, 'builds,', read, 'rares:', Object.entries(items).map(([k, L]) => k + ' ' + L.length).join(', '));
// ----- 4. for the ready-made goals: { F: the mods, K: { type or kind: { n: items read, L: [mods by their place in F, then items with all, ascendancies, share in percent, times as often as chance] } } }, the most worn first
const WEAPON = /^(Wands|Staves|Sceptres|Foci|Bows|Spears|Quarterstaves|Crossbows|.*(Maces|Swords|Axes)|Daggers|Claws|Flails|Talismans|Quivers)$/;
const ARMOUR = /^(Body_Armours|Helmets|Gloves|Boots|Shields)$/;   // where too few of a type were read, types with energy shield stand in for each other, and so do those without
function goalSets(items) {
  const by = {}, G = {}; for (const [g, T] of Object.entries(items)) { if (/^(Time-Lost_)?(Sapphire|Emerald|Ruby|Diamond)$/.test(g)) continue; for (const t of T) for (const k of new Set([ARMOUR.test(g) ? g + (/int/.test(t.slug) ? ':es' : ':not') : g, t.slug])) (by[k] = by[k] || []).push(t); }
  for (const [k, T] of Object.entries(by)) {
    if (T.length < 12) continue; const W = T.reduce((s, t) => s + t.w, 0), can = new Set(), n = {}, w = {}, size = WEAPON.test(k) ? 2 : 3, L = [];
    for (const s of new Set(T.map(t => t.slug))) for (const f of E.familyList(s, ILVL)) if (!f.essOnly && !f.desecOnly) can.add(f.fam);   // only what an orb can put on
    for (const t of T) for (const f of t.s) if (can.has(f)) { n[f] = (n[f] || 0) + 1; w[f] = (w[f] || 0) + t.w; }
    const F = Object.keys(n).filter(f => n[f] >= 5), add = (S, at, H) => {
      if (S.length === size) { const q = H.reduce((s, t) => s + t.w, 0) / W; L.push([S, H.length, new Set(H.map(t => t.a)).size, Math.round(100 * q), +(q / S.reduce((p, f) => p * w[f] / W, 1)).toFixed(1)]); return; }
      for (let i = at; i < F.length; i++) { const h = H.filter(t => t.s.has(F[i])); if (h.length >= 5 && new Set(h.map(t => t.a)).size >= 3) add(S.concat(F[i]), i + 1, h); }
    };
    add([], 0, T); if (L.length) G[k] = { n: T.length, L: L.filter(x => x[3] >= 3).sort((a, b) => b[3] - a[3] || b[1] - a[1]).slice(0, 60) };
  }
  const names = [...new Set(Object.values(G).flatMap(g => g.L.flatMap(x => x[0])))]; for (const g of Object.values(G)) g.L = g.L.map(x => x[0].map(f => names.indexOf(f)).concat(x.slice(1)));
  return { F: names, K: G };
}
if (process.argv.includes('--goals')) {
  const H = D('high'); H.goals = goalSets(items); H.goalsAt = new Date().toISOString().slice(0, 10); const t = JSON.stringify(H); if (!process.argv.includes('--check')) fs.writeFileSync(R + '/local/data/high.json', t);
  console.log('goals for', Object.entries(H.goals.K).map(([k, g]) => k + ' ' + g.L.length).join(', ') + ';', JSON.stringify(H.goals).length, 'bytes'); process.exit(0);
}
// ----- 2. what sits together
const BASE = { Rings: 'Prismatic Ring', Amulets: 'Stellar Amulet', Belts: 'Heavy Belt', Wands: 'Twisted Wand', Staves: 'Permafrost Staff', Quivers: 'Visceral Quiver' };   // as SHOP_BASE in craft_app.js
const baseOf = slug => { const A = [...E.G[slug].bases.values()].filter(b => !b.tags.includes('not_for_sale') && !/^Rune(forged|mastered) /.test(b.n) && (b.dl || 0) <= ILVL); return A.find(b => b.n === BASE[slug]) || A.find(b => E.baseInfo(slug, b.n).tier === 1) || A.sort((a, b) => (b.dl || 0) - (a.dl || 0))[0]; };
const out = { at: new Date().toISOString().slice(0, 10), league: PR.league, from: from.join(' and '), kinds: {}, sets: [] }, todo = [];
for (const [g, T] of Object.entries(items)) {   // no jewels: this league no longer has a third of the mods on them
  if (T.length < 16 || /^(Time-Lost_)?(Sapphire|Emerald|Ruby|Diamond)$/.test(g)) continue; const W = T.reduce((s, t) => s + t.w, 0), slugs = {}; for (const t of T) slugs[t.slug] = (slugs[t.slug] || 0) + t.w; const slug = Object.keys(slugs).sort((a, b) => slugs[b] - slugs[a])[0], base = baseOf(slug); if (!base) continue;
  const FL = new Map(E.familyList(slug, ILVL, base).map(f => [f.fam, f])), can = new Set(); for (const s in slugs) for (const f of baseOf(s) ? E.familyList(s, ILVL, baseOf(s)) : []) if (!/effect of Socketed Augment/i.test(f.tiers[0].txt) || !E.oneSocket({ slug: s })) can.add(f.fam);   // no longer rolls: left out
  const n = {}, w = {}; for (const t of T) for (const f of t.s) if (can.has(f)) { n[f] = (n[f] || 0) + 1; w[f] = (w[f] || 0) + t.w; }
  const F = Object.keys(n).filter(f => n[f] >= Math.max(5, 0.03 * T.length)).sort((a, b) => w[b] - w[a]), have = S => { const L = T.filter(t => S.every(f => t.s.has(f))); return { L, n: L.length, w: L.reduce((s, t) => s + t.w, 0), a: new Set(L.map(t => t.a)).size }; };
  // with: for each mod, the ones that come with it more often than on the kind as a whole: [mod, its share beside this one in percent, how many times the usual]
  const K = { n: T.length, with: {} };
  for (const f of F) { const h = have([f]); if (h.n < 8) continue; const L = F.filter(x => x !== f).map(x => { const c = h.L.filter(t => t.s.has(x)), p = c.reduce((s, t) => s + t.w, 0) / h.w; return [x, Math.round(100 * p), +(p / (w[x] / W)).toFixed(1), c.length]; }).filter(x => x[3] >= 5 && x[1] >= 15 && x[2] >= 1.2).sort((a, b) => b[1] * Math.sqrt(b[2]) - a[1] * Math.sqrt(a[2])).slice(0, 5).map(x => x.slice(0, 3)); if (L.length) K.with[f] = L; }
  if (Object.keys(K.with).length) out.kinds[g] = K;
  // sets: from every mod outward, always the one that most often comes along, up to four (three on a weapon), as long as enough people of three ascendancies wear the lot
  const max = WEAPON.test(g) ? 3 : 4, room = { prefix: base.mp != null ? base.mp : 3, suffix: base.ms != null ? base.ms : 3 }, found = [], fits = (S, f) => { const L = S.concat(f).map(x => FL.get(x)); return L.every(Boolean) && L.filter(x => x.essOnly).length < 2 && L.filter(x => x.desecOnly).length < 2 && ['prefix', 'suffix'].every(sd => L.filter(x => x.side === sd).length <= room[sd]); };
  for (const seed of F) {
    if (!FL.has(seed)) continue; let S = [seed], h = have(S);
    while (S.length < max) { let top = null; for (const f of F) if (!S.includes(f) && fits(S, f)) { const q = have(S.concat(f)), p = q.w / h.w, k = p / (w[f] / W); if (q.n >= Math.max(5, 0.03 * T.length) && q.a >= 3 && p >= 0.25 && k >= 0.95 && (!top || p * k ** 0.7 > top.v)) top = { f, q, v: p * k ** 0.7 }; } if (!top || (S.length >= 3 && top.q.w < (/_(str|dex|int)/.test(slug) ? 0.25 : 0.4) * h.w)) break; S.push(top.f); h = top.q; }   // a fourth mod only when enough of the three are worn with it
    if (S.length >= 3 && !found.some(o => o.S.filter(f => S.includes(f)).length >= Math.min(o.S.length, S.length) - (S.length > 3 ? 1 : 0))) found.push({ S, h });
  }
  found.sort((a, b) => b.h.w * b.S.length - a.h.w * a.S.length).slice(0, g === 'Rings' ? 5 : g === 'Amulets' ? 4 : 3).forEach(o => todo.push({ g, slug, base: base.n, S: o.S, share: Math.round(100 * o.h.w / W), n: o.h.n, asc: o.h.a }));
}
// ----- 3. how to make each
const low = (slug, t) => { const L = [...t.ids].flatMap(id => E.G[slug].byId.get(id) || []).filter(m => !m.boss || true).sort((a, b) => b.tier - a.tier), m = L[0]; return String(m ? m.txt : '').replace(/\((-?[\d.]+)[-\u2013](-?[\d.]+)\)/g, '$1').replace(/\s*[\n;]\s*/g, ', '); };
const only = arg('--only');
for (const o of todo) {
  if (only && o.g !== only) continue; const T = o.S.map(f => E.resolveTarget(o.slug, f, TIER)), s0 = E.freshState(o.slug, o.base, ILVL), t0 = Date.now(), res = E.planAll(s0, T, { budgetDiv: 5000, capDiv: 5000, currentValueDiv: 0, hassleDiv: 0.1, n1: 80, n2: 1200, adaptive: true, rankBy: 'fit' }), r = res.ranked[0];
  const name = T.map((t, i) => (o.S[i] === RES ? low(o.slug, E.resolveTarget(o.slug, 'FireResistance', TIER)).replace('Fire', 'Fire, Cold or Lightning') : low(o.slug, t)));
  if (!r || !(r.A0.p > 0)) { console.log('no way', o.slug, name.join(' | ')); continue; }
  const rng = C.mulberry32(11), st = {}, costs = []; let bases = 0, run = 0, n0 = 0;
  while (costs.length < RUNS && bases < 60000) {
    bases++; n0++; let s = s0, at = 'w', won = false;
    for (let k = 0; k < 5000; k++) {
      if (E.allSatisfied(s, T)) { won = true; break; }
      const on = T.filter(t => E.targetSatisfied(s, t)).length; at = s.rarity === 'rare' ? String(on) : 'w'; const a = E.policy(r.p, res.ctx, s); if (!a) break;
      const c = E.opCost(a.op, a.omens) || 0, S = st[at] = st[at] || { c: 0, n: 0, o: {}, q: 0 }, key = [a.op].concat((a.omens || []).filter(x => !/^0 /.test(x))).join('|'), O = S.o[key] = S.o[key] || { n: 0, h: 0 }; run += c; S.c += c; S.n++; O.n++;
      const q = E.applyOp(s, a.op, a.omens, rng, res.ctx.fx && a.k !== 'flux' && E.fluxOpen(s, res.ctx.fx) ? res.ctx.wantF : res.ctx.want, a.k); if (!q.ok) break;   // a set route whose next orb no longer fits: another base, as simulate has it
      if (T.filter(t => E.targetSatisfied(q.state, t)).length > on) O.h++; s = q.state;
    }
    if (won) { costs.push(run); run = 0; } else if (st[at]) st[at].q++;
  }
  const N = costs.length; if (!N) continue; costs.sort((a, b) => a - b); const at = p => +(costs[Math.min(N - 1, Math.floor(p * N))] / E.DIV).toFixed(2);
  const steps = ['w', '0', '1', '2', '3', '4'].filter(k => st[k]).map(k => { const S = st[k]; return { on: k, div: +(S.c / N / E.DIV).toFixed(2), quit: +(S.q / bases * 100).toFixed(0), use: Object.entries(S.o).sort((a, b) => b[1].n - a[1].n).filter(([, x], i) => i < 4 && x.n >= 0.08 * S.n).map(([key, x]) => [key, +(x.n / N).toFixed(x.n / N < 10 ? 1 : 0), Math.round(100 * x.h / x.n)]) }; });
  out.sets.push({ g: o.g, slug: o.slug, base: o.base, fams: o.S.map((f, i) => [f, Math.min(TIER, Math.max(1, ...[...T[i].ids].flatMap(id => E.G[o.slug].byId.get(id) || []).map(m => m.tier)))]), text: name, share: o.share, n: o.n, asc: o.asc, bases: Math.round(bases / N), mean: +(costs.reduce((a, b) => a + b, 0) / N / E.DIV).toFixed(2), cost: [at(0.2), at(0.5), at(0.8)], how: r.p.smart ? 'adapt' : 'set', runs: N, steps });
  const z = out.sets[out.sets.length - 1]; console.log(`${o.slug} ${o.base}, ${o.share}% (${o.n}, ${o.asc} asc): ${name.join(' | ')}\n   ${z.mean} div (${z.cost.join(' / ')}), ${z.bases} bases, plan said ${(r.comb.expected / E.DIV).toFixed(1)}; ${((Date.now() - t0) / 1000).toFixed(0)} s; ${z.how}`);
}
out.goals = goalSets(items); out.goalsAt = out.at;
if (!process.argv.includes('--check')) { fs.writeFileSync(R + '/local/data/high.json', JSON.stringify(out)); console.log('high.json', JSON.stringify(out).length, 'bytes,', out.sets.length, 'sets,', Object.keys(out.kinds).length, 'kinds'); }
