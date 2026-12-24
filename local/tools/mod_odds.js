#!/usr/bin/env node
/* mod_odds.js: writes analysis/references/mod_odds.json, how often each ordinary mod rolls (its best three tiers, as a % of its side, item
   level 82) on each item type, from the crafting advisor's own weights (Craft of Exile). autoplan.py and modtiers.py read it: a rare mod is
   not a better one, so of two that gain about the same the commoner is recommended. Run it after weights.py. */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), J = f => JSON.parse(fs.readFileSync(path.join(R, 'local', 'data', f), 'utf8'));
const E = require(path.join(R, 'dashboard', 'craft_engine.js')).createEngine(J('cr_index.json'), J('cr_prices.json'));
for (const f of fs.readdirSync(path.join(R, 'local', 'data')).filter(f => /^cr_g_/.test(f))) { const d = J(f); for (const s in d) E.loadGroup(s, d[s]); }
const NAME = { 'Tower Shield': 'Shield', Targe: 'Shield', 'Crest Shield': 'Shield' }, sum = {}, n = {};
const norm = t => t.replace(/[+-]?\(?-?\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?\))?/g, '#').replace(/\+#/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();   // as autoplan.py's norm
for (const slug of Object.keys(E.G)) {
  if (!E.G[slug].loaded || E.G[slug].cls === 'Jewel') continue;
  const base = [...E.G[slug].bases.values()].pop(); if (!base) continue; const p = E.eligiblePool({ slug, base, ilvl: 82, rarity: 'rare', mods: [] }, {}), side = {}, w = {};
  p.mods.forEach((m, i) => { side[m.side] = (side[m.side] || 0) + p.ws[i]; if (m.tier <= 3 && !/\n|;/.test(m.txt)) { const k = norm(m.txt); w[k] = w[k] || [m.side, 0]; w[k][1] += p.ws[i]; } });
  const c = NAME[E.G[slug].cls] || E.G[slug].cls; sum[c] = sum[c] || {}; n[c] = n[c] || {};
  for (const k in w) { sum[c][k] = (sum[c][k] || 0) + 100 * w[k][1] / side[w[k][0]]; n[c][k] = (n[c][k] || 0) + 1; }
}
const out = {}; for (const c of Object.keys(sum).sort()) { out[c] = {}; for (const k of Object.keys(sum[c]).sort()) out[c][k] = +(sum[c][k] / n[c][k]).toFixed(2); }
out.Warstaff = out.Quarterstaff;
fs.writeFileSync(path.join(R, 'analysis', 'references', 'mod_odds.json'), JSON.stringify(out).replace(/"([A-Z][A-Za-z ]+)":\{/g, '\n"$1":{') + '\n');
console.log(Object.keys(out).length + ' item types, ' + Object.values(out).reduce((s, o) => s + Object.keys(o).length, 0) + ' mods');
