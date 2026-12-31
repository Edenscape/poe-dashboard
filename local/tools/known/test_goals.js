// The ready-made goals (readyGoals in dashboard/craft_engine.js) on known items: node local/tools/known/test_goals.js
// Held to: the kinds offered, the mod that must lead, at most one mod of a class, and room for every mod. Uses the written wanted lists alone, without what is worn.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), K = require(R + '/dashboard/craft_data.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const text = f => String((f.tiers[0] || {}).txt || '').toLowerCase().replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim(), want = kind => f => { const h = (K.DEMAND[kind] || K.DEMAND.other).concat(K.FILLER).find(([re]) => re.test(text(f))); return h ? h[1] : 0; };
// item type, wanted list, the kinds offered, what the first mod of each has to be
const CASES = [['Rings', 'ring', 'defence attack caster', [/maximum life/, /damage to attacks/, /cast speed/]], ['Amulets', 'amulet', 'defence attack caster', [/to spirit/, /skills/, /spell skills/]], ['Belts', 'belt', 'defence', [/maximum life/]],
  ['Boots_str', 'boots', 'defence', [/movement speed/]], ['Body_Armours_int', 'body', 'defence', [/to spirit/]], ['Helmets_str', 'helmet', 'defence attack', [/maximum life/, /critical/]], ['Gloves_dex', 'gloves', 'defence attack', [/maximum life/, /attack/]],
  ['Shields_str', 'shield', 'defence', [/maximum life/]], ['Bows', 'attack', 'attack', [/physical damage|projectile skills/]], ['Wands', 'caster', 'caster', [/spell skills/]], ['Quivers', 'quiver', 'attack', [/projectile/]]];
let bad = 0;
for (const [slug, kind, ids, first] of CASES) {
  const fl = E.familyList(slug, 82), G = C.readyGoals(fl, { kind, want: want(kind), good: K.GOOD, ilvl: 82, room: { prefix: 3, suffix: 3 } }), err = [], say = x => err.push(x);
  if (G.map(g => g.id).join(' ') !== ids) say('offers ' + G.map(g => g.id).join(' ') + ', not ' + ids);
  G.forEach((g, i) => {
    const F = g.fams.map(k => fl.find(f => f.fam === k)), T = F.map(text); if (first[i] && !first[i].test(T[0])) say(g.name + ' leads with ' + T[0]);
    if (g.fams.length > 3 || new Set(g.fams).size !== g.fams.length || F.some((f, a) => F.some((h, b) => b > a && [...f.groups].some(x => h.groups.has(x))))) say(g.name + ': mods that cannot be together');
    if (T.filter(t => /(fire|cold|lightning|elemental).* resistance/.test(t)).length > 1) say(g.name + ': two elemental resistances'); if (g.id !== 'attack' && T.some(t => /attack|melee|projectile/.test(t))) say(g.name + ' has an attack mod'); if (g.id === 'attack' && T.some(t => /spell|cast /.test(t))) say(g.name + ' has a spell mod');
  });
  console.log((err.length ? 'WRONG ' : 'ok    ') + slug + (err.length ? ': ' + err.join('; ') : '')); bad += err.length;
}
// What top players wear together (goals in local/data/high.json): the mod each kind has to hold, and that every set fits. Nothing read: the rules alone, as above
global.window = { HIGH_DATA: D('high') }; new Function(fs.readFileSync(R + '/src/high.js', 'utf8'))(); const H = window.craftHigh;
const REAL = [['Boots_int', 'boots', 'defence', /movement speed/, /energy shield/, /maximum life/], ['Body_Armours_int', 'body', 'defence', /energy shield/, /resistance/, /maximum life/], ['Helmets_int', 'helmet', 'attack', /critical/, /energy shield/, /maximum life/],
  ['Rings', 'ring', 'caster', /cast speed/, /maximum mana/, /attack/], ['Amulets', 'amulet', 'caster', /spell skills/, /spirit/, /attack/], ['Bows', 'attack', 'attack', /increased physical/, /adds to physical/, /spell/]];
for (const [slug, kind, id, a, b, not] of REAL) {
  const fl = E.familyList(slug, 82), g = C.readyGoals(fl, { kind, want: want(kind), good: K.GOOD, ilvl: 82, room: { prefix: 3, suffix: 3 }, worn: H.worn(slug) }).find(x => x.id === id), T = g ? g.fams.map(k => text(fl.find(f => f.fam === k))) : [], ok = g && g.real && g.real.n >= 8 && T.some(t => a.test(t)) && T.some(t => b.test(t)) && !T.some(t => not.test(t));
  console.log((ok ? 'ok    ' : 'WRONG ') + slug + ' as worn: ' + T.join(' | ')); bad += !ok;
}
for (const slug of Object.keys(E.G)) for (const w of (H.worn(slug) || { L: [] }).L) if (w.fams.some(f => typeof f !== 'string') || !(w.n >= 5 && w.asc >= 3 && w.share >= 3)) { console.log('WRONG ' + slug + ': a set that does not read', w); bad++; }
{ const fl = E.familyList('Rings', 82, E.G.Rings.bases.get('Prismatic Ring')), G = C.readyGoals(fl, { kind: 'ring', want: want('ring'), good: K.GOOD, ilvl: 82, room: { prefix: 1, suffix: 3 }, worn: H.worn('Rings') }), n = Math.max(...G.map(g => g.fams.filter(k => fl.find(f => f.fam === k).side === 'prefix').length)); if (n > 1) { console.log('WRONG a ring with one prefix gets ' + n); bad++; } }
console.log(bad ? bad + ' wrong' : 'every ready-made goal holds'); process.exit(bad ? 1 : 0);
