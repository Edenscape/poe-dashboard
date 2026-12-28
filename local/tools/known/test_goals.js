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
console.log(bad ? bad + ' wrong' : 'every ready-made goal holds'); process.exit(bad ? 1 : 0);
