// Known items through the crafting advisor's reader, in about two seconds: node local/tools/known/test_items.js [--show]
// test_units.py runs it, so a release waits for it. The items and their real mods are in items.js.
const fs = require('fs'), path = require('path'), R = process.env.REPO || path.join(__dirname, '../../..'), D = n => JSON.parse(fs.readFileSync(R + '/local/data/' + n + '.json', 'utf8'));
const ENG = require(R + '/dashboard/craft_engine.js').createEngine(D('cr_index'), D('cr_prices')); let bad = 0;
for (const f of fs.readdirSync(R + '/local/data').filter(f => /^cr_g_/.test(f))) { const j = D(f.slice(0, -5)); for (const s in j) if (j[s]) ENG.loadGroup(s, j[s]); }
const T1 = {}; for (const b of ENG.filterBases()) T1[b.slug] = b.t1[0];   // "@Boots_str_dex": that type's best base, so a new league does not break the case
const sorted = a => a.slice().sort().join(', ');
for (const c of require('./items.js')) {
  const text = c.text.map(l => l.replace(/^@(\w+)$/, (_, s) => T1[s] || [...ENG.G[s].bases.keys()].pop())).join(c.eol || '\n'), why = []; let f, got = [];
  try { f = ENG.parseItem(text); } catch (e) { why.push('the reader stopped: ' + e.message); }
  if (f) {
    got = f.mods.map(x => (x.unk || !x.m ? '?' : x.m.n) + (x.fr ? '*' : '') + (x.de ? '!' : '') + (x.cr ? '+' : ''));
    if (c.sure === false) { if (!f.unsure) why.push('it is sure of ' + sorted(got) + ', and the text fits another set too'); }
    else { if (sorted(got) !== sorted(c.mods)) why.push('read as ' + (sorted(got) || 'nothing') + ', and it has ' + (sorted(c.mods) || 'nothing')); else if (f.unsure) why.push('read right, but it says it is not sure (' + Math.round(f.unsure.p * 100) + '%)'); }
    if (c.open) { const o = ENG.openOn(ENG.stateFromInfo(f)), n = f.rarity === 'magic' ? [Math.max(0, 1 - (f.base.mp - o.prefix)), Math.max(0, 1 - (f.base.ms - o.suffix))] : [o.prefix, o.suffix]; if (n.join() !== c.open.join()) why.push('free slots ' + n.join('+') + ', and it has ' + c.open.join('+')); }
    if (c.implicits != null && f.implicits.length !== c.implicits) why.push(f.implicits.length + ' implicit lines, and it has ' + c.implicits);
    if (c.locked && !f.corrupted) why.push('it does not see that the item is corrupted');
  }
  if (why.length) bad++; console.log((why.length ? 'WRONG ' : 'ok    ') + c.name + (why.length ? ': ' + why.join('; ') : '')); if (process.argv.includes('--show')) console.log('        ' + got.join(', ') + (f && f.unsure ? '  not sure, ' + Math.round(f.unsure.p * 100) + '%: ' + f.unsure.alt.join(', ') : ''));
}
console.log(bad ? bad + ' items read wrong' : 'every known item is read right'); process.exit(bad ? 1 : 0);
