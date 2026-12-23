/* ===================== more.js: loaded after main.js (main.js is near the 256 KB document limit) =====================
   Added 21 Dec 2026: focus switch, before a boss, then vs now, compare characters, price alerts.
   Everything here only registers its own drawings and listeners and calls main.js's functions; main.js never calls into it. */

// ----- Mapping or bosses: one switch in the character header (saved per character, like Settings' play focus)
let focusLocal = null;
dash.draw('focus_switch', (el) => {
  el.replaceChildren();
  const cur = focusLocal && focusLocal.key === charKey() ? focusLocal.v : focusKey();
  el.append(make('span', 'nj-fsw-l', 'Playing for'));
  [['map', 'Mapping'], ['boss', 'Bosses']].forEach(([v, t]) => {
    const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button';
    b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
    b.title = v === 'map' ? 'Sort mapping picks first; boss-only picks drop to the bottom and count half in the budget plan' : 'Sort boss picks first; mapping-only picks drop to the bottom';
    b.addEventListener('click', async () => {
      if (cur === v) return;
      focusLocal = { key: charKey(), v };
      dash.draw('focus_switch');
      try { await saveChar({ focus: v }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
      focusLocal = null;
      ['focus_switch', 'upg_body', 'tree_ups', 'budget_pick', 'do_next'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
      toast(v === 'map' ? 'Sorted for mapping.' : 'Sorted for bosses.');
    });
    el.append(b);
  });
});

// ----- Before a boss: what to have ready, from the analysis (checks that are not OK, charms and flasks, what the boss numbers assume)
dash.draw('boss_check', (el) => {
  el.replaceChildren();
  const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {};
  if (!D.kpis) { el.append(make('p', 'pg-note', 'Analyse this character to get its boss checklist.')); return; }
  const ul = make('ul', 'nj-bcheck');
  const add = (state, text, note) => { const li = make('li', 'nj-bc-' + state); li.append(make('span', 'nj-bc-mark', state === 'ok' ? '\u2713' : state === 'bad' ? '!' : '\u2022')); const t = make('span'); t.append(text); if (note) t.append(make('span', 'nj-bc-note', ' ' + note)); li.append(t); ul.append(li); };
  const checks = rowsOf('c_checks') || [];
  const res = checks.filter((c) => /resist/i.test(String(c.area || '') + ' ' + String(c.check || '')));
  const resBad = res.filter((c) => c.status === 'bad' || c.status === 'warn');
  if (res.length) add(resBad.length ? 'bad' : 'ok', resBad.length ? 'Resistances: ' + resBad.map((c) => c.check + ' ' + c.value + (c.unit || '') + ' of ' + c.target + (c.unit || '')).join(', ') : 'Resistances capped', resBad.length ? 'Fix these before a pinnacle fight.' : '');
  checks.filter((c) => !/resist/i.test(String(c.area || '') + ' ' + String(c.check || '')) && (c.status === 'bad' || c.status === 'warn')).slice(0, 4)
    .forEach((c) => add(c.status === 'bad' ? 'bad' : 'warn', c.check + (c.value != null && c.value !== '' ? ': ' + c.value + (c.unit || '') + (c.target != null && c.target !== '' ? ' of ' + c.target + (c.unit || '') : '') : ''), c.note || ''));
  const cov = (rowsOf('c_coverage') || []).filter((c) => /charm|flask/i.test(String(c.area || '')));
  if (cov.length) {
    const filled = cov.filter((c) => String(c.verdict).toLowerCase() !== 'empty');
    const empty = cov.length - filled.length;
    add(empty ? 'warn' : 'ok', 'Flasks and charms: ' + (filled.map((c) => c.item || c.slot).join(', ') || 'none'), empty ? empty + ' slot' + (empty === 1 ? '' : 's') + ' empty.' : '');
  }
  const off = buffsOff(doc);
  if (off.length) add('warn', 'Switched off on the Skills tab: ' + off.join(', '), 'Turn them back on if you run them for bosses.');
  if (D.basis) add('info', 'The boss number assumes: ', D.basis);
  const k = D.kpis;
  if (k.sustainable_dps != null) add('info', 'Boss DPS ' + fmtInt(k.sustainable_dps) + (k.ehp != null ? ', EHP ' + fmtInt(k.ehp) : ''), '');
  el.append(ul);
});

// ----- Then and now: pick an earlier analysis and compare it with the latest one
let thenAt = null;
dash.draw('then_now', (el) => {
  el.replaceChildren();
  const h = historyOf(charDoc());
  if (h.length < 2) { el.append(make('p', 'pg-note', 'After the next analysis you can compare it with this one here.')); return; }
  const now = h[h.length - 1], past = h.slice(0, -1);
  if (!thenAt || !past.some((p) => p.at === thenAt)) thenAt = past[0].at;
  const then = past.find((p) => p.at === thenAt);
  const when = (iso) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso).slice(0, 10); } };
  const lab = make('label', 'nj-tn-pick'); lab.append('Compare the latest analysis with ');
  const sel = make('select', 'nj-input'); sel.setAttribute('aria-label', 'Earlier analysis');
  past.slice().reverse().forEach((p) => { const o = make('option', null, when(p.at)); o.value = p.at; if (p.at === thenAt) o.selected = true; sel.append(o); });
  sel.addEventListener('change', () => { thenAt = sel.value; dash.draw('then_now'); });
  lab.append(sel); el.append(lab);
  const tbl = make('table', 'pg-tbl nj-tntbl');
  const hd = make('tr'); ['', 'Then', 'Now', 'Change'].forEach((t) => hd.append(make('th', t ? 'pg-num' : null, t)));
  const th = make('thead'); th.append(hd); tbl.append(th);
  const tb = make('tbody');
  [['Boss DPS', 'sus_dps'], ['Sheet DPS', 'sheet_dps'], ['EHP', 'ehp'], ['Life', 'life'], ['Largest physical hit', 'phys'], ['Level', 'level']].forEach(([t, key]) => {
    const a = then[key], b = now[key];
    if (typeof a !== 'number' && typeof b !== 'number') return;
    const tr = make('tr'); tr.append(make('td', 'pg-strong', t), make('td', 'pg-num', typeof a === 'number' ? fmtInt(a) : '\u2014'), make('td', 'pg-num', typeof b === 'number' ? fmtInt(b) : '\u2014'));
    const ch = typeof a === 'number' && typeof b === 'number' && a ? (b / a - 1) * 100 : null;
    tr.append(make('td', 'pg-num ' + (ch == null ? '' : ch >= 0 ? 'pg-good' : 'pg-bad'), ch == null ? '\u2014' : signPct(ch)));
    tb.append(tr);
  });
  tbl.append(tb); el.append(tbl);
  const ga = then.gear && typeof then.gear === 'object' ? then.gear : null, gb = now.gear && typeof now.gear === 'object' ? now.gear : null;
  if (ga && gb) {
    const slots = Array.from(new Set(Object.keys(ga).concat(Object.keys(gb)))).filter((s) => ga[s] !== gb[s]);
    if (slots.length) {
      const ul = make('ul', 'nj-tngear');
      slots.forEach((s) => { const li = make('li'); li.append(make('b', null, s + ': '), (ga[s] || 'empty') + ' \u2192 ' + (gb[s] || 'empty')); ul.append(li); });
      el.append(make('p', 'pg-sub', 'Gear swapped since then:'), ul);
    } else el.append(make('p', 'nj-setnote', 'Same gear in every slot.'));
  } else el.append(make('p', 'nj-setnote', 'Gear is compared for analyses from 21 Dec 2026 on.'));
});

// ----- Compare characters: two of yours side by side
let cmpA = null, cmpB = null;
const cmpProfiles = {};
function cmpProfile(code) {
  if (!code) return null;
  if (cmpProfiles[code] !== undefined) return cmpProfiles[code];
  cmpProfiles[code] = undefined;
  decodeOnce(code).then((P) => { cmpProfiles[code] = P || null; dash.draw('compare'); });
  return undefined;
}
function cmpDoc(id) {
  if (id === 'main') return (rowsOf('maindoc') || [])[0] || null;
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
dash.draw('compare', (el) => {
  el.replaceChildren();
  const r = rowsOf('roster') || [];
  if (r.length < 2) { el.append(make('p', 'pg-note', 'Add a second character to compare two side by side.')); return; }
  if (!r.some((x) => x.id === cmpA)) cmpA = r[0].id;
  if (!r.some((x) => x.id === cmpB) || cmpB === cmpA) cmpB = (r.find((x) => x.id !== cmpA) || r[1]).id;
  const pick = (val, set) => {
    const s = make('select', 'nj-input'); s.setAttribute('aria-label', 'Character');
    r.forEach((x) => { const o = make('option', null, x.name || x.id); o.value = x.id; if (x.id === val) o.selected = true; s.append(o); });
    s.addEventListener('change', () => { set(s.value); dash.draw('compare'); });
    return s;
  };
  const top = make('div', 'nj-cmp-pick');
  top.append(pick(cmpA, (v) => { cmpA = v; }), make('span', 'nj-cmp-vs', 'vs'), pick(cmpB, (v) => { cmpB = v; }));
  el.append(top);
  const A = r.find((x) => x.id === cmpA), B = r.find((x) => x.id === cmpB);
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
  const boss = (x) => num(x.sus_dps) != null ? x.sus_dps : num(x.dps_boss);
  const rows = [['Class', (x) => [x.cls, x.asc].filter(Boolean).join(' \u00b7 '), false], ['Level', (x) => x.level, false], ['Main skill', (x) => x.main_skill, false],
    ['Boss DPS', boss, true], ['EHP', (x) => num(x.ehp), true], ['Life', (x) => num(x.life), true]];
  const tbl = make('table', 'pg-tbl nj-cmptbl'), tb = make('tbody');
  const hd = make('tr'); hd.append(make('th', null, ''), make('th', null, A.name || A.id), make('th', null, B.name || B.id));
  const th = make('thead'); th.append(hd); tbl.append(th);
  rows.forEach(([t, f, isNum]) => {
    const a = f(A), b = f(B);
    const tr = make('tr'); tr.append(make('td', 'pg-strong', t));
    [[a, b], [b, a]].forEach(([v, w]) => {
      const better = isNum && typeof v === 'number' && typeof w === 'number' && v > w;
      tr.append(make('td', (isNum ? 'pg-num' : '') + (better ? ' pg-good' : ''), v == null || v === '' ? '\u2014' : isNum ? fmtInt(v) : String(v)));
    });
    tb.append(tr);
  });
  const da = cmpDoc(cmpA), db = cmpDoc(cmpB);
  const pa = cmpProfile(da && da.code), pb = cmpProfile(db && db.code);
  if (pa && pb) {
    const order = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'];
    order.forEach((s) => {
      const ia = pa.items[s], ib = pb.items[s];
      if (!ia && !ib) return;
      const tr = make('tr', 'nj-cmpgear'); tr.append(make('td', null, s));
      [ia, ib].forEach((it) => { const td = make('td', it ? 'nj-rar-' + it.rarity : null, it ? it.name : '\u2014'); if (it && it.base && it.base !== it.name) td.append(make('span', 'nj-cmpbase', ' ' + it.base)); tr.append(td); });
      tb.append(tr);
    });
  } else if (pa === undefined || pb === undefined) {
    const tr = make('tr'); const td = make('td', 'pg-note', 'Reading the gear\u2026'); td.colSpan = 3; tr.append(td); tb.append(tr);
  }
  tbl.append(tb); el.append(tbl);
});

// ----- Price alerts: a unique named in one of your characters' upgrades that now fits the budget, or dropped since you last looked
function allUpgrades() {
  const out = [];
  const take = (id, name, doc) => {
    const a = asObj(doc && doc.analysis) || {}, up = (a.detail && a.detail.upgrades) || [];
    const got = (() => { const c = settingsNow().chars; const v = c && c[id] && c[id].got; return Array.isArray(v) ? v : []; })();
    up.forEach((d) => { if (d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && got.indexOf(gotKey(d)) < 0) out.push({ id, name, d }); });
  };
  const m = (rowsOf('maindoc') || [])[0];
  if (m && ownerView()) take('main', m.name || 'Duelist', m);
  (charRows(rowsOf('uploads') || []) || []).forEach((u) => take(u.id, u.name, u));
  return out;
}
let alertsSeenLocal = null;
function priceAlerts() {
  const U = uniqMap(); if (!U) return null;
  const seen = alertsSeenLocal || (settingsNow().uq_seen && typeof settingsNow().uq_seen === 'object' ? settingsNow().uq_seen : {});
  const bud = budgetDiv(), out = [], have = new Set();
  allUpgrades().forEach(({ id, name, d }) => {
    uniquesIn([d.upgrade, d.detail].join(' ')).forEach((u) => {
      if (!(u in U.m) || have.has(u + '|' + id)) return;
      const now = U.m[u], was = typeof seen[u] === 'number' ? seen[u] : null;
      const dropped = was != null && now <= was * 0.85, fits = now <= bud;
      if (!fits) return;
      if (was != null && !dropped) return;  // seen at this price already
      have.add(u + '|' + id);
      out.push({ u, now, was, dropped, char: name, id, d });
    });
  });
  return out.sort((a, b) => (b.dropped - a.dropped) || (a.now - b.now));
}
dash.draw('price_alerts', (el) => {
  el.replaceChildren();
  el.hidden = true;
  const A = priceAlerts();
  if (!A || !A.length) return;
  el.hidden = false;
  el.append(make('div', 'nj-pa-h', 'Price alerts: ' + A.length + (A.length === 1 ? ' unique or Lineage gem' : ' uniques and Lineage gems') + ' from your upgrade lists fit your ' + fmtDiv(budgetDiv()) + ' div budget'));
  const ul = make('ul', 'nj-pa');
  A.slice(0, 6).forEach((x) => {
    const li = make('li');
    { const p = pic(x.u, 'px-s'); if (p) li.append(p, ' '); } li.append(make('b', null, x.u), ' ' + (x.now < 10 ? x.now.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.now)) + ' div');
    if (x.dropped) li.append(make('span', 'nj-pa-drop', ' down from ' + (x.was < 10 ? x.was.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.was))));
    li.append(make('span', 'nj-setnote', ' \u00b7 ' + x.char + ', upgrade #' + x.d.rank));
    ul.append(li);
  });
  el.append(ul);
  const b = make('button', 'pg-btn', 'Seen these'); b.type = 'button';
  b.title = 'Hide these until their price drops again';
  b.addEventListener('click', async () => {
    const U = uniqMap(); if (!U) return;
    const cur = Object.assign({}, settingsNow().uq_seen || {});
    A.forEach((x) => { cur[x.u] = U.m[x.u]; });
    alertsSeenLocal = cur; dash.draw('price_alerts');
    try { await saveSettings({ uq_seen: cur }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
    alertsSeenLocal = null;
  });
  el.append(b);
});

// ----- Divines you have: asked as a question until it is answered, then one line with Change. The analysis plans around it
// (its upgrade picks, Lineage gems and every trade search are kept within it), so Analyse waits for it.
let budAskOpen = false, budAskMsg = '', budAskT = 0;
dash.draw('bud_ask', (el) => {
  const v = savedBudget(), M = metaRow(), built = M && M.budget_built > 0 ? M.budget_built : 0;
  el.replaceChildren();
  const asking = !v || budAskOpen;
  el.hidden = !asking && el.dataset.when === 'unset';
  el.classList.toggle('ba-q', asking);
  if (!asking) {
    const row = make('div', 'ba-line'); row.append(sy('coin'), make('span', null, 'You have '), make('b', null, fmtDiv(v) + ' div'), make('span', null, ' to spend'));
    const b = make('button', 'pg-btn ba-change', 'Change'); b.type = 'button';
    b.addEventListener('click', () => { budAskOpen = true; budAskMsg = ''; dash.draw('bud_ask'); setTimeout(() => { const i = el.querySelector('.ba-in'); if (i) i.focus(); }, 0); });
    row.append(b); if (budAskMsg) row.append(make('span', 'ba-ok', budAskMsg)); el.append(row);
    if (built && Math.abs(built - v) > 0.001 && el.dataset.when !== 'unset') el.append(make('p', 'ba-note', 'The last analysis planned for ' + fmtDiv(built) + ' div. Press Analyse to plan again for ' + fmtDiv(v) + '.'));
    return;
  }
  el.append(make('h2', 'ba-h', 'How many divines do you have?'), make('p', 'ba-sub', 'Your upgrade plan, Lineage gems and every trade search are kept to what you can afford. You can change it any time.'));
  const f = make('form', 'ba-form'), i = make('input', 'nj-input ba-in'), s = make('button', 'nj-btn ba-save', 'Save');
  i.type = 'number'; i.min = '0'; i.step = '0.5'; i.inputMode = 'decimal'; i.placeholder = 'e.g. 50'; i.setAttribute('aria-label', 'Divines you have'); if (v) i.value = String(v);
  s.type = 'submit'; f.append(i, make('span', 'ba-unit', 'div'), s);
  if (v) { const c = make('button', 'pg-btn', 'Cancel'); c.type = 'button'; c.addEventListener('click', () => { budAskOpen = false; budAskMsg = ''; dash.draw('bud_ask'); }); f.append(c); }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = await saveBudget(i, s);
    if (/^Saved/.test(m)) { budAskOpen = false; budAskMsg = 'Saved'; clearTimeout(budAskT); budAskT = setTimeout(() => { budAskMsg = ''; dash.draw('bud_ask'); }, 2500); } else budAskMsg = m;
    dash.draw('bud_ask');
  });
  el.append(f);
  if (budAskMsg && !/^Saved/.test(budAskMsg)) el.append(make('p', 'ba-err', budAskMsg));
});

// ----- The main skill: buffs, banners, cries, curses, auras and skills a tree, weapon or Thorns grants are never it
// (analysis/references/not_main_skills.json, from the game's gem data). The Analyse panel shows the one the analysis will
// measure. Automatic (the default) means it measures every damage skill and takes the one that does the most damage
// (analysis/scripts/main_skill.py); a skill the player picks is saved as main_pick and is always used.
const NOT_MAIN = new Set(["Alchemist's Boon", "Align Fate", "Ancestral Cry", "Ancestral Warrior Totem", "Animus Splinters", "Arcane Parry", "Archmage", "Arctic Armour", "Arctic Howl", "Assassin's Mark", "Attrition", "Barkskin", "Barrier Invocation", "Berserk", "Black Powder Blitz", "Blasphemy", "Blink", "Blood Boil", "Blood Reservoir", "Bloodhound's Mark", "Briarpatch", "Cadigan's Masterwork", "Called Shots", "Cast on Block", "Cast on Charm Use", "Cast on Critical", "Cast on Dodge", "Cast on Elemental Ailment", "Cast on Freeze", "Cast on Ignite", "Cast on Melee Kill", "Cast on Melee Stun", "Cast on Minion Death", "Cast on Shock", "Charge Regulation", "Cloak of Darkness", "Combat Frenzy", "Conductivity", "Convalescence", "Crackling Palm", "Curse on Block", "Defiance Banner", "Demon Magus", "Despair", "Discipline", "Dread Banner", "Elemental Conflux", "Elemental Invocation", "Elemental Weakness", "Enfeeble", "Eternal Rage", "Explosive Transmutation", "Ezomyte Standard", "Feral Invocation", "Ferocious Roar", "Fire Spell on Hit", "Flammability", "Fortifying Cry", "Freezing Mark", "Fulmination", "Future-Past", "Gelid Palm", "Ghost Dance", "Grim Bargain", "Hand of Chayula", "Harbinger of Madness", "Heart of Ice", "Herald of Ash", "Herald of Blood", "Herald of Chayula", "Herald of Ice", "Herald of Plague", "Herald of Thunder", "Herald of the Royal Queen", "Hollow Focus", "Hollow Form", "Hypothermia", "Impurity", "Infernal Cry", "Intimidate", "Into the Breach", "Iron Ward", "Jagged Edge", "Kalguuran Standard", "Karui Standard", "Keeper of the Flame", "Leylines", "Liberator's Chariot", "Life Remnants", "Lingering Illusion", "Lunar Blessing", "Magma Barrier", "Malice", "Mana Remnants", "Maraketh Standard", "Midnight Zenith", "Mirage Deadeye", "Mirror of Refraction", "Mortar Cannon", "Overwhelming Presence", "Plague Bearer", "Pounce", "Projected Mirage", "Purity of Fire", "Purity of Ice", "Purity of Lightning", "Pyromantic Pact", "Reaper's Invocation", "Remnants of Kalguur", "Repulsion", "Sanguine Revelry", "Savage Fury", "Scapegoat", "Scavenged Plating", "Scrap Collector", "Seething Metal", "Seismic Cry", "Shard Scavenger", "Siphon Elements", "Sniper's Mark", "Sorcery Ward", "Spell Totem", "Spellslinger", "Spirit Vessel", "Spirits of Solerai", "Summon Squire", "Temporal Chains", "Temporal Rift", "Thundergod's Wrath", "Time of Need", "Trail of Caltrops", "Trinity", "Vaal Standard", "Virtuous Barrier", "Void Illusion", "Voltaic Mark", "Vulnerability", "War Banner", "Weaver's Trap", "Whispers of the Damned", "Wildwood's Gifts", "Wind Dancer", "Withering Presence"]);
function mainCands(groups) { return (groups || []).filter((g) => g.on !== false && !g.src && g.active && g.active.length && !NOT_MAIN.has(g.active[0].name)); }
function pickMain(groups, sel) {
  const ok = mainCands(groups); if (!ok.length) return null;
  if (sel && ok.indexOf(sel) >= 0 && sel.supports.length) return { g: sel, ties: [] };
  const top = Math.max(...ok.map((g) => g.supports.length)), tied = ok.filter((g) => g.supports.length === top);
  return { g: tied[0], ties: tied.length > 1 ? tied.map((g) => g.active[0].name) : [] };
}
let mainAskSel = '', mainAskT = 0, mainAskN = 0;
function mainAskNow() {
  const M = metaRow(), doc = typeof charDoc === 'function' ? charDoc() : null; if (!M || !M.code) return null;
  const c = profileCache[M.id];
  if (!c || c.code !== M.code || !c.P) { if (typeof wornItems === 'function') wornItems(); return null; }
  const opts = Array.from(new Set(mainCands(c.P.groups).map((g) => g.active[0].name)));
  const saved = (doc && opts.indexOf(doc.main_pick) >= 0 && doc.main_pick) || '', key = M.id + ':' + M.code.length;
  if (mainAskSel.split('|')[0] !== key) mainAskSel = key + '|' + saved;
  return { M, opts, saved, pick: mainAskSel.split('|')[1] || '' };
}
dash.draw('main_ask', (el) => {
  const S = mainAskNow(); el.replaceChildren();
  if (!S) { // the build is still being read: look again until it is there 
    // (style, not the hidden attribute: the Windows app never draws an element that is hidden, so the menu never came up there)
    el.style.display = 'none'; clearTimeout(mainAskT);
    if (metaRow() && metaRow().code && mainAskN++ < 40) mainAskT = setTimeout(() => dash.draw('main_ask'), 500);
    return;
  }
  mainAskN = 0;
  el.style.display = S.opts.length ? '' : 'none';
  const lab = make('label', 'ma-line'), sel = make('select', 'nj-input nj-select ma-sel');
  [''].concat(S.opts).forEach((n) => { const o = make('option', null, n || (S.opts.length > 1 ? 'Automatic: the skill with the most damage' : 'Automatic: ' + S.opts[0])); o.value = n; o.selected = n === S.pick; sel.append(o); });
  sel.setAttribute('aria-label', 'Main skill to measure');
  sel.addEventListener('change', () => { mainAskSel = mainAskSel.split('|')[0] + '|' + sel.value; });
  lab.append(sy('swords'), make('span', null, 'Measuring for'), sel); el.append(lab);
});
// the main skill shown in the panel is saved on the character before the analysis starts, so the analysis measures it
async function mainAskSave() {
  const S = mainAskNow(); if (!S || S.pick === S.saved) return;
  try { await writeCharDoc(S.M, { main_pick: S.pick }); } catch (e) { /* the analysis picks by itself then */ }
}

// ----- "Analysis done": a pop-up over whatever is on screen (any view, tab or window of the dashboard), until it is closed.
// extras.js calls it when a character's analysis finishes; the Windows app (local/app.js) when it has loaded the result.
const DONE_CARDS = [], doneShown = new Set();
function analysisDone(id, name, at, took) {
  const key = id + '|' + (at || ''), had = DONE_CARDS.find((c) => c.id === id);
  if (doneShown.has(key)) { if (had && took && !had.took) { had.took = took; dash.draw('done_cards'); } return; } // both callers may tell of the same run
  doneShown.add(key);
  const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1);
  DONE_CARDS.push({ id, name: name || 'your character', took: took || 0 });
  dash.draw('done_cards');
}
function doneClose(id) { const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1); dash.draw('done_cards'); }
dash.draw('done_cards', (el) => {
  el.replaceChildren();
  DONE_CARDS.forEach((c) => {
    const r = (rowsOf('roster') || []).find((x) => x.id === c.id) || {};
    const box = make('div', 'dn-card'), x = make('button', 'nj-askx', '\u2715'), t = make('div', 'dn-t');
    x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => doneClose(c.id));
    const tick = make('span', 'dn-tick', '\u2713'); tick.setAttribute('aria-hidden', 'true');
    t.append(make('b', null, 'Analysis done'), make('span', null, r.name || c.name));
    const head = make('div', 'dn-head'); head.append(tick, t, x); box.append(head);
    const dps = r.id === 'main' ? r.dps_boss : r.sus_dps, big = (v) => (v >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)), nx = typeof cardNext === 'function' ? cardNext(c.id) : null;
    const st = make('div', 'dn-st');
    [[dps, 'boss DPS', big], [r.ehp, 'EHP', fmtInt], [c.took || null, 'taken', mmss]].forEach(([v, k, f]) => { if (v == null) return; const s = make('span'); s.append(make('b', null, f(v)), ' ' + k); st.append(s); });
    if (st.childNodes.length) box.append(st);
    if (nx) { const n = make('p', 'dn-next'); n.append(make('b', null, 'Next: '), nx.text + (nx.gain ? ' (' + nx.gain + ')' : '')); n.title = nx.full; box.append(n); }
    const go = make('button', 'pg-btn nj-analyse', 'See the result'); go.type = 'button';
    go.addEventListener('click', () => {
      doneClose(c.id); document.querySelectorAll('.nj-keys').forEach((k) => { k.hidden = true; });
      openChar(c.id === 'main' ? null : c.id); selectTab('overview');
    });
    box.append(go); el.append(box);
  });
});
