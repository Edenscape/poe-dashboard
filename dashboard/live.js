/* ===================== live.js: figures that move without a new analysis (loaded last) =====================
Added 23 Dec 2026. The analysis measures what each part of the build is worth on its own (detail.live, see live.py in the
analysis kit); this file multiplies those parts together. Real changes (config, upgrades ticked off, buffs) move the
headline cards. Things you only try out (the Try changes tab, and Try changes on the tree) move the bar under the tabs. */

/* ---------- 1. reading an item copied from the game ---------- */
const LV_N = '([+-]?\\d+(?:\\.\\d+)?)';
const lvRe = (s) => new RegExp('^' + s.replace(/#/g, LV_N) + '$', 'i');
const LV_ELE = ['fire', 'cold', 'lightning'];
const LV_LINES = [
  ['#% to (Fire|Cold|Lightning|Chaos) Resistance', (m) => ({ [m[2].toLowerCase()]: +m[1] })],
  ['#% to all Elemental Resistances', (m) => ({ fire: +m[1], cold: +m[1], lightning: +m[1] })],
  ['#% to (Fire|Cold|Lightning) and (Fire|Cold|Lightning|Chaos) Resistances?', (m) => ({ [m[2].toLowerCase()]: +m[1], [m[3].toLowerCase()]: +m[1] })],
  ['#% to all Maximum Elemental Resistances', (m) => ({ maxres: +m[1] })], ['#% to Maximum Chaos Resistance', (m) => ({ maxchaos: +m[1] })],
  ['# to maximum Life', (m) => ({ life: +m[1] })], ['#% (increased|reduced) maximum Life', (m) => ({ lifep: lvSign(m) })],
  ['# to maximum Mana', (m) => ({ mana: +m[1] })],
  ['# to maximum Energy Shield', (m) => ({ es: +m[1] }), 'def'], ['#% (increased|reduced) (?:maximum )?Energy Shield', (m) => ({ esp: lvSign(m) }), 'def'],
  ['# to Armour', (m) => ({ arm: +m[1] }), 'def'], ['#% (increased|reduced) Armour', (m) => ({ armp: lvSign(m) }), 'def'],
  ['# to Evasion Rating', (m) => ({ eva: +m[1] }), 'def'], ['#% (increased|reduced) Evasion Rating', (m) => ({ evap: lvSign(m) }), 'def'],
  ['#% (increased|reduced) Armour and Evasion(?: Rating)?', (m) => ({ armp: lvSign(m), evap: lvSign(m) }), 'def'], ['#% (increased|reduced) Armour and Energy Shield', (m) => ({ armp: lvSign(m), esp: lvSign(m) }), 'def'],
  ['#% (increased|reduced) Evasion and Energy Shield', (m) => ({ evap: lvSign(m), esp: lvSign(m) }), 'def'], ['#% (increased|reduced) Armour, Evasion and Energy Shield', (m) => ({ armp: lvSign(m), evap: lvSign(m), esp: lvSign(m) }), 'def'],
  ['# to (Strength|Dexterity|Intelligence)', (m) => ({ [m[2].slice(0, 3).toLowerCase()]: +m[1] })], ['# to all Attributes', (m) => ({ str: +m[1], dex: +m[1], int: +m[1] })],
  ['# to (Strength|Dexterity|Intelligence) and (Strength|Dexterity|Intelligence)', (m) => ({ [m[2].slice(0, 3).toLowerCase()]: +m[1], [m[3].slice(0, 3).toLowerCase()]: +m[1] })],
  ['# to Spirit', (m) => ({ spirit: +m[1] })],
  ['#% (increased|reduced) Attack Speed', (m) => ({ as: lvSign(m) }), 'wpn'], ['#% (increased|reduced) Skill Speed', (m) => ({ ss: lvSign(m) })],
  ['Adds # to # (Physical|Fire|Cold|Lightning|Chaos) Damage(?: to Attacks)?', (m) => ({ [{ physical: 'phys', fire: 'pfire', cold: 'pcold', lightning: 'plight', chaos: 'pchaos' }[m[3].toLowerCase()]]: (+m[1] + +m[2]) / 2 }), 'wphys'],
  ['#% (increased|reduced) Physical Damage', (m) => ({ physp: lvSign(m) }), 'wpn'], ['#% (increased|reduced) Attack Damage', (m) => ({ atk: lvSign(m) })], ['#% (increased|reduced) Damage', (m) => ({ dmg: lvSign(m) })],
  ['#% (increased|reduced) Melee Damage', (m) => ({ melee: lvSign(m) })], ['#% (increased|reduced) Elemental Damage with Attacks', (m) => ({ eleatk: lvSign(m) })], ['#% (increased|reduced) Attack Damage while Surrounded', (m) => ({ surr: lvSign(m) })],
  ['#% to Critical Hit Chance', () => ({}), 'wpn'], ['#% (increased|reduced) Critical Hit Chance', (m) => ({ crit: lvSign(m) }), 'wpn'], ['#% (increased|reduced) Critical Damage Bonus', (m) => ({ critd: lvSign(m) })], ['#% to Critical Damage Bonus', (m) => ({ critd2: +m[1] })],
  ['# to Accuracy Rating', (m) => ({ acc: +m[1] })], ['#% (increased|reduced) Accuracy Rating', (m) => ({ accp: lvSign(m) })],
  ['# to Level of all Melee Skills?(?: Gems)?', (m) => ({ mlvl: +m[1] })], ['# to Level of all Attack Skills?(?: Gems)?', (m) => ({ alvl: +m[1] })], ['# to Level of all Skills?(?: Gems)?', (m) => ({ slvl: +m[1] })],
  ['# to Level of all Spell Skills?(?: Gems)?', (m) => ({ splvl: +m[1] })], ['# to Level of all Projectile Skills?(?: Gems)?', (m) => ({ prlvl: +m[1] })], ['# to Level of all Minion Skills?(?: Gems)?', (m) => ({ minlvl: +m[1] })],
  ['#% (increased|reduced) Cast Speed', (m) => ({ cs: lvSign(m) })], ['#% (increased|reduced) Spell Damage', (m) => ({ spell: lvSign(m) })],
  ['# to Level of all Physical Skill Gems', (m) => ({ plvl: +m[1] })], ['# to Level of all Strike Skill Gems', (m) => ({ stlvl: +m[1] })],
  ['Gain #% of Damage as Extra (Physical|Fire|Cold|Lightning|Chaos) Damage', (m) => ({ ['g' + { physical: 'phys', fire: 'fire', cold: 'cold', lightning: 'light', chaos: 'chaos' }[m[2].toLowerCase()]]: +m[1] })],
  ['Gain #% of Damage as Extra Damage of all Elements', (m) => ({ gfire: +m[1], gcold: +m[1], glight: +m[1] })],
  ['#% of Armour also applies to Elemental Damage', (m) => ({ armele: +m[1] })], ['#% of Damage is taken from Mana before Life', (m) => ({ mom: +m[1] })], ['# to Maximum Rage', (m) => ({ rage: +m[1] })],
].map(([s, f, tag]) => ({ re: lvRe(s), f, tag }));
function lvSign(m) { return m[2].toLowerCase() === 'reduced' ? -m[1] : +m[1]; }
const LV_INFO = [[/^([+-]?\d+)% (increased|reduced) Movement Speed$/i, 'movement speed'], [/^([+-]?\d+)% (increased|reduced) Rarity of Items found$/i, 'item rarity']];
// adds up a list of lines. kind: 'def' = armour, evasion and shield are the item's own; 'wpn' = damage, speed and crit are the weapon's own
function lvSum(lines, kind) {
  const tot = {}, un = [], info = {};
  (lines || []).forEach((l0) => {
    const l = String(l0).replace(/^Bonded: /i, '').trim();
    for (const L of LV_LINES) {
      const m = L.re.exec(l); if (!m) continue;
      if (kind && L.tag === kind) return;
      if (kind === 'wpn' && L.tag === 'wphys' && /physical/i.test(m[3]) && !/to Attacks$/i.test(l)) return;
      const add = L.f(m); Object.keys(add).forEach((k) => { tot[k] = (tot[k] || 0) + add[k]; });
      return;
    }
    for (const [re, k] of LV_INFO) { const m = re.exec(l); if (m) { info[k] = (info[k] || 0) + (/reduced/i.test(m[2]) ? -m[1] : +m[1]); return; } }
    if (!/^(Grants Skill|Has \d|Allocates)/i.test(l)) un.push(l0); else un.push(l0);
  });
  return { tot, un, info };
}
const LV_CLASS = { rings: 'Ring', amulets: 'Amulet', belts: 'Belt', 'body armours': 'Body Armour', helmets: 'Helmet', gloves: 'Gloves', boots: 'Boots', 'one hand swords': 'One Hand Sword', 'two hand swords': 'Two Hand Sword', 'one hand maces': 'One Hand Mace', 'two hand maces': 'Two Hand Mace',
  'one hand axes': 'One Hand Axe', 'two hand axes': 'Two Hand Axe', bows: 'Bow', crossbows: 'Crossbow', spears: 'Spear', flails: 'Flail', daggers: 'Dagger', claws: 'Claw', wands: 'Wand', sceptres: 'Sceptre', staves: 'Staff', quarterstaves: 'Warstaff', talismans: 'Talisman', shields: 'Shield', bucklers: 'Buckler', foci: 'Focus', quivers: 'Quiver' };
const LV_DEF = { 'Body Armour': 1, Helmet: 1, Gloves: 1, Boots: 1, Shield: 1, Buckler: 1, Focus: 1 };
function lvParse(text) {
  const t = String(text || '').replace(/\r/g, '').replace(/[\u2013\u2212]/g, '-');
  const cm = /^Item Class:\s*(.+)$/mi.exec(t), rm = /^Rarity:\s*(\w+)/mi.exec(t);
  if (!cm && !rm) return { err: 'That does not look like an item. In the game, hover it and press Ctrl+C, then paste it here.' };
  const type = cm ? LV_CLASS[cm[1].trim().toLowerCase()] || null : null;
  if (cm && !type) return { err: 'This works for gear, not for \u201c' + cm[1].trim() + '\u201d.' };
  const num = (k) => { const m = new RegExp('^' + k + ':\\s*([\\d.,]+)', 'mi').exec(t); return m ? Number(m[1].replace(/,/g, '')) : 0; };
  const all = t.split('\n').map((l) => l.trim());
  const at = all.findIndex((l) => /^Rarity:/i.test(l)), end = all.indexOf('--------', at + 1), head = all.slice(at + 1, end > 0 ? end : at + 3).filter(Boolean);
  const lines = [], runes = [];
  all.slice(end > 0 ? end : 0).forEach((l) => {
    if (!l || /^-+$/.test(l) || /^\{.*\}$/.test(l) || /^\(.*\)$/.test(l)) return;
    if (/^(Item Class|Rarity|Item Level|Requires?|Requirements|Level|Str|Dex|Int|Sockets|Quality|Armour|Evasion(?: Rating)?|Energy Shield|Runic Ward|Block chance|Physical Damage|Fire Damage|Cold Damage|Lightning Damage|Elemental Damage|Chaos Damage|Critical Hit Chance|Attacks per Second|Weapon Range|Spirit|Charm Slots|Note|Price)\b[^:]*:/i.test(l)) return;
    if (/^(Corrupted|Unidentified|Mirrored|Sanctified|Twice Corrupted|Place into|Shift click|Can only be)/i.test(l)) return;
    const rune = /\((rune|bonded)\)/i.test(l);
    const s = l.replace(/\s*\((?:implicit|rune|bonded|enchant|crafted|fractured|desecrated|augmented)\)/gi, '').replace(/(\d)\(-?[\d.]+-(?:-?[\d.]+)\)/g, '$1').replace(/\s+\u2014.*$/, '').trim();
    if (!/\d/.test(s) && !/^[A-Z]/.test(s)) return;
    (rune ? runes : lines).push(s);
  });
  const pm = /^Physical Damage:\s*([\d,]+)-([\d,]+)/mi.exec(t), am = /^Attacks per Second:\s*([\d.]+)/mi.exec(t), xm = /^Critical Hit Chance:\s*([\d.]+)/mi.exec(t);
  const d = { type, rarity: rm ? rm[1] : '', name: head[0] || 'Pasted item', base: head[1] || '', lines, runes, arm: num('Armour'), eva: num('Evasion Rating') || num('Evasion'), es: num('Energy Shield') };
  if (am) d.wpn = { phys: pm ? (Number(pm[1].replace(/,/g, '')) + Number(pm[2].replace(/,/g, ''))) / 2 : 0, aps: Number(am[1]), crit: xm ? Number(xm[1]) : 0 };
  if (!type && d.wpn) d.type = 'Weapon';
  return d;
}

/* ---------- 2. the maths ---------- */
// a measured curve [[amount, dps, ehp, phys], ...] in hundredths of a percent, read at any amount (0 changes nothing)
function lvCurve(pts, v, zero) {
  const z = zero || 0, P = (pts || []).map((p) => [p[0]].concat(p.slice(1).map((x) => 1 + x / 1e4)));
  if (!P.length || v === z) return [1, 1, 1];
  if (!P.some((p) => p[0] === z)) P.push([z, 1, 1, 1]);
  P.sort((a, b) => a[0] - b[0]);
  if (v < z && P[0][0] === z && zero == null) return lvCurve(pts, -v).map((x) => Math.max(0.02, 2 - x)); // only measured as a gain: losing it is the reverse
  let i = P.findIndex((p) => p[0] >= v);
  if (i === 0) i = 1; if (i < 0) i = P.length - 1;
  const a = P[i - 1], b = P[i], f = (v - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((k) => Math.max(0.02, a[k] + (b[k] - a[k]) * f));
}
const lvMul = (a, b) => a.map((x, i) => x * b[i]);
const lvOf = (r) => (r ? r.map((x) => 1 + x / 1e4) : [1, 1, 1]);
// what putting `it` in `slot` changes, stat by stat
function lvItemDelta(L, slot, it, sameRunes) {
  const cur = L.items[slot] || { lines: [] }, kind = cur.wpn || it.wpn ? 'wpn' : LV_DEF[it.type || cur.type] ? 'def' : null;
  const cr = cur.runes || [], nr = it.runes.length ? it.runes : sameRunes ? cr : [];
  const A = lvSum(gmShown(slot, cur.lines || []).concat(cr), kind), N = lvSum(it.lines.concat(nr), kind), D = {};
  Object.keys(Object.assign({}, A.tot, N.tot)).forEach((k) => { const v = (N.tot[k] || 0) - (A.tot[k] || 0); if (Math.abs(v) > 1e-9) D[k] = v; });
  if (kind === 'def') ['arm', 'eva', 'es'].forEach((k) => { const v = (it[k] || 0) - (cur[k] || 0); if (v) D[k] = (D[k] || 0) + v; });
  const inf = {}; Object.keys(Object.assign({}, A.info, N.info)).forEach((k) => { const v = (N.info[k] || 0) - (A.info[k] || 0); if (v) inf[k] = v; });
  // lines with no stat of their own: the same line on both cancels out; one you would lose counts what it was measured at.
  // An anoint can be put on the new amulet, so it is taken as kept.
  const lost = A.un.filter((l) => N.un.indexOf(l) < 0), anoint = lost.filter((l) => /^Allocates /i.test(l) && !N.un.some((x) => /^Allocates /i.test(x))), gone = lost.filter((l) => anoint.indexOf(l) < 0), x = cur.x || {};
  return { D, info: inf, un: N.un.filter((l) => A.un.indexOf(l) < 0), lost: gone.filter((l) => !x[l]), gone: gone.filter((l) => x[l]).map((l) => [l, x[l]]), anoint, wpn: it.wpn && cur.wpn ? { slot, from: cur.wpn, to: it.wpn } : null, cur };
}
function lvStart(rows) {
  // the tree as a graph, and which class start this build grows from
  if (lvStart.c && lvStart.c.rows === rows) return lvStart.c;
  const by = new Map(), adj = new Map(), G = { rows, by, adj, start: null };
  rows.forEach((r) => { if (Number(r.asc) !== 1) by.set(Number(r.id), r); });
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
  by.forEach((r, id) => String(r.links == null ? '' : r.links).split(',').forEach((s) => { const b = Number(s); if (s && by.has(b)) { link(id, b); link(b, id); } }));
  // the saved map has one link the game does not, and lacks the class starts' links (checked against PoB's tree, 23 Dec 2026)
  [[37084, 58815]].forEach(([p, q]) => [[p, q], [q, p]].forEach(([u, v]) => { const l = adj.get(u); if (l && l.indexOf(v) >= 0) l.splice(l.indexOf(v), 1); }));
  [[50084, 61525], [50986, 59779], [44871, 54447], [3936, 47175], [13828, 50459], [50459, 56651], [44683, 52980], [38646, 47175], [4739, 54447], [10364, 44683], [13855, 61525]].forEach(([p, q]) => { if (by.has(p) && by.has(q) && (adj.get(p) || []).indexOf(q) < 0) { link(p, q); link(q, p); } });
  let best = 0; by.forEach((r, id) => { if (String(r.kind) !== 'Class start') return; const n = (adj.get(id) || []).filter((x) => by.get(x).taken).length; if (n > best) { best = n; G.start = id; } });
  G.core = new Set(); G.sets = new Map(); G.asc = new Set(rows.filter((r) => Number(r.asc) === 1 && r.taken).map((r) => Number(r.id)));
  by.forEach((r, id) => { if (r.taken === 'core') G.core.add(id); else if (r.taken) G.sets.set(id, String(r.taken)); });
  lvStart.c = G; return G;
}
window.treeGraph = lvStart;
// passives marked on the tree since the analysis: what they do to its figures, from what each was measured at on its own
function lvMarks(L, rows) {
  if (!L || !rows) return [1, 1, 1];
  if (lvMarks.rows === rows && lvMarks.L === L) return lvMarks.r;
  const S = lvEmpty(); rows.forEach((r) => { if (Number(r.asc) === 1) return; if (r.taken && !r.an) S.add.add(Number(r.id)); else if (r.an && !r.taken) S.drop.add(Number(r.id)); });
  let r = [1, 1, 1]; if (S.add.size || S.drop.size) { const c = lvStart.c; r = lvEval(L, S, rows.map((x) => Object.assign({}, x, { taken: x.an }))).r; lvStart.c = c; }
  lvMarks.rows = rows; lvMarks.L = L; lvMarks.r = r; return r;
}
function lvReach(G, have) {
  const seen = new Set([G.start]), q = [G.start];
  for (let i = 0; i < q.length; i++) (G.adj.get(q[i]) || []).forEach((n) => { if (have.has(n) && !seen.has(n) && lockOpen(n, (i) => have.has(i) || G.asc.has(i))) { seen.add(n); q.push(n); } });
  return seen;
}
// everything that falls off when a passive is dropped, itself included
function lvGroup(G, id) {
  G.grp = G.grp || new Map(); if (G.grp.has(id)) return G.grp.get(id);
  const all = new Set(Array.from(G.core).concat(Array.from(G.sets.keys()))), was = lvReach(G, all); all.delete(id);
  const now = lvReach(G, all), out = new Set([id]); was.forEach((n) => { if (n !== G.start && n !== id && !now.has(n)) out.add(n); });
  G.grp.set(id, out); return out;
}
function lvEmpty() { return { ups: new Set(), add: new Set(), drop: new Set(), gems: {}, items: {}, buffs: {}, situ: new Set() }; }
function lvClone(S) { return { ups: new Set(S.ups), add: new Set(S.add), drop: new Set(S.drop), gems: Object.assign({}, S.gems), items: Object.assign({}, S.items), buffs: Object.assign({}, S.buffs), situ: new Set(S.situ) }; }
// turning an upgrade row on also turns off whatever it cannot sit beside
function lvUp(L, S, rank, on) {
  const u = L.ups[rank]; if (!u) return;
  if (!on) { S.ups.delete(rank); (u.add || []).forEach((n) => S.add.delete(n)); (u.drop || []).forEach((n) => S.drop.delete(n)); if (u.situ) S.situ.delete(u.situ); return; }
  Array.from(S.ups).forEach((r) => { const o = L.ups[r]; if (!o || r === rank) return; if ((u.slot && o.slot === u.slot) || (u.gem && o.gem && (o.gem[0] === u.gem[0] || o.gem[1] === u.gem[1])) || (u.add && o.add && u.add.some((n) => o.add.indexOf(n) >= 0))) lvUp(L, S, r, false); });
  if (u.slot) delete S.items[u.slot];
  if (u.gem) delete S.gems[u.gem[0]];
  S.ups.add(rank); (u.add || []).forEach((n) => S.add.add(n)); (u.drop || []).forEach((n) => S.drop.add(n)); if (u.situ) S.situ.add(u.situ);
}
function lvEval(L, S, rows) {
  let r = [1, 1, 1], n = 0; const warn = [], tot = {}, info = {};
  const use = (x) => { r = lvMul(r, x); n += 1; };
  const left = new Set(S.add);
  S.ups.forEach((k) => { const u = L.ups[k]; if (!u || u.situ) return;
    if (u.add) { if (!u.add.every((i) => S.add.has(i)) || !(u.drop || []).every((i) => S.drop.has(i))) return; u.add.forEach((i) => left.delete(i)); }
    if ((u.slot && S.items[u.slot]) || (u.gem && S.gems[u.gem[0]])) return;
    use(lvOf(u.with && S.ups.has(String(u.with[0])) ? u.with.slice(1) : u.r)); });   // with: what it does once the step it relies on is in
  let far = 0;
  const G = rows ? lvStart(rows) : null;
  left.forEach((i) => { const e = L.add && L.add[i]; if (e) use(lvOf(e)); else if (G && L.reach && lvDist(G, L, i) > L.reach) far += 1; });
  if (far) warn.push(far + ' passive' + (far === 1 ? ' is' : 's are') + ' too far away to have been measured, so ' + (far === 1 ? 'it is' : 'they are') + ' left out');
  // dropped passives: each was measured with everything hanging off it, so use the biggest groups that cover the lot
  if (S.drop.size && G) {
    const d = new Set(S.drop); Array.from(L.ups ? S.ups : []).forEach((k) => ((L.ups[k] || {}).drop || []).forEach((i) => d.delete(i)));
    Array.from(d).map((i) => [i, lvGroup(G, i)]).sort((a, b) => b[1].size - a[1].size).forEach(([i, g]) => { if (!d.has(i)) return; g.forEach((x) => d.delete(x)); const e = L.drop && L.drop[i]; if (e) use(lvOf(e)); });
  }
  Object.keys(S.gems).forEach((i) => { const v = (L.gems.r[S.gems[i]] || [])[i]; if (v != null) use([1 + v / 1e4, 1, 1]); });
  Object.keys(S.items).forEach((slot) => {
    const X = lvItemDelta(L, slot, S.items[slot].it, S.items[slot].runes); Object.keys(X.D).forEach((k) => { tot[k] = (tot[k] || 0) + X.D[k]; }); Object.keys(X.info).forEach((k) => { info[k] = (info[k] || 0) + X.info[k]; });
    X.gone.forEach((g) => { r = lvMul(r, lvOf(g[1])); });
    const W = L.weapons && L.weapons[slot];
    if (X.wpn && W) ['phys', 'aps', 'crit'].forEach((k) => use(lvCurve(W[k], X.wpn.to[k], X.wpn.from[k])));
    n += 1;
  });
  Object.keys(tot).forEach((k) => { if (L.stats[k]) r = lvMul(r, lvCurve(L.stats[k], tot[k])); });
  let sp = 0; Object.keys(S.buffs).forEach((b) => { const x = L.buffs[b]; if (!x || S.buffs[b] === x.on) return; use(lvOf(x.r)); sp += S.buffs[b] ? x.spirit : -x.spirit; });
  S.situ.forEach((id) => { const x = (L.situ || []).find((y) => y.id === id); if (x) use(lvOf(x.r)); });
  // what must still hold: resistances, attributes, Spirit, points
  LV_ELE.concat('chaos').forEach((k) => { const v = (L.res[k] || 0) + (tot[k] || 0); if (tot[k] < 0 && v < 75) warn.push(k.charAt(0).toUpperCase() + k.slice(1) + ' resistance ' + (k === 'chaos' ? 'drops to ' : 'falls below 75%: ') + Math.round(v) + '%'); });
  const ck = rowsOf('c_checks') || []; [['str', 'Strength'], ['dex', 'Dexterity'], ['int', 'Intelligence']].forEach(([k, nm]) => { const c = ck.find((x) => x.check === nm); if (tot[k] < 0 && c && c.target && c.value + tot[k] < c.target) warn.push(nm + ' short by ' + Math.ceil(c.target - c.value - tot[k])); });
  const spare = L.spirit[1] + (tot.spirit || 0) - L.spirit[0] - sp; if ((tot.spirit || sp) && spare < 0) warn.push('Spirit short by ' + -spare);
  const pts = S.add.size - Array.from(S.drop).filter((i) => !G || G.core.has(i)).length;
  if (pts > L.points) warn.push('needs ' + pts + ' passive points, and you have ' + L.points + ' left before level 100');
  return { r, n, warn, tot, info, pts };
}
function lvDist(G, L, id) {
  if (!G.dist) { G.dist = new Map(); const q = Array.from(G.core); q.forEach((i) => G.dist.set(i, 0)); for (let i = 0; i < q.length; i++) (G.adj.get(q[i]) || []).forEach((m) => { if (!G.dist.has(m) && lockOpen(m, (n) => G.core.has(n) || G.asc.has(n))) { G.dist.set(m, G.dist.get(q[i]) + 1); q.push(m); } }); }
  const d = G.dist.has(id) ? G.dist.get(id) : 99; return L.add && L.add[id] ? Math.min(d, L.reach) : d;   // measured, so it is not too far
}

/* ---------- 3. what is real and what is only being tried ---------- */
// A save that merges leaves what an older analysis said about the same row number: a gear row with that one's passives, a passive with a slot. A row says itself
// what it is, so what does not belong to it is dropped here (29 Dec 2026)
const LV_OK = new WeakMap();
function lvOwn(L, rows) {
  if (LV_OK.has(L)) return LV_OK.get(L);
  const by = new Map((rows || []).map((d) => [String(d.rank), d])), ups = {}; let odd = 0;
  Object.keys(L.ups || {}).forEach((k) => {
    const u = L.ups[k], d = by.get(k), N = d && d.nodes; if (!d || !u) return; const o = Object.assign({}, u);
    if (u.add && !(N && (N.add || []).length) && d.cost !== 'Points') { delete o.add; delete o.drop; odd++; }
    if (u.slot && d.cost === 'Points') { delete o.slot; odd++; }
    ups[k] = o;
  });
  const r = odd ? Object.assign({}, L, { ups }) : L; LV_OK.set(L, r); LV_OK.set(r, r); return r;
}
function lvData(uploads, maindoc) { const C = whatifOf(uploads || rowsOf('uploads') || [], maindoc || rowsOf('maindoc') || []); const L = C.a && C.a.detail && C.a.detail.live; return L && L.v === 1 ? lvOwn(L, C.a.detail.upgrades) : null; }
function lvReal(L) {
  const S = lvEmpty(); if (!L) return S;
  ((rowsOf('c_upgrades')) || []).slice().sort((a, b) => a.rank - b.rank).forEach((d) => { if (L.ups[d.rank] && (isDone(d) || (typeof isGot === 'function' && isGot(d)))) lvUp(L, S, String(d.rank), true); });
  const off = buffsOff(currentCharDoc()); Object.keys(L.buffs || {}).forEach((b) => { const on = off.indexOf(b) < 0; if (on !== L.buffs[b].on) S.buffs[b] = on; });
  return S;
}
const LVT = { key: '', S: null, item: null };
function lvKey() { const a = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []); return charKey() + ':' + ((a.a && a.a.done_at) || ''); }
function lvTrial(L) { const k = lvKey(); if (LVT.key !== k) { LVT.key = k; LVT.S = null; LVT.item = null; } return LVT.S || lvReal(L); }
function lvEdit(fn) {
  const L = lvData(); if (!L) return;
  const S = lvClone(lvTrial(L)); fn(S, L); LVT.S = S; LVT.ver = (LVT.ver || 0) + 1;
  lvDrawTry();
}
function lvDrawTry() { ['try_bar', 'try_ups', 'try_item', 'try_gems', 'try_buffs', 'try_tree', 'try_treemsg', 'tree_map'].forEach((n) => dash.draw(n)); }
function lvReset() { LVT.S = null; LVT.ver = (LVT.ver || 0) + 1; lvDrawTry(); }
const lvRows = () => rowsOf('c_treemap') || null;
// the biggest physical hit the rest of the page shows (against a boss), not the sheet's
function physNow(q) { const p = (rowsOf('c_defence') || []).find((d) => d.type === 'Physical'), v = p && Number(p.max_boss); return v > 0 ? v * q : 0; }
function lvNow(L) {
  // the figures everything is compared with: the analysis, your config, and the upgrades you ticked off
  const s = scenarioOf(rowsOf('uploads') || [], rowsOf('maindoc') || [], cfgPending()), on = s.mode === 'exact' || s.mode === 'estimate', w = s.was, z = s.now;
  const b = { dps: (on && z.boss != null ? z.boss : w.boss) || L.base.dps, ehp: (on && z.boss_ehp != null ? z.boss_ehp : w.boss_ehp) || L.base.ehp, phys: physNow(on && z.phys != null && w.phys ? z.phys / w.phys : 1) || (on && z.phys != null ? z.phys : w.phys) || L.base.phys, sheet: on ? z.sheet : w.sheet };
  const R = lvMul(lvEval(L, lvReal(L), lvRows()).r, lvMarks(L, lvRows()));
  return { dps: b.dps * R[0], ehp: b.ehp * R[1], phys: b.phys * R[2], sheet: b.sheet == null ? null : b.sheet * R[0], R };
}
function lvNames(L, S, base) {
  // what is being tried, as removable chips
  const out = [], up = (rowsOf('c_upgrades') || []), nm = (id) => { const r = lvRows() && lvStart(lvRows()).by.get(id); return (r && r.name) || 'passive'; };
  const nodes = new Set(S.add), upN = (k) => { const d = up.find((x) => String(x.rank) === k); return d ? String(d.upgrade).split(/\s*[(:]/)[0] : 'Upgrade ' + k; };
  S.ups.forEach((k) => { ((L.ups[k] || {}).add || []).forEach((i) => nodes.delete(i)); if (!base.ups.has(k)) out.push([upN(k), (T) => lvUp(L, T, k, false)]); });
  base.ups.forEach((k) => { if (!S.ups.has(k)) out.push(['without ' + upN(k), (T) => lvUp(L, T, k, true)]); });
  Object.keys(S.items).forEach((s) => out.push([S.items[s].it.name + ' in ' + s, (T) => { delete T.items[s]; }]));
  Object.keys(S.gems).forEach((i) => out.push([S.gems[i] + ' for ' + L.gems.now[i], (T) => { delete T.gems[i]; }]));
  Object.keys(S.buffs).forEach((b) => { if (S.buffs[b] !== base.buffs[b]) out.push([b + (S.buffs[b] ? ' on' : ' off'), (T) => { if (b in base.buffs) T.buffs[b] = base.buffs[b]; else delete T.buffs[b]; }]); });
  S.situ.forEach((id) => { if (base.situ.has(id) || Array.from(S.ups).some((k) => (L.ups[k] || {}).situ === id)) return; const x = L.situ.find((y) => y.id === id); out.push([x ? x.name : id, (T) => { T.situ.delete(id); }]); });
  const a = Array.from(nodes).filter((i) => !base.add.has(i)), d = Array.from(S.drop).filter((i) => !base.drop.has(i));
  if (a.length) { const big = a.filter((i) => { const r = lvRows() && lvStart(lvRows()).by.get(i); return r && r.kind !== 'Normal'; }); out.push(['take ' + (big.length ? big.slice(0, 2).map(nm).join(', ') + (big.length > 2 ? ' and more' : '') + ' (' + a.length + ')' : a.length + ' passive' + (a.length === 1 ? '' : 's')), (T) => a.forEach((i) => T.add.delete(i))]); }
  if (d.length) out.push(['drop ' + d.length + ' passive' + (d.length === 1 ? '' : 's'), (T) => d.forEach((i) => T.drop.delete(i))]);
  return out;
}
dash.draw('try_bar', (el) => {
  el.replaceChildren();
  const L = lvData(); if (!L) return;
  const key = lvKey(); if (LVT.key !== key) lvTrial(L);
  const S = LVT.S; if (!S) return;
  const base = lvReal(L), names = lvNames(L, S, base); if (!names.length) return;
  const B = lvNow(L), e = lvEval(L, S, lvRows()), q = e.r.map((x, i) => x / B.R[i]);
  const top = make('div', 'tb-top'); top.append(make('b', 'tb-h', 'Trying out'));
  [['Boss DPS', B.dps * q[0], q[0]], ['EHP', B.ehp * q[1], q[1]], ['Physical max hit', B.phys * q[2], q[2]]].forEach(([n, v, f]) => {
    const c = make('span', 'tb-fig'), p = Math.round((f - 1) * 1000) / 10; c.append(make('i', null, n), make('b', null, (names.length > 1 || S.drop.size ? '\u2248\u2009' : '') + fmtInt(v)), make('small', p > 0 ? 'cl-up' : p < 0 ? 'cl-down' : '', p ? signPct(p) : 'no change')); top.append(c);
  });
  if (S.add.size || S.drop.size) top.append(make('span', 'tb-pts' + (e.pts > L.points ? ' tb-bad' : ''), e.pts + ' of ' + L.points + ' points'));
  const rs = make('button', 'pg-btn tb-reset', 'Reset'); rs.type = 'button'; rs.addEventListener('click', lvReset); top.append(rs);
  const chips = make('div', 'tb-chips');
  names.forEach(([t, undo]) => { const b = make('button', 'tb-chip', t); b.type = 'button'; b.setAttribute('aria-label', 'Undo: ' + t); b.append(make('i', null, '\u00d7')); b.addEventListener('click', () => lvEdit(undo)); chips.append(b); });
  el.append(top, chips);
  if (e.warn.length) el.append(make('p', 'tb-warn', e.warn.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' \u00b7 ')));
});

/* ---------- 4. the Try changes tab ---------- */
const lvNone = (el) => { el.append(make('p', 'pg-note', 'Tap Analyse once and this will work. Analyses from before 23 December did not measure it.')); };
const lvGain = (r) => [r[0] ? signPct(r[0] / 100) + ' DPS' : '', r[1] ? signPct(r[1] / 100) + ' EHP' : ''].filter(Boolean).join(', ') || 'no measured change';
function lvSwitch(on, title, sub, gain, fn, art) {
  const l = make('label', 'try-row'), i = make('input'); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', () => fn(i.checked));
  const t = make('span', 'try-t', title); if (sub) t.append(make('small', null, sub)); l.append(i, art || make('span'), t, make('span', 'try-g', gain)); return l;
}
/* ---------- breakpoints: where a little more of a stat does more than usual, or stops doing anything ---------- */
// Built from what the analysis already measured (live.py): skill-level steps, the resistance caps, one more maximum resistance,
// and the caps it looks for (Accuracy once every hit lands, crit chance at 100%). Nothing here is estimated: a line shows only
// when its gain was measured on this build.
const BK_LVL = [['slvl', 'all skills'], ['splvl', 'Spell skills'], ['prlvl', 'Projectile skills'], ['minlvl', 'Minion skills'], ['mlvl', 'Melee skills'], ['alvl', 'Attack skills'], ['plvl', 'Physical skills'], ['stlvl', 'Strike skills']];
function bkRows(L) {
  const rows = [], pct = (m) => Math.round((m - 1) * 1e4), has = (pts, v) => (pts || []).some((p) => p[0] >= v);
  // skill levels: kinds that measure the same are one line
  const seen = {};
  BK_LVL.forEach(([k, name]) => {
    const pts = L.stats && L.stats[k]; if (!has(pts, 1)) return;
    const g1 = pct(lvCurve(pts, 1)[0]), g2 = has(pts, 2) ? pct(lvCurve(pts, 2)[0]) : null; if (g1 <= 0) return;
    const id = g1 + ':' + g2; if (seen[id]) { seen[id].names.push(name); return; }
    rows.push(seen[id] = { kind: 'step', names: [name], sort: g1, r: [g1, 0], more: g2 != null && g2 > g1 ? 'Two levels: ' + signPct(g2 / 100) + ' DPS.' : '' });
  });
  rows.forEach((r) => {
    const all = r.names.indexOf('all skills') >= 0, rest = r.names.filter((n) => n !== 'all skills').map((n) => n.replace(' skills', ''));
    r.title = all ? '+1 level of your main skill' : '+1 level of ' + r.names.join(' or ');
    r.sub = [all ? 'From \u201cto Level of all ' + (rest.length ? rest.join(', ') + ' or all' : '') + ' Skills\u201d on an amulet, a weapon or a corruption.' : 'On an amulet, a weapon or a corruption.', r.more].filter(Boolean).join(' ').replace('all  Skills', 'all Skills');
  });
  // resistances under their cap
  const ck = rowsOf('c_checks') || [];
  [['fire', 'Fire'], ['cold', 'Cold'], ['lightning', 'Lightning'], ['chaos', 'Chaos']].forEach(([k, name]) => {
    const c = ck.find((x) => x.check === name + ' resistance'), now = L.res && L.res[k], cap = c && typeof c.target === 'number' ? c.target : 75;
    if (typeof now !== 'number' || now >= cap) return;
    const pts = L.stats && L.stats[k], short = Math.round(cap - now), top = Math.max(0, ...(pts || []).map((p) => p[0]));
    if (!top) return;
    const part = Math.min(short, top), e = pct(lvCurve(pts, part)[1]); if (e <= 0) return;
    rows.push({ kind: 'cap', title: name + ' resistance is ' + Math.round(now) + '%: the cap is ' + cap + '%', sub: part < short ? 'The gain is for the first ' + part + '% of the ' + short + '% you are short. The rest adds more.' : 'The gain is for the ' + short + '% you are short. Past the cap, more only covers curses and exposure.', r: [0, e], sort: e });
  });
  // one more maximum resistance: worth something only once the resistance itself is capped
  [['maxres', '+1% to all maximum elemental resistances'], ['maxchaos', '+1% to maximum Chaos resistance']].forEach(([k, title]) => {
    const pts = L.stats && L.stats[k]; if (!has(pts, 1)) return;
    const e = pct(lvCurve(pts, 1)[1]); if (e > 0) rows.push({ kind: 'step', title, sub: 'Every point of maximum resistance cuts the hits of that kind you take.', r: [0, e], sort: e });
  });
  // caps the analysis looked for
  const C = L.caps || {};
  if (C.acc && C.acc.need > 0) rows.push({ kind: 'cap', title: 'Accuracy: about ' + fmtInt(C.acc.need) + ' more and it stops missing', sub: 'More Accuracy than that adds nothing.', r: [C.acc.r[0], 0], sort: C.acc.r[0] });
  if (C.crit && C.crit.need > 0) rows.push({ kind: 'cap', title: 'Critical hit chance: about ' + fmtInt(C.crit.need) + '% more increased chance reaches the cap', sub: 'Past that, only Critical Damage Bonus adds anything.', r: [C.crit.r[0], 0], sort: C.crit.r[0] });
  if (C.crit && C.crit.need === 0) rows.push({ kind: 'done', title: 'Critical hit chance is at 100%', sub: 'More chance adds nothing: look for Critical Damage Bonus.', r: [0, 0], sort: -1 });
  return rows.sort((a, b) => b.sort - a.sort);
}
// for the name of the closed section (guide.js): the one that is worth most, or null when nothing was measured
window.breakTop = () => { const L = lvData(), r = L && bkRows(L)[0]; return !L ? null : r && r.kind !== 'done' ? r.title.replace(/ is \d+%: the cap is \d+%$/, ' to its cap') + ', ' + lvGain(r.r) : ''; };
try { window.ovShow(); } catch (e) { /* guide.js is not there */ }
dash.draw('breaks', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  const rows = bkRows(L);
  if (!rows.length) el.append(make('p', 'pg-note', 'Nothing measured on this build is short of a cap, and no skill-level step gains anything.'));
  rows.forEach((r) => {
    const d = make('div', 'bk-row'), t = make('span', 'try-t', r.title); if (r.sub) t.append(make('small', null, r.sub));
    const g = make('span', 'try-g', r.kind === 'done' ? 'reached' : lvGain(r.r)); if (r.kind !== 'done') g.classList.add('cl-up');
    d.append(make('span', 'bk-k', r.kind === 'step' ? 'Step' : r.kind === 'cap' ? 'Cap' : 'Cap'), t, g); el.append(d);
  });
  if (!L.caps) el.append(make('p', 'pg-note', 'Accuracy and critical hit caps show after the next analysis.'));
});
dash.draw('try_ups', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  const S = lvTrial(L), base = lvReal(L), rows = (rowsOf('c_upgrades') || []).filter((d) => L.ups[d.rank]).sort((a, b) => a.rank - b.rank);
  if (!rows.length) { el.append(make('p', 'pg-note', 'No measured upgrades in this analysis.')); return; }
  const put = (box, d) => { const k = String(d.rank); box.append(lvSwitch(S.ups.has(k), d.upgrade, [d.slot, d.cost === 'Skip' ? 'option' : '', base.ups.has(k) ? 'ticked off, so it already counts' : ''].filter(Boolean).join(' \u00b7 '), lvGain(L.ups[k].r), (on) => lvEdit((T) => lvUp(L, T, k, on)), rowPic(d))); };
  // the plan's steps in its order, then every other idea, closed: it stays open once opened, or while one of them is on
  const no = (d) => Number(stepNo(d)) || 0, plan = rows.filter(no).sort((a, b) => no(a) - no(b)), rest = rows.filter((d) => !no(d)); plan.forEach((d) => put(el, d));
  if (!rest.length) return;
  const f = make('details', 'nj-fold'); f.append(make('summary', 'nj-fold-sum', rest.length + (plan.length ? ' more ideas, not in your plan' : ' ideas'))); f.open = LVT.more === true || !plan.length || rest.some((d) => S.ups.has(String(d.rank)) && !base.ups.has(String(d.rank))); f.addEventListener('toggle', () => { LVT.more = f.open; });
  rest.forEach((d) => put(f, d)); el.append(f);
});
dash.draw('try_item', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  lvTrial(L); const I = LVT.item; if (!I) return;
  if (I.err) { el.append(make('p', 'pg-err', I.err)); return; }
  const fit = Object.keys(L.items).filter((s) => L.items[s].type === I.type), wp = I.wpn && !fit.length ? Object.keys(L.weapons || {}) : [], slots = (fit.length ? fit : wp).filter((s) => !I.wpn || (L.weapons && L.weapons[s]));
  if (!slots.length) { el.append(make('p', 'pg-err', I.wpn ? 'Only the weapons you fight with can be compared, and this type fits none of them.' : 'You have nothing in that slot to compare it with.')); return; }
  const B = lvNow(L), S0 = lvTrial(L);
  const res = slots.map((s) => { const T = lvClone(S0); delete T.items[s]; const b0 = lvEval(L, T, lvRows()); // against the item you wear, also after trying this one on
    Array.from(T.ups).forEach((k) => { if ((L.ups[k] || {}).slot === s) T.ups.delete(k); }); T.items[s] = { it: I, runes: LVT.runes !== false }; const e = lvEval(L, T, lvRows()); return { s, q: e.r.map((x, i) => x / b0.r[i]), warn: e.warn.filter((w) => b0.warn.indexOf(w) < 0), X: lvItemDelta(L, s, I, LVT.runes !== false) }; });
  el.append(make('p', 'try-iname', I.name + (I.base && I.base !== I.name ? ', ' + I.base : '')));
  res.forEach((R) => {
    const c = make('div', 'try-cmp'), d = R.q[0] - 1, h = R.q[1] - 1, eps = 0.002;
    const v = R.warn.length ? ['Breaks something', 'bad'] : d > -eps && h > -eps && (d > eps || h > eps) ? ['Upgrade', 'good'] : d < eps && h < eps && (d < -eps || h < -eps) ? ['Worse', 'bad'] : Math.abs(d) <= eps && Math.abs(h) <= eps ? ['About the same', ''] : ['Trade-off', 'mid'];
    const hd = make('div', 'try-ch'); hd.append(make('b', null, R.s), make('span', null, 'instead of ' + (R.X.cur.name || 'nothing')), make('em', 'try-v try-v-' + v[1], v[0])); c.append(hd);
    const f = make('div', 'try-figs'); [['Boss DPS', B.dps, R.q[0]], ['EHP', B.ehp, R.q[1]], ['Physical max hit', B.phys, R.q[2]]].forEach(([n, x, q]) => { const p = Math.round((q - 1) * 1000) / 10, g = make('span', 'tb-fig'); g.append(make('i', null, n), make('b', p > 0 ? 'cl-up' : p < 0 ? 'cl-down' : '', p ? signPct(p) : '0%'), make('small', null, '\u2248\u2009' + fmtInt(x * q))); f.append(g); }); c.append(f);
    if (R.warn.length) c.append(make('p', 'tb-warn', R.warn.join(' \u00b7 ')));
    const w = Object.keys(R.X.info).map((k) => signPct(R.X.info[k]).replace('.0', '') + ' ' + k); if (R.X.D.mana) w.push((R.X.D.mana > 0 ? '+' : '') + Math.round(R.X.D.mana) + ' Mana'); if (w.length) c.append(make('p', 'pg-note', 'Also ' + w.join(', ') + '.'));
    if (I.wpn && I.type !== R.X.cur.type) c.append(make('p', 'tb-warn', 'A different weapon type: passives and skills that need your ' + String(R.X.cur.type).toLowerCase() + ' would stop, and that is not counted.'));
    if (R.X.un.length) c.append(make('p', 'pg-note', 'Not scored: ' + R.X.un.join('; ')));
    if (R.X.gone.length) c.append(make('p', 'pg-note', 'Counts losing: ' + R.X.gone.map((g) => g[0] + ' (' + lvGain(g[1]) + ')').join('; ')));
    if (R.X.anoint.length) c.append(make('p', 'pg-note', 'Assumes you put the same anoint on the new one: ' + R.X.anoint[0].replace(/^Allocates /i, '') + '.'));
    if (R.X.lost.length) c.append(make('p', 'pg-note', 'You would also lose, not scored: ' + R.X.lost.join('; ')));
    const b = make('button', 'pg-btn', 'Try it on'); b.type = 'button'; b.addEventListener('click', () => lvEdit((T) => { Array.from(T.ups).forEach((k) => { if ((L.ups[k] || {}).slot === R.s) T.ups.delete(k); }); T.items[R.s] = { it: I, runes: LVT.runes !== false }; })); c.append(b);
    el.append(c);
  });
  if (!I.runes.length && slots.some((s) => (L.items[s].runes || []).length)) { const l = make('label', 'cfg-all'), i = make('input'); i.type = 'checkbox'; i.checked = LVT.runes !== false; i.addEventListener('change', () => { LVT.runes = i.checked; dash.draw('try_item'); }); l.append(i, ' Count your current runes on it too'); el.append(l); }
});
document.querySelectorAll('#try-paste').forEach((t) => t.addEventListener('input', () => { lvTrial(lvData()); LVT.item = t.value.trim() ? lvParse(t.value) : null; dash.draw('try_item'); }));
document.querySelectorAll('#try-clear').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('#try-paste').forEach((t) => { t.value = ''; }); LVT.item = null; dash.draw('try_item'); }));
dash.draw('try_gems', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  const g = L.gems, S = lvTrial(L); if (!Object.keys(g.r).length) return lvNone(el);
  const div = {}; (rowsOf('lineage_prices') || []).forEach((r) => { div[r.name] = r.div; });
  const eff = g.now.map((n, i) => S.gems[i] || (Array.from(S.ups).map((k) => L.ups[k]).find((u) => u && u.gem && u.gem[0] === i) || { gem: [i, n] }).gem[1]), fam = (n) => g.fam[n] || n;
  g.now.forEach((n, i) => {
    const row = make('div', 'try-gem'), s = make('select', 'dash-select'); s.setAttribute('aria-label', 'Support in place of ' + n);
    s.append(new Option(n + ' (yours)', ''));
    const others = eff.filter((x, j) => j !== i).map(fam), none = g.none[i];
    const list = Object.keys(g.r).filter((x) => g.r[x][i] != null && x !== n).sort((a, b) => g.r[b][i] - g.r[a][i]);
    const grp = [['Measured', (x) => g.r[x][i] !== none], ['PoB cannot score these', (x) => g.r[x][i] === none]];
    grp.forEach(([t, f]) => { const og = document.createElement('optgroup'); og.label = t; list.filter(f).forEach((x) => { const o = new Option(x + '  ' + (t === 'Measured' ? signPct(g.r[x][i] / 100) : '') + (div[x] != null && !noTrade() && g.lin.indexOf(x) >= 0 ? '  \u00b7 ' + (div[x] < 1 ? '<1' : Math.round(div[x])) + ' div' : ''), x); if (others.indexOf(fam(x)) >= 0) o.disabled = true; og.append(o); }); if (og.children.length) s.append(og); });
    s.value = eff[i] === n ? '' : eff[i];
    s.addEventListener('change', () => lvEdit((T) => { Array.from(T.ups).forEach((k) => { const u = L.ups[k]; if (u && u.gem && u.gem[0] === i) T.ups.delete(k); }); if (s.value) T.gems[i] = s.value; else delete T.gems[i]; }));
    const v = eff[i] === n ? null : (g.r[eff[i]] || [])[i];
    row.append(pic(eff[i], 'px-round', 'gem', 'gem'), s, make('span', 'try-g' + (v > 0 ? ' cl-up' : v < 0 ? ' cl-down' : ''), v == null ? '' : v === none ? 'not scored' : signPct(v / 100) + ' DPS')); el.append(row);
  });
});
dash.draw('try_buffs', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  const S = lvTrial(L), sp = make('p', 'pg-note'); let used = L.spirit[0];
  Object.keys(L.buffs || {}).forEach((b) => { const x = L.buffs[b], on = b in S.buffs ? S.buffs[b] : x.on; if (on !== x.on) used += on ? x.spirit : -x.spirit;
    const zero = !x.r.some(Boolean); el.append(lvSwitch(on, b, x.spirit + ' Spirit', (x.on ? 'off: ' : 'on: ') + (zero ? 'PoB shows no change' : lvGain(x.r)), (v) => lvEdit((T) => { T.buffs[b] = v; }), pic(b, null, 'spirit', 'gem'))); });
  sp.textContent = 'Spirit: ' + used + ' of ' + L.spirit[1] + '.' + ((L.buffs || {})['War Banner'] && !bannerUp() ? ' War Banner\u2019s damage only counts once planted, which is a setting on the Config tab.' : ''); el.append(sp);
  (L.situ || []).forEach((x) => el.append(lvSwitch(S.situ.has(x.id), x.name, x.sub, lvGain(x.r), (v) => lvEdit((T) => { if (v) T.situ.add(x.id); else T.situ.delete(x.id); Array.from(T.ups).forEach((k) => { if ((L.ups[k] || {}).situ === x.id && !v) T.ups.delete(k); }); }), pic(picIn(x.name) || x.name, null, slotSym(x.sub + ' ' + x.name)))));
});
dash.draw('try_tree', (el) => {
  el.replaceChildren(); const L = lvData(); if (!L) return lvNone(el);
  if (!L.add) { el.append(make('p', 'pg-note', 'This analysis did not measure passives.')); return; }
  const S = lvTrial(L), rows = lvRows(); if (!rows) return; const G = lvStart(rows);
  const e = lvEval(L, S, rows); el.append(make('p', 'pg-note', S.add.size || S.drop.size ? 'Taking ' + S.add.size + ', dropping ' + S.drop.size + ': ' + e.pts + ' of the ' + L.points + ' points left before level 100.' : 'Nothing changed yet. You have ' + L.points + ' point' + (L.points === 1 ? '' : 's') + ' left before level 100.'));
  const big = (set) => Array.from(set).map((i) => G.by.get(i)).filter((r) => r && r.kind !== 'Normal').map((r) => r.name);
  const a = big(S.add), d = big(S.drop); if (a.length) el.append(make('p', null, 'Take: ' + a.join(', '))); if (d.length) el.append(make('p', null, 'Drop: ' + d.join(', ')));
});
document.querySelectorAll('#try-go-tree').forEach((b) => b.addEventListener('click', () => { selectTab('tree'); document.querySelectorAll('[data-tmplan="try"]').forEach((x) => x.click()); document.querySelectorAll('#sec-treemap').forEach((s) => s.scrollIntoView({ block: 'start' })); }));

/* ---------- 5. Try changes on the tree: tap to take or drop ---------- */
let lvTreeMsg = '';
window.liveTree = (rows) => {
  const L = lvData(); if (!L) return rows;
  const S = lvTrial(L), k = [LVT.key, LVT.ver || 0, S.add.size, S.drop.size].join('|'), c = window.liveTree.c;
  if (c && c.k === k && c.rows === rows) return c.out;
  const out = S.add.size || S.drop.size ? rows.map((r) => { const id = Number(r.id); return S.add.has(id) ? Object.assign({}, r, { taken: 'add' }) : S.drop.has(id) ? Object.assign({}, r, { taken: 'drop' }) : r; }) : rows;
  window.liveTree.c = { k, rows, out }; return out;
};
window.liveNode = (id, asc) => {
  const L = lvData(), rows = lvRows(); if (!L || !rows) return;
  const G = lvStart(rows), r = G.by.get(id); lvTreeMsg = '';
  if (asc || !r) lvTreeMsg = 'Ascendancy passives cannot be tried here.';
  else if (!L.add) lvTreeMsg = 'This analysis did not measure passives. Tap Analyse to include them.';
  else if (r.kind === 'Class start') return;
  else if (G.sets.has(id)) lvTreeMsg = (r.name || 'That passive') + ' belongs to one weapon set. Only core passives can be tried.';
  else lvEdit((S) => {
    if (S.drop.has(id)) { // put it back, with whatever leads to it
      const have = new Set(Array.from(G.core).filter((i) => !S.drop.has(i)).concat(Array.from(S.add), Array.from(G.sets.keys()).filter((i) => !S.drop.has(i))));
      const path = lvPath(G, have, id, (n) => S.drop.has(n)); (path.length ? path : [id]).forEach((i) => S.drop.delete(i));
      Array.from(S.drop).forEach((i) => { if (G.sets.has(i)) { const h = new Set(Array.from(G.core).filter((j) => !S.drop.has(j)).concat(Array.from(G.sets.keys()))); if (lvReach(G, h).has(i)) S.drop.delete(i); } });
    } else if (G.core.has(id)) { const g = lvGroup(G, id); g.forEach((i) => { S.drop.add(i); }); lvPrune(G, S); lvTreeMsg = g.size > 1 ? (r.name || 'That passive') + ' takes ' + (g.size - 1) + ' more with it.' : ''; }
    else if (S.add.has(id)) { S.add.delete(id); lvPrune(G, S); }
    else {
      const core = new Set(Array.from(G.core).filter((i) => !S.drop.has(i))), have = new Set(Array.from(core).concat(Array.from(S.add))), nm = r.name || 'that passive', path = lvWay(G, have, id);
      if (!path.length) { lvTreeMsg = lockNeeds(id) ? nm + ' stays locked until you have ' + lvLockWord(G, id) + '.' : 'No path to ' + nm + ' from your core passives.'; return; }
      path.forEach((i) => { if (S.drop.has(i)) S.drop.delete(i); else S.add.add(i); });
      if (lockNeeds(id)) {   // it is open now: the small passives that only led to the ones it needs can go
        const w = lvWay(G, core, id) && G.way, full = () => new Set(Array.from(core).concat(Array.from(S.add))), was = w ? w.temp.filter((i) => S.add.has(i)) : [], out = [];
        was.forEach((i) => { const h = full(), a = lvReach(G, h); h.delete(i); const b = lvReach(G, h); if (Array.from(a).every((n) => n === i || was.indexOf(n) >= 0 || b.has(n))) { S.add.delete(i); out.push(i); } }); lvPrune(G, S);
        lvTreeMsg = out.length ? nm + ' is the path now, so ' + lockNames(out, G.by) + ' can be refunded: taken out of the count.' : (nm + ' opens with ' + lvLockWord(G, id) + '. ' + lvWayWord(G, w)).trim();
      }
    }
    Array.from(S.ups).forEach((k) => { const u = L.ups[k]; if (u && u.add && !u.add.every((i) => S.add.has(i))) S.ups.delete(k); });
  });
  dash.draw('try_treemsg');
};
function lvPath(G, have, id, ok) {
  const prev = new Map(), q = []; have.forEach((i) => { if (!G.sets.has(i)) { prev.set(i, null); q.push(i); } });
  for (let k = 0; k < q.length && !prev.has(id); k++) (G.adj.get(q[k]) || []).forEach((n) => { if (!prev.has(n) && ok(n) && lockOpen(n, (i) => have.has(i) || G.asc.has(i))) { prev.set(n, q[k]); q.push(n); } });
  const out = []; if (!prev.has(id)) return out; for (let c = id; c != null && !have.has(c); c = prev.get(c)) out.push(c); return out;
}
// the passives to end up with for one you want: a locked one brings what opens it, and G.way says what to refund on the way
function lvWay(G, have, id) {
  const ok = (n) => !G.sets.has(n) && String(G.by.get(n).kind) !== 'Class start'; G.way = null;
  if (lockOpen(id, (i) => have.has(i) || G.asc.has(i))) return lvPath(G, have, id, ok);
  G.way = lockPlan(G.adj, have, id, ok, G.asc); return G.way ? G.way.keep : [];
}
const lvLockWord = (G, id) => (lockNeeds(id) || []).map((i) => (G.by.get(i) || {}).name || 'an ascendancy passive (The Unseen Path)').join(', ');
const lvWayWord = (G, w) => w && w.temp.length ? 'To open it you also take ' + lockNames(w.temp, G.by) + ' on the way in, then refund ' + (w.temp.length === 1 ? 'it' : 'them') + ': once it is open, it is the path. So you need ' + aqN(w.temp.length, 'more point') + ' for a moment.' : '';
function lvPrune(G, S) { // passives being taken that no longer connect
  const seen = lvReach(G, new Set(Array.from(G.core).filter((i) => !S.drop.has(i)).concat(Array.from(S.add)))); Array.from(S.add).forEach((i) => { if (!seen.has(i)) S.add.delete(i); });
}
// one line for the map's hover card: what taking or dropping this passive does
window.liveNodeText = (id, taken) => {
  const L = lvData(); if (!L || !L.add) return '';
  if (taken === 'core' || taken === 'drop') { const e = L.drop && L.drop[id]; return e ? (taken === 'drop' ? 'Dropped: ' : 'Dropping it, with anything hanging off it: ') + lvGain(e) : ''; }
  if (taken && taken !== 'add') return '';
  const e = L.add[id], rows = lvRows(); if (e) return 'On its own: ' + lvGain(e);
  if (rows && lockNeeds(id)) { const G = lvStart(rows), S = lvTrial(L), h = new Set(Array.from(G.core).filter((i) => !S.drop.has(i)).concat(Array.from(S.add))); if (!lockOpen(id, (i) => h.has(i) || G.asc.has(i))) { const p = lvWay(G, h, id); return p.length ? aqN(p.length, 'point') + ' with what opens it' + (G.way.temp.length ? ', and ' + G.way.temp.length + ' more on the way in to refund after' : '') : 'Can\u2019t be opened from your tree'; } }
  return rows && lvDist(lvStart(rows), L, id) <= L.reach ? 'On its own: PoB shows no change' : 'Too far away to have been measured';
};
dash.draw('try_treemsg', (el) => {
  el.replaceChildren(); if (TM.plan !== 'try') return;
  const L = lvData(); if (!L) return lvNone(el);
  el.textContent = lvTreeMsg || 'Tap a passive to take it, with the path to it, or tap one you have to drop it. Tap again to undo. The bar at the top shows what it does.';
});

/* ---------- 6. the headline cards and the Config strip follow what is real ---------- */
// the headline cards: the analysed numbers, moved by your config, the upgrades you ticked off and the buffs you run
dash.calc('c_live', {
  inputs: ['c_ladder', 'c_run', 'uploads', 'maindoc', 'c_upgrades', 'settings', 'c_treemap'],
  title: 'Headline numbers with your changes',
  description: 'The analysed DPS, EHP and plan total, moved by the config settings you changed, the upgrades you ticked off and the buffs you switched since. The same as the analysis when nothing changed.',
  fn: (ladder, run, uploads, maindoc, ups) => {
    const l0 = ladder.find((r) => r.step === 0), top = ladder[ladder.length - 1], R = run[0] || {};
    if (!l0) return [];
    const s = scenarioOf(uploads, maindoc), on = s.mode === 'exact' || s.mode === 'estimate';
    const f = (k) => (on && s.was[k] ? s.now[k] / s.was[k] : 1);
    const L = lvData(uploads, maindoc), real = L ? lvReal(L) : null, x = L ? lvEval(L, real, lvRows()).r : [1, 1, 1];
    let t = top.dps_map / l0.dps_map;
    if (L && real.ups.size) { // the measured plan, moved only by what you ticked that is not one of its steps (a cheaper version, say)
      const rows = lvRows(), S0 = lvClone(real); Array.from(S0.ups).forEach((r) => lvUp(L, S0, r, false));
      const steps = new Set(ladder.map((r) => r.rank).filter((r) => r != null).map(Number));   // the plan followed; an analysis without step numbers takes every gear and passive idea
      const rest = (S) => { const P = lvClone(S); (ups || []).slice().sort((a, b) => a.rank - b.rank).forEach((d) => { if ((steps.size ? steps.has(Number(d.rank)) : d.cost === 'Points' || d.cost === 'Gear') && L.ups[d.rank] && !Array.from(S.ups).some((r) => L.ups[r].slot && L.ups[r].slot === L.ups[d.rank].slot)) lvUp(L, P, String(d.rank), true); }); return lvEval(L, P, rows).r[0]; };
      t = Math.max(1, t * rest(real) / rest(S0) * lvEval(L, S0, rows).r[0] / x[0]);
    }
    const mk = L ? lvMarks(L, lvRows()) : [1, 1, 1]; [0, 1].forEach((i) => { x[i] *= mk[i]; });
    const bd = f('boss') * x[0], n = (v, q) => (v == null ? null : Math.round(v * q));
    const now = n(l0.dps_map, bd), plan = Math.round(l0.dps_map * bd * t);
    return [{ dps: now, boss: n(l0.dps_boss, bd), sheet: n(R.sheet_dps, f('sheet') * x[0]), top: plan, top_vs: Math.round((t - 1) * 1000) / 10, ehp: n(R.ehp, f('boss_ehp') * x[1]),
      was_dps: Math.round(l0.dps_map), was_top: Math.round(top.dps_map), was_ehp: R.ehp == null ? null : Math.round(R.ehp), was_sheet: R.sheet_dps == null ? null : Math.round(R.sheet_dps), mode: s.mode === 'estimate' || mk[0] !== 1 || mk[1] !== 1 || (real && real.ups.size > 1) ? 'estimate' : s.mode, ticked: real ? real.ups.size : 0 }];
  }
});
dash.draw('cfg_live', (el) => {
  const M = metaRow(); el.replaceChildren();
  if (!M) { el.textContent = '\u2014'; return; }
  cfgNow(M);
  const s = scenarioOf(rowsOf('uploads') || [], rowsOf('maindoc') || [], cfgPending());
  if (!s.was || s.was.sheet == null) { el.append(make('span', 'pg-note', 'Tap Analyse once and these figures will follow your config.')); return; }
  const moved = s.mode === 'exact' || s.mode === 'estimate';
  [['sheet', 'Sheet DPS'], ['boss', 'Boss DPS'], ['map_ehp', 'EHP, enemy as set'], ['boss_ehp', 'EHP, Pinnacle boss'], ['phys', 'Physical max hit']].forEach(([k, name]) => {
    if (s.was[k] == null) return;
    const c = make('div', 'cl-fig'), p = pctChange(s.now[k], s.was[k]);
    c.append(make('span', 'cl-n', name), make('b', null, (moved && s.mode === 'estimate' && p ? '\u2248\u2009' : '') + fmtInt(s.now[k])));
    c.append(make('small', p > 0 ? 'cl-up' : p < 0 ? 'cl-down' : '', p ? signPct(p) : 'no change'));
    el.append(c);
  });
  const t = s.mode === 'analysed' ? 'As analysed. Change a setting and these move straight away.'
    : s.mode === 'unmeasured' ? 'That setting is not in these figures.'
      : (s.mode === 'exact' ? 'Measured in PoB.' : 'Estimated from measured changes.') + (s.missing && s.missing.length ? ' ' + s.missing.length + ' of your changes left out.' : '');
  el.append(make('p', 'cl-note', t));
});
// what the build does by itself in a fight (detail.conditions, from conditions.py), each with its switch
// the gem, passive or item that makes a condition
function condPic(r) { const n = (r.by || []).find((x) => picFind(x)); if (n) return pic(n); const w = picsOn() && wornItems(), k = w && Object.keys(w).find((x) => (r.by || []).indexOf(w[x].name) >= 0), a = k && artFor(w[k]); return a ? picEl({ k: 'item', a }) : pic('', null, 'spark'); }
// PoB asks its settings as questions; a list of what the build does reads better as names
const condName = (t) => { const s = String(t).replace(/[?:]+$/, '').replace(/^(Do you use|Are you|Have you|Is the|Is your|Is|# of)\s+/i, '').toLowerCase().replace(/\b(frenzy|endurance|power) charges\b|\bscavenged plating\b|\b(armour|fire|cold|lightning|parry|rage)\b/g, (m) => m.replace(/\b[a-z]/g, (c) => c.toUpperCase())); return s.charAt(0).toUpperCase() + s.slice(1); };
const COND_SYM = { on: 'okc', sometimes: 'clock', mapping: 'map' };
const COND_H = { on: ['Always on', 'What your build keeps up in a boss fight.'], sometimes: ['Only sometimes', 'Your build can do these, but not all the time. Tick one to see the figures with it.'], mapping: ['While mapping', 'These need kills or a crowd, so leave them off for bosses.'] };
dash.draw('cfg_conds', (el) => {
  el.replaceChildren(); const C = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []), D = (C.a && C.a.detail) || {}, L = D.conditions, W = C.W, M = metaRow();
  if (!Array.isArray(L) || !L.length || !W || !W.base || !M) return;
  const cur = cfgNow(M), opts = dash.data('configopts').data || [];
  el.append(make('h3', 'pg-h3', 'What your build triggers'));
  const eff = (r) => { // the worth of this one switch with everything else as it is now
    const a = Object.assign({}, cur), b = Object.assign({}, cur); a[r.var] = typeof r.value === 'boolean' ? false : 0; b[r.var] = r.value;
    const x = scenModel(W, C.base, a).ratio, y = scenModel(W, C.base, b).ratio, p = (k) => x[k] ? (y[k] / x[k] - 1) * 100 : 0;
    return [['dps', ' DPS'], ['ehp', ' EHP']].map(([k, n]) => Math.abs(p(k)) >= .05 ? signPct(p(k)) + n : '').filter(Boolean).join(', ') || 'no change'; };
  Object.keys(COND_H).forEach((s) => {
    const rows = L.filter((r) => r.state === s || (s === 'on' && r.state === 'auto')); if (!rows.length) return;
    const box = make('div', 'cfg-cg'); const ch = make('b', 'cfg-ch'); ch.append(sy(COND_SYM[s]), COND_H[s][0]); box.append(ch, make('p', 'pg-note', COND_H[s][1]));
    rows.forEach((r) => {
      const o = opts.find((q) => q.var === r.var), auto = r.state === 'auto', v = cfgEff(W, cur, r.var), num = typeof r.value === 'number', on = auto || (num ? v != null && v !== '' && v !== 0 : !!v);
      const row = lvSwitch(on, condName(r.label) + (num ? ': ' + (on && v ? v : r.value) : ''), r.why + (r.by && r.by.length ? ' (' + r.by.join(', ') + ')' : '') + '.', auto ? 'already counted' : eff(r),
        (x) => { if (o) cfgSave(r.var, x ? r.value : num ? '' : false, o).then(() => { dash.draw('cfg_conds'); dash.draw('cfg_panel'); }); }, condPic(r));
      if (auto || !o) row.querySelector('input').disabled = true;
      box.append(row);
    });
    el.append(box);
  });
});
const bannerUp = () => (aqD().conditions || []).some((c) => c.var === 'bannerPlanted' && c.state === 'on');   // the boss numbers count it already
// how to play it (detail.rotation, from rotation.py): the order to press the skills, and how often each buff and condition is really up
// A percentage is only there when the analysis could work one out; the rest say what they depend on.
dash.draw('rotation', (el) => {
  el.replaceChildren(); const R = aqD().rotation;
  if (!R || !Array.isArray(R.order) || !R.order.length) { el.append(make('p', 'pg-note', 'The order to press your skills shows after the next analysis.')); return; }
  const s = (n) => n + (n === 1 ? ' second' : ' seconds'), ol = make('ol', 'rot-list'), nm = (t) => condName(String(t).replace(/^Do you have\s+/i, ''));
  R.order.forEach((w, i) => {
    const li = make('li', 'rot-row' + (w.step === 'main' ? ' rot-main' : '')), t = make('span', 'try-t', w.skill + (w.with && w.with.length ? ' (' + w.with.join(', ') + ')' : ''));
    t.append(make('small', null, [w.when, w.every_s ? 'ready every ' + s(w.every_s) : w.fills_s ? (w.lasts_s >= w.fills_s ? 'full again before it runs out' : 'about every ' + s(w.fills_s) + ' on a boss') : w.glory ? 'needs ' + w.glory + ' Glory' : '', w.lasts_s ? 'lasts ' + s(w.lasts_s) : '', w.per_s ? w.per_s + ' a second' : ''].filter(Boolean).join(' \u00b7 ')));
    const g = make('span', 'try-g', (w.gives || []).map(nm).join(', '));
    li.append(make('span', 'rot-n', String(i + 1)), pic(w.skill, null, 'swords'), t, g); ol.append(li);
  });
  el.append(ol);
  if ((R.always || []).length) { const p = make('p', 'pg-note rot-always'); p.append(sy('okc'), 'Always on: ' + R.always.join(', ')); el.append(p); }
  (R.notes || []).forEach((t) => { const p = make('p', 'pg-note rot-always'); p.append(sy('warn'), t); el.append(p); });
});
dash.draw('uptime', (box) => {   // a closed section of its own (29 Dec 2026)
  box.replaceChildren(); const R = aqD().rotation || {}, U = R.uptime || [], nm = (t) => condName(String(t).replace(/^Do you have\s+/i, '')); if (!U.length) return;
  U.forEach((u) => {
    const d = make('div', 'rot-u'), t = make('span', 'try-t', nm(u.label)), has = typeof u.pct === 'number';
    t.append(make('small', null, u.how + (u.how && !/[.!?]$/.test(u.how) ? '.' : '')));
    const b = make('span', 'rot-bar'); b.setAttribute('role', 'img'); b.setAttribute('aria-label', has ? u.pct + '% of the fight' : 'Depends on the fight');
    if (has) { const f = make('i'); f.style.width = Math.max(2, Math.min(100, u.pct)) + '%'; b.append(f); } else b.hidden = true;   // no number, so no bar
    d.append(t, b, make('span', 'try-g', has ? (u.basis === 'estimate' ? '\u2248 ' : '') + u.pct + '%' : 'varies')); box.append(d);
  });
  box.append(make('p', 'pg-note', '\u2248 is worked out from how long it lasts and how often it is ready, pressing it as soon as you can. \u201cVaries\u201d has no honest number: it depends on the boss and your timing.' + (R.base ? ' Durations here are the gems\u2019 own, without your build\u2019s modifiers.' : '')));
});
// Mapping score (detail.mapping, from mapping.py): one number out of 100 for a tier 15 map and the four parts it is made of.
// mapPanel says whether there was anything to draw.
const MAP_SYM = { kill: 'swords', reach: 'burst', speed: 'boots', safe: 'shield' };
const mapPanel = (el) => {
  const M = aqD().mapping;
  if (!M || !Array.isArray(M.parts) || !M.parts.length) return false;
  if (typeof M.score === 'number') {
    const h = make('div', 'mp-head'), n = make('div', 'mp-n', String(M.score)), w = make('div', 'mp-w', M.word || ''), low = M.parts.find((p) => p.key === M.weakest);
    n.append(make('small', null, 'of 100')); n.setAttribute('aria-label', 'Mapping score ' + M.score + ' of 100');
    w.append(make('small', null, 'In a tier 15 map' + (low && low.score < 80 ? '. ' + low.label + ' holds it back most' : '') + '.'));
    h.append(n, w); el.append(h);
  } else el.append(make('p', 'pg-note', 'No score: the analysis has no damage figure for this build. What it does know is below.'));
  M.parts.forEach((p) => {
    const d = make('div', 'rot-u mp-row'), t = make('span', 'try-t'), b = make('span', 'rot-bar'), f = make('i');
    t.append(sy(MAP_SYM[p.key] || 'map'), p.label, make('span', 'mp-v', p.value));
    t.append(make('small', null, p.how));
    b.setAttribute('role', 'img'); b.setAttribute('aria-label', p.label + ' ' + p.score + ' of 100'); f.style.width = Math.max(2, Math.min(100, p.score)) + '%'; b.append(f);
    d.append(t, b, make('span', 'try-g', (p.basis === 'estimate' ? '\u2248 ' : '') + p.score)); el.append(d);
  });
  (M.watch || []).forEach((t) => { const p = make('p', 'pg-note rot-always'); p.append(sy('warn'), t + ' The score does not count this.'); el.append(p); });
  if (!(M.v >= 2)) el.append(make('p', 'pg-note', 'Scored on the old scale, where killing and speed reached full marks early. The next analysis uses the new one, so expect a lower number.'));
  if ((M.kills || []).length) el.append(make('p', 'pg-note', 'Counted in reach, on a kill: ' + M.kills.map((k) => k.name + ' (' + k.how + ')').join('; ') + '.'));
  if ((M.also || []).length) el.append(make('p', 'pg-note', 'Not counted: ' + M.also.join(', ') + (M.also.some((t) => t.indexOf('(needs') > 0) ? '.' : (M.also.length > 1 ? ' also clear' : ' also clears') + ' for you on a kill.')));
  el.append(make('p', 'pg-note', 'Worked out from this analysis, not timed in a map. \u2248 is an estimate. Killing counts for 35 of the 100, reach for 25, speed and safety for 20 each.'));
  return true;
};
dash.draw('mapping', (el) => {
  el.replaceChildren();
  if (!mapPanel(el)) el.append(make('p', 'pg-note', aqD().young ? 'This is about maps. It shows once you are level 65 and analyse again.' : 'Your mapping score shows after the next analysis.'));
});
// Waystones to skip (detail.waystones, from waystone.py): the modifiers that are dangerous for this build, and a search for the game's
// stash that lights them up. A tick adds or drops a modifier; the search is built again from each row's piece of wording (tok).
// wayPanel says whether there was anything to draw. Ticks last until the page closes.
const WAY_ON = {};
const wayPanel = (el) => {
  const D = aqD(), W = D.waystones;
  if (!W || !Array.isArray(W.avoid)) return false;
  const slow = Array.isArray(W.slow) ? W.slow : [], lim = W.limit || 250, key = String(activeChar() || 'main') + ' ' + String(D.built_at || '');
  if (!W.avoid.length && !slow.length) { el.append(make('p', 'pg-note', 'Nothing to skip: no Waystone modifier is dangerous for this build.')); return true; }
  const on = WAY_ON[key] || (WAY_ON[key] = new Set(W.avoid.map((x) => x.name)));
  const str = () => { const t = W.avoid.concat(slow).filter((x) => on.has(x.name)).map((x) => x.tok); return t.length ? '"' + t.join('|') + '"' : ''; };
  const bar = make('div', 'wy-bar'), code = make('code', 'wy-code'), btn = make('button', 'pg-btn', 'Copy search'), note = make('p', 'pg-note');
  btn.type = 'button'; btn.prepend(sy('copy')); btn.addEventListener('click', () => { const r = str(); if (r && r.length <= lim) copyText(r, 'Copied. Paste it into your stash search.'); });
  const show = () => {
    const r = str(), n = W.avoid.concat(slow).filter((x) => on.has(x.name)).length, over = r.length > lim;
    code.textContent = r || 'Tick a modifier to search for it'; code.classList.toggle('wy-off', !r); btn.disabled = !r || over;
    note.textContent = over ? 'Too long for the game: ' + r.length + ' of ' + lim + ' characters. Untick one.'
      : !r ? 'Nothing is ticked.' : 'Paste it into the stash search and ' + (n === 1 ? 'Waystones with this modifier light up.' : 'Waystones with any of these ' + n + ' light up.') + ' ' + r.length + ' of ' + lim + ' characters.';
    note.classList.toggle('tb-warn', over);
  };
  bar.append(code, btn); el.append(bar, note);
  const row = (x) => {
    const l = make('label', 'wy-row'), i = make('input'), t = make('span', 'try-t', x.text); i.type = 'checkbox'; i.checked = on.has(x.name);
    i.addEventListener('change', () => { if (i.checked) on.add(x.name); else on.delete(x.name); show(); });
    t.append(make('small', null, x.why)); l.append(i, t); return l;
  };
  if (W.avoid.length) el.append(...W.avoid.map(row)); else el.append(make('p', 'pg-note', 'No Waystone modifier is dangerous for this build.'));
  if (slow.length) { el.append(make('h3', 'wy-h', 'Slower, not dangerous')); el.append(...slow.map(row)); }
  el.append(make('p', 'pg-note', 'Worked out from this analysis: a modifier is here when your own figures make it a problem. Waystone modifiers only.'));
  show();
  return true;
};
dash.draw('waystones', (el) => {
  el.replaceChildren();
  if (!wayPanel(el)) el.append(make('p', 'pg-note', aqD().young ? 'This is about maps. It shows once you are level 65 and analyse again.' : 'Your Waystone search shows after the next analysis.'));
});
dash.draw('cfg_presets', (el) => {
  el.replaceChildren();
  const C = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []), W = C.W;
  if (!W || !(W.presets || []).length) return;
  el.append(make('span', 'cfg-pl', 'Measured setups:'));
  const M = metaRow(), cur = M ? cfgNow(M) : {};
  [{ name: 'As analysed', set: {} }].concat(W.presets).forEach((p) => {
    const full = Object.assign({}, C.base, p.set || p.config || {});
    const on = p.name === 'As analysed' ? !cfgDiffs(W, C.base, cur).length : !cfgDiffs(W, full, cur).length && !!cfgDiffs(W, C.base, full).length;
    const b = make('button', 'tm-btn' + (on ? ' on' : ''), p.name);
    b.type = 'button';
    if (p.note) b.title = p.note;
    b.addEventListener('click', () => { const M2 = metaRow(); if (M2) writeCfg(M2, full).then(() => dash.draw('cfg_panel')); });
    el.append(b);
  });
});

/* ---------- 7. What's new: once, the first time the page opens after an update ---------- */
// "Seen" is the same date the update badge uses, kept with your settings, so it shows once on any device.
let lvNews = null; // null until decided, then the entries to show ([] = nothing)
function lvNewsClose(open) {
  const latest = (lvNews || []).map((x) => String(x.at)).sort().pop(); lvNews = [];
  document.querySelectorAll('#whats-new').forEach((d) => { d.hidden = true; });
  if (latest) { try { localStorage.setItem('pd.newsSeen', latest); } catch (e) { /* storage blocked */ } saveSettings({ log_seen: latest }).then(() => dash.draw('new_badge')); }
  if (open) { showView('settings'); setTimeout(() => document.querySelectorAll('#changelog').forEach((d) => { d.open = true; d.scrollIntoView({ block: 'start' }); }), 40); }
}
dash.onData(() => {
  if (lvNews !== null || dash.data('settings').status !== 'ok' || dash.data('changelog').status !== 'ok') return;
  let seen = lastLogSeen(); if (!seen) { lvNews = []; return; } // a first visit is not an update
  try { const l = localStorage.getItem('pd.newsSeen'); if (l && l > seen) seen = l; } catch (e) { /* storage blocked */ }
  let r = (logRows() || []).filter((x) => x.area !== 'Note' && String(x.at) > seen);
  lvNews = r.sort((a, b) => (String(a.at) < String(b.at) ? 1 : -1));
  if (!lvNews.length) return;
  document.querySelectorAll('#whats-new').forEach((d) => { d.hidden = false; });
  dash.draw('whats_new');
  setTimeout(() => document.querySelectorAll('#wn-ok').forEach((b) => b.focus()), 60);
});
dash.draw('whats_new', (el) => {
  el.replaceChildren();
  // a few words each: the highlights' short lines, or titles when none of the new entries is a highlight. The detail stays in the change log.
  const n = lvNews || [], hi = n.filter((x) => x.short), show = (hi.length ? hi : n).slice(0, 6);
  const ul = make('ul', 'nj-log-hi'); show.forEach((x) => ul.append(make('li', null, x.short || x.title))); if (show.length) el.append(ul);
  const more = n.length - show.length; if (more > 0) el.append(make('p', 'pg-note', 'And ' + more + ' smaller change' + (more === 1 ? '' : 's') + ' in the change log.'));
});
document.querySelectorAll('#wn-ok, #wn-x').forEach((b) => b.addEventListener('click', () => lvNewsClose(false)));
document.querySelectorAll('#wn-log').forEach((b) => b.addEventListener('click', () => lvNewsClose(true)));
document.querySelectorAll('#whats-new').forEach((d) => { d.addEventListener('click', (e) => { if (e.target === d) lvNewsClose(false); }); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); lvNewsClose(false); } }); });

/* ---------- 8. Item preview: what kind of mod each line is ---------- */
// T1 = tier 1, red for a prefix and blue for a suffix, a bar under it for the roll (gmRoll), read from the modtiers dataset (Path of Building's own mod list, tier_table.py).
// A newer build code also says prefix or suffix (`sd`), an older one does not, and it adds up
// two mods that share a line. So the lines are explained with the fewest mods that fit three prefixes and three suffixes.
const GM = { T: null, ix: null, cache: new Map() };
function gmIndex() {
  const d = dash.data('modtiers'); if (d.status !== 'ok' || !d.data) return null;
  const T = Array.isArray(d.data) ? d.data[0] : d.data; if (!T || !T.mods) return null;
  if (GM.T !== T) { GM.T = T; GM.cache.clear(); GM.ix = new Map(); T.mods.forEach((m) => m[2].forEach((t) => { const k = t.toLowerCase(); if (!GM.ix.has(k)) GM.ix.set(k, []); GM.ix.get(k).push(m); })); }
  return T;
}
function gmLines(src) {
  const ls = String(src || '').split('\n').map((s) => s.trim()).filter(Boolean), at = ls.findIndex((l) => /^Implicits:/.test(l)); if (at < 0) return [];
  let imp = Number((/\d+/.exec(ls[at]) || [0])[0]); const out = [];
  ls.slice(at + 1).forEach((l) => {
    if (/^((Twice )?Corrupted|Mirrored|Unidentified|Split|Sanctified)$/i.test(l)) return;
    const tags = (l.match(/\{[^}]*\}/g) || []).join(' '), r = /\{range:([\d.]+)\}/.exec(tags); let t = l.replace(/\{[^}]*\}/g, '').trim(); if (!t) return;
    if (r) t = t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (m, a, b) => String(Math.round((+a + (+b - +a) * +r[1]) * (/\./.test(m) ? 100 : 1)) / (/\./.test(m) ? 100 : 1)));
    const has = (w) => new RegExp('\\{' + w + '\\}').test(tags), v = [], tp = t.replace(/\+?-?\d+(?:\.\d+)?/g, (x) => { v.push(Math.abs(+x)); return '#'; }).replace(/reduced/, 'increased').toLowerCase();
    out.push({ t, tp, v, rg: r ? +r[1] : null, sd: has('prefix') ? 0 : has('suffix') ? 1 : null, mt: ((/\{tags:([^}]*)\}/.exec(tags) || [0, ''])[1]).split(',').filter(Boolean), rune: has('rune') || /^Bonded:/i.test(t), ench: has('enchant'), craft: has('crafted'), des: has('desecrated') || /^(Unrevealed .*Modifier|.*Mark of the Abyss)/i.test(t), unr: /^(Unrevealed .*Modifier|.*Mark of the Abyss)/i.test(t), mut: has('mutated') || has('corrupted'), frac: has('fractured'), imp: imp > 0 }); imp -= 1;
  });
  gmScale(String(src || ''), out);
  return out;
}
// What the game shows is not always what rolled: catalyst quality raises the lines with its tag, and a line such as "27% increased
// Explicit Resistance Modifier magnitudes" raises the lines it names. The two add up, and the result is rounded down (a ring with
// both, checked against the game: 16 > 23, 35 > 44, 44 > 64, implicit 24 > 28). `t` and `v` stay as rolled, for the tiers; `show` is
// what the item reads. Skill level lines are left alone.
const GM_CAT = { Flesh: ['life'], Neural: ['mana'], Carapace: ['defences', 'armour', 'evasion', 'energy_shield'], "Uul-Netol's": ['physical'], "Xoph's": ['fire'], "Tul's": ['cold'], "Esh's": ['lightning'], "Chayula's": ['chaos'], Reaver: ['attack'], Sibilant: ['caster'], Skittering: ['speed'], Adaptive: ['attribute'], Necrotic: ['minion'] };
const GM_CATW = { Flesh: 'Life', Neural: 'Mana', Carapace: 'Defence', "Uul-Netol's": 'Physical', "Xoph's": 'Fire', "Tul's": 'Cold', "Esh's": 'Lightning', "Chayula's": 'Chaos', Reaver: 'Attack', Sibilant: 'Caster', Skittering: 'Speed', Adaptive: 'Attribute', Necrotic: 'Minion' };
function gmCat(src) { const c = /^\s*Catalyst: *(.+?)\s*$/m.exec(String(src || '')); if (!c || !GM_CAT[c[1]]) return null; const q = /^\s*CatalystQuality: *(\d+)/m.exec(src); return { name: c[1], word: GM_CATW[c[1]], tags: GM_CAT[c[1]], q: q ? Number(q[1]) : 20 }; }
function gmScale(src, L) {
  const cat = gmCat(src);
  const mags = L.map((l) => { const m = /^(\d+(?:\.\d+)?)% (increased|reduced) (.*?) ?modifier magnitudes$/i.exec(l.t); if (!m || l.rune) return null; const w = m[3].toLowerCase().split(/\s+/).filter(Boolean); return { k: (m[2].toLowerCase() === 'reduced' ? -1 : 1) * m[1] / 100, exp: w.indexOf('explicit') >= 0, imp: w.indexOf('implicit') >= 0, tags: w.filter((x) => x !== 'explicit' && x !== 'implicit').map((x) => (x === 'defence' ? 'defences' : x)) }; }).filter(Boolean);
  if (!cat && !mags.length) return;
  L.forEach((l) => {
    if (l.rune || l.ench || /to Level of|modifier magnitudes/i.test(l.t)) return;
    let k = cat && cat.q && cat.tags.some((t) => l.mt.indexOf(t) >= 0) ? cat.q / 100 : 0;
    mags.forEach((g) => { if ((g.exp && l.imp) || (g.imp && !l.imp)) return; if (g.tags.every((t) => l.mt.indexOf(t) >= 0)) k += g.k; });
    if (k) l.show = l.t.replace(/\d+(?:\.\d+)?/g, (x) => (/\./.test(x) ? String(Math.floor(x * (1 + k) * 100 + 1e-9) / 100) : String(Math.floor(x * (1 + k) + 1e-9))));
  });
}
window.gearCatalyst = (it) => { const c = gmCat(it && it.src); return c && c.q ? [c.word, c.q] : null; };
// the lines of a worn item as the item reads them, for sums made from the lines the analysis wrote down as rolled
function gmShown(slot, lines) { const W = typeof wornItems === 'function' && wornItems(), it = W && Object.keys(W).map((k) => W[k]).find((x) => x.slot === slot); if (!it || !it.src) return lines; const M = {}; gmLines(it.src).forEach((l) => { if (l.show) M[l.t] = l.show; }); return lines.map((l) => M[l] || l); }
const gmOk = (T, tags, key) => { const k = T.keys[key]; for (const p of k) if (tags.has(p[0])) return !!p[1]; return false; };
// every way one mod can account for a line (or a pair of lines): its tier list on this item, best first
function gmTiers(T, tags, m) { return m[3].filter((r) => m[1] === 'e' || gmOk(T, tags, r[1])).slice().sort((a, b) => b[0] - a[0] || b[2] - a[2]); }
function gmFit(tiers, at, v) { // the tier whose range holds the value; quality can push a roll past the top one
  let best = null;
  tiers.forEach((r, i) => { let off = 0; v.forEach((x, j) => { const lo = Math.abs(r[2 + (at + j) * 2]), hi = Math.abs(r[3 + (at + j) * 2]), a = Math.min(lo, hi), b = Math.max(lo, hi); if (x < a - 0.01) off += (a - x) / Math.max(1, a) + 0.05; else if (x > b + 0.01) off += (x - b) / Math.max(1, b) * 0.6 + 0.01; }); if (!best || off < best.off - 1e-9) best = { i, off, r }; });
  return best;
}
function gmExplain(it) {
  const key = it.src; if (GM.cache.has(key)) return GM.cache.get(key);
  const T = gmIndex(), L = gmLines(it.src); if (!T || it.rarity === 'unique' || it.rarity === 'normal') return L;
  const base = T.bases[it.base] != null ? it.base : Object.keys(T.bases).filter((b) => (' ' + it.name + ' ' + (it.base || '') + ' ').indexOf(' ' + b + ' ') >= 0).sort((a, b) => b.length - a.length)[0];
  if (base == null) return L;
  const tags = new Set(T.prof[T.bases[base]]), X = L.filter((l) => !l.rune && !l.ench && !l.imp), cap = it.rarity === 'magic' ? 1 : /jewel/i.test(it.slot || '') ? 2 : 3;
  const need = (l, m) => (l.sd != null && l.sd !== m[0] ? 5 : 0) + (m[1] === 'd' ? (l.des ? 0 : 3) : m[1] === 'e' ? (l.craft ? 0 : 3) : m[1] === 'b' ? 0.2 : l.des ? 1.5 : l.craft ? 0.1 : 0);
  const singles = (l, v) => (GM.ix.get(l.tp) || []).filter((m) => m[2].length === 1).map((m) => { const ts = gmTiers(T, tags, m); if (!ts.length) return null; const f = gmFit(ts, 0, v); return { m, side: m[0], tier: f.i + 1, r: f.r, cost: 1 + f.off * 4 + need(l, m) }; }).filter(Boolean).sort((a, b) => a.cost - b.cost).slice(0, 4);
  // mods that write two lines at once
  const pairs = []; const seen = new Set();
  X.forEach((l) => (GM.ix.get(l.tp) || []).forEach((m) => { if (m[2].length < 2 || seen.has(m)) return; seen.add(m); const ts = gmTiers(T, tags, m); if (!ts.length) return; let W = [[]]; m[2].forEach((t) => { const at = X.map((y, i) => (y.tp === t.toLowerCase() ? i : -1)).filter((i) => i >= 0); W = W.flatMap((w) => at.filter((i) => w.indexOf(i) < 0 && (!w.length || (X[i].frac === X[w[0]].frac && X[i].des === X[w[0]].des && X[i].craft === X[w[0]].craft))).map((i) => w.concat(i))); }); W.forEach((who) => pairs.push({ m, who, ts })); }));
  let best = null; const near = [];
  const tryWith = (chosen) => {
    const keep = best; best = null;
    // chosen: [{pair, tierIndex}]; what each line still has to explain once those are taken away
    const left = X.map((l) => l.v.slice()), part = X.map(() => []); let cost = 0;
    for (const c of chosen) { let at = 0; const r = c.p.ts[c.i]; cost += 1.05 + (c.p.who.some((w) => X[w].sd != null && X[w].sd !== c.p.m[0]) ? 5 : 0) + (c.p.m[1] === 'e' && !X[c.p.who[0]].craft ? 3 : 0) + (c.p.m[1] === 'd' && !X[c.p.who[0]].des ? 3 : 0);
      for (const w of c.p.who) { const n = X[w].v.length; for (let j = 0; j < n; j++) { const lo = Math.abs(r[2 + (at + j) * 2]), hi = Math.abs(r[3 + (at + j) * 2]); const x = left[w][j]; if (x < lo - 0.01) { best = keep; return; } left[w][j] = x <= hi + 0.01 ? 0 : x - (lo + hi) / 2; } part[w].push({ side: c.p.m[0], tier: c.i + 1, r, m: c.p.m, at }); at += n; } }
    const opts = X.map((l, i) => (left[i].every((x) => x < 0.01) && part[i].length ? [null] : singles(l, left[i]).concat(part[i].length ? [] : [{ none: true, cost: 6 }])));
    if (opts.some((o) => !o.length)) { best = keep; return; }
    const base0 = [0, 0]; chosen.forEach((c) => { base0[c.p.m[0]] += 1; });
    const walk = (i, n, sum, pick) => { if (best && sum >= best.cost) return; if (i === X.length) { best = { cost: sum, pick: pick.slice(), part }; return; }
      for (const o of opts[i]) { if (!o || o.none) { pick.push(o && o.none ? null : null); walk(i + 1, n, sum + (o ? o.cost : 0), pick); pick.pop(); continue; } const k = [n[0], n[1]]; k[o.side] += 1; pick.push(o); walk(i + 1, k, sum + o.cost + (k[o.side] > cap ? 4 : 0), pick); pick.pop(); } };
    walk(0, base0, cost + Math.max(0, base0[0] - cap) * 4 + Math.max(0, base0[1] - cap) * 4, []);
    if (best) near.push({ cost: best.cost, best, who: chosen.map((c) => c.p.who).flat() });
    if (keep && (!best || keep.cost <= best.cost)) best = keep;
  };
  tryWith([]);
  pairs.forEach((p, a) => p.ts.forEach((_, i) => { tryWith([{ p, i }]); pairs.slice(a + 1).forEach((q) => { if (q.who.some((w) => p.who.indexOf(w) >= 0)) return; q.ts.forEach((__, j) => tryWith([{ p, i }, { p: q, i: j }])); }); }));
  if (best) X.forEach((l, i) => { l.mods = best.part[i].concat(best.pick[i] ? [{ side: best.pick[i].side, tier: best.pick[i].tier, r: best.pick[i].r, m: best.pick[i].m, at: 0 }] : []).sort((a, b) => a.side - b.side || a.tier - b.tier); });
  // another reading that is just as likely: the build code does not say, so the label gets a question mark
  if (best) near.forEach((n) => { if (n.best === best || n.cost > best.cost + 0.15) return; n.best.part.forEach((p, i) => { const a = p.concat(n.best.pick[i] ? [n.best.pick[i]] : []).map((x) => x.side + ':' + x.tier).sort().join(), b = (X[i].mods || []).map((x) => x.side + ':' + x.tier).sort().join(); if (a !== b) X[i].alt = true; }); });
  GM.cache.set(key, L); return L;
}
function gmTag(l) {
  if (!l.mods || !l.mods.length) return ['', ''];
  return [l.mods.map((x) => (x.m[1] === 'e' ? 'C' : 'T' + x.tier)).join('+') + (l.alt ? '?' : ''),
    l.mods.map((x) => (x.m[1] === 'e' ? 'Crafted ' : 'Tier ' + x.tier + ' ') + ['prefix', 'suffix'][x.side] + (x.m[2].length > 1 ? ', shared with ' + x.m[2].length + ' stats' : '') + (x.m[1] === 'e' ? '' : ', rolls ' + l.v.map((_, j) => { const a = x.r[2 + (x.at + j) * 2], b = x.r[3 + (x.at + j) * 2]; return a === b ? a : a + ' to ' + b; }).join(' and '))).join('; ') + (l.alt ? '. The build code adds up mods that share a stat, so it could also be split another way' : '')];
}
// how far into its range a line rolled, 0 to 1: from the tiers of its mods, else (a unique) from the build code. Null when it cannot roll
function gmRoll(l) {
  if (!l.mods || !l.mods.length) return l.imp || l.rune || l.ench ? null : l.rg;
  let got = 0, n = 0;
  l.v.forEach((x, j) => { let lo = 0, hi = 0; l.mods.forEach((m) => { const a = Math.abs(m.r[2 + (m.at + j) * 2]), b = Math.abs(m.r[3 + (m.at + j) * 2]); lo += Math.min(a, b); hi += Math.max(a, b); }); if (hi > lo) { got += (x - lo) / (hi - lo); n += 1; } });
  return n ? Math.max(0, Math.min(1, got / n)) : null;
}
// The figures the game writes under an item's type: a weapon's damage, crit, speed and reload time, a shield's block chance, an armour
// piece's defences, a sceptre's Spirit. Worked out from the
// base's raw numbers and the item's own lines: (base + added) x (1 + increased) x (1 + quality), as the game does. Bonded lines are left out.
const [BASE_STATS, BASE_REQ] = ((s) => { const a = {}, b = {}; s.split("|").forEach((x) => { const [n, v] = x.split(":"), [p, q] = v.split("/"); if (p) a[n] = p.split(",").map(Number); if (q) b[n] = q.split(",").map(Number); }); return [a, b]; })("Aberrant Sledge:68,141,500,833,0/163|Abyssal Cuirass:570,0,0,0/121|Abyssal Flail:34,63,1000,690,0/84,,34|Acrid Wand:/,,60|Adherent Bow:35,59,500,833,0/,104|Adherent Cuffs:98,0,27,0/55,,55|Adherent Leggings:96,0,28,0/34,,34|Adherent's Raiment:0,0,127,0/,,94|Adorned Coat:0,451,0,0/,121|Adorned Gloves:0,0,43,0/,,76|Adorned Wraps:0,74,23,0/,41,41|Aegis Buckler:0,139,0,20/,86|Aegis Quarterstaff:63,104,1000,769,0/,127,50|Aeonic Quarterstaff:49,82,1000,769,0/,84,34|Aged Cuffs:27,0,10,0/13,,13|Aged Tower Shield:145,0,0,26/64|Akoyan Club:50,83,500,714,0/163|Akoyan Spear:37,69,750,645,0/50,127,90|Alloy Crossbow:13,45,500,606,700/28,28|Alpha Talisman:71,107,900,800,0/98,,72|Altar Robe:0,0,95,0/,,65|Amphora Trap:46,69,1000,571,0/,79,79|Ancestor Tower Shield:160,0,0,26/71|Ancestral Mail:214,194,0,0/44,44|Ancestral Sword:59,110,500,800,0/98,70|Ancestral Tiara:0,0,109,0/,,115|Anchorite Garb:0,132,46,0/,31,31|Ancient Buckler:0,178,0,20/,107|Ancient Cuffs:89,0,25,0/48,,48|Ancient Gauntlets:89,81,0,0/52,52|Ancient Leggings:134,0,37,0/56,,56|Ancient Mail:273,0,76,0/67,,67|Ancient Mitts:137,0,0,0/67|Ancient Visor:179,163,0,0/59,59|Anima Quarterstaff:47,79,1000,769,0/,75,30|Antler Focus:0,0,18,0/,,17|Anvil Maul:86,117,500,909,0/134|Apostle Leggings:134,0,37,0/51,,51|Arcane Raiment:0,0,138,0/,,116|Arced Blade:30,55,500,769,0/33,24|Arced Claw:12,46,500,606,0/,60|Arched Greataxe:16,54,500,870,0/25,12|Archon Crown:169,0,47,0/48,,48|Arcing Quarterstaff:13,53,1000,741,0/,71,29|Arming Longsword:46,96,500,833,0/52,37|Armoured Claw:27,63,500,645,0/,92|Aromatic Sceptre:100/,,96|Array Buckler:0,135,0,20/,83|Arrayed Focus:0,0,49,0/,,77|Arsonist's Trap:59,98,1000,606,0/,85,85|Artillery Bow:31,57,500,870,0/,80|Ascetic Garb:0,197,63,0/,45,45|Ashbark Talisman:74,153,800,833,0/94,,67|Assassin Garb:0,285,87,0/,67,67|Attuned Focus:0,0,49,0/,,77|Aureate Targe:99,90,0,25/45,45|Austere Garb:0,248,76,0/,67,67|Avian Mask:0,149,46,0/,46,46|Avian Robe:0,0,103,0/,,72|Avian Targe:107,97,0,25/48,48|Avian Tiara:0,0,71,0/,,69|Balanced Longsword:92,124,500,833,0/104,74|Bandage Wraps:0,58,19,0/,32,32|Bandit Hatchet:13,31,500,667,0/30,14|Bandit Mace:47,64,500,714,0/104|Bandit Mask:0,122,39,0/,38,38|Bangled Sandals:0,0,56,0/,,68|Barbarian Plate:355,0,0,0/72|Barbarous Quarterstaff:42,70,1300,769,0/,67,27|Barbed Bracers:0,163,0,0/,94|Barbed Spear:20,38,600,667,0/20,47|Baroque Gloves:0,0,39,0/,,67|Baroque Targe:123,112,0,25/54,54|Barricade Tower Shield:62,0,0,26/25|Barrier Quarterstaff:37,62,1000,769,0/,52,22|Basket Trap:6,9,1000,556,0|Bastard Sword:12,22,500,800,0/9,8|Bastion Sabatons:123,111,0,0/44,44|Battle Axe:29,67,500,667,0/75,30|Battle Pick:36,48,700,714,0/91|Beaded Circlet:0,0,35,0/,,25|Bearded Axe:8,21,500,690,0/17,9|Bearskin Mantle:207,0,60,0/43,,43|Belted Coat:0,451,0,0/,116|Blackfire Crossbow:18,103,500,667,850/45,45|Blacksmith Maul:65,88,500,909,0/86|Blacksteel Crest Shield:145,0,40,25/63,,63|Blacksteel Gauntlets:103,94,0,0/55,55|Blacksteel Sabatons:154,140,0,0/59,59|Blacksteel Tower Shield:192,0,0,26/86|Bladed Quarterstaff:44,91,1000,741,0/,81,33|Bladed Shoes:0,115,35,0/,45,45|Bladed Spear:33,62,500,667,0/30,75|Bladed Trap:18,33,1400,571,0/,28,28|Bladeguard Buckler:0,139,0,20/,86|Blazon Crest Shield:10,0,6,25|Bleak Crossbow:24,95,500,645,1000/60,60|Bloodletting Dagger:13,34,1500,588,0/,46,33|Boarding Hatchet:24,55,500,645,0/63,26|Bold Sabatons:126,115,0,0/45,45|Bolstered Mitts:75,0,0,0/35|Bolting Quarterstaff:23,93,1000,741,0/,127,50|Bombard Crossbow:12,55,500,645,750/34,34|Bone Raiment:0,0,54,0/,,28|Bound Boots:0,157,0,0/,60|Bound Bracers:0,42,0,0/,22|Bound Cuffs:89,0,25,0/44,,44|Bound Leggings:107,0,31,0/38,,38|Bound Sandals:0,0,68,0/,,86|Braced Sabatons:41,35,0,0/14,14|Braced Tower Shield:50,0,0,26/19|Braided Cuffs:64,0,19,0/32,,32|Branched Spear:23,69,500,645,0/30,75|Brazier Trap:22,37,1000,606,0/,23,23|Brigand Mace:26,35,500,714,0/60|Brigand Mask:0,163,50,0/,50,50|Brimmed Helm:26,20,0,0/7,7|Broad Spear:32,48,500,714,0/26,55|Broadsword:9,12,500,667,0/8,9|Bronze Greaves:74,0,0,0/23|Buckled Wraps:0,58,19,0/,32,32|Bulwark Greaves:244,0,0,0/86|Bulwark Tower Shield:171,0,0,26/77|Burnished Gauntlets:75,68,0,0/37,37|Cabalist Helm:151,137,0,0/42,42|Calescent Hammer:46,77,500,714,0/80|Cambric Wraps:0,65,21,0/,35,35|Cannonade Crossbow:19,90,500,645,750/58,58|Captain Gauntlets:72,65,0,0/35,35|Carved Greaves:223,0,0,0/78|Carved Targe:89,81,0,25/40,40|Carving Hatchet:19,44,500,667,0/47,20|Cassis Helm:163,149,0,0/46,46|Cavalry Boots:0,233,0,0/,93|Cavalry Bow:49,82,500,833,0/,149|Ceremonial Halberd:50,116,500,833,0/75,30|Ceremonial Robe:0,0,132,0/,,98|Chain Flail:8,14,1000,690,0/12|Chain Mail:25,16,0,0|Chain Tiara:0,0,47,0/,,38|Chain Vestments:218,0,63,0/45,,45|Champion Cuirass:446,0,0,0/92|Champion Helm:197,179,0,0/59,59|Changeling Talisman:8,13,800,800,0|Charged Dirk:13,71,1500,588,0/,66,47|Charmed Shoes:0,128,39,0/,51,51|Charred Shortsword:22,41,500,690,0/20,28|Chieftain Bow:38,79,500,870,0/,163|Chieftain Cuirass:390,0,0,0/80|Chieftain Sword:39,72,500,800,0/54,39|Chiming Staff:/,,46|Chiseled Targe:61,54,0,25/27,27|Chronal Sceptre:100/,,102|Cinched Boots:0,222,0,0/,86|Cinderbark Talisman:18,37,800,833,0/15,,11|Cinquedea:15,45,1500,571,0/,69,49|Clamping Trap:11,20,1000,588,0/,14,14|Clandestine Jacket:0,208,65,0/,48,48|Clasped Sceptre:100/,,65|Clay Trap:8,14,1000,571,0/,9,9|Claymore:67,91,500,833,0/59,42|Cleric Vestments:195,0,57,0/41,,41|Cloaked Mail:121,107,0,0/25,25|Clockwork Trap:31,58,1000,556,0/,56,56|Closed Helm:128,115,0,0/36,36|Coiled Buckler:0,118,0,20/,73|Colosseum Plate:418,0,0,0/86|Commander Gauntlets:94,85,0,0/48,48|Commander Greathelm:233,0,0,0/64|Commander Sword:40,54,500,690,0/44,62|Composite Bow:19,31,500,833,0/,41|Condemned Talisman:63,106,900,870,0/69,,49|Conduit Trap:20,59,1000,571,0/,39,39|Conjurer Mantle:273,0,76,0/67,,67|Conqueror Plate:496,0,0,0/116|Conscripted Instrument:28,96,500,606,700/89,89|Construct Crossbow:16,63,500,645,1000/39,39|Construct Hammer:37,45,500,769,0/65|Corroded Greathelm:233,0,0,0/64|Corroded Longsword:9,14,500,769,0|Corsair Cap:0,210,0,0/,64|Corsair Coat:0,451,0,0/,121|Corsair Vest:0,320,0,0/,72|Corvus Mantle:273,0,76,0/65,,65|Coursing Spear:31,52,500,645,0/27,67|Covered Sabatons:96,86,0,0/34,34|Covert Hood:0,261,0,0/,81|Covetous Blade:62,104,500,800,0/84,59|Cowled Helm:80,70,0,0/22,22|Crackling Quarterstaff:6,23,1000,741,0/,25,12|Crescent Axe:18,37,650,714,0/38,17|Crescent Dagger:22,50,1500,556,0/,102,82|Crescent Quarterstaff:18,38,1000,714,0/,30,14|Crescent Targe:50,44,0,25/22,22|Critical Wand:/,,96|Crone Knife:6,13,1700,556,0/,9,8|Crossblade Spear:26,53,500,645,0/26,63|Crown Mace:41,84,500,741,0/149|Crucible Tower Shield:145,0,0,26/64|Crude Bow:6,9,500,833,0|Crude Claw:4,10,500,606,0|Cruel Talisman:70,117,800,870,0/72,,51|Crumbling Maul:56,69,800,909,0/68|Cryptic Crown:206,0,57,0/63,,63|Cryptic Helm:188,171,0,0/54,54|Cryptic Leggings:134,0,37,0/59,,59|Crystal Focus:0,0,29,0/,,38|Cultist Bow:22,37,650,833,0/,60|Cultist Crown:54,0,19,0/15,,15|Cultist Focus:0,0,52,0/,,83|Cultist Gauntlets:98,90,0,0/52,52|Cultist Greathammer:35,48,500,952,0/41|Cultist Tower Shield:163,0,0,26/73|Cumbrous Crossbow:23,90,500,667,900/53,53|Cursed Blade:62,104,500,800,0/79,57|Cursespeaker's Robe:0,0,109,0/,,77|Cutlass:33,49,500,667,0/37,52|Daggerfoot Shoes:0,140,43,0/,59,59|Dark Blade:33,69,500,690,0/51,72|Dark Staff:/,,108|Dastard Armour:303,276,0,0/67,67|Death Mail:313,285,0,0/67,67|Death Mantle:273,0,76,0/67,,67|Death Mask:0,153,47,0/,48,48|Decorated Helm:151,137,0,0/42,42|Dedalian Crossbow:23,93,700,769,850/56,56|Deerstalker Hood:0,270,0,0/,83|Defiant Tower Shield:183,0,0,26/82|Deified Crest Shield:105,0,29,25/48,,48|Dekharan Crest Shield:94,0,27,25/42,,42|Descry Crest Shield:89,0,26,25/40,,40|Desert Buckler:0,192,0,20/,115|Desert Cap:0,311,0,0/,99|Desert Circlet:0,0,75,0/,,73|Desolate Crossbow:28,113,500,645,1000/89,89|Destroyer Mitts:153,0,0,0/76|Detailed Mitts:116,0,0,0/56|Devotional Sceptre:100/26,,63|Devouring Sceptre:100/,,60|Disintegrating Maul:84,102,800,909,0/109|Divine Crown:197,0,55,0/59,,59|Domed Helm:128,115,0,0/36,36|Double Limb Bow:37,55,500,870,0/,96|Doubled Gauntlets:49,43,0,0/24,24|Dragonscale Boots:0,244,0,0/,101|Drakeskin Boots:0,255,0,0/,108|Dread Hatchet:32,74,500,667,0/84,34|Dread Longsword:54,112,500,833,0/75,53|Dreaming Quarterstaff:97,131,0,714,0/,127,50|Druidic Circlet:0,0,68,0/,,64|Druidic Crown:179,0,50,0/50,,50|Druidic Focus:0,0,62,0/,,91|Druidic Staff:/,,23|Dualstring Bow:19,35,500,870,0/,52|Dueling Wand:/,,108|Dull Hatchet:4,10,500,667,0|Dunerunner Sandals:0,0,63,0/,,78|Dyad Crossbow:10,39,500,645,800/22,22|Edged Buckler:0,92,0,20/,56|Edged Claw:11,38,500,588,0/,52|Effigial Tower Shield:76,0,0,26/32|Elaborate Sandals:0,0,64,0/,,81|Elegant Crossbow:24,111,850,645,850/89,89|Elegant Glaive:17,59,500,833,0/30,14|Elegant Greathelm:274,0,0,0/77|Elegant Greaves:206,0,0,0/72|Elegant Mitts:130,0,0,0/64|Elegant Plate:418,0,0,0/86|Elegant Slippers:0,0,58,0/,,72|Elegant Wraps:0,85,26,0/,48,48|Elementalist Robe:0,0,103,0/,,72|Elite Greathelm:177,0,0,0/48|Embellished Gloves:0,0,37,0/,,64|Ember Greataxe:53,141,500,833,0/70,28|Emblem Crest Shield:34,0,12,25/15,,15|Embossed Boots:0,63,0,0/,23|Embroidered Boots:0,209,0,0/,81|Embroidered Gloves:0,0,39,0/,,67|Empyreal Crest Shield:99,0,28,25/45,,45|Engraved Bracers:0,139,0,0/,76|Engraved Crest Shield:85,0,24,25/38,,38|Engraved Crossbow:30,90,500,625,600/79,79|Engraved Focus:0,0,22,0/,,25|Engraved Helm:136,122,0,0/38,38|Engraved Knife:8,33,1500,625,0/,33,24|Enlightened Robe:0,0,138,0/,,121|Esoteric Crossbow:29,87,500,690,950/60,60|Ethereal Blade:5,10,600,667,0|Evangelist Garb:0,197,63,0/,45,45|Execratus Hammer:41,62,500,690,0/101|Executioner Greataxe:9,38,500,833,0/17,9|Explorer Armour:149,132,0,0/31,31|Exquisite Vest:0,425,0,0/,105|Extended Cleaver:8,25,500,667,0/25,12|Extravagant Crossbow:37,111,500,714,950/79,89,41|Face Mask:0,32,16,0/,10,10|Faithful Leggings:134,0,37,0/47,,47|Falchion:40,67,500,714,0/46,65|Falconer's Jacket:0,248,76,0/,67,67|Familial Talisman:22,37,800,833,0/21,,16|Fanatic Bow:45,75,650,833,0/,163|Fanatic Greathammer:92,125,500,952,0/163|Fang Talisman:74,124,800,833,0/89,,68|Faridun Mask:0,171,52,0/,54,54|Feathered Mitts:149,0,0,0/73|Feathered Raiment:0,0,153,0/,,121|Feathered Robe:0,0,35,0/,,11|Feathered Sandals:0,0,41,0/,,45|Feathered Targe:67,60,0,25/30,30|Feathered Tiara:0,0,54,0/,,48|Felled Greatclub:11,15,500,833,0|Felt Cap:0,58,0,0/,17|Fierce Greathelm:260,0,0,0/73|Fine Bracers:0,105,0,0/,56|Firm Bracers:0,31,0,0/,16|Fishing Rod:9,17,500,833,0|Flamberge:57,118,800,800,0/87,62|Flanged Mace:48,72,500,690,0/134|Flared Boots:0,157,0,0/,60|Flared Mace:36,54,500,690,0/86|Flax Sandals:0,0,51,0/,,60|Flexed Crossbow:24,111,500,625,850/74,74|Flexile Sabatons:113,102,0,0/40,40|Flourished Longsword:45,60,500,833,0/39,29|Flowing Raiment:0,0,153,0/,,121|Flying Spear:47,79,500,645,0/50,127|Forest Crown:136,0,39,0/38,,38|Forge Maul:22,30,500,909,0/23|Forked Claw:10,26,500,645,0/,31|Forked Spear:12,35,500,645,0/17,38|Fortified Hammer:70,86,500,769,0/163|Fortress Sabatons:147,134,0,0/56,56|Fortress Tower Shield:223,0,0,26/99|Frayed Shoes:0,15,10,0/,7,7|Freebooter Cap:0,340,0,0/,115|Frenzied Talisman:26,44,800,769,0/28,,20|Frigid Wand:/,,80|Full Plate:270,0,0,0/54|Fungal Talisman:70,117,800,769,0/96,,70|Fur Plate:66,0,0,0/10|Fur-lined Targe:85,76,0,25/38,38|Furtive Wraps:0,68,21,0/,37,37|Fury Cleaver:30,62,500,645,0/67,27|Fury Talisman:53,98,800,833,0/67,,48|Gallant Helm:169,153,0,0/48,48|Galvanic Wand:/,,46|Gauze Wraps:0,9,6,0/,6,6|Gemini Bow:39,72,500,870,0/,163|Gemini Crossbow:29,118,500,645,800/89,89|Giant Maul:104,156,500,1000,0/108|Gilded Vestments:230,0,65,0/48,,48|Gilt Leggings:113,0,32,0/40,,40|Glacial Fortress:223,0,0,26/99|Gladiator Armour:245,223,0,0/51,51|Gladiatorial Helm:206,187,0,0/63,63|Glass Shank:4,7,1500,541,0|Gleaming Cuffs:94,0,26,0/52,,52|Glorious Plate:467,0,0,0/105|Glowering Crest Shield:107,0,30,25/48,,48|Gold Circlet:0,0,62,0/,,58|Gold Gloves:0,0,42,0/,,73|Goldcast Cuffs:49,0,15,0/24,,24|Golden Blade:3,28,500,909,0|Golden Mail:261,237,0,0/54,54|Golden Shield:0,0,0,25|Golden Targe:145,132,0,25/63,63|Goldwork Sabatons:107,97,0,0/38,38|Goldworked Tower Shield:192,0,0,26/86|Goliath Greathelm:293,0,0,0/82|Gothic Quarterstaff:16,26,1300,769,0/,18,9|Gothic Sword:35,53,500,690,0/49,69|Graceful Quarterstaff:42,78,1200,741,0/,80,32|Grand Bracers:0,155,0,0/,87|Grand Cuisses:89,81,25,0/34,34,34|Grand Manchettes:60,54,17,0/32,32,32|Grand Regalia:182,165,50,0/41,41,41|Grand Spear:56,84,500,714,0/68,109|Grand Targe:105,96,0,25/48,48|Grand Visage:119,109,33,0/36,36,36|Grasping Mail:182,165,50,0/41,41,41|Great Flail:35,58,1000,690,0/79,,32|Greatbow:33,68,650,909,0/66,66|Greatmace:70,117,500,909,0/96|Greatsword:81,190,750,1000,0/114,41|Grim Gloves:0,0,45,0/,,80|Grinning Mask:0,187,57,0/,63,63|Guarded Flail:31,57,1000,714,0/63,,26|Guarded Helm:42,34,0,0/11,11|Guardian Bow:53,88,500,870,0/,163|Guardian Greathelm:306,0,0,0/86|Guardian Quarterstaff:55,92,1000,769,0/,85,34|Guardian Spear:38,79,500,645,0/50,127|Gutspike Buckler:0,163,0,20/,99|Hallowed Crown:151,0,43,0/42,,42|Hallowed Focus:0,0,57,0/,,86|Hallowed Sceptre:100/,,108|Hardened Bracers:0,124,0,0/,67|Hardleather Coat:0,405,0,0/,92|Hardwood Spear:5,9,500,625,0|Hardwood Targe:10,7,0,25|Hatungo Garb:0,226,70,0/,52,52|Havoc Raiment:0,0,131,0/,,105|Hawker's Jacket:0,237,73,0/,54,54|Heartcarver Mantle:261,0,73,0/54,,54|Heartwood Shortbow:41,76,500,800,0/,134|Heavy Bow:45,75,500,870,0/,108|Heavy Crown:97,0,30,0/27,,27|Heavy Greathammer:86,116,500,909,0/104|Heavy Plate:453,0,0,0/94|Heavy Trap:59,88,1000,667,0/,89,89|Hefty Quarterstaff:37,78,1000,800,0/,63,26|Heirloom Cuffs:72,0,21,0/35,,35|Helix Spear:38,71,500,690,0/34,84|Heraldric Tower Shield:111,0,0,26/48|Hermit Garb:0,16,16,0|Heroic Armour:257,234,0,0/58,58|Hewn Mask:0,20,13,0/,7,7|Hexed Blade:27,56,1750,556,0/,78,57|Hexer's Robe:0,0,45,0/,,21|Holy Flail:10,17,1000,690,0/18,,9|Holy Longsword:79,131,500,800,0/95,67|Homeguard Greathelm:260,0,0,0/73|Honed Dagger:22,51,1500,526,0/,88,67|Hooded Mask:0,46,19,0/,15,15|Hook Axe:5,14,500,690,0/9|Hook Trap:40,67,1000,588,0/,87,87|Hooked Claw:16,49,500,645,0/,65|Horned Crown:39,0,16,0/10,,10|Howling Talisman:55,83,900,800,0/63,,45|Hungering Longsword:64,107,500,800,0/78,56|Hunter Hood:0,158,0,0/,48|Hunting Bracers:0,105,0,0/,56|Hunting Coat:0,339,0,0/,77|Hunting Shoes:0,65,22,0/,26,26|Hunting Spear:10,17,500,645,0/9,17|Icicle Flail:24,55,1000,690,0/66,,27|Icicle Staff:/,,80|Imperial Greathelm:374,0,0,0/115|Imperial Robe:0,0,119,0/,,86|Imperial Sword:55,74,500,690,0/80,100|Infernal Crossbow:29,164,500,667,850/89,89|Inquisitor Crown:163,0,46,0/46,,46|Intricate Crest Shield:112,0,31,25/50,,50|Intricate Crossbow:29,101,500,606,700/84,84|Intricate Gloves:0,0,27,0/,,42|Iron Buckler:0,42,0,20/,25|Iron Crown:26,0,13,0/7,,7|Iron Cuirass:115,0,0,0/21|Iron Flail:14,23,1000,690,0/25,,12|Iron Greaves:57,0,0,0/17|Ironclad Vestments:149,0,46,0/31,,31|Ironhead Spear:9,12,500,625,0/,10|Ironmail Gauntlets:64,58,0,0/32,32|Ironwood Greathammer:90,168,500,952,0/163|Ironwood Shortbow:41,76,500,800,0/,134|Ironwood Targe:80,72,0,25/36,36|Itinerant Jacket:0,208,65,0/,48,48|Jade Club:34,56,500,714,0/87|Jade Talisman:92,138,500,909,0/109,,65|Jade Tiara:0,0,73,0/,,71|Jagged Greataxe:39,91,500,870,0/56,23|Jagged Spear:33,61,600,667,0/33,81|Jaw Trap:39,73,1000,588,0/,67,67|Jewelled Gloves:0,0,23,0/,,34|Jingling Buckler:0,135,0,20/,83|Jingling Crest Shield:53,0,17,25/23,,23|Jingling Focus:0,0,47,0/,,73|Juggernaut Plate:355,0,0,0/72|Jungle Tiara:0,0,84,0/,,83|Kalguuran Cuffs:64,0,19,0/32,,32|Kalguuran Forgehammer:33,55,500,690,0|Kalguuran Shortsword:35,74,600,667,0/76,92|Kamasan Tiara:0,0,103,0/,,107|Keth Raiment:0,0,74,0/,,47|Khanda:72,133,500,833,0/100,71|Knight Armour:195,176,0,0/41,41|Knightly Mitts:162,0,0,0/80|Kopis:30,56,800,714,0/42,59|Lace Hood:0,84,0,0/,25|Laced Boots:0,47,0,0/,17|Laced Sandals:0,0,51,0/,,60|Lamellar Mail:230,208,0,0/48,48|Laminate Buckler:0,105,0,20/,64|Lattice Sandals:0,0,27,0/,,23|Lavish Crown:151,0,43,0/42,,42|Layered Gauntlets:27,23,0,0/13,13|Layered Vest:0,379,0,0/,86|Lead Trap:40,61,1000,667,0/,48,48|Leaden Greathammer:53,72,500,909,0/60|Leather Buckler:0,10,0,20|Leather Vest:0,30,0,0|Leatherbound Hood:0,231,0,0/,71|Leatherplate Boots:0,186,0,0/,72|Lethal Trap:36,67,1400,571,0/,83,83|Leyline Focus:0,0,71,0/,,99|Light Halberd:9,23,500,800,0/9|Linen Wraps:0,23,10,0/,13,13|Lionheart Greaves:195,0,0,0/68|Lithe Blade:64,118,500,769,0/89,63|Lizardscale Boots:0,118,0,0/,45|Lizardscale Coat:0,432,0,0/,98|Long Quarterstaff:8,17,1000,741,0/,9|Lumbering Talisman:65,98,500,909,0/60,,43|Lumen Mace:37,62,500,690,0/96|Lunar Quarterstaff:44,91,1000,714,0/,115,46|Lupine Sceptre:100/,,24|Luxurious Robe:0,0,114,0/,,82|Luxurious Slippers:0,0,73,0/,,93|Machete:58,87,500,741,0/74,94|Magus Tiara:0,0,86,0/,,86|Mail Breaker:17,35,1500,556,0/,52,37|Mail Sabatons:22,17,0,0/7,7|Mail Vestments:83,0,30,0/17,,17|Mailed Crown:128,0,37,0/36,,36|Maji Platemail:303,276,0,0/67,67|Maji Talisman:62,115,800,833,0/100,,67|Makeshift Crossbow:6,11,500,625,800|Mammoth Targe:112,102,0,25/50,50|Mantled Mail:230,208,0,0/48,48|Marabout Garb:0,71,30,0/,17,17|Maraketh Cuirass:178,0,0,0/34|Marauding Mace:45,74,500,714,0/163|Marching Mace:35,73,500,741,0/96|Martyr Crown:85,0,27,0/23,,23|Masked Greathelm:341,0,0,0/99|Massive Greathammer:109,147,500,909,0/163|Massive Mitts:187,0,0,0/101|Massive Spear:46,69,500,714,0/40,80|Masterwork Trap:43,71,1000,588,0/,86,100|Mechanised Trap:41,75,1000,571,0/,93,93|Medallion Trap:34,56,1200,588,0/,53,53|Mercenary Greathelm:246,0,0,0/69|Mercenary Targe:89,81,0,25/40,40|Messer:52,78,500,667,0/78,98|Metalworked Tower Shield:154,0,0,26/69|Midnight Dirk:16,49,1700,556,0/,92,72|Militant Bow:46,69,500,833,0/,109|Molten Hammer:74,123,500,714,0/163|Molten Shortsword:62,114,500,690,0/82,102|Monastic Garb:0,223,69,0/,51,51|Montante:67,100,650,870,0/64,46|Monument Greataxe:44,133,500,833,0/80,32|Monument Greaves:206,0,0,0/72|Moon Dagger:9,20,1500,556,0/,25,19|Morning Star:34,51,650,741,0/80|Mortuary Sword:40,67,500,690,0/57,78|Mosaic Targe:94,85,0,25/42,42|Moulded Mitts:89,0,0,0/42|Mystic Raiment:0,0,110,0/,,78|Narrow Hood:0,235,0,0/,73|Nettle Talisman:12,20,1100,800,0/9,,8|Noble Circlet:0,0,78,0/,,77|Noble Greathelm:297,0,0,0/83|Noble Sabatons:141,128,0,0/51,51|Noble Tower Shield:186,0,0,26/83|Oak Buckler:0,105,0,20/,64|Oak Greathammer:14,25,500,952,0/11|Oak Mask:0,115,37,0/,36,36|Obliterator Bow:49,91,500,870,0/,163|Obsidian Dagger:10,29,1600,556,0/,39,29|Occultist Mantle:230,0,65,0/48,,48|Ochre Sceptre:100/,,40|Offering Wand:/,,68|Oiled Jacket:0,187,60,0/,43,43|Omen Crest Shield:66,0,20,25/30,,30|Omen Sceptre:100/12,,25|Ominous Gloves:0,0,34,0/,,56|Opulent Gloves:0,0,48,0/,,87|Oracular Focus:0,0,54,0/,,86|Orichalcum Spear:46,62,500,625,0/41,104|Ornate Buckler:0,124,0,20/,77|Ornate Cuffs:82,0,23,0/41,,41|Ornate Gauntlets:84,77,0,0/42,42|Ornate Greaves:256,0,0,0/93|Ornate Knife:17,68,1500,625,0/,98,78|Ornate Longsword:64,133,500,800,0/93,66|Ornate Mitts:171,0,0,0/87|Ornate Plate:496,0,0,0/121|Ornate Ringmail:749,0,220,0/45,,45|Overclad Armour:273,248,0,0/67,67|Padded Leggings:20,0,10,0/7,,7|Painted Buckler:0,111,0,20/,69|Painted Crest Shield:80,0,23,25/36,,36|Painted Crossbow:28,73,500,625,600/50,50|Painted Tower Shield:33,0,0,26/11|Paragon Greathelm:357,0,0,0/107|Paralysing Staff:/,,96|Pariah Mask:0,137,43,0/,42,42|Parrying Dagger:14,49,1500,556,0/,62,44|Patchwork Vest:0,320,0,0/,72|Pathfinder Coat:0,96,0,0/,21|Pauascale Gloves:0,0,34,0/,,56|Pearl Buckler:0,116,0,20/,71|Pelage Targe:21,17,0,25/9,9|Pelt Leggings:73,0,22,0/26,,26|Pelt Mantle:59,0,24,0/12,,12|Perching Staff:/,,114|Permafrost Staff:/,,114|Phalanx Tower Shield:171,0,0,26/77|Phantom Kris:14,43,1500,571,0/,57,40|Pict Claw:4,16,500,588,0/,14|Piercing Claw:23,68,500,625,0/,97|Piercing Crossbow:17,78,850,645,850/49,49|Pilgrim Vestments:25,0,16,0|Pious Leggings:126,0,35,0/45,,45|Pious Quarterstaff:59,98,1000,769,0/,112,68|Plate Gauntlets:64,58,0,0/32,32|Plate Piercer:24,50,1500,556,0/,94,74|Plated Buckler:0,31,0,20/,18|Plated Claw:13,31,500,625,0/,41|Plated Greaves:174,0,0,0/60|Plated Mace:17,36,500,741,0/48|Plated Mitts:116,0,0,0/56|Plated Vestments:249,0,70,0/52,,52|Plumed Cap:0,279,0,0/,86|Plumed Focus:0,0,36,0/,,52|Pointed Maul:62,93,650,909,0/80|Polished Bracers:0,170,0,0/,101|Polished Targe:94,85,0,25/42,42|Precise Greathammer:74,101,800,870,0/102|Primal Markings:0,268,82,0/,67,67|Primal Talisman:33,49,900,800,0/34,,25|Primordial Blade:64,119,700,800,0/84,84|Primordial Wand:/,,101|Profane Cleaver:28,73,500,667,0/79,32|Pronged Spear:24,71,500,645,0/46,115|Protector Bow:35,53,500,870,0/,86|Pyrophyte Staff:/,,31|Quartered Crest Shield:102,0,29,25/46,,46|Quickslip Shoes:0,134,41,0/,56,56|Quilted Vest:0,49,0,0/,10|Rabid Talisman:32,59,800,833,0/40,,29|Radiant Focus:0,0,51,0/,,81|Raider Plate:150,0,0,0/28|Rambler Jacket:0,248,76,0/,67,67|Rampart Tower Shield:96,0,0,26/42|Rattling Sceptre:100|Ravenous Staff:/,,114|Rawhide Boots:0,15,0,0|Razor Quarterstaff:62,104,1000,741,0/,127,50|Razorglass Claw:23,54,500,625,0/,80|Reaching Quarterstaff:34,70,1000,741,0/,63,26|Reaping Staff:/,,68|Reaver Glaive:39,103,500,833,0/63,26|Reckoner Jacket:0,234,72,0/,58,58|Recurve Bow:15,31,500,909,0/,31|Reefsteel Greaves:174,0,0,0/60|Refined Bracers:0,124,0,0/,67|Refined Trap:36,59,1000,588,0/,54,64|Reflecting Staff:/,,114|Regalia Longsword:63,104,500,800,0/68,48|Rending Halberd:24,83,650,833,0/47,20|Rending Staff:/,,60|Revered Vestments:257,0,72,0/58,,58|Rhoahide Coat:0,168,0,0/,37|Rider Bow:36,61,500,833,0/,91|Ridged Buckler:0,55,0,20/,33|Riding Coat:0,359,0,0/,82|Righteous Cuffs:75,0,21,0/37,,37|Ring Flail:23,44,1000,690,0/54,,23|Ring Mail:195,176,0,0/41,41|Ringed Buckler:0,79,0,20/,48|Ringmail Gauntlets:14,11,0,0/6,6|Rippled Longsword:18,38,800,800,0/21,16|Ritual Dagger:20,53,1600,588,0/,100,80|Ritual Sword:26,49,500,833,0/29,21|River Raiment:0,0,119,0/,,86|Riveted Mitts:38,0,0,0/16|Roaring Staff:/,,87|Roaring Talisman:55,92,800,833,0/62,,44|Robust Crossbow:22,86,500,690,750/48,48|Rogue Armour:63,53,0,0/13,13|Rope Cuffs:13,0,6,0/6,,6|Rotted Hood:0,210,0,0/,64|Rotwood Oar:/,,114|Rough Greaves:22,0,0,0|Royal Tower Shield:203,0,0,26/91|Rugged Cuirass:376,0,0,0/77|Ruination Maul:95,116,800,909,0/163|Runed Focus:0,0,42,0/,,64|Runefather's Grasping Mail:/57,57,57|Runeforged Abyssal Cuirass:248,0,0,0/121|Runeforged Adherent Cuffs:39,0,11,0/55,,55|Runeforged Adherent's Raiment:0,0,107,0/,,94|Runeforged Adorned Coat:0,203,0,0/,121|Runeforged Adorned Gloves:0,0,39,0/,,76|Runeforged Adorned Wraps:0,65,20,0/,41,41|Runeforged Aegis Buckler:0,111,0,20/,86|Runeforged Aged Cuffs:27,0,10,0/13,,13|Runeforged Altar Robe:0,0,95,0/,,65|Runeforged Ancestor Tower Shield:160,0,0,26/71|Runeforged Ancestral Mail:214,194,0,0/44,44|Runeforged Ancestral Tiara:0,0,47,0/,,115|Runeforged Anchorite Garb:0,132,46,0/,31,31|Runeforged Ancient Buckler:0,155,0,20/,107|Runeforged Ancient Cuffs:66,0,18,0/48,,48|Runeforged Ancient Mitts:110,0,0,0/67|Runeforged Antler Focus:0,0,18,0/,,17|Runeforged Apostle Leggings:88,0,25,0/51,,51|Runeforged Arcane Raiment:0,0,113,0/,,116|Runeforged Arced Blade:46,86,500,714,0/55,40|Runeforged Archon Crown:152,0,42,0/48,,48|Runeforged Array Buckler:0,122,0,20/,83|Runeforged Arrayed Focus:0,0,43,0/,,77|Runeforged Ascetic Garb:0,197,63,0/,45,45|Runeforged Assassin Garb:0,124,38,0/,67,67|Runeforged Attuned Focus:0,0,46,0/,,81|Runeforged Aureate Targe:89,81,0,25/45,45|Runeforged Austere Garb:0,246,75,0/,67,67|Runeforged Avian Mask:0,125,39,0/,46,46|Runeforged Avian Targe:86,78,0,25/48,48|Runeforged Barbed Bracers:0,148,0,0/,94|Runeforged Barbed Spear:78,145,600,667,0/31,76|Runeforged Baroque Gloves:0,0,34,0/,,67|Runeforged Baroque Targe:86,78,0,25/54,54|Runeforged Barricade Tower Shield:62,0,0,26/25|Runeforged Bastard Sword:52,96,500,741,0/53,38|Runeforged Bastion Sabatons:118,107,0,0/44,44|Runeforged Beaded Circlet:0,0,35,0/,,25|Runeforged Belted Coat:0,316,0,0/,116|Runeforged Blacksteel Crest Shield:52,0,15,25/63,,63|Runeforged Blacksteel Gauntlets:36,33,0,0/55,55|Runeforged Blacksteel Sabatons:64,59,0,0/59,59|Runeforged Blacksteel Tower Shield:153,0,0,26/86|Runeforged Bladed Shoes:0,103,32,0/,45,45|Runeforged Bladeguard Buckler:0,111,0,20/,86|Runeforged Blazon Crest Shield:10,0,6,25|Runeforged Bloodletting Dagger:20,53,1600,588,0/,58,41|Runeforged Bold Sabatons:114,103,0,0/45,45|Runeforged Bolstered Mitts:75,0,0,0/35|Runeforged Bombard Crossbow:20,94,500,645,750/54,54|Runeforged Bone Raiment:0,0,54,0/,,28|Runeforged Bound Bracers:0,42,0,0/,22|Runeforged Bound Cuffs:84,0,23,0/44,,44|Runeforged Bound Sandals:0,0,64,0/,,86|Runeforged Braced Sabatons:41,35,0,0/14,14|Runeforged Braced Tower Shield:50,0,0,26/19|Runeforged Brigand Mask:0,160,49,0/,50,50|Runeforged Brimmed Helm:26,20,0,0/7,7|Runeforged Bronze Greaves:74,0,0,0/23|Runeforged Buckled Wraps:0,58,19,0/,32,32|Runeforged Bulwark Greaves:229,0,0,0/86|Runeforged Bulwark Tower Shield:144,0,0,26/77|Runeforged Burnished Gauntlets:75,68,0,0/37,37|Runeforged Cabalist Helm:121,109,0,0/42,42|Runeforged Carved Greaves:178,0,0,0/78|Runeforged Carved Targe:89,81,0,25/40,40|Runeforged Cavalry Boots:0,146,0,0/,93|Runeforged Ceremonial Robe:0,0,117,0/,,98|Runeforged Chain Mail:25,16,0,0|Runeforged Chain Tiara:0,0,47,0/,,38|Runeforged Champion Cuirass:402,0,0,0/92|Runeforged Champion Helm:186,169,0,0/59,59|Runeforged Changeling Talisman:83,138,800,800,0/45,,32|Runeforged Charmed Shoes:0,81,25,0/,51,51|Runeforged Chieftain Cuirass:390,0,0,0/80|Runeforged Chiseled Targe:61,54,0,25/27,27|Runeforged Cinched Boots:0,209,0,0/,86|Runeforged Clandestine Jacket:0,208,65,0/,48,48|Runeforged Cleric Vestments:195,0,57,0/41,,41|Runeforged Cloaked Mail:121,107,0,0/25,25|Runeforged Closed Helm:128,115,0,0/36,36|Runeforged Colosseum Plate:418,0,0,0/86|Runeforged Commander Gauntlets:66,60,0,0/48,48|Runeforged Commander Greathelm:233,0,0,0/64|Runeforged Composite Bow:53,88,500,833,0/,97|Runeforged Conjurer Mantle:245,0,68,0/67,,67|Runeforged Conqueror Plate:496,0,0,0/116|Runeforged Corsair Cap:0,210,0,0/,64|Runeforged Corsair Coat:0,406,0,0/,121|Runeforged Corsair Vest:0,320,0,0/,72|Runeforged Corvus Mantle:223,0,62,0/65,,65|Runeforged Covered Sabatons:96,86,0,0/34,34|Runeforged Covert Hood:0,235,0,0/,81|Runeforged Cowled Helm:80,70,0,0/22,22|Runeforged Crescent Quarterstaff:76,159,1000,714,0/,56,23|Runeforged Crescent Targe:50,44,0,25/22,22|Runeforged Crone Knife:27,55,1700,556,0/,55,55|Runeforged Crucible Tower Shield:145,0,0,26/64|Runeforged Crude Bow:42,62,500,833,0/,97|Runeforged Crumbling Maul:96,117,800,909,0/97|Runeforged Cryptic Crown:86,0,24,0/63,,63|Runeforged Cryptic Helm:154,140,0,0/54,54|Runeforged Cryptic Leggings:59,0,16,0/59,,59|Runeforged Crystal Focus:0,0,29,0/,,38|Runeforged Cultist Crown:54,0,19,0/15,,15|Runeforged Cultist Focus:0,0,50,0/,,83|Runeforged Cultist Gauntlets:89,81,0,0/52,52|Runeforged Cultist Greathammer:131,178,500,952,0/72|Runeforged Daggerfoot Shoes:0,56,17,0/,59,59|Runeforged Dastard Armour:180,164,0,0/67,67|Runeforged Death Mail:120,109,0,0/67,67|Runeforged Death Mantle:191,0,53,0/67,,67|Runeforged Death Mask:0,138,42,0/,48,48|Runeforged Decorated Helm:151,137,0,0/42,42|Runeforged Deerstalker Hood:0,227,0,0/,83|Runeforged Defiant Tower Shield:165,0,0,26/82|Runeforged Deified Crest Shield:84,0,24,25/48,,48|Runeforged Dekharan Crest Shield:79,0,22,25/42,,42|Runeforged Desert Buckler:0,87,0,20/,115|Runeforged Desert Cap:0,243,0,0/,99|Runeforged Destroyer Mitts:141,0,0,0/76|Runeforged Detailed Mitts:116,0,0,0/56|Runeforged Divine Crown:186,0,52,0/59,,59|Runeforged Doubled Gauntlets:49,43,0,0/24,24|Runeforged Dragonscale Boots:0,222,0,0/,101|Runeforged Drakeskin Boots:0,124,0,0/,108|Runeforged Druidic Crown:168,0,47,0/50,,50|Runeforged Druidic Focus:0,0,55,0/,,91|Runeforged Dualstring Bow:45,83,650,870,0/,97|Runeforged Dunerunner Sandals:0,0,58,0/,,78|Runeforged Dyad Crossbow:27,109,700,645,800/40,40|Runeforged Edged Buckler:0,92,0,20/,56|Runeforged Effigial Tower Shield:76,0,0,26/32|Runeforged Elaborate Sandals:0,0,58,0/,,81|Runeforged Elegant Focus:0,0,49,0/,,77|Runeforged Elegant Greathelm:252,0,0,0/77|Runeforged Elegant Greaves:189,0,0,0/72|Runeforged Elegant Plate:401,0,0,0/86|Runeforged Elegant Slippers:0,0,51,0/,,72|Runeforged Elegant Wraps:0,60,18,0/,48,48|Runeforged Elementalist Robe:0,0,103,0/,,72|Runeforged Elite Greathelm:177,0,0,0/48|Runeforged Emblem Crest Shield:34,0,12,25/15,,15|Runeforged Embossed Boots:0,63,0,0/,23|Runeforged Embroidered Boots:0,188,0,0/,81|Runeforged Embroidered Gloves:0,0,39,0/,,67|Runeforged Empyreal Crest Shield:89,0,25,25/45,,45|Runeforged Engraved Bracers:0,128,0,0/,76|Runeforged Engraved Focus:0,0,22,0/,,25|Runeforged Enlightened Robe:0,0,62,0/,,121|Runeforged Explorer Armour:149,132,0,0/31,31|Runeforged Exquisite Vest:0,340,0,0/,105|Runeforged Face Mask:0,32,16,0/,10,10|Runeforged Faithful Leggings:126,0,35,0/47,,47|Runeforged Falconer's Jacket:0,186,57,0/,67,67|Runeforged Familial Talisman:53,88,800,833,0/45,,32|Runeforged Faridun Mask:0,133,41,0/,54,54|Runeforged Feathered Mitts:137,0,0,0/73|Runeforged Feathered Raiment:0,0,132,0/,,121|Runeforged Feathered Robe:0,0,35,0/,,11|Runeforged Feathered Sandals:0,0,41,0/,,45|Runeforged Feathered Targe:67,60,0,25/30,30|Runeforged Feathered Tiara:0,0,54,0/,,48|Runeforged Felled Greatclub:118,160,500,833,0/68|Runeforged Felt Cap:0,58,0,0/,17|Runeforged Fierce Greathelm:260,0,0,0/73|Runeforged Fine Bracers:0,105,0,0/,56|Runeforged Firm Bracers:0,31,0,0/,16|Runeforged Flared Boots:0,157,0,0/,60|Runeforged Flax Sandals:0,0,51,0/,,60|Runeforged Flexile Sabatons:113,102,0,0/40,40|Runeforged Flowing Raiment:0,0,91,0/,,121|Runeforged Forge Maul:126,171,1000,909,0/72|Runeforged Forked Spear:8,57,700,625,0/31,76|Runeforged Fortress Sabatons:129,117,0,0/56,56|Runeforged Fortress Tower Shield:156,0,0,26/99|Runeforged Frayed Shoes:0,15,10,0/,7,7|Runeforged Freebooter Cap:0,154,0,0/,115|Runeforged Full Plate:270,0,0,0/54|Runeforged Fur Plate:66,0,0,0/10|Runeforged Furtive Wraps:0,68,21,0/,37,37|Runeforged Gallant Helm:152,138,0,0/48,48|Runeforged Gauze Wraps:0,9,6,0/,6,6|Runeforged Gilded Vestments:230,0,65,0/48,,48|Runeforged Gilt Leggings:113,0,32,0/40,,40|Runeforged Gladiator Armour:221,201,0,0/51,51|Runeforged Gladiatorial Helm:150,137,0,0/46,46|Runeforged Glass Shank:30,56,1500,541,0/,58,41|Runeforged Gleaming Cuffs:93,0,26,0/52,,52|Runeforged Glorious Plate:351,0,0,0/105|Runeforged Glowering Crest Shield:86,0,24,25/48,,48|Runeforged Gold Circlet:0,0,62,0/,,58|Runeforged Gold Gloves:0,0,33,0/,,73|Runeforged Goldcast Cuffs:49,0,15,0/24,,24|Runeforged Golden Mail:235,214,0,0/54,54|Runeforged Golden Targe:57,52,0,25/63,63|Runeforged Goldworked Tower Shield:153,0,0,26/86|Runeforged Goliath Greathelm:263,0,0,0/82|Runeforged Gothic Quarterstaff:72,120,1300,714,0/,54,23|Runeforged Grand Bracers:0,109,0,0/,87|Runeforged Grand Cuisses:67,61,19,0/34,34,34|Runeforged Grand Manchettes:15,14,4,0/32,32,32|Runeforged Grand Regalia:182,165,50,0/41,41,41|Runeforged Grand Targe:84,77,0,25/48,48|Runeforged Grand Visage:113,103,31,0/36,36,36|Runeforged Grasping Mail:232,211,0,0/61,61|Runeforged Grim Gloves:0,0,42,0/,,80|Runeforged Grinning Mask:0,78,24,0/,63,63|Runeforged Guarded Helm:42,34,0,0/11,11|Runeforged Guardian Greathelm:245,0,0,0/86|Runeforged Gutspike Buckler:0,114,0,20/,99|Runeforged Hallowed Crown:127,0,36,0/42,,42|Runeforged Hallowed Focus:0,0,43,0/,,86|Runeforged Hardened Bracers:0,124,0,0/,67|Runeforged Hardleather Coat:0,365,0,0/,92|Runeforged Hardwood Spear:24,45,500,625,0/23,56|Runeforged Hardwood Targe:10,7,0,25|Runeforged Hatungo Garb:0,181,56,0/,52,52|Runeforged Havoc Raiment:0,0,88,0/,,105|Runeforged Hawker's Jacket:0,209,64,0/,54,54|Runeforged Heartcarver Mantle:230,0,64,0/54,,54|Runeforged Heavy Crown:97,0,30,0/27,,27|Runeforged Heavy Plate:363,0,0,0/94|Runeforged Heraldric Tower Shield:111,0,0,26/48|Runeforged Hermit Garb:0,16,16,0|Runeforged Heroic Armour:193,175,0,0/58,58|Runeforged Hewn Mask:0,20,13,0/,7,7|Runeforged Hexer's Robe:0,0,45,0/,,21|Runeforged Hooded Mask:0,46,19,0/,15,15|Runeforged Horned Crown:39,0,16,0/10,,10|Runeforged Hunter Hood:0,158,0,0/,48|Runeforged Hunting Shoes:0,65,22,0/,26,26|Runeforged Hunting Spear:65,108,500,645,0/23,54|Runeforged Imperial Greathelm:169,0,0,0/115|Runeforged Imperial Robe:0,0,119,0/,,86|Runeforged Inquisitor Crown:157,0,44,0/46,,46|Runeforged Intricate Crest Shield:106,0,29,25/50,,50|Runeforged Intricate Gloves:0,0,27,0/,,42|Runeforged Iron Buckler:0,42,0,20/,25|Runeforged Iron Crown:26,0,13,0/7,,7|Runeforged Iron Cuirass:115,0,0,0/21|Runeforged Iron Greaves:57,0,0,0/17|Runeforged Ironclad Vestments:149,0,46,0/31,,31|Runeforged Ironhead Spear:40,54,500,625,0/23,54|Runeforged Itinerant Jacket:0,192,60,0/,48,48|Runeforged Jade Tiara:0,0,73,0/,,71|Runeforged Jewelled Gloves:0,0,23,0/,,34|Runeforged Jingling Buckler:0,124,0,20/,83|Runeforged Jingling Crest Shield:53,0,17,25/23,,23|Runeforged Juggernaut Plate:355,0,0,0/72|Runeforged Jungle Tiara:0,0,67,0/,,83|Runeforged Kalguuran Cuffs:64,0,19,0/32,,32|Runeforged Kalguuran Forgehammer:59,99,500,571,0|Runeforged Kamasan Tiara:0,0,97,0/,,107|Runeforged Keth Raiment:0,0,74,0/,,47|Runeforged Knight Armour:195,176,0,0/41,41|Runeforged Knightly Mitts:153,0,0,0/80|Runeforged Lace Hood:0,84,0,0/,25|Runeforged Laced Boots:0,47,0,0/,17|Runeforged Lamellar Mail:230,208,0,0/48,48|Runeforged Laminate Buckler:0,105,0,20/,64|Runeforged Lattice Sandals:0,0,27,0/,,23|Runeforged Lavish Crown:151,0,43,0/42,,42|Runeforged Layered Gauntlets:27,23,0,0/13,13|Runeforged Layered Vest:0,364,0,0/,86|Runeforged Leaden Greathammer:121,164,500,909,0/60,,50|Runeforged Leather Buckler:0,10,0,20|Runeforged Leather Vest:0,30,0,0|Runeforged Leatherbound Hood:0,231,0,0/,71|Runeforged Leatherplate Boots:0,186,0,0/,72|Runeforged Leyline Focus:0,0,47,0/,,99|Runeforged Linen Wraps:0,23,10,0/,13,13|Runeforged Lizardscale Boots:0,118,0,0/,45|Runeforged Lizardscale Coat:0,345,0,0/,98|Runeforged Long Quarterstaff:20,42,1000,741,0/,54,23|Runeforged Luxurious Slippers:0,0,45,0/,,93|Runeforged Magus Focus:0,0,43,0/,,86|Runeforged Magus Tiara:0,0,69,0/,,86|Runeforged Mail Sabatons:22,17,0,0/7,7|Runeforged Mail Vestments:83,0,30,0/17,,17|Runeforged Makeshift Crossbow:69,128,500,625,800/39,39|Runeforged Mammoth Targe:106,97,0,25/50,50|Runeforged Mantled Mail:221,200,0,0/48,48|Runeforged Marabout Garb:0,71,30,0/,17,17|Runeforged Maraketh Cuirass:178,0,0,0/34|Runeforged Marching Mace:49,101,750,741,0/114|Runeforged Martyr Crown:85,0,27,0/23,,23|Runeforged Masked Greathelm:279,0,0,0/99|Runeforged Massive Mitts:78,0,0,0/101|Runeforged Monastic Garb:0,201,62,0/,51,51|Runeforged Monument Greaves:206,0,0,0/72|Runeforged Morning Star:98,147,650,741,0/114|Runeforged Mosaic Targe:94,85,0,25/42,42|Runeforged Moulded Mitts:89,0,0,0/42|Runeforged Mystic Raiment:0,0,110,0/,,78|Runeforged Nettle Talisman:47,78,1100,800,0/45,,32|Runeforged Noble Circlet:0,0,78,0/,,77|Runeforged Noble Greathelm:238,0,0,0/83|Runeforged Noble Sabatons:95,87,0,0/51,51|Runeforged Noble Tower Shield:171,0,0,26/83|Runeforged Oak Greathammer:62,116,500,952,0/68|Runeforged Occultist Mantle:193,0,55,0/48,,48|Runeforged Omen Crest Shield:66,0,20,25/30,,30|Runeforged Opulent Gloves:0,0,33,0/,,87|Runeforged Ornate Buckler:0,124,0,20/,77|Runeforged Ornate Cuffs:69,0,19,0/41,,41|Runeforged Ornate Gauntlets:78,70,0,0/42,42|Runeforged Ornate Greaves:161,0,0,0/93|Runeforged Ornate Mitts:120,0,0,0/87|Runeforged Ornate Plate:327,0,0,0/121|Runeforged Overclad Armour:136,124,0,0/67,67|Runeforged Padded Leggings:20,0,10,0/7,,7|Runeforged Painted Tower Shield:33,0,0,26/11|Runeforged Paragon Greathelm:351,0,0,0/107|Runeforged Pariah Mask:0,126,39,0/,42,42|Runeforged Pathfinder Coat:0,96,0,0/,21|Runeforged Pauascale Gloves:0,0,34,0/,,56|Runeforged Pearl Buckler:0,116,0,20/,71|Runeforged Pelage Targe:21,17,0,25/9,9|Runeforged Pelt Leggings:73,0,22,0/26,,26|Runeforged Pelt Mantle:59,0,24,0/12,,12|Runeforged Phalanx Tower Shield:171,0,0,26/77|Runeforged Piercing Crossbow:27,129,1200,645,850/74,74|Runeforged Pilgrim Vestments:25,0,16,0|Runeforged Pious Leggings:114,0,32,0/45,,45|Runeforged Plate Gauntlets:64,58,0,0/32,32|Runeforged Plated Buckler:0,31,0,20/,18|Runeforged Plated Vestments:199,0,56,0/52,,52|Runeforged Plumed Cap:0,223,0,0/,86|Runeforged Plumed Focus:0,0,36,0/,,52|Runeforged Pointed Maul:114,172,650,909,0/114|Runeforged Polished Bracers:0,77,0,0/,101|Runeforged Polished Targe:79,72,0,25/42,42|Runeforged Primal Markings:0,236,72,0/,67,67|Runeforged Quartered Crest Shield:94,0,26,25/46,,46|Runeforged Quickslip Shoes:0,132,40,0/,56,56|Runeforged Quilted Vest:0,49,0,0/,10|Runeforged Raider Plate:150,0,0,0/28|Runeforged Rambler Jacket:0,223,68,0/,67,67|Runeforged Rampart Tower Shield:96,0,0,26/42|Runeforged Rawhide Boots:0,15,0,0|Runeforged Reckoner Jacket:0,199,61,0/,58,58|Runeforged Recurve Bow:41,84,500,909,0/,72|Runeforged Reefsteel Greaves:174,0,0,0/60|Runeforged Refined Bracers:0,119,0,0/,67|Runeforged Revered Vestments:193,0,54,0/58,,58|Runeforged Rhoahide Coat:0,168,0,0/,37|Runeforged Ridged Buckler:0,55,0,20/,33|Runeforged Righteous Cuffs:75,0,21,0/37,,37|Runeforged Ringed Buckler:0,79,0,20/,48|Runeforged Ringmail Gauntlets:14,11,0,0/6,6|Runeforged River Raiment:0,0,114,0/,,86|Runeforged Riveted Mitts:38,0,0,0/16|Runeforged Rogue Armour:63,53,0,0/13,13|Runeforged Rope Cuffs:13,0,6,0/6,,6|Runeforged Rough Greaves:22,0,0,0|Runeforged Royal Tower Shield:193,0,0,26/91|Runeforged Runed Focus:0,0,42,0/,,64|Runeforged Runner Vest:0,362,0,0/,94|Runeforged Rusted Cuirass:45,0,0,0|Runeforged Rusted Greathelm:29,0,0,0|Runeforged Sacramental Robe:0,0,142,0/,,121|Runeforged Sacred Focus:0,0,68,0/,,107|Runeforged Sacrificial Mantle:160,0,48,0/33,,33|Runeforged Sacrificial Regalia:200,182,56,0/72,72,72|Runeforged Saintly Crown:139,0,39,0/54,,54|Runeforged Sanctuary Sword:57,95,500,690,0/41,58|Runeforged Sandsworn Sandals:0,0,69,0/,,101|Runeforged Sandsworn Tiara:0,0,75,0/,,77|Runeforged Scale Mail:164,147,0,0/34,34|Runeforged Scalper's Jacket:0,154,51,0/,35,35|Runeforged Scholar's Raiment:0,0,113,0/,,92|Runeforged Scoundrel Jacket:0,176,57,0/,41,41|Runeforged Scout's Vest:0,240,0,0/,54|Runeforged Seastorm Mantle:112,0,31,0/67,,67|Runeforged Sectarian Crest Shield:61,0,19,25/27,,27|Runeforged Sectioned Bracers:0,68,0,0/,36|Runeforged Secured Leggings:41,0,15,0/14,,14|Runeforged Secured Wraps:0,34,10,0/,55,55|Runeforged Seer Crest Shield:88,0,25,25/39,,39|Runeforged Sekhema Sandals:0,0,34,0/,,108|Runeforged Sekheman Crest Shield:86,0,24,25/54,,54|Runeforged Sentinel Greathelm:274,0,0,0/77|Runeforged Serpentscale Boots:0,170,0,0/,78|Runeforged Serpentscale Coat:0,260,0,0/,59|Runeforged Shabby Hood:0,19,0,0|Runeforged Shaded Mask:0,137,43,0/,42,42|Runeforged Shaman Mantle:129,0,41,0/26,,26|Runeforged Shamanistic Leggings:113,0,32,0/44,,44|Runeforged Shielded Helm:97,87,0,0/27,27|Runeforged Shortbow:30,56,500,800,0/,68|Runeforged Shortsword:74,110,500,645,0/40,55|Runeforged Shrouded Mail:245,223,0,0/67,67|Runeforged Shrouded Vest:0,128,0,0/,28|Runeforged Sigil Crest Shield:20,0,9,25/8,,8|Runeforged Signet Cuffs:78,0,22,0/42,,42|Runeforged Silk Robe:0,0,64,0/,,37|Runeforged Silk Slippers:0,0,36,0/,,38|Runeforged Sirenscale Gloves:0,0,21,0/,,101|Runeforged Skycrown Tiara:0,0,85,0/,,91|Runeforged Sleek Jacket:0,114,35,0/,67,67|Runeforged Slim Mace:103,155,500,690,0/68|Runeforged Slipstrike Vest:0,226,0,0/,121|Runeforged Smuggler Coat:0,359,0,0/,82|Runeforged Soaring Mask:0,169,52,0/,59,59|Runeforged Soaring Targe:113,103,0,25/59,59|Runeforged Soldier Cuirass:258,0,0,0/121|Runeforged Soldier Greathelm:80,0,0,0/19|Runeforged Solid Mask:0,115,37,0/,36,36|Runeforged Sombre Gloves:0,0,15,0/,,17|Runeforged Sorcerous Tiara:0,0,70,0/,,99|Runeforged Spiked Bracers:0,113,0,0/,73|Runeforged Spiked Buckler:0,64,0,20/,38|Runeforged Spiked Club:60,99,500,714,0/72|Runeforged Spikeward Buckler:0,104,0,20/,77|Runeforged Spined Bracers:0,79,0,0/,42|Runeforged Spiral Wraps:0,43,15,0/,24,24|Runeforged Spired Greathelm:149,0,0,0/40|Runeforged Spiritbone Crown:128,0,37,0/36,,36|Runeforged Splintered Tower Shield:18,0,0,26|Runeforged Stacked Sabatons:73,65,0,0/26,26|Runeforged Stalking Bracers:0,139,0,0/,80|Runeforged Steel Plate:228,0,0,0/45|Runeforged Steelmail Gauntlets:84,76,0,0/44,44|Runeforged Steelpoint Quarterstaff:87,161,1000,741,0/,56,23|Runeforged Steelpoint Shoes:0,86,28,0/,34,34|Runeforged Stitched Gloves:0,0,18,0/,,22|Runeforged Stocky Mitts:15,0,0,0|Runeforged Stoic Crest Shield:94,0,27,25/42,,42|Runeforged Stone Cuirass:417,0,0,0/98|Runeforged Stone Greaves:133,0,0,0/45|Runeforged Stone Targe:94,85,0,25/46,46|Runeforged Stone Tower Shield:119,0,0,26/52|Runeforged Stratified Targe:82,74,0,25/37,37|Runeforged Straw Sandals:0,0,14,0|Runeforged Strider Vest:0,379,0,0/,86|Runeforged Studded Boots:0,102,0,0/,39|Runeforged Studded Greatclub:81,214,500,870,0/68|Runeforged Studded Sandals:0,0,58,0/,,72|Runeforged Studded Targe:34,29,0,25/15,15|Runeforged Studded Vest:0,194,0,0/,43|Runeforged Sturdy Crossbow:30,271,500,667,750/39,39|Runeforged Suede Bracers:0,10,0,0|Runeforged Swathed Cap:0,127,0,0/,38|Runeforged Swiftstalker Coat:0,442,0,0/,121|Runeforged Tasalian Focus:0,0,36,0/,,115|Runeforged Tasalian Greaves:127,0,0,0/108|Runeforged Tattered Robe:0,0,28,0|Runeforged Tawhoan Tower Shield:112,0,0,26/115|Runeforged Tempered Mitts:49,0,0,0/22|Runeforged Temple Maul:59,122,500,769,0/76,40|Runeforged Tense Crossbow:41,75,500,625,850/39,39|Runeforged Thane Mail:267,243,0,0/67,67|Runeforged Threaded Shoes:0,35,15,0/,14,14|Runeforged Tideseer Mantle:218,0,63,0/45,,45|Runeforged Titan Mitts:137,0,0,0/67|Runeforged Tonal Focus:0,0,26,0/,,33|Runeforged Torn Gloves:0,0,9,0|Runeforged Totemic Greaves:207,0,0,0/81|Runeforged Tournament Mail:232,211,0,0/65,65|Runeforged Trailblazer Armour:199,181,0,0/52,52|Runeforged Trapper Hood:0,320,0,0/,107|Runeforged Treerunner Shoes:0,98,30,0/,44,44|Runeforged Tribal Mask:0,87,30,0/,27,27|Runeforged Trimmed Greaves:112,0,0,0/38|Runeforged Twig Circlet:0,0,19,0|Runeforged Twig Focus:0,0,12,0|Runeforged Twilight Tiara:0,0,75,0/,,83|Runeforged Umbral Garb:0,236,72,0/,65,65|Runeforged Utility Wraps:0,70,22,0/,42,42|Runeforged Utzaal Cuirass:446,0,0,0/121|Runeforged Vaal Crest Shield:126,0,35,25/59,,59|Runeforged Vaal Cuirass:298,0,0,0/60|Runeforged Vaal Gloves:0,0,49,0/,,94|Runeforged Vaal Greaves:253,0,0,0/101|Runeforged Vaal Mitts:169,0,0,0/94|Runeforged Vaal Tower Shield:221,0,0,26/107|Runeforged Vaal Wraps:0,85,26,0/,52,52|Runeforged Vagabond Armour:83,71,0,0/17,17|Runeforged Veiled Mask:0,75,27,0/,23,23|Runeforged Velour Shoes:0,102,32,0/,40,40|Runeforged Velvet Cap:0,248,0,0/,77|Runeforged Venerated Mantle:221,0,62,0/51,,51|Runeforged Vermeil Circlet:0,0,68,0/,,64|Runeforged Veteran Sabatons:133,121,0,0/47,47|Runeforged Vicious Talisman:112,187,800,800,0/74,,52|Runeforged Vile Robe:0,0,66,0/,,121|Runeforged Viper Cap:0,179,0,0/,54|Runeforged Visored Helm:54,46,0,0/15,15|Runeforged Voodoo Focus:0,0,34,0/,,48|Runeforged Votive Raiment:0,0,83,0/,,54|Runeforged Wanderer Shoes:0,115,35,0/,47,47|Runeforged War Spear:61,101,500,645,0/23,56|Runeforged War Wraps:0,76,23,0/,44,44|Runeforged Warded Helm:172,156,0,0/50,50|Runeforged Warden Bow:38,63,500,870,0/,72|Runeforged Warlock Leggings:139,0,39,0/56,,56|Runeforged Warlord Cuirass:466,0,0,0/121|Runeforged Warmonger Greathelm:305,0,0,0/91|Runeforged Warpick:78,106,700,714,0/68|Runeforged Warrior Greathelm:191,0,0,0/52|Runeforged Waxed Jacket:0,53,25,0/,13,13|Runeforged Wayfarer Jacket:0,114,41,0/,26,26|Runeforged Wayward Crest Shield:80,0,23,25/36,,36|Runeforged Weaver Leggings:96,0,28,0/34,,34|Runeforged Whorl Focus:0,0,47,0/,,73|Runeforged Wicker Tiara:0,0,29,0/,,17|Runeforged Winged Spear:0,133,500,625,0/23,56|Runeforged Wolfskin Mantle:114,0,32,0/67,,67|Runeforged Wooden Buckler:0,18,0,20/,10|Runeforged Wooden Club:83,138,500,690,0/68|Runeforged Woven Cap:0,290,0,0/,91|Runeforged Woven Focus:0,0,15,0/,,11|Runeforged Wrapped Cap:0,219,0,0/,77|Runeforged Wrapped Greathelm:99,0,0,0/25|Runeforged Wrapped Quarterstaff:85,141,1000,714,0/,54,23|Runeforged Wrapped Sandals:0,0,22,0/,,17|Runeforged Wyrmscale Coat:0,298,0,0/,121|Runeforged Zealot Bow:44,67,1000,833,0/,97|Runeforged Zealot Gauntlets:78,71,0,0/41,41|Runeforged Zenith Vestments:82,0,23,0/67,,67|Runemastered Aberrant Sledge:138,288,500,1000,0/163|Runemastered Adorned Coat:0,361,0,0/,121|Runemastered Aged Cuffs:44,0,13,0/27,,27|Runemastered Altar Robe:0,0,72,0/,,87|Runemastered Ancestral Mail:191,174,0,0/57,57|Runemastered Anchorite Garb:0,138,43,0/,49,49|Runemastered Ancient Leggings:107,0,30,0/56,,56|Runemastered Ancient Mail:218,0,61,0/67,,67|Runemastered Ancient Visor:168,153,0,0/59,59|Runemastered Antler Focus:0,0,23,0/,,54|Runemastered Arcane Raiment:0,0,124,0/,,121|Runemastered Array Buckler:0,103,0,20/,85|Runemastered Ascetic Garb:0,211,64,0/,57,57|Runemastered Assassin Garb:0,223,68,0/,67,67|Runemastered Barricade Tower Shield:94,0,0,26/54|Runemastered Beaded Circlet:0,0,24,0/,,54|Runemastered Blacksteel Tower Shield:102,0,0,26/91|Runemastered Blazon Crest Shield:43,0,13,25/32,,32|Runemastered Bold Sabatons:121,110,0,0/47,47|Runemastered Bolstered Mitts:80,0,0,0/48|Runemastered Bone Raiment:0,0,46,0/,,61|Runemastered Braced Sabatons:66,59,0,0/29,29|Runemastered Braced Tower Shield:88,0,0,26/54|Runemastered Brimmed Helm:44,39,0,0/31,31|Runemastered Bronze Greaves:135,0,0,0/51|Runemastered Buckled Wraps:0,61,19,0/,44,44|Runemastered Burnished Gauntlets:36,33,0,0/36,36|Runemastered Chain Mail:151,135,0,0/35,35|Runemastered Chain Tiara:0,0,62,0/,,58|Runemastered Chieftain Cuirass:297,0,0,0/103|Runemastered Cinched Boots:0,178,0,0/,86|Runemastered Cleric Vestments:187,0,53,0/49,,49|Runemastered Cloaked Mail:114,102,0,0/36,36|Runemastered Closed Helm:115,104,0,0/43,43|Runemastered Corsair Cap:0,202,0,0/,78|Runemastered Corvus Mantle:218,0,61,0/67,,67|Runemastered Covered Sabatons:69,63,0,0/41,41|Runemastered Covert Hood:0,129,0,0/,79|Runemastered Cowled Helm:104,93,0,0/32,32|Runemastered Crescent Targe:52,46,0,25/31,31|Runemastered Crucible Tower Shield:0,0,0,26/91|Runemastered Crystal Focus:0,0,23,0/,,58|Runemastered Cultist Crown:165,0,50,0/31,,31|Runemastered Death Mask:0,130,40,0/,50,50|Runemastered Decorated Helm:161,146,0,0/50,50|Runemastered Deified Crest Shield:56,0,16,0/50,,50|Runemastered Destroyer Mitts:195,0,0,0/80|Runemastered Doubled Gauntlets:61,56,0,0/38,38|Runemastered Dyad Crossbow:35,142,1000,645,500/63,63|Runemastered Effigial Tower Shield:0,0,0,26/54|Runemastered Elementalist Robe:0,0,96,0/,,87|Runemastered Elite Greathelm:209,0,0,0/78|Runemastered Emblem Crest Shield:48,0,14,25/31,,31|Runemastered Embossed Boots:0,94,0,0/,51|Runemastered Embroidered Gloves:0,0,26,0/,,64|Runemastered Engraved Focus:0,0,38,0/,,54|Runemastered Explorer Armour:199,180,0,0/49,49|Runemastered Exquisite Vest:0,338,0,0/,121|Runemastered Face Mask:0,118,40,0/,31,31|Runemastered Familial Talisman:71,118,800,833,0/63,,45|Runemastered Feathered Robe:0,0,55,0/,,61|Runemastered Feathered Sandals:0,0,33,0/,,54|Runemastered Feathered Tiara:0,0,32,0/,,78|Runemastered Felled Greatclub:176,238,1000,833,0/97|Runemastered Felt Cap:0,134,0,0/,54|Runemastered Fierce Greathelm:334,0,0,0/78|Runemastered Fine Bracers:0,52,0,0/,56|Runemastered Firm Bracers:0,63,0,0/,48|Runemastered Frayed Shoes:0,46,15,0/,36,36|Runemastered Full Plate:231,0,0,0/72|Runemastered Furtive Wraps:0,56,17,0/,38,38|Runemastered Gauze Wraps:/,27,27|Runemastered Gilded Vestments:218,0,61,0/57,,57|Runemastered Glacial Fortress:203,0,0,26/99|Runemastered Gladiator Armour:245,223,0,0/57,57|Runemastered Gold Circlet:0,0,16,0/,,78|Runemastered Goldcast Cuffs:77,0,22,0/38,,38|Runemastered Goliath Greathelm:260,0,0,0/91|Runemastered Gothic Quarterstaff:98,163,1300,667,0/,76,31|Runemastered Grand Cuisses:67,61,19,0/34,34,34|Runemastered Grand Manchettes:30,27,8,0/32,32,32|Runemastered Grand Regalia:145,132,40,0/41,41,41|Runemastered Grand Visage:95,87,26,0/36,36,36|Runemastered Grasping Mail:421,0,0,0/112|Runemastered Guarded Helm:275,247,0,0/31,31|Runemastered Hardwood Targe:55,49,0,25/31,31|Runemastered Havoc Raiment:0,0,96,0/,,121|Runemastered Heavy Crown:77,0,22,0/43,,43|Runemastered Heraldric Tower Shield:200,0,0,26/71|Runemastered Hermit Garb:0,135,45,0/,35,35|Runemastered Heroic Armour:136,124,0,0/67,67|Runemastered Hewn Mask:0,30,10,0/,31,31|Runemastered Hexer's Robe:0,0,64,0/,,61|Runemastered Hooded Mask:0,69,23,0/,31,31|Runemastered Horned Crown:83,0,25,0/31,,31|Runemastered Hunter Hood:0,73,0,0/,58|Runemastered Hunting Shoes:0,70,23,0/,30,30|Runemastered Intricate Crest Shield:78,0,22,25/50,,50|Runemastered Intricate Gloves:0,0,47,0/,,68|Runemastered Iron Buckler:0,45,0,20/,54|Runemastered Iron Crown:72,0,21,0/31,,31|Runemastered Iron Cuirass:260,0,0,0/61|Runemastered Iron Greaves:120,0,0,0/51|Runemastered Ironclad Vestments:210,0,60,0/49,,49|Runemastered Ironhead Spear:94,127,500,800,0/31,76|Runemastered Jade Tiara:0,0,45,0/,,91|Runemastered Jewelled Gloves:0,0,21,0/,,48|Runemastered Jingling Crest Shield:41,0,12,25/31,,31|Runemastered Keth Raiment:0,0,73,0/,,61|Runemastered Knight Armour:175,159,0,0/49,49|Runemastered Lace Hood:0,90,0,0/,54|Runemastered Laced Boots:0,54,0,0/,51|Runemastered Lamellar Mail:177,161,0,0/57,57|Runemastered Laminate Buckler:0,30,0,0/,91|Runemastered Lattice Sandals:0,0,34,0/,,51|Runemastered Lavish Crown:54,0,15,0/50,,50|Runemastered Layered Gauntlets:52,47,0,0/27,27|Runemastered Leather Buckler:0,108,0,20/,54|Runemastered Leather Vest:0,82,0,0/,61|Runemastered Leatherbound Hood:0,266,0,0/,91|Runemastered Linen Wraps:0,37,12,0/,27,27|Runemastered Lizardscale Boots:0,99,0,0/,54|Runemastered Long Quarterstaff:37,76,1000,667,0/,76,31|Runemastered Magus Tiara:0,0,68,0/,,91|Runemastered Mail Sabatons:50,44,0,0/29,29|Runemastered Mail Vestments:118,0,35,0/35,,35|Runemastered Maji Platemail:232,211,0,0/67,67|Runemastered Marabout Garb:0,90,30,0/,35,35|Runemastered Maraketh Cuirass:275,0,0,0/61|Runemastered Martyr Crown:66,0,20,0/32,,32|Runemastered Monument Greaves:49,0,0,0/86|Runemastered Moulded Mitts:70,0,0,0/68|Runemastered Nettle Talisman:62,104,1100,800,0/63,,45|Runemastered Oak Greathammer:96,177,500,952,0/97|Runemastered Omen Crest Shield:42,0,12,25/38,,38|Runemastered Ornate Buckler:0,114,0,20/,78|Runemastered Ornate Ringmail:725,0,206,0/57,,57|Runemastered Painted Tower Shield:63,0,0,26/54|Runemastered Pathfinder Coat:0,219,0,0/,61|Runemastered Pauascale Gloves:0,0,30,0/,,68|Runemastered Pilgrim Vestments:202,0,60,0/35,,35|Runemastered Plate Gauntlets:69,63,0,0/38,38|Runemastered Plated Buckler:0,67,0,20/,54|Runemastered Plumed Cap:0,178,0,0/,91|Runemastered Plumed Focus:0,0,23,0/,,91|Runemastered Primal Markings:0,223,68,0/,67,67|Runemastered Quilted Vest:0,178,0,0/,61|Runemastered Raider Plate:61,0,0,0/61|Runemastered Rampart Tower Shield:98,0,0,26/58|Runemastered Reckoner Jacket:0,223,68,0/,67,67|Runemastered Reefsteel Greaves:146,0,0,0/86|Runemastered Revered Vestments:232,0,64,0/67,,67|Runemastered Rhoahide Coat:0,219,0,0/,61|Runemastered Ridged Buckler:0,66,0,20/,58|Runemastered Ringmail Gauntlets:44,39,0,0/27,27|Runemastered Riveted Mitts:80,0,0,0/48|Runemastered Rogue Armour:118,105,0,0/35,35|Runemastered Rope Cuffs:33,0,10,0/27,,27|Runemastered Rough Greaves:150,0,0,0/51|Runemastered Runic Fork:/,,114|Runemastered Rusted Cuirass:244,0,0,0/61|Runemastered Rusted Greathelm:360,0,0,0/54|Runemastered Sacrificial Mantle:210,0,60,0/49,,49|Runemastered Sacrificial Regalia:136,124,38,0/72,72,72|Runemastered Scale Mail:187,170,0,0/49,49|Runemastered Scalper's Jacket:0,170,53,0/,49,49|Runemastered Scholar's Raiment:0,0,124,0/,,103|Runemastered Scout's Vest:0,270,0,0/,87|Runemastered Sectioned Bracers:0,76,0,0/,48|Runemastered Secured Leggings:58,0,17,0/29,,29|Runemastered Serpentscale Coat:0,385,0,0/,87|Runemastered Shabby Hood:/,54|Runemastered Shaded Mask:0,130,40,0/,50,50|Runemastered Shaman Mantle:141,0,42,0/35,,35|Runemastered Shielded Helm:107,97,0,0/43,43|Runemastered Shrouded Vest:0,164,0,0/,61|Runemastered Sigil Crest Shield:65,0,19,25/32,,32|Runemastered Silk Robe:0,0,27,0/,,61|Runemastered Silk Slippers:0,0,36,0/,,51|Runemastered Smuggler Coat:0,406,0,0/,103|Runemastered Soldier Greathelm:140,0,0,0/54|Runemastered Solid Mask:0,125,39,0/,43,43|Runemastered Sombre Gloves:0,0,24,0/,,49|Runemastered Spiked Buckler:0,61,0,20/,58|Runemastered Spined Bracers:0,72,0,0/,48|Runemastered Spiral Wraps:0,38,12,0/,38,38|Runemastered Spired Greathelm:115,0,0,0/58|Runemastered Spiritbone Crown:116,0,32,0/50,,50|Runemastered Splintered Tower Shield:100,0,0,26/54|Runemastered Stacked Sabatons:173,155,0,0/30,30|Runemastered Steel Plate:271,0,0,0/65|Runemastered Stitched Gloves:0,0,30,0/,,48|Runemastered Stocky Mitts:50,0,0,0/48|Runemastered Stone Greaves:157,0,0,0/73|Runemastered Straw Sandals:0,0,45,0/,,51|Runemastered Strider Vest:0,384,0,0/,103|Runemastered Studded Boots:0,133,0,0/,65|Runemastered Studded Greatclub:54,483,500,870,0/97|Runemastered Studded Vest:0,301,0,0/,65|Runemastered Suede Bracers:0,63,0,0/,48|Runemastered Tattered Robe:0,0,9,0/,,61|Runemastered Tempered Mitts:95,0,0,0/48|Runemastered Tenebrous Crown:143,0,40,0/59,,59|Runemastered Tense Crossbow:57,105,500,625,600/54,54|Runemastered Threaded Shoes:0,55,19,0/,29,29|Runemastered Tideseer Mantle:55,0,15,0/57,,57|Runemastered Titan Mitts:114,0,0,0/80|Runemastered Tonal Focus:0,0,19,0/,,54|Runemastered Torment Club:44,209,500,690,0/114|Runemastered Torn Gloves:0,0,18,0/,,48|Runemastered Tribal Mask:0,105,33,0/,41,41|Runemastered Trimmed Greaves:79,0,0,0/54|Runemastered Twig Circlet:0,0,48,0/,,54|Runemastered Twig Focus:0,0,38,0/,,54|Runemastered Twilight Tiara:0,0,72,0/,,91|Runemastered Utility Wraps:0,49,15,0/,44,44|Runemastered Vaal Cuirass:340,0,0,0/87|Runemastered Vaal Tower Shield:203,0,0,26/107|Runemastered Vagabond Armour:143,128,0,0/35,35|Runemastered Vampiric Longsword:91,152,750,800,0/94,52|Runemastered Veiled Mask:0,78,26,0/,32,32|Runemastered Velour Shoes:0,85,26,0/,47,47|Runemastered Velvet Cap:0,222,0,0/,91|Runemastered Venerable Defender:203,0,0,26/107|Runemastered Verisium Cuffs:73,0,21,0/38,,38|Runemastered Vermeil Circlet:0,0,67,0/,,78|Runemastered Viper Cap:0,139,0,0/,78|Runemastered Visored Helm:77,69,0,0/31,31|Runemastered Voodoo Focus:0,0,40,0/,,78|Runemastered Votive Raiment:0,0,48,0/,,87|Runemastered Warding Quarterstaff:47,78,1000,625,0/,127,50|Runemastered Warrior Greathelm:111,0,0,0/78|Runemastered Waxed Jacket:0,113,38,0/,35,35|Runemastered Wayfarer Jacket:0,134,44,0/,36,36|Runemastered Wicker Tiara:0,0,45,0/,,54|Runemastered Wooden Buckler:0,90,0,20/,54|Runemastered Wooden Club:132,220,500,690,0/97|Runemastered Woven Focus:0,0,23,0/,,54|Runemastered Wrapped Greathelm:170,0,0,0/54|Runemastered Wrapped Sandals:0,0,41,0/,,51|Runic Fork:/,,114|Runic Shortsword:25,51,600,667,0/40,55|Runner Vest:0,412,0,0/,94|Rusted Cuirass:45,0,0,0|Rusted Greathelm:29,0,0,0|Sabre:42,70,500,645,0/67,88|Sacramental Robe:0,0,153,0/,,121|Sacred Focus:0,0,81,0/,,107|Sacred Maul:69,144,500,833,0/149|Sacrificial Axe:20,42,500,667,0/52,22|Sacrificial Mantle:160,0,48,0/33,,33|Sacrificial Regalia:273,248,76,0/72,72,72|Saintly Crown:188,0,52,0/54,,54|Sanctified Staff:/,,102|Sanctuary Sword:10,17,500,690,0/11,15|Sandsworn Cuirass:397,0,0,0/82|Sandsworn Sandals:0,0,78,0/,,101|Sandsworn Tiara:0,0,78,0/,,77|Savage Greataxe:21,64,500,833,0/39,17|Saw Blade:49,73,500,870,0/44,32|Scale Mail:164,147,0,0/34,34|Scalper's Jacket:0,154,51,0/,35,35|Scholar's Raiment:0,0,126,0/,,92|Scimitar:14,23,500,645,0/16,21|Scoundrel Armour:207,187,0,0/43,43|Scoundrel Jacket:0,176,57,0/,41,41|Scout's Vest:0,240,0,0/,54|Seaglass Spear:26,49,750,645,0/29,71,50|Searing Wand:/,,80|Seastorm Mantle:273,0,76,0/67,,67|Sectarian Crest Shield:61,0,19,25/27,,27|Sectioned Bracers:0,68,0,0/,36|Secured Leggings:41,0,15,0/14,,14|Secured Wraps:0,94,29,0/,55,55|Seer Crest Shield:88,0,25,25/39,,39|Sekhema Sandals:0,0,83,0/,,108|Sekheman Crest Shield:123,0,34,25/54,,54|Sentinel Greathelm:274,0,0,0/77|Serpentscale Boots:0,203,0,0/,78|Serpentscale Coat:0,260,0,0/,59|Shabby Hood:0,19,0,0|Shaded Mask:0,137,43,0/,42,42|Shaman Mantle:129,0,41,0/26,,26|Shamanistic Leggings:123,0,34,0/44,,44|Sharktooth Claw:25,52,500,588,0/,87|Shielded Helm:97,87,0,0/27,27|Shortbow:7,14,500,800,0/,12|Shortsword:6,9,500,645,0|Shrine Sceptre:100/17,,38|Shrouded Mail:273,248,0,0/67,67|Shrouded Vest:0,128,0,0/,28|Sickle Sword:17,36,700,714,0/24,33|Siege Crossbow:24,114,500,645,750/89,89|Sigil Crest Shield:20,0,9,25/8,,8|Signet Cuffs:84,0,24,0/42,,42|Silk Robe:0,0,64,0/,,37|Silk Slippers:0,0,36,0/,,38|Silverbuckled Shoes:0,97,31,0/,38,38|Simple Dagger:6,14,1500,526,0/,15,11|Sinister Quarterstaff:54,90,1300,769,0/,104,41|Siphoning Wand:/,,23|Sirenscale Gloves:0,0,54,0/,,101|Skinning Knife:8,21,1400,588,0/,21,16|Skulking Mask:0,129,41,0/,40,40|Skullcrusher Quarterstaff:57,118,1000,800,0/,127,50|Skycrown Tiara:0,0,90,0/,,91|Slaughter Blade:29,43,500,741,0/29,39|Sleek Boots:0,177,0,0/,68|Sleek Jacket:0,248,76,0/,67,67|Slender Flail:19,32,800,667,0/38,,17|Slicing Quarterstaff:28,58,1000,741,0/,47,20|Slim Mace:12,18,500,690,0/21|Slipstrike Vest:0,519,0,0/,121|Smithing Hammer:11,18,500,714,0/11|Smooth Quarterstaff:57,78,0,714,0/,68,28|Smuggler Coat:0,359,0,0/,82|Snakewood Greathammer:57,105,500,952,0/80|Snakewood Shortbow:29,54,500,800,0/,80|Snare Trap:28,47,1000,588,0/,45,45|Soaring Mask:0,179,55,0/,59,59|Soaring Spear:37,69,500,625,0/41,115|Soaring Targe:134,122,0,25/59,59|Soldier Cuirass:496,0,0,0/121|Soldier Greathelm:80,0,0,0/19|Soldier Helm:143,129,0,0/40,40|Soldiering Sabatons:96,86,0,0/34,34|Solemn Maul:54,112,500,833,0/96|Solid Mask:0,115,37,0/,36,36|Sombre Gloves:0,0,15,0/,,17|Sorcerous Tiara:0,0,97,0/,,99|Spectral Kris:18,55,1500,571,0/,96,76|Spike Trap:21,43,1000,588,0/,34,34|Spiked Bracers:0,135,0,0/,73|Spiked Buckler:0,64,0,20/,38|Spiked Club:15,25,500,714,0/31|Spiked Spear:41,77,600,667,0/50,127|Spikeward Buckler:0,124,0,20/,77|Spined Bracers:0,79,0,0/,42|Spiny Talisman:61,101,1100,800,0/86,,65|Spiral Wraps:0,43,15,0/,24,24|Spired Greathelm:149,0,0,0/40|Spiritbone Crown:128,0,37,0/36,,36|Splintered Flail:6,9,1000,690,0|Splintered Tower Shield:18,0,0,26|Splitting Greataxe:8,18,500,833,0|Stacked Sabatons:73,65,0,0/26,26|Staghorn Focus:0,0,45,0/,,69|Stalking Bracers:0,148,0,0/,80|Stalking Spear:47,79,500,645,0/50,127|Steel Plate:228,0,0,0/45|Steelhead Spear:33,44,500,625,0/26,63|Steelmail Gauntlets:89,81,0,0/44,44|Steelpoint Quarterstaff:27,49,1000,741,0/,41,18|Steelpoint Shoes:0,86,28,0/,34,34|Stitched Gloves:0,0,18,0/,,22|Stocky Mitts:15,0,0,0|Stoic Crest Shield:94,0,27,25/42,,42|Stoic Sceptre:100/,,12|Stone Cuirass:474,0,0,0/98|Stone Flail:23,38,1000,690,0/47,,20|Stone Greaves:133,0,0,0/45|Stone Targe:102,93,0,25/46,46|Stone Tower Shield:119,0,0,26/52|Storm Dagger:15,86,1500,588,0/,98,78|Stout Crossbow:30,121,500,690,750/74,74|Stratified Targe:80,72,0,25/36,36|Straw Sandals:0,0,14,0|Strider Vest:0,379,0,0/,86|Strife Pick:51,69,700,714,0/163|Striking Quarterstaff:51,107,1000,741,0/,127,50|Striking Spear:27,106,500,645,0/32,80|Structured Hammer:55,67,500,769,0/109|Studded Boots:0,102,0,0/,39|Studded Greatclub:28,42,500,870,0/31|Studded Sandals:0,0,58,0/,,72|Studded Targe:34,29,0,25/15,15|Studded Vest:0,194,0,0/,43|Sturdy Crossbow:11,25,500,690,750/13,13|Suede Bracers:0,10,0,0|Swathed Cap:0,127,0,0/,38|Swift Bracers:0,118,0,0/,64|Swift Spear:33,55,500,645,0/29,71|Swiftstalker Coat:0,451,0,0/,121|Talon Claw:23,79,500,606,0/,114|Tasalian Focus:0,0,91,0/,,115|Tasalian Greaves:280,0,0,0/108|Tattered Robe:0,0,28,0|Taut Crossbow:16,75,500,625,850/45,45|Tawhoan Greatclub:103,140,500,909,0/163|Tawhoan Tower Shield:264,0,0,26/115|Tearing Flail:28,58,1250,714,0/75,,30|Tempered Mitts:49,0,0,0/22|Templar Vestments:195,0,57,0/41,,41|Temple Maul:32,66,500,833,0/52|Temple Spear:34,135,500,645,0/44,124,50|Temporal Blade:47,78,700,714,0|Tenebrous Crown:179,0,50,0/59,,59|Tense Crossbow:9,16,500,625,850/9,9|Tethering Bands:98,0,27,0/55,,55|Thane Mail:273,248,0,0/67,67|Threaded Shoes:0,35,15,0/,14,14|Thunder Talisman:39,222,800,833,0/102,,72|Tideseer Mantle:218,0,63,0/45,,45|Titan Mitts:137,0,0,0/67|Tonal Focus:0,0,26,0/,,33|Torment Club:41,69,500,690,0/108|Torn Gloves:0,0,9,0|Torture Wand:/,,87|Totemic Greatclub:71,96,500,909,0/89|Totemic Greaves:230,0,0,0/81|Tournament Mail:273,248,0,0/65,65|Trailblazer Armour:249,226,0,0/52,52|Trapper Hood:0,326,0,0/,107|Trarthan Cannon:53,123,500,714,0/104,52|Treasured Blade:29,39,500,690,0/32,44|Treerunner Shoes:0,111,34,0/,44,44|Tribal Bow:37,55,500,870,0/,89|Tribal Mask:0,87,30,0/,27,27|Trimmed Greaves:112,0,0,0/38|Twig Circlet:0,0,19,0|Twig Focus:0,0,12,0|Twilight Longsword:48,101,500,800,0/62,44|Twilight Tiara:0,0,84,0/,,83|Twin Bow:32,60,500,870,0/,96|Twin Crossbow:22,86,500,645,800/53,53|Twin Flail:8,18,1000,714,0/30,,14|Twisted Wand:/,,114|Tyrant Blade:66,138,500,833,0/102,73|Umbral Garb:0,248,76,0/,65,65|Urn Trap:13,20,1000,571,0/,19,19|Utility Wraps:0,77,24,0/,42,42|Utzaal Cuirass:496,0,0,0/121|Vaal Crest Shield:134,0,37,25/59,,59|Vaal Cuirass:298,0,0,0/60|Vaal Gloves:0,0,51,0/,,94|Vaal Greaves:268,0,0,0/101|Vaal Mitts:179,0,0,0/94|Vaal Tower Shield:244,0,0,26/107|Vaal Wraps:0,90,27,0/,52,52|Vagabond Armour:83,71,0,0/17,17|Vampiric Longsword:15,25,500,800,0/14,11|Vampiric Sword:43,64,500,690,0/84,96|Varnished Crossbow:9,28,500,625,600/19,19|Veiled Mask:0,75,27,0/,23,23|Velour Shoes:0,102,32,0/,40,40|Velvet Cap:0,248,0,0/,77|Venerable Defender:107,97,0,28/64,64|Venerated Mantle:242,0,68,0/50,,50|Vermeil Circlet:0,0,68,0/,,64|Veteran Sabatons:134,122,0,0/47,47|Vicious Talisman:43,72,800,800,0/47,,34|Vile Greataxe:51,134,500,833,0/84,34|Vile Robe:0,0,171,0/,,121|Viper Cap:0,179,0,0/,54|Visored Helm:54,46,0,0/15,15|Volatile Wand:/,,31|Voltaic Trap:34,102,1000,571,0/,91,91|Voltfang Talisman:25,142,800,833,0/52,,37|Voodoo Focus:0,0,34,0/,,48|Votive Raiment:0,0,83,0/,,54|Wanderer Armour:218,197,0,0/45,45|Wanderer Shoes:0,122,37,0/,47,47|War Spear:16,27,500,645,0/14,31|War Wraps:0,94,29,0/,44,44|Warbow:46,77,500,909,0/41,153|Warded Helm:179,163,0,0/50,50|Warden Bow:12,20,500,870,0/,23|Warding Quarterstaff:47,78,1000,714,0/,127,50|Warlock Leggings:134,0,37,0/56,,56|Warlord Cuirass:496,0,0,0/121|Warmonger Bow:56,84,500,833,0/,163|Warmonger Greathelm:325,0,0,0/91|Warpick:19,25,700,714,0/41|Warrior Greathelm:191,0,0,0/52|Waxed Jacket:0,53,25,0/,13,13|Waxing Quarterstaff:39,80,1000,714,0/,75,30|Wayfarer Jacket:0,114,41,0/,26,26|Wayfarer Shoes:0,86,28,0/,34,34|Wayward Crest Shield:80,0,23,25/36,,36|Weaver Leggings:96,0,28,0/34,,34|Whorl Focus:0,0,47,0/,,73|Wicker Tiara:0,0,29,0/,,17|Wildwood Talisman:68,114,800,800,0/98,,72|Wingbeat Talisman:50,93,700,800,0/66,,47|Winged Dagger:23,69,1500,714,0/,69,49|Winged Spear:12,23,500,625,0/12,25|Wolfbone Claw:7,23,500,625,0/,24|Wolfskin Mantle:273,0,76,0/67,,67|Wooden Buckler:0,18,0,20/,10|Wooden Club:6,10,500,690,0|Wool Cap:0,222,0,0/,69|Woven Cap:0,296,0,0/,91|Woven Focus:0,0,15,0/,,11|Wrapped Cap:0,248,0,0/,77|Wrapped Greathelm:99,0,0,0/25|Wrapped Quarterstaff:7,12,1000,714,0|Wrapped Sandals:0,0,22,0/,,17|Wrath Sceptre:100/,,87|Wreath Focus:0,0,42,0/,,64|Wyrmscale Coat:0,451,0,0/,121|Zealot Bow:31,47,500,833,0/,70|Zealot Crown:143,0,41,0/40,,40|Zealot Gauntlets:82,74,0,0/41,41|Zealot Greathammer:64,87,500,952,0/91|Zenith Vestments:313,0,87,0/67,,67");   // local/tools/base_stats.py
window.gearBase = (n) => BASE_STATS[n] || null;   // the crafting page prices a weapon by its DPS (weaponDps in src/craft_app.js)
window.gearProps = (it) => {
  const key = !it ? null : BASE_STATS[it.base] ? it.base : BASE_STATS[it.name] ? it.name : Object.keys(BASE_STATS).filter((b) => (' ' + it.name + ' ' + (it.base || '') + ' ').indexOf(' ' + b + ' ') >= 0).sort((a, b) => b.length - a.length)[0];
  const B = key && BASE_STATS[key]; if (!B) return [];
  const L = gmLines(it.src).filter((l) => !/^Bonded:/i.test(l.t)), q = 1 + (Number((/^\s*Quality: *(\d+)/m.exec(String(it.src || '')) || [0, 0])[1]) || 0) / 100;
  const sign = (l) => (/\breduced\b/.test(l.t) ? -1 : 1), sum = (ok) => L.reduce((s, l) => (ok(l) ? s + sign(l) * l.v[0] : s), 0), is = (tp) => (l) => l.tp === tp;
  const add = (tp) => L.filter(is(tp)).reduce((s, l) => [s[0] + l.v[0], s[1] + l.v[1]], [0, 0]), out = [];
  if (B.length === 1) { const sp = Math.round((B[0] + sum(is('# to spirit'))) * (1 + sum(is('#% increased spirit')) / 100)); return [['Spirit', String(sp), sp !== B[0]]]; }
  if (B.length === 5) {
    const inc = 1 + sum(is('#% increased physical damage')) / 100, f = add('adds # to # physical damage');
    out.push(['Physical Damage', Math.round((B[0] + f[0]) * inc * q) + '-' + Math.round((B[1] + f[1]) * inc * q), inc !== 1 || q !== 1 || f[1] > 0]);
    [['Fire', 'fire'], ['Cold', 'cold'], ['Lightning', 'lightning'], ['Chaos', 'chaos']].forEach(([n, k]) => { const e = add('adds # to # ' + k + ' damage'); if (e[1] > 0) out.push([n + ' Damage', e[0] + '-' + e[1], true]); });
    const cr = sum(is('#% to critical hit chance')), sp = sum(is('#% increased attack speed'));
    out.push(['Critical Hit Chance', (B[2] / 100 + cr).toFixed(2) + '%', cr !== 0], ['Attacks per Second', (1000 / B[3] * (1 + sp / 100)).toFixed(2), sp !== 0]);
    if (B[4]) { const rl = sum(is('#% increased reload speed')); out.push(['Reload Time', (B[4] / 1000 / (1 + rl / 100)).toFixed(2), rl !== 0]); }
    return out;
  }
  if (B[3]) { const f = sum(is('#% to block chance')), inc = sum(is('#% increased block chance')); out.push(['Block chance', Math.floor((B[3] + f) * (1 + inc / 100)) + '%', f !== 0 || inc !== 0]); }
  [['Armour', ['armour'], '# to armour'], ['Evasion Rating', ['evasion rating', 'evasion'], '# to evasion rating'], ['Energy Shield', ['energy shield'], '# to maximum energy shield']].forEach(([n, names, flat], i) => {
    if (!B[i]) return;
    const inc = sum((l) => { const m = /^#% increased (.+)$/.exec(l.tp), parts = m && m[1].split(/, | and /); return !!parts && parts.every((p) => /^(armour|evasion|evasion rating|energy shield)$/.test(p)) && parts.some((p) => names.indexOf(p) >= 0); }), f = sum(is(flat));
    out.push([n, String(Math.round((B[i] + f) * (1 + inc / 100) * q)), inc !== 0 || f !== 0 || q !== 1]);
  });
  return out;
};
// the attributes an item needs, from its base, less any reduction it carries: [['Str', 121]]
window.gearNeeds = (it) => {
  const key = BASE_REQ[it.base] ? it.base : BASE_REQ[it.name] ? it.name : Object.keys(BASE_REQ).filter((b) => (' ' + it.name + ' ' + (it.base || '') + ' ').indexOf(' ' + b + ' ') >= 0).sort((a, b) => b.length - a.length)[0]; if (!key) return [];
  const L = gmLines(it.src); if (L.some((l) => /no attribute requirements/i.test(l.t))) return [];
  const k = 1 + L.filter((l) => l.tp === '#% increased attribute requirements').reduce((s, l) => s + (/reduced/.test(l.t) ? -1 : 1) * l.v[0], 0) / 100;
  return ['Str', 'Dex', 'Int'].map((n, i) => [n, Math.floor((BASE_REQ[key][i] || 0) * k)]).filter((x) => x[1] > 0);
};
// the item's type as the game words it ("Two Hand Mace"), from the tags of its base
const GM_KIND = [['body_armour', 'Body Armour'], ['helmet', 'Helmet'], ['gloves', 'Gloves'], ['boots', 'Boots'], ['buckler', 'Buckler'], ['shield', 'Shield'], ['focus', 'Focus'], ['amulet', 'Amulet'], ['ring', 'Ring'], ['belt', 'Belt'], ['quiver', 'Quiver'], ['charm', 'Charm'], ['life_flask', 'Life Flask'], ['mana_flask', 'Mana Flask'], ['jewel', 'Jewel'],
  ['warstaff', 'Quarterstaff'], ['staff', 'Staff'], ['wand', 'Wand'], ['sceptre', 'Sceptre'], ['bow', 'Bow'], ['crossbow', 'Crossbow'], ['spear', 'Spear'], ['flail', 'Flail'], ['talisman', 'Talisman'], ['claw', 'Claw'], ['dagger', 'Dagger'], ['trap', 'Trap']];
window.gearClass = (it) => {
  const T = gmIndex(); if (!T || !it) return '';
  const base = T.bases[it.base] != null ? it.base : T.bases[it.name] != null ? it.name : Object.keys(T.bases).filter((b) => (' ' + it.name + ' ' + (it.base || '') + ' ').indexOf(' ' + b + ' ') >= 0).sort((a, b) => b.length - a.length)[0];
  if (base == null) return '';
  const tags = new Set(T.prof[T.bases[base]]), hit = GM_KIND.find(([t]) => tags.has(t)); if (hit) return hit[1];
  const w = ['mace', 'axe', 'sword'].find((t) => tags.has(t)); if (!w) return '';
  return (tags.has('twohand') ? 'Two Hand ' : 'One Hand ') + w.charAt(0).toUpperCase() + w.slice(1);
};
window.gearMods = (ul, it) => {
  const L = gmExplain(it); if (!L.length) { (it.mods || []).forEach((m) => ul.append(make('li', null, m))); return; }
  ul.classList.add('gm'); const types = new Map();   // the kinds on this item, named under its lines
  const grp = (l) => (l.ench && !l.rune ? 0 : l.rune ? 1 : l.imp ? 2 : 3), side = (l) => (l.mods && l.mods.length ? l.mods[0].side : l.sd != null ? l.sd : 2);
  const rows = L.map((l, i) => [grp(l), grp(l) === 3 ? side(l) : 0, i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); let last = null;
  // A Fracturing Orb needs an item with nothing fractured, so it only ever locks one mod: two or more come from a Conquerors reforge.
  const nFr = L.filter((l) => l.frac && !l.rune && !l.ench && !l.imp).length;
  rows.forEach(([g, , , l]) => {
    const blood = (l.mods || []).some((x) => x.m[1] === 'b'), league = g === 3 && (blood || (l.frac && nFr > 1)), frac = l.frac && !league, cor = l.mut || (it.corrupted && l.ench && !l.rune), [tag, tip] = gmTag(l), bond = l.rune && /^Bonded:/i.test(l.t), roll = it.sanctified ? null : gmRoll(l), sd = g === 3 ? side(l) : 2;
    const li = make('li', (l.craft ? 'gm-white' : l.rune || l.ench ? 'gm-r' : '') + (bond ? ' gm-bond' : '') + (sd < 2 ? ' gm-' + 'ps'[sd] : '') + (cor ? ' gm-cor' : l.des ? ' gm-des' + (l.unr ? ' gm-unr' : '') : league ? ' gm-cow' : frac ? ' gm-frac' : '') + (last != null && g !== last ? (g === 3 ? ' gm-sep' : ' gm-gap') : ''));
    const cell = make('span', 'gm-tag', l.rune && !bond ? 'R' : tag); if (roll != null) { const b = make('i', 'gm-bar' + (roll > .999 ? ' full' : '')); b.style.setProperty('--at', Math.round(roll * 100) + '%'); cell.append(b); }
    const end = make('span', 'gm-e'); li.append(cell, make('span', 'gm-t', l.show || l.t), end); last = g; if (l.rune && !bond) li.dataset.rune = l.t;
    if (l.des) { const k = window.gearClass(it), p = pic('Preserved ' + (/^(Amulet|Ring|Belt)$/.test(k) ? 'Collarbone' : /Armour|Helmet|Gloves|Boots|Shield|Buckler|Focus/.test(k) ? 'Rib' : 'Jawbone'), 'px-xs', null, 'item'); if (p) { delete p.dataset.x; end.append(p); } }
    const kind = [tip, roll == null ? '' : roll > .999 ? 'the best roll there is' : 'rolled ' + Math.round(roll * 100) + '% of the way up', l.show ? 'rolled ' + l.v.join(' and ') + ', raised by the item\u2019s quality or a magnitude mod' : '', l.des ? (l.unr ? 'desecrated, not revealed yet' : 'desecrated') : '', league ? (blood ? 'Conquerors of Wraeclast: Bloodmark' : 'Conquerors of Wraeclast: fractured by a Forgemark reforge') : '', frac ? 'fractured: locked, crafting cannot change it. The only fractured mod here, so it could be from a Fracturing Orb or a single Forgemark' : '', cor ? 'from corruption' : '', l.craft ? 'crafted' : '', l.rune ? 'from a rune or soul core' : l.ench ? 'enchantment' : g === 2 ? 'implicit' : ''].filter(Boolean).join(' \u00b7 '); if (kind) li.title = kind.charAt(0).toUpperCase() + kind.slice(1);
    ul.append(li);
    [[sd === 0, 'Prefix', 'light-dark(#c0544c, #df8078)'], [sd === 1, 'Suffix', 'light-dark(#4a7cb0, #86acd6)'], [l.des, 'Desecrated', 'light-dark(#558536, #8fbf74)'], [frac, 'Fractured', 'light-dark(#8a7436, #bba873)'], [league, 'Conquerors of Wraeclast', 'light-dark(#b0651c, #e39a5c)'], [cor, 'Corruption', 'light-dark(#c9463d, #e5655b)'], [l.craft, 'Crafted', 'light-dark(#272328, #fff)']].forEach(([on, n, c]) => { if (on) types.set(n, c); });
  });
  if (types.size) { const k = make('div', 'gm-types'); ['Prefix', 'Suffix', ...types.keys()].filter((n, i, A) => types.has(n) && A.indexOf(n) === i).forEach((n) => { const c = types.get(n), s = make('span'), i = make('i'); i.style.background = c; s.append(i, n); k.append(s); }); ul.after(k); }
};

/* ---------- 9. Ask: questions answered on this page ----------
Added 23 Dec 2026. A dashboard of this kind cannot call Claude, so the old bubble had to open a chat. This one works the answer
out here: it finds what the question is about (a slot, gem, passive, item, budget, topic), then builds the reply from the analysis
and the same measured parts the Try changes tab uses. Nothing is sent anywhere. "Ask Claude" is a button the player presses, never
automatic. Where the page may call Claude itself (a plain artifact), a question this cannot answer is answered by Claude in the bubble. */
const AQ = { chats: {}, sample: undefined, note: '', busy: false, ctrl: null, drawn: '' };
const aqChat = () => (AQ.chats[charKey()] = AQ.chats[charKey()] || { turns: [], ref: null, last: '' });
const aqD = () => { const C = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []); return (C.a && C.a.detail) || {}; };
const aqA = () => whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {};

/* reading the question */
const aqNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019\u2018]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const AQ_ROMAN = { i: '1', ii: '2', iii: '3', iv: '4', v: '5' };
const aqTok = (s) => aqNorm(s).split(' ').filter(Boolean).map((t) => AQ_ROMAN[t] || t);
function aqLev(a, b) { // edit distance, given up past 2
  if (Math.abs(a.length - b.length) > 2) return 3;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
const aqEq = (q, n) => q === n || (n.length >= 4 && q.length >= 4 && (q === n + 's' || n === q + 's')) || (n.length >= 6 && q.length >= 5 && aqLev(q, n) <= (n.length >= 9 ? 2 : 1));
// single words that are also names of gems or passives, but in a question nearly always mean the ordinary thing
const AQ_COMMON = new Set(('rage shock blind execute life mana armour evasion spirit damage dps boss bosses crit speed attack level levels point points gear gem gems support supports passive passives tree ring rings amulet belt boots gloves helmet weapon '
  + 'charm charms flask flasks jewel budget upgrade upgrades block leech slam hail void ruin hunter guts exploit impair endurance refills smash resolution proficiency initiative chill freeze ignite bleed poison stun banner mapping maps better worth craft next best '
  + 'escalation overload overwhelm revenge preservation resistance resist chaos fire cold lightning physical elemental build class skill skills').split(' '));
function aqNames() {
  const L = lvData(), out = [], seen = new Set(), add = (t, n, x) => { const k = t + ':' + aqNorm(n); if (!n || seen.has(k)) return; seen.add(k); let w = aqTok(n); const r = /^[1-5]$/.test(w[w.length - 1]) && w.length > 1 ? w.pop() : ''; if (w.length) out.push(Object.assign({ t, n, w, r }, x || {})); };
  const now = L && L.gems ? L.gems.now : [], ck = rowsOf('c_skills') || [], gr = codeGroups();
  now.forEach((n) => add('sup', n, { own: true }));
  ck.forEach((s) => add('skill', s.skill, { own: true }));
  if (L) Object.keys(L.items).forEach((s) => add('item', L.items[s].name, { own: true, slot: s }));
  gr.forEach((g) => { g.active.forEach((a) => add('skill', a.name, { own: true })); g.supports.forEach((a) => add('sup', a.name, { other: g.active[0] && g.active[0].name })); });
  if (L && L.gems) Object.keys(L.gems.r).forEach((n) => add('sup', n));
  const rows = (lvRows() || []).filter((r) => (r.kind === 'Notable' || r.kind === 'Keystone') && Number(r.asc) !== 1);
  rows.slice().sort((a, b) => (b.taken ? 1 : 0) - (a.taken ? 1 : 0) || ((L && L.add && L.add[b.id] ? 1 : 0) - (L && L.add && L.add[a.id] ? 1 : 0))).forEach((r) => add('pass', r.name, { id: Number(r.id), own: !!r.taken }));
  const U = uniqMap(); if (U) Object.keys(U.m).forEach((n) => add('price', n));
  return out;
}
function aqFind(q) {
  const Q = aqTok(q), hits = [], wantPass = /\b(passive|passives|point|points|node|notable|tree|allocate)\b/.test(aqNorm(q)), wantGem = /\b(gem|gems|support|supports|socket|link)\b/.test(aqNorm(q));
  aqNames().forEach((N) => {
    const one = N.w.length === 1 && (AQ_COMMON.has(N.w[0]) || N.w[0].length < 4) && !(N.w[0].length >= 4 && ((N.t === 'pass' && wantPass) || (N.t === 'sup' && (wantGem || N.r)) ) && !/^(rage|life|mana|armour|spirit|damage|speed|attack|level|point|gear|support|passive|tree)/.test(N.w[0]));
    for (let i = 0; i + N.w.length <= Q.length; i++) {
      if (!N.w.every((w, j) => aqEq(Q[i + j], w)) || (one && !(N.r && Q[i + 1] === N.r))) continue;
      const num = Q[i + N.w.length], exact = N.w.every((w, j) => Q[i + j] === w);
      hits.push(Object.assign({ at: i, len: N.w.length, s: N.w.join('').length * 2 + (exact ? 3 : 0) + (N.r && num === N.r ? 4 : N.r && /^[1-5]$/.test(num || '') ? -4 : 0) + (N.own ? 2.5 : 0) + (N.t === 'pass' && wantPass ? 6 : 0) + (N.t === 'sup' && wantGem ? 6 : 0) + (N.t === 'sup' ? 1 : 0) - (N.t === 'price' ? 1 : 0) + (Number(N.r) || 0) / 10 }, N)); return;
    }
    // the first word alone is enough for something you own: "Atalui's", "Berserk", "Constricting"
    if (N.own && N.w.length > 1 && N.w[0].length >= 5 && !AQ_COMMON.has(N.w[0])) { const i = Q.findIndex((w) => w === N.w[0] || w + 's' === N.w[0] || w === N.w[0] + 's'); if (i >= 0) hits.push(Object.assign({ at: i, len: 1, s: N.w[0].length * 1.2 }, N)); }
  });
  hits.sort((a, b) => b.s - a.s); const out = [];
  hits.forEach((h) => { const o = out.find((x) => h.at < x.at + x.len && x.at < h.at + h.len); if (o) { if (h.t !== o.t && h.t !== 'price' && !o.alt && aqNorm(h.n) === aqNorm(o.n)) o.alt = h; return; } out.push(h); });
  return out.sort((a, b) => a.at - b.at);
}
const AQ_SLOTS = [[/\b(helmets?|helms?|hat)\b/, 'Helmet'], [/\b(body armou?rs?|chest|chestpiece|body)\b/, 'Body Armour'], [/\b(gloves?|gauntlets)\b/, 'Gloves'], [/\b(boots?|shoes)\b/, 'Boots'], [/\b(amulets?|necklace|neck)\b/, 'Amulet'], [/\b(rings?)\b/, 'Ring'], [/\b(belts?)\b/, 'Belt'],
  [/\b(off ?hand|second weapon|weapon 2)\b/, 'Weapon 2'], [/\b(main ?hand|weapon 1)\b/, 'Weapon 1'], [/\b(weapons?|swords?|axes?|maces?|bows?|staff|spear)\b/, 'Weapon'], [/\b(charms?)\b/, 'Charm'], [/\b(flasks?)\b/, 'Flask'], [/\b(jewels?)\b/, 'Jewel']];
function aqSlot(q) { const n = aqNorm(q); for (const [re, s] of AQ_SLOTS) if (re.test(n)) { const m = /\b(?:ring|charm|flask|weapon)s? ([123])\b/.exec(n); return m && /^(Ring|Charm|Flask|Weapon)$/.test(s) ? s + ' ' + m[1] : s; } return ''; }

/* small helpers for the replies */
const aqRun = () => (rowsOf('c_run') || [{}])[0] || {};
const aqNow = () => { const L = lvData(), r = aqRun(), p = (rowsOf('c_defence') || []).find((d) => d.type === 'Physical'); return L ? lvNow(L) : { dps: r.sus_dps, ehp: r.ehp, phys: p && p.max_boss }; };
const aqN = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const aqTitle = (d) => String(d.upgrade || '').replace(/^Done: /, '').replace(/\s*\(\d+ points?(?:, levels? [^)]*)?\)/i, '');
const aqPay = (d) => String(d.pay || pointsSource(d) || 'the analysis did not say which points pay for it.').replace(/level (\d+) to \1\b/, 'level $1');
const aqList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const aqOpenUps = () => (rowsOf('c_upgrades') || []).filter((d) => !DONE_COST[d.cost] && !isDone(d) && !isGot(d));
function aqGain(d) { // what a row is worth, in words
  const b = [], sheet = /sheet/i.test(d.gain_dps_text || '');
  if (d.gain_boss) b.push(signPct(d.gain_boss) + ' DPS' + (sheet ? ' on the sheet' : ''));
  if (d.gain_ehp) b.push(signPct(d.gain_ehp) + ' EHP');
  return b.join(', ');
}
function aqCost(d) {
  if (d.cost === 'Points' || d.cost === 'Respec') { const n = d.nodes && d.nodes.add ? d.nodes.add.length : 0; return n ? aqN(n, 'point') : 'points'; }
  const c = costOf(d); return costTxt(c);
}
const aqLoss = (r) => (r.every((x) => Math.abs(x) < 5) ? 'barely anything' : lvGain(r.map((x) => (Math.abs(x) < 5 ? 0 : x))).replace(/-/g, '\u2212'));
const aqTrade = (d) => { const i = [1, 2, 3].find((k) => safeTradeUrl(d['link' + k + '_url'])); return i ? capUrl(d['link' + i + '_url']) : ''; };
const aqSmall = () => window.innerWidth <= 640;
const aqGo = (tab, sel) => { if (aqSmall()) askOpen(false); selectTab(tab); if (sel) setTimeout(() => document.querySelectorAll(sel).forEach((s) => s.scrollIntoView({ block: 'start', behavior: 'smooth' })), 60); };
function aqTryUp(d) { const L = lvData(), k = String(d.rank); return L && L.ups[k] ? ['Try it', () => { lvEdit((T) => lvUp(L, T, k, true)); toast('Trying it out. The bar at the top shows the effect.'); if (aqSmall()) askOpen(false); }] : null; }
function aqUpActs(d) { return [aqTryUp(d), aqTrade(d) && ['Search trade', aqTrade(d)], isGearRow(d) && ['Craft it', () => { askOpen(false); craftThis(d); }]].filter(Boolean); }
// sentences of the analysis that name something
function aqMentions(name, max) {
  const k = aqNorm(name), out = []; if (k.length < 4) return out;
  aqIndex().forEach((s) => { if (out.length < (max || 2) && s.src !== 'upgrade' && (' ' + s.n + ' ').indexOf(' ' + k + ' ') >= 0 && !out.some((o) => o === s.t)) out.push(s.t); });
  return out;
}
let aqIx = { key: null, rows: [] };
function aqIndex() {
  const a = aqA(), D = a.detail || {}, key = lvKey(); if (aqIx.key === key && aqIx.rows.length) return aqIx.rows;
  const rows = [], add = (src, label, text) => String(text || '').split(/(?<=[.!?])\s+(?=[A-Z0-9+])/).forEach((t) => { t = t.trim(); if (t.length > 15) rows.push({ src, label, t, n: aqNorm((label || '') + ' ' + t) }); });
  (a.findings || []).forEach((t) => rows.push({ src: 'finding', label: 'Key finding', t, n: aqNorm(t) }));
  (D.coverage || []).forEach((c) => rows.push({ src: 'checked', label: c.slot, t: (c.item ? c.item + ': ' : '') + c.note, n: aqNorm([c.slot, c.item, c.note].join(' ')) }));
  (rowsOf('c_upgrades') || []).forEach((d) => { [d.detail, d.why, d.tradeoff].forEach((x) => add('upgrade', aqTitle(d), x)); });
  (D.risks || []).forEach((r) => rows.push({ src: 'risk', label: 'Risk', t: r.title + '. ' + r.mitigation, n: aqNorm(r.title + ' ' + r.mitigation + ' ' + r.summary) }));
  (D.conditions || []).forEach((c) => rows.push({ src: 'config', label: 'Config', t: String(c.label).replace(/\?$/, '') + ': ' + c.why + (c.by && c.by.length ? ' (' + c.by.join(', ') + ')' : '') + '.', n: aqNorm([c.label, c.why, (c.by || []).join(' ')].join(' ')) }));
  (rowsOf('c_checks') || []).forEach((c) => rows.push({ src: 'check', label: c.check, t: c.check + ' ' + fmtInt(c.value) + (c.unit || '') + '. ' + (c.note || ''), n: aqNorm([c.area, c.check, c.note].join(' ')) }));
  (rowsOf('c_skills') || []).forEach((s) => rows.push({ src: 'skill', label: s.skill, t: s.skill + ': ' + (s.note || s.verdict), n: aqNorm([s.skill, s.kind, s.supports, s.note].join(' ')) }));
  (rowsOf('c_gems') || []).forEach((s) => { if (s.advice) rows.push({ src: 'gem', label: s.skill, t: s.skill + ': ' + s.advice, n: aqNorm(s.skill + ' ' + s.advice) }); });
  (D.summary || []).forEach((t) => add('summary', 'Summary', t));
  aqIx = { key, rows }; return rows;
}

/* the replies: each returns {say, figs, rows, notes, acts, next, ref} */
function aqUpgrade(d, lead) {
  const L = lvData(), u = L && L.ups[String(d.rank)], B = aqNow(), figs = [];
  const sheet = /sheet/i.test(d.gain_dps_text || ''); if (d.gain_boss) figs.push([sheet ? 'Sheet DPS' : 'Boss DPS', (sheet ? B.sheet : B.dps) * (1 + (u ? u.r[0] / 1e4 : d.gain_boss / 100)), d.gain_boss]); if (d.gain_ehp) figs.push(['EHP', B.ehp * (1 + (u ? u.r[1] / 1e4 : d.gain_ehp / 100)), d.gain_ehp]);
  if (u && Math.abs(u.r[2]) >= 50) figs.push(['Physical max hit', B.phys * (1 + u.r[2] / 1e4), u.r[2] / 100]);
  const st = { Skip: 'It was measured, but it isn\u2019t in the plan.', Done: 'You already have this one.', Keep: '' }[d.cost], pts = isTreeUp(d) && !DONE_COST[d.cost] || (isTreeUp(d) && d.pay);
  return { say: (lead || '') + '**' + aqTitle(d) + '**' + (aqCost(d) && !DONE_COST[d.cost] ? ', ' + aqCost(d) : '') + '.' + (st ? ' ' + st : ''), figs,
    notes: [d.unsure && '**Unsure:** ' + d.unsure, d.why, d.alone && 'Only Path of Building backs this: this league\u2019s top players\u2019 trees have not been read for this build.', d.get && '**Getting it:** ' + d.get, d.tradeoff && '**Trade-off:** ' + d.tradeoff, pts && '**Points:** ' + aqPay(d), d.fits === 'boss' && focusKey() === 'map' && 'It only helps on bosses, and this character is set to mapping.'].filter(Boolean),
    acts: aqUpActs(d), next: DONE_COST[d.cost] ? ['What else?'] : ['How do I do that?', 'How sure is that?', 'What else?', d.cost === 'Gear' ? 'What do I have to keep on it?' : 'How do I survive longer?'], ref: { t: 'up', d } };
}
function aqNext(goal, tree, skip) {
  const fk = focusKey(), off = (d) => ((fk === 'map' && d.fits === 'boss') || (fk === 'boss' && d.fits === 'map') ? 1 : 0);
  let r = aqOpenUps(); if (tree != null) r = r.filter((d) => isTreeUp(d) === tree);
  if (goal === 'dps') r = r.filter((d) => d.gain_boss > 0).sort((a, b) => off(a) - off(b) || b.gain_boss - a.gain_boss); else if (goal === 'ehp') r = r.filter((d) => d.gain_ehp > 0).sort((a, b) => b.gain_ehp - a.gain_ehp);
  else r = r.slice().sort((a, b) => (b.do_now ? 1 : 0) - (a.do_now ? 1 : 0) || off(a) - off(b) || byRank(a, b));
  const seen = new Set(skip || []); r = r.filter((d) => !seen.has(d.rank)); r = r.filter((d) => !apart(d)).concat(r.filter(apart)); if (!goal && tree == null && window.leadUp) { const u = window.leadUp(), i = u ? r.findIndex((d) => Number(d.rank) === Number(u.rank)) : -1; if (i > 0) r.unshift(r.splice(i, 1)[0]); }   // the first one is the Overview's. What is unsure, or top players or Path of Building speak against, comes last
  if (!r.length) return { say: skip ? 'That\u2019s everything in the plan.' : tree ? 'No passive changes are left in the plan.' : 'Nothing is left in the plan for that. Analyse again after your next change and it will look for more.', next: ['What can I drop from my tree?', 'Which line on my gear does least?'] };
  const a = aqUpgrade(r[0], skip ? 'After that, ' : goal === 'dps' ? 'Most damage: ' : goal === 'ehp' ? 'Best for survival: ' : 'Next: ');
  a.rowsH = r.length > 1 ? 'Then' : ''; a.rows = r.slice(1, 4).map((d) => ({ t: aqTitle(d), sub: aqCost(d), g: aqGain(d), go: () => aqAsk(aqTitle(d), aqUpgrade(d)) }));
  a.ref.done = (skip || []).concat(r[0].rank); a.ref.goal = goal; a.ref.tree = tree; return a;
}
function aqBudget(div) {
  if (noTrade() && div) { const a = aqNext(null, false); a.say = 'You play without trade, so there is nothing to spend. ' + a.say; return a; }
  const seen = new Set(), pick = []; let spent = 0;
  const all = aqOpenUps().filter((d) => !isTreeUp(d) && !apart(d)).map((d) => { const c = costOf(d); return c && (d.gain_boss > 0 || d.gain_ehp > 0) ? { d, div: c.div, v: Math.max(0, d.gain_boss || 0) + Math.max(0, d.gain_ehp || 0) * 0.5 } : null; }).filter(Boolean);
  all.sort((a, b) => (a.div ? 1 : 0) - (b.div ? 1 : 0) || b.v / (b.div || 1) - a.v / (a.div || 1)).forEach((p) => { const s = String(p.d.slot).toLowerCase(); if (seen.has(s) || spent + p.div > div + 1e-9) return; seen.add(s); spent += p.div; pick.push(p); });
  const over = all.filter((p) => p.div > div).sort((a, b) => a.div - b.div)[0];
  if (!pick.length) return { say: 'Nothing in the plan fits in **' + fmtD(div) + ' div**.' + (over ? ' The cheapest is ' + aqTitle(over.d) + ', capped at ' + fmtD(over.div) + ' div.' : ''), next: ['What can I do for free?', 'Which line on my gear does least?'] };
  return { say: spent ? 'With **' + fmtD(div) + ' div** you can do ' + (pick.length === 1 ? 'this' : 'these ' + pick.length) + '. It adds up to ' + fmtD(spent) + ' div at most.' : !div ? 'These cost nothing.' : 'Nothing to buy fits, but ' + (pick.length === 1 ? 'this is' : 'these are') + ' free.',
    rows: pick.map((p) => ({ t: aqTitle(p.d), sub: p.div ? 'up to ' + fmtD(p.div) + ' div' : 'free', g: aqGain(p.d), go: () => aqAsk(aqTitle(p.d), aqUpgrade(p.d)) })),
    notes: [spent ? 'The amounts are the caps on the trade searches, not prices. Check the listings.' : '', over ? 'Out of reach: ' + aqTitle(over.d) + ' at up to ' + fmtD(over.div) + ' div.' : ''].filter(Boolean),
    acts: [['Open upgrades', () => aqGo('upgrades')]], next: ['What is the best damage upgrade?', 'What can I craft instead?'], ref: { t: 'up', d: pick[0].d, done: [pick[0].d.rank] } };
}
function aqSpirit() {
  const r = (rowsOf('c_skills') || []).filter((s) => s.spirit_cost > 0), L = lvData(), max = maxSpirit(); if (!r.length) return { say: 'The analysis found no Spirit skills on this character.' };
  const on = r.filter((s) => s.spirit_rec > 0), no = r.filter((s) => !(s.spirit_rec > 0)), tot = on.reduce((s, x) => s + x.spirit_rec, 0), run = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const worth = (s) => { const b = L && L.buffs && L.buffs[s.skill]; if (!b) return ''; const v = lvGain(b.r); return !b.r.some(Boolean) ? 'not visible in PoB' : b.on ? v.replace(/-/g, '\u2212') + ' without it' : v; };
  return { say: 'Run **' + aqList(on.map((s) => s.skill)) + '**. That uses **' + tot + ' of ' + max + '** Spirit' + (max >= tot ? ', with ' + (max - tot) + ' spare.' : ', which is ' + (tot - max) + ' too many.'),
    rows: on.map((s) => ({ t: s.skill, sub: s.spirit_rec + ' Spirit', g: worth(s) })).concat(no.map((s) => ({ t: s.skill, sub: s.spirit_cost + ' Spirit, leave off', g: worth(s) }))),
    notes: [run !== tot ? 'What you run now uses ' + run + '.' : '', L && L.buffs && L.buffs['War Banner'] && !bannerUp() ? 'War Banner\u2019s damage only counts once it\u2019s planted, so its figure here leaves that out.' : ''].filter(Boolean),
    acts: [['Open skills', () => aqGo('skills')]], next: on.slice(-1).map((s) => 'What if I drop ' + s.skill + '?').concat('Which support is weakest?'), ref: { t: 'topic', k: 'spirit' } };
}
function aqSurvive() {
  const B = aqNow(), def = (rowsOf('c_defence') || []).slice().sort((a, b) => a.max_boss - b.max_boss), warn = (rowsOf('c_checks') || []).filter((c) => /resist|defen/i.test(c.area) && (c.status === 'warn' || c.status === 'bad') && c.value < c.target), low = def[0];
  const ups = aqOpenUps().filter((d) => d.gain_ehp > 0 && !apart(d)).sort((a, b) => b.gain_ehp - a.gain_ehp).slice(0, 3), risk = (rowsOf('c_risks') || []).find((r) => !/max hit|one-shot|mana/i.test(r.title) && r.severity !== 'info');
  return { say: low ? '**' + low.type + ' hits** are the most likely to kill you. The biggest one you survive from full Life is **' + fmtInt(low.type === 'Physical' && B.phys ? B.phys : low.max_boss) + '**.' : 'The analysis has no hit sizes for this character.',
    figs: [['EHP', B.ehp, null]].concat(def.slice(0, 2).map((d) => [d.type + ' max hit', d.type === 'Physical' && B.phys ? B.phys : d.max_boss, null])), rowsH: ups.length ? 'What helps most' : '',
    rows: ups.map((d) => ({ t: aqTitle(d), sub: aqCost(d), g: signPct(d.gain_ehp) + ' EHP', go: () => aqAsk(aqTitle(d), aqUpgrade(d)) })),
    notes: [warn.length ? 'Below target: ' + warn.map((c) => c.check.toLowerCase().replace('largest physical hit survived', 'physical max hit') + ' ' + fmtInt(c.value) + (c.unit || '') + ' of ' + fmtInt(c.target) + (c.unit || '')).join(', ') + '.' : '', risk ? risk.title.replace(/\s*\(.*$/, '') + ': ' + risk.mitigation : ''].filter(Boolean),
    acts: [['Open checks', () => aqGo('health')]], next: ['Am I ready for bosses?', 'How do I fix my resistances?'], ref: ups.length ? { t: 'up', d: ups[0], goal: 'ehp', done: [ups[0].rank] } : null };
}
function aqDamage() {
  const B = aqNow(), D = aqD(), opts = dash.data('configopts').data || [], c = ((D.extra || {}).contributions || []).filter((x) => x.dps_pct < 0 && x.dps_pct > -99.5).sort((a, b) => a.dps_pct - b.dps_pct).slice(0, 6);
  const nm = (x) => { const m = /^(\w+) = (.*)$/.exec(x.label); if (!m) return String(x.label).replace(/^[^:]*: /, '').replace(/ \(support on .*$/, ''); const o = opts.find((q) => q.var === m[1]); return ((o && o.label) || m[1].replace(/^(use|condition|multiplier|enemy)(?=[A-Z])/, '').replace(/([a-z])([A-Z])/g, (z, x1, y1) => x1 + ' ' + y1.toLowerCase())).replace(/^(Do you use|Are you|Is the enemy|Is|Have you)\s+/i, '').replace(/[?:]+$/, '').replace(/^./, (z) => z.toUpperCase()) + (/^true$/i.test(m[2]) ? '' : ': ' + m[2]); };
  const kind = { item: 'gear', gem: 'support', config: 'in a fight', passive: 'passive' };
  return { say: 'Your boss DPS is **' + fmtInt(B.dps) + '**' + (B.sheet ? ', against ' + fmtInt(B.sheet) + ' on the sheet.' : '.'), rowsH: c.length ? 'What carries it, by what you\u2019d lose without it' : '', rows: c.map((x) => ({ t: nm(x), sub: kind[x.kind] || '', g: '\u2212' + fmtDec(-x.dps_pct) + '%' })),
    acts: [['Open checks', () => aqGo('health')]], next: ['What is the best damage upgrade?', 'What does my boss number assume?', 'Which support is weakest?'], ref: { t: 'topic', k: 'dps' } };
}
function aqResist(q) {
  const n = aqNorm(q), r = (rowsOf('c_checks') || []).filter((c) => /resist/i.test(c.area + c.check)), one = r.find((c) => n.indexOf(aqTok(c.check)[0]) >= 0), low = r.filter((c) => c.value < c.target);
  if (!r.length) return { say: 'The analysis has no resistance checks for this character.' };
  const word = (one || low[0] || r[0]).check.split(' ')[0], fix = one && one.value >= one.target ? [] : aqOpenUps().concat((rowsOf('c_upgrades') || []).filter((d) => d.cost === 'Skip')).filter((d) => new RegExp(word + ' resist', 'i').test(d.upgrade + ' ' + d.detail) && d.gain_ehp > 0).slice(0, 3);
  return { say: one ? '**' + one.check + ' is ' + fmtInt(one.value) + '%**' + (one.value >= one.target ? (one.over_cap ? ', ' + one.over_cap + ' over the cap. The spare is worth keeping unless you want its rune socket back.' : ', at the cap.') : ', ' + (one.target - one.value) + ' short of ' + one.target + '%.') : low.length ? '**' + aqList(low.map((c) => c.check.replace(/ resistance/i, ''))) + '** ' + (low.length === 1 ? 'is' : 'are') + ' below the cap. The rest are fine.' : 'All your resistances are capped.',
    rows: one ? [] : r.map((c) => ({ t: c.check, sub: c.over_cap ? c.over_cap + ' over the cap' : '', g: fmtInt(c.value) + '%', bad: c.value < c.target })).concat(fix.map((d) => ({ t: aqTitle(d), sub: d.cost === 'Skip' ? 'measured, not in the plan' : aqCost(d), g: aqGain(d), go: () => aqAsk(aqTitle(d), aqUpgrade(d)) }))),
    notes: one ? [one.note && !/over the cap|^Capped/i.test(one.note) ? one.note : '', fix.length ? 'The analysis measured this fix: ' + aqTitle(fix[0]) + ' (' + aqGain(fix[0]) + '). ' + (fix[0].tradeoff || '') : ''].filter(Boolean) : [], next: ['How do I survive longer?', 'Which line on my gear does least?'], ref: fix[0] ? { t: 'up', d: fix[0] } : null };
}
function aqBoss() {
  const D = aqD(), b = ((D.extra || {}).bosses || []), B = aqNow(), some = (D.conditions || []).filter((c) => c.state === 'sometimes'), up = aqOpenUps().filter((d) => d.fits !== 'map' && d.gain_boss > 0).sort((x, y) => y.gain_boss - x.gain_boss).slice(0, 3);
  const def = (rowsOf('c_defence') || []), phys = def.find((d) => d.type === 'Physical'), t = b[0] && b[0].slam_target, p = B.phys || (phys && phys.max_boss);
  return { say: t ? (p >= t ? 'You can take a full physical slam from **' + b[0].boss + '**.' : 'Dodge the slams. The heaviest physical ones hit for about **' + fmtInt(t) + '**, and you survive **' + fmtInt(p) + '** from full Life.') : 'Here is what the analysis has on bosses.', figs: [['Boss DPS', B.dps, null], ['EHP', B.ehp, null], ['Physical max hit', p, null]],
    rowsH: up.length ? 'Biggest boss gains left' : '', rows: up.map((d) => ({ t: aqTitle(d), sub: aqCost(d), g: aqGain(d), go: () => aqAsk(aqTitle(d), aqUpgrade(d)) })),
    notes: [some.length ? 'You can also trigger ' + aqList(Array.from(new Set(some.map((c) => (c.by && c.by[0]) || c.label))).slice(0, 4)) + ' in the fight. Those aren\u2019t always up, so your boss DPS doesn\u2019t rely on them unless you ticked them in Config.' : ''].filter(Boolean), next: ['What does my boss number assume?', 'How do I survive longer?'], ref: up[0] ? { t: 'up', d: up[0], goal: 'dps', done: [up[0].rank] } : null };
}
function aqConds(q) {
  const C = (aqD().conditions || []), n = aqTok(q).filter((w) => w.length > 3 && !/^(what|does|boss|number|numbers|assume|assumes|count|counted|config|setting|settings|condition|conditions|enemy|have|recently|with|when)$/.test(w));
  if (!C.length) return { say: 'This analysis did not record its fight conditions. Analyse again to get them.', acts: [['Open Config', () => aqGo('charset')]] };
  const W = { on: 'Always up on a boss.', auto: 'Already counted.', sometimes: 'Only some of the time.', mapping: 'Only while mapping.' }, lab = (c) => String(c.label).replace(/^(Do you use|Are you|Is the enemy|Is|Have you|Enemy has|# of)\s+/i, '').replace(/\?$/, '').replace(/^./, (z) => z.toUpperCase()) + (typeof c.value === 'number' ? ': ' + c.value : '');
  const hit = C.filter((c) => { const t = aqTok(c.label + ' ' + (c.by || []).join(' ')); return n.some((w) => t.some((x) => aqEq(w, x))); });
  if (hit.length && hit.length < 5) return { say: hit.length === 1 ? '**' + lab(hit[0]) + '.** ' + (W[hit[0].state] || '') + ' ' + hit[0].why + '.' : 'Here is how those are counted.', rows: hit.length > 1 ? hit.map((c) => ({ t: lab(c), sub: c.why, g: (W[c.state] || '').replace(/\.$/, '') })) : [], acts: [['Open Config', () => aqGo('charset')]], next: ['What does my boss number assume?'] };
  const on = C.filter((c) => c.state === 'on' || c.state === 'auto');
  return { say: 'Your boss DPS counts **' + aqList(on.map(lab)) + '**, because your build keeps them up by itself.', rowsH: 'Left out unless you tick them', rows: C.filter((c) => c.state === 'sometimes').slice(0, 7).map((c) => ({ t: lab(c), sub: c.why, g: '' })), acts: [['Open Config', () => aqGo('charset')]], next: ['Where does my damage come from?', 'Am I ready for bosses?'] };
}
function aqSupports() {
  const L = lvData(), G = L && L.gems, c = (rowsOf('c_gems') || []), r = G ? G.now.map((n, i) => ({ n, i, v: G.none[i] })).sort((a, b) => b.v - a.v) : []; if (!r.length) return c.length ? { say: 'These are your supports, by how much of the damage they carry.', rows: c.slice(0, 6).map((s) => ({ t: s.skill, sub: clip(s.advice, 120), g: '' })) } : { say: 'The analysis has no support numbers for this character.' };
  const w = r[0], fam = (n) => G.fam[n] || n, have = G.now.map(fam), best = Object.keys(G.r).filter((x) => G.r[x][w.i] != null && x !== w.n && G.lin.indexOf(x) < 0 && have.filter((_, j) => j !== w.i).indexOf(fam(x)) < 0).map((x) => [x, G.r[x][w.i]]).sort((a, b) => b[1] - a[1])[0];
  return { say: '**' + w.n + '** carries the least on ' + (G.skill || 'your main skill') + ', and it is still worth ' + fmtDec(Math.abs(w.v) / 100) + '% of your DPS.' + (best ? best[1] > 0 ? ' **' + best[0] + '** measures ' + signPct(best[1] / 100) + ' in its place.' : ' No ordinary support beats it. The closest is ' + best[0] + ' at ' + signPct(best[1] / 100).replace('-', '\u2212') + '.' : ''),
    rowsH: 'What each is worth', rows: r.slice().reverse().map((x) => { const e = c.find((y) => y.skill === x.n); return { t: x.n, sub: e ? clip(e.advice, 110) : '', g: '\u2212' + fmtDec(Math.abs(x.v) / 100) + '% without' }; }),
    notes: ['Lineage gems are left out here because their conditions need checking one by one. Ask about one by name.'], acts: [['Try swaps', () => aqGo('try', '#sec-try-gems')]], next: ['Is there a Lineage gem worth buying?', 'Which auras should I run?'] };
}
function aqLineage() {
  const L = lvData(), U = uniqMap(), rows = (rowsOf('c_upgrades') || []).filter((d) => U && uniquesIn(d.upgrade).some((n) => U.gem[n])), open = rows.filter((d) => !DONE_COST[d.cost]), F = (aqA().findings || []).filter((t) => /lineage/i.test(t));
  return { say: open.length ? 'Yes: **' + aqTitle(open[0]) + '**.' : rows.length ? 'Not one worth your divines right now.' : 'The analysis did not find one that fits.', rows: rows.slice(0, 4).map((d) => ({ t: aqTitle(d), sub: d.cost === 'Done' ? 'you have it' : d.cost === 'Skip' ? 'measured, not worth it' : aqCost(d), g: aqGain(d), go: () => aqAsk(aqTitle(d), aqUpgrade(d)) })), notes: F.slice(0, 1), next: L ? ['Which support is weakest?'] : [], ref: rows[0] ? { t: 'up', d: rows[0] } : null };
}
function aqGem(e, others) {
  const L = lvData(), G = L && L.gems, men = aqMentions(e.n), up = (rowsOf('c_upgrades') || []).find((d) => !isTreeUp(d) && aqNorm(d.upgrade).indexOf(aqNorm(e.n)) >= 0), U = uniqMap(), div = U && U.gem[e.n] ? U.m[e.n] : null, price = div != null ? 'About ' + fmtD(div) + ' div on poe.ninja.' : '';
  if (!G) return { say: men[0] || 'This analysis did not measure supports one by one. Analyse again and it will.', notes: men.slice(1) };
  const at = G.now.indexOf(e.n), vs = (others || []).find((o) => o.t === 'sup' && G.now.indexOf(o.n) >= 0 && o.n !== e.n);
  if (at >= 0 && !vs) { const c = (rowsOf('c_gems') || []).find((y) => y.skill === e.n); return { say: 'Keep **' + e.n + '**. Without it you lose ' + fmtDec(Math.abs(G.none[at]) / 100) + '% DPS.', notes: [c && c.advice].concat(men).filter((t, i, a) => t && a.findIndex((y) => y && aqNorm(y).indexOf(aqNorm(t).slice(0, 40)) >= 0) === i).slice(0, 2), acts: [['Try swaps', () => aqGo('try', '#sec-try-gems')]], next: ['Which support is weakest?'], ref: { t: 'gem', n: e.n } }; }
  if (up) { const a = aqUpgrade(up); if (price) a.notes.push(price); return a; }
  const g = G.r[e.n]; if (!g) return { say: e.other ? '**' + e.n + '** is on ' + e.other + ' in your build.' + (men[0] ? '' : ' The analysis did not score it there.') : 'I have no measurement for **' + e.n + '** on ' + (G.skill || 'your main skill') + '.', notes: men.concat(price || []), next: ['Which support is weakest?'] };
  const fam = (n) => G.fam[n] || n, dup = G.now.findIndex((n) => fam(n) === fam(e.n)), ok = g.map((v, i) => [i, v]).filter((x) => x[1] != null && (dup < 0 || x[0] === dup)), i = vs ? G.now.indexOf(vs.n) : (ok.sort((a, b) => b[1] - a[1])[0] || [0])[0], v = g[i], none = v === G.none[i];
  const acts = [['Try it', () => { lvEdit((T) => { Array.from(T.ups).forEach((k) => { const u = L.ups[k]; if (u && u.gem && u.gem[0] === i) T.ups.delete(k); }); T.gems[i] = e.n; }); toast('Trying ' + e.n + '. The bar at the top shows the effect.'); if (aqSmall()) askOpen(false); }]];
  if (v > 0 && men.length) return { say: 'PoB reads ' + signPct(v / 100) + ' for **' + e.n + '** in place of ' + G.now[i] + ', but read this before you buy it.', notes: men.concat(price || []), acts, next: ['Which support is weakest?'], ref: { t: 'gem', n: e.n } };
  return { say: '**' + e.n + '** in place of ' + G.now[i] + (none ? ': PoB can\u2019t score it. It sees no difference between this gem and an empty socket, which usually means the gem has a condition PoB can\u2019t check.' : v > 0 ? ' measures **' + signPct(v / 100) + ' DPS**.' : v < 0 ? ' loses **' + fmtDec(-v / 100) + '% DPS**' + (vs ? '.' : ', and that is its best socket.') : ' changes nothing in PoB.'),
    notes: men.concat(v > 1000 && G.lin.indexOf(e.n) >= 0 && !men.length ? ['A gain that large from a Lineage gem often means PoB assumes its condition is met. Check what it needs first.'] : [], price || []).filter(Boolean).slice(0, 3), acts, next: ['Which support is weakest?'].concat(e.alt && e.alt.t === 'pass' ? ['What does the passive ' + e.n + ' do?'] : []), ref: { t: 'gem', n: e.n } };
}
// a passive you could take: the path to it, what the path is worth, and what pays for it
function aqPassive(e) {
  const L = lvData(), rows = lvRows(); if (!rows) return { say: 'The passive tree is still loading. Ask again in a moment.' };
  const G = lvStart(rows), r = G.by.get(e.id) || {}, eff = String(r.effect || '').replace(/\s+\/\s+/g, '. '), up = (rowsOf('c_upgrades') || []).find((d) => isTreeUp(d) && d.nodes && (d.nodes.add || []).indexOf(e.id) >= 0), show = ['Show on the tree', () => { if (aqSmall()) askOpen(false); selectTab('tree'); tmGoTo(e.id, false); }], men = aqMentions(e.n, 1);
  if (r.taken) {
    if (G.sets.has(e.id)) return { say: 'You have **' + r.name + '** in weapon set ' + String(r.taken).slice(-1) + '.', notes: [eff].concat(men), acts: [show] };
    const g = lvGroup(G, e.id), x = L && L.drop && L.drop[e.id];
    return { say: 'You have **' + r.name + '**.' + (x ? x.some(Boolean) ? ' Dropping it costs ' + lvGain(x).replace(/-/g, '\u2212') + (g.size > 1 ? ', counting the ' + aqN(g.size - 1, 'passive') + ' that would go with it' : '') + ', and frees ' + aqN(g.size, 'point') + '.' : ' PoB shows no change without it. That can mean it has a condition PoB can\u2019t check, so look at what it says before you drop it.' : ''), notes: [eff].concat(men), acts: [show], next: ['What can I drop from my tree?'], ref: { t: 'pass', e } };
  }
  if (up) { const a = aqUpgrade(up); a.notes = [eff].concat(a.notes); a.acts.push(show); a.next = ['What can I drop from my tree?', 'Where do my next points go?']; return a; }
  const have = new Set(G.core), path = lvWay(G, have, e.id), way = G.way, far = !L || !L.add || lvDist(G, L, e.id) > L.reach;
  if (!path.length) return { say: '**' + r.name + '** ' + (lockNeeds(e.id) ? 'stays locked until you have ' + lvLockWord(G, e.id) + ', and your tree can\u2019t get there.' : 'can\u2019t be reached from your tree.'), notes: [eff], acts: [show] };
  const S = lvEmpty(); path.forEach((i) => S.add.add(i)); const v = far ? null : lvEval(L, S, rows).r, left = L ? L.points : null, short = left == null ? 0 : path.length - left, pay = left == null ? '' : short <= 0 ? 'You have ' + left + ' left from levelling to 100, so it fits.' : (left ? 'You only have ' + left + ' left before level 100, so ' : 'You have no levels left to pay for it, so ') + short + ' must come from dropping something else.', free = short > 0 && short <= 8 ? aqFree(short, path) : [];
  return { say: '**' + r.name + '** is ' + aqN(path.length, 'point') + ' away.' + (v ? v.every((x) => Math.abs(x - 1) < 5e-4) ? ' PoB shows no change from it, which can mean it has a condition PoB can\u2019t check.' : ' The path is worth **' + (lvGain(v.map((x) => Math.round((x - 1) * 1e4)))) + '**.' : ' That\u2019s too far for the analysis to have measured it.'), notes: [eff, way ? 'It opens with ' + lvLockWord(G, e.id) + '. ' + lvWayWord(G, way) : '', pay && '**Points:** ' + pay + (free.length ? ' Cheapest to free: ' + aqList(free.map((f) => f.name + ' (' + aqN(f.n, 'point') + ', ' + f.g + ')')) + '.' : '')].concat(men).filter(Boolean),
    acts: (far ? [] : [['Try it', () => { lvEdit((T) => path.forEach((i) => T.add.add(i))); if (aqSmall()) askOpen(false); selectTab('tree'); document.querySelectorAll('[data-tmplan="try"]').forEach((b) => b.click()); tmGoTo(e.id, false); }]]).concat([show]), next: ['What can I drop from my tree?', 'Where do my next points go?'], ref: { t: 'pass', e } };
}
function aqWorth(e) { // a passive's gain and points, for comparing two
  const L = lvData(), G = lvStart(lvRows()), r = G.by.get(e.id) || {}, x = r.taken ? (L && L.drop && L.drop[e.id]) : null, n = r.taken ? lvGroup(G, e.id).size : 0; if (r.taken) return { t: 'you have it, ' + aqN(n, 'point'), g: x ? aqLoss(x) : '' };
  const p = lvWay(G, new Set(G.core), e.id), up = (rowsOf('c_upgrades') || []).find((d) => isTreeUp(d) && d.nodes && (d.nodes.add || []).indexOf(e.id) >= 0), k = (up && up.nodes.add.length) || p.length || 99;
  const pt = aqN(k, 'point') + (L && k > L.points ? ', and you have ' + L.points + ' left' : ''); if (up) return { t: pt, g: aqGain(up) };
  if (!L || !L.add || !p.length || lvDist(G, L, e.id) > L.reach) return { t: p.length ? aqN(k, 'point') + ', too far to have been measured' : 'can\u2019t be reached', g: '' };
  const S = lvEmpty(); p.forEach((i) => S.add.add(i)); const v = lvEval(L, S, lvRows()).r.map((y) => Math.round((y - 1) * 1e4)); return { t: pt, g: lvGain(v) };
}
// the passives that cost least to give up, whole groups at a time
function aqFree(need, avoid) {
  const L = lvData(), rows = lvRows(); if (!L || !L.drop || !rows) return []; const G = lvStart(rows), out = [], used = new Set(), av = new Set(avoid || []);
  const c = Object.keys(L.drop).map(Number).filter((i) => G.core.has(i)).map((i) => { const g = lvGroup(G, i), x = L.drop[i]; return { i, g, n: g.size, x, loss: Math.max(0, -x[0]) + Math.max(0, -x[1]) * 0.5 }; })
    .filter((o) => o.loss > 0 && (G.by.get(o.i) || {}).kind !== 'Socket' && o.n <= 7 && !Array.from(o.g).some((k) => G.sets.has(k) || (G.adj.get(k) || []).some((m) => av.has(m)))).sort((a, b) => a.loss / a.n - b.loss / b.n);
  let got = 0; c.forEach((o) => { if (got >= need || Array.from(o.g).some((k) => used.has(k))) return; o.g.forEach((k) => used.add(k)); got += o.n; const big = Array.from(o.g).map((k) => G.by.get(k)).filter((r) => r && r.kind !== 'Normal').map((r) => r.name);
    out.push({ id: o.i, ids: Array.from(o.g), n: o.n, name: big.length ? big.slice(0, 2).join(' and ') : (G.by.get(o.i) || {}).name || 'small passive', eff: String((G.by.get(o.i) || {}).effect || '').replace(/\s+\/\s+/g, ', '), g: aqLoss(o.x) }); });
  return got >= need ? out : [];
}
function aqRespec() {
  const L = lvData(); let f = aqFree(6); if (!f.length) f = aqFree(3); if (!f.length) return { say: L ? 'I found no small group of passives you could drop cheaply.' : 'This analysis did not measure your passives one by one. Analyse again and it will.' };
  const G = lvStart(lvRows()), z = Object.keys(L.drop).map(Number).filter((i) => G.core.has(i) && !L.drop[i].some(Boolean) && G.by.get(i).kind === 'Notable').map((i) => G.by.get(i).name);
  return { say: 'These cost the least to give up. Together they free **' + aqN(f.reduce((s, x) => s + x.n, 0), 'point') + '**.', rows: f.map((x) => ({ t: x.name, sub: aqN(x.n, 'point') + (x.eff ? ' \u00b7 ' + clip(x.eff, 80) : ''), g: x.g })), notes: [z.length ? 'PoB shows no change for ' + aqList(z.slice(0, 5)) + '. That can mean a condition it can\u2019t check, so read ' + (z.length === 1 ? 'it' : 'them') + ' before you drop any.' : '', L.points ? 'You also have ' + L.points + ' left from levelling to 100.' : ''].filter(Boolean),
    acts: [['Try dropping them', () => { lvEdit((T) => f.forEach((x) => x.ids.forEach((i) => T.drop.add(i)))); aqGo('tree', '#sec-treemap'); document.querySelectorAll('[data-tmplan="try"]').forEach((b) => b.click()); }]], next: ['Where do my next points go?'] };
}
function aqPoints() { const a = aqNext(null, true), L = lvData(); if (L && a.figs) a.notes.push('You have ' + aqN(L.points, 'point') + ' left before level 100.'); a.next = ['What can I drop from my tree?', 'What else?']; return a; }
function aqSlotAns(slot) {
  const n = slot.toLowerCase(), cov = (rowsOf('c_coverage') || []).filter((c) => c.area !== 'Skills' && String(c.slot).toLowerCase().indexOf(n) === 0 && (/swap|set 3/i.test(slot) || !/swap|set 3/i.test(c.slot))), L = lvData();
  const ups = (rowsOf('c_upgrades') || []).filter((d) => String(d.slot).toLowerCase().indexOf(n) === 0 && d.cost !== 'Keep' && d.cost !== 'Done').sort((a, b) => (DONE_COST[a.cost] ? 1 : 0) - (DONE_COST[b.cost] ? 1 : 0) || a.rank - b.rank);
  if (!cov.length && !ups.length) return { say: 'The analysis has nothing on that slot.' };
  const one = cov.length === 1 ? cov[0] : null, it = one && L && L.items[one.slot], x = (it && it.x) || {}, ln = Object.keys(x).map((l) => [l, x[l]]).sort((a, b) => (Math.abs(b[1][0]) + Math.abs(b[1][1]) / 2) - (Math.abs(a[1][0]) + Math.abs(a[1][1]) / 2)), uns = it ? (it.lines || []).filter((l) => !x[l] && !/^(Allocates|Has \d|Grants)/i.test(l)) : [], live = ups.filter((d) => !DONE_COST[d.cost]);
  const a = { say: one ? '**' + one.item + '**: ' + ({ Keep: 'keep it.', Upgrade: 'worth upgrading.', Option: 'fine for now, with an option if one turns up.' }[one.verdict] || one.verdict + '.') + ' ' + one.note : 'Here is each ' + n.replace(/ \d$/, '') + '.', rows: one ? ln.map(([l, v]) => ({ t: l, g: aqLoss(v) })) : cov.map((c) => ({ t: c.item, sub: c.slot + ' \u00b7 ' + clip(c.note, 110), g: c.verdict, go: () => aqAsk(c.slot, aqSlotAns(c.slot)) })), rowsH: one && ln.length ? 'What you\u2019d lose without each line' : '',
    notes: [one && uns.length ? 'Not scored by PoB: ' + uns.join('; ') + '.' : ''].concat(ups.slice(0, 2).map((d) => (DONE_COST[d.cost] ? '**Option:** ' : '**Upgrade:** ') + aqTitle(d) + (aqGain(d) ? ' (' + aqGain(d) + (aqCost(d) ? ', ' + aqCost(d) : '') + ')' : '') + '.' + (one && d.tradeoff ? ' ' + d.tradeoff : ''))).filter(Boolean),
    acts: live[0] ? aqUpActs(live[0]) : ups[0] ? aqUpActs(ups[0]).slice(0, 1) : [], next: ['Which line on my gear does least?', 'I found a drop, is it better?'], ref: ups[0] ? { t: 'up', d: ups[0] } : null };
  return a;
}
function aqWeak() {
  const L = lvData(); if (!L) return { say: 'This analysis did not measure your gear line by line. Analyse again and it will.' };
  const out = []; Object.keys(L.items).forEach((s) => { const it = L.items[s]; if (/swap|set 3|charm|flask/i.test(s) || !it.x) return; Object.keys(it.x).forEach((l) => out.push([s, it.name, l, it.x[l], Math.abs(it.x[l][0]) + Math.abs(it.x[l][1]) / 2])); });
  out.sort((a, b) => a[4] - b[4]); const uns = Object.keys(L.items).filter((s) => L.items[s].x).flatMap((s) => L.items[s].lines.filter((l) => !L.items[s].x[l] && !/^(Allocates|Has \d|Grants)/i.test(l) && !/movement speed|spirit/i.test(l)).map((l) => l + ' (' + s + ')')).slice(0, 4);
  return { say: out.length ? 'The line doing least is **' + out[0][2] + '** on your ' + out[0][0].toLowerCase() + '.' : 'No gear lines were measured.', rowsH: 'Weakest lines, by what you\u2019d lose', rows: out.slice(0, 6).map((o) => ({ t: o[2], sub: o[0] + ' \u00b7 ' + o[1], g: aqLoss(o[3]) })), notes: [uns.length ? 'PoB gives these no score, though they can still matter in play: ' + uns.join('; ') + '.' : '', 'A resistance or attribute line can look small and still hold a cap or a requirement.'].filter(Boolean), next: ['What is my next upgrade?', 'I found a drop, is it better?'] };
}
// against the step the plan has for that slot: is this one as good as what it asks for
function aqStep(s, d, h) {
  const p = planPicked(planUnit()), R = rowsOf('c_upgrades') || [], y = p && p.steps.find((q) => { const x = R.find((z) => Number(z.rank) === Number(q.rank)); return x && x.slot === s && !isDone(x); }); if (!y) return '';
  const a = Math.max(0, y.dps || 0), b = Math.max(0, y.ehp || 0), want = a + b, got = (a >= 1 ? d : Math.min(0, d)) + (b >= 1 ? h : Math.min(0, h)); if (want < 1) return '';   // only what the step is for counts, and anything lost
  return 'Your plan wants about ' + [a >= 1 ? signPct(a) + ' DPS' : '', b >= 1 ? signPct(b) + ' EHP' : ''].filter(Boolean).join(' and ') + ' from this slot. ' + (got >= want * 0.9 ? 'This one is as good, so it does that step.' : got > want * 0.4 ? 'This one gets part of the way: fine as a cheap step, not for a high price.' : got > 0.2 ? 'This one is far short of it, so keep looking.' : 'This one does not bring that.');
}
// where the figures of a pasted item come from: a sum over its lines, or the whole item in Path of Building
const AQ_SHORT = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence', spirit: 'Spirit', mana: 'Mana to keep using your main skill' };
function aqMeasured(M, whole, old) {
  if (whole) return '**Measured** as a whole item in Path of Building, on the build you last analysed.';
  const e = '**An estimate**, added up line by line from your analysis. ';
  return e + (old ? 'You ticked off an upgrade in this slot since, so analyse again to have items measured here.' : !M ? 'The Windows app measures the whole item in Path of Building.' : M.state === 'running' ? 'Now measuring the whole item in Path of Building, about 10 seconds\u2026' : M.state === 'cannot' ? 'Run the deep analysis again and the app measures the whole item.' : 'Path of Building could not measure this one.');
}
// the app has an answer: every place that shows this item is drawn again
window.itemAgain = (text) => {
  Object.keys(AQ.chats).forEach((k) => ((k === charKey() && AQ.chats[k]) || { turns: [] }).turns.forEach((t) => { if (t.item === text && t.a) try { t.a = aqItem(text); AQ.drawn = ''; } catch (e) { /* the estimate stays */ } }));
  aqDraw(); dash.draw('drop_check');
};
// an item held against what this character wears: the best slot for it first (R), or what stops that (no). est: the sum only, with nothing measured.
// Drawn by aqItem here and by the box over the game (yoursOf in local/app.js)
function aqHold(text, est) {
  const L = lvData(), I = lvParse(text), no = (a) => ({ no: a }); if (!L) return no({ say: 'This analysis did not measure your gear, so I can\u2019t compare drops yet. Analyse again and I can.' }); if (I.err) return no({ say: I.err });
  const fit = Object.keys(L.items).filter((s) => L.items[s].type === I.type), wp = I.wpn && !fit.length ? Object.keys(L.weapons || {}) : [], slots = (fit.length ? fit : wp).filter((s) => !I.wpn || (L.weapons && L.weapons[s])); if (!slots.length) return no({ say: 'You have nothing in that slot to compare **' + I.name + '** with.' });
  const S0 = lvReal(L), b0 = lvEval(L, S0, lvRows()), B = lvNow(L), R = slots.map((s) => { const T = lvClone(S0); Array.from(T.ups).forEach((k) => { if ((L.ups[k] || {}).slot === s) T.ups.delete(k); }); T.items[s] = { it: I, runes: true }; const e = lvEval(L, T, lvRows()); return { s, q: e.r.map((x, i) => x / b0.r[i]), warn: e.warn.filter((w) => b0.warn.indexOf(w) < 0), X: lvItemDelta(L, s, I, true) }; });
  // the app measures the whole item in Path of Building (local/app.js) and that figure takes the place of the sum. Not for a slot where you ticked an upgrade off since: the analysis measured the piece before it
  const old = slots.filter((s) => Array.from(S0.ups).some((k) => (L.ups[k] || {}).slot === s)), M = !est && window.itemMeasured && !old.length ? window.itemMeasured(text, slots) : null, whole = !!M && M.state === 'ready' && R.every((r) => M.slots[r.s]);
  if (whole) R.forEach((r) => { const m = M.slots[r.s]; r.q = [m.dps, m.ehp, m.phys].map((v) => 1 + v / 100); r.warn = m.breaks.length ? ['It leaves you short of ' + aqList(m.breaks.map((b) => AQ_SHORT[b] || b.replace(/ res$/, ' resistance')))] : []; });
  R.sort((a, b) => (a.warn.length - b.warn.length) || (b.q[0] + b.q[1] / 2) - (a.q[0] + a.q[1] / 2));
  return { L, I, B, R, M, whole, old, slots };
}
function aqItem(text) {
  const H = aqHold(text); if (H.no) return H.no;
  const { L, I, B, R, M, whole, old } = H, x = R[0], d = x.q[0] - 1, h = x.q[1] - 1, eps = 0.002, v = x.warn.length ? '**Not as it is.** ' + x.warn.join('; ') + '.' : d > -eps && h > -eps && (d > eps || h > eps) ? '**Yes, equip it.**' : d < eps && h < eps && (d < -eps || h < -eps) ? '**No, yours is better.**' : Math.abs(d) <= eps && Math.abs(h) <= eps ? '**About the same.**' : h >= 0.02 && d < 0 && h > -4 * d ? '**Yes, for most fights.** More defence for very little damage:' : d >= 0.02 && h < 0 && d > -4 * h ? '**Yes, for most fights.** More damage for very little defence:' : '**It\u2019s a trade-off:** ' + (d > 0 ? 'more damage, less defence.' : 'more defence, less damage.');
  return { say: v + ' **' + I.name + '** in ' + x.s + ', instead of ' + (x.X.cur.name || 'nothing') + '.', figs: [['Boss DPS', B.dps * x.q[0], d * 100], ['EHP', B.ehp * x.q[1], h * 100], ['Physical max hit', B.phys * x.q[2], (x.q[2] - 1) * 100]], rows: R.slice(1).map((r) => ({ t: 'In ' + r.s, sub: r.warn.length ? r.warn[0] : 'instead of ' + r.X.cur.name, g: lvGain(r.q.map((y) => Math.round((y - 1) * 1e4))) })),
    notes: [aqMeasured(M, whole, old.length), aqStep(x.s, d * 100, h * 100), whole ? '' : x.X.un.length ? 'Not scored: ' + x.X.un.join('; ') + '.' : '', !whole && x.X.lost.length ? 'You\u2019d also lose, not scored: ' + x.X.lost.join('; ') + '.' : '', x.X.anoint.length ? 'This assumes you put the same anoint on it.' : '', !I.runes.length && (x.X.cur.runes || []).length ? 'Your current runes are counted on it too.' : '', !whole && I.wpn && I.type !== x.X.cur.type ? 'It\u2019s a different weapon type, so passives and skills that need yours would stop. That isn\u2019t counted.' : ''].filter(Boolean),
    acts: [['Try it on', () => { lvEdit((T) => { Array.from(T.ups).forEach((k) => { if ((L.ups[k] || {}).slot === x.s) T.ups.delete(k); }); T.items[x.s] = { it: I, runes: true }; }); if (aqSmall()) askOpen(false); toast('Trying it on. The bar at the top shows the effect.'); }], ['Sell or craft?', () => { askOpen(false); showView('craft'); setTimeout(() => { const ta = document.getElementById('item-text'); if (ta) { ta.value = text; ta.dispatchEvent(new Event('input', { bubbles: true })); } }, 60); }]].filter(Boolean), next: ['Which line on my gear does least?'] };
}
function aqWithout(E, q) {
  const L = lvData(), e = E[0];
  if (e && e.t === 'skill' && L && L.buffs && L.buffs[e.n]) { const b = L.buffs[e.n], z = !b.r.some(Boolean); return { say: (b.on ? 'Without **' : 'With **') + e.n + '**: ' + (z ? 'PoB shows no change, though it may do things PoB can\u2019t see.' : lvGain(b.r).replace(/-/g, '\u2212') + '.') + (b.on ? ' It frees ' + b.spirit + ' Spirit.' : ' It costs ' + b.spirit + ' Spirit.'), notes: ((rowsOf('c_skills') || []).filter((s) => s.skill === e.n).map((s) => s.note)).concat(e.n === 'War Banner' ? ['Planting it adds damage that isn\u2019t in that figure.'] : []), acts: [['Try it', () => { lvEdit((T) => { T.buffs[e.n] = !b.on; }); if (aqSmall()) askOpen(false); }]], next: ['Which auras should I run?'] }; }
  if (e && e.t === 'skill') { const a = aqThing(e, q, E); a.notes = ['This analysis didn\u2019t measure your build without it.'].concat(a.notes || []); return a; }
  if (e && e.t === 'sup') return aqGem(e, E.slice(1)); if (e && e.t === 'pass') return aqPassive(e);
  const slot = e && e.t === 'item' ? e.slot : aqSlot(q), c = ((aqD().extra || {}).contributions || []).find((x) => x.kind === 'item' && slot && x.label.toLowerCase().indexOf(slot.toLowerCase()) === 0);
  if (c && c.dps_pct > -99.5) return { say: 'Without **' + c.label.replace(/^[^:]*: /, '') + '** you\u2019d lose ' + [c.dps_pct ? fmtDec(-c.dps_pct) + '% DPS' : '', c.ehp_pct ? fmtDec(-c.ehp_pct) + '% EHP' : ''].filter(Boolean).join(' and ') + '.', next: ['Is my ' + slot.toLowerCase() + ' any good?'] };
  const w = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []), W = w.W, t = aqTok(q).filter((x) => x.length > 3), C = (aqD().conditions || []).find((y) => { const k = aqTok(y.label); return t.some((x) => k.some((z) => aqEq(x, z) && !/^(enemy|recently|have)$/.test(z))); });
  if (C && W && W.base) { const M = metaRow(), cur = M ? cfgNow(M) : w.base, a = Object.assign({}, cur), b = Object.assign({}, cur); a[C.var] = C.value; b[C.var] = typeof C.value === 'boolean' ? false : 0; const y = scenModel(W, w.base, a).ratio, z = scenModel(W, w.base, b).ratio; return { say: 'Without **' + String(C.label).replace(/^(Do you use|Are you|Is the enemy|Is|Have you)\s+/i, '').replace(/\?$/, '') + '**: ' + (lvGain([Math.round((z.dps / y.dps - 1) * 1e4), Math.round((z.ehp / y.ehp - 1) * 1e4)])).replace(/-/g, '\u2212') + '.', notes: [C.why + (C.by && C.by.length ? ' (' + C.by.join(', ') + ')' : '') + '.'], acts: [['Open Config', () => aqGo('charset')]], next: ['What does my boss number assume?'] }; }
  return slot ? aqSlotAns(slot) : null;
}
function aqThing(e, q, E) {
  if (e.t === 'sup') return aqGem(e, E.filter((x) => x !== e)); if (e.t === 'pass') return aqPassive(e); if (e.t === 'item') return aqSlotAns(e.slot);
  if (e.t === 'skill') { const s = (rowsOf('c_skills') || []).find((x) => x.skill === e.n), c = (rowsOf('c_coverage') || []).find((x) => x.area === 'Skills' && x.slot === e.n), b = lvData() && (lvData().buffs || {})[e.n]; if (!s && !c) return { say: '**' + e.n + '** is in your build, but the analysis did not score it.', notes: aqMentions(e.n) };
    return { say: '**' + e.n + '**: ' + ((s && s.verdict) || c.verdict || 'Keep').toLowerCase() + ' it' + (s && s.spirit_cost ? ', for ' + s.spirit_cost + ' Spirit' : '') + '.', notes: [c && c.note, b && b.r.some(Boolean) ? 'Without it: ' + lvGain(b.r).replace(/-/g, '\u2212') + '.' : '', c && c.item ? 'Supports: ' + c.item + '.' : ''].filter(Boolean), acts: [['Open skills', () => aqGo('skills')]], next: b ? ['Which auras should I run?'] : ['Which support is weakest?'] }; }
  const U = uniqMap(), men = aqMentions(e.n, 3), up = (rowsOf('c_upgrades') || []).find((d) => aqNorm(d.upgrade).indexOf(aqNorm(e.n)) >= 0);
  if (up) { const a = aqUpgrade(up); a.notes.unshift(e.n + ' is about ' + fmtD(U.m[e.n]) + ' div on poe.ninja.'); return a; }
  return { say: '**' + e.n + '** is about **' + fmtD(U.m[e.n]) + ' div** on poe.ninja.' + (!noTrade() && U.m[e.n] > budgetDiv() ? ' That\u2019s over your ' + fmtD(budgetDiv()) + ' div budget.' : ''), notes: men.length ? men : ['The analysis says nothing about it, so it wasn\u2019t a standout for this build. Paste one here and I\u2019ll compare it with what you wear.'], next: ['What can I get for ' + fmtD(budgetDiv()) + ' div?'] };
}
const AQ_GLOSS = [[/\bwhat (is|does|are)\b.*\behp\b|\behp mean/, '**EHP** is how much total damage you can take before you die, once armour, evasion, block and resistances have done their part. It\u2019s an average, so also look at your max hit, which is the biggest single blow you survive.'],
  [/\b(sustainable|boss) dps mean|what (is|does|are).*(sustainable|boss) dps\b/, '**Boss DPS** counts only what your build keeps up by itself against a Pinnacle boss. **Sheet DPS** is Path of Building\u2019s number with your saved Config, which can include things you only have some of the time.'],
  [/\bwhat (is|does|are)\b.*\b(max(imum)? hit)\b/, '**Max hit** is the largest single hit of one damage type you survive from full Life.'], [/\bwhat (is|does|are)\b.*\blineage\b.*(mean|gem)/, '**Lineage gems** are rare, tradeable support gems with stronger effects. You can use only one of each.']];
const AQ_STATS = [[/\bcrit(ical)?\b.*\b(damage|multi|bonus)\b/, 'crit_multi', 'Critical damage', (v) => fmtDec(v) + '\u00d7'], [/\bcrit(ical)?\b/, 'crit_chance', 'Critical hit chance', (v) => fmtDec(v) + '%'], [/\battack speed\b|\battacks per second\b/, 'attacks_per_s', 'Attacks per second', (v) => fmtDec(v)], [/\bmove(ment)? speed\b/, 'move_pct', 'Movement speed', (v) => '+' + fmtDec(v) + '%'], [/\bmana\b/, 'mana_regen', 'Mana regeneration per second', (v) => fmtDec(v)], [/\benergy shield\b|\bes\b/, 'es', 'Energy Shield', fmtInt], [/\bevasion\b/, 'evasion', 'Evasion', fmtInt], [/\barmou?r\b/, 'armour', 'Armour', fmtInt], [/\blife\b|\bhealth\b/, 'life', 'Life', fmtInt]];
function aqStat(q) {
  const n = aqNorm(q), m = AQ_STATS.find((s) => s[0].test(n)), r = aqRun(); if (!m || r[m[1]] == null) return null;
  const words = m[2].split(' ')[0].toLowerCase(), men = aqIndex().filter((s) => (s.src === 'finding' || s.src === 'risk' || s.src === 'checked') && (' ' + s.n + ' ').indexOf(' ' + words + ' ') >= 0).slice(0, 2).map((s) => s.t);
  if (r[m[1]] === 0) return { say: 'You have no ' + m[2] + '.', notes: men };
  return { say: m[2] + ': **' + m[3](r[m[1]]) + '**.', notes: men, next: ['How do I survive longer?', 'Where does my damage come from?'] };
}
function aqAttr(q) {
  const c = (rowsOf('c_checks') || []).filter((x) => x.area === 'Attributes'), n = aqNorm(q), one = c.find((x) => n.indexOf(x.check.toLowerCase().slice(0, 3)) >= 0); if (!c.length) return { say: 'The analysis has no attribute checks for this character.' }; const l = one ? [one] : c, short = l.filter((x) => x.value < x.target);
  return { say: short.length ? 'You\u2019re short of **' + aqList(short.map((x) => (x.target - x.value) + ' ' + x.check)) + '**.' : one ? '**' + one.check + '**: you have ' + one.value + ' and need ' + one.target + '.' : 'You meet every attribute requirement.', rows: one ? [] : l.map((x) => ({ t: x.check, sub: 'needs ' + x.target, g: String(x.value), bad: x.value < x.target })), notes: one && one.note ? [one.note] : [] };
}
function aqChanged() {
  const a = aqA(), D = a.detail || {}, M = metaRow(); return { say: M && M.code_changed ? 'You\u2019ve updated your build since the last analysis, so those changes aren\u2019t measured yet.' : 'Your build is the one last analysed.', notes: (D.summary || []).slice(0, 2), acts: [['See what changed', () => aqGo('overview', '#sec-progress')]], next: ['What should I do next?'] };
}
function aqPlan() {
  const l = (rowsOf('c_live') || [])[0]; if (!l) return aqNext(); return { say: 'The whole plan takes your boss DPS from ' + fmtInt(l.dps) + ' to **' + fmtInt(l.top) + '** (' + signPct(l.top_vs) + ').', notes: (aqD().summary || []).filter((t) => /^Plan/i.test(t)), acts: [['Open upgrades', () => aqGo('upgrades')]], next: ['What should I do next?', 'What can I get for ' + fmtD(budgetDiv()) + ' div?'] };
}
function aqHelp() { const L = lvData(); return { say: 'Ask me about this character\u2019s gear, gems, passives, Spirit, damage or defence. I answer from its analysis.', notes: ['Name a gem or passive to see what it\u2019s worth, or paste an item from the game to see if it\u2019s better.' + (L ? '' : ' This character\u2019s analysis is an older one, so I know less about it. Analyse it again for swaps and drops.')], next: aqStart() }; }
function aqDropHow() { return { say: 'In the game, hover the item and press **Ctrl+C**, then paste it here. I\u2019ll compare it with what you wear.', next: ['Which line on my gear does least?'] }; }
const AQ_SKIP = new Set('keep low high the a an is are was be do does did i my me you your it its of to for in on at and or with what which how why when where who should would could can will have has had get got much many more most this that these those there any some if so just about from out up than then not no im ive id mine good bad better need want use using take run make best next now per'.split(' '));
function aqSearch(q) {
  const T = aqTok(q).filter((t) => t.length > 2 && !AQ_SKIP.has(t)), rows = aqIndex(); if (!T.length || !rows.length) return null;
  const has = (s, t) => s.n.split(' ').some((w) => aqEq(t, w) || (t.length >= 5 && w.indexOf(t.slice(0, -1)) === 0)), idf = T.map((t) => { const n = rows.filter((s) => has(s, t)).length; return n ? Math.log(1 + rows.length / n) : 0; }), full = T.reduce((s, _, i) => s + (idf[i] || 4), 0);
  const hit = rows.map((s) => ({ s, v: T.reduce((a, t, i) => a + (idf[i] && has(s, t) ? idf[i] : 0), 0) })).filter((x) => x.v / full >= 0.5).sort((a, b) => b.v - a.v).filter((x, i, a) => a.findIndex((y) => y.s.t === x.s.t) === i).slice(0, 3);
  return hit.length ? { say: 'This is what the analysis says about that.', rows: hit.map((x) => ({ t: x.s.label, sub: x.s.t, long: true })), soft: true, next: aqStart().slice(0, 2) } : null;
}
function aqFollow(q, ref) {
  const n = aqNorm(q), d = ref && ref.d, short = n.split(' ').length <= 6; if (!short) return null;
  if (/^(what else|whats next|next|next one|another|another one|and then|then what|anything else|more|after that)$/.test(n)) return aqNext(ref && ref.goal, ref ? ref.tree : null, ref && ref.done ? ref.done : d ? [d.rank] : []);
  if ((!ref || !d) && /^(why|how come|explain|tell me more|how much|price|cost|worth it|try it)$/.test(n)) return { say: 'About what? Name the gem, passive or slot and I\u2019ll go into it.', next: aqStart().slice(0, 3) };
  if (!ref) return null;
  if (d) {
    if (/^(why|how come|explain|tell me more|why (that|this|it)( one)?|why is (that|it)( .{0,20})?|explain (it|that|this)|more detail|details)$/.test(n)) return { say: '**' + aqTitle(d) + ':** ' + (d.why || d.detail), notes: [d.why ? d.detail : '', d.confidence ? '**How it was measured:** ' + d.confidence + '.' : ''].filter(Boolean), acts: aqUpActs(d), next: ['What do I give up?', 'What else?'], ref };
    if (/^(what (do|would|will) i (give up|lose)|(whats|what is|what are) the (trade ?offs?|downsides?|catch|risks?)|any (downsides?|risks?|catch|trade ?offs?)|trade ?offs?|downsides?)$/.test(n)) return { say: d.tradeoff ? '**' + aqTitle(d) + ':** ' + d.tradeoff : 'The analysis lists no trade-off for this one.', acts: aqUpActs(d), next: ['What else?'], ref };
    if (/\b(keep on it|have to keep|must keep|what to look for|which mods|what mods|what stats)\b/.test(n)) return { say: '**' + aqTitle(d) + ':** ' + d.detail, notes: [1, 2, 3].filter((i) => d['link' + i + '_label']).map((i) => '**Search ' + i + ':** ' + d['link' + i + '_label']), acts: aqUpActs(d), next: ['What do I give up?', 'What else?'], ref };
    if (/^((where|how) (do|can|would) i (buy|find|get) (it|that|one|this)|where from|(trade |search |the )*(link|search|trade)|(show|give) me the (trade |search )*(link|search|trade)|find (it|one)|buy (it|one))$/.test(n)) { const u = aqTrade(d); return { say: u ? 'Here\u2019s the trade search for **' + aqTitle(d) + '**, capped at ' + fmtD(urlCap(u)) + ' div.' : d.get || 'That one isn\u2019t something to buy.', acts: u ? [['Search trade', u]] : [], ref }; }
    if (/^(how much|how much (is|does|would|for) (it|that|this)( cost)?|price|cost|(is|are) (it|that|this) (worth it|expensive|cheap)|worth it|(whats|what is) the (price|cost))$/.test(n)) { const c = costOf(d); return { say: '**' + aqTitle(d) + '**: ' + (c && c.find ? 'you do not trade, so find or craft it' : c ? c.div ? costTxt(c) + ' (' + c.how + ')' : 'free' : 'the analysis has no price for it') + (aqGain(d) ? ', for ' + aqGain(d) : '') + '.', acts: aqUpActs(d), ref }; }
    if (/^(try it|try that|do it|show me|test it)$/.test(n)) { const t = aqTryUp(d); if (t) { t[1](); return { say: 'Trying **' + aqTitle(d) + '**. The bar at the top of the page shows the effect, and Reset undoes it.', ref }; } return { say: 'That one can\u2019t be tried out on the page.', ref }; }
  }
  return null;
}
function aqAnswer(q) {
  const raw = String(q || ''), n = aqNorm(raw), ref = aqChat().ref;
  if (looksLikeItem(raw) || /^\s*(Item Class|Rarity):/m.test(raw)) return aqItem(raw);
  if (looksLikeCode(raw)) return { say: 'That\u2019s a build code. Paste it under Update code to use it.', acts: [['Update code', () => { askOpen(false); clickFirst('#code-open'); }]] };
  if (dash.data('c_upgrades').status === 'loading') return { say: 'The analysis is still loading. Ask again in a moment.' };
  if (!(rowsOf('c_upgrades') || []).length && !(rowsOf('c_checks') || []).length) return { say: 'This character hasn\u2019t been analysed yet, so I have nothing to answer from.', acts: [['Analyse', () => { askOpen(false); clickFirst('#char-analyse'); }]] };
  if (/^(hi|hello|hey|help|yo|what can you do|what can i ask( you)?|what do you know|how does this work)$/.test(n)) return aqHelp();
  if (/^(thanks?|thank you|cheers|ta|ok|okay|great|nice|cool)\b/.test(n) && n.split(' ').length < 4) return { say: 'Any time.', next: aqStart().slice(0, 2) };
  { const h = window.guideAsk && window.guideAsk(n, ref && ref.t === 'up' ? ref.d : null); if (h) return h; }   // how to do it, how sure, where the build stands (guide.js)
  const f = aqFollow(raw, ref); if (f) return f;
  const g = AQ_GLOSS.find((x) => x[0].test(n)); if (g) return { say: g[1], next: ['How do I survive longer?', 'Where does my damage come from?'] };
  if (/\b(drop|item|this)\b.*\b(better|upgrade)\b/.test(n) && /\b(found|drop|paste|compare)\b/.test(n)) return aqDropHow();
  const E = aqFind(raw), slot = aqSlot(raw), wo = /\b(without|remove|removing|lose|drop|dropping|turn off|take off|get rid|unspec)\b/.test(n), has = (re) => re.test(n);
  if (wo && !has(/\b(what|which)\b.*\b(can|could|should|to)\b.*\b(drop|remove|unspec)\b/)) { const a = aqWithout(E, raw); if (a) return a; }
  if (E.length) { const s = E.filter((e) => e.t === 'sup' && !e.own), e = s[0] || E[0]; if (E.length > 1 && E.every((x) => x.t === 'pass') && has(/\b(or|vs|versus|better|than|instead)\b/)) { const A = E.slice(0, 3).map((x) => [x, aqPassive(x), aqWorth(x)]); return { say: 'Here is what each gives for its points.', rows: A.map(([x, a, w]) => ({ t: x.n, sub: w.t, g: w.g, go: () => aqAsk(x.n, a) })), notes: ['Tap one for its trade-offs and what pays for it.'], next: ['What can I drop from my tree?'] }; } return aqThing(e, raw, E); }
  const m = /(\d+(?:\.\d+)?)\s*(?:d|div|divs|divine|divines)\b/.exec(raw.toLowerCase()); if (m) return aqBudget(Number(m[1]));
  if (has(/\blineage\b/)) return aqLineage();
  if (has(/\b(aura|auras|spirit|buffs?|heralds?|reservation|reserve)\b/)) return aqSpirit();
  if (has(/\b(drop|respec|refund|free up|unspec)\b/) && !slot) return aqRespec();
  if (has(/\b(weakest|least|worst|useless|wasted?|dead)\b/)) return has(/\b(support|gem|link|socket)s?\b/) ? aqSupports() : slot ? aqSlotAns(slot) : has(/\b(passive|point|node|tree)s?\b/) ? aqRespec() : aqWeak();
  if (slot) return aqSlotAns(slot);
  if (has(/\b(whole|entire|full|everything|all of (it|them)|rest of the) ?(plan|upgrades?)?\b/) && has(/\b(plan|upgrades?|do|did|buy)\b/)) return aqPlan();
  if (has(/\b(res|resist|resists|resistances?|caps?|capped)\b/)) return aqResist(raw);
  if (has(/\b(attributes?|strength|dexterity|intelligence|str|dex|int)\b/)) return aqAttr(raw);
  if (has(/\b(assumes?|counts?|counted|config|conditions?|surrounded|frenzy|charges?|rage|banner planted|parry|parried|exposed|exposure|intimidated?)\b/)) return aqConds(raw);
  if (has(/\b(passives?|points?|nodes?|tree|level ?up|levelling|leveling|notables?)\b/)) return aqPoints();
  if (has(/\b(supports?|gems?|links?|sockets?)\b/)) return aqSupports();
  const def = has(/\b(surviv\w*|tank\w*|def\w*|die|dying|died|death|dead|kill(s|ed|ing)? me|killing|squishy|one ?shot\w*|ehp|max hit|safer|hc|hardcore)\b/), off = has(/\b(damage|dps|dmg|kill faster|clear speed)\b/), up = has(/\b(upgrades?|next|best|improve|increase|more|better|raise|boost|get|buy|spend|fix|do)\b/);
  if (def && has(/\b(chaos|fire|cold|lightning)\b/)) return aqResist(raw);
  if (def) return has(/\bupgrades?\b/) ? aqNext('ehp') : aqSurvive();
  if (off) return up && !has(/\b(why|where|come from|comes from)\b/) ? aqNext('dps') : aqDamage();
  if (has(/\b(boss|bosses|pinnacle|arbiter|xesht|uber)\b/)) return aqBoss();
  if (has(/\b(chang\w*|since|last time|progress)\b/)) return aqChanged();
  if (has(/\bcraft\w*\b/)) { const c = aqOpenUps().find(isGearRow); return c ? Object.assign(aqUpgrade(c, 'Best thing to craft: '), {}) : { say: 'Nothing in the plan is a craft. Paste a drop in Crafting to see what it could become.', acts: [['Open Crafting', () => { askOpen(false); showView('craft'); }]] }; }
  if (has(/\b(budget|divines?|afford|currency|cheap\w*|free)\b/)) return aqBudget(has(/\bfree\b/) ? 0 : budgetDiv());
  const st = n.split(' ').length <= 7 && !has(/\b(upgrades?|next|best|improve|increase|more|better|raise|boost|get|buy|spend|fix)\b/) ? aqStat(raw) : null; if (st) return st;
  if (n.split(' ').length <= 9 && has(/\b(upgrades?|next|improve|buy|spend|start|first|priorit\w*|what should i do|what do i do)\b/)) return aqNext();
  return aqSearch(raw);
}
// older analyses did not measure lines, drops or swaps, so those questions are not offered for them
const aqOk = (l) => (lvData() ? l : l.filter((x) => !/gear does least|found a drop|drop from my tree|boss number assume/.test(x)));
// questions offered before you type, by the tab you are on
function aqStart() {
  const t = (document.querySelector('.nj-tabbtn.on') || { dataset: {} }).dataset.tab, b = fmtD(budgetDiv());
  const m = { overview: ['Where does my build stand?', 'What should I do next?', 'What is most likely to kill me?', 'Where does my damage come from?', 'What can I get for ' + b + ' div?'], upgrades: ['What can I get for ' + b + ' div?', 'What is the best damage upgrade?', 'What helps me survive most?', 'Is there a Lineage gem worth buying?'],
    skills: ['Which auras should I run?', 'Which support is weakest?', 'Which line on my gear does least?', 'I found a drop, is it better?'], tree: ['Where do my next points go?', 'What can I drop from my tree?', 'What should I do next?'], health: ['What is most likely to kill me?', 'Am I ready for bosses?', 'How do I fix my resistances?', 'What does my boss number assume?'],
    try: ['I found a drop, is it better?', 'Which support is weakest?', 'What can I drop from my tree?'], charset: ['What does my boss number assume?', 'Where does my damage come from?', 'Am I ready for bosses?'] };
  return aqOk(m[t] || m.overview);
}

/* the bubble itself */
function askCharName() { return aqRun().name || 'this character'; }
function askContext() { // what goes with a question that is handed to Claude
  const run = aqRun(), f = (v) => (v == null || v === '' ? '?' : typeof v === 'number' ? fmtInt(v) : String(v)), B = aqNow(), up = rowsOf('c_upgrades') || [], ck = rowsOf('c_checks') || [], sk = rowsOf('c_skills') || [], l = [];
  l.push('Character: ' + f(run.name) + ' (' + f(run.class_line) + ').', 'Sustainable boss DPS ' + f(B.dps) + ', sheet DPS ' + f(run.sheet_dps) + ', life ' + f(run.life) + ', EHP ' + f(B.ehp) + ', physical max hit ' + f(B.phys) + ', max Spirit ' + f(maxSpirit()) + '.', noTrade() ? 'They do not trade (solo self-found): suggest only what can be found or crafted.' : 'Divine budget: ' + f(budgetDiv()) + ' div. Gear advice must be cost-effective for that budget, and trade caps are caps, not prices.');
  const w = ck.filter((c) => c.status === 'warn' || c.status === 'bad').map((c) => c.check + ' ' + f(c.value) + (c.unit || '') + (c.target != null ? ' of ' + f(c.target) : '')); if (w.length) l.push('Health checks to watch: ' + w.join('; ') + '.');
  const s = sk.filter((x) => x.spirit_saved > 0).map((x) => x.skill + ' ' + x.spirit_saved); if (s.length) l.push('Spirit buffs running: ' + s.join(', ') + '.');
  const m = sk.find((x) => /main/i.test(String(x.kind || ''))); if (m && m.supports) l.push('Main skill ' + m.skill + ' with ' + m.supports + '.');
  const top = up.filter((u) => !DONE_COST[u.cost]).slice(0, 8).map((u) => '#' + u.rank + ' ' + u.upgrade + ' [' + u.cost + '] ' + aqGain(u)); if (top.length) l.push('Ranked upgrades from the analysis: ' + top.join('; ') + '.');
  return l.join('\n');
}
const ASK_RULES = 'You are helping a Path of Exile 2 player with the character below, using the numbers from their dashboard (Path of Building through poe2brain). Answer the question directly and briefly, in plain words, using these numbers. Count a combat condition only if the build reliably keeps it up in boss fights. '
  + 'Do not call a passive, gem or line useless just because Path of Building shows no change: it may be conditional. When you name auras or Spirit skills, check them against the max Spirit and say which to run. Say what pays for any passive points. Keep gear picks inside the divine budget and say what to keep on the item. Never quote a price as fact. If the numbers cannot answer it, say what would need measuring.';
function askClaudeOut(q) { // only from a press on the button
  const text = 'Advice for ' + askCharName() + ' from my PoE2 characters dashboard.\n\n' + (q || 'My question: ') + '\n\n' + askContext();
  try { window.open('https://claude.ai/new?q=' + encodeURIComponent(text.slice(0, 3500)), '_blank', 'noopener'); } catch (e) { /* blocked: the question is copied below */ }
  copyText(text, 'Question copied too, in case the chat did not open.');
}
async function askClaudeHere(q, turn) { // where the page may call Claude itself
  AQ.busy = true; AQ.ctrl = new AbortController(); turn.a = { say: 'Thinking\u2026', live: true }; aqDraw();
  try { const r = await AQ.sample(ASK_RULES + '\n\n' + askContext() + '\n\nQuestion: ' + q, { modelTier: 'default', cache: false, signal: AQ.ctrl.signal, onText: ({ text }) => { turn.a = { say: text, live: true, by: 'Claude' }; AQ.drawn = ''; aqDraw(); } }); turn.a = { say: r.text, by: 'Claude' }; }
  catch (e) { turn.a = Object.assign(aqMiss(q), e && e.code === 'cancelled' ? { say: 'Stopped.' } : {}); if (e && e.code === 'not_granted') AQ.sample = null; }
  AQ.busy = false; AQ.ctrl = null; AQ.drawn = ''; aqDraw();
}
const aqMiss = (q) => ({ say: 'That isn\u2019t in this character\u2019s analysis, so I can\u2019t answer it from here.', miss: q, next: aqStart().slice(0, 3) });
function aqDraw() { ['ask_log', 'ask_chips', 'ask_note'].forEach((n) => dash.draw(n)); }
function aqAsk(q, ready) {
  const c = aqChat(), text = String(q || '').trim(); if (!text || AQ.busy) return;
  const item = !ready && /^\s*(Item Class|Rarity):/m.test(text), I = item ? lvParse(text) : null, turn = { q: item ? 'Is ' + ((I && !I.err && I.name) || 'this item') + ' better?' : clip(text, 300), a: null, item: item ? text : '' };
  let a = ready; if (!a) { try { a = aqAnswer(text); } catch (e) { console.error('ask', e); a = null; } }
  c.turns.push(turn); if (c.turns.length > 40) c.turns.splice(0, c.turns.length - 40); if (!item) c.last = text;
  if ((!a || a.soft) && AQ.sample) { askClaudeHere(text, turn); return; }
  turn.a = a || aqMiss(text); if (turn.a.soft) turn.a.miss = text; if (turn.a.ref !== undefined || a) c.ref = turn.a.ref || c.ref; aqDraw();
}
function askSend() { document.querySelectorAll('#ask-q').forEach((b) => { const q = b.value; if (!q.trim()) return; b.value = ''; b.style.height = 'auto'; aqAsk(q); }); }
function aqRich(el, text) { String(text || '').split(/(\*\*[^*]+\*\*)/).forEach((p) => { if (/^\*\*.+\*\*$/.test(p)) el.append(make('b', null, p.slice(2, -2))); else if (p) el.append(p); }); return el; }
const aqTone = (g) => (/^[\u2212-]/.test(g) || /, [\u2212-]/.test(g) ? 'aq-dn' : /^\+/.test(g) ? 'aq-up' : '');
function aqCard(a) {
  const b = make('div', 'aq-a' + (a.live ? ' aq-live' : '')); if (a.by) b.append(make('span', 'aq-by', a.by));
  b.append(aqRich(make('p', 'aq-say'), a.say));
  if (a.figs && a.figs.length) { const f = make('div', 'aq-figs'); a.figs.forEach(([k, v, p]) => { const c = make('div', 'aq-fig'), r = p == null ? null : Math.round(p * 10) / 10; c.append(make('span', null, k), make('b', null, v == null ? signPct(p) : fmtInt(v))); if (v != null && r != null) c.append(make('i', r > 0 ? 'aq-up' : r < 0 ? 'aq-dn' : '', r ? signPct(r).replace('-', '\u2212') : 'no change')); f.append(c); }); b.append(f); }
  const notes = (a.notes || []).filter(Boolean), addNotes = () => notes.forEach((t) => b.append(aqRich(make('p', 'aq-n'), t)));
  if (a.figs && a.ref && a.ref.t === 'up' && a.ref.d && a.figs.every((x) => x[2] != null)) { addNotes(); notes.length = 0; }
  if (a.rows && a.rows.length) { if (a.rowsH) b.append(make('p', 'aq-h', a.rowsH)); const ul = make('ul', 'aq-rows'); a.rows.forEach((r) => { const li = make('li'), x = make(r.go ? 'button' : 'div', 'aq-row' + (r.long ? ' aq-long' : '')); if (r.go) { x.type = 'button'; x.addEventListener('click', r.go); } const t = make('span', 'aq-t', r.t); if (r.sub) t.append(make('small', null, r.sub)); { const n = picIn(r.t), p = n ? pic(n) : null; if (p) x.append(p); } x.append(t); if (r.g) x.append(make('span', 'aq-g ' + (r.bad ? 'aq-dn' : aqTone(r.g)), r.g.replace(/(^|\s)-(?=\d)/g, '$1\u2212'))); li.append(x); ul.append(li); }); b.append(ul); }
  addNotes();
  const acts = (a.acts || []).slice(0, 4), box = make('div', 'aq-acts');
  acts.forEach(([t, f], i) => { if (typeof f === 'string') { const l = make('a', 'aq-act', t + ' \u2197'); l.href = f; l.target = '_blank'; l.rel = 'noopener noreferrer'; box.append(l); } else { const k = make('button', 'aq-act' + (i === 0 ? ' aq-main' : ''), t); k.type = 'button'; k.addEventListener('click', f); box.append(k); } });
  if (a.miss) { const k = make('button', 'aq-act', 'Ask Claude in a new chat \u2197'); k.type = 'button'; k.addEventListener('click', () => askClaudeOut(a.miss)); box.append(k); }
  if (box.children.length) b.append(box); return b;
}
dash.draw('ask_log', (el) => {
  const c = aqChat(), key = charKey() + ':' + c.turns.length + ':' + (AQ.busy ? 1 : 0); if (AQ.drawn === key && el.children.length === Math.max(1, c.turns.length * 2)) return; // data refreshes leave the chat as it is
  AQ.drawn = key; el.replaceChildren();
  if (!c.turns.length) { const h = make('div', 'aq-hello'); h.append(make('b', null, 'Ask about ' + askCharName()), make('p', null, lvData() ? 'Name a gem, passive or gear slot, or paste an item from the game. Answers come from this character\u2019s analysis, right here on the page.' : 'Answers come from this character\u2019s analysis, right here on the page.')); el.append(h); return; }
  let last = null; c.turns.forEach((t) => { last = make('div', 'aq-q', t.q); el.append(last, aqCard(t.a || { say: '' })); });
  const go = () => { el.scrollTop = Math.max(0, last.offsetTop - 12); }; go(); requestAnimationFrame(go); setTimeout(go, 60); // the newest question at the top, so a long answer reads from its start (again once the chips have their height)
});
dash.draw('ask_chips', (el) => { el.replaceChildren(); if (AQ.busy) return; const c = aqChat(), t = c.turns[c.turns.length - 1], asked = c.turns.slice(-4).map((x) => x.q); ((t && t.a && aqOk(t.a.next || []).length ? aqOk(t.a.next) : aqStart()).filter((q) => asked.indexOf(q) < 0 || q === 'What else?')).slice(0, 4).forEach((q) => { const b = make('button', 'aq-chip', q); b.type = 'button'; b.addEventListener('click', () => aqAsk(q)); el.append(b); }); el.scrollLeft = 0; });
dash.draw('ask_who', (el) => { el.textContent = askCharName(); });
dash.draw('ask_face', (el) => { const r = (rowsOf('roster') || []).find((x) => x.id === charKey()), k = r ? (r.asc || '') + '|' + (r.cls || '') : ''; if (el.dataset.face === k && el.childNodes.length) return; el.dataset.face = k; const h = r && ascArtHTML(r.asc, r.cls, true); if (h) el.innerHTML = h; else el.textContent = '\u2726'; }); // the picture is large: rebuilt only when the character changes
dash.draw('ask_note', (el) => { const a = aqA(), M = metaRow(); el.textContent = M && M.code_changed ? 'Your build changed since this analysis' : a.done_at ? 'From the analysis ' + ageText(a.done_at) : 'No analysis yet'; });
function askOpen(open) {
  document.querySelectorAll('#ask-panel').forEach((p) => { p.hidden = !open; }); document.querySelectorAll('.nj-askdock').forEach((d) => d.classList.toggle('open', open)); document.querySelectorAll('#ask-open').forEach((b) => b.setAttribute('aria-expanded', open ? 'true' : 'false'));
  // on a phone the open panel fills the screen: the page behind it does not scroll, so nothing jumps
  if (aqSmall()) document.documentElement.style.overflow = open ? 'hidden' : '';
  if (open) { ['configopts', 'uniq_prices', 'lineage_prices', 'c_gems', 'c_coverage', 'c_treemap', 'c_defence', 'c_risks', 'c_live'].forEach((d) => dash.data(d)); AQ.drawn = ''; aqDraw(); if (!aqSmall() || !aqChat().turns.length) document.querySelectorAll('#ask-q').forEach((q) => setTimeout(() => q.focus({ preventScroll: true }), 0)); } else document.querySelectorAll('#ask-open').forEach((b) => b.focus({ preventScroll: true }));
}
const aqOn = (s, ev, f) => document.querySelectorAll(s).forEach((x) => x.addEventListener(ev, f));
aqOn('#ask-open', 'click', () => askOpen(true)); aqOn('#ask-close', 'click', () => askOpen(false)); aqOn('#ask-go', 'click', askSend);
aqOn('#ask-panel', 'keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); askOpen(false); } });
aqOn('#ask-clear', 'click', () => { if (AQ.ctrl) AQ.ctrl.abort(); AQ.chats[charKey()] = null; AQ.drawn = ''; aqDraw(); document.querySelectorAll('#ask-q').forEach((q) => q.focus()); });
aqOn('#ask-wide', 'click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); document.querySelectorAll('.nj-askdock').forEach((d) => d.classList.toggle('wide', on)); });
aqOn('#ask-out', 'click', () => askClaudeOut(aqChat().last));
aqOn('#ask-q', 'input', (e) => { const q = e.currentTarget; q.style.height = 'auto'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; });
aqOn('#ask-q', 'keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); askSend(); } });
aqOn('#ask-q', 'paste', (e) => { const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || ''; if (!looksLikeItem(t)) return; e.preventDefault(); aqAsk(t); }); // an item answers itself
document.addEventListener('keydown', (e) => { if (e.key !== 'q' || e.ctrlKey || e.metaKey || e.altKey || VIEW !== 'char' || typingIn(e.target)) return; e.preventDefault(); askOpen(true); });
document.querySelectorAll('.nj-tabbtn').forEach((b) => b.addEventListener('click', () => setTimeout(() => dash.draw('ask_chips'), 0)));
claude.use('sample').then((s) => { AQ.sample = s || null; }).catch(() => { AQ.sample = null; });

/* ---------- Check an item (Upgrades): paste an item, get the same answer the Ask bubble gives ---------- */
const DROP = { text: '', key: '' };
dash.draw('drop_check', (el) => {
  el.replaceChildren();
  if (DROP.key !== charKey()) { DROP.key = charKey(); DROP.text = ''; document.querySelectorAll('.dr-paste').forEach((t) => { t.value = ''; }); }
  const on = !!lvData();
  document.querySelectorAll('.dr-paste').forEach((t) => { t.hidden = !on; });
  if (!on) { el.append(make('p', 'pg-note', 'Drop checks turn on after this character\u2019s next analysis, which measures each piece of gear it wears. Press Analyse once, then paste drops here.')); return; }
  if (!DROP.text) return;
  let a; try { a = aqItem(DROP.text); } catch (e) { a = { say: 'That item could not be read. Copy it again in game with Ctrl+C.' }; }
  const cd = aqCard(a), ab = cd.querySelector('.aq-acts'); el.append(cd);
  const b = make('button', ab ? 'aq-act' : 'pg-btn dr-clear', 'Clear'); b.type = 'button'; b.addEventListener('click', () => { DROP.text = ''; document.querySelectorAll('.dr-paste').forEach((t) => { t.value = ''; }); dash.draw('drop_check'); }); (ab || el).append(b);
});
document.querySelectorAll('.dr-paste').forEach((t) => t.addEventListener('input', () => { DROP.key = charKey(); DROP.text = t.value.trim(); dash.draw('drop_check'); }));

/* ---------- 10. motion: a number rolls to its new value, and a ticked step folds away (27 Dec 2026) ----------
Only for something that happened: you changed a setting, tried an item or ticked a step off. Nothing moves when a page opens or
a character is switched, and nothing at all with the system's reduce-motion setting on. The page code is untouched: this watches
the headline numbers and takes over from wherever the last value was. */
const MO = { key: null, seen: new Map(), anim: new Map(), tick: 0, t0: 0, n: 0, ob: null };
const MO_SEL = '.ov-fig .ov-fn, .sv-stat .sv-n, #try-bar .tb-fig b';
const MO_RE = /^(\u2248\s*)?([+\u2212-]?)(\d[\d,]*)(\.\d+)?(\s?[KMB%]?)$/;
const moStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function moParse(t) {
  const m = MO_RE.exec(String(t).trim()); if (!m) return null;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[m[5].trim()] || 1, neg = m[2] && m[2] !== '+';
  return { v: (neg ? -1 : 1) * Number(m[3].replace(/,/g, '') + (m[4] || '')) * mult, pre: m[1] || '', plus: m[2] === '+', neg: neg ? m[2] : '\u2212', dec: m[4] ? m[4].length - 1 : 0, suf: m[5], mult };
}
function moFmt(v, f) {
  // 8.65M on its way to 9M passes 8.83M: a shortened number keeps three figures while it moves
  const n = Math.abs(v) / f.mult, dec = f.mult > 1 ? Math.max(0, 3 - String(Math.floor(n)).length) : f.dec;
  return f.pre + (v < 0 ? f.neg : f.plus ? '+' : '') + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + f.suf;
}
function moKey(el) { const c = el.closest('.pg-card, .ov-fig, .tb-fig'); if (!c) return null; const l = c.id ? null : c.querySelector('.sv-l, .ov-fl, i'); return (c.id || (l ? l.textContent.trim() : '')) + '|' + (el.className.replace(/\s*mo-(up|down)/g, '') || el.tagName); }
function moScan() {
  // Runs on every change to the page, so it reads the page only (never the dashboard's data), and stops for good if it is called in a storm.
  const now = performance.now(); if (now - MO.t0 > 1000) { MO.t0 = now; MO.n = 0; } if (++MO.n > 400) { if (MO.ob) MO.ob.disconnect(); MO.anim.clear(); return; }
  const pick = document.getElementById('char-pick'), k = pick ? pick.value : '', fresh = k !== MO.key;
  if (fresh) { MO.key = k; MO.seen.clear(); MO.anim.clear(); }
  document.querySelectorAll(MO_SEL).forEach((el) => {
    const key = moKey(el); if (!key || el.childElementCount) return;
    const txt = el.textContent, a = MO.anim.get(key);
    if (a && (txt === a.shown || txt === a.text)) return;   // our own frame, or the page drew the same number again
    const f = moParse(txt), was = a ? a.at : MO.seen.get(key);
    if (!f) { MO.seen.delete(key); MO.anim.delete(key); return; }
    MO.seen.set(key, f.v);
    if (was == null || fresh || moStill() || !el.checkVisibility() || Math.abs(f.v - was) <= Math.abs(was) * 0.0005) { MO.anim.delete(key); return; }
    // straight back to where it was, before the new number is ever painted
    const an = { from: was, at: was, to: f.v, f, text: txt, shown: moFmt(was, f), t0: performance.now(), cls: f.v > was ? 'mo-up' : 'mo-down' };
    MO.anim.set(key, an); el.textContent = an.shown;
  });
  if (MO.anim.size && !MO.tick) MO.tick = requestAnimationFrame(moTick);
}
function moTick(now) {
  MO.tick = 0;
  const els = new Map(); document.querySelectorAll(MO_SEL).forEach((el) => { const key = moKey(el); if (key) els.set(key, el); });
  MO.anim.forEach((a, key) => {
    const el = els.get(key); if (!el || el.childElementCount) { MO.anim.delete(key); return; }
    const p = Math.min(1, (now - a.t0) / 620), e = 1 - Math.pow(1 - p, 3);
    a.at = a.from + (a.to - a.from) * e; a.shown = p < 1 ? moFmt(a.at, a.f) : a.text;
    if (!el.classList.contains(a.cls)) { el.classList.remove('mo-up', 'mo-down'); void el.offsetWidth; el.classList.add(a.cls); }
    if (el.textContent !== a.shown) el.textContent = a.shown;
    if (p >= 1) MO.anim.delete(key);
  });
  if (MO.anim.size) MO.tick = requestAnimationFrame(moTick);
}
document.querySelectorAll('#view-char').forEach((v) => { MO.ob = new MutationObserver(() => { try { moScan(); } catch (e) { MO.ob.disconnect(); } }); MO.ob.observe(v, { subtree: true, childList: true, characterData: true }); });

// Done: the ring fills and the step folds away before the lists are drawn again. The button's own click runs after that, unchanged.
document.addEventListener('click', (ev) => {
  const b = ev.target && ev.target.closest ? ev.target.closest('.nj-donebtn') : null;
  if (!b || b.disabled || moStill() || b.textContent.trim() !== 'Done') return;
  if (b.dataset.mo === 'go') { delete b.dataset.mo; return; }
  const card = b.closest('.upc'); if (!card) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  if (b.dataset.mo) return;
  b.dataset.mo = 'tick'; b.classList.add('mo-ticked');
  const fold = !!card.closest('.nj-nextlist') || (typeof hideDone === 'function' && hideDone());
  if (fold) { card.style.height = card.offsetHeight + 'px'; void card.offsetHeight; card.classList.add('mo-fold'); card.style.height = '0px'; }
  setTimeout(() => { b.dataset.mo = 'go'; b.classList.remove('mo-ticked'); b.click(); b.classList.add('mo-ticked'); }, fold ? 400 : 260);
  // if the save fails the list is not drawn again: put the step back
  setTimeout(() => { if (card.isConnected) { card.classList.remove('mo-fold'); card.style.height = ''; b.classList.remove('mo-ticked'); delete b.dataset.mo; b.disabled = false; } }, 4000);
}, true);

/* ---------- 11. kept here for room: main.js is at the 256 KB a stored file may hold (27 Dec 2026) ----------
The page calls these when it draws, never while main.js loads, and checks that they exist first. */
// The headline is written from the numbers as they are now (your config, ticked-off upgrades and buffs included), so it never
// goes stale; the analysis's own sentence, written on the day, heads the findings with its age.
// The Analysed line's "Out of date": a tap opens the reason under the tabs.
function oodBtn(why, open, toggle) {
  const b = make('button', 'nj-ood', 'Out of date'); b.type = 'button'; b.title = why; b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-controls', 'stale');
  b.addEventListener('click', toggle); return b;
}
// The gear picture shows the figure of the two biggest open gains in it only: this is the second biggest. Jewels sit under the picture and do not count.
function topGain(vis, up) { const g = vis.filter((x) => !/jewel/i.test(x.slot)).map((x) => slotBest(x.slot, up)).filter(Boolean).map((x) => x.g).sort((a, b) => b - a); return g.length ? g[Math.min(1, g.length - 1)] : 0; }
// Why the analysis on screen is out of date, or '' when it is not.
function staleText() {
  const r = rowsOf('c_run');
  const h = r && r[0] ? (Date.now() - new Date(r[0].snapshot_at).getTime()) / 36e5 : 0, M = typeof metaRow === 'function' ? metaRow() : null;
  if (M && (rowsOf('uploads') || []).some((x) => x.id === M.id && x.sample)) return '';   // the app's sample character is not anyone's to analyse
  // only when it matters, worst first. An analysis waiting to run needs no telling.
  const why = [], bud = noTrade() ? 0 : savedBudget(), was = M && M.budget_built > 0 ? M.budget_built : 0;
  if (M && M.code_changed) why.push('your build code changed after it');
  if (M && (M.config_changed || M.buffs_changed)) why.push('your settings changed after it');
  if (M && M.have_changed) why.push('you marked passives on the tree after it');
  if (M && !M.basic && adviceOld(M.analysed_at)) why.push('the way upgrades are chosen improved on ' + new Date(ADVICE.at).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) + ' (' + ADVICE.what + ')');
  if (M && !M.basic && bud && was && Math.abs(bud / was - 1) > 0.2) why.push('it was made for ' + fmtDiv(was) + ' div and you now have ' + fmtDiv(bud));
  if (M && !M.basic && M.safety_built && typeof safetyKey === 'function' && safetyKey() !== M.safety_built) why.push('it was chosen as ' + safeWord(M.safety_built) + ' and Damage or defence is now ' + safeWord(safetyKey()));
  if (M && !M.basic && M.trade_built && (noTrade() ? 'none' : 'yes') !== M.trade_built) why.push(noTrade() ? 'it was made for buying on trade and you now play without it' : 'it was made without trade and you now trade');
  if (h > STALE_HOURS) why.push('it is ' + ageText(r[0].snapshot_at).replace(' ago', '') + ' old');
  const on = why.length > 0 && !(M && (M.status === 'requested' || M.status === 'running'));
  return !on ? '' : 'Out of date: ' + (why.length < 2 ? why[0] : why.slice(0, -1).join('; ') + '; and ' + why[why.length - 1]) + '. Treat the upgrades as a guide until you ' + (M && !M.code_changed && h > STALE_HOURS ? 'paste your current code with Update code and ' : '') + 'press Analyse.';
}
// main.js loads first and calls these: on the live dashboard it does not see them otherwise
window.lvData = lvData; window.oodBtn = oodBtn; window.topGain = topGain; window.staleText = staleText;
