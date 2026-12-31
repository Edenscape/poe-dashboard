// Atziri's orbs on corrupted items (corruptOf in dashboard/craft_engine.js): node local/tools/known/test_corrupt.js [--show]. A second.
// Held to: which orb an item takes, which enchantment is read and whether it is the better one already, what a second one could be, and that Twice Corrupted is read as corrupted.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const C = require(R + '/dashboard/craft_engine.js'), E = C.createEngine(D('cr_index'), JSON.parse(fs.readFileSync(path.join(__dirname, 'prices.json'), 'utf8')));
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) E.loadGroup(s, j[s]); }
const show = process.argv.includes('--show'); let bad = 0; const say = (ok, name, more) => { bad += !ok; console.log((ok ? 'ok    ' : 'WRONG ') + name + (more && (!ok || show) ? ': ' + JSON.stringify(more) : '')); };
const item = (base, en, lines, lock = 'Corrupted', rar = 'Rare') => ['Rarity: ' + rar, ...(rar === 'Rare' ? ['Dread Loop'] : []), base, '--------', 'Item Level: 82', '--------', ...en.map(e => e + ' (enchant)'), ...(en.length ? ['--------'] : []), ...lines, '--------', ...(lock ? [lock] : [])].join('\n');
const LIFE = '+125 to maximum Life', FIRE = '+38% to Fire Resistance', of = (...a) => { const i = E.parseItem(item(...a)); return Object.assign(E.corruptOf(i) || { none: true }, { info: i }); };
const CASES = [
  ['an amulet: Kamasa, +1 becomes +2', ['Stellar Amulet', ['+1 to Level of all Skills'], [LIFE, FIRE]], c => /Kamasa/.test(c.orb) && c.list.length === 1 && !c.list[0].up && c.list[0].u === '+2 to Level of all Skills' && c.arch],
  ['the same at +2: it is the better one, and gets no better', ['Stellar Amulet', ['+2 to Level of all Skills'], [LIFE, FIRE]], c => c.list.length === 1 && c.list[0].up && !c.list[0].u],
  ['a bow: Yaomac, an additional Arrow becomes two', ['Gemini Bow', ['Bow Attacks fire an additional Arrow'], ['25% increased Attack Speed']], c => /Yaomac/.test(c.orb) && c.list.length === 1 && /2 additional Arrows/.test(c.list[0].u)],
  ['a bow takes the small Fire Damage, not the two-hander\'s', ['Gemini Bow', ['Adds 10 to 18 Fire Damage'], ['25% increased Attack Speed']], c => c.list.length === 1 && /30-44/.test(c.list[0].u) && c.pool.filter(x => /Fire Damage/.test(x.n)).length === 0],
  ['a bow with two already', ['Gemini Bow', ['Bow Attacks fire 2 additional Arrows'], ['25% increased Attack Speed']], c => c.list.length === 1 && c.list[0].up],
  ['boots: Kopec, with a printed range', ['Sekhema Sandals', ['+23(20-25)% to Fire Resistance'], [LIFE, FIRE]], c => /Kopec/.test(c.orb) && c.list.length === 1 && /50-75/.test(c.list[0].u)],
  ['a jewel: Yugul', ['Ruby', ['+5% to Chaos Resistance'], ['12% increased Fire Damage']], c => /Yugul/.test(c.orb) && c.list.length === 1 && /10-13/.test(c.list[0].u)],
  ['a jewel that cannot be maimed: read, nothing better', ['Ruby', ['Immune to Maim'], ['12% increased Fire Damage']], c => c.list.length === 1 && !c.list[0].u && !c.list[0].up],
  ['a rune or an anointment is not one', ['Stellar Amulet', ['Allocates Paragon'], [LIFE, FIRE]], c => !c.none && !c.list.length],
  ['no enchantment: only the Architect can add one', ['Ruby Ring', [], [LIFE, FIRE]], c => !c.list.length && c.arch && c.pool.length > 10],
  ['a second one is never of the same group', ['Stellar Amulet', ['+1 to Level of all Skills'], [LIFE]], c => !c.pool.some(x => /to Level of all/.test(x.n)) && c.pool.length > 8],
  ['Twice Corrupted: read as corrupted, no third time, either can get better', ['Ruby Ring', ['5% increased Skill Speed', '18% increased Critical Damage Bonus'], [LIFE, FIRE], 'Twice Corrupted'], c => c.info.corrupted && c.twice && !c.arch && c.list.length === 2 && c.list.every(x => x.u)],
  ['a magic one: no Orb of Sacrifice', ['Ruby Ring', ['5% increased Skill Speed'], [FIRE], 'Corrupted', 'Magic'], c => !c.orb && c.arch],
  ['not corrupted: neither', ['Ruby Ring', [], [LIFE, FIRE], ''], c => c.none], ['mirrored: neither', ['Ruby Ring', [], [LIFE, FIRE], 'Mirrored'], c => c.none],
];
for (const [name, a, ok] of CASES) { let c = null, e = ''; try { c = of(...a); } catch (x) { e = x.stack; } say(!!c && ok(c), name, e || (c && { orb: c.orb, list: c.list, twice: c.twice, arch: c.arch, pool: c.pool && c.pool.length })); }
{ const L = D('cr_index').corrupt, lone = L.filter(r => !r[2]).map(r => r[1]); say(L.length > 100 && lone.length <= 8, L.length + ' enchantments, ' + (L.length - lone.length) + ' with a better one', lone);
  const none = Object.keys(E.G).filter(s => { const b = [...E.G[s].bases.values()][0], c = E.corruptOf({ base: b, slug: s, locked: 'Corrupted', extras: [], rarity: 'rare' }); return !c.pool.length; }); say(!none.length, 'every kind of item has some', none); }
{ const a = E.stateFromInfo(of('Ruby Ring', ['5% increased Skill Speed'], [LIFE]).info), b = E.stateFromInfo(of('Ruby Ring', ['12% increased Skill Speed'], [LIFE]).info); say(E.itemKey(a) !== E.itemKey(b), 'a better enchantment is another item to the price'); }
console.log(bad ? bad + ' are wrong' : 'every check holds'); process.exit(bad ? 1 : 0);
