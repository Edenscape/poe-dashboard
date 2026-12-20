/* ===== src/core.js ===== */
const fmtInt = d3.format(',.0f');
const fmtDec = d3.format('.1f');
const signPct = (v) => (v > 0 ? '+' : v < 0 ? '-' : '') + fmtDec(Math.abs(v)) + '%';
const STALE_HOURS = 72;

function rowsOf(id) {
  const d = dash.data(id);
  return d.status === 'ok' && Array.isArray(d.data) ? d.data : null;
}
// The runtime gives the page every table cell as a number, text or true/false. A saved object (a character's analysis) arrives as JSON text, so read it back here.
function asObj(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  if (typeof v === 'string' && v.charAt(0) === '{') {
    try { const o = JSON.parse(v); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; }
  }
  return null;
}
const charCache = new WeakMap();
function charRows(rows) {
  if (!Array.isArray(rows)) return rows;
  let out = charCache.get(rows);
  if (!out) { out = rows.map((r) => Object.assign({}, r, { analysis: asObj(r.analysis) })); charCache.set(rows, out); }
  return out;
}
// ----- colour themes: the dashboard's accent, or a character's own (Settings, and the gear on each card)
const ACCENTS = {
  emerald: ['#34d399', '#10b981', '#8ff0cb', '#04140d'], gold: ['#e3b85c', '#c99a3a', '#f3d79a', '#1a1405'],
  frost: ['#56c6f7', '#1ea7e8', '#b3e6fd', '#03131c'], ember: ['#fb8a3c', '#ea6a12', '#fdc39b', '#1c0a02'],
  arcane: ['#b8a1fb', '#8b6cf4', '#ddd2fe', '#130b27'], crimson: ['#f76680', '#e11d48', '#fdb2c0', '#1f0309'],
};
const TAB_KEYS = ['overview', 'upgrades', 'skills', 'tree', 'health'];
const ACCENT_NAMES = { emerald: 'Emerald', gold: 'Gold', frost: 'Frost', ember: 'Ember', arcane: 'Arcane', crimson: 'Crimson' };
function accentOf(key) { return Object.prototype.hasOwnProperty.call(ACCENTS, key) ? key : 'emerald'; }
function setAccentVars(el, key) { const a = ACCENTS[accentOf(key)]; ['--acc', '--acc-2', '--acc-hi', '--acc-ink'].forEach((v, i) => el.style.setProperty(v, a[i])); }
function charKey() { return activeChar() || 'main'; }
/** One character's own settings (colour, opening tab, ranking, hidden rows, Spirit), kept under chars in the settings document. */
function charSet(id) { const c = settingsNow().chars; const v = c && typeof c === 'object' ? c[id || charKey()] : null; return v && typeof v === 'object' ? v : {}; }
function themeKey() { return accentOf((VIEW === 'char' && charSet().accent) || settingsNow().accent); }
function applyTheme() {
  try {
    const k = themeKey(), big = settingsNow().large === true;
    document.querySelectorAll('.pg').forEach((p) => { setAccentVars(p, k); p.classList.toggle('nj-large', big); });
  } catch (e) { /* settings not read yet: the next onData applies it */ }
}
// ----- which character the full view shows: the Duelist (no filter) or an added character (filter "char" = its id)
function activeChar() { const v = dash.params().char; return typeof v === 'string' && v !== '' && v !== 'main' ? v : null; }
function mainU(maindoc) {
  // the Duelist's own analysis, saved in data/team/meta/main the same way as an added character's
  const m = (maindoc && maindoc[0]) || null;
  const a = m ? asObj(m.analysis) : null;
  if (!a || !a.detail || !a.detail.kpis) return null;
  return Object.assign({}, m, { id: 'main', analysis: a });
}
function isAdded() { return activeChar() !== null || !!mainU(rowsOf('maindoc') || []); }
function pctOf(s) {
  if (s == null) return null;
  if (typeof s === 'number') return isFinite(s) ? s : null;
  const t = String(s);
  if (/per point/i.test(t)) return null;
  const m = /([+\-\u2212]?\d+(?:\.\d+)?)\s*%/.exec(t);
  return m ? Number(m[1].replace('\u2212', '-')) : null;
}
function divOf(s) { const m = /(\d+(?:\.\d+)?)\s*div/i.exec(String(s || '')); return m ? Number(m[1]) : null; }
// Turns an added character's saved analysis into the same rows the Duelist's tables hold, so one layout draws both.
const ADAPT = {
  run: (u) => {
    const A = u.analysis, D = A.detail, k = D.kpis || {};
    return [{
      name: u.name || 'Eviscerate Duelist', main_skill: u.main_skill, class_line: [u.cls, u.asc, u.level ? 'level ' + u.level : '', u.main_skill].join(' \u00b7 '),
      snapshot_at: A.done_at || u.added_at, file_modified: null, pob_data: A.engine || '', league: '', prev_dps_map: null, link_normal: null, link_lineage: null,
      life: k.life, ehp: k.ehp, es: k.es, armour: k.armour, evasion: k.evasion, evade: k.evade, deflect: k.deflect, phys_reduction: k.phys_reduction,
      sheet_dps: k.sheet_dps, sus_dps: k.sustainable_dps, inflation_pct: k.inflation_pct, crit_chance: k.crit_chance, crit_multi: k.crit_multi,
      attacks_per_s: k.attacks_per_s, move_pct: k.move_pct, mana_regen: k.mana_regen, mana_cost_per_s: k.mana_cost_per_s,
      max_spirit: k.spirit_total, basis: D.basis || '', budget_used: A.budget_used || '', built_at: D.built_at || A.done_at || ''
    }];
  },
  ladder: (u) => {
    const L = (u.analysis.detail.ladder || []).slice().sort((a, b) => a.step - b.step);
    const from = L.some((r) => r.step === 1) ? L.filter((r) => r.step >= 1) : L;
    const sheet = L.find((r) => r.step === 0);
    return from.map((r, i) => ({
      step: i, label: i === 0 ? 'Your build, sustainable' : r.label, cost: i === 0 ? 'Saved' : r.cost,
      dps_map: r.dps, dps_boss: r.dps, ehp: r.ehp,
      note: i === 0 && sheet && sheet !== r ? r.note + ' The sheet shows ' + fmtInt(sheet.dps) + ': ' + sheet.note : r.note
    }));
  },
  defence: (u) => (u.analysis.detail.defence || []).map((d) => ({ type: d.type, max_map: d.max_hit, max_boss: d.max_hit })),
  skills: (u) => {
    const k = u.analysis.detail.kpis || {};
    return (u.analysis.detail.skills || []).map((s, i) => ({
      order: i + 1, skill: s.skill, kind: s.kind, level: '', supports: s.supports || '', spirit_saved: s.spirit_now, spirit_rec: s.spirit_rec,
      spirit_cost: s.spirit_cost, verdict: s.verdict, note: s.note, max_spirit: k.spirit_total
    }));
  },
  gear: () => [],
  checks: (u) => (u.analysis.detail.checks || []).map((c) => Object.assign({ unit: '' }, c)),
  gems: (u) => u.analysis.detail.gems ? u.analysis.detail.gems : (u.analysis.detail.supports || []).slice().sort((a, b) => (b.contribution_pct || 0) - (a.contribution_pct || 0)).map((s, i) => ({
    order: i + 1, action: s.contribution_pct > 0 ? 'Keep' : 'Check', skill: s.name, now: 'Support on ' + (u.main_skill || 'the main skill'),
    advice: s.note, gain_map: null, gain_boss: null, gain_ehp: null,
    evidence: s.contribution_pct > 0 ? 'Carries ' + s.contribution_pct + '% of the damage in PoB' : 'No change in PoB', link_label: null, link_url: null
  })),
  tree: (u) => {
    const D = u.analysis.detail, k = D.kpis || {}, T = D.tree || {}, rows = T.rows || [];
    if (rows.some((r) => r.kind)) return rows.map((r) => ({ label: r.label, kind: r.kind || 'info', points: r.points, mastery: r.mastery || '', note: r.note || '' }));
    const alloc = rows.find((r) => /allocated/i.test(r.label));
    const out = [{ label: 'Passive tree', kind: 'core', points: k.points_allocated != null ? k.points_allocated : (alloc ? alloc.points : 0), mastery: '', note: T.weapon_sets || '' }];
    rows.filter((r) => r !== alloc).forEach((r) => out.push({ label: r.label, kind: 'info', points: r.points, mastery: '', note: r.note }));
    if (k.points_expected != null) out.push({ label: 'Passive point pool', kind: 'pool', points: k.points_expected, mastery: '', note: alloc ? alloc.note : '' });
    return out;
  },
  treemap: (u, base) => {
    // base = { tree: the passive tree map, asc: every ascendancy's nodes }. The main tree is shared by every class;
    // the ascendancy part is swapped for the one named in this character's build.
    const set = new Set((u.analysis.detail.tree_nodes || []).map(Number));
    const ws = u.analysis.detail.tree_sets || {}, inSet = new Map();
    ['set1', 'set2', 'set3'].forEach((k) => (ws[k] || []).forEach((n) => inSet.set(Number(n), k)));
    const want = String(u.asc || '').toLowerCase();
    const mine = (base.asc || []).filter((r) => String(r.ascendancy || '').toLowerCase() === want);
    const tree = base.tree.filter((r) => !(mine.length && Number(r.asc) === 1));
    return tree.concat(mine).map((r) => Object.assign({}, r, { taken: set.has(Number(r.id)) ? (inSet.get(Number(r.id)) || 'core') : '' }));
  },
  upgrades: (u) => (u.analysis.detail.upgrades || []).map((d) => {
    const o = {
      rank: d.rank, upgrade: d.upgrade, slot: d.slot || (d.cost === 'Points' ? 'Passives' : d.cost === 'Spirit' ? 'Skill gems' : ''),
      detail: d.detail, gain_map: pctOf(d.gain_dps), gain_boss: pctOf(d.gain_dps), gain_ehp: pctOf(d.gain_ehp),
      gain_dps_text: d.gain_dps && d.gain_dps !== '\u2014' ? String(d.gain_dps) : '', gain_ehp_text: d.gain_ehp && d.gain_ehp !== '\u2014' ? String(d.gain_ehp) : '',
      cost: d.cost, confidence: d.evidence, source: d.evidence, do_now: !!d.do_now
    };
    (d.links || []).slice(0, 3).forEach((l, i) => { o['link' + (i + 1) + '_label'] = l.label; o['link' + (i + 1) + '_url'] = l.url; });
    return o;
  }),
  tiers: (u) => {
    const built = divOf(u.analysis.budget_used);
    const out = [];
    (u.analysis.detail.upgrades || []).forEach((d) => {
      (d.links || []).forEach((l, i) => {
        if (!safeTradeUrl(l.url)) return;
        out.push({
          key: u.id + ':' + d.rank + ':' + i, slot: d.slot || 'Gear', tier: ['Best', 'Looser', 'Cheaper'][i] || 'Option ' + (i + 1), need: l.label,
          gain_map: pctOf(d.gain_dps), gain_boss: pctOf(d.gain_dps), gain_ehp: pctOf(d.gain_ehp), extra: i === 0 ? d.upgrade : '', url: l.url, built_for: built
        });
      });
    });
    return out;
  },
  risks: (u) => {
    const ord = { critical: 0, high: 1, medium: 2, info: 3 };
    return (u.analysis.detail.risks || []).slice().sort((a, b) => (ord[a.severity] ?? 9) - (ord[b.severity] ?? 9));
  },
  picks: (u) => {
    const D = u.analysis.detail;
    return (D.passives_defence || []).map((p) => Object.assign({ kind: 'Survival' }, p)).concat((D.passives_damage || []).map((p) => Object.assign({ kind: 'Damage' }, p)));
  }
};
function charTable(kind, base, uploads, maindoc) {
  const id = activeChar();
  const u = id ? (charRows(uploads) || []).find((x) => x.id === id) : mainU(maindoc);
  if (!id && !u) return base;
  if (!u || !u.analysis || !u.analysis.detail) return [];
  if (kind === 'treemap' && !(u.analysis.detail.tree_nodes || []).length) return id ? (base.tree || []).map((r) => Object.assign({}, r, { taken: '' })) : base.tree;
  return ADAPT[kind](u, base);
}
dash.calc('c_run', { inputs: ['run', 'uploads', 'maindoc'], title: 'Character summary', description: 'The Duelist\u2019s snapshot, or the open added character\u2019s analysis.', fn: (run, uploads, maindoc) => charTable('run', run, uploads, maindoc) });
dash.calc('c_ladder', { inputs: ['ladder', 'uploads', 'maindoc'], title: 'DPS ladder', description: 'The Duelist\u2019s ladder, or the open added character\u2019s stacked upgrades from its sustainable DPS.', fn: (ladder, uploads, maindoc) => charTable('ladder', ladder, uploads, maindoc) });
dash.calc('c_defence', { inputs: ['defence', 'uploads', 'maindoc'], title: 'Largest hit survivable', description: 'Max hit by damage type for the character on screen.', fn: (defence, uploads, maindoc) => charTable('defence', defence, uploads, maindoc) });
dash.calc('c_skills', { inputs: ['skills', 'uploads', 'maindoc'], title: 'Skills and Spirit', description: 'Gem groups and Spirit costs for the character on screen.', fn: (skills, uploads, maindoc) => charTable('skills', skills, uploads, maindoc) });
dash.calc('c_gear', { inputs: ['gear', 'uploads', 'maindoc'], title: 'Gear', description: 'The Duelist\u2019s gear list. An added character\u2019s gear is read from its saved build code in the page.', fn: (gear, uploads, maindoc) => charTable('gear', gear, uploads, maindoc) });
dash.calc('c_checks', { inputs: ['checks', 'uploads', 'maindoc'], title: 'Build health checks', description: 'Caps and requirements for the character on screen.', fn: (checks, uploads, maindoc) => charTable('checks', checks, uploads, maindoc) });
dash.calc('c_gems', { inputs: ['gems', 'uploads', 'maindoc'], title: 'Skill gems and supports', description: 'Support advice for the character on screen.', fn: (gems, uploads, maindoc) => charTable('gems', gems, uploads, maindoc) });
dash.calc('c_tree', { inputs: ['tree', 'uploads', 'maindoc'], title: 'Passive points', description: 'Passive point split for the character on screen.', fn: (tree, uploads, maindoc) => charTable('tree', tree, uploads, maindoc) });
dash.calc('c_treemap', { inputs: ['treemap', 'asctrees', 'uploads', 'maindoc'], title: 'Passive tree map', description: 'The tree map with the nodes of the character on screen lit, and the ascendancy named in that character\u2019s build.', fn: (treemap, asctrees, uploads, maindoc) => { const t = charTable('treemap', { tree: treemap, asc: asctrees }, uploads, maindoc); return t && t.tree ? t.tree : t; } });
dash.calc('c_tiers', { inputs: ['tiers', 'uploads', 'maindoc'], title: 'Gear searches by tier', description: 'Trade searches for the character on screen.', fn: (tiers, uploads, maindoc) => charTable('tiers', tiers, uploads, maindoc) });
dash.calc('c_upgrades', { inputs: ['upgrades', 'uploads', 'maindoc'], title: 'Upgrade list', description: 'Ranked upgrades for the character on screen. When you change config settings that were measured, the gains are the measured (or estimated) ones for those settings.', fn: (upgrades, uploads, maindoc) => withScenario(charTable('upgrades', upgrades, uploads, maindoc), uploads, maindoc) });
dash.calc('c_risks', { inputs: ['uploads', 'maindoc'], title: 'Risks the audit flagged', description: 'poe2brain\u2019s hardcore audit risks for the character on screen.', fn: (uploads, maindoc) => {
  if (activeChar() || mainU(maindoc)) return charTable('risks', [], uploads, maindoc);
  const a = asObj(((maindoc || [])[0] || {}).analysis) || {};
  const ord = { critical: 0, high: 1, medium: 2, info: 3 };
  return ((a.extra && a.extra.risks) || []).slice().sort((x, y) => (ord[x.severity] ?? 9) - (ord[y.severity] ?? 9));
} });
dash.calc('c_picks', { inputs: ['uploads', 'maindoc'], title: 'Best passives to take next', description: 'An added character\u2019s ranked notables; the Duelist\u2019s are in its upgrade list.', fn: (uploads, maindoc) => charTable('picks', [], uploads, maindoc) });

function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function pickRow(el) {
  const r = rowsOf(el.dataset.source);
  if (!r) return undefined;
  if (el.dataset.row != null) return r[Number(el.dataset.row)];
  if (el.dataset.where) {
    const i = el.dataset.where.indexOf('=');
    const k = decodeURIComponent(el.dataset.where.slice(0, i));
    const v = decodeURIComponent(el.dataset.where.slice(i + 1));
    return r.find((x) => String(x[k]) === v);
  }
  return undefined;
}
function fmtDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? String(iso) : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
function ageText(iso) {
  const h = (Date.now() - new Date(iso).getTime()) / 36e5;
  if (isNaN(h)) return '—';
  if (h < 1) return 'under an hour ago';
  if (h < 48) { const n = Math.round(h); return n + (n === 1 ? ' hour ago' : ' hours ago'); }
  return Math.round(h / 24) + ' days ago';
}

dash.calc('gains', {
  inputs: ['c_ladder'],
  title: 'DPS gain of the next steps',
  description: 'Percent change in DPS (mapping for the Duelist, sustainable for an added character) from the build as saved to the last ladder step.',
  fn: (ladder) => {
    const saved = ladder.find((r) => r.step === 0), top = ladder[ladder.length - 1];
    if (!saved || !top) return [];
    return [{ top_dps_map: top.dps_map, top_vs_saved: Math.round((top.dps_map / saved.dps_map - 1) * 1000) / 10 }];
  }
});

dash.calc('steps', {
  inputs: ['c_ladder'],
  title: 'Gain of each ladder step',
  description: 'Percent change in mapping DPS from the previous step.',
  fn: (ladder) => ladder.map((r, i) => ({
    step: r.step,
    delta_pct: i === 0 ? null : Math.round((r.dps_map / ladder[i - 1].dps_map - 1) * 1000) / 10
  }))
});

dash.calc('pool', {
  inputs: ['c_tree'],
  title: 'Passive points used',
  description: 'Core points plus the largest weapon set, against the pool; and how many points weapon set 3 could still take for free.',
  fn: (tree) => {
    const c = tree.find((r) => r.kind === 'core'), p = tree.find((r) => r.kind === 'pool');
    if (!c) return [];
    const core = c.points, pool = p ? p.points : core;
    const sets = tree.filter((r) => r.kind === 'set').map((r) => r.points);
    const biggest = sets.length ? Math.max(...sets) : 0;
    const set3 = sets.length > 2 ? sets[2] : null;
    return [{ used: core + biggest, pool: pool, set3_spare: set3 == null ? null : biggest - set3, spare: Math.max(0, pool - core - biggest) }];
  }
});

dash.draw('num', (el) => {
  const row = pickRow(el);
  if (!row) { el.textContent = '—'; return; }
  const v = row[el.dataset.field];
  const f = el.dataset.fmt;
  if (v == null) el.textContent = '—';
  else if (f === 'int') el.textContent = fmtInt(v);
  else if (f === 'pct') el.textContent = signPct(v);
  else if (f === 'pctplain') el.textContent = fmtDec(v).replace(/\.0$/, '') + '%';
  else if (f === 'date') el.textContent = fmtDate(v);
  else el.textContent = String(v);
});

dash.draw('age', (el) => {
  const r = rowsOf('c_run');
  el.textContent = r ? ageText(r[0].snapshot_at) : '—';
});

dash.draw('stale', (el) => {
  const r = rowsOf('c_run');
  const h = r ? (Date.now() - new Date(r[0].snapshot_at).getTime()) / 36e5 : 0;
  if (r && h > STALE_HOURS) {
    el.textContent = 'This snapshot is ' + ageText(r[0].snapshot_at).replace(' ago', '') + ' old. If you have changed gear, gems or the tree since, paste the new code with Update code and press Analyse.';
    el.classList.add('pg-on');
  } else {
    el.textContent = '';
    el.classList.remove('pg-on');
  }
});

dash.draw('err', (el) => {
  const d = dash.data('c_upgrades');
  el.textContent = d.status === 'error' ? 'The upgrade list did not load.' : '';
});

dash.draw('links', (el) => {
  const r = rowsOf('c_run');
  el.replaceChildren();
  if (!r) { el.textContent = '—'; return; }
  [['Normal gems', r[0].link_normal], ['Lineage gems', r[0].link_lineage]].forEach(([t, u], i) => {
    if (/^https:\/\//.test(String(u))) {
      const a = make('a', 'nj-btn', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; el.append(a);
    } else el.append(make('span', 'nj-btn nj-off', t));
  });
});

function chip(text, cls) { return make('span', 'pg-chip ' + cls, text); }

dash.draw('upg_body', (tb) => {
  const r = rowsOf('c_upgrades');
  const added = isAdded();
  tb.replaceChildren();
  if (!r) return;
  const hideIt = hideDone();
  r.forEach((d) => {
    if (!upgShown(d)) return;
    if (hideIt && UPG_F !== 'Keep' && (d.cost === 'Done' || d.cost === 'Skip')) return;
    const tr = make('tr', d.do_now ? 'pg-hot' : (d.cost === 'Skip' || d.cost === 'Done') ? 'pg-skip' : '');
    tr.append(make('td', 'pg-num', String(d.rank)));
    tr.append(make('td', 'pg-strong', d.upgrade));
    const dt = make('td', 'pg-detail', d.detail);
    const lk = [1, 2, 3].filter((i) => /^https:\/\/www\.pathofexile\.com\/trade2\//.test(String(d['link' + i + '_url'] || '')));
    if (lk.length) {
      const box = make('div', 'pg-links');
      lk.forEach((i) => { const a = make('a', null, d['link' + i + '_label'] || 'Trade search'); a.href = capUrl(d['link' + i + '_url']); a.target = '_blank'; a.rel = 'noopener'; box.append(a); });
      dt.append(box);
    }
    tr.append(dt);
    const est = d.scen === 'estimate' ? '\u2248' : '';
    const gm = make('td', 'pg-num', d.gain_map == null ? (added && d.gain_dps_text ? d.gain_dps_text : '—') : est + signPct(d.gain_map));
    const second = added ? d.gain_ehp : d.gain_boss;
    const gb = make('td', 'pg-num', second == null ? (added && d.gain_ehp_text ? d.gain_ehp_text : '—') : signPct(second));
    tr.append(gm, gb);
    const c = make('td');
    c.append(chip(d.cost, 'pg-c-' + String(d.cost).toLowerCase().split(' ')[0]));
    tr.append(c);
    tr.append(make('td', null, d.confidence));
    tb.append(tr);
  });
});

dash.draw('kpi_weak', (el) => {
  const r = rowsOf('c_defence');
  el.replaceChildren();
  if (!r || r.length < 2) { el.append(make('div', 'pg-kl', 'Smallest max hit'), make('div', 'pg-kn', '—')); return; }
  const s = r.slice().sort((a, b) => a.max_map - b.max_map);
  el.append(make('div', 'pg-kl', 'Smallest max hit, ' + s[0].type.toLowerCase()), make('div', 'pg-kn', fmtInt(s[0].max_map)), make('div', 'pg-kd', 'next lowest: ' + s[1].type.toLowerCase() + ' ' + fmtInt(s[1].max_map)));
});

dash.draw('gems_err', (el) => {
  const d = dash.data('c_gems');
  el.textContent = d.status === 'error' ? 'The skill and support list did not load.' : '';
});

dash.draw('gems_body', (tb) => {
  const r = rowsOf('c_gems');
  tb.replaceChildren();
  if (!r) return;
  r.forEach((d) => {
    const tr = make('tr', d.action === 'Swap' ? 'pg-hot' : d.action === 'Skip' ? 'pg-skip' : '');
    tr.append(make('td', null));
    tr.firstChild.append(chip(d.action, 'pg-c-' + String(d.action).toLowerCase()));
    tr.append(make('td', 'pg-strong', d.skill));
    tr.append(make('td', 'pg-detail', d.now));
    const dt = make('td', 'pg-detail', d.advice);
    if (/^https:\/\/www\.pathofexile\.com\/trade2\//.test(String(d.link_url || ''))) {
      const box = make('div', 'pg-links');
      const a = make('a', null, d.link_label || 'Trade search'); a.href = d.link_url; a.target = '_blank'; a.rel = 'noopener'; box.append(a);
      dt.append(box);
    }
    tr.append(dt);
    ['gain_map', 'gain_boss', 'gain_ehp'].forEach((k) => tr.append(make('td', 'pg-num', d[k] == null ? '—' : signPct(d[k]))));
    tr.append(make('td', null, d.evidence));
    tb.append(tr);
  });
});

function splitMods(s) {
  if (String(s || '').includes(';')) return String(s).split(';').map((x) => x.trim()).filter(Boolean);
  const out = []; let depth = 0, cur = '';
  String(s || '').split('').forEach((ch) => {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  });
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
const SW = '<path d="M32 4 L38 14 V40 H26 V14 Z"/><path d="M32 10 V37" fill="none" opacity=".45"/><path d="M17 40 H47" fill="none" stroke-width="4"/><path d="M32 41 V53" fill="none" stroke-width="4"/><circle cx="32" cy="57" r="3"/>';
const ICONS = {
  sword: '<g>' + SW + '</g>',
  swords: '<g transform="translate(32 32) rotate(-38) scale(.82) translate(-32 -32)">' + SW + '</g><g transform="translate(32 32) rotate(38) scale(.82) translate(-32 -32)">' + SW + '</g>',
  helm: '<path d="M16 30 C16 16 24 8 32 8 C40 8 48 16 48 30 V46 L42 54 H22 L16 46 Z"/><path d="M19 33 H45" fill="none"/><path d="M32 33 V52" fill="none"/><path d="M32 8 V18" fill="none" opacity=".5"/>',
  body: '<path d="M20 10 L10 21 L18 29 V55 H46 V29 L54 21 L44 10 L38 15 C35 18 29 18 26 15 Z"/><path d="M32 22 V55" fill="none" opacity=".5"/><path d="M18 43 H46" fill="none"/>',
  gloves: '<rect x="17" y="12" width="8" height="26" rx="4"/><rect x="26" y="7" width="8" height="31" rx="4"/><rect x="35" y="9" width="8" height="29" rx="4"/><rect x="44" y="15" width="7" height="23" rx="3.5"/><rect x="17" y="31" width="34" height="18" rx="5"/><path d="M17 40 L9 32 C7 29 11 25 14 28 L21 35"/><rect x="15" y="49" width="38" height="9" rx="2"/>',
  boots: '<path d="M20 8 H38 V30 C38 35 42 36 46 38 L54 42 C59 45 58 55 52 55 H16 V40 C16 30 20 27 20 8 Z"/><path d="M20 17 H38" fill="none" opacity=".5"/><path d="M16 49 H57" fill="none"/>',
  belt: '<rect x="5" y="26" width="54" height="12" rx="3"/><rect x="23" y="21" width="18" height="22" rx="3"/><rect x="29" y="28" width="6" height="8" rx="1" opacity=".6"/><circle cx="12" cy="32" r="1.6"/><circle cx="17" cy="32" r="1.6"/><circle cx="47" cy="32" r="1.6"/><circle cx="52" cy="32" r="1.6"/>',
  amulet: '<path d="M14 6 C14 28 26 33 32 36 C38 33 50 28 50 6" fill="none"/><path d="M32 34 L36.5 42 L45 46 L36.5 50 L32 59 L27.5 50 L19 46 L27.5 42 Z"/>',
  ring: '<circle cx="32" cy="40" r="15" fill="none" stroke-width="5"/><path d="M32 6 L41 15 L32 24 L23 15 Z"/>',
  jewel: '<path d="M19 12 H45 L55 26 L32 55 L9 26 Z"/><path d="M9 26 H55" fill="none" opacity=".5"/><path d="M19 12 L25 26 L32 55 L39 26 L45 12" fill="none" opacity=".5"/>',
  charms: '<path d="M14 4 V16 M32 4 V16 M50 4 V16" fill="none"/><circle cx="14" cy="25" r="9"/><path d="M32 16 L41 28 L32 40 L23 28 Z"/><path d="M41 16 H59 V30 C59 38 50 42 50 42 C50 42 41 38 41 30 Z"/><path d="M14 40 V58 M32 46 V58" fill="none" opacity=".35"/>',
  flask: '<path d="M25 6 H39 V10 H36 V22 L50 46 C54 54 49 59 41 59 H23 C15 59 10 54 14 46 L28 22 V10 H25 Z"/><path d="M16 44 H48 L51 51 C52 56 48 59 41 59 H23 C16 59 12 56 13 51 Z" stroke="none" fill-opacity=".55"/>',
  talisman: '<circle cx="32" cy="8" r="4" fill="none"/><path d="M32 13 C42 20 45 31 39 43 C36 49 34 54 32 60 C30 54 28 49 25 43 C19 31 22 20 32 13 Z"/><path d="M32 22 V42" fill="none" opacity=".5"/>'
};
const ICONKEY = { 'Weapon 1': 'sword', 'Weapon 2': 'sword', 'Swap weapons': 'swords', 'Talisman (weapon set 3)': 'talisman', 'Helmet': 'helm', 'Body armour': 'body', 'Gloves': 'gloves', 'Boots': 'boots', 'Belt': 'belt', 'Amulet': 'amulet', 'Ring 1': 'ring', 'Ring 2': 'ring', 'Jewel (socket 2491)': 'jewel', 'Charms': 'charms', 'Flasks': 'flask' };
const ART = window.ART || {};
const ART_BY_NAME = { 'greentusk': 'greentusk', 'amor mandragora': 'talisman', 'blood price': 'helmet', 'sunburst silver': 'charm_silver', 'lustrous thawing': 'charm_thawing', 'natural staunching': 'charm_staunching' };
const ART_BY_BASE = { 'greatsword': 'greatsword', 'ornate plate': 'body', 'bolstered mitts': 'gloves', 'vaal greaves': 'boots', 'fine belt': 'belt', 'stellar amulet': 'amulet', 'prismatic ring': 'ring_prismatic', 'topaz ring': 'ring_topaz', 'life flask': 'flask_life', 'mana flask': 'flask_mana' };
// picture for an item: matched by its name first, then its base type; anything else keeps the outline icon
function artFor(it) {
  if (settingsNow().plain_icons === true) return null;
  const n = String(it.name || '').toLowerCase(), b = String(it.base || '').toLowerCase();
  if (!n || n === b) return null; // an empty slot is only a placeholder name, so it keeps the outline
  const hit = Object.keys(ART_BY_NAME).find((k) => n.indexOf(k) >= 0);
  const key = hit ? ART_BY_NAME[hit] : ART_BY_BASE[b];
  return key && ART[key] ? ART[key] : null;
}
const EC = { phys: '#b8bcc4', fire: '#e0564f', cold: '#5aa7e8', light: '#f2c94c', chaos: '#e060c0' };
const kfmt = (v) => (v >= 10000 ? Math.round(v / 1000) + 'k' : (v / 1000).toFixed(1) + 'k');
function colored(text, color) { const s = make('span', null, text); s.style.color = color; return s; }
function triple(parts) {
  const w = make('span', 'nj-trip');
  parts.forEach(([t, c], i) => { if (i) w.append(make('span', 'nj-sl', ' / ')); w.append(colored(t, c)); });
  return w;
}
function cleanFlag(f) { return String(f || '').replace(/\s*Keep\.?\s*$/, '').replace(/^Keep\.\s*/, '').trim(); }

dash.draw('head_sub', (el) => {
  const r = rowsOf('c_run');
  if (!r) { el.textContent = '—'; return; }
  const p = String(r[0].class_line).split(' · ');
  const lvl = (p[2] || '').replace(/^level/i, 'Level');
  el.textContent = [lvl, p[1]].filter(Boolean).join(' ');
});
dash.draw('portrait', (el) => {
  el.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
});

dash.draw('stats_panel', (el) => {
  const ck = rowsOf('c_checks'), df = rowsOf('c_defence'), run = rowsOf('c_run'), sk = rowsOf('c_skills'), ld = rowsOf('c_ladder');
  el.replaceChildren();
  if (!ck) { el.append(make('span', 'pg-err', 'The stats did not load.')); return; }
  const get = (name) => ck.find((x) => x.check === name);
  const sec = (t) => el.append(make('div', 'nj-sh', t));
  const line = (label, node, tip) => {
    const r = make('div', 'nj-kv'); r.append(make('span', 'nj-k', label));
    const v = make('span', 'nj-v'); v.append(node); r.append(v);
    if (tip) r.title = tip;
    el.append(r);
  };
  const txt = (t, cls) => make('span', cls || null, t);
  sec('Character');
  const added = isAdded();
  const st = get('Strength (weapon set 1)') || get('Strength'), dx = get('Dexterity'), it = get('Intelligence (weapon set 3)') || get('Intelligence');
  if (st && dx && it) line('Attributes', triple([[fmtInt(st.value), '#e0564f'], [fmtInt(dx.value), '#5bbf6a'], [fmtInt(it.value), '#5aa7e8']]), added ? 'Strength needs ' + st.target + ', Dexterity ' + dx.target + ', Intelligence ' + it.target + '.' : 'Strength is for weapon set 1 and needs ' + st.target + '. Intelligence is in weapon set 3 only and needs ' + it.target + '.');
  const pp = get('Passive points used');
  if (pp) line('Passive points', txt(fmtInt(pp.value) + ' / ' + fmtInt(pp.target)));
  sec('Defensive');
  const rk = run && run[0];
  if (added && rk) {
    if (rk.es) line('Energy shield', txt(fmtInt(rk.es)));
    if (rk.armour != null) line('Armour', txt(fmtInt(rk.armour) + (rk.phys_reduction != null ? ' (' + rk.phys_reduction + '% physical reduction)' : '')));
    if (rk.evasion != null) line('Evasion', txt(fmtInt(rk.evasion) + (rk.evade != null ? ' (' + rk.evade + '% evade)' : '')));
    if (rk.deflect != null) line('Deflect chance', txt(rk.deflect + '%'));
  }
  if (sk) {
    const max = maxSpirit(), rec = sk.reduce((s, x) => s + (x.spirit_rec || 0), 0), all = sk.reduce((s, x) => s + (x.spirit_saved || 0), 0);
    line('Spirit', txt(rec + ' / ' + max), 'Recommended set. If every buff were on at once they would cost ' + all + '.');
  }
  const rs = [['Fire resistance', EC.fire], ['Cold resistance', EC.cold], ['Lightning resistance', EC.light], ['Chaos resistance', EC.chaos]].map(([n, c]) => { const d = get(n); return d ? [fmtInt(d.value) + '%', c] : null; }).filter(Boolean);
  if (rs.length) line('Resistances', triple(rs), added ? 'Fire, cold, lightning, chaos, from Path of Building.' : 'Cold is 78 including the +5% you told me about; PoB shows 73.');
  sec('Recovery');
  if (added && rk && rk.mana_regen != null) line('Mana per second', txt(fmtInt(rk.mana_regen) + ' regen / ' + fmtInt(rk.mana_cost_per_s) + ' spent', rk.mana_regen < rk.mana_cost_per_s ? 'nj-warn' : null));
  const rg = get('Net life regeneration per second');
  if (rg) { const n = txt((rg.value < 0 ? '\u2212' : '') + fmtInt(Math.abs(rg.value)) + '/s', rg.value < 0 ? 'nj-warn' : null); line('Net life regen', n); }
  if (ld) {
    sec('Damage');
    const s0 = ld.find((x) => x.step === 0), top = ld[ld.length - 1];
    if (added) {
      if (rk && rk.inflation_pct != null) line('Sheet over sustainable', txt(signPct(rk.inflation_pct), rk.inflation_pct > 25 ? 'nj-warn' : null), 'How much the PoB sheet overstates damage against a Pinnacle boss, from conditions a boss fight does not hold.');
      if (rk && rk.attacks_per_s != null) line('Uses per second', txt(String(rk.attacks_per_s)));
      if (rk && rk.crit_chance != null) line('Critical hit', txt(rk.crit_chance + '% chance, ' + rk.crit_multi + 'x'));
      if (rk && rk.move_pct != null) line('Movement speed', txt('+' + rk.move_pct + '%'));
    }
    sec('Main skill');
    const card = make('div', 'nj-mskill');
    const ic = make('div', 'nj-micon'); ic.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.sword + '</svg>';
    const mid = make('div', 'nj-mmid');
    mid.append(make('div', 'nj-mname', added && rk ? (rk.main_skill || 'Main skill') : 'Eviscerate'), make('div', 'nj-msub', added ? 'Sustainable Pinnacle setup' : 'Mapping setup, 3 Frenzy Charges, max Rage'));
    const box = make('div', 'nj-mdps'); box.append(make('b', null, kfmt(s0.dps_map)), make('i'));
    card.append(ic, mid, box);
    el.append(card);
  }
});

const HANDS_MAIN = { 1: ['Weapon 1', 'Weapon 2'], 2: ['Swap weapons', 'Swap weapons'], 3: ['Talisman (weapon set 3)', null] };
const PL = { main: ['1 / 3', '2 / 6'], off: ['7 / 9', '2 / 6'], 'Helmet': ['4 / 6', '2 / 4'], 'Body armour': ['4 / 6', '4 / 7'], 'Amulet': ['6 / 7', '4 / 5'], 'Ring 1': ['3 / 4', '5 / 6'], 'Ring 2': ['6 / 7', '5 / 6'], 'Gloves': ['2 / 4', '6 / 8'], 'Belt': ['4 / 6', '7 / 8'], 'Boots': ['6 / 8', '6 / 8'], flask0: ['2 / 3', '8 / 10'], flask1: ['7 / 8', '8 / 10'] };
const GS = { main: { wset: 1, selKey: null }, basic: { wset: 1, selKey: null } };

function expandItems(rows) {
  const out = {};
  const mk = (d, extra) => Object.assign({
    slot: d.slot, name: String(d.item).replace(/\s*\((rare|unique)(, corrupted)?\)/i, '').replace(/\s*x2$/, ''), corrupted: /corrupted/i.test(d.item),
    base: d.base, mods: splitMods(d.mods), flag: cleanFlag(d.flag), rarity: d.rarity || 'rare', priority: d.priority, icon: ICONKEY[d.slot] || 'jewel'
  }, extra || {});
  rows.forEach((d) => {
    if (d.slot === 'Charms') {
      const names = String(d.item).split(', '), mods = splitMods(d.mods);
      names.forEach((n, i) => { out['charm' + i] = mk(d, { key: 'charm' + i, name: n, slot: 'Charm', mods: mods[i] ? [mods[i]] : [], icon: ['charmA', 'charmB', 'charmC'][i % 3], base: 'Charm' }); });
    } else if (d.slot === 'Flasks') {
      const names = String(d.item).split(', '), mods = splitMods(d.mods);
      ['Life flask', 'Mana flask'].forEach((s, i) => { out['flask' + i] = mk(d, { key: 'flask' + i, name: names[i] || s, slot: s, mods: mods[i] ? [mods[i]] : [], icon: 'flask', base: s }); });
    } else out[d.slot] = mk(d, { key: d.slot });
  });
  return out;
}

dash.draw('gear_cards', (box) => {
  if (isAdded()) { addedGear(box); return; }
  const rows = rowsOf('c_gear');
  box.replaceChildren();
  if (!rows) { box.append(make('span', 'pg-err', 'The gear list did not load.')); return; }
  renderGear(box, expandItems(rows), rowsOf('c_upgrades') || [], GS.main, HANDS_MAIN, ['Jewel (socket 2491)'], () => dash.draw('gear_cards'));
});

function renderGear(box, items, up, st, hands, jewelKeys, redraw) {
  const hand = (i) => { const k = hands[st.wset][i]; if (!k || !items[k]) return null; return Object.assign({}, items[k], { key: k + ':' + i }); };
  const vis = [];
  const main = hand(0), off = hand(1);
  if (main) vis.push(main);
  if (off) vis.push(off);
  ['Helmet', 'Body armour', 'Gloves', 'Amulet', 'Ring 1', 'Ring 2', 'Belt', 'Boots', 'flask0', 'flask1', 'charm0', 'charm1', 'charm2'].concat(jewelKeys).forEach((k) => { if (items[k]) vis.push(items[k]); });
  if (!vis.length) { box.append(make('span', 'pg-note', 'No gear in this build.')); return; }
  if (!vis.some((x) => x.key === st.selKey)) { const hot = vis.find((x) => x.priority === 'High'); st.selKey = (hot || vis[0]).key; }

  const wrap = make('div', 'nj-eq');
  const doll = make('div', 'nj-doll');
  const detail = make('div', 'nj-detail');
  const tiles = [];

  const showDetail = (it) => {
    detail.replaceChildren();
    const head = make('div', 'nj-th nj-rar-' + it.rarity);
    head.append(make('div', 'nj-tn', it.name));
    if (it.base && it.base !== it.name) head.append(make('div', 'nj-tb', it.base));
    detail.append(head);
    const body = make('div', 'nj-tbody');
    const meta = make('div', 'nj-tmeta', it.slot + (it.corrupted ? ' \u00b7 Corrupted' : ''));
    body.append(meta);
    const ul = make('ul', 'nj-mods');
    it.mods.forEach((m) => ul.append(make('li', null, m)));
    body.append(ul);
    if (it.flag) body.append(make('div', 'nj-flag', it.flag));
    const slotKey = it.slot === 'Weapon 1' || it.slot === 'Weapon 2' ? it.slot : it.slot;
    const links = [];
    up.filter((u) => u.slot === slotKey && u.cost !== 'Done' && u.cost !== 'Skip').forEach((u) => {
      [1, 2, 3].forEach((i) => { const url = u['link' + i + '_url']; if (/^https:\/\/www\.pathofexile\.com\/trade2\//.test(String(url || ''))) links.push([u['link' + i + '_label'] || 'Trade search', capUrl(url)]); });
      if (u.gain_map != null) body.append(make('div', 'nj-gain', isAdded()
        ? 'Upgrade: ' + signPct(u.gain_map) + ' sustainable DPS' + (u.gain_ehp != null ? ', ' + signPct(u.gain_ehp) + ' EHP' : '')
        : 'Upgrade: ' + signPct(u.gain_map) + ' mapping DPS, ' + signPct(u.gain_boss) + ' boss DPS'));
    });
    if (links.length) {
      const lk = make('div', 'pg-links');
      links.forEach(([t, u]) => { const a = make('a', null, t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; lk.append(a); });
      body.append(lk);
    }
    detail.append(body);
  };
  const sel = () => vis.find((x) => x.key === st.selKey) || vis[0];

  const mkTile = (it, place, cls) => {
    const b = make('button', 'nj-tile nj-rar-' + it.rarity + (it.priority === 'High' ? ' nj-up' : '') + (it.key === st.selKey ? ' sel' : '') + (cls ? ' ' + cls : ''));
    b.type = 'button';
    if (place) { b.style.gridColumn = place[0]; b.style.gridRow = place[1]; }
    b.setAttribute('aria-label', it.slot + ': ' + it.name);
    b.title = it.name;
    const pic = artFor(it);
    if (pic) { b.classList.add('nj-hasart'); const im = make('img'); im.src = pic; im.alt = ''; im.draggable = false; b.append(im); }
    else b.innerHTML = '<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true">' + (ICONS[it.icon] || ICONS.jewel) + '</svg>';
    if (it.priority === 'High') b.append(make('span', 'nj-dot'));
    b.addEventListener('mouseenter', () => showDetail(it));
    b.addEventListener('focus', () => showDetail(it));
    b.addEventListener('mouseleave', () => showDetail(sel()));
    b.addEventListener('blur', () => showDetail(sel()));
    b.addEventListener('click', () => { st.selKey = it.key; tiles.forEach(([k, el]) => el.classList.toggle('sel', k === it.key)); showDetail(it); });
    tiles.push([it.key, b]);
    return b;
  };
  const sets = (cols) => {
    const w = make('div', 'nj-wsets'); w.style.gridColumn = cols; w.style.gridRow = '1 / 2';
    ['I', 'II', 'III'].forEach((t, i) => {
      const bt = make('button', 'nj-wset' + (st.wset === i + 1 ? ' on' : ''), t); bt.type = 'button';
      bt.setAttribute('aria-label', 'Weapon set ' + t); bt.setAttribute('aria-pressed', st.wset === i + 1 ? 'true' : 'false');
      bt.addEventListener('click', () => { st.wset = i + 1; redraw(); });
      w.append(bt);
    });
    return w;
  };
  doll.append(sets('1 / 3'), sets('7 / 9'));
  if (main) doll.append(mkTile(main, PL.main)); else doll.append(Object.assign(make('div', 'nj-tile nj-empty'), {}));
  if (off) doll.append(mkTile(off, PL.off)); else { const e = make('div', 'nj-tile nj-empty'); e.style.gridColumn = PL.off[0]; e.style.gridRow = PL.off[1]; doll.append(e); }
  if (!main) { const e = doll.querySelector('.nj-empty'); e.style.gridColumn = PL.main[0]; e.style.gridRow = PL.main[1]; }
  ['Helmet', 'Body armour', 'Amulet', 'Ring 1', 'Ring 2', 'Gloves', 'Belt', 'Boots', 'flask0', 'flask1'].forEach((k) => { if (items[k]) doll.append(mkTile(items[k], PL[k])); });
  const ch = make('div', 'nj-charms');
  ['charm0', 'charm1', 'charm2'].forEach((k) => { if (items[k]) ch.append(mkTile(items[k], null, 'nj-sq')); });
  doll.append(ch);
  wrap.append(doll, detail);
  box.append(wrap);
  const jk = jewelKeys.filter((k) => items[k]);
  if (jk.length) {
    const jw = make('div', 'nj-jw');
    jw.append(make('div', 'nj-sh', jk.length > 1 ? 'Jewels' : 'Base jewels'));
    jk.forEach((k) => {
      const one = make('div', 'nj-jone');
      one.append(mkTile(items[k], null, 'nj-sq'), make('div', 'nj-jcap', items[k].name));
      jw.append(one);
    });
    box.append(jw);
  }
  showDetail(sel());
}

const SEGCOL = ['#c8a45a', '#5aa7e8', '#2ecc8f', '#d36bd1', '#ff6a4d', '#e6eaf0', '#8b8bff', '#4fd1c5'];
dash.draw('spirit_meter', (box) => {
  const r = rowsOf('c_skills');
  box.replaceChildren();
  if (!r) { box.append(make('span', 'pg-err', 'The Spirit budget did not load.')); return; }
  const max = maxSpirit();
  const draw = (label, field, soft) => {
    const parts = r.filter((x) => (x[field] || 0) > 0);
    const total = parts.reduce((s, x) => s + x[field], 0);
    const scale = Math.max(total, max);
    const wrap = make('div', 'nj-meter');
    const head = make('div', 'nj-meter-h');
    head.append(make('span', null, label), make('b', total <= max ? 'nj-good' : (soft ? 'nj-warn' : 'nj-bad'), total + ' / ' + max + ' Spirit'));
    wrap.append(head);
    const bar = make('div', 'nj-bar');
    parts.forEach((x) => {
      const seg = make('div', 'nj-seg');
      seg.style.width = (x[field] / scale * 100) + '%';
      seg.style.background = SEGCOL[r.indexOf(x) % SEGCOL.length];
      seg.title = x.skill + ': ' + x[field];
      bar.append(seg);
    });
    if (total > max) { const o = make('div', 'nj-over'); o.style.left = (max / scale * 100) + '%'; o.style.width = ((total - max) / scale * 100) + '%'; bar.append(o); }
    const cap = make('div', 'nj-cap'); cap.style.left = (max / scale * 100) + '%'; bar.append(cap);
    wrap.append(bar);
    const lg = make('div', 'nj-legend');
    parts.forEach((x) => { const s = make('span', null, x.skill + ' ' + x[field]); const dot = make('i'); dot.style.background = SEGCOL[r.indexOf(x) % SEGCOL.length]; s.prepend(dot); lg.append(s); });
    wrap.append(lg);
    box.append(wrap);
  };
  const recT = r.reduce((s, x) => s + (x.spirit_rec || 0), 0), allT = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  if (recT === allT) draw('What you run now', 'spirit_saved');
  else if (isAdded()) { draw('What you run now', 'spirit_saved'); draw('Recommended set', 'spirit_rec'); }
  else { draw('Recommended set', 'spirit_rec'); draw('If every buff were on at once', 'spirit_saved', true); }
});

// Every gem group equipped in the character's build code, read in the browser, so the Skills cards list all
// skills and all their supports even where the analysis only scored some of them.
const groupCache = {};
function charCode() {
  const id = activeChar();
  if (id) { const u = (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id); return u && u.code; }
  const m = (rowsOf('maindoc') || [])[0];
  return m && m.code;
}
function codeGroups() {
  const code = charCode();
  if (!code) return [];
  const k = fnv(String(code));
  if (groupCache[k] === undefined) {
    groupCache[k] = null;
    decodeBuild(String(code)).then((xml) => { groupCache[k] = parseProfile(xml).groups; }).catch(() => { groupCache[k] = []; }).then(() => dash.draw('skill_cards'));
  }
  return groupCache[k] || [];
}
dash.draw('skill_cards', (box) => {
  const r = rowsOf('c_skills');
  box.replaceChildren();
  if (!r) { box.append(make('span', 'pg-err', 'The skill list did not load.')); return; }
  const groups = codeGroups(), used = new Set();
  const findG = (name) => {
    const n = String(name || '').toLowerCase();
    const j = groups.findIndex((g, i) => !used.has(i) && (g.active.some((a) => a.name.toLowerCase() === n) || String(g.label).toLowerCase() === n));
    if (j < 0) return null;
    used.add(j); return groups[j];
  };
  const card = (i, name, lvl, kindLine, sups, verdict, vcls, note) => {
    const c = make('div', 'nj-skill nj-v-' + vcls);
    const top = make('div', 'nj-skill-top');
    const dot = make('i', 'nj-sdot'); dot.style.background = SEGCOL[i % SEGCOL.length];
    top.append(dot, make('span', 'nj-sname', name), make('span', 'nj-slvl', lvl));
    c.append(top, make('div', 'nj-skind', kindLine));
    const list = make('div', 'nj-sups');
    sups.forEach((g) => { const row = make('div', 'nj-sup'); row.append(make('i'), make('span', null, g)); list.append(row); });
    if (!sups.length) list.append(make('span', 'nj-snote', 'No supports'));
    c.append(list);
    const foot = make('div', 'nj-sfoot');
    foot.append(chip(verdict, 'pg-c-' + vcls), make('span', 'nj-snote', note || ''));
    c.append(foot);
    box.append(c);
  };
  let i = 0;
  const lq = (a) => (a.quality ? a.level + ' / ' + a.quality : String(a.level || ''));
  r.forEach((d) => {
    const g = findG(d.skill);
    const a = g && g.active.find((x) => x.name.toLowerCase() === String(d.skill).toLowerCase());
    const m = /L(\d+)\s*Q(\d+)/.exec(d.level || '');
    const lvl = a ? lq(a) : (m ? m[1] + ' / ' + m[2] : '');
    const sp = d.spirit_cost != null ? d.spirit_cost : d.spirit_saved;
    const sups = g ? g.supports.map((s) => s.name) : String(d.supports || '').split(', ').map((s) => s.trim()).filter((s) => s && s !== 'No supports');
    card(i++, d.skill, lvl, [d.kind, sp ? sp + ' Spirit' : 'no Spirit'].filter(Boolean).join(' \u00b7 '), sups, d.verdict, String(d.verdict).toLowerCase(), d.note);
  });
  // the same group can be socketed once per weapon set: show it once, with how many copies
  const sig = (g) => g.active.map((x) => x.name).join('|') + '#' + g.supports.map((s) => s.name).join('|');
  const left = [], count = new Map();
  groups.forEach((g, j) => { if (used.has(j)) return; const k = sig(g); if (!count.has(k)) left.push(g); count.set(k, (count.get(k) || 0) + 1); });
  left.forEach((g) => {
    const a = g.active[0], n = count.get(sig(g));
    const others = g.active.slice(1).map((x) => x.name);
    card(i++, a ? a.name : g.label, a ? lq(a) : '', ['Equipped' + (n > 1 ? ' \u00d7' + n : '')].concat(others.length ? ['with ' + others.join(', ')] : []).join(' \u00b7 '), g.supports.map((s) => s.name), 'Equipped', 'keep', 'In your build; the analysis did not score it.');
  });
});

dash.draw('kpi_spirit', (el) => {
  const r = rowsOf('c_skills');
  el.replaceChildren();
  if (!r) { el.append(make('div', 'pg-kl', 'Spirit'), make('div', 'pg-kn', '\u2014')); return; }
  const max = maxSpirit();
  const rec = r.reduce((s, x) => s + (x.spirit_rec || 0), 0), saved = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const kd = make('div', 'pg-kd');
  kd.append(saved <= max ? 'what you run now: ' : 'all buffs on at once: ', make('b', null, String(saved)));
  el.append(make('div', 'pg-kl', 'Spirit, recommended set'), make('div', 'pg-kn', rec + ' / ' + max), kd);
});

dash.draw('spirit_sent', (el) => {
  const r = rowsOf('c_skills');
  if (!r) { el.textContent = ''; return; }
  const max = maxSpirit();
  const saved = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const use = r.filter((x) => (x.spirit_rec || 0) > 0).map((x) => x.skill);
  const drop = r.filter((x) => x.verdict === 'Drop').map((x) => x.skill);
  const rec = r.reduce((s, x) => s + (x.spirit_rec || 0), 0);
  if (isAdded() && saved <= max) {
    const on = r.filter((x) => (x.spirit_saved || 0) > 0).map((x) => x.skill + ' ' + x.spirit_saved);
    const add = r.filter((x) => (x.spirit_rec || 0) > (x.spirit_saved || 0)).map((x) => x.skill + ' (' + ((x.spirit_rec || 0) - (x.spirit_saved || 0)) + ')');
    el.textContent = 'Spirit: ' + saved + ' of ' + max + ' used (' + on.join(', ') + '), ' + (max - saved) + ' spare.' + (add.length && rec <= max ? ' Add ' + add.join(' and ') + ' to end at ' + rec + ' of ' + max + '.' : '');
    return;
  }
  if (saved <= max) {
    const on = r.filter((x) => (x.spirit_saved || 0) > 0).map((x) => x.skill);
    el.textContent = 'Your Spirit buffs cost ' + saved + ' of ' + max + ' Spirit, so they all fit: ' + on.join(', ') + '. ' + (max - saved) + ' Spirit is spare' + (drop.length ? ', and ' + drop.join(', ') + ' stays off' : '') + '.';
    return;
  }
  if (rec > max) { el.textContent = 'Your max Spirit is ' + max + ', but even the recommended set costs ' + rec + '. Something has to come off: press Analyse to re-plan the buffs for ' + max + ' Spirit.'; return; }
  el.textContent = 'PoB cannot tell which Spirit buffs you have on, so if every one were on at once they would cost ' + saved + ' of ' + max + ' Spirit. A set that fits together is ' + use.join(', ') + ' (' + rec + ')' + (drop.length ? ', with ' + drop.join(', ') + ' left off' : '') + '.';
});

dash.draw('chk_body', (tb) => {
  const r = rowsOf('c_checks');
  tb.replaceChildren();
  if (!r) return;
  const label = { ok: 'OK', warn: 'Watch', info: 'Info', bad: 'Fix' };
  r.forEach((d) => {
    const tr = make('tr');
    const s = make('td'); s.append(make('span', 'pg-st pg-st-' + d.status, label[d.status] || d.status)); tr.append(s);
    tr.append(make('td', 'pg-strong', d.check));
    const u = d.unit || '';
    tr.append(make('td', 'pg-num', d.value == null ? '—' : fmtInt(d.value) + u));
    tr.append(make('td', 'pg-num', d.target == null ? '—' : fmtInt(d.target) + u));
    tr.append(make('td', 'pg-detail', d.note));
    tb.append(tr);
  });
});

dash.draw('tree_body', (tb) => {
  const r = rowsOf('c_tree');
  tb.replaceChildren();
  if (!r) return;
  let setIx = 0;
  r.forEach((d) => {
    const tr = make('tr');
    const lab = make('td', 'pg-strong');
    const dotKey = d.kind === 'core' ? 'core' : d.kind === 'set' ? 'set' + (++setIx) : '';
    if (dotKey) lab.append(make('i', 'tm-dot tm-d-' + dotKey));
    lab.append(d.label);
    tr.append(lab);
    tr.append(make('td', 'pg-num', fmtInt(d.points)));
    tr.append(make('td', null, d.mastery || '—'));
    tr.append(make('td', 'pg-detail', d.note || ''));
    tb.append(tr);
  });
});

function barRows(box, items, opts) {
  box.replaceChildren();
  const tip = make('div', 'pg-tip'); tip.hidden = true; tip.setAttribute('role', 'tooltip');
  const show = (line, text) => {
    tip.textContent = text; tip.hidden = false;
    const top = line.offsetTop + line.offsetHeight + 4;
    tip.style.top = top + 'px';
  };
  const hide = () => { tip.hidden = true; };
  items.forEach((it) => {
    const line = make('div', 'pg-row'); line.tabIndex = 0;
    line.append(make('div', 'pg-rl', it.label));
    const track = make('div', 'pg-track'); const fill = make('div', 'pg-fill');
    fill.style.width = Math.max(1, (it.value / opts.max) * 100) + '%';
    fill.style.background = it.color;
    track.append(fill); line.append(track);
    const val = make('div', 'pg-rv');
    const main = make('span', null, fmtInt(it.value));
    main.dataset.source = opts.source; main.dataset.field = opts.field; main.dataset.where = it.where;
    val.append(main);
    if (it.extra) val.append(it.extra);
    line.append(val);
    line.addEventListener('mouseenter', () => show(line, it.tip));
    line.addEventListener('focus', () => show(line, it.tip));
    line.addEventListener('mouseleave', hide);
    line.addEventListener('blur', hide);
    box.append(line);
  });
  box.append(tip);
}

dash.draw('ladder_bars', (box) => {
  const r = rowsOf('c_ladder'), st = rowsOf('steps');
  if (!r || !st) { box.replaceChildren(make('span', 'pg-err', 'The DPS ladder did not load.')); return; }
  const max = d3.max(r, (d) => d.dps_map);
  const items = r.map((d, i) => {
    const delta = st.find((s) => s.step === d.step);
    let extra = null;
    if (delta && delta.delta_pct != null) {
      extra = make('small', null, signPct(delta.delta_pct));
      extra.dataset.source = 'steps'; extra.dataset.field = 'delta_pct'; extra.dataset.where = 'step=' + d.step;
    }
    return {
      label: d.label, value: d.dps_map, where: 'step=' + d.step, extra,
      color: d.step === 0 ? '#5b6673' : '#10b981',
      tip: isAdded()
        ? d.label + ': ' + fmtInt(d.dps_map) + ' sustainable DPS' + (d.ehp != null ? ', ' + fmtInt(d.ehp) + ' EHP' : '') + '. ' + d.note + ' Cost: ' + d.cost + '.'
        : d.label + ': ' + fmtInt(d.dps_map) + ' mapping, ' + fmtInt(d.dps_boss) + ' on a Pinnacle boss. ' + d.note + ' Cost: ' + d.cost + '.'
    };
  });
  barRows(box, items, { max, source: 'c_ladder', field: 'dps_map' });
});

dash.draw('def_bars', (box) => {
  const r = rowsOf('c_defence');
  if (!r) { box.replaceChildren(make('span', 'pg-err', 'The defence numbers did not load.')); return; }
  const max = d3.max(r, (d) => d.max_map);
  const min = d3.min(r, (d) => d.max_map);
  const items = r.map((d) => ({
    label: d.type, value: d.max_map, where: 'type=' + d.type,
    color: d.max_map === min ? '#e0584f' : '#5aa7e8',
    tip: (isAdded() ? d.type + ': ' + fmtInt(d.max_map) + ' in the sustainable Pinnacle setup.' : d.type + ': ' + fmtInt(d.max_map) + ' in the mapping setup, ' + fmtInt(d.max_boss) + ' against a Pinnacle boss.') + (d.max_map === min ? ' This is your shortest bar.' : '')
  }));
  barRows(box, items, { max, source: 'c_defence', field: 'max_map' });
});

/* Paste-a-code check: runs in the reader's browser, nothing is saved or sent. */
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h = ((h ^ s.charCodeAt(i)) >>> 0); h = Math.imul(h, 16777619) >>> 0; }
  return ('00000000' + h.toString(16)).slice(-8);
}
async function decodeBuild(text) {
  const t = text.trim();
  if (t.startsWith('<')) return t;
  if (/^https?:\/\//.test(t)) throw new Error('That is a link. This page cannot open links, paste the code itself (Import/Export, Generate in PoB).');
  const b64 = t.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return await new Response(stream).text();
}

/* ===== src/characters.js ===== */
// ---------- Characters: roster, upload box, views
/* Characters are personal: each person's list lives in their own space (data/users/<id>/dashboard/characters: a collection path needs an odd number of parts), so nobody
   sees anyone else's. STORE_PATH is filled in once the signed-in id is known; writes wait for it. */
/* true for the dashboard's owner and editors. Before the check has answered: false, or with whenUnknown true, true. */
function ownerView(whenUnknown) { try { return setupLoaded ? setupEdit === true : !!whenUnknown; } catch (e) { return !!whenUnknown; } }
let STORE_PATH = 'data/users/me/dashboard/characters';
const storeReady = (async () => { try { const u = await claude.use('user'); if (u && u.id) STORE_PATH = 'data/users/' + (await u.id()) + '/dashboard/characters'; } catch (e) { /* stays on the store's own "me" path */ } })();
async function storePath() { await storeReady; return STORE_PATH; }
let VIEW = 'home', basicId = null, removeArm = null;
const profileCache = {};
// Pressing Analyse saves the request and opens a new Claude chat with the message already written, so it only needs sending.
const DASH_URL = 'https://claude.ai/artifact/Fa3Bx4ezu4ntCkEJmwDQeB';
/* The message works on anyone's Claude: the analysis guide and its scripts are stored in this dashboard
   (data/team/analysis_kit), so nobody has to install a skill, and an update to the guide reaches everyone at once. */
function analyseText(id, name) {
  return 'Analyse ' + (name || 'this character') + ' (id ' + id + ') in my PoE2 characters dashboard (' + DASH_URL + '). ' +
    'Follow the analysis guide stored in that dashboard: read the document data/team/analysis_kit, write its files to a folder and follow its SKILL.md.';
}
function chatUrl(id, name) { return 'https://claude.ai/new?q=' + encodeURIComponent(analyseText(id, name)); }
let lastChat = null;
/* Call straight from the click, before any await, or the browser may block the new tab. */
function openChat(id, name) {
  lastChat = chatUrl(id, name);
  try { navigator.clipboard.writeText(analyseText(id, name)).catch(() => {}); } catch (e) { /* copy is optional */ }
  let w = null;
  try { w = window.open(lastChat, '_blank', 'noopener'); } catch (e) { w = null; }
  return !!w;
}
function chatLink(label) {
  const a = make('a', 'nj-chatlink', label || 'Open the chat');
  a.href = lastChat || 'https://claude.ai/new'; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
/* People the dashboard is shared with can look but not save, and a Claude chat on their own account cannot write to
   someone else's dashboard either. So for them Analyse and Update code do not open a chat: they build a request,
   with the build code in it, for the owner to add and analyse. setupEdit comes from the Setup checklist's check. */
function viewOnly() { return false; } // everyone saves their own characters; a refused write still falls back to asking the owner
function deniedErr(e) {
  const m = (String((e && e.code) || '') + ' ' + String((e && e.message) || e || '')).toLowerCase();
  if (/permission|denied|forbidden|not allowed|unauthori|refused|403|read.?only|editor|insufficient/.test(m)) return true;
  // a viewer's write is answered as if the document did not exist
  return setupEdit !== true && /not.?found|404/.test(m);
}
function ownerAsk(req) {
  const nm = req.name ? '\u201c' + req.name + '\u201d' : 'my character';
  return (req.isNew ? 'Please add ' + nm + ' to your PoE2 characters dashboard and press Analyse on it.'
    : 'Please update ' + nm + ' in your PoE2 characters dashboard with this code and press Analyse.')
    + (req.note ? ' ' + req.note : '') + '\n\nPath of Building code:\n' + req.code;
}
/* Built inside a drawing. req = {name, code, isNew, note}; copied = null (not pressed), true or false. */
function ownerBox(req) {
  const box = make('span', 'nj-owner');
  box.append(make('span', 'nj-owner-p', 'Only the owner of this dashboard can save to it. You can look at everything, but a code or an analysis from you can\u2019t be saved here, and a Claude chat on your own account can\u2019t write to someone else\u2019s dashboard, so starting the analysis yourself would not fill this page in.'));
  if (!req.code) { box.append(make('span', 'nj-owner-p', 'Send the owner your Path of Building code (Import/Export Build, then Generate): they can add it and press Analyse.')); return box; }
  box.append(make('span', 'nj-owner-p', 'Send the owner this request instead. Your build code is in it, so they can add it and press Analyse, and the results show here for you too.'));
  const b = make('button', 'pg-btn', req.copied ? 'Copied' : 'Copy the request'); b.type = 'button';
  b.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(ownerAsk(req)); ok = true; } catch (e) { ok = false; }
    req.copied = ok; req.showText = !ok; req.redraw && req.redraw();
  });
  const show = make('button', 'pg-btn', req.showText ? 'Hide the text' : 'Show the text'); show.type = 'button';
  show.addEventListener('click', () => { req.showText = !req.showText; req.redraw && req.redraw(); });
  const row = make('span', 'nj-owner-btns'); row.append(b, show); box.append(row);
  if (req.copied === true) box.append(make('span', 'nj-owner-p pg-good', 'Copied. Paste it in a message to the owner.'));
  if (req.copied === false) box.append(make('span', 'nj-owner-p', 'Copying isn\u2019t allowed here, so select the text below and copy it yourself.'));
  if (req.showText) { const t = make('textarea', 'nj-owner-text'); t.readOnly = true; t.rows = 4; t.value = ownerAsk(req); t.setAttribute('aria-label', 'Request for the dashboard owner'); box.append(t); }
  return box;
}
let ownerReqUp = null, ownerReqCode = null, ownerReqBasic = null;

/* Built inside a drawing: what happens after Analyse is pressed. */
function analyseAsk() {
  const wrap = make('div', 'nj-ask');
  wrap.append(make('p', 'pg-note', 'A chat with Claude opened with the request already written: send it, and Claude runs the build through Path of Building and every poe2brain module. It takes about 10 minutes, and this page fills in by itself.'));
  wrap.append(chatLink('Open the chat again'));
  return wrap;
}

function showView(v) {
  if (v === 'char' && !activeChar() && !ownerView(true)) v = 'home';  // the Duelist page is the owner's
  VIEW = v;
  removeArm = null;
  document.querySelectorAll('.nj-view').forEach((e) => { const on = e.dataset.view === v; e.classList.toggle('on', on); e.hidden = !on; });
  const pg = document.querySelector('.pg');
  if (pg && pg.scrollIntoView) pg.scrollIntoView({ block: 'start' });
  applyTheme();
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.go)));

dash.calc('roster', {
  inputs: ['run', 'ladder', 'uploads', 'maindoc'],
  title: 'Characters on the home page',
  description: 'The analysed character from the saved Path of Building file, then each character added with the upload box.',
  fn: (run, ladder, uploads, maindoc) => {
    const out = [];
    const m = (maindoc && maindoc[0]) || {}, ma = asObj(m.analysis) || {};
    if (run.length && ownerView()) {  // the Duelist is the owner's character: nobody else sees it
      const r = run[0], p = String(r.class_line).split(' \u00b7 ');
      const s0 = ladder.find((x) => x.step === 0);
      const mk = (ma.detail && ma.detail.kpis) || null;
      out.push({
        id: 'main', name: m.name || 'Eviscerate Duelist', cls: m.cls || p[0], asc: m.asc || p[1], level: m.level || Number(String(p[2] || '').replace(/\D/g, '')) || null,
        main_skill: m.main_skill || p[3], league: mk ? '' : r.league, headline: ma.headline || '', status: 'Full dashboard', dps_map: mk ? mk.sheet_dps : (s0 ? s0.dps_map : null), dps_boss: mk ? mk.sustainable_dps : (s0 ? s0.dps_boss : null),
        ehp: mk ? mk.ehp : r.ehp, life: mk ? mk.life : r.life, when: mk ? (ma.done_at || r.snapshot_at) : r.snapshot_at, code_at: m.code_at || null, analysed_at: ma.done_at || r.snapshot_at,
        requested: ma.status === 'requested', running: ma.status === 'running', progress: ma.progress || null,
        changed: (({ code, config }) => code || config)(changedSince(m, ma, ma.done_at || r.snapshot_at))
      });
    }
    charRows(uploads).slice().sort((a, b) => String(a.added_at).localeCompare(String(b.added_at))).forEach((u) => {
      const k = (u.analysis && u.analysis.detail && u.analysis.detail.kpis) || {};
      const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
      out.push({
        id: u.id, name: u.name, cls: u.cls, asc: u.asc, level: u.level, main_skill: u.main_skill, league: '', status: (u.analysis && u.analysis.status === 'requested') ? 'Analysis requested' : (u.analysis && Array.isArray(u.analysis.findings)) ? 'Analysed' : 'Basic details', headline: (u.analysis && u.analysis.headline) || '',
        dps_map: null, dps_boss: null, sus_dps: num(k.sustainable_dps), ehp: num(k.ehp), life: num(k.life), when: u.added_at,
        has_detail: !!(u.analysis && u.analysis.detail && u.analysis.detail.kpis),
        code_at: u.code_at || u.added_at, analysed_at: (u.analysis && u.analysis.done_at) || null, requested: !!(u.analysis && u.analysis.status === 'requested'), running: !!(u.analysis && u.analysis.status === 'running'), progress: (u.analysis && u.analysis.progress) || null,
        changed: (({ code, config }) => code || config)(changedSince(u, u.analysis || {}, u.analysis && u.analysis.done_at))
      });
    });
    return out;
  }
});
dash.calc('roster_count', {
  inputs: ['roster'],
  title: 'Number of characters',
  description: 'How many characters are on the home page.',
  fn: (roster) => [{ n: roster.length }]
});

// ----- reading a Path of Building build in the browser
function parseItem(text) {
  const lines = String(text).split('\n').map((s) => s.trim()).filter(Boolean);
  const rar = ((/^Rarity:\s*(\w+)/i.exec(lines[0] || '') || [])[1] || 'NORMAL').toUpperCase();
  const rarity = { UNIQUE: 'unique', RARE: 'rare', MAGIC: 'magic' }[rar] || 'normal';
  const name = lines[1] || '';
  let i = 2, base = '';
  if (rarity === 'rare' || rarity === 'unique') { base = lines[2] || ''; i = 3; }
  const mods = [];
  let after = false, corrupted = false;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^Implicits:\s*\d+/.test(l)) { after = true; continue; }
    if (!after) continue;
    if (/^Corrupted$/i.test(l)) { corrupted = true; continue; }
    if (/^(Mirrored|Unidentified|Split)$/i.test(l)) continue;
    const clean = l.replace(/\{[^}]*\}/g, '').trim();
    if (clean) mods.push(clean);
  }
  return { rarity, name, base, mods: mods.slice(0, 16), corrupted };
}
function parseProfile(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('That is not a valid Path of Building build.');
  const build = doc.querySelector('Build');
  if (!build) throw new Error('No build found in that code.');
  const P = { cls: build.getAttribute('className') || '', asc: build.getAttribute('ascendClassName') || '', level: parseInt(build.getAttribute('level'), 10) || null, items: {}, groups: [], nodes: 0, mainSkill: '', config: {}, gemNames: [] };
  const cfgEl = doc.querySelector('Config');
  if (cfgEl) {
    const sets = Array.from(cfgEl.querySelectorAll(':scope > ConfigSet'));
    const cs = sets.find((s) => s.getAttribute('id') === cfgEl.getAttribute('activeConfigSet')) || sets[0] || cfgEl;
    cs.querySelectorAll(':scope > Input').forEach((i) => {
      const n = i.getAttribute('name'); if (!n) return;
      const to = /^quest/.test(n) ? (P.quests = P.quests || {}) : P.config; // quest rewards are kept apart, for the Config tab only
      if (i.hasAttribute('boolean')) to[n] = i.getAttribute('boolean') === 'true';
      else if (i.hasAttribute('number')) to[n] = Number(i.getAttribute('number'));
      else if (i.hasAttribute('string')) to[n] = i.getAttribute('string');
    });
  }
  doc.querySelectorAll('Gem').forEach((g) => { const n = (g.getAttribute('nameSpec') || '').toLowerCase(); if (n && P.gemNames.indexOf(n) < 0) P.gemNames.push(n); });
  const tree = doc.querySelector('Tree');
  const specs = tree ? Array.from(tree.querySelectorAll(':scope > Spec')) : [];
  const spec = specs[(parseInt(tree && tree.getAttribute('activeSpec'), 10) || 1) - 1] || specs[0];
  if (spec) P.nodes = (spec.getAttribute('nodes') || '').split(',').filter(Boolean).length;
  const itemsEl = doc.querySelector('Items');
  if (itemsEl) {
    const text = {};
    itemsEl.querySelectorAll(':scope > Item').forEach((it) => { text[it.getAttribute('id')] = it.textContent; });
    const sets = Array.from(itemsEl.querySelectorAll(':scope > ItemSet'));
    const active = sets.find((s) => s.getAttribute('id') === itemsEl.getAttribute('activeItemSet')) || sets[0];
    if (active) active.querySelectorAll(':scope > Slot').forEach((s) => {
      const id = s.getAttribute('itemId');
      if (id && id !== '0' && text[id] != null) P.items[s.getAttribute('name')] = parseItem(text[id]);
    });
  }
  const skills = doc.querySelector('Skills');
  if (skills) {
    const sets = Array.from(skills.querySelectorAll(':scope > SkillSet'));
    const active = sets.find((s) => s.getAttribute('id') === skills.getAttribute('activeSkillSet')) || sets[0] || skills;
    const mainIdx = (parseInt(build.getAttribute('mainSocketGroup'), 10) || 1) - 1;
    let mainGroup = null;
    Array.from(active.querySelectorAll(':scope > Skill')).forEach((s, idx) => {
      const gems = Array.from(s.querySelectorAll(':scope > Gem')).map((g) => ({
        name: g.getAttribute('nameSpec') || '', level: parseInt(g.getAttribute('level'), 10) || 0, quality: parseInt(g.getAttribute('quality'), 10) || 0,
        support: /support/i.test(g.getAttribute('skillId') || '') || /SupportGem/.test(g.getAttribute('gemId') || '')
      })).filter((g) => g.name);
      if (!gems.length) return;
      const act = gems.filter((g) => !g.support);
      const grp = { label: s.getAttribute('label') || (act[0] && act[0].name) || gems[0].name, active: act, supports: gems.filter((g) => g.support), main: idx === mainIdx };
      P.groups.push(grp);
      if (idx === mainIdx) mainGroup = grp;
    });
    // PoB's selected group, unless it has no supports (often an ascendancy skill): then the most supported group
    let mg = mainGroup && mainGroup.supports.length ? mainGroup : null;
    if (!mg) P.groups.forEach((g) => { if (g.active.length && (!mg || g.supports.length > mg.supports.length)) mg = g; });
    if (!mg) mg = P.groups[0];
    P.groups.forEach((g) => { g.main = false; });
    if (mg) { mg.main = true; P.mainSkill = (mg.active[0] && mg.active[0].name) || mg.label; }
  }
  return P;
}
function defaultName(P) { return [P.mainSkill, P.cls || P.asc].filter(Boolean).join(' ') || 'New character'; }
async function encodeBuild(xml) {
  const stream = new Blob([new TextEncoder().encode(xml)]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_');
}

// ----- Add a character: a three-step guide (copy the build, check it, analyse)
const upEl = (id) => document.querySelector('#' + id);
// UP is the guide's state. step: 1 copy, 2 check, 3 saved. P: the build as read; code: it re-encoded; dup: a saved character with the same code.
let UP = { step: 1 };
let upTimer = null;
function upGo(step) {
  UP.step = step;
  document.querySelectorAll('[data-obpane]').forEach((p) => { p.hidden = Number(p.dataset.obpane) !== step; });
  document.querySelectorAll('[data-obstep]').forEach((li) => {
    const n = Number(li.dataset.obstep);
    li.classList.toggle('on', n === step); li.classList.toggle('done', n < step);
    if (n === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  ['up_msg', 'upload_preview', 'up_save_msg', 'up_done'].forEach((n) => dash.draw(n));
  const first = step === 1 ? upEl('up-code') : step === 2 ? upEl('up-name') : null;
  if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ } }, 0);
}
function upReset() {
  UP = { step: 1 };
  const ta = upEl('up-code'); if (ta) ta.value = '';
  const nm = upEl('up-name'); if (nm) nm.value = '';
  const fi = upEl('up-file'); if (fi) fi.value = '';
  upGo(1);
}
function openAdd() {
  const panel = upEl('add-panel');
  if (!panel) return;
  if (UP.step === 3) upReset(); else upGo(UP.step);
  panel.hidden = false;
  document.querySelectorAll('#add-toggle').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  panel.scrollIntoView({ block: 'nearest' });
}
function closeAdd() {
  const panel = upEl('add-panel');
  if (panel) panel.hidden = true;
  document.querySelectorAll('#add-toggle').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (UP.step === 3) upReset();
}
// A build counts as already saved when its build XML matches a saved character's, however the code was compressed.
const XML_HASH = new Map();
async function findDup(xml, code) {
  const h = fnv(xml.trim());
  for (const r of charRows(rowsOf('uploads')) || []) {
    if (!r.code) continue;
    if (r.code === code) return r;
    if (!XML_HASH.has(r.code)) { try { XML_HASH.set(r.code, fnv((await decodeBuild(r.code)).trim())); } catch (e) { XML_HASH.set(r.code, null); } }
    if (XML_HASH.get(r.code) === h) return r;
  }
  return null;
}
const UP_HELP = 'In Path of Building press Import/Export Build, then Generate, then Copy, and paste the whole code here.';
async function upRead(text) {
  const txt = String(text || '').trim();
  if (!txt) { UP = { step: 1, err: 'Paste the code first, or choose a saved build file.' }; upGo(1); return; }
  UP = { step: 1, busy: true }; dash.draw('up_msg');
  try {
    let xml;
    try { xml = await decodeBuild(txt); } catch (e) { throw new Error(/link/.test(String(e && e.message)) ? e.message : 'That doesn\u2019t look like a Path of Building code. ' + UP_HELP); }
    const P = parseProfile(xml);
    const code = await encodeBuild(xml);
    if (code.length > 200000) throw new Error('That build is too large to save.');
    const dup = await findDup(xml, code);
    UP = { step: 2, xml, P, code, dup };
    const nm = upEl('up-name'); if (nm) nm.value = defaultName(P).slice(0, 60);
    upGo(2);
  } catch (e) {
    UP = { step: 1, err: (e && e.message) || 'Could not read that.' };
    upGo(1);
  }
}
document.querySelectorAll('#add-toggle').forEach((btn) => btn.addEventListener('click', () => { const p = upEl('add-panel'); if (p && !p.hidden) closeAdd(); else openAdd(); }));
document.querySelectorAll('#up-cancel').forEach((btn) => btn.addEventListener('click', closeAdd));
document.querySelectorAll('#up-back').forEach((btn) => btn.addEventListener('click', () => { UP = { step: 1 }; upGo(1); }));
document.querySelectorAll('#up-read').forEach((btn) => btn.addEventListener('click', () => { const ta = upEl('up-code'); upRead(ta ? ta.value : ''); }));
document.querySelectorAll('#up-code').forEach((ta) => {
  // read as soon as a code is pasted, or shortly after typing stops
  ta.addEventListener('paste', () => { clearTimeout(upTimer); upTimer = setTimeout(() => upRead(ta.value), 50); });
  ta.addEventListener('input', () => { clearTimeout(upTimer); if (ta.value.trim().length > 200) upTimer = setTimeout(() => upRead(ta.value), 700); });
});
document.querySelectorAll('#up-file').forEach((inp) => {
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    if (f.size > 2000000) { UP = { step: 1, err: 'That file is too big to be a build.' }; upGo(1); return; }
    let t = '';
    try { t = await f.text(); } catch (e) { UP = { step: 1, err: 'Could not open that file.' }; upGo(1); return; }
    upRead(t);
  });
});
document.querySelectorAll('#up-save').forEach((btn) => btn.addEventListener('click', async () => {
  if (UP.step !== 2 || !UP.P || UP.dup) return;
  const askOwner = () => { const nm = upEl('up-name'); ownerReqUp = { name: ((nm && nm.value.trim()) || defaultName(UP.P)).slice(0, 60), code: UP.code, isNew: true, redraw: () => dash.draw('up_save_msg') }; UP.saving = false; UP.saveErr = ''; dash.draw('up_save_msg'); };
  if (viewOnly()) { askOwner(); return; }
  ownerReqUp = null;
  btn.disabled = true; UP.saveErr = ''; UP.saving = true; dash.draw('up_save_msg');
  try {
    const db = await claude.use('db');
    if (!db) throw new Error('Saving is not available in this view.');
    const P = UP.P, nm = upEl('up-name');
    const name = ((nm && nm.value.trim()) || defaultName(P)).slice(0, 60);
    const ref = await db.collection(await storePath()).add({ name, cls: P.cls, asc: P.asc, level: P.level, main_skill: P.mainSkill, items: Object.keys(P.items).length, groups: P.groups.length, code: UP.code, added_at: new Date().toISOString() });
    const id = ref && (ref.id || String(ref.path || '').split('/').pop());
    UP = { step: 3, id, name, P };
    btn.disabled = false;
    upGo(3);
    return;
  } catch (e) {
    UP.saving = false; UP.saveErr = 'Not saved: ' + ((e && e.message) || 'unknown error');
    if (deniedErr(e)) { setupEdit = false; btn.disabled = false; askOwner(); return; }
  }
  btn.disabled = false;
  dash.draw('up_save_msg');
}));

dash.draw('up_msg', (el) => {
  el.classList.toggle('pg-bad', !!UP.err);
  el.textContent = UP.busy ? 'Reading the build\u2026' : UP.err || '';
});
dash.draw('upload_preview', (box) => {
  box.replaceChildren();
  if (UP.step !== 2 || !UP.P) return;
  const P = UP.P;
  const card = make('div', 'nj-prev ob-card');
  const top = make('div', 'ob-ctop');
  const ic = make('div', 'nj-cicon'); ic.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
  const idb = make('div');
  idb.append(make('div', 'nj-pname', defaultName(P)), make('div', 'nj-psub', ['Level ' + (P.level || '?'), P.asc || P.cls].filter(Boolean).join(' ')));
  top.append(ic, idb);
  card.append(top);
  const facts = make('dl', 'ob-facts');
  [['Main skill', P.mainSkill || 'None set'], ['Gear', Object.keys(P.items).length + ' pieces'], ['Gem groups', String(P.groups.length)], ['Passive points', String(P.nodes || 0)]].forEach(([k, v]) => {
    const d = make('div'); d.append(make('dt', null, k), make('dd', null, v)); facts.append(d);
  });
  card.append(facts);
  box.append(card);
  const warn = [];
  if (UP.dup) warn.push(['pg-bad', 'This build is already on your list as \u201c' + UP.dup.name + '\u201d, so it can\u2019t be saved twice.']);
  if (!P.cls) warn.push(['ob-warn', 'No class found. Check this is the build you meant to copy.']);
  if (!Object.keys(P.items).length) warn.push(['ob-warn', 'No gear found. If the build has gear in PoB, copy the code again after the gear loads.']);
  if (!P.groups.length) warn.push(['ob-warn', 'No skill gems found. The analysis needs at least the main skill.']);
  else if (!P.mainSkill) warn.push(['ob-warn', 'No main skill is set, so the name falls back to the class. Set one in PoB for a clearer analysis.']);
  if (warn.length) { const ul = make('ul', 'ob-warns'); warn.forEach(([c, t]) => ul.append(make('li', c, t))); box.append(ul); }
  if (UP.dup) {
    const go = make('button', 'pg-btn', 'Open \u201c' + UP.dup.name + '\u201d');
    go.type = 'button';
    const dupId = UP.dup.id;
    go.addEventListener('click', () => { closeAdd(); openSaved(dupId); });
    box.append(go);
  }
  document.querySelectorAll('#up-save').forEach((b) => { b.disabled = !!UP.dup; });
});
dash.draw('up_save_msg', (el) => {
  el.classList.toggle('pg-bad', !!UP.saveErr);
  el.textContent = UP.saving ? 'Saving\u2026' : UP.saveErr || '';
  if (ownerReqUp && UP.step === 2 && UP.code === ownerReqUp.code) el.append(ownerBox(ownerReqUp));
});
// open a saved character: the full view once it has an analysis, its basic page until then
function openSaved(id) {
  const c = (rowsOf('roster') || []).find((x) => x.id === id);
  if (c && c.has_detail) { openChar(id); return; }
  setChar(null); basicId = id; dash.draw('basic_view'); showView('basic');
}
dash.draw('up_done', (box) => {
  box.replaceChildren();
  if (UP.step !== 3) return;
  const head = make('p', 'ob-done');
  head.append(make('span', 'ob-tick', '\u2713'), make('b', null, UP.name), ' is on your list. Its gear, gems and passives show on its page now.');
  box.append(head);
  const btns = make('div', 'pg-btns');
  if (UP.id) {
    const a = make('a', 'nj-btn', UP.started ? 'Open the chat again' : 'Analyse in a Claude chat');
    a.href = chatUrl(UP.id, UP.name); a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.addEventListener('click', async () => {
      try { navigator.clipboard.writeText(analyseText(UP.id, UP.name)).catch(() => {}); } catch (e) { /* copy is optional */ }
      if (UP.started) return;
      UP.started = true; dash.draw('up_done');
      try {
        const db = await claude.use('db');
        if (db) await db.doc((await storePath()) + '/' + UP.id).update({ analysis: { status: 'requested', requested_at: new Date().toISOString(), last_error: null } });
      } catch (e) { /* the chat still opened; Analyse on its page marks it too */ }
    });
    btns.append(a);
  }
  const open = make('button', 'pg-btn', 'Open its page');
  open.type = 'button';
  open.addEventListener('click', () => { const id = UP.id; closeAdd(); if (id) openSaved(id); });
  const more = make('button', 'pg-btn', 'Add another');
  more.type = 'button';
  more.addEventListener('click', upReset);
  btns.append(open, more);
  box.append(btns);
  if (UP.started) box.append(make('p', 'pg-note', 'Send the message in the chat that opened (it is copied too). Its card on your list shows progress, and its full dashboard fills in by itself in about 10 minutes.'));
});

// ----- the home page
function buildHome(box) {
  const r = rowsOf('roster');
  box.replaceChildren();
  if (!r) { box.append(make('span', 'pg-note', 'Loading characters\u2026')); return; }
  r.forEach((c) => {
    const full = c.status === 'Full dashboard';
    const card = make('button', 'nj-char' + (full ? ' nj-full' : ''));
    card.type = 'button';
    card.setAttribute('aria-label', 'Open ' + c.name);
    const top = make('div', 'nj-ctop');
    const ic = make('div', 'nj-cicon'); ic.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
    const id = make('div', 'nj-cid');
    id.append(make('div', 'nj-cname', c.name), make('div', 'nj-csub', ['Level ' + (c.level || '?'), c.asc || c.cls].filter(Boolean).join(' ')));
    top.append(ic, id, make('span', 'nj-cchip ' + (full || c.status === 'Analysed' ? 'nj-cchip-on' : ''), full ? 'Analysed' : c.status));
    card.append(top);
    const meta = [c.main_skill ? 'Main skill: ' + c.main_skill : '', c.league].filter(Boolean).join(' \u00b7 ');
    if (meta) card.append(make('div', 'nj-cmeta', meta));
    const hasNums = c.status === 'Analysed' && (c.sus_dps != null || c.ehp != null || c.life != null);
    if (full || hasNums) {
      const st = make('div', 'nj-cstats');
      const bossFirst = !full || c.dps_boss != null; // the same sustainable boss number the character's Overview leads with
      [[bossFirst ? 'Boss DPS' : 'Mapping DPS', !full ? c.sus_dps : bossFirst ? c.dps_boss : c.dps_map], ['EHP', c.ehp], ['Life', c.life]].forEach(([k, v]) => {
        const cell = make('div', 'nj-cs'); if (k === 'Boss DPS') cell.title = 'Sustainable damage per second in a Pinnacle boss fight, from the analysis';
        // a million or more does not fit the card's small box: show 1.83M, with the exact figure on hover
        const big = v != null && Math.abs(v) >= 1e6;
        const num = make('b', null, v != null ? (big ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)) : '\u2014');
        if (big) num.title = fmtInt(v);
        cell.append(num, make('i', null, k)); st.append(cell);
      });
      card.append(st);
    }
    if (full && c.headline) card.append(make('div', 'nj-cnote', c.headline));
    if (!full) {
      card.append(make('div', 'nj-cnote', c.status === 'Analysed' ? (c.headline || 'Analysed. Open it for the findings.') : c.status === 'Analysis requested' ? 'Waiting for the analysis message to be sent in a Claude chat.' : 'Gear, gems and passives from the file. Open it and press Analyse for damage, defence and upgrade advice.'));
    }
    const foot = make('div', 'nj-cfoot', 'Code updated ' + (c.code_at ? ageText(c.code_at) : 'never') + ' \u00b7 Analysed ' + (c.analysed_at ? ageText(c.analysed_at) : 'not yet'));
    if (c.running) foot.append(' ', chip('Analysing', 'pg-c-check'));
    else if (c.requested) foot.append(' ', chip('Analysis requested', 'pg-c-check'));
    else if (c.changed) foot.append(' ', chip('Changed since analysis', 'pg-c-check'));
    card.append(foot);
    if (c.running || c.requested) { const slot = make('div', 'nj-progslot'); slot.dataset.cid = c.id; slot.append(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); card.append(slot); }
    card.addEventListener('click', () => {
      if (full) { openChar(null); }
      else if (c.has_detail) { openChar(c.id); }
      else { setChar(null); basicId = c.id; dash.draw('basic_view'); showView('basic'); }
    });
    const wrap = make('div', 'nj-cwrap');
    const own = charSet(c.id).accent;
    if (own) setAccentVars(wrap, own);
    wrap.append(card);
    if (full || c.has_detail) {
      const gear = make('button', 'nj-cgear');
      gear.type = 'button';
      gear.title = 'Settings for ' + c.name;
      gear.setAttribute('aria-label', 'Settings for ' + c.name);
      gear.innerHTML = '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/><circle cx="12" cy="12" r="6.4"/></svg>';
      gear.addEventListener('click', () => { const id = full ? null : c.id; rememberChar(id); setChar(id); selectTab('settings'); showView('char'); });
      wrap.append(gear);
    }
    box.append(wrap);
  });
  const add = make('button', 'nj-char nj-addcard');
  add.type = 'button';
  const first = !r.some((c) => c.id !== 'main');
  add.append(make('span', 'nj-plus', '+'), make('span', null, first ? 'Add your first character' : 'Add a character'));
  if (first) add.append(make('span', 'nj-addhint', 'Paste a Path of Building code. About a minute, then Claude can analyse it.'));
  add.addEventListener('click', openAdd);
  box.append(add);
}
function tickHome(box) {
  if (VIEW !== 'home') return;
  const slots = box.querySelectorAll('.nj-progslot');
  if (!slots.length) return;
  const rows = rowsOf('roster') || [];
  slots.forEach((slot) => { const c = rows.find((x) => x.id === slot.dataset.cid); if (c && (c.running || c.requested)) slot.replaceChildren(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); });
}
dash.draw('home_cards', {
  mount: () => ({ t: setInterval(() => document.querySelectorAll('[data-draw="home_cards"]').forEach(tickHome), 1000) }),
  update: (box) => buildHome(box),
  unmount: (box, m) => { if (m) clearInterval(m.t); },
});

// ----- the basic view of an uploaded character
const SLOTMAP = { 'Helmet': 'Helmet', 'Body Armour': 'Body armour', 'Gloves': 'Gloves', 'Boots': 'Boots', 'Belt': 'Belt', 'Amulet': 'Amulet', 'Ring 1': 'Ring 1', 'Ring 2': 'Ring 2', 'Flask 1': 'flask0', 'Flask 2': 'flask1', 'Charm 1': 'charm0', 'Charm 2': 'charm1', 'Charm 3': 'charm2', 'Weapon 1': 'w1', 'Weapon 2': 'w2', 'Weapon 1 Swap': 'w1s', 'Weapon 2 Swap': 'w2s', 'Weapon 1 Set 3': 'w1t', 'Weapon 2 Set 3': 'w2t' };
const HANDS_UP = { 1: ['w1', 'w2'], 2: ['w1s', 'w2s'], 3: ['w1t', 'w2t'] };
const ICON_BY = { 'Helmet': 'helm', 'Body armour': 'body', 'Gloves': 'gloves', 'Boots': 'boots', 'Belt': 'belt', 'Amulet': 'amulet', 'Ring 1': 'ring', 'Ring 2': 'ring' };
function itemsFromProfile(P) {
  const out = {};
  let ji = 0;
  Object.keys(P.items).forEach((slot) => {
    const it = P.items[slot];
    let key = SLOTMAP[slot], icon;
    if (!key && /^Jewel/i.test(slot)) { key = 'jewel' + (ji++); icon = 'jewel'; }
    if (!key) return;
    if (key.startsWith('charm')) icon = ['charmA', 'charmB', 'charmC'][Number(key.slice(5)) % 3];
    else if (key.startsWith('flask')) icon = 'flask';
    else if (/^w\d/.test(key)) icon = /talisman/i.test(it.base + ' ' + it.name) ? 'talisman' : 'sword';
    else icon = icon || ICON_BY[key] || 'jewel';
    out[key] = { key, slot, name: it.name, base: it.base, mods: it.mods, flag: '', rarity: it.rarity, priority: '', icon, corrupted: it.corrupted };
  });
  return out;
}

function safeTradeUrl(u) { return typeof u === 'string' && u.indexOf('https://www.pathofexile.com/trade2/search/') === 0; }
dash.draw('basic_view', (box) => {
  const rows = charRows(rowsOf('uploads'));
  box.replaceChildren();
  if (!rows) { box.append(make('span', 'pg-note', 'Loading\u2026')); return; }
  const row = rows.find((x) => x.id === basicId);
  if (!row) { box.append(make('p', 'pg-note', basicId ? 'That character is no longer saved.' : 'Pick a character on the home page.')); return; }
  let c = profileCache[row.id];
  if (!c || c.code !== row.code) {
    box.append(make('p', 'pg-note', 'Reading the saved build\u2026'));
    const id = row.id, code = row.code;
    decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
      .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
      .then(() => dash.draw('basic_view'));
    return;
  }
  const head = make('header', 'nj-head');
  const pt = make('div', 'nj-portrait'); pt.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
  const idb = make('div', 'nj-id');
  idb.append(make('p', 'nj-league', (row.analysis && Array.isArray(row.analysis.findings)) ? 'Analysed' : 'Basic details'), make('h1', 'nj-name', row.name),
    make('p', 'nj-class', ['Level ' + (row.level || '?'), row.asc || row.cls].filter(Boolean).join(' ')),
    make('p', 'nj-meta', 'Added ' + fmtDate(row.added_at)));
  const act = make('div', 'nj-hcols');
  const rm = make('button', 'pg-btn nj-remove' + (removeArm === row.id ? ' nj-armed' : ''), removeArm === row.id ? 'Click again to delete' : 'Delete character');
  rm.type = 'button';
  rm.addEventListener('click', async () => {
    if (removeArm !== row.id) { removeArm = row.id; dash.draw('basic_view'); return; }
    rm.disabled = true;
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('no db');
      await db.doc((await storePath()) + '/' + row.id).delete();
      basicId = null; showView('home');
    } catch (e) { removeArm = null; dash.draw('basic_view'); }
  });
  const asked = !!(row.analysis && row.analysis.status === 'requested');
  const an = make('button', 'pg-btn nj-analyse', (row.analysis && Array.isArray(row.analysis.findings)) ? 'Analyse again' : 'Analyse');
  an.type = 'button';
  an.title = 'Opens a Claude chat with the analysis request written: send it and this page fills in by itself';
  const anMsg = make('span', 'pg-note nj-anmsg', asked ? 'Analysis requested.' : '');
  anMsg.setAttribute('aria-live', 'polite');
  an.addEventListener('click', async () => {
    if (viewOnly()) { ownerReqBasic = { id: row.id, name: row.name, code: row.code || '', isNew: false, redraw: () => dash.draw('basic_view') }; dash.draw('basic_view'); return; }
    openChat(row.id, row.name);
    an.disabled = true;
    anMsg.textContent = 'Saving\u2026';
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('Saving is not available in this view.');
      await db.doc((await storePath()) + '/' + row.id).update({ analysis: Object.assign({}, row.analysis || {}, { status: 'requested', requested_at: new Date().toISOString(), last_error: null }) });
      anMsg.textContent = 'Send the message in the chat that opened. ';
      anMsg.append(chatLink());
    } catch (e) {
      if (deniedErr(e)) { setupEdit = false; ownerReqBasic = { id: row.id, name: row.name, code: row.code || '', isNew: false, redraw: () => dash.draw('basic_view') }; dash.draw('basic_view'); return; }
      anMsg.textContent = 'Could not start it: ' + (e && e.message ? e.message : 'unknown error');
    }
    an.disabled = false;
  });
  if (viewOnly()) { rm.hidden = true; an.title = 'Only the owner can run the analysis: this builds a request for them'; }
  act.append(an, rm, anMsg);
  head.append(pt, idb, act);
  box.append(head);
  if (ownerReqBasic && ownerReqBasic.id === row.id) { const ob = make('div', 'nj-owner-wrap'); ob.append(ownerBox(ownerReqBasic)); box.append(ob); }

  const note = make('div', 'nj-summary');
  note.append(make('p', 'pg-lede', 'This is what the file itself says: gear, gems and passive points. It has no damage, defence or upgrade numbers yet, because those come from running the build through Path of Building. Press Analyse and \u201c' + row.name + '\u201d gets a full dashboard like your main character.'));
  const A = (row.analysis && Array.isArray(row.analysis.findings)) ? row.analysis : null;
  if (A) {
    const ap = make('section', 'nj-panel');
    ap.append(make('h2', 'pg-h2', 'Analysis'));
    const ab = make('div', 'nj-pb');
    if (A.headline) ab.append(make('p', 'pg-lede', String(A.headline)));
    const how = [A.engine, A.budget_used ? 'Budget: ' + A.budget_used : '', A.done_at ? 'Done ' + fmtDate(A.done_at) : ''].filter(Boolean).map(String).join(' \u00b7 ');
    if (how) ab.append(make('p', 'pg-sub', how));
    if (asked) ab.append(make('p', 'pg-sub', 'A new analysis was requested. This is the previous result.'));
    const ul = make('ul', 'nj-findings');
    A.findings.forEach((f) => ul.append(make('li', null, String(f))));
    ab.append(ul);
    if (Array.isArray(A.upgrades) && A.upgrades.length) {
      ab.append(make('div', 'nj-uph', 'Upgrades within budget'));
      const ups = make('div', 'nj-ups');
      const sg = (n) => (Number(n) > 0 ? '+' : '') + n;
      A.upgrades.forEach((u) => {
        const r = make('div', 'nj-up');
        r.append(make('b', null, u.slot + ': ' + u.title), make('span', null, u.budget_div + ' div'), make('span', null, 'DPS ' + sg(u.dps_pct) + '%, EHP ' + sg(u.ehp_pct) + '%'));
        if (typeof u.url === 'string' && u.url.indexOf('https://www.pathofexile.com/trade2/search/') === 0) {
          const a = make('a', null, 'Trade search');
          a.href = u.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          r.append(a);
        }
        ups.append(r);
      });
      ab.append(ups);
    }
    ap.append(ab);
    box.append(ap);
  } else box.append(note);
  if (asked) box.append(analyseAsk());

  if (c.err) { box.append(make('p', 'pg-bad', 'Could not read the saved build: ' + c.err)); return; }
  const P = c.P;
  const items = itemsFromProfile(P);
  const main = make('div', 'nj-main');
  const eq = make('section', 'nj-panel');
  eq.append(make('h2', 'pg-h2', 'Equipment'));
  const eqb = make('div', 'nj-pb');
  eqb.append(make('p', 'pg-sub', 'Hover or click an item to read it. I, II and III switch weapon set.'));
  const gbox = make('div');
  eqb.append(gbox); eq.append(eqb);
  const col = make('div', 'nj-col');
  const fp = make('section', 'nj-panel');
  fp.append(make('h2', 'pg-h2', 'Build'));
  const fb = make('div', 'nj-pb');
  const line = (k, v) => { const r = make('div', 'nj-kv'); r.append(make('span', 'nj-k', k)); const vv = make('span', 'nj-v'); vv.append(String(v)); r.append(vv); fb.append(r); };
  line('Class', P.cls || '\u2014'); line('Ascendancy', P.asc || '\u2014'); line('Level', P.level || '\u2014');
  line('Main skill', P.mainSkill || '\u2014'); line('Gem groups', P.groups.length); line('Gear pieces', Object.keys(items).length);
  fp.append(fb); col.append(fp);
  main.append(eq, col);
  box.append(main);
  renderGear(gbox, items, [], GS.basic, HANDS_UP, Object.keys(items).filter((k) => /^jewel/.test(k)), () => dash.draw('basic_view'));

  const sk = make('section', 'nj-panel');
  sk.append(make('h2', 'pg-h2', 'Skills'));
  const sb = make('div', 'nj-pb');
  const grid = make('div', 'nj-skills');
  P.groups.forEach((g, i) => {
    const cd = make('div', 'nj-skill' + (g.main ? ' nj-v-use' : ''));
    const top = make('div', 'nj-skill-top');
    const dot = make('i', 'nj-sdot'); dot.style.background = SEGCOL[i % SEGCOL.length];
    const a0 = g.active[0];
    top.append(dot, make('span', 'nj-sname', g.label), make('span', 'nj-slvl', a0 ? a0.level + ' / ' + a0.quality : ''));
    cd.append(top);
    cd.append(make('div', 'nj-skind', (g.main ? 'Main skill \u00b7 ' : '') + (g.supports.length ? g.supports.length + ' supports' : 'no supports')));
    const list = make('div', 'nj-sups');
    g.active.slice(1).concat(g.supports).forEach((s) => { const r = make('div', 'nj-sup'); r.append(make('i'), make('span', null, s.name)); list.append(r); });
    cd.append(list);
    grid.append(cd);
  });
  if (!P.groups.length) grid.append(make('span', 'pg-note', 'No gem groups in this build.'));
  sb.append(grid); sk.append(sb);
  box.append(sk);
});


// ----- delete an added character (Build tab, this character's settings). Two clicks, so one slip deletes nothing.
let delArm = null, delMsg = '';
dash.draw('char_delete', (box) => {
  box.replaceChildren();
  const id = activeChar();
  if (!id) { box.append(make('p', 'nj-sethelp', 'Your main character comes from your Path of Building file and stays on the dashboard.')); return; }
  const row = (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id);
  if (!row) return;
  const info = make('div', 'nj-setinfo');
  info.append(make('span', 'nj-setname', 'Delete this character'), make('p', 'nj-sethelp', 'Removes ' + (row.name || 'this character') + ' and its analysis from your list for good. It cannot be undone; you can add the build again from its code.'));
  const ctl = make('div', 'nj-setctl');
  const armed = delArm === id;
  const b = make('button', 'pg-btn nj-remove' + (armed ? ' nj-armed' : ''), armed ? 'Click again to delete' : 'Delete character');
  b.type = 'button';
  b.addEventListener('click', async () => {
    if (delArm !== id) { delArm = id; delMsg = ''; dash.draw('char_delete'); setTimeout(() => { if (delArm === id) { delArm = null; dash.draw('char_delete'); } }, 5000); return; }
    b.disabled = true;
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('Saving is not available in this view.');
      await db.doc((await storePath()) + '/' + id).delete();
      delArm = null; delMsg = '';
      rememberChar(null); setChar(null); showView('home');
    } catch (e) { delArm = null; delMsg = 'Not deleted: ' + ((e && e.message) || 'unknown error'); dash.draw('char_delete'); }
  });
  ctl.append(b);
  if (delMsg) ctl.append(make('p', 'pg-bad nj-sethelp', delMsg));
  const r = make('div', 'nj-setrow nj-dangerrow'); r.append(info, ctl); box.append(r);
});

/* ===== src/settings.js ===== */
// ---------- Settings state (declared first: dash.onData runs once as soon as it is registered)
const LISTING = [
  ['available', 'Instant buyout and in person', 'listings you can buy instantly or in person'],
  ['securable', 'Instant buyout only', 'instant buyout listings only'],
  ['online', 'Online', 'listings from sellers who are online'],
  ['any', 'Any, offline sellers too', 'every listing, offline sellers included']
];
const LISTING_KEYS = LISTING.map((x) => x[0]);
const DEFAULT_LISTING = 'available';
const DEFAULT_SPIRIT = 100;
const FOCUS_LABEL = { map: 'mapping', boss: 'boss' };
function focusWord() { return isAdded() ? 'sustainable' : FOCUS_LABEL[focusKey()]; }
let LOCAL = {}, setMsg = '', dataMsg = '', dataArm = null;
const START_KEYS = ['home', 'craft', 'overview', 'upgrades', 'skills', 'health', 'tree'];
let START_DONE = false;
// where the page opens (the Settings onData below calls these straight away, so they live here)
function startSetting() { const v = settingsNow().start; return START_KEYS.indexOf(v) >= 0 ? v : 'home'; }
function applyStart() {
  const d = dash.data('settings');
  if (START_DONE || d.status === 'loading') return;
  if (d.status !== 'ok' || VIEW !== 'home') { START_DONE = true; return; }
  const s = startSetting();
  if (s === 'home') { START_DONE = true; return; }
  if (s === 'craft') { showView('craft'); START_DONE = true; return; }
  // the first call can come before the tab code below has run; then nothing has changed and the end of this script calls again
  try { const lc = lastChar(); setChar(lc && lc !== 'main' && (rowsOf('roster') || []).some((c) => c.id === lc && c.has_detail) ? lc : null); selectTab(s); showView('char'); START_DONE = true; } catch (e) { /* retried */ }
}

// ---------- Budget: price cap on trade links, and the best-buys table
const DEFAULT_BUDGET = 6;
let budMsg = '';
function savedBudget() {
  const r = rowsOf('budget');
  const v = r && r[0] ? Number(r[0].div) : 0;
  return v > 0 ? v : 0;
}
function budgetDiv() { return savedBudget() || DEFAULT_BUDGET; }
function priceMap() {
  const r = rowsOf('prices'), out = {};
  if (r && r[0]) Object.keys(r[0]).forEach((k) => { if (k !== 'id' && Number(r[0][k]) > 0) out[k] = Number(r[0][k]); });
  return out;
}
// The divine cap a search ends up with: the budget, or a lower share the analysis gave that row (a cap, never a price).
function urlCap(url) {
  const div = budgetDiv();
  try {
    const q = JSON.parse(new URL(url).searchParams.get('q'));
    const p = q && q.query && q.query.filters && q.query.filters.trade_filters && q.query.filters.trade_filters.filters && q.query.filters.trade_filters.filters.price;
    const own = p && p.option === 'divine' ? Number(p.max) : NaN;
    return own > 0 && own < div ? own : div;
  } catch (e) { return div; }
}
function capUrl(url) {
  const div = urlCap(url), status = listingStatus();
  try {
    const u = new URL(url);
    const q = JSON.parse(u.searchParams.get('q'));
    const f = (q.query.filters = q.query.filters || {});
    const tf = (f.trade_filters = f.trade_filters || {});
    tf.filters = tf.filters || {};
    tf.filters.price = { option: 'divine', max: div };
    q.query.status = { option: status };
    u.searchParams.set('q', JSON.stringify(q));
    return u.toString();
  } catch (e) { return url; }
}
async function userDoc(name) {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  if (!db || !user) throw new Error('Saving is not available in this view.');
  return db.doc('data/users/' + (await user.id()) + '/' + name);
}
const fmtDiv = (v) => (Math.round(v * 100) / 100).toString();

dash.onData(() => {
  const rs = rowsOf('settings');
  if (rs) {
    const saved = rs[0] || {};
    Object.keys(LOCAL).forEach((k) => { const sv = saved[k]; if ((LOCAL[k] == null && sv == null) || sv === LOCAL[k]) delete LOCAL[k]; });
  }
  const free = (el) => document.activeElement !== el;
  const s = settingsNow();
  document.querySelectorAll('#bud-in, #rm-bud').forEach((inp) => { if (free(inp)) { const v = savedBudget(); inp.value = v ? String(v) : ''; } });
  document.querySelectorAll('#set-listing').forEach((el) => { if (free(el)) el.value = listingStatus(); });
  document.querySelectorAll('#set-focus').forEach((el) => { if (free(el)) el.value = focusKey(); });
  document.querySelectorAll('#set-spirit').forEach((el) => { if (free(el)) { const cv = Number(charSet().max_spirit); el.value = cv > 0 ? String(cv) : ''; } });
  document.querySelectorAll('#set-hide').forEach((el) => { el.checked = s.hide_done === true; });
  document.querySelectorAll('#set-compact').forEach((el) => { el.checked = s.compact === true; });
  document.querySelectorAll('#set-art').forEach((el) => { el.checked = s.plain_icons !== true; });
  document.querySelectorAll('.pg').forEach((p) => p.classList.toggle('nj-compact', s.compact === true));
  document.querySelectorAll('#set-start').forEach((el) => { if (free(el)) el.value = startSetting(); });
  const ga = accentOf(s.accent), cs = charSet();
  document.querySelectorAll('input[name="set-theme"]').forEach((el) => { el.checked = el.value === ga; });
  document.querySelectorAll('input[name="cs-theme"]').forEach((el) => { el.checked = el.value === (cs.accent ? accentOf(cs.accent) : ''); });
  document.querySelectorAll('#set-large').forEach((el) => { el.checked = s.large === true; });
  document.querySelectorAll('#cs-tab').forEach((el) => { if (free(el)) el.value = TAB_KEYS.indexOf(cs.tab) >= 0 ? cs.tab : 'overview'; });
  applyTheme();
  applyStart();
});
// Both budget boxes (Settings and the upgrade plan) save through this, so they check and store the budget the same way.
async function saveBudget(inp, btn) {
  const v = inp ? Number(inp.value) : 0;
  if (!(v > 0) || v > 100000) return 'Enter a number of divines above 0.';
  btn.disabled = true;
  let msg;
  try { await (await userDoc('budget')).set({ div: v }); msg = 'Saved. Trade links use it too.'; }
  catch (e) { msg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error'); }
  btn.disabled = false;
  return msg;
}
document.querySelectorAll('#bud-save').forEach((btn) => btn.addEventListener('click', async () => {
  budMsg = await saveBudget(document.querySelector('#bud-in'), btn); dash.draw('bud_msg');
}));
dash.draw('bud_msg', (el) => { el.textContent = budMsg || ''; });
dash.draw('tiers_err', (el) => {
  const d = dash.data('c_tiers');
  el.textContent = d.status === 'error' ? 'The gear searches did not load.' : '';
});

function rankTiers() {
  const rows = rowsOf('c_tiers');
  if (!rows) return null;
  const pm = priceMap(), bud = budgetDiv();
  const list = rows.map((t) => {
    const p = pm[t.key] || 0;
    return Object.assign({}, t, { price: p, value: p ? gainOf(t) / p : 0, fits: p ? p <= bud : null });
  });
  const grp = (t) => (t.price && t.fits ? 0 : !t.price ? 1 : 2);
  list.sort((a, b) => grp(a) - grp(b) || (grp(a) === 1 ? gainOf(b) - gainOf(a) : b.value - a.value));
  return list;
}

dash.draw('tier_body', (tb) => {
  const list = rankTiers();
  tb.replaceChildren();
  if (!list) return;
  const bud = budgetDiv();
  const bestKey = (list[0] && list[0].price && list[0].fits) ? list[0].key : null;
  list.forEach((t) => {
    const tr = make('tr', t.key === bestKey ? 'pg-hot' : '');
    const name = make('td', 'pg-strong');
    name.append(t.slot + ', ' + t.tier.toLowerCase());
    if (t.key === bestKey) name.append(' ', chip('Best value', 'pg-c-best'));
    tr.append(name);
    const need = make('td', 'pg-detail', t.need);
    if (t.extra) need.append(make('div', 'pg-note', String(t.extra).replace(/\s*EHP [+-]?0\.0%\.?$/, '')));
    tr.append(need);
    const t2 = isAdded() ? t.gain_ehp : t.gain_boss;
    tr.append(make('td', 'pg-num', t.gain_map == null ? '\u2014' : signPct(t.gain_map)), make('td', 'pg-num', t2 == null ? '\u2014' : signPct(t2)));
    const pc = make('td', 'pg-num pg-pin');
    const inp = make('input', 'nj-input nj-pin');
    inp.type = 'number'; inp.min = '0'; inp.step = '0.1'; inp.inputMode = 'decimal';
    inp.placeholder = 'div'; if (t.price) inp.value = String(t.price);
    inp.setAttribute('aria-label', 'Top listing price in divines for ' + t.slot + ', ' + t.tier);
    inp.addEventListener('change', async () => {
      const v = Number(inp.value);
      try {
        const cur = priceMap();
        if (v > 0) cur[t.key] = v; else delete cur[t.key];
        await (await userDoc('prices')).set(cur);
      } catch (e) { inp.title = 'Not saved'; }
    });
    pc.append(inp);
    tr.append(pc);
    tr.append(make('td', 'pg-num', t.price ? fmtDec(t.value) + '%' : '\u2014'));
    const fit = make('td');
    fit.append(t.price ? (t.fits ? chip('Fits ' + fmtDiv(bud) + ' div', 'pg-c-fits') : chip('Over budget', 'pg-c-over')) : chip('No price yet', 'pg-c-unpriced'));
    tr.append(fit);
    const lk = make('td', 'pg-nowrap');
    if (/^https:\/\/www\.pathofexile\.com\/trade2\//.test(String(t.url || ''))) {
      const a = make('a', null, 'Search up to ' + fmtDiv(urlCap(t.url)) + ' div'); a.href = capUrl(t.url); a.target = '_blank'; a.rel = 'noopener'; lk.append(a);
    }
    tr.append(lk);
    tb.append(tr);
  });
});

dash.draw('budget_sent', (el) => {
  const list = rankTiers();
  if (!list) { el.textContent = '\u2014'; return; }
  const bud = budgetDiv(), saved = savedBudget();
  const head = 'Budget: ' + fmtDiv(bud) + ' divines' + (saved ? '.' : ' (the figure you gave earlier; change it in Settings).');
  const priced = list.filter((t) => t.price && t.fits);
  if (!priced.length) {
    el.textContent = head + ' Gear searches are capped at that price and sorted cheapest first. Open one, type the price of its top listing into the table, and the rows rank by ' + focusWord() + ' DPS per divine. Until then they are ordered by gain.';
    return;
  }
  // best value fitting search per slot, within the budget
  const bySlot = {};
  priced.forEach((t) => { if (!bySlot[t.slot] || t.value > bySlot[t.slot].value) bySlot[t.slot] = t; });
  const picks = Object.keys(bySlot).map((k) => bySlot[k]).sort((a, b) => b.value - a.value);
  let spent = 0; const buy = [];
  picks.forEach((t) => { if (spent + t.price <= bud) { spent += t.price; buy.push(t); } });
  const best = priced[0];
  el.textContent = head + ' Best value so far: ' + best.slot + ', ' + best.tier.toLowerCase() + ' at ' + fmtDiv(best.price) + ' div, +' + fmtDec(gainOf(best)) + '% ' + focusWord() + ' DPS (' + fmtDec(best.value) + '% per divine).'
    + (buy.length > 1 ? ' Buying ' + buy.map((t) => t.slot.toLowerCase() + ' (' + t.tier.toLowerCase() + ')').join(' and ') + ' costs ' + fmtDiv(spent) + ' div and gains about +' + fmtDec(buy.reduce((s, t) => s + gainOf(t), 0)) + '% together, a little less in practice since gains do not add up exactly.' : '');
});

// ---- Refresh button: reloads every dataset from the dashboard store ----
const REFRESH_IDS = ['run', 'ladder', 'upgrades', 'gear', 'gems', 'checks', 'defence', 'tree', 'treemap', 'skills', 'tiers', 'uploads', 'budget', 'prices', 'settings', 'maindoc'];
const RF_STATE = { busy: false, at: null, before: null, after: null, failed: 0 };
function snapIso() { const mu = mainU(rowsOf('maindoc') || []); if (mu) return String(mu.analysis.done_at || ''); const r = rowsOf('run'); return r ? String(r[0].snapshot_at || '') : ''; }
function hhmm(d) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function doRefresh() {
  if (RF_STATE.busy) return;
  RF_STATE.busy = true; RF_STATE.failed = 0; RF_STATE.before = snapIso();
  document.querySelectorAll('.nj-refresh').forEach((b) => { b.disabled = true; });
  dash.draw('refresh_msg');
  const jobs = REFRESH_IDS.map((id) => {
    try { return Promise.resolve(dash.refresh(id)).catch(() => { RF_STATE.failed += 1; }); }
    catch (e) { RF_STATE.failed += 1; return Promise.resolve(); }
  });
  const timeout = new Promise((res) => setTimeout(res, 6000));
  Promise.race([Promise.all(jobs), timeout]).then(() => {
    setTimeout(() => {
      RF_STATE.busy = false; RF_STATE.at = new Date(); RF_STATE.after = snapIso();
      document.querySelectorAll('.nj-refresh').forEach((b) => { b.disabled = false; });
      dash.draw('refresh_msg');
    }, 400);
  });
}
document.querySelectorAll('.nj-refresh').forEach((b) => b.addEventListener('click', doRefresh));

dash.draw('refresh_msg', (el) => {
  const r = rowsOf('c_run');
  if (RF_STATE.busy) { el.textContent = 'Reloading\u2026'; return; }
  if (!RF_STATE.at) { el.textContent = r ? 'Data from the snapshot ' + ageText(r[0].snapshot_at) : '\u2014'; return; }
  const changed = RF_STATE.before && RF_STATE.after && RF_STATE.before !== RF_STATE.after;
  let t = 'Reloaded ' + hhmm(RF_STATE.at) + '. ';
  if (RF_STATE.failed) t += RF_STATE.failed + ' table' + (RF_STATE.failed === 1 ? '' : 's') + ' did not reload. ';
  t += changed ? 'New snapshot loaded.' : 'Snapshot is still ' + (r ? ageText(r[0].snapshot_at).replace(' ago', '') + ' old' : 'the same') + '.';
  el.textContent = t;
});


// ---- note on which budget the search set was built for
dash.draw('tiers_note', (el) => {
  const rows = rowsOf('c_tiers');
  const built = rows && rows[0] ? Number(rows[0].built_for) : 0;
  const bud = budgetDiv();
  if (!built) { el.textContent = ''; return; }
  if (isAdded()) { el.textContent = 'These searches were built for ' + fmtDiv(built) + ' div in this character\u2019s analysis. The links are capped at your current budget of ' + fmtDiv(bud) + ' div.'; return; }
  if (Math.abs(built - bud) < 0.0001) {
    el.textContent = 'The gear search set was built for ' + fmtDiv(built) + ' div. A scheduled task rebuilds it within about an hour of you changing the budget.';
  } else {
    el.textContent = 'Your budget is ' + fmtDiv(bud) + ' div but the gear search set was built for ' + fmtDiv(built) + ' div. The links are already capped at ' + fmtDiv(bud) + ' div; the scheduled task will rebuild the set, and add or drop searches for the new budget, within about an hour.';
  }
});


// ================= Settings: kept per reader in data/users/me/settings =================
// the saved settings document, with writes that have not come back yet laid over it
function settingsNow() {
  const r = rowsOf('settings'), out = {};
  // saved objects (the per-character settings in chars) come back from the store as JSON text: read them back
  const back = (v) => { if (typeof v === 'string' && /^[[{]/.test(v)) { try { return JSON.parse(v); } catch (e) { return v; } } return v; };
  if (r && r[0]) Object.keys(r[0]).forEach((k) => { if (k !== 'id') out[k] = back(r[0][k]); });
  Object.keys(LOCAL).forEach((k) => { if (LOCAL[k] == null) delete out[k]; else out[k] = LOCAL[k]; });
  return out;
}
function listingStatus() { const v = settingsNow().listing; return LISTING_KEYS.indexOf(v) >= 0 ? v : DEFAULT_LISTING; }
function focusKey() { return (charSet().focus || settingsNow().focus) === 'boss' ? 'boss' : 'map'; }
function gainOf(t) { return focusKey() === 'boss' && t.gain_boss != null ? t.gain_boss : t.gain_map; }
function hideDone() { const c = charSet().hide_done; return c != null ? c === true : settingsNow().hide_done === true; }
function maxSpirit() {
  const cv = Number(charSet().max_spirit);
  if (cv >= 1 && cv <= 1000) return Math.round(cv);
  if (isAdded()) { const cr = rowsOf('c_run'); return (cr && cr[0] && Number(cr[0].max_spirit)) || DEFAULT_SPIRIT; }
  const v = Number(settingsNow().max_spirit);
  if (v >= 1 && v <= 1000) return Math.round(v);
  const r = rowsOf('c_skills');
  return (r && r[0] && Number(r[0].max_spirit)) || DEFAULT_SPIRIT;
}

async function saveSettings(patch) {
  const before = {};
  Object.keys(patch).forEach((k) => { before[k] = Object.prototype.hasOwnProperty.call(LOCAL, k) ? LOCAL[k] : undefined; });
  Object.assign(LOCAL, patch);
  try {
    await (await userDoc('settings')).set(settingsNow());
    setMsg = 'Saved.';
  } catch (e) {
    Object.keys(patch).forEach((k) => { if (before[k] === undefined) delete LOCAL[k]; else LOCAL[k] = before[k]; });
    setMsg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error');
  }
  dash.draw('set_msg');
  dash.draw('settings_sum');
}

async function saveChar(patch, id) {
  const key = id || charKey();
  const all = Object.assign({}, settingsNow().chars || {});
  const cur = Object.assign({}, all[key] || {}, patch);
  Object.keys(cur).forEach((k) => { if (cur[k] == null) delete cur[k]; });
  if (Object.keys(cur).length) all[key] = cur; else delete all[key];
  await saveSettings({ chars: Object.keys(all).length ? all : null });
  applyTheme();
  dash.draw('home_cards');
}

document.querySelectorAll('#set-listing').forEach((el) => el.addEventListener('change', () => saveSettings({ listing: LISTING_KEYS.indexOf(el.value) >= 0 ? el.value : DEFAULT_LISTING })));
document.querySelectorAll('#set-focus').forEach((el) => el.addEventListener('change', () => saveChar({ focus: el.value === 'boss' ? 'boss' : 'map' })));
document.querySelectorAll('#set-hide').forEach((el) => el.addEventListener('change', () => saveChar({ hide_done: el.checked })));
document.querySelectorAll('#set-large').forEach((el) => el.addEventListener('change', async () => { await saveSettings({ large: el.checked ? true : null }); applyTheme(); }));
document.querySelectorAll('input[name="set-theme"]').forEach((el) => el.addEventListener('change', async () => { if (!el.checked) return; await saveSettings({ accent: el.value === 'emerald' ? null : accentOf(el.value) }); applyTheme(); dash.draw('home_cards'); }));
document.querySelectorAll('input[name="cs-theme"]').forEach((el) => el.addEventListener('change', () => { if (el.checked) saveChar({ accent: el.value ? accentOf(el.value) : null }); }));
document.querySelectorAll('#cs-tab').forEach((el) => el.addEventListener('change', () => saveChar({ tab: TAB_KEYS.indexOf(el.value) > 0 ? el.value : null })));
document.querySelectorAll('#set-compact').forEach((el) => el.addEventListener('change', () => saveSettings({ compact: el.checked ? true : null })));
document.querySelectorAll('#set-art').forEach((el) => el.addEventListener('change', () => saveSettings({ plain_icons: el.checked ? null : true })));
document.querySelectorAll('#set-spirit-save').forEach((btn) => btn.addEventListener('click', async () => {
  const inp = document.querySelector('#set-spirit');
  const raw = inp ? inp.value.trim() : '';
  const v = Number(raw);
  const bad = inp && inp.validity && inp.validity.badInput;
  if (bad || (raw !== '' && !(v >= 1 && v <= 1000 && Math.round(v) === v))) {
    setMsg = 'Enter a whole number of Spirit from 1 to 1000, or leave it empty to use what the build file says.';
    dash.draw('set_msg');
    return;
  }
  btn.disabled = true;
  await saveChar({ max_spirit: raw === '' ? null : v });
  btn.disabled = false;
}));
document.querySelectorAll('#go-settings, #home-settings').forEach((b) => b.addEventListener('click', () => showView('settings')));

dash.draw('settings_sum', (el) => {
  const s = settingsNow(), saved = savedBudget();
  const lst = LISTING.find((x) => x[0] === listingStatus());
  el.textContent = 'In use now: searches show ' + lst[2] + ' up to ' + fmtDiv(budgetDiv()) + ' div' + (saved ? '' : ' (the default budget)')
    + '. Theme ' + ACCENT_NAMES[accentOf(s.accent)] + '.' + (s.large === true ? ' Larger text is on.' : '') + (s.compact === true ? ' Compact layout is on.' : '') + (s.plain_icons === true ? ' Item pictures are off.' : '');
});
dash.draw('set_msg', (el) => { el.textContent = setMsg || ''; });
dash.draw('charset_name', (el) => { const r = rowsOf('roster') || []; const c = r.find((x) => x.id === charKey()); el.textContent = c ? c.name : 'this character'; });
dash.draw('data_msg', (el) => { el.textContent = dataMsg || ''; });
dash.draw('saved_sum', (el) => {
  const n = Object.keys(priceMap()).length;
  el.textContent = 'Your budget, settings and typed prices are saved privately in this dashboard. Only you can see them. You have ' + n + ' typed price' + (n === 1 ? '' : 's') + ' saved.';
});
dash.draw('upg_hidden_note', (el) => {
  const r = rowsOf('c_upgrades');
  if (!r || !hideDone()) { el.textContent = ''; return; }
  const n = r.filter((d) => d.cost === 'Done' || d.cost === 'Skip').length;
  el.textContent = n ? n + (n === 1 ? ' finished or skipped upgrade is' : ' finished or skipped upgrades are') + ' hidden. Turn that off in Settings to see ' + (n === 1 ? 'it' : 'them') + '.' : '';
});

dash.draw('data_buttons', (box) => {
  box.replaceChildren();
  const n = Object.keys(priceMap()).length;
  const mk = (key, label, armedLabel, disabled, act) => {
    const armed = dataArm === key;
    const b = make('button', 'pg-btn nj-danger' + (armed ? ' nj-armed' : ''), armed ? armedLabel : label);
    b.type = 'button'; b.disabled = !!disabled;
    b.addEventListener('click', async () => {
      if (dataArm !== key) {
        dataArm = key; dataMsg = ''; dash.draw('data_buttons'); dash.draw('data_msg');
        setTimeout(() => { if (dataArm === key) { dataArm = null; dash.draw('data_buttons'); } }, 6000);
        return;
      }
      b.disabled = true; dataArm = null;
      try { await act(); } catch (e) { dataMsg = 'Not done: ' + (e && e.message ? e.message : 'unknown error'); }
      dash.draw('data_buttons'); dash.draw('data_msg');
    });
    box.append(b);
  };
  mk('prices', 'Clear typed prices', 'Click again to clear ' + n + ' price' + (n === 1 ? '' : 's'), n === 0, async () => {
    await (await userDoc('prices')).delete();
    dataMsg = 'Typed prices cleared.';
  });
  mk('reset', 'Reset budget and settings', 'Click again to reset everything above', false, async () => {
    await (await userDoc('settings')).delete();
    await (await userDoc('budget')).delete();
    LOCAL = {};
    setMsg = '';
    dataMsg = 'Budget and settings are back to their defaults (6 div, 100 Spirit).';
  });
});


/* ===== src/tree.js ===== */
/* ===================== Passive tree map ===================== */
const TM = { show: 'all', view: 'tree', q: '', cmd: null, goto: null, plan: 'cur' };
function tmDraw() { dash.draw('tree_map'); }
const TM_COL = { core: '#d7dde5', set1: '#d03038', set2: '#66b01a', set3: '#338ced', add: '#10b981', drop: '#f97316' };
const TM_SET = { core: 'Core, in every weapon set', set1: 'Weapon set 1', set2: 'Weapon set 2', set3: 'Weapon set 3', add: 'Recommended: take', drop: 'Recommended: drop' };
const TM_SZ = { Normal: [26, 0.9, 5], Notable: [48, 1.7, 8], Keystone: [90, 3, 12], Socket: [48, 2, 8], 'Class start': [90, 3, 12], 'Ascendancy start': [90, 3, 12] };
const TM_FONT = '600 11px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const TM_HIT = '#fde047';
let TM_PREP = null;

function tmPrepare(rows) {
  if (TM_PREP && TM_PREP.rows === rows) return TM_PREP;
  const nodes = rows.map((r, i) => {
    const name = String(r.name == null ? '' : r.name), effect = String(r.effect == null ? '' : r.effect);
    return { i, id: Number(r.id), x: Number(r.x), y: Number(r.y), kind: String(r.kind), name, effect, taken: r.taken ? String(r.taken) : '', asc: Number(r.asc) === 1, hay: (name + ' ' + effect).toLowerCase() };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  rows.forEach((r, i) => {
    String(r.links == null ? '' : r.links).split(',').forEach((s) => {
      if (!s) return;
      const b = byId.get(Number(s));
      if (b && b.asc === nodes[i].asc) edges.push([nodes[i], b]);
    });
  });
  const part = (asc) => {
    const list = nodes.filter((n) => n.asc === asc);
    const es = edges.filter((e) => e[0].asc === asc);
    const b = tmBox(list);
    return { list, edges: es, box: b };
  };
  TM_PREP = { rows, tree: part(false), asc: part(true) };
  return TM_PREP;
}
function tmBox(list) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  list.forEach((n) => { if (n.x < x0) x0 = n.x; if (n.x > x1) x1 = n.x; if (n.y < y0) y0 = n.y; if (n.y > y1) y1 = n.y; });
  return list.length ? { x0, x1, y0, y1 } : { x0: -1, x1: 1, y0: -1, y1: 1 };
}
function tmWords() { return TM.q.toLowerCase().split(/\s+/).filter(Boolean); }
function tmHits(list) {
  const w = tmWords();
  return w.length ? list.filter((n) => w.every((t) => n.hay.includes(t))) : [];
}

// ----- the recommended tree: passive changes on the upgrade list marked to do now
// Node ids written in a row's text are used as given (before "pay with" / "drop" they are taken, after it dropped);
// a row with no ids gets the shortest path on the map from your tree to the notable it names.
const TM_PLAN = { rows: null, ups: null, out: null };
function tmPlan(rows, ups) {
  if (TM_PLAN.rows === rows && TM_PLAN.ups === ups && TM_PLAN.out) return TM_PLAN.out;
  const byId = new Map(rows.map((r) => [Number(r.id), r]));
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
  rows.forEach((r) => {
    if (Number(r.asc) === 1) return;
    String(r.links == null ? '' : r.links).split(',').forEach((s) => {
      const b = Number(s), rb = byId.get(b);
      if (!s || !rb || Number(rb.asc) === 1) return;
      link(Number(r.id), b); link(b, Number(r.id));
    });
  });
  const taken = new Set(rows.filter((r) => r.taken).map((r) => Number(r.id)));
  const add = new Set(), drop = new Set(), items = [];
  const idsIn = (s) => (String(s).match(/\b\d{4,5}\b/g) || []).map(Number).filter((n) => byId.has(n));
  const pathTo = (target) => {
    const prev = new Map(), q = [];
    taken.forEach((t) => { if (Number((byId.get(t) || {}).asc) !== 1) { prev.set(t, null); q.push(t); } });
    for (let k = 0; k < q.length; k++) {
      const cur = q[k];
      if (cur === target) break;
      (adj.get(cur) || []).forEach((nb) => { if (!prev.has(nb)) { prev.set(nb, cur); q.push(nb); } });
    }
    if (!prev.has(target)) return [];
    const out = [];
    for (let c = target; c != null && !taken.has(c); c = prev.get(c)) out.push(c);
    return out.reverse();
  };
  // the class start: the start node most of your taken nodes hang off
  const starts = rows.filter((r) => Number(r.asc) !== 1 && String(r.kind) === 'Class start').map((r) => Number(r.id));
  let start = null, best = -1;
  starts.forEach((s) => { const n = (adj.get(s) || []).filter((x) => taken.has(x)).length; if (n > best) { best = n; start = s; } });
  if (best <= 0) start = null;
  // how many taken passives would lose their path to the class start if `drop` went and `add` came in
  const cutOff = (drop, add) => {
    if (start == null) return 0;
    const have = new Set(Array.from(taken).filter((i) => Number((byId.get(i) || {}).asc) !== 1 && !drop.includes(i)).concat(add));
    const seen = new Set([start]), q = [start];
    for (let k = 0; k < q.length; k++) (adj.get(q[k]) || []).forEach((nb) => { if (have.has(nb) && !seen.has(nb)) { seen.add(nb); q.push(nb); } });
    let n = 0; have.forEach((i) => { if (!seen.has(i) && String((byId.get(i) || {}).kind) !== 'Class start') n += 1; });
    return n;
  };
  (ups || []).filter((u) => u.cost === 'Points' && u.do_now).forEach((u) => {
    const text = String(u.detail || '');
    const cut = text.search(/pay (?:for it )?with|by dropping|\bdrop(?:ping)? (?:the )?(?:\w+ )?nodes?\b|respec out/i);
    let a = idsIn(cut >= 0 ? text.slice(0, cut) : text).filter((n) => !taken.has(n));
    const d = cut >= 0 ? idsIn(text.slice(cut)).filter((n) => taken.has(n)) : [];
    let how = 'ids';
    const name = String(u.upgrade || '').split(/\s*[(:]/)[0].trim();
    if (!a.length) {
      const tgt = rows.find((r) => Number(r.asc) !== 1 && String(r.name || '').toLowerCase() === name.toLowerCase());
      if (tgt && !taken.has(Number(tgt.id))) { a = pathTo(Number(tgt.id)); how = 'path'; }
    }
    const lost = cutOff(d, a);
    if (lost) { items.push({ name, add: a.length, drop: d.length, how, cut: lost }); return; }
    a.forEach((n) => add.add(n)); d.forEach((n) => drop.add(n));
    items.push({ name, add: a.length, drop: d.length, how, checked: start != null });
  });
  const out = { add, drop, items, rows: null };
  out.rows = (add.size || drop.size) ? rows.map((r) => {
    const id = Number(r.id);
    return add.has(id) ? Object.assign({}, r, { taken: 'add' }) : drop.has(id) ? Object.assign({}, r, { taken: 'drop' }) : r;
  }) : rows;
  TM_PLAN.rows = rows; TM_PLAN.ups = ups; TM_PLAN.out = out;
  return out;
}
function tmShown(rows) { return TM.plan === 'rec' ? tmPlan(rows, rowsOf('c_upgrades') || []).rows : rows; }
dash.draw('tm_plan_msg', (el) => {
  const rows = rowsOf('c_treemap');
  if (!rows) { el.textContent = ''; return; }
  if (TM.plan !== 'rec') { el.textContent = 'Your tree as saved. Switch to Recommended to see the passive changes your upgrade list marks to do now.'; return; }
  const P = tmPlan(rows, rowsOf('c_upgrades') || []);
  if (!P.items.length) { el.textContent = 'Nothing on the upgrade list is a passive change to do now, so the recommended tree is the same as your current one.'; return; }
  const ok = P.items.filter((x) => !x.cut), bad = P.items.filter((x) => x.cut);
  el.textContent = (ok.length ? 'Recommended: ' + ok.map((x) => x.name + (x.add || x.drop ? ' (take ' + x.add + (x.drop ? ', drop ' + x.drop : '') + ')' : ' (not found on the map)')).join('; ') + '. ' : 'Nothing to change on the map. ')
    + bad.map((x) => x.name + ' is left out: dropping its nodes would cut ' + x.cut + ' of your passives off from your class start, so it cannot be right.').join(' ') + (bad.length ? ' ' : '')
    + (P.items.some((x) => x.how === 'path') ? 'Where the upgrade list names no nodes, the route is the shortest path on the map from your tree, so check it in Path of Building before you respec.' : '');
});

function tmFaded(n) {
  if (!n.taken || TM.show === 'all' || n.taken === 'add' || n.taken === 'drop') return false;
  if (TM.show === 'core') return n.taken !== 'core';
  return n.taken !== 'core' && n.taken !== TM.show;
}
function tmRad(n, k) {
  const s = TM_SZ[n.kind] || TM_SZ.Normal;
  return Math.max(s[1], Math.min(s[2], s[0] * k));
}
function tmSetName(t) { return t ? TM_SET[t] : 'Not taken'; }

function tmMount(el) {
  el.replaceChildren();
  const m = { el, w: 0, h: 0, dpr: 1, vs: {}, hover: null, sel: null, prep: null, vis: [], ptrs: new Map(), raf: 0 };
  const cv = make('canvas', 'tm-cv');
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', el.dataset.canvasLabel || 'Passive tree map');
  const tip = make('div', 'tm-tip'); tip.hidden = true; tip.setAttribute('role', 'status');
  const msg = make('p', 'tm-err pg-err'); msg.hidden = true;
  const mini = make('canvas', 'tm-mini');
  mini.setAttribute('aria-hidden', 'true');
  el.append(cv, mini, tip, msg);
  m.cv = cv; m.mini = mini; m.tip = tip; m.msg = msg; m.ctx = cv.getContext('2d'); m.mctx = mini.getContext('2d');
  const view = () => m.vs[TM.view];
  const clampView = (v) => {
    const b = m.prep[TM.view].box, padx = (b.x1 - b.x0) * 0.15 + 400, pady = (b.y1 - b.y0) * 0.15 + 400;
    v.cx = Math.max(b.x0 - padx, Math.min(b.x1 + padx, v.cx));
    v.cy = Math.max(b.y0 - pady, Math.min(b.y1 + pady, v.cy));
    v.k = Math.max(v.kmin, Math.min(v.kmax, v.k));
  };
  m.zoomAt = (px, py, f) => {
    const v = view(); if (!v) return;
    const wx = (px - m.w / 2) / v.k + v.cx, wy = (py - m.h / 2) / v.k + v.cy;
    v.k = Math.max(v.kmin, Math.min(v.kmax, v.k * f));
    v.cx = wx - (px - m.w / 2) / v.k; v.cy = wy - (py - m.h / 2) / v.k;
    clampView(v); m.schedule();
  };
  m.panBy = (dx, dy) => { const v = view(); if (!v) return; v.cx -= dx / v.k; v.cy -= dy / v.k; clampView(v); m.schedule(); };
  m.schedule = () => { if (m.raf) return; m.raf = requestAnimationFrame(() => { m.raf = 0; tmPaint(m); }); };
  m.pick = (px, py) => {
    const v = view(); if (!v) return null;
    let best = null, bd = Infinity;
    for (const n of m.vis) {
      const dx = n.sx - px, dy = n.sy - py, d = dx * dx + dy * dy, r = tmRad(n, v.k) + 7;
      if (d < r * r && d < bd) { best = n; bd = d; }
    }
    return best;
  };
  m.showTip = () => {
    const n = m.hover || m.sel, v = view();
    if (!n || !v || !n.vis) { tip.hidden = true; m.tipNode = null; return; }
    if (m.tipNode !== n) {
      m.tipNode = n;
      tip.replaceChildren();
      tip.append(make('div', 'tm-tn', n.name || n.kind));
      const sub = make('div', 'tm-ts');
      const dot = make('i', 'tm-dot'); dot.style.background = n.taken ? TM_COL[n.taken] : '#475569';
      sub.append(dot, make('span', null, n.kind + ' \u00b7 ' + tmSetName(n.taken)));
      tip.append(sub);
      String(n.effect).split(' / ').filter(Boolean).forEach((l) => tip.append(make('div', 'tm-tl', l)));
    }
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = Math.max(4, Math.min(m.w - tw - 4, n.sx - 24)), top = n.sy + 18;
    if (top + th > m.h - 4) top = n.sy - th - 18;
    if (top < 4) {
      // too tall for above or below: put it beside the node
      top = Math.max(4, Math.min(m.h - th - 4, n.sy - th / 2));
      left = n.sx + 18;
      if (left + tw > m.w - 4) left = n.sx - tw - 18;
      left = Math.max(4, left);
    }
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  m.setHover = (n) => { if (m.hover === n) return; m.hover = n; m.schedule(); m.showTip(); };

  let down = null;
  cv.addEventListener('pointerdown', (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
    const r = cv.getBoundingClientRect();
    m.ptrs.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    down = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, touch: e.pointerType === 'touch' };
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const prev = m.ptrs.get(e.pointerId);
    if (prev && m.ptrs.size === 1) {
      m.panBy(x - prev.x, y - prev.y);
      if (down) down.moved += Math.abs(x - prev.x) + Math.abs(y - prev.y);
      prev.x = x; prev.y = y;
      if (down && down.moved > 4) { m.hover = null; if (!m.sel) tip.hidden = true; }
    } else if (prev && m.ptrs.size === 2) {
      const other = [...m.ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(x - other.x, y - other.y);
      const mx = (x + other.x) / 2, my = (y + other.y) / 2, pmx = (prev.x + other.x) / 2, pmy = (prev.y + other.y) / 2;
      m.panBy(mx - pmx, my - pmy);
      if (d0 > 8) m.zoomAt(mx, my, d1 / d0);
      prev.x = x; prev.y = y;
      if (down) down.moved += 10;
    } else if (!prev && e.pointerType !== 'touch') {
      m.setHover(m.pick(x, y));
      cv.style.cursor = m.hover ? 'pointer' : 'grab';
    }
  });
  const end = (e) => {
    const had = m.ptrs.delete(e.pointerId);
    cv.style.cursor = 'grab';
    if (had && down && down.id === e.pointerId && down.moved <= 4 && m.ptrs.size === 0) {
      const r = cv.getBoundingClientRect();
      const n = m.pick(e.clientX - r.left, e.clientY - r.top);
      m.sel = n && n !== m.sel ? n : null;
      m.hover = m.sel ? null : m.hover;
      m.schedule(); m.showTip();
    }
    if (m.ptrs.size === 0) down = null;
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') m.setHover(null); });
  cv.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    m.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0022)));
  }, { passive: false });
  cv.addEventListener('dblclick', (e) => { const r = cv.getBoundingClientRect(); m.zoomAt(e.clientX - r.left, e.clientY - r.top, 1.8); });
  // the small overview in the corner: press or drag on it to move the main view there
  let mdrag = false;
  const mmGo = (e) => {
    const L = m.mm, v = view(); if (!L || !v) return;
    const r = mini.getBoundingClientRect();
    v.cx = (e.clientX - r.left - L.ox) / L.s + L.x0; v.cy = (e.clientY - r.top - L.oy) / L.s + L.y0;
    clampView(v); m.hover = null; m.schedule();
  };
  mini.addEventListener('pointerdown', (e) => {
    try { mini.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
    mdrag = true; mmGo(e); e.preventDefault();
  });
  mini.addEventListener('pointermove', (e) => { if (mdrag) mmGo(e); });
  const mend = () => { mdrag = false; };
  mini.addEventListener('pointerup', mend); mini.addEventListener('pointercancel', mend);
  cv.addEventListener('keydown', (e) => {
    const step = 70;
    if (e.key === 'ArrowLeft') m.panBy(step, 0);
    else if (e.key === 'ArrowRight') m.panBy(-step, 0);
    else if (e.key === 'ArrowUp') m.panBy(0, step);
    else if (e.key === 'ArrowDown') m.panBy(0, -step);
    else if (e.key === '+' || e.key === '=') m.zoomAt(m.w / 2, m.h / 2, 1.3);
    else if (e.key === '-' || e.key === '_') m.zoomAt(m.w / 2, m.h / 2, 1 / 1.3);
    else if (e.key === '0') { TM.cmd = 'fit'; tmDraw(); }
    else if (e.key === 'Escape') { m.sel = null; m.hover = null; tip.hidden = true; m.schedule(); }
    else return;
    e.preventDefault();
  });
  return m;
}

function tmFit(m, list, pad, maxK) {
  const v = m.vs[TM.view]; if (!v || !list.length) return;
  const b = tmBox(list);
  const bw = Math.max(b.x1 - b.x0, 500), bh = Math.max(b.y1 - b.y0, 500);
  v.k = Math.min((m.w - 2 * pad) / bw, (m.h - 2 * pad) / bh, maxK || v.kmax);
  v.k = Math.max(v.kmin, Math.min(v.kmax, v.k));
  v.cx = (b.x0 + b.x1) / 2; v.cy = (b.y0 + b.y1) / 2;
}

function tmUpdate(el, m) {
  const d = dash.data('c_treemap');
  if (d.status !== 'ok' || !Array.isArray(d.data) || !d.data.length) {
    m.cv.hidden = true; m.mini.hidden = true; m.tip.hidden = true;
    m.msg.hidden = false; m.msg.classList.remove('tm-warn');
    m.msg.textContent = d.status === 'loading' ? 'Loading the tree\u2026' : 'The tree map did not load.';
    return;
  }
  m.cv.hidden = false; m.mini.hidden = false;
  m.msg.classList.add('tm-warn');
  m.msg.hidden = !d.truncated;
  if (d.truncated) m.msg.textContent = 'Only part of the tree loaded, so some nodes are missing.';
  const w = Math.floor(el.clientWidth);
  if (w < 40) return;
  m.prep = tmPrepare(tmShown(d.data));
  const h = Math.round(Math.max(340, Math.min(660, w * 0.74)));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (w !== m.w || h !== m.h || dpr !== m.dpr) {
    m.w = w; m.h = h; m.dpr = dpr;
    m.cv.width = Math.round(w * dpr); m.cv.height = Math.round(h * dpr);
    m.cv.style.width = w + 'px'; m.cv.style.height = h + 'px';
    el.style.height = h + 'px';
    m.mw = Math.round(Math.max(84, Math.min(150, w * 0.2)));
    m.mini.style.width = m.mw + 'px';
    m.mcache = null;
  }
  ['tree', 'asc'].forEach((k) => {
    if (m.vs[k]) return;
    const b = m.prep[k].box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const all = Math.min((w - 24) / bw, (h - 24) / bh);
    m.vs[k] = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k: all, kmin: all * 0.85, kmax: k === 'asc' ? 0.9 : 0.55, fitted: false };
  });
  ['tree', 'asc'].forEach((k) => {
    const b = m.prep[k].box;
    m.vs[k].kmin = Math.min((w - 24) / (b.x1 - b.x0), (h - 24) / (b.y1 - b.y0)) * 0.85;
  });
  const v = m.vs[TM.view], P = m.prep[TM.view];
  if (!v.fitted || TM.cmd === 'fit') {
    const taken = P.list.filter((n) => n.taken);
    tmFit(m, taken.length ? taken : P.list, 36, TM.view === 'asc' ? 0.35 : 0.2);
    v.fitted = true;
  }
  if (TM.cmd === 'all') tmFit(m, P.list, 12);
  else if (TM.cmd === 'in') m.zoomAt(w / 2, h / 2, 1.5);
  else if (TM.cmd === 'out') m.zoomAt(w / 2, h / 2, 1 / 1.5);
  else if (TM.cmd === 'goto') {
    const t = P.list.find((n) => n.id === TM.goto);
    if (t) {
      v.k = Math.max(v.kmin, Math.min(v.kmax, TM.view === 'asc' ? 0.6 : 0.3));
      v.cx = t.x; v.cy = t.y;
      m.sel = t; m.hover = null; m.tipNode = null;
    }
  } else if (TM.cmd === 'find') {
    const hits = tmHits(P.list);
    if (hits.length && hits.length <= 60) tmFit(m, hits, 70, 0.3);
  }
  TM.cmd = null;
  m.hover = m.hover && m.hover.asc === (TM.view === 'asc') ? m.hover : null;
  m.sel = m.sel && m.sel.asc === (TM.view === 'asc') ? m.sel : null;
  m.cv.style.cursor = 'grab';
  tmPaint(m);
}

function tmPaint(m) {
  if (!m.prep || !m.w) return;
  const ctx = m.ctx; if (!ctx) return;
  const v = m.vs[TM.view], P = m.prep[TM.view], w = m.w, h = m.h, k = v.k;
  ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const X = (x) => (x - v.cx) * k + w / 2, Y = (y) => (y - v.cy) * k + h / 2;
  const margin = 24;
  const words = tmWords();
  // where every node is on screen, for hit tests and drawing
  const vis = [];
  P.list.forEach((n) => {
    n.sx = X(n.x); n.sy = Y(n.y);
    n.vis = n.sx > -margin && n.sx < w + margin && n.sy > -margin && n.sy < h + margin;
    if (n.vis) vis.push(n);
  });
  m.vis = vis;
  // links you did not take
  ctx.lineWidth = 1; ctx.strokeStyle = '#212c3a'; ctx.beginPath();
  const colored = { core: [], set1: [], set2: [], set3: [], add: [], drop: [] };
  P.edges.forEach((e) => {
    const a = e[0], b = e[1];
    if (!a.vis && !b.vis && ((a.sx < 0 && b.sx < 0) || (a.sx > w && b.sx > w) || (a.sy < 0 && b.sy < 0) || (a.sy > h && b.sy > h))) return;
    if (a.taken && b.taken && !tmFaded(a) && !tmFaded(b)) {
      const g = a.taken === 'add' || b.taken === 'add' ? 'add' : a.taken === 'drop' || b.taken === 'drop' ? 'drop' : a.taken === 'core' ? b.taken : a.taken;
      colored[g].push(e);
      return;
    }
    ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
  });
  ctx.stroke();
  // nodes you did not take
  vis.forEach((n) => {
    if (n.taken && !tmFaded(n)) return;
    const r = tmRad(n, k);
    ctx.fillStyle = n.kind === 'Normal' ? '#27323f' : '#3a475a';
    if (r < 1.6) ctx.fillRect(n.sx - r, n.sy - r, r * 2, r * 2);
    else { ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill(); }
  });
  // links you took
  ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.8, Math.min(3.4, 70 * k));
  ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
    if (!colored[g].length) return;
    ctx.strokeStyle = TM_COL[g]; ctx.beginPath();
    colored[g].forEach((e) => { ctx.moveTo(e[0].sx, e[0].sy); ctx.lineTo(e[1].sx, e[1].sy); });
    ctx.stroke();
  });
  // nodes you took
  const mine = vis.filter((n) => n.taken && !tmFaded(n));
  ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
    ctx.fillStyle = TM_COL[g]; ctx.strokeStyle = TM_COL[g];
    mine.forEach((n) => {
      if (n.taken !== g) return;
      const r = tmRad(n, k) + 1.6;
      if (n.kind === 'Keystone') {
        ctx.beginPath(); ctx.moveTo(n.sx, n.sy - r * 1.25); ctx.lineTo(n.sx + r * 1.25, n.sy); ctx.lineTo(n.sx, n.sy + r * 1.25); ctx.lineTo(n.sx - r * 1.25, n.sy); ctx.closePath(); ctx.fill();
      } else if (n.kind === 'Socket') {
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.stroke();
        ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(1.2, r * 0.4), 0, 6.2832); ctx.fill();
      } else if (n.kind === 'Class start' || n.kind === 'Ascendancy start') {
        ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 1, 0, 6.2832); ctx.stroke();
        ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(2, r * 0.5), 0, 6.2832); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill();
        if (n.kind === 'Notable') { ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 2.5, 0, 6.2832); ctx.stroke(); }
      }
    });
  });
  // search hits
  const hits = words.length ? vis.filter((n) => words.every((t) => n.hay.includes(t))) : [];
  if (hits.length) {
    ctx.strokeStyle = TM_HIT; ctx.lineWidth = 2;
    hits.forEach((n) => { ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(5, tmRad(n, k) + 4), 0, 6.2832); ctx.stroke(); });
  }
  // names, nearest the top of the list first, skipping any that would overlap
  ctx.font = TM_FONT; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const placed = [];
  const label = (n, color) => {
    if (!n.name) return;
    const tw = ctx.measureText(n.name).width, r = tmRad(n, k) + 1.6;
    const free = (lx) => {
      const box = [lx - 2, n.sy - 8, lx + tw + 2, n.sy + 8];
      if (box[0] < 0 || box[2] > w || box[1] < 0 || box[3] > h) return null;
      if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) return null;
      return box;
    };
    let lx = n.sx + r + 6, box = free(lx);
    if (!box) { lx = n.sx - r - 6 - tw; box = free(lx); }
    if (!box) return;
    placed.push(box);
    ctx.lineWidth = 3; ctx.strokeStyle = '#080b10'; ctx.strokeText(n.name, lx, n.sy);
    ctx.fillStyle = color; ctx.fillText(n.name, lx, n.sy);
  };
  if (hits.length && hits.length <= 40) hits.forEach((n) => label(n, TM_HIT));
  const rank = { Keystone: 0, Notable: 1, Socket: 2, 'Class start': 3, 'Ascendancy start': 3 };
  mine.filter((n) => n.kind in rank).sort((a, b) => rank[a.kind] - rank[b.kind]).forEach((n) => {
    label(n, '#e8edf3');
  });
  // the node under the pointer or tapped
  const cur = m.hover || m.sel;
  if (cur && cur.vis) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cur.sx, cur.sy, tmRad(cur, k) + 5, 0, 6.2832); ctx.stroke();
    m.showTip();
  }
  tmPaintMini(m);
}

function tmPaintMini(m) {
  const c = m.mctx; if (!c || !m.prep || !m.mw) return;
  const P = m.prep[TM.view], v = m.vs[TM.view], b = P.box, dpr = m.dpr;
  const bw = Math.max(b.x1 - b.x0, 1), bh = Math.max(b.y1 - b.y0, 1);
  const mw = m.mw, mh = Math.round(Math.max(48, Math.min(150, mw * bh / bw)));
  if (m.mini.style.height !== mh + 'px') { m.mini.style.height = mh + 'px'; m.mcache = null; }
  const s = Math.min((mw - 10) / bw, (mh - 10) / bh);
  const L = { s, x0: b.x0, y0: b.y0, ox: (mw - bw * s) / 2, oy: (mh - bh * s) / 2 };
  m.mm = L;
  const key = [TM.view, TM.show, TM.plan, mw, mh, dpr].join('|');
  if (!m.mcache || m.mcache.key !== key || m.mcache.rows !== m.prep.rows) {
    const oc = document.createElement('canvas');
    oc.width = Math.round(mw * dpr); oc.height = Math.round(mh * dpr);
    const o = oc.getContext && oc.getContext('2d');
    if (!o) return;
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.fillStyle = '#334155';
    P.list.forEach((n) => { if (!n.taken || tmFaded(n)) o.fillRect((n.x - b.x0) * s + L.ox - 0.4, (n.y - b.y0) * s + L.oy - 0.4, 0.9, 0.9); });
    ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
      o.fillStyle = TM_COL[g];
      P.list.forEach((n) => { if (n.taken === g && !tmFaded(n)) o.fillRect((n.x - b.x0) * s + L.ox - 1, (n.y - b.y0) * s + L.oy - 1, 2, 2); });
    });
    m.mcache = { key, rows: m.prep.rows, oc };
  }
  if (m.mini.width !== Math.round(mw * dpr) || m.mini.height !== Math.round(mh * dpr)) { m.mini.width = Math.round(mw * dpr); m.mini.height = Math.round(mh * dpr); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, m.mini.width, m.mini.height);
  c.drawImage(m.mcache.oc, 0, 0);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const vw = m.w / v.k, vh = m.h / v.k;
  const rx = (v.cx - vw / 2 - b.x0) * s + L.ox, ry = (v.cy - vh / 2 - b.y0) * s + L.oy, rw = vw * s, rh = vh * s;
  c.fillStyle = 'rgba(232,237,243,.10)'; c.strokeStyle = 'rgba(232,237,243,.85)'; c.lineWidth = 1;
  c.beginPath(); c.rect(rx, ry, rw, rh); c.fill(); c.stroke();
}

dash.draw('tree_map', {
  mount: (el) => tmMount(el),
  update: (el, m) => tmUpdate(el, m),
  unmount: (el, m) => { if (m && m.raf) cancelAnimationFrame(m.raf); },
});

dash.draw('tm_find_msg', (el) => {
  const d = dash.data('c_treemap');
  el.textContent = '';
  if (d.status !== 'ok' || !Array.isArray(d.data) || !tmWords().length) return;
  const P = tmPrepare(tmShown(d.data))[TM.view];
  const hits = tmHits(P.list);
  if (!hits.length) { el.textContent = 'Nothing in this part of the tree matches that.'; return; }
  const mine = hits.filter((n) => n.taken).length;
  el.textContent = hits.length + (hits.length === 1 ? ' node matches' : ' nodes match') + ', ' + mine + ' of them taken. ' +
    (hits.length <= 60 ? 'Press Enter to zoom to them.' : 'Type more to narrow it down.');
});

dash.draw('tree_picks', (box) => {
  const r0 = rowsOf('c_treemap');
  box.replaceChildren();
  if (!r0) { box.append(make('span', dash.data('c_treemap').status === 'error' ? 'pg-err' : 'pg-note', dash.data('c_treemap').status === 'error' ? 'The list of nodes did not load.' : 'Loading\u2026')); return; }
  const rec = TM.plan === 'rec';
  const r = rec ? tmPlan(r0, rowsOf('c_upgrades') || []).rows : r0;
  const big = (d) => d.kind === 'Keystone' || d.kind === 'Notable';
  const asc = (d) => Number(d.asc) === 1;
  const chipFor = (d) => {
    const b = make('button', 'tm-pchip' + (d.taken === 'add' ? ' tm-new' : d.taken === 'drop' ? ' tm-gone' : ''));
    b.type = 'button';
    const dot = make('i', 'tm-dot'); dot.style.background = TM_COL[d.taken] || '#475569';
    b.append(dot, make('span', null, d.name));
    b.title = String(d.effect || '').split(' / ').filter(Boolean).join('\n') || d.name;
    b.setAttribute('aria-label', d.name + ', ' + TM_SET[d.taken] + '. Show on the map');
    b.addEventListener('click', () => tmGoTo(Number(d.id), asc(d)));
    return b;
  };
  const group = (title, list) => {
    if (!list.length) return;
    const g = make('div', 'tm-pg');
    g.append(make('h3', null, title + ' (' + list.length + ')'));
    const w = make('div', 'tm-pchips');
    list.slice().sort((a, b) => (a.taken === 'add') - (b.taken === 'add') || String(a.name).localeCompare(String(b.name))).forEach((d) => w.append(chipFor(d)));
    g.append(w);
    box.append(g);
  };
  const kept = r.filter((d) => d.taken && d.taken !== 'drop');
  group('Keystones', kept.filter((d) => d.kind === 'Keystone' && !asc(d)));
  group('Notables', kept.filter((d) => d.kind === 'Notable' && !asc(d)));
  group('Jewel sockets', kept.filter((d) => d.kind === 'Socket' && !asc(d)));
  group('Ascendancy', kept.filter((d) => big(d) && asc(d)));
  if (rec) {
    group('To drop', r.filter((d) => d.taken === 'drop' && big(d)));
    const sa = r.filter((d) => d.taken === 'add' && !big(d)).length, sd = r.filter((d) => d.taken === 'drop' && !big(d)).length;
    if (sa || sd) box.append(make('p', 'tm-pnote', 'Plus ' + [sa ? sa + ' small travel node' + (sa === 1 ? '' : 's') + ' to take' : '', sd ? sd + ' small node' + (sd === 1 ? '' : 's') + ' to drop' : ''].filter(Boolean).join(' and ') + ', shown on the map.'));
  }
  const small = r0.filter((d) => d.taken && d.kind === 'Normal').length;
  if (small) box.append(make('p', 'tm-pnote', small + ' small travel and stat nodes are not listed.'));
});

// controls
function tmSync() {
  document.querySelectorAll('[data-tmplan]').forEach((x) => { const on = x.dataset.tmplan === TM.plan; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmshow]').forEach((x) => { const on = x.dataset.tmshow === TM.show; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmview]').forEach((x) => { const on = x.dataset.tmview === TM.view; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
function tmGoTo(id, asc) {
  TM.show = 'all'; TM.view = asc ? 'asc' : 'tree'; TM.cmd = 'goto'; TM.goto = id;
  tmSync();
  tmDraw(); dash.draw('tm_find_msg');
  const sec = document.getElementById('sec-treemap');
  if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.querySelectorAll('[data-tmplan]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.plan = b.dataset.tmplan === 'rec' ? 'rec' : 'cur';
    tmSync();
    tmDraw(); dash.draw('tm_plan_msg'); dash.draw('tree_picks'); dash.draw('tm_find_msg');
  });
});
document.querySelectorAll('[data-tmshow]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.show = b.dataset.tmshow;
    document.querySelectorAll('[data-tmshow]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    tmDraw();
  });
});
document.querySelectorAll('[data-tmview]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.view = b.dataset.tmview; TM.cmd = 'fit';
    document.querySelectorAll('[data-tmview]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    tmDraw(); dash.draw('tm_find_msg');
  });
});
[['tm-in', 'in'], ['tm-out', 'out'], ['tm-fit', 'fit'], ['tm-all', 'all']].forEach(([id, cmd]) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', () => { TM.cmd = cmd; tmDraw(); });
});
document.querySelectorAll('[data-tmcmd]').forEach((b) => b.addEventListener('click', () => { TM.cmd = b.dataset.tmcmd; tmDraw(); }));
const tmFind = document.getElementById('tm-find');
if (tmFind) {
  tmFind.addEventListener('input', () => { TM.q = tmFind.value; tmDraw(); dash.draw('tm_find_msg'); });
  tmFind.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); TM.cmd = 'find'; tmDraw(); } });
}

const TABS = Array.from(document.querySelectorAll('.nj-tabbtn'));
/* Five tabs. Build ('health') holds the health checks, PoB config, and this character's own settings; older links
   to the config or settings tabs open Build at that part. */
const TAB_ALIAS = { config: ['health', 'sec-config'], settings: ['health', 'sec-charset'], update: ['health', null] };
function selectTab(id) {
  const al = TAB_ALIAS[id]; let jump = null;
  if (al) { id = al[0]; jump = al[1]; }
  TABS.forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('.nj-tab').forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.hidden = !on; });
  if (id === 'tree') { tmDraw(); dash.draw('tm_find_msg'); }
  if (jump) { const el = document.getElementById(jump); if (el && el.scrollIntoView) setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }
}
TABS.forEach((b, i) => {
  b.addEventListener('click', () => selectTab(b.dataset.tab));
  b.addEventListener('keydown', (e) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!k) return;
    const nb = TABS[(i + k + TABS.length) % TABS.length];
    nb.focus(); selectTab(nb.dataset.tab); e.preventDefault();
  });
});


/* ===== src/character.js ===== */
/* ===================== One layout for every character ===================== */
function setChar(id) {
  const cur = activeChar();
  if ((id || null) === cur) return;
  GS.main.selKey = null; GS.main.wset = 1;
  dash.setParams({ char: id || null });
}
function openChar(id) { rememberChar(id); setChar(id); const t = charSet(id || 'main').tab; selectTab(TAB_KEYS.indexOf(t) >= 0 ? t : 'overview'); showView('char'); }
// words written for one kind of character: show the ones that fit the character on screen, and the sections only an added character's analysis fills
dash.onData(() => {
  const added = isAdded();
  document.querySelectorAll('.pg').forEach((p) => p.classList.toggle('nj-isadded', added));
  document.querySelectorAll('[data-for]').forEach((e) => { e.hidden = e.dataset.for === 'file' ? added : (e.dataset.for === 'added') !== added; });
  const rk = dash.data('c_risks'), pk = dash.data('c_picks');
  document.querySelectorAll('#sec-risks').forEach((s) => { s.hidden = !(rk.status === 'ok' && rk.data.length); });
  document.querySelectorAll('#sec-passpicks').forEach((s) => { s.hidden = !(added && pk.status === 'ok' && pk.data.length); });
});
dash.draw('char_name', (el) => {
  const r = rowsOf('c_run');
  el.textContent = r && r[0] && r[0].name ? r[0].name : '\u2014';
});
dash.draw('char_basis', (el) => {
  const r = rowsOf('c_run');
  if (!r || !r[0] || !isAdded()) { el.textContent = ''; return; }
  const x = r[0];
  el.textContent = [x.basis, x.pob_data ? 'Engine: ' + x.pob_data + '.' : '', x.budget_used ? 'Budget used: ' + x.budget_used + '.' : '', x.built_at ? 'Analysed ' + fmtDate(x.built_at) + '.' : ''].filter(Boolean).join(' ');
});
dash.draw('risk_body', (tb) => {
  const r = rowsOf('c_risks');
  tb.replaceChildren();
  if (!r) return;
  const cls = { critical: 'pg-c-over', high: 'pg-c-over', medium: 'pg-c-check', info: 'pg-c-keep' };
  r.forEach((d) => {
    const tr = make('tr', d.severity === 'critical' ? 'pg-hot' : '');
    const s = make('td'); s.append(chip(String(d.severity || '').replace(/^./, (c) => c.toUpperCase()), cls[d.severity] || 'pg-c-keep')); tr.append(s);
    tr.append(make('td', 'pg-strong', d.title), make('td', 'pg-detail', d.summary), make('td', 'pg-detail', d.mitigation));
    tb.append(tr);
  });
});
dash.draw('pass_body', (tb) => {
  const r = rowsOf('c_picks');
  tb.replaceChildren();
  if (!r) return;
  r.forEach((d) => {
    const tr = make('tr');
    tr.append(make('td', null, d.kind), make('td', 'pg-strong', d.name), make('td', 'pg-num', d.points == null ? '\u2014' : String(d.points)),
      make('td', 'pg-detail', d.stats), make('td', 'pg-num', d.gain || '\u2014'), make('td', 'pg-num', d.gold == null ? '\u2014' : fmtInt(d.gold)));
    tb.append(tr);
  });
});
// an added character's gear: read from its saved build code (as the home page's basic view does), flagged from its upgrade list
function addedGear(box) {
  box.replaceChildren();
  const row = metaRow();
  if (!row || !row.code) { box.append(make('span', 'pg-note', row ? 'No build code is saved yet: use Update code at the top.' : 'Loading\u2026')); return; }
  const id = row.id;
  const c = profileCache[row.id];
  if (!c || c.code !== row.code) {
    box.append(make('p', 'pg-note', 'Reading the saved build\u2026'));
    const code = row.code;
    decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
      .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
      .then(() => dash.draw('gear_cards'));
    return;
  }
  if (c.err) { box.append(make('span', 'pg-err', 'The saved build could not be read: ' + c.err)); return; }
  if (!c.P) { box.append(make('p', 'pg-note', 'Reading the saved build\u2026')); return; }
  const items = itemsFromProfile(c.P);
  const up = rowsOf('c_upgrades') || [];
  const words = (s) => String(s || '').toLowerCase();
  Object.keys(items).forEach((k) => {
    const it = items[k], sl = words(it.slot);
    const word = sl.split(' ')[0];
    const hit = up.filter((u) => u.slot && (words(u.slot) === sl || (!/^ring|^weapon/.test(sl) && words(u.slot).indexOf(word) >= 0) || (/^weapon/.test(sl) && /weapon/.test(words(u.slot)))));
    const todo = hit.find((u) => !DONE_COST[u.cost] && u.cost !== 'Done');
    const keep = hit.find((u) => DONE_COST[u.cost]);
    if (todo) { it.flag = todo.upgrade + (todo.gain_map != null ? ': ' + signPct(todo.gain_map) + ' DPS' + (todo.gain_ehp != null ? ', ' + signPct(todo.gain_ehp) + ' EHP' : '') : '') + '. See Upgrade next.'; it.priority = todo.do_now ? 'High' : 'Low'; }
    else if (keep) { it.flag = keep.upgrade + '.'; it.priority = 'Keep'; }
  });
  renderGear(box, items, up, GS.main, HANDS_UP, Object.keys(items).filter((k) => /^jewel/.test(k)), () => dash.draw('gear_cards'));
}

/* ===================== Build code, analysis status and PoB config, per character ===================== */
const MAIN_DOC = 'data/team/meta/main';
function cfgHash(o) { const x = o || {}; return fnv(JSON.stringify(Object.keys(x).sort().map((k) => [k, x[k]]))); }
function cfgOf(v) { const o = asObj(v); return o || {}; }
// One rule for "changed since the last analysis", used by the home cards and the character view.
// doc = the character's saved document, a = its analysis, analysedAt = when it was analysed (null if never).
function changedSince(doc, a, analysedAt) {
  if (!analysedAt) return { code: false, config: false };
  const code = !!doc.code && (a.code_hash ? fnv(String(doc.code)) !== a.code_hash : !!(doc.code_at && doc.code_at > analysedAt));
  const config = cfgHash(cfgOf(doc.config_json)) !== (a.config_hash || cfgHash({}));
  return { code, config };
}
// one row about the character on screen: its code, when it changed, when it was analysed, and what differs since
dash.calc('c_meta', {
  inputs: ['maindoc', 'uploads', 'run'],
  title: 'Build code and analysis status',
  description: 'When the character\u2019s build code was last updated and analysed, and whether its code or config settings changed since.',
  fn: (maindoc, uploads, run) => {
    const id = activeChar();
    if (!id) {
      const m = maindoc[0] || {}, a = asObj(m.analysis) || {}, cfg = cfgOf(m.config_json);
      const snap = run[0] ? run[0].snapshot_at : null;
      const analysed = a.done_at || snap;
      const ch = changedSince(m, a, analysed);
      return [{ id: 'main', path: MAIN_DOC, exists: !!maindoc[0], code: m.code || '', code_at: m.code_at || null, analysed_at: analysed || null,
        status: a.status === 'requested' || a.status === 'running' ? a.status : 'done', requested_at: a.requested_at || null, progress: a.progress || null, last_error: typeof a.last_error === 'string' ? a.last_error : null,
        code_changed: ch.code, config_json: JSON.stringify(cfg), config_n: Object.keys(cfg).length,
        config_changed: ch.config }];
    }
    const u = (charRows(uploads) || []).find((x) => x.id === id);
    if (!u) return [];
    const a = u.analysis || {}, cfg = cfgOf(u.config_json), ch = changedSince(u, a, a.done_at || null);
    return [{ id: u.id, path: STORE_PATH + '/' + u.id, exists: true, code: u.code || '', code_at: u.code_at || u.added_at || null, analysed_at: a.done_at || null,
      status: a.status === 'requested' || a.status === 'running' ? a.status : a.status === 'done' ? 'done' : 'none', requested_at: a.requested_at || null, progress: a.progress || null, last_error: typeof a.last_error === 'string' ? a.last_error : null,
      code_changed: ch.code, config_json: JSON.stringify(cfg), config_n: Object.keys(cfg).length,
      config_changed: ch.config }];
  }
});
function metaRow() { const r = rowsOf('c_meta'); return r && r[0] ? r[0] : null; }
async function writeCharDoc(M, patch) {
  const db = await claude.use('db');
  if (!db) throw new Error('Saving is not available in this view.');
  if (M.exists) await db.doc(M.path).update(patch);
  else await db.doc(M.path).set(patch);
}
let codeMsg = '', cfgMsg = '';
dash.draw('code_status', (el) => {
  const M = metaRow();
  el.replaceChildren();
  if (!M) { el.textContent = '\u2014'; return; }
  el.append(make('span', null, 'Analysed ' + (M.analysed_at ? ageText(M.analysed_at) : 'not yet')), make('span', 'nj-sep', ' \u00b7 '),
    make('span', null, 'code updated ' + (M.code_at ? ageText(M.code_at) : 'never')));
  const what = [M.code_changed ? 'new code' : '', M.config_changed ? M.config_n + ' config setting' + (M.config_n === 1 ? '' : 's') : ''].filter(Boolean);
  if (M.status === 'running') { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Analysing now')); }
  else if (M.status === 'requested') { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Analysis requested: send the message in the Claude chat')); }
  else if (what.length) { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Changed since the analysis: ' + what.join(', '))); }
});
let showChatLink = false;
dash.draw('code_msg', (el) => { const M = metaRow(); el.textContent = codeMsg || (M && M.last_error && M.status !== 'running' ? 'Last analysis did not finish: ' + M.last_error : ''); if (showChatLink && lastChat) el.append(' ', chatLink()); if (ownerReqCode && M && ownerReqCode.id === M.id) el.append(ownerBox(ownerReqCode)); });
function askOwnerCode(M, code, note) { ownerReqCode = { id: M.id, name: M.name || (M.id === 'main' ? 'Eviscerate Duelist' : ''), code: code || M.code || '', isNew: false, note: note || '', redraw: () => dash.draw('code_msg') }; codeMsg = ''; showChatLink = false; document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; }); dash.draw('code_msg'); }
document.querySelectorAll('#code-open').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = !s.hidden; });
  document.querySelectorAll('#code-in').forEach((t) => { t.value = ''; });
  codeMsg = ''; showChatLink = false; ownerReqCode = null; dash.draw('code_msg');
}));
document.querySelectorAll('#code-cancel').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = true; });
}));
document.querySelectorAll('#code-save').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow(), t = document.querySelector('#code-in');
  const txt = t ? t.value.trim() : '';
  if (!M || !txt) { codeMsg = 'Paste a Path of Building code first.'; dash.draw('code_msg'); return; }
  btn.disabled = true;
  try {
    const xml = await decodeBuild(txt);
    const P = parseProfile(xml);
    const code = /^</.test(txt) ? await encodeBuild(xml) : txt.replace(/\s+/g, '');
    if (viewOnly()) { btn.disabled = false; askOwnerCode(M, code); return; }
    const now = new Date().toISOString();
    const patch = M.id === 'main' ? { code, code_at: now }
      : { code, code_at: now, cls: P.cls, asc: P.asc, level: P.level, main_skill: P.mainSkill, items: Object.keys(P.items).length, groups: P.groups.length };
    await writeCharDoc(M, patch);
    codeMsg = 'Saved: level ' + (P.level || '?') + ' ' + (P.asc || P.cls) + ', main skill ' + (P.mainSkill || 'unknown') + '. Tap Analyse to rerun the numbers with it.';
    document.querySelectorAll('#code-in').forEach((x) => { x.value = ''; });
  } catch (e) {
    if (deniedErr(e)) { setupEdit = false; btn.disabled = false; let c = ''; try { c = /^</.test(txt) ? '' : txt.replace(/\s+/g, ''); } catch (x) { c = ''; } askOwnerCode(M, c || txt); return; }
    codeMsg = 'Not saved: ' + (e && e.message ? e.message : 'that code could not be read');
  }
  btn.disabled = false;
  dash.draw('code_msg');
}));
document.querySelectorAll('#char-analyse').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow();
  if (!M) return;
  if (viewOnly()) { askOwnerCode(M, M.code); return; }
  if (M.code) openChat(M.id, M.name || (M.id === 'main' ? 'Eviscerate Duelist' : ''));
  await analyseNow(M, btn);
}));
async function analyseNow(M, btn) {
  if (!M.code) { codeMsg = 'Paste a Path of Building code with Update code first, then press Analyse.'; document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; }); dash.draw('code_msg'); return; }
  if (M.status === 'running' && M.progress && M.progress.updated_at && Date.now() - Date.parse(M.progress.updated_at) < 45 * 60000) { codeMsg = 'Claude is already analysing this character.'; dash.draw('code_msg'); return; }
  if (btn) btn.disabled = true;
  if (!lastChat) lastChat = chatUrl(M.id, M.name);
  try {
    await writeCharDoc(M, { analysis: { status: 'requested', requested_at: new Date().toISOString(), last_error: null } });
    codeMsg = 'Send the message in the Claude chat that opened (it is also copied). About 10 minutes later this page fills in by itself.';
    showChatLink = true;
  } catch (e) {
    if (deniedErr(e)) { setupEdit = false; if (btn) btn.disabled = false; askOwnerCode(M, M.code); return; }
    codeMsg = 'Could not save the request: ' + (e && e.message ? e.message : 'unknown error');
  }
  if (btn) btn.disabled = false;
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; });
  dash.draw('code_msg');
}

// ----- the PoB Configuration tab, per character
const CFG = { all: false, q: '', changed: false };
const DECODING = new Set();
function cfgFile(M) {
  // the settings saved in the build itself, read from its code in this browser
  if (!M || !M.code) return { ok: true, cfg: {}, gems: [], none: true };
  const c = profileCache[M.id];
  if (!c || c.code !== M.code) {
    const id = M.id, code = M.code, k = id + ':' + code.length + ':' + fnv(code);
    if (!DECODING.has(k)) {
      DECODING.add(k);
      decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
        .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
        .then(() => { DECODING.delete(k); dash.draw('cfg_panel'); dash.draw('gear_cards'); dash.draw('quest_sum'); });
    }
    return { ok: false };
  }
  if (c.err) return { ok: true, cfg: {}, gems: [], err: c.err };
  return { ok: true, cfg: Object.assign({}, c.P.config || {}, c.P.quests || {}), gems: c.P.gemNames || [] };
}
// PoB's Quest Rewards section (Modules/ConfigOptions.lua and Data/QuestRewards.lua in PathOfBuilding-PoE2): a tick for each fixed
// reward, on by default, and a list for each choice, Nothing by default. Option text is PoB's own, so a saved value loads in PoB.
const QUEST_SECTION = 'Quest Rewards';
const QUEST_RAW = [
  ['Act 1', 'Clearfell', 'Beira', '+10% to Cold Resistance'],
  ['Act 1', 'Freythorn', 'King In The Mists', '+30 to Spirit'],
  ['Act 1', 'Ogham Manor', 'Candlemass', '+20 to maximum Life'],
  ['Act 2', 'Valley of the Titans', 'Medallion', ['30% increased Charm Charges Gained\n\t+1 Charm Slot', '30% increased Charm Effect Duration\n\t+1 Charm Slot']],
  ['Act 2', 'Spires of Deshar', 'Sisters of Garukhan Shrine', '+10% to Lightning Resistance'],
  ['Act 3', 'Azak Bog', 'Ignagduk', '+30 to Spirit'],
  ['Act 3', 'Venom Crypts', 'Venom Draught', ['25% increased Stun Threshold', '30% increased Elemental Ailment Threshold', '25% increased Mana Regeneration Rate']],
  ['Act 3', 'Jiquani\'s Machinarium', 'Blackjaw', '+10% to Fire Resistance'],
  ['Act 4', 'Eye of Hinekora', 'Silent Hall', '5% increased Maximum Mana'],
  ['Act 4', 'Eye of Hinekora', 'Tribal Medicine', ['30% increased Global Armour, Evasion and Energy Shield', '+15% of Armour also applies to Elemental Damage\n\tGain Deflection Rating equal to 12% of Evasion Rating\n\t12% faster start of Energy Shield Recharge']],
  ['Act 4', 'Halls Of The Dead', 'Tawhoa\'s Test', ['+5 to Dexterity', '+5% to Lightning Resistance']],
  ['Act 4', 'Halls Of The Dead', 'Tasalio\'s Test', ['+5 to Intelligence', '+5% to Cold Resistance']],
  ['Act 4', 'Halls Of The Dead', 'Ngamahu\'s Test', ['+5 to Strength', '+5% to Fire Resistance']],
  ['Act 4', 'Abandoned Prison', 'Goddess of Justice', ['30% increased Life Recovery from Flasks', '30% increased Mana Recovery from Flasks']],
  ['Interlude 2', 'Khari Crossing', 'Molten Shrine', '5% increased maximum Life'],
  ['Interlude 2', 'Qimah', 'Seven Pillars', ['+5% to all Elemental Resistances', '3% increased Movement Speed', '15% increased Global Armour, Evasion and Energy Shield', '20% increased Presence Area Of Effect', '12% increased Cooldown Recovery Rate', '+5 to all Attributes', '5% increased Experience Gain\n\t-5% to all Elemental Resistances\n\t3% reduced Movement Speed\n\t15% reduced Global Armour, Evasion and Energy Shield\n\t20% reduced Presence Area Of Effect\n\t12% reduced Cooldown Recovery Rate\n\t5% reduced Attributes']],
  ['Interlude 3', 'Kriar Village', 'Lythara', '+40 to Spirit']
];
const oneLine = (t) => String(t).replace(/\s*\n\s*/g, ', ');
const QUEST_OPTS = QUEST_RAW.map(([act, area, info, r]) => {
  const o = { var: 'quest' + act + area + info, label: act + ': ' + area + ' \u2013 ' + info, section: QUEST_SECTION, shown_if: '', placeholder: null };
  if (Array.isArray(r)) return Object.assign(o, { type: 'list', default_index: 1, choices: JSON.stringify([{ label: 'Nothing', val: 'None' }].concat(r.map((x) => ({ label: oneLine(x), val: x })))) });
  return Object.assign(o, { type: 'check', default: true, label: o.label + ' (' + r + ')' });
});
// The picks the Duelist's analysis measured (+6.1% EHP, cold capped, +5 Strength); the medallion keeps what the build already has.
const QUEST_PICKS = {
  'questAct 3Venom CryptsVenom Draught': '25% increased Stun Threshold',
  'questAct 4Eye of HinekoraTribal Medicine': '30% increased Global Armour, Evasion and Energy Shield',
  'questAct 4Halls Of The DeadTawhoa\'s Test': '+5% to Lightning Resistance',
  'questAct 4Halls Of The DeadTasalio\'s Test': '+5% to Cold Resistance',
  'questAct 4Halls Of The DeadNgamahu\'s Test': '+5 to Strength',
  'questAct 4Abandoned PrisonGoddess of Justice': '30% increased Life Recovery from Flasks',
  'questAct 2Valley of the TitansMedallion': '30% increased Charm Charges Gained\n\t+1 Charm Slot'
};
const questInfo = (o) => o.label.split(' \u2013 ')[1].replace(/ \(.*$/, '');
const squash = (t) => String(t).replace(/\s+/g, ' ').trim();
function listVal(o, x) {
  // a saved choice can differ from PoB's text only in spacing; show it as the matching choice
  const ch = JSON.parse(o.choices || '[]');
  if (ch.some((c) => c.val === x)) return x;
  const m = ch.find((c) => typeof c.val === 'string' && typeof x === 'string' && squash(c.val) === squash(x));
  return m ? m.val : x;
}
// what each quest reward is set to now (saved change, else the build file, else PoB's default), and whether it counts as taken
function questState(M) {
  const F = cfgFile(M), file = F.ok ? F.cfg : {}, saved = cfgOf(M.config_json);
  const rows = QUEST_OPTS.map((o) => {
    const x = o.var in saved ? saved[o.var] : o.var in file ? file[o.var] : cfgDefault(o);
    return { o, x, taken: o.type === 'check' ? x !== false : (x != null && x !== '' && x !== 'None') };
  });
  // What the switch covers: every campaign choice (Acts 1 to 4, which poe2brain checks), and a fixed reward only where this
  // character's analysis flags it ("Quest reward: Molten Shrine"). A fixed reward the file has off can already be counted
  // another way (the Duelist's file has every one off but PoB still gives it 100 Spirit and capped resistances), so the switch
  // never ticks one the analysis did not flag.
  const flagged = new Set((rowsOf('c_checks') || []).map((c) => (/^Quest reward:\s*(.+)$/i.exec(String(c.check)) || [])[1]).filter(Boolean).map((t) => t.trim().toLowerCase()));
  rows.forEach((r) => { r.target = r.o.type === 'list' ? !/^questInterlude/.test(r.o.var) : flagged.has(questInfo(r.o).toLowerCase()); });
  const tg = rows.filter((r) => r.target);
  return { ready: F.ok, rows, saved, target: tg, on: tg.every((r) => r.taken), changed: rows.filter((r) => r.o.var in saved).length };
}
async function questsAll(on) {
  const M = metaRow(); if (!M) return;
  const Q = questState(M), next = Object.assign({}, Q.saved);
  // off goes back to the quest rewards the last analysis used (the build file plus any it set), so nothing else moves
  const { a } = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []);
  const W = a.whatif || (a.detail && a.detail.whatif) || {}, used = W.config_used || {};
  QUEST_OPTS.forEach((o) => { if (o.var in used) next[o.var] = used[o.var]; else delete next[o.var]; });
  if (on) Q.target.forEach((r) => {
    if (r.o.var in next) return; // a choice the analysis used stays
    if (r.o.type === 'check') { if (!r.taken) next[r.o.var] = true; }
    else if (!r.taken) next[r.o.var] = QUEST_PICKS[r.o.var] || JSON.parse(r.o.choices)[1].val;
  });
  try { await writeCharDoc(M, { config_json: JSON.stringify(next) }); cfgMsg = ''; }
  catch (e) { cfgMsg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error'); }
  dash.draw('cfg_status'); dash.draw('quest_sum');
}
dash.draw('quest_sum', (el) => {
  const M = metaRow();
  const sw = document.querySelectorAll('#cfg-quests');
  if (!M) { el.textContent = '\u2014'; return; }
  const Q = questState(M);
  if (!Q.ready) { el.textContent = 'Reading the build\u2019s quest rewards\u2026'; return; }
  sw.forEach((i) => { i.checked = Q.on; i.disabled = !Q.target.length; });
  const ch = Q.rows.filter((r) => r.o.type === 'list' && r.target), chLeft = ch.filter((r) => !r.taken).map((r) => questInfo(r.o));
  const fxOff = Q.rows.filter((r) => r.o.type === 'check' && !r.taken), fxFix = fxOff.filter((r) => r.target).map((r) => questInfo(r.o));
  const fxRest = fxOff.filter((r) => !r.target).length;
  el.textContent = 'Campaign choices: ' + (ch.length - chLeft.length) + ' of ' + ch.length + ' picked' + (chLeft.length ? ' (not: ' + chLeft.join(', ') + ')' : '') + '.'
    + (fxFix.length ? ' Fixed rewards the analysis says are missing: ' + fxFix.join(', ') + '.' : '')
    + (fxRest ? ' ' + fxRest + ' fixed reward' + (fxRest === 1 ? ' is' : 's are') + ' off in the build file but not flagged, so PoB is likely counting ' + (fxRest === 1 ? 'it' : 'them') + ' another way; the switch leaves ' + (fxRest === 1 ? 'it' : 'them') + ' alone.' : '')
    + (Q.changed ? ' ' + Q.changed + ' changed from the build file.' : '');
});
document.querySelectorAll('#cfg-quests').forEach((i) => i.addEventListener('change', () => { i.disabled = true; questsAll(i.checked); }));

function cfgDefault(o) {
  if (o.type === 'check') return o.default === true;
  if (o.type === 'list') { const ch = JSON.parse(o.choices || '[]'); const i = (o.default_index || 1) - 1; return ch[i] ? ch[i].val : (ch[0] ? ch[0].val : ''); }
  return o.default != null ? o.default : null;
}
function cfgShown(o, val, gems) {
  if (!o.shown_if) return true;
  return o.shown_if.split('; ').every((c) => {
    const [k, v] = [c.slice(0, c.indexOf(':')), c.slice(c.indexOf(':') + 1)];
    const any = v.split('|');
    if (k === 'ifOption') return any.some((x) => !!val(x));
    if (k === 'ifSkill') return any.some((x) => gems.indexOf(x.toLowerCase()) >= 0);
    return false;
  });
}
async function cfgSave(v, value, o) {
  const M = metaRow(); if (!M) return;
  const F = cfgFile(M), file = F.ok ? F.cfg : {}, saved = cfgOf(M.config_json);
  const next = Object.assign({}, saved);
  const fileV = v in file ? file[v] : cfgDefault(o);
  if (value === fileV || (value === '' && fileV == null) || (value === false && fileV == null && o.type === 'check')) delete next[v]; else next[v] = value;
  try { await writeCharDoc(M, { config_json: JSON.stringify(next) }); cfgMsg = ''; }
  catch (e) { cfgMsg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error'); }
  dash.draw('cfg_status');
}
dash.draw('cfg_status', (el) => {
  const M = metaRow();
  if (cfgMsg) { el.textContent = cfgMsg; return; }
  if (!M) { el.textContent = '\u2014'; return; }
  const n = M.config_n;
  el.textContent = (n ? n + ' setting' + (n === 1 ? '' : 's') + ' changed from the build file. ' : 'Using the settings saved in the build file. ')
    + (M.config_changed ? 'That differs from the last analysis, so tap Analyse at the top to rerun the numbers and recommendations with them.' : 'The numbers on the other tabs use these settings.');
});
dash.draw('cfg_panel', {
  mount: (el) => ({ key: '', inputs: new Map() }),
  update: (el, S) => {
    const M = metaRow(), od = dash.data('configopts');
    if (!M || od.status !== 'ok') { el.replaceChildren(make('span', od.status === 'error' ? 'pg-err' : 'pg-note', od.status === 'error' ? 'The config options did not load.' : 'Loading\u2026')); S.key = ''; return; }
    const F = cfgFile(M);
    if (!F.ok) { el.replaceChildren(make('span', 'pg-note', 'Reading the build\u2019s settings\u2026')); S.key = ''; return; }
    const saved = cfgOf(M.config_json), file = F.cfg;
    const opts = od.data.filter((o) => o.section !== QUEST_SECTION).concat(QUEST_OPTS);
    const byVar = new Map(opts.map((o) => [o.var, o]));
    const val = (v) => (v in saved ? saved[v] : v in file ? file[v] : byVar.has(v) ? cfgDefault(byVar.get(v)) : null);
    const q = CFG.q.toLowerCase();
    const show = (o) => (CFG.changed ? o.var in saved : q ? (o.label + ' ' + o.var).toLowerCase().indexOf(q) >= 0 : (CFG.all || o.var in saved || o.var in file || cfgShown(o, val, F.gems)));
    const list = opts.filter(show);
    const TE0 = toggleEffects();
    const key = [M.id, M.code.length, CFG.all, CFG.changed, q, list.map((o) => o.var).join(','), TE0.W ? TE0.map.size + ':' + TE0.W.base.dps : ''].join('|');
    if (key === S.key) {
      // only refresh values, and never under the reader's cursor
      S.inputs.forEach((inp, v) => {
        if (document.activeElement === inp) return;
        const x = val(v), o = byVar.get(v);
        if (o.type === 'check') inp.checked = !!x; else if (o.type === 'list') inp.value = JSON.stringify(listVal(o, x)); else inp.value = x == null ? '' : String(x);
        const row = inp.closest('.cfg-row'); if (row) row.classList.toggle('cfg-set', v in saved);
      });
      return;
    }
    S.key = key; S.inputs = new Map();
    el.replaceChildren();
    if (F.none) el.append(make('p', 'pg-note', 'No build code is saved for this character yet, so these are PoB\u2019s defaults. Use Update code at the top to load the settings from your file.'));
    if (F.err) el.append(make('p', 'pg-err', 'The build code could not be read: ' + F.err));
    const hidden = opts.length - list.length;
    const secs = ['General', 'Skill Options', 'When In Combat', 'For Effective DPS', 'Enemy Stats', QUEST_SECTION];
    secs.forEach((sn, si) => {
      const items = list.filter((o) => o.section === sn);
      if (!items.length) return;
      const det = make('details', 'cfg-sec'); det.open = !!q || si === 0 || sn === 'For Effective DPS' || sn === 'Enemy Stats';
      det.append(make('summary', null, sn + ' (' + items.length + ')'));
      items.forEach((o) => {
        const row = make('label', 'cfg-row' + (o.var in saved ? ' cfg-set' : ''));
        let inp;
        if (o.type === 'check') { inp = make('input'); inp.type = 'checkbox'; inp.checked = !!val(o.var); inp.addEventListener('change', () => cfgSave(o.var, inp.checked, o)); row.append(inp, make('span', 'cfg-l', o.label)); }
        else if (o.type === 'list') {
          inp = make('select', 'dash-select cfg-sel');
          JSON.parse(o.choices || '[]').forEach((c) => { const op = new Option(c.label, JSON.stringify(c.val)); inp.append(op); });
          inp.value = JSON.stringify(listVal(o, val(o.var)));
          inp.addEventListener('change', () => cfgSave(o.var, JSON.parse(inp.value), o));
          row.append(make('span', 'cfg-l', o.label), inp);
        } else {
          inp = make('input', 'nj-input cfg-num'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.step = o.type === 'float' ? '0.1' : '1';
          const x = val(o.var); inp.value = x == null ? '' : String(x);
          if (o.placeholder != null) inp.placeholder = String(o.placeholder);
          inp.addEventListener('change', () => { const s = inp.value.trim(); cfgSave(o.var, s === '' ? '' : Number(s), o); });
          row.append(make('span', 'cfg-l', o.label), inp);
        }
        row.title = o.var + (o.shown_if ? ' \u00b7 PoB shows this when: ' + o.shown_if : '');
        const TE = toggleEffects();
        if (TE.W) {
          const ts = (TE.W.toggles || []).filter((t) => t.var === o.var);
          if (ts.length) {
            const lab = row.querySelector('.cfg-l');
            const txt = ts.slice(0, 3).map((t) => (ts.length > 1 || o.type !== 'check' ? String(t.value) + ': ' : '') + signPct((t.dps / TE.W.base.dps - 1) * 100) + ' DPS' + (Math.abs(t.ehp / TE.W.base.ehp - 1) >= 0.0005 ? ', ' + signPct((t.ehp / TE.W.base.ehp - 1) * 100) + ' EHP' : '')).join(' \u00b7 ');
            if (lab) lab.append(make('small', 'cfg-eff', txt));
          }
        }
        S.inputs.set(o.var, inp);
        det.append(row);
      });
      el.append(det);
    });
    if (!q && !CFG.all && hidden > 0) el.append(make('p', 'tm-pnote', hidden + ' more options only apply with certain skills, passives or items, which PoB checks against the whole build. Tick \u201cShow every option\u201d to see them all.'));
    if (!list.length) el.append(make('p', 'pg-note', 'No option matches that.'));
  }
});
document.querySelectorAll('#cfg-find').forEach((inp) => inp.addEventListener('input', () => { CFG.q = inp.value.trim(); dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-all').forEach((inp) => inp.addEventListener('change', () => { CFG.all = inp.checked; dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-changed').forEach((inp) => inp.addEventListener('change', () => { CFG.changed = inp.checked; dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-reset').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow(); if (!M) return;
  btn.disabled = true;
  try { await writeCharDoc(M, { config_json: '{}' }); cfgMsg = ''; } catch (e) { cfgMsg = 'Not reset: ' + (e && e.message ? e.message : 'unknown error'); }
  btn.disabled = false; dash.draw('cfg_status');
}));


/* ===== src/whatif.js ===== */
/* ===================== Instant what-ifs from pre-measured config toggles ===================== */
// An analysis may save analysis.whatif = {
//   base: {dps, ehp, phys_max_hit},                       // the analysed setup
//   config_used: {var: value},                           // the config changes that setup had on top of the build file
//   toggles: [{var, value, label, dps, ehp, phys_max_hit, gains: {rank: [dps_pct, ehp_pct]}}],  // one option changed alone
//   presets: [{name, note, config: {var: value}, dps, ehp, phys_max_hit, gains}] }             // whole setups measured exactly
function whatifOf(uploads, maindoc) {
  const id = activeChar();
  if (!id) { const m = (maindoc && maindoc[0]) || {}; return { a: asObj(m.analysis) || {}, cfg: cfgOf(m.config_json) }; }
  const u = (charRows(uploads) || []).find((x) => x.id === id);
  return u ? { a: u.analysis || {}, cfg: cfgOf(u.config_json) } : { a: {}, cfg: {} };
}
function sameCfg(a, b) { return cfgHash(a) === cfgHash(b); }
function scenarioOf(uploads, maindoc) {
  const { a, cfg } = whatifOf(uploads, maindoc);
  const W = a.whatif || (a.detail && a.detail.whatif) || null;
  const used = (W && W.config_used) || {};
  // the analysis records the config it measured as a hash; a match means nothing changed since, whatever config_used lists
  if (sameCfg(cfg, used) || (a.config_hash && cfgHash(cfg) === a.config_hash)) return { mode: 'analysed' };
  if (!W || !W.base) return { mode: 'unmeasured', diffs: Object.keys(cfg).length };
  const preset = (W.presets || []).find((p) => sameCfg(p.config || {}, cfg));
  if (preset) return { mode: 'exact', label: preset.name, dps: preset.dps, ehp: preset.ehp, phys: preset.phys_max_hit, base: W.base, gains: preset.gains || {} };
  const keys = Array.from(new Set(Object.keys(cfg).concat(Object.keys(used))));
  const diffs = keys.filter((k) => JSON.stringify(cfg[k]) !== JSON.stringify(used[k])).map((k) => ({ var: k, value: k in cfg ? cfg[k] : null }));
  const hits = diffs.map((d) => (W.toggles || []).find((t) => t.var === d.var && JSON.stringify(t.value) === JSON.stringify(d.value)));
  const known = hits.filter(Boolean), missing = diffs.filter((d, i) => !hits[i]).map((d) => d.var);
  if (!known.length) return { mode: 'unmeasured', diffs: diffs.length, missing };
  const B = W.base;
  const f = (k) => known.reduce((x, t) => x * (B[k] ? t[k] / B[k] : 1), 1);
  const gains = {};
  const ranks = new Set(); known.forEach((t) => Object.keys(t.gains || {}).forEach((r) => ranks.add(r)));
  ranks.forEach((r) => {
    let d = 0, e = 0, n = 0;
    known.forEach((t) => { const g = (t.gains || {})[r]; if (g) { d += g[0]; e += g[1]; n += 1; } });
    if (n) gains[r] = [d / n, e / n];
  });
  const exact = known.length === 1 && diffs.length === 1;
  return { mode: exact ? 'exact' : 'estimate', label: exact ? known[0].label : known.length + ' changes combined', dps: B.dps * f('dps'), ehp: B.ehp * f('ehp'),
    phys: B.phys_max_hit ? B.phys_max_hit * f('phys_max_hit') : null, base: B, gains: exact ? (known[0].gains || {}) : gains, missing };
}
dash.calc('c_scenario', {
  inputs: ['uploads', 'maindoc'],
  title: 'Numbers with your config changes',
  description: 'Exact when the settings match a measured toggle or preset; otherwise each measured toggle\u2019s effect multiplied together as an estimate.',
  fn: (uploads, maindoc) => {
    const s = scenarioOf(uploads, maindoc);
    const pct = (x, b) => (b ? Math.round((x / b - 1) * 1000) / 10 : null);
    return [{ mode: s.mode, label: s.label || '', dps: s.dps != null ? Math.round(s.dps) : null, ehp: s.ehp != null ? Math.round(s.ehp) : null,
      dps_pct: s.base ? pct(s.dps, s.base.dps) : null, ehp_pct: s.base ? pct(s.ehp, s.base.ehp) : null,
      missing: (s.missing || []).length, diffs: s.diffs || 0, gains_json: JSON.stringify(s.gains || {}) }];
  }
});
function scenRow() { const r = rowsOf('c_scenario'); return r && r[0] ? r[0] : null; }
function scenText(S) {
  if (!S || S.mode === 'analysed') return '';
  if (S.mode === 'unmeasured') return 'Your config changes have not been measured yet, so the numbers are from the last analysis. Tap Analyse to measure them.';
  const word = S.mode === 'exact' ? 'Measured in PoB' : 'Estimated';
  return word + ' with your config changes (' + S.label + '): ' + signPct(S.dps_pct) + ' DPS and ' + signPct(S.ehp_pct) + ' EHP on the PoB sheet, and the upgrade gains below are re-measured for it'
    + (S.mode === 'estimate' ? ', each measured change multiplied together. Tap Analyse for exact numbers.' : '.')
    + (S.missing ? ' ' + S.missing + ' change' + (S.missing === 1 ? ' is' : 's are') + ' not measured and left out.' : '');
}
dash.draw('scen_note', (el) => {
  const t = scenText(scenRow());
  el.textContent = t; el.classList.toggle('pg-on', !!t);
});
// what each measured toggle does, shown beside it on the Config tab
function toggleEffects() {
  const W = (() => { const x = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []); return x.a.whatif || (x.a.detail && x.a.detail.whatif) || null; })();
  const out = new Map();
  if (!W || !W.base) return { W: null, map: out };
  (W.toggles || []).forEach((t) => out.set(t.var + '=' + JSON.stringify(t.value), t));
  return { W, map: out };
}
dash.draw('cfg_presets', (el) => {
  el.replaceChildren();
  const { W } = toggleEffects();
  if (!W || !(W.presets || []).length) { el.hidden = true; return; }
  el.hidden = false;
  el.append(make('span', 'cfg-pl', 'Measured setups:'));
  const M = metaRow(), cur = M ? cfgOf(M.config_json) : {};
  [{ name: 'As analysed', config: W.config_used || {} }].concat(W.presets).forEach((p) => {
    const b = make('button', 'tm-btn' + (sameCfg(p.config || {}, cur) ? ' on' : ''), p.name);
    b.type = 'button';
    if (p.note) b.title = p.note;
    b.addEventListener('click', async () => {
      const M2 = metaRow(); if (!M2) return;
      try { await writeCharDoc(M2, { config_json: JSON.stringify(p.config || {}) }); cfgMsg = ''; } catch (e) { cfgMsg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error'); }
      dash.draw('cfg_status');
    });
    el.append(b);
  });
});
// upgrade gains under the current config: exact or estimated, from the what-if data
function withScenario(rows, uploads, maindoc) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const s = scenarioOf(uploads, maindoc);
  if (s.mode !== 'exact' && s.mode !== 'estimate') return rows;
  const g = s.gains || {};
  return rows.map((d) => {
    const x = g[String(d.rank)];
    if (!x) return d;
    return Object.assign({}, d, { gain_map: Math.round(x[0] * 10) / 10, gain_boss: isAdded() ? Math.round(x[0] * 10) / 10 : d.gain_boss, gain_ehp: Math.round(x[1] * 10) / 10, scen: s.mode });
  });
}

/* ===================== More poe2brain checks (boss readiness, optimiser, runes, contributions) ===================== */
dash.calc('c_extra', {
  inputs: ['uploads', 'maindoc'],
  title: 'More poe2brain checks',
  description: 'Boss checks, optimiser and rune picks, biggest contributors and gap fixes from poe2brain for the character on screen.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const x = a.extra || (a.detail && a.detail.extra) || null;
    return x ? [x] : [];
  }
});
function extraRow() { const r = rowsOf('c_extra'); return r && r[0] ? r[0] : null; }
function exTable(box, heads, rows) {
  const w = make('div', 'pg-wrap'), t = make('table', 'pg-tbl'), th = make('thead'), tr = make('tr'), tb = make('tbody');
  heads.forEach((h) => tr.append(make('th', h[1] ? 'pg-num' : null, h[0])));
  th.append(tr); t.append(th, tb); w.append(t); box.append(w);
  rows.forEach((cells) => { const r = make('tr'); cells.forEach((c, i) => r.append(make('td', heads[i][1] ? 'pg-num' : (i === 0 ? 'pg-strong' : 'pg-detail'), c == null ? '\u2014' : String(c)))); tb.append(r); });
}
const pctTxt = (v) => (v == null ? '\u2014' : signPct(v));
dash.draw('ex_sus', (el) => {
  const x = extraRow(); el.replaceChildren();
  if (!x || !x.sustainable) { el.textContent = 'Not checked yet: tap Analyse at the top.'; return; }
  const s = x.sustainable;
  el.append(make('p', 'pg-lede', fmtInt(s.sus_dps) + ' sustainable DPS against a Pinnacle boss, ' + fmtInt(s.sheet_dps) + ' with the setup on the sheet (' + signPct(s.inflation_pct) + ' from conditions a boss fight does not hold). Sustainable EHP ' + fmtInt(s.sus_ehp) + '.'));
  (x.warnings || []).forEach((w) => el.append(make('p', 'pg-note', w)));
});
dash.draw('ex_boss', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.bosses || []).length) { box.textContent = '\u2014'; return; }
  exTable(box, [['Boss'], ['Sustainable DPS', 1], ['Max hit (phys / fire / cold / light / chaos)'], ['Slam benchmark'], ['Closest fix']],
    x.bosses.map((b) => [b.boss, fmtInt(b.sus_dps), b.max_hits ? ['physical', 'fire', 'cold', 'lightning', 'chaos'].map((k) => kfmt(b.max_hits[k] || 0)).join(' / ') : '\u2014',
      b.slam_target ? (b.meets ? 'Meets ' : 'Below ') + fmtInt(b.slam_target) + ' ' + (b.slam_type || '') : '\u2014', b.fix || '\u2014']));
});
dash.draw('ex_opt', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.optimize || []).length) { box.textContent = '\u2014'; return; }
  exTable(box, [['Goal'], ['DPS', 1], ['EHP', 1], ['What it changes']], x.optimize.map((o) => [o.goal, pctTxt(o.dps_pct), pctTxt(o.ehp_pct), (o.changes || []).join('; ') || 'Nothing better found']));
});
dash.draw('ex_runes', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.runes || []).length) { box.textContent = '\u2014'; return; }
  exTable(box, [['Slot'], ['Rune or soul core'], ['Effect'], ['Why']], x.runes.map((r) => [r.slot, (r.count > 1 ? r.count + 'x ' : '') + r.augment, r.effect, r.purpose]));
});
dash.draw('ex_contrib', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.contributions || []).length) { box.textContent = '\u2014'; return; }
  exTable(box, [['What'], ['Type'], ['DPS without it', 1], ['EHP without it', 1]], x.contributions.map((c) => [c.label, c.kind, pctTxt(c.dps_pct), pctTxt(c.ehp_pct)]));
});
dash.draw('ex_est', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x) { box.textContent = '\u2014'; return; }
  const gaps = x.gaps || [];
  if (gaps.length) { box.append(make('div', 'nj-sh', 'Closing resistance and attribute gaps')); const ul = make('ul', 'pg-steps'); gaps.forEach((g) => ul.append(make('li', null, g))); box.append(ul); }
  if ((x.estimates || []).length) {
    box.append(make('div', 'nj-sh', 'Biggest gains per divine (poe2brain\u2019s offline estimate)'));
    exTable(box, [['Slot'], ['Look for'], ['DPS', 1], ['EHP', 1], ['Budget target (div)', 1]], x.estimates.map((e) => [e.slot, e.title + (e.current ? ' (now: ' + e.current + ')' : ''), pctTxt(e.dps_pct), pctTxt(e.ehp_pct), e.cost_div]));
  }
  box.append(make('p', 'tm-pnote', 'Modules run: ' + (x.modules || []).join(', ') + '. Prices are budget targets, not live listings.'));
});

/* ===================== Quality of life: analysis progress, loading bar, switcher, filters ===================== */
// --- analysis progress, written to analysis.progress by the analysis as it runs: {stage, step, steps, started_at, updated_at, eta_s}
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// Takes a request back off a character: the analysis it already has stays, and Analyse can ask again.
// id = 'main' for the Duelist or the character's id. Nothing is sent to Claude; a chat already running finishes and writes as usual.
const cancelling = new Set();
async function cancelRequest(id, btn) {
  if (cancelling.has(id)) return;
  cancelling.add(id);
  if (btn) { btn.disabled = true; btn.textContent = 'Cancelling\u2026'; }
  try {
    const db = await claude.use('db');
    if (!db) throw new Error('Saving is not available in this view.');
    const rows = id === 'main' ? (rowsOf('maindoc') || []) : (charRows(rowsOf('uploads') || []) || []).filter((x) => x.id === id);
    const a = asObj((rows[0] || {}).analysis) || {};
    await db.doc(id === 'main' ? MAIN_DOC : (await storePath()) + '/' + id).update({ analysis: { status: a.done_at ? 'done' : 'cancelled', requested_at: null, progress: null } });
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Not cancelled, try again'; btn.title = e && e.message ? e.message : ''; }
  }
  cancelling.delete(id);
}
function cancelBtn(id, label) {
  const b = make('button', 'pg-btn an-cancel', label || 'Cancel request'); b.type = 'button';
  b.title = 'Take the request back. The last analysis stays; press Analyse to ask again.';
  b.addEventListener('click', (ev) => { ev.stopPropagation(); cancelRequest(id, b); });
  return b;
}
function progBar(status, p, id) {
  const box = make('div', 'an-prog' + (status === 'requested' ? ' an-wait' : ''));
  const bar = make('div', 'an-bar'), fill = make('div', 'an-fill');
  bar.append(fill); bar.setAttribute('role', 'progressbar');
  const line = make('div', 'an-line');
  const canCancel = id && !viewOnly();
  if (status === 'requested') {
    bar.setAttribute('aria-label', 'Waiting for the analysis to start');
    line.append(make('b', null, 'Waiting for Claude'), ' \u00b7 send the analysis message in a Claude chat to start it');
    box.append(line, bar);
    if (canCancel) { const row = make('div', 'an-actions'); row.append(cancelBtn(id)); box.append(row); }
    return box;
  }
  const now = Date.now(), t0 = p && p.started_at ? Date.parse(p.started_at) : now, tu = p && p.updated_at ? Date.parse(p.updated_at) : now;
  const step = p && p.step ? Number(p.step) : 0, steps = p && p.steps ? Number(p.steps) : 7;
  const el = (now - t0) / 1000;
  const frac = Math.min(0.99, steps ? step / steps : 0);
  fill.style.width = Math.max(3, frac * 100) + '%';
  bar.setAttribute('aria-valuenow', String(Math.round(frac * 100))); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
  const left = step > 0 && el > 5 ? el / step * (steps - step) : (p && p.eta_s ? Math.max(0, p.eta_s - el) : null);
  line.append(make('b', null, (p && p.stage) || 'Analysing'), ' \u00b7 step ' + step + ' of ' + steps + ' \u00b7 ' + mmss(el) + ' elapsed' + (left != null ? ' \u00b7 about ' + Math.max(1, Math.round(left / 60)) + ' min left' : ''));
  box.append(line, bar);
  if ((now - tu) / 60000 > 15) {
    box.append(make('div', 'an-stale', 'No progress for ' + Math.round((now - tu) / 60000) + ' minutes: the run may have stopped. Press Analyse again to restart it, or clear it.'));
    if (canCancel) { const row = make('div', 'an-actions'); row.append(cancelBtn(id, 'Clear the stopped run')); box.append(row); }
  }
  return box;
}
function paintProgress(el) {
  const M = metaRow();
  if (M && cancelling.has(M.id)) return; // keep the pressed button while the cancel saves
  el.replaceChildren();
  if (M && (M.status === 'running' || M.status === 'requested')) el.append(progBar(M.status, M.progress, M.id));
}
dash.draw('an_progress', {
  mount: (el) => ({ t: setInterval(() => { if (VIEW === 'char' && el.firstChild) paintProgress(el); }, 1000) }),
  update: (el) => paintProgress(el),
  unmount: (el, m) => { if (m) clearInterval(m.t); },
});
// relative times ("5 minutes ago") stay current
setInterval(() => { dash.draw('code_status'); dash.draw('age'); }, 60000);

// --- data loading bar at the top of the page
const LOAD_IDS = ['uploads', 'maindoc', 'run', 'ladder', 'settings', 'budget'];
dash.draw('load_bar', (el) => {
  const st = LOAD_IDS.map((id) => dash.data(id).status);
  const done = st.filter((s) => s !== 'loading').length;
  const busy = done < st.length;
  el.classList.toggle('on', busy);
  el.replaceChildren();
  const f = make('div', 'pg-loadfill'); f.style.width = Math.round(done / st.length * 100) + '%';
  el.append(f);
  el.setAttribute('aria-label', busy ? 'Loading ' + done + ' of ' + st.length : 'Loaded');
});

// --- switch character from the character view
function lastChar() { try { return localStorage.getItem('pd.lastChar') || null; } catch (e) { return null; } }
function rememberChar(id) { try { localStorage.setItem('pd.lastChar', id || 'main'); } catch (e) { /* storage blocked */ } }
dash.draw('char_pick', (sel) => {
  const r = rowsOf('roster') || [];
  const cur = activeChar() || 'main';
  sel.replaceChildren(...r.filter((c) => c.id === 'main' || c.has_detail).map((c) => new Option(c.name, c.id)));
  sel.value = cur;
  sel.onchange = () => { const v = sel.value; rememberChar(v); setChar(v === 'main' ? null : v); };
});

let homeMsg = '';
dash.draw('home_msg', (el) => { el.textContent = homeMsg; });

// --- upgrade list filter
let UPG_F = 'all';
function upgShown(d) {
  if (UPG_F === 'all') return true;
  if (UPG_F === 'now') return !!d.do_now;
  if (UPG_F === 'Gems') return d.cost === 'Gems' || /gem/i.test(String(d.slot || ''));
  if (UPG_F === 'Keep') return d.cost === 'Keep' || d.cost === 'Skip' || d.cost === 'Done';
  return d.cost === UPG_F;
}
document.querySelectorAll('[data-upf]').forEach((b) => b.addEventListener('click', () => {
  UPG_F = b.dataset.upf;
  document.querySelectorAll('[data-upf]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  dash.draw('upg_body');
}));

// --- back to top on long tabs
document.querySelectorAll('#go-top').forEach((b) => {
  b.addEventListener('click', () => { const pg = document.querySelector('.pg'); if (pg && pg.scrollIntoView) pg.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  window.addEventListener('scroll', () => { b.hidden = window.scrollY < 700; }, { passive: true });
});


/* ===== src/plan.js ===== */
/* ===================== Do next, tab badges, points chart, start-on ===================== */
const DONE_COST = { Done: 1, Skip: 1, Keep: 1 };
const byRank = (a, b) => Number(a.rank) - Number(b.rank);
/* Upgrade checklist: steps the player ticks as done are saved with this character's settings, just for them. */
function doneKey(d) { return String(d.rank) + ':' + String(d.upgrade || '').slice(0, 60); }
function doneMap() { const v = charSet().done; return v && typeof v === 'object' ? v : {}; }
function isDone(d) { return !!doneMap()[doneKey(d)]; }
async function setDone(d, on) {
  const cur = Object.assign({}, doneMap());
  if (on) cur[doneKey(d)] = new Date().toISOString(); else delete cur[doneKey(d)];
  await saveChar({ done: Object.keys(cur).length ? cur : null });
  ['do_next', 'badge_upgrades'].forEach((n) => dash.draw(n));
}
function openUpgrades() {
  const r = rowsOf('c_upgrades');
  if (!r) return null;
  const open = r.filter((d) => !DONE_COST[d.cost] && !isDone(d)).sort(byRank);
  return open.filter((d) => d.do_now).concat(open.filter((d) => !d.do_now));
}
function clip(text, n) {
  const t = String(text == null ? '' : text).trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n), sp = cut.lastIndexOf(' ');
  return cut.slice(0, sp > n * 0.6 ? sp : n).replace(/[\s,;:.]+$/, '') + '\u2026';
}

dash.draw('do_next', (box) => {
  box.replaceChildren();
  if (dash.data('c_upgrades').status === 'error') { box.append(make('span', 'pg-err', 'The upgrade list did not load.')); return; }
  const rows = openUpgrades();
  if (!rows) { box.append(make('span', 'pg-note', 'Loading\u2026')); return; }
  if (!rows.length) { box.append(make('p', 'pg-note', 'Everything on your upgrade list is done or skipped.')); return; }
  rows.slice(0, 3).forEach((d, i) => {
    const card = make('article', 'nj-nc' + (d.do_now ? ' nj-nc-hot' : ''));
    card.append(make('div', 'nj-nn', String(i + 1)));
    const body = make('div', 'nj-nb');
    const top = make('div', 'nj-nt');
    top.append(make('b', null, d.upgrade), chip(d.cost, 'pg-c-' + String(d.cost).toLowerCase().split(' ')[0]));
    if (d.slot) top.append(make('span', 'nj-nslot', d.slot));
    body.append(top);
    const dt = make('p', 'nj-nd', clip(d.detail, 190));
    if (String(d.detail || '').length > 190) dt.title = String(d.detail);
    body.append(dt);
    if (isAdded() && (d.gain_map != null || d.gain_ehp != null)) {
      const g = make('div', 'nj-ng');
      if (d.gain_map != null) g.append(make('b', null, signPct(d.gain_map)), ' DPS');
      if (d.gain_ehp != null) g.append(d.gain_map != null ? '  \u00b7  ' : '', make('b', null, signPct(d.gain_ehp)), ' EHP');
      body.append(g);
    } else if (!isAdded() && (d.gain_map != null || d.gain_boss != null)) {
      const g = make('div', 'nj-ng');
      if (d.gain_map != null) g.append(make('b', null, signPct(d.gain_map)), ' mapping DPS');
      if (d.gain_boss != null) g.append(d.gain_map != null ? '  \u00b7  ' : '', make('b', null, signPct(d.gain_boss)), ' boss DPS');
      body.append(g);
    }
    const lk = [1, 2, 3].filter((n) => /^https:\/\/www\.pathofexile\.com\/trade2\//.test(String(d['link' + n + '_url'] || ''))).slice(0, 2);
    if (lk.length) {
      const links = make('div', 'pg-links');
      lk.forEach((n) => { const a = make('a', null, d['link' + n + '_label'] || 'Trade search'); a.href = capUrl(d['link' + n + '_url']); a.target = '_blank'; a.rel = 'noopener'; links.append(a); });
      body.append(links);
    }
    const done = make('button', 'nj-donebtn', '\u2713 Done'); done.type = 'button'; done.title = 'Tick this off your list';
    done.addEventListener('click', () => { done.disabled = true; setDone(d, true); });
    body.append(done);
    card.append(body);
    box.append(card);
  });
  // what has been ticked off, with a way to undo it
  const all = rowsOf('c_upgrades') || [], ticked = all.filter(isDone).sort(byRank);
  if (ticked.length) {
    const f = document.createElement('details'); f.className = 'nj-donelist';
    const sm = document.createElement('summary'); sm.textContent = ticked.length + ' done';
    f.append(sm);
    ticked.forEach((d) => {
      const row = make('div', 'nj-donerow'); const u = make('button', 'pg-btn', 'Undo'); u.type = 'button';
      u.addEventListener('click', () => { u.disabled = true; setDone(d, false); });
      row.append(make('span', null, '\u2713 ' + d.upgrade), u); f.append(row);
    });
    box.append(f);
  }
});
document.querySelectorAll('#go-upgrades').forEach((b) => b.addEventListener('click', () => selectTab('upgrades')));

dash.draw('badge_upgrades', (el) => {
  const r = rowsOf('c_upgrades');
  const n = r ? r.filter((d) => d.do_now && !DONE_COST[d.cost]).length : 0;
  el.textContent = String(n); el.hidden = n === 0;
  el.title = n + (n === 1 ? ' upgrade to do now' : ' upgrades to do now');
});
dash.draw('badge_health', (el) => {
  const r = rowsOf('c_checks');
  const n = r ? r.filter((d) => d.status === 'warn').length : 0;
  el.textContent = String(n); el.hidden = n === 0;
  el.title = n + (n === 1 ? ' check to look at' : ' checks to look at');
});

// ---------- passive points
function pointParts() {
  const r = rowsOf('c_tree');
  if (!r) return null;
  const core = r.find((x) => x.kind === 'core'), pool = r.find((x) => x.kind === 'pool'), sets = r.filter((x) => x.kind === 'set');
  if (!core) return null;
  const cm = pool ? /up to (\d+)/.exec(String(pool.note || '')) : null;
  return { core, pool, sets, cap: cm ? Number(cm[1]) : 30, big: sets.length ? Math.max.apply(null, sets.map((x) => Number(x.points))) : 0 };
}
dash.draw('points_sent', (el) => {
  const P = pointParts();
  if (!P) { el.textContent = dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : ''; return; }
  if (!P.sets.length) {
    const pn = P.pool ? Number(P.pool.points) : Number(P.core.points), left = pn - Number(P.core.points);
    // pn is the most this level allows with every campaign book: a ceiling, not proof that points are missing
    el.textContent = 'You use ' + P.core.points + ' points' + (left > 0 ? ' (up to ' + pn + ' at this level with every campaign book).' : '.') + ' No points sit in a weapon set.';
    return;
  }
  const free = P.sets.map((s, i) => ({ n: i + 1, free: P.big - Number(s.points) })).filter((x) => x.free > 0);
  el.textContent = 'You use ' + (Number(P.core.points) + P.big) + ' points: ' + P.core.points + ' in the core plus ' + P.big + ' from your largest weapon set. '
    + (free.length
      ? free.map((x) => 'Weapon set ' + x.n + ' can take ' + x.free + ' more point' + (x.free === 1 ? '' : 's') + ' without costing a pool point').join(', and ') + '.'
      : 'Your weapon sets are all the same size, so any new point in one costs a pool point.');
});
dash.draw('tree_points', (box) => {
  box.replaceChildren();
  const P = pointParts();
  if (!P) { box.append(make('span', 'pg-err', dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : 'Loading\u2026')); return; }
  const A = make('div', 'pg-bars'), B = make('div', 'pg-bars');
  const poolN = P.pool ? Number(P.pool.points) : Number(P.core.points);
  box.append(make('div', 'nj-sh', 'Core, shared by every weapon set'), A);
  if (P.sets.length) box.append(make('div', 'nj-sh', 'Weapon sets, up to ' + P.cap + ' points each'), B);
  const of = (txt) => make('small', null, txt);
  barRows(A, [{
    label: 'Core', value: Number(P.core.points), where: 'label=' + encodeURIComponent(P.core.label), color: TM_COL.core, extra: of('of ' + poolN + ' pool'),
    tip: P.core.label + ': ' + P.core.points + ' points. With your largest weapon set (' + P.big + ') that is ' + (Number(P.core.points) + P.big) + ' of a pool of at least ' + poolN + '.'
  }], { max: poolN, source: 'c_tree', field: 'points' });
  barRows(B, P.sets.map((s, i) => {
    const free = P.big - Number(s.points);
    return {
      label: 'Set ' + (i + 1), value: Number(s.points), where: 'label=' + encodeURIComponent(s.label), color: TM_COL['set' + (i + 1)], extra: of('of ' + P.cap),
      tip: s.label + ': ' + s.points + ' points' + (s.mastery ? ', ' + s.mastery + ' mastery' : '') + '. ' + (free > 0 ? free + ' more would cost no pool point.' : 'It is as big as your largest set.')
    };
  }), { max: P.cap, source: 'c_tree', field: 'points' });
});

// ---------- Settings: where the page opens (called from the one dash.onData in the settings block)
document.querySelectorAll('#set-start').forEach((el) => el.addEventListener('change', () => saveSettings({ start: el.value === 'home' || START_KEYS.indexOf(el.value) < 0 ? null : el.value })));
applyStart();

/* ===================== Upgrade plan (roadmap) and change log ===================== */
const SLOT_WORDS = ['amulet', 'gloves', 'ring', 'boots', 'helmet', 'helm', 'belt', 'body', 'weapon', 'shield', 'quiver', 'focus', 'jewel', 'flask', 'charm'];
function slotWord(t) {
  const x = String(t || '').toLowerCase();
  return SLOT_WORDS.find((w) => x.indexOf(w) >= 0) || '';
}
const FREE_COST = { Points: 1, Spirit: 1, Free: 1, Gems: 1, Respec: 1, Swap: 1, Use: 1 };
dash.calc('roadmap', {
  inputs: ['c_ladder', 'c_tiers', 'prices', 'budget'],
  title: 'Upgrade plan within your budget',
  description: 'The measured, stacked upgrade steps in order. Gear steps take the price you typed on the gear search for that slot whose measured gain is closest to the step; each step goes in if it fits what is left of the divine budget.',
  fn: (ladder, tiers, prices, budget) => {
    const bud = (budget && budget[0] && Number(budget[0].div) > 0) ? Number(budget[0].div) : DEFAULT_BUDGET;
    const pm = {};
    if (prices && prices[0]) Object.keys(prices[0]).forEach((k) => { if (k !== 'id' && Number(prices[0][k]) > 0) pm[k] = Number(prices[0][k]); });
    const L = (ladder || []).slice().sort((a, b) => a.step - b.step);
    if (!L.length) return [];
    const base = L[0];
    let spent = 0, broken = false;
    const out = [];
    L.slice(1).forEach((r, i) => {
      const prev = L[i];
      const step_pct = prev.dps_map ? Math.round((r.dps_map / prev.dps_map - 1) * 1000) / 10 : null;
      const free = !!FREE_COST[r.cost] || /passive|point/i.test(r.label);
      let price = null, key = '', search = '';
      if (!free) {
        const w = slotWord(r.label);
        const cands = (tiers || []).filter((t) => w && slotWord(t.slot) === w);
        cands.sort((a, b) => Math.abs((a.gain_map ?? 0) - step_pct) - Math.abs((b.gain_map ?? 0) - step_pct) || ((pm[a.key] || 1e9) - (pm[b.key] || 1e9)));
        const t = cands[0];
        if (t) { key = t.key; search = t.slot + ', ' + String(t.tier).toLowerCase(); price = pm[t.key] || null; }
      }
      let status;
      if (free) status = 'In plan';
      else if (price == null) status = 'Needs a price';
      else if (spent + price <= bud + 1e-9) { status = 'In plan'; spent += price; }
      else status = 'Over budget';
      const counts = status === 'In plan' && !broken;
      if (status !== 'In plan') broken = true;
      out.push({
        step: r.step, label: String(r.label).replace(/^\+\s*/, ''), kind: free ? 'No divines' : 'Gear', price: price, search: search, tier_key: key,
        running_div: Math.round(spent * 10) / 10, status: status, reached: counts,
        dps: r.dps_map, ehp: r.ehp != null ? r.ehp : null, step_pct: step_pct,
        total_pct: base.dps_map ? Math.round((r.dps_map / base.dps_map - 1) * 1000) / 10 : null, note: r.note || ''
      });
    });
    return out;
  }
});
dash.calc('roadmap_sum', {
  inputs: ['roadmap', 'c_ladder', 'c_tiers', 'prices', 'budget'],
  title: 'Upgrade plan summary',
  description: 'Budget, divines the plan spends, DPS before and at the last step the plan reaches with every earlier step in, and the best value single buy (gain per divine among priced gear searches that fit the budget).',
  fn: (plan, ladder, tiers, prices, budget) => {
    const bud = (budget && budget[0] && Number(budget[0].div) > 0) ? Number(budget[0].div) : DEFAULT_BUDGET;
    const pm = {};
    if (prices && prices[0]) Object.keys(prices[0]).forEach((k) => { if (k !== 'id' && Number(prices[0][k]) > 0) pm[k] = Number(prices[0][k]); });
    const L = (ladder || []).slice().sort((a, b) => a.step - b.step);
    if (!L.length) return [];
    const reached = (plan || []).filter((p) => p.reached);
    const last = reached.length ? reached[reached.length - 1] : null;
    const inPlan = (plan || []).filter((p) => p.status === 'In plan');
    let best = null;
    (tiers || []).forEach((t) => {
      const p = pm[t.key], g = t.gain_map;
      if (!(p > 0) || g == null || p > bud) return;
      const v = g / p;
      if (!best || v > best.v) best = { v, t, p };
    });
    const freeSteps = (plan || []).filter((p) => p.kind === 'No divines').sort((a, b) => (b.step_pct || 0) - (a.step_pct || 0));
    return [{
      budget: bud, spent: inPlan.reduce((a, p) => a + (p.kind === 'Gear' ? p.price || 0 : 0), 0),
      steps_total: (plan || []).length, steps_in: inPlan.length, steps_reached: reached.length,
      unpriced: (plan || []).filter((p) => p.status === 'Needs a price').length,
      over: (plan || []).filter((p) => p.status === 'Over budget').length,
      dps_start: L[0].dps_map, dps_end: last ? last.dps : L[0].dps_map, gain_pct: last ? last.total_pct : 0,
      best_label: best ? best.t.slot + ', ' + String(best.t.tier).toLowerCase() : '', best_need: best ? best.t.need : '',
      best_price: best ? best.p : null, best_gain: best ? best.t.gain_map : null, best_per_div: best ? Math.round(best.v * 100) / 100 : null,
      best_url: best ? best.t.url : '',
      free_label: freeSteps.length ? freeSteps[0].label : '', free_gain: freeSteps.length ? freeSteps[0].step_pct : null
    }];
  }
});
function rmMark(el, src, field, where) { el.dataset.source = src; el.dataset.field = field; el.dataset.where = where; return el; }
function rmNum(text, src, field, where, cls) { return rmMark(make('b', cls || null, text), src, field, where); }
dash.draw('rm_sent', (el) => {
  const r = rowsOf('roadmap_sum');
  if (!r) { el.textContent = dash.data('roadmap_sum').status === 'loading' ? '\u2014' : 'The plan did not load.'; return; }
  el.replaceChildren();
  if (!r[0]) { el.textContent = 'This character has no measured upgrade steps yet. Press Analyse to measure them.'; return; }
  const s = r[0], w = 'step=';
  const word = isAdded() ? 'sustainable DPS' : 'mapping DPS';
  const b = (t, f) => { const x = make('b', null, t); x.dataset.source = 'roadmap_sum'; x.dataset.field = f; x.dataset.row = '0'; return x; };
  el.append('With ', b(fmtDiv(s.budget), 'budget'), ' divines, ', b(String(s.steps_reached), 'steps_reached'), ' of ', b(String(s.steps_total), 'steps_total'),
    ' measured steps fit in a row, spending ', b(fmtDiv(s.spent), 'spent'), ' div and taking ' + word + ' from ', b(fmtInt(s.dps_start), 'dps_start'), ' to ', b(fmtInt(s.dps_end), 'dps_end'), ' (', b(signPct(s.gain_pct), 'gain_pct'), ').');
  if (s.unpriced) el.append(' ', b(String(s.unpriced), 'unpriced'), s.unpriced === 1 ? ' gear step needs a price before it can count.' : ' gear steps need a price before they can count.');
});
dash.draw('rm_best', (el) => {
  const r = rowsOf('roadmap_sum');
  el.replaceChildren();
  if (!r || !r[0]) { el.hidden = true; return; }
  el.hidden = false;
  const s = r[0];
  const mk = (t, f, cls) => { const x = make('b', cls || null, t); x.dataset.source = 'roadmap_sum'; x.dataset.field = f; x.dataset.row = '0'; return x; };
  if (s.free_label) {
    const c = make('div', 'nj-rm-card');
    c.append(make('div', 'nj-rm-k', 'Do first, no divines'), make('div', 'nj-rm-t', s.free_label));
    const g = make('div', 'nj-rm-g'); g.append(mk(signPct(s.free_gain), 'free_gain', 'pg-good'), ' DPS in the measured order');
    c.append(g); el.append(c);
  }
  const c2 = make('div', 'nj-rm-card nj-rm-card-best');
  c2.append(make('div', 'nj-rm-k', 'Best single buy'));
  if (s.best_label) {
    c2.append(mk(s.best_label, 'best_label', 'nj-rm-t'));
    c2.append(make('div', 'nj-rm-need', s.best_need));
    const g = make('div', 'nj-rm-g');
    g.append(mk(signPct(s.best_gain), 'best_gain', 'pg-good'), ' DPS for ', mk(fmtDiv(s.best_price), 'best_price'), ' div, ', mk(fmtDec(s.best_per_div) + '%', 'best_per_div'), ' per divine');
    c2.append(g);
    if (safeTradeUrl(s.best_url)) { const a = make('a', 'nj-rm-a', 'Open the search'); a.href = capUrl(s.best_url); a.target = '_blank'; a.rel = 'noopener'; c2.append(a); }
  } else {
    c2.append(make('div', 'nj-rm-need', 'Type the top listing price on a gear search below and the best value buy for your budget shows here.'));
  }
  el.append(c2);
});
const RM_CLS = { 'In plan': 'pg-c-fits', 'Needs a price': 'pg-c-unpriced', 'Over budget': 'pg-c-over' };
dash.draw('rm_list', (ol) => {
  const r = rowsOf('roadmap');
  ol.replaceChildren();
  if (!r) { if (dash.data('roadmap').status === 'error') ol.append(make('li', 'pg-err', 'The plan did not load.')); return; }
  const ups = rowsOf('c_upgrades') || [];
  let warned = false;
  r.forEach((p) => {
    const w = 'step=' + p.step;
    const li = make('li', 'nj-rm-step' + (p.reached ? ' nj-rm-yes' : ' nj-rm-out'));
    const head = make('div', 'nj-rm-head');
    head.append(make('span', 'nj-rm-n', String(p.step)), make('b', 'nj-rm-label', p.label));
    head.append(chip(p.status, RM_CLS[p.status] || ''));
    li.append(head);
    const nums = make('div', 'nj-rm-nums');
    const cost = make('span', 'nj-rm-cost');
    if (p.kind === 'Gear') {
      cost.append(p.price != null ? rmNum(fmtDiv(p.price) + ' div', 'roadmap', 'price', w) : make('span', 'pg-note', 'no price yet'));
      if (p.search) cost.append(make('small', null, ' \u00b7 ' + p.search));
    } else cost.append(make('span', null, 'No divines (gold or a gem swap)'));
    nums.append(cost);
    const run = make('span', 'nj-rm-run'); run.append('Spent so far ', rmNum(fmtDiv(p.running_div), 'roadmap', 'running_div', w), ' div');
    const d = make('span', 'nj-rm-dps'); d.append(rmNum(fmtInt(p.dps), 'roadmap', 'dps', w), ' DPS ', rmNum(signPct(p.step_pct), 'roadmap', 'step_pct', w, 'pg-good'), ' this step, ', rmNum(signPct(p.total_pct), 'roadmap', 'total_pct', w), ' total');
    if (p.ehp != null && isAdded()) { d.append(' \u00b7 EHP ', rmNum(fmtInt(p.ehp), 'roadmap', 'ehp', w)); }
    nums.append(d, run);
    li.append(nums);
    if (!p.reached && !warned) {
      warned = true;
      li.append(make('p', 'nj-rm-warn', p.status === 'Over budget'
        ? 'This step does not fit what is left of the budget. The steps after it were measured with it in, so their DPS is a little high without it.'
        : 'Type this search\u2019s top listing price in the table below to place it. Until then the steps after it are not counted.'));
    }
    const u = ups.find((x) => !DONE_COST[x.cost] && ((p.kind === 'Gear' && slotWord(x.slot) && slotWord(x.slot) === slotWord(p.label)) || (p.kind !== 'Gear' && p.label.toLowerCase().indexOf(String(x.upgrade).split(':')[0].toLowerCase()) >= 0)));
    const det = make('details', 'nj-rm-det');
    det.append(make('summary', null, 'Why and how'));
    if (p.note) det.append(make('p', null, p.note));
    if (u && u.detail) det.append(make('p', null, u.detail));
    if (u) {
      const lk = [1, 2, 3].filter((n) => safeTradeUrl(u['link' + n + '_url']));
      if (lk.length) { const box = make('div', 'pg-links'); lk.forEach((n) => { const a = make('a', null, u['link' + n + '_label'] || 'Trade search'); a.href = capUrl(u['link' + n + '_url']); a.target = '_blank'; a.rel = 'noopener'; box.append(a); }); det.append(box); }
    }
    li.append(det);
    ol.append(li);
  });
});
dash.draw('rm_extra', (box) => {
  const r = rowsOf('roadmap'), ups = rowsOf('c_upgrades');
  box.replaceChildren();
  if (!r || !ups) return;
  const taken = new Set(r.map((p) => slotWord(p.label)).filter(Boolean));
  const rest = ups.filter((u) => !DONE_COST[u.cost] && u.cost === 'Gear' && slotWord(u.slot) && !taken.has(slotWord(u.slot)));
  if (!rest.length) return;
  box.append(make('div', 'nj-rm-k', 'Bigger buys not in the measured plan yet'));
  const ul = make('ul', 'nj-rm-ul');
  rest.forEach((u) => {
    const li = make('li');
    li.append(make('b', null, u.upgrade), ' ', chip(u.confidence || 'Untested', 'pg-c-unpriced'));
    const lk = [1, 2, 3].filter((n) => safeTradeUrl(u['link' + n + '_url']));
    if (lk.length) { const a = make('a', 'nj-rm-a', 'Search'); a.href = capUrl(u['link' + lk[0] + '_url']); a.target = '_blank'; a.rel = 'noopener'; li.append(' ', a); }
    ul.append(li);
  });
  box.append(ul, make('p', 'pg-note', 'Press Analyse to measure these on top of the plan.'));
});
let rmMsg = '';
dash.draw('rm_bud_msg', (el) => { el.textContent = rmMsg; });
document.querySelectorAll('#rm-bud-save').forEach((btn) => btn.addEventListener('click', async () => {
  rmMsg = await saveBudget(document.querySelector('#rm-bud'), btn); dash.draw('rm_bud_msg');
}));
dash.draw('upg_count', (el) => { const r = rowsOf('c_upgrades'); el.textContent = r ? String(r.length) : '\u2014'; });

// ----- change log
let LOG = { f: 'all', all: false, msg: '' };
function logRows() {
  const r = rowsOf('changelog');
  if (!r) return null;
  return r.filter((x) => x && x.at && x.area !== 'Build').slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function logDay(iso) {
  const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00Z' : iso);
  return isNaN(d) ? String(iso) : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function logTime(iso) {
  if (String(iso).length <= 10) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
dash.draw('log_meta', (el) => {
  const r = logRows();
  if (!r) { el.textContent = dash.data('changelog').status === 'error' ? 'did not load' : '\u2014'; return; }
  el.textContent = r.length ? r.length + (r.length === 1 ? ' entry, latest ' : ' entries, latest ') + logDay(r[0].at) : 'no entries yet';
});
dash.draw('log_list', (box) => {
  const all = logRows();
  box.replaceChildren();
  if (!all) { if (dash.data('changelog').status === 'error') box.append(make('p', 'pg-err', 'The change log did not load.')); return; }
  const r = all.filter((x) => LOG.f === 'all' || x.area === LOG.f);
  if (!r.length) { box.append(make('p', 'pg-note', 'Nothing logged here yet.')); }
  const shown = LOG.all ? r : r.slice(0, 6);
  let day = null, ul = null;
  shown.forEach((x) => {
    const dk = logDay(x.at);
    if (dk !== day) { day = dk; box.append(make('div', 'nj-log-day', dk)); ul = make('ul', 'nj-log-ul'); box.append(ul); }
    const li = make('li', 'nj-log-item');
    const head = make('details', 'nj-log-det');
    const sm = make('summary');
    const t = logTime(x.at);
    if (t) sm.append(make('span', 'nj-log-time', t));
    sm.append(chip(x.area || 'Note', 'nj-log-a-' + String(x.area || 'note').toLowerCase().split(' ')[0]));
    if (x.character) sm.append(make('span', 'nj-log-char', x.character));
    sm.append(make('span', 'nj-log-t', x.title || ''));
    if (x.dps_map != null && x.dps_map !== '') { const n = make('b', 'nj-log-dps', fmtInt(Number(x.dps_map)) + ' DPS'); n.dataset.source = 'changelog'; n.dataset.field = 'dps_map'; n.dataset.where = 'id=' + encodeURIComponent(x.id); sm.append(n); }
    head.append(sm);
    if (x.detail) head.append(make('p', null, x.detail)); else head.classList.add('nj-log-nodet');
    li.append(head); ul.append(li);
  });
  document.querySelectorAll('#log-more').forEach((b) => { b.hidden = r.length <= 6; b.querySelectorAll('[data-logm]').forEach((s) => { s.hidden = (s.dataset.logm === 'less') !== !!LOG.all; }); });
  document.querySelectorAll('.nj-logf').forEach((b) => { const on = b.dataset.logf === LOG.f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
});
dash.draw('log_msg', (el) => { el.textContent = LOG.msg; });
document.querySelectorAll('.nj-logf').forEach((b) => b.addEventListener('click', () => { LOG.f = b.dataset.logf; LOG.all = false; dash.draw('log_list'); }));
document.querySelectorAll('#log-more').forEach((b) => b.addEventListener('click', () => { LOG.all = !LOG.all; dash.draw('log_list'); }));
document.querySelectorAll('#log-add').forEach((f) => f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#log-text');
  const txt = inp ? inp.value.trim() : '';
  if (!txt) { LOG.msg = 'Type a note first.'; dash.draw('log_msg'); return; }
  try {
    const db = await claude.use('db');
    await db.collection('data/team/changelog').add({ at: new Date().toISOString(), area: 'Note', title: txt.slice(0, 300), detail: '', character: '' });
    if (inp) inp.value = '';
    LOG.msg = 'Added.';
  } catch (e) { LOG.msg = 'Not saved: only an editor of this dashboard can add notes.'; }
  dash.draw('log_msg');
}));


/* ===================== At a glance (Overview): headline, what needs attention, key findings ===================== */
dash.calc('c_findings', {
  inputs: ['uploads', 'maindoc'],
  title: 'Key findings',
  description: 'The headline and findings from the analysis of the character on screen.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const out = [];
    if (a.headline) out.push({ n: 0, kind: 'headline', text: String(a.headline) });
    (Array.isArray(a.findings) ? a.findings : []).forEach((f, i) => out.push({ n: i + 1, kind: 'finding', text: String(f) }));
    return out;
  }
});
dash.calc('c_bosses', {
  inputs: ['uploads', 'maindoc'],
  title: 'Pinnacle boss check',
  description: 'poe2brain\u2019s boss check for the character on screen: the hit to survive and the biggest one survived.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const x = a.extra || (a.detail && a.detail.extra) || {};
    return (x.bosses || []).map((b) => ({ boss: b.boss, meets: !!b.meets, slam_type: b.slam_type || '', slam_target: b.slam_target, survived: b.max_hits ? b.max_hits[b.slam_type || 'physical'] : null, fix: b.fix || '' }));
  }
});
const pctEnc = (v) => String(v).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
dash.draw('glance_head', (el) => {
  const r = rowsOf('c_findings');
  const h = r && r.find((x) => x.kind === 'headline');
  el.textContent = h ? h.text : (r ? 'Not analysed yet. Press Analyse to get damage, defence and upgrade advice.' : '\u2014');
  if (h) el.setAttribute('data-row', String(r.indexOf(h))); else el.removeAttribute('data-row');
});
dash.draw('glance_find', (el) => {
  const r = rowsOf('c_findings') || [];
  el.replaceChildren();
  r.forEach((x, i) => {
    if (x.kind !== 'finding') return;
    const li = make('li', null, x.text);
    li.setAttribute('data-source', 'c_findings'); li.setAttribute('data-field', 'text'); li.setAttribute('data-row', String(i));
    el.append(li);
  });
  const d = el.closest('details');
  if (d) d.hidden = !el.children.length;
});
const ATT_SHORT = { 'Largest physical hit survived': 'Physical max hit', 'Net life regeneration per second': 'Net life regen', 'Unselected quest rewards': 'Quest rewards unpicked', 'Strength (weapon set 1)': 'Strength', 'Intelligence (weapon set 3)': 'Intelligence' };
dash.draw('glance_att', (el) => {
  const ck = rowsOf('c_checks') || [], bs = rowsOf('c_bosses') || [];
  el.replaceChildren();
  const chip = (cls, label, valNode, tip, tab) => {
    const b = make('button', 'nj-chip ' + cls); b.type = 'button';
    b.append(make('span', 'nj-chip-l', label));
    if (valNode) b.append(valNode);
    if (tip) b.title = tip;
    b.addEventListener('click', () => selectTab(tab || 'health'));
    el.append(b);
  };
  const failing = bs.filter((b) => !b.meets);
  if (failing.length) {
    const b0 = failing[0], i0 = bs.indexOf(b0);
    const v = make('span', 'nj-chip-v');
    const s1 = make('b', null, fmtInt(b0.survived)); s1.setAttribute('data-source', 'c_bosses'); s1.setAttribute('data-field', 'survived'); s1.setAttribute('data-row', String(i0));
    const s2 = make('b', null, fmtInt(b0.slam_target)); s2.setAttribute('data-source', 'c_bosses'); s2.setAttribute('data-field', 'slam_target'); s2.setAttribute('data-row', String(i0));
    v.append(s1, ' of ', s2);
    chip('nj-chip-bad', 'Pinnacle slam (' + (b0.slam_type || 'physical') + ')', v, (failing.length === bs.length ? 'Below the benchmark for every boss checked.' : 'Below the benchmark for ' + failing.map((b) => b.boss).join(', ') + '.') + (b0.fix ? ' Closest fix: ' + b0.fix + '.' : ''), 'health');
  }
  // the Pinnacle slam chip already shows the physical max hit, so its check is not repeated
  ck.filter((c) => (c.status === 'warn' || c.status === 'bad') && !(failing.length && /physical hit survived|physical max hit/i.test(String(c.check)))).forEach((c) => {
    const v = c.value == null ? null : make('span', 'nj-chip-v');
    if (!v) { chip(c.status === 'bad' ? 'nj-chip-bad' : 'nj-chip-warn', ATT_SHORT[c.check] || c.check, null, c.note || '', /quest/i.test(c.check) ? 'config' : 'health'); return; }
    const n = make('b', null, (typeof c.value === 'number' ? fmtInt(c.value) : String(c.value ?? '\u2014')) + (c.unit || ''));
    n.setAttribute('data-source', 'c_checks'); n.setAttribute('data-field', 'value'); n.setAttribute('data-where', 'check=' + pctEnc(c.check));
    v.append(n);
    // a capped resistance shows how far over its cap it is; older analyses only say it in the note
    const ocm = c.over_cap != null ? null : /(\d+(?:\.\d+)?) over the cap/i.exec(String(c.note || ''));
    const oc = c.over_cap != null ? Number(c.over_cap) : (ocm ? Number(ocm[1]) : null);
    if (oc != null && isFinite(oc) && oc > 0) {
      const o = make('b', null, '+' + fmtInt(oc) + (c.unit || ''));
      if (c.over_cap != null) { o.setAttribute('data-source', 'c_checks'); o.setAttribute('data-field', 'over_cap'); o.setAttribute('data-where', 'check=' + pctEnc(c.check)); }
      v.append(' \u00b7 ', o, ' over cap');
    } else if (c.target != null && c.target !== '' && c.target !== 0) v.append(' / ' + fmtInt(c.target) + (c.unit || ''));
    chip(c.status === 'bad' ? 'nj-chip-bad' : 'nj-chip-warn', ATT_SHORT[c.check] || c.check, v, c.note || '', /quest/i.test(c.check) ? 'config' : 'health');
  });
  if (!el.children.length && ck.length) el.append(make('span', 'nj-chip nj-chip-ok', 'Every health check passes'));
});

document.querySelectorAll('#code-save-analyse').forEach((btn) => btn.addEventListener('click', async () => {
  const sv = document.querySelector('#code-save');
  if (!sv) return;
  if (viewOnly()) { sv.click(); return; }
  btn.disabled = true;
  const before = codeMsg;
  sv.click();
  for (let i = 0; i < 100 && sv.disabled !== false; i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 50));
  for (let i = 0; i < 100 && !/^Saved:/.test(codeMsg); i++) { if (/^Not saved|^Paste/.test(codeMsg)) break; await new Promise((r) => setTimeout(r, 100)); }
  if (/^Saved:/.test(codeMsg)) {
    for (let i = 0; i < 50; i++) { const M = metaRow(); if (M && M.code) break; await new Promise((r) => setTimeout(r, 100)); }
    const M = metaRow();
    if (M) await analyseNow(M, null);
  }
  btn.disabled = false;
}));


/* ===================== Progress over time and the build summary ===================== */
// Each analysis appends {at, sus_dps, ehp, life, phys} to the character's history (see the analysis guide), so the
// page can show how boss DPS and EHP moved. Until there are two points it says so.
function charDoc() {
  const id = activeChar();
  if (!id) return (rowsOf('maindoc') || [])[0] || null;
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
function historyOf(doc) {
  if (!doc) return [];
  let h = doc.history;
  if (typeof h === 'string') { try { h = JSON.parse(h); } catch (e) { h = null; } }
  const out = Array.isArray(h) ? h.filter((p) => p && p.at) : [];
  const a = asObj(doc.analysis) || {}, k = (a.detail && a.detail.kpis) || {};
  if (a.done_at && !out.some((p) => p.at === a.done_at) && k.sustainable_dps != null) {
    const ph = ((a.detail && a.detail.defence) || []).find((d) => /phys/i.test(d.type || ''));
    out.push({ at: a.done_at, sus_dps: k.sustainable_dps, ehp: k.ehp, life: k.life, phys: ph ? ph.max_hit : null });
  }
  return out.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
function sparkline(vals) {
  const W = 140, H = 34, n = vals.length, lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
  const pts = vals.map((v, i) => [n === 1 ? W / 2 : (i * (W - 6)) / (n - 1) + 3, H - 4 - ((v - lo) / sp) * (H - 8)]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'nj-spark'); svg.setAttribute('aria-hidden', 'true');
  const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  pl.setAttribute('points', pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
  svg.append(pl);
  const last = pts[pts.length - 1], c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', 3); svg.append(c);
  return svg;
}
dash.draw('progress', (box) => {
  box.replaceChildren();
  const h = historyOf(charDoc());
  if (!h.length) { box.append(make('p', 'pg-note', 'Analyse this character to start tracking its progress.')); return; }
  if (h.length < 2) { box.append(make('p', 'pg-note', 'One analysis so far. After the next one, this shows how boss DPS, EHP and your largest physical hit have moved.')); }
  const when = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  [['Boss DPS', 'sus_dps'], ['EHP', 'ehp'], ['Largest physical hit', 'phys']].forEach(([label, key]) => {
    const pts = h.filter((p) => typeof p[key] === 'number');
    if (!pts.length) return;
    const vals = pts.map((p) => p[key]), first = vals[0], last = vals[vals.length - 1];
    const row = make('div', 'nj-progrow');
    const txt = make('div', 'nj-progtxt');
    txt.append(make('span', 'nj-progk', label), make('b', null, fmtInt(last)));
    if (vals.length > 1 && first) {
      const ch = (last / first - 1) * 100;
      txt.append(make('span', 'nj-progch ' + (ch >= 0 ? 'pg-good' : 'pg-bad'), (ch >= 0 ? '+' : '') + ch.toFixed(1) + '% since ' + when(pts[0].at)));
    }
    row.append(txt);
    if (vals.length > 1) row.append(sparkline(vals));
    box.append(row);
  });
});

// a plain-text summary to paste in Discord or a forum post
let copyMsg = '';
dash.draw('copy_msg', (el) => { el.textContent = copyMsg; });
function buildSummary() {
  const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {}, k = D.kpis || {};
  const run = (rowsOf('c_run') || [])[0] || {};
  const name = doc.name || run.name || 'My character';
  const lines = [name + ' \u2014 Level ' + (doc.level || run.level || '?') + ' ' + (doc.asc || doc.cls || '') + (doc.main_skill ? ' (' + doc.main_skill + ')' : '')];
  const ph = (D.defence || []).find((d) => /phys/i.test(d.type || ''));
  const nums = [];
  if (k.sustainable_dps != null) nums.push('Boss DPS ' + fmtInt(k.sustainable_dps));
  if (k.ehp != null) nums.push('EHP ' + fmtInt(k.ehp));
  if (k.life != null) nums.push('Life ' + fmtInt(k.life));
  if (ph) nums.push('Phys max hit ' + fmtInt(ph.max_hit));
  if (nums.length) lines.push(nums.join(' \u00b7 '));
  const res = (D.checks || []).filter((c) => /resistance/i.test(c.check || '')).map((c) => String(c.check).split(' ')[0] + ' ' + c.value + (c.over_cap ? ' (+' + c.over_cap + ')' : ''));
  if (res.length) lines.push('Res: ' + res.join(', '));
  const next = (openUpgrades() || []).slice(0, 3).map((d, i) => (i + 1) + ') ' + d.upgrade + (d.gain_map ? ' (' + signPct(d.gain_map) + ' DPS)' : d.gain_ehp ? ' (' + signPct(d.gain_ehp) + ' EHP)' : ''));
  if (next.length) lines.push('Next: ' + next.join('  '));
  if (a.done_at) lines.push('Analysed ' + new Date(a.done_at).toLocaleDateString() + ' with poe2brain and Path of Building');
  return lines.join('\n');
}
document.querySelectorAll('#copy-summary').forEach((b) => b.addEventListener('click', async () => {
  const t = buildSummary();
  try { await navigator.clipboard.writeText(t); copyMsg = 'Copied. Paste it anywhere.'; } catch (e) { copyMsg = 'Copy was blocked by the browser.'; }
  dash.draw('copy_msg'); setTimeout(() => { copyMsg = ''; dash.draw('copy_msg'); }, 3000);
}));

/* ===== src/setup.js ===== */
// ----- Setup checklist (Settings): what someone needs before Analyse works for them
const SETUP_KEYS = ['pob', 'pc'];
let setupTicks = {}, setupEdit = null, setupLoaded = false, setupOwn = null;
async function setupLoad() {
  try {
    const user = await claude.use('user');
    if (user) {
      let w = null;
      try { w = await user.can('data.write'); } catch (e) { w = null; }
      setupEdit = w === null ? (user.canEdit ? !!(await user.canEdit()) : null) : !!w;
      const db = await claude.use('db');
      if (db && user.id) {
        const id = await user.id();
        const d = await db.doc('data/users/' + id + '/setup').get();
        const v = d && (d.data ? (typeof d.data === 'function' ? d.data() : d.data) : d);
        if (v && typeof v === 'object') SETUP_KEYS.forEach((k) => { setupTicks[k] = !!v[k]; });
        // can this person save in their own space? (people the dashboard is shared with view-only cannot)
        try { await db.doc('data/users/' + id + '/setup').set(Object.assign({}, setupTicks, { seen_at: new Date().toISOString() })); setupOwn = true; } catch (e2) { setupOwn = false; }
      }
    }
  } catch (e) { /* the checklist still shows, unticked */ }
  setupLoaded = true;
  dash.draw('setup_list');
  if (setupEdit === true) { try { dash.refresh('maindoc'); } catch (e) { /* the Duelist shows on the next refresh */ } }
  else if (VIEW === 'char' && !activeChar()) showView('home');
}
setupLoad();
async function setupSave() {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return false;
    await db.doc('data/users/' + (await user.id()) + '/setup').set(Object.assign({}, setupTicks));
    return true;
  } catch (e) { return false; }
}
dash.draw('setup_list', (box) => {
  box.replaceChildren();
  const row = (state, title, help) => {
    const r = make('div', 'nj-setuprow');
    const mark = make('span', 'nj-setupmark ' + (state === true ? 'pg-good' : state === false ? 'pg-bad' : 'pg-note'), state === true ? '\u2713' : state === false ? '\u2717' : '?');
    const t = make('div', 'nj-setupinfo');
    t.append(make('b', null, title), make('p', 'nj-sethelp', help));
    r.append(mark, t);
    return r;
  };
  const e = setupEdit;
  const ok = setupEdit === true || setupOwn === true, no = setupLoaded && !ok && setupOwn === false;
  box.append(row(setupLoaded ? (ok ? true : no ? false : null) : null, 'Can save your own characters (checked for you)',
    ok ? 'You can add characters, paste codes and press Analyse. Your list is yours alone: nobody else sees it on this page.' : no ? 'This dashboard is shared with you to look at only. Ask its owner to share it with you so you can use it (not just view), then reload.' : 'Checking\u2026'));
  box.append(row(true, 'The analysis guide (built in)', 'Nothing to install on your Claude: the Analyse message tells Claude where this dashboard keeps the guide and its scripts. It runs on your own Claude account.'));
  const manual = [
    ['pob', 'Path of Building (PoE2) app', 'Used only to copy your build code: Import/Export Build, then Generate. Free from the Path of Building Community GitHub page. Nothing else needs installing: the analysis downloads Path of Building and poe2brain itself.'],
    ['pc', 'Analysis set up on my PC (optional)', 'Follow the steps below once if you want analyses to run on your own PC. Skip it and they run in Claude\u2019s cloud instead.'],
  ];
  manual.forEach(([k, title, help]) => {
    const r = row(!!setupTicks[k], title, help);
    const lab = make('label', 'nj-setuptick');
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!setupTicks[k];
    cb.addEventListener('change', async () => { setupTicks[k] = cb.checked; dash.draw('setup_list'); if (!(await setupSave())) { const m = document.querySelector('#setup-msg'); if (m) m.textContent = 'That tick wasn\u2019t saved.'; } });
    lab.append(cb, ' I have this');
    r.append(lab);
    box.append(r);
  });
  box.append(pcGuide());
  box.append(make('p', 'nj-sethelp', 'Your ticks are saved just for you. A page cannot see what is installed on your computer, so those are yours to tick.'));
});

/* Optional: run analyses on your own PC (faster, nothing to set up per run). Without it they run in Claude's cloud. */
const PC_STEPS = [
  ['Open PowerShell', 'Press Start, type PowerShell and open it. Paste each line below with a right-click and press Enter. Wait for one to finish before the next.', null],
  ['Install Git', 'Skip if you already have it (typing git --version prints a version).', 'winget install --id Git.Git -e --source winget'],
  ['Install uv', 'uv installs Python and poe2brain\u2019s other parts for you. Skip if uv --version prints a version.', 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"'],
  ['Close PowerShell and open it again', 'So it finds Git and uv.', null],
  ['Download poe2brain', 'It goes in a poe2-analysis folder in your user folder, where the analysis looks for it.', 'git clone https://github.com/lifan-builds/poe2brain.git $HOME\\poe2-analysis\\poe2brain; cd $HOME\\poe2-analysis\\poe2brain; uv sync'],
  ['Set it up', 'Choose the international realm when it asks. The second line downloads the Path of Building engine; no compiler needed.', 'uv run poe2 init; uv run poe2 bootstrap pob2'],
  ['Check it works', 'It lists what is ready. Path of Building and the game data should show as ready.', 'uv run poe2 doctor'],
  ['Let Claude use it', 'In the Claude desktop app, open a chat, choose Add folder from the + menu and pick the poe2-analysis folder in your user folder. When an analysis first asks to run commands on your computer, allow it. Your PC needs to be on, with the desktop app open, when you press Analyse.', null],
];
function pcGuide() {
  const d = document.createElement('details'); d.className = 'nj-pcguide';
  const sm = document.createElement('summary'); sm.textContent = 'Run analyses on your own PC (optional, Windows, about 10 minutes once)';
  d.append(sm, make('p', 'nj-sethelp', 'Without this, analyses run in Claude\u2019s cloud and set themselves up each time (about a minute). With it, they run on your PC and start straight away. On a Mac use Terminal: install uv with  curl -LsSf https://astral.sh/uv/install.sh | sh  then the same poe2brain lines with ~/poe2-analysis/poe2brain as the folder.'));
  const ol = document.createElement('ol'); ol.className = 'nj-pcsteps';
  PC_STEPS.forEach(([t, help, cmd]) => {
    const li = document.createElement('li');
    li.append(make('b', null, t), make('p', 'nj-sethelp', help));
    if (cmd) {
      const row = make('div', 'nj-pccmd'); const code = make('code', null, cmd);
      const b = make('button', 'nj-btn nj-ghost', 'Copy'); b.type = 'button';
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cmd); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Select and copy it'; } setTimeout(() => { b.textContent = 'Copy'; }, 2000); });
      row.append(code, b); li.append(row);
    }
    ol.append(li);
  });
  d.append(ol);
  return d;
}

// ----- Ask for advice: a short chat about the character on screen -----
// Answers on the page when this dashboard may ask Claude (the "sample" capability); otherwise it opens a Claude chat
// with the question and the character's numbers already written, the way Analyse does.
const ASK = { char: null, turns: [], busy: false, note: '', ctrl: null, sample: undefined };
function askCharName() {
  const r = rowsOf('c_run');
  return (r && r[0] && r[0].name) || 'this character';
}
function askContext() {
  const run = (rowsOf('c_run') || [])[0] || {}, up = rowsOf('c_upgrades') || [], ck = rowsOf('c_checks') || [], sk = rowsOf('c_skills') || [];
  const f = (v) => (v == null || v === '' ? '?' : typeof v === 'number' ? fmtInt(v) : String(v));
  const lines = [];
  lines.push('Character: ' + f(run.name) + ' (' + f(run.class_line) + ').');
  lines.push('Sustainable boss DPS ' + f(run.sus_dps) + ', sheet DPS ' + f(run.sheet_dps) + ', life ' + f(run.life) + ', EHP ' + f(run.ehp) + ', max Spirit ' + f(maxSpirit()) + '.');
  if (run.basis) lines.push('How the numbers were measured: ' + String(run.basis).slice(0, 400));
  lines.push('Divine budget: ' + f(budgetDiv()) + ' div. Gear advice must be cost-effective for that budget, and trade caps are caps, not prices.');
  const warn = ck.filter((c) => c.status === 'warn' || c.status === 'bad').map((c) => c.check + ' ' + f(c.value) + (c.unit || '') + (c.target != null ? ' of ' + f(c.target) : '') + (c.note ? ' (' + String(c.note).slice(0, 90) + ')' : ''));
  if (warn.length) lines.push('Health checks to watch: ' + warn.join('; ') + '.');
  const spirit = sk.filter((s) => (s.spirit_saved || 0) > 0).map((s) => s.skill + ' ' + s.spirit_saved);
  if (spirit.length) lines.push('Spirit buffs running: ' + spirit.join(', ') + '.');
  const main = sk.find((s) => /main/i.test(String(s.kind || '')));
  if (main && main.supports) lines.push('Main skill ' + main.skill + ' with ' + main.supports + '.');
  const top = up.filter((u) => !/^(Done|Skip|Keep)$/.test(String(u.cost))).slice(0, 8).map((u) => '#' + u.rank + ' ' + u.upgrade + ' [' + u.cost + '] ' + (u.gain_boss != null ? '+' + fmtDec(u.gain_boss) + '% DPS' : '') + (u.gain_ehp ? ', ' + fmtDec(u.gain_ehp) + '% EHP' : ''));
  if (top.length) lines.push('Ranked upgrades from the analysis: ' + top.join('; ') + '.');
  return lines.join('\n');
}
const ASK_RULES = 'You are helping a Path of Exile 2 player with the character below, using the numbers from their dashboard (Path of Building through poe2brain). '
  + 'Answer the question directly and briefly, in plain words, using these numbers. Count a combat condition only if the build reliably keeps it up in boss fights. '
  + 'Do not call a passive, gem or line useless just because Path of Building shows no change: it may be conditional. When you name auras or Spirit skills, check them against the max Spirit and say which to run. '
  + 'Keep gear picks inside the divine budget and say what to keep on the item. Never quote a price as fact: the dashboard has no live prices. If the numbers cannot answer it, say what would need measuring (press Analyse).';
async function askSample() {
  if (ASK.sample !== undefined) return ASK.sample;
  try { ASK.sample = await claude.use('sample'); } catch (e) { ASK.sample = null; }
  return ASK.sample;
}
function askChatUrl(q) {
  const text = 'Advice for ' + askCharName() + ' from my PoE2 characters dashboard.\n\n' + q + '\n\n' + askContext();
  return 'https://claude.ai/new?q=' + encodeURIComponent(text.slice(0, 3500));
}
async function askSend() {
  const box = document.querySelector('#ask-q');
  const q = box ? box.value.trim() : '';
  if (!q || ASK.busy) return;
  if (ASK.char !== charKey()) { ASK.char = charKey(); ASK.turns = []; }
  const sample = await askSample();
  if (!sample) {
    // no Claude calls from this page: hand the question to a Claude chat, with the character's numbers in it
    let w = null;
    try { w = window.open(askChatUrl(q), '_blank', 'noopener'); } catch (e) { w = null; }
    ASK.note = w ? 'Opened a Claude chat with your question and this character\u2019s numbers in it.' : 'Your browser blocked the new tab. Allow pop-ups for this page and press Ask again.';
    dash.draw('ask_note');
    return;
  }
  ASK.turns.push({ role: 'user', content: q, shown: q });
  ASK.turns.push({ role: 'assistant', content: '', shown: 'Thinking\u2026', live: true });
  ASK.busy = true; ASK.note = ''; if (box) { box.value = ''; box.style.height = 'auto'; }
  dash.draw('ask_log'); dash.draw('ask_note');
  const msgs = ASK.turns.slice(0, -1).map((t, i) => ({ role: t.role, content: i === 0 ? ASK_RULES + '\n\n' + askContext() + '\n\nQuestion: ' + t.content : t.content }));
  const last = ASK.turns[ASK.turns.length - 1];
  ASK.ctrl = new AbortController();
  try {
    const r = await sample(msgs, { modelTier: 'default', cache: false, signal: ASK.ctrl.signal, onText: ({ text }) => { last.shown = text; dash.draw('ask_log'); } });
    last.content = last.shown = r.text + (r.truncated ? '\n\n(The answer was cut short.)' : '');
  } catch (e) {
    const code = e && e.code;
    last.content = last.shown = (e && e.text) || '';
    if (!last.shown) ASK.turns.splice(-2, 2);
    ASK.note = code === 'not_granted' ? 'This dashboard is not allowed to ask Claude here. Press Ask again to open a Claude chat instead.'
      : code === 'rate_limited' ? 'Claude is busy for you right now. Try again in a minute.'
      : code === 'cancelled' ? 'Stopped.' : 'No answer: ' + ((e && e.message) || 'unknown error');
    if (code === 'not_granted') ASK.sample = null;
    if (box && !box.value && !last.shown) box.value = q;
  }
  last.live = false; ASK.busy = false; ASK.ctrl = null;
  dash.draw('ask_log'); dash.draw('ask_note');
}
dash.draw('ask_log', (el) => {
  el.replaceChildren();
  const mine = ASK.char === charKey(); // another character's chat is not shown here
  if (mine) ASK.turns.forEach((t) => {
    const b = make('div', 'nj-ask-msg nj-ask-' + t.role + (t.live ? ' nj-ask-live' : ''));
    b.append(make('span', 'nj-ask-who', t.role === 'user' ? 'You' : 'Claude'), make('div', 'nj-ask-text', t.shown));
    el.append(b);
  });
  document.querySelectorAll('.nj-ask-hello').forEach((h) => { h.hidden = mine && ASK.turns.length > 0; });
  el.scrollTop = el.scrollHeight;
});
function askOpen(open) {
  document.querySelectorAll('#ask-panel').forEach((p) => { p.hidden = !open; });
  document.querySelectorAll('#ask-open').forEach((b) => b.setAttribute('aria-expanded', open ? 'true' : 'false'));
  if (open) { const q = document.querySelector('#ask-q'); if (q) setTimeout(() => q.focus(), 0); }
  else { const b = document.querySelector('#ask-open'); if (b) b.focus(); }
}
document.querySelectorAll('#ask-open').forEach((b) => b.addEventListener('click', () => askOpen(true)));
document.querySelectorAll('#ask-close').forEach((b) => b.addEventListener('click', () => askOpen(false)));
document.querySelectorAll('#ask-panel').forEach((p) => p.addEventListener('keydown', (e) => { if (e.key === 'Escape') askOpen(false); }));
document.querySelectorAll('#ask-q').forEach((q) => q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; }));
dash.draw('ask_note', (el) => {
  el.textContent = ASK.note || (ASK.sample === null ? 'Ask opens a Claude chat with your question and this character\u2019s numbers in it.' : 'Answers use the numbers on this page; nothing is measured again. Press Analyse for new numbers.');
});
document.querySelectorAll('#ask-go').forEach((b) => b.addEventListener('click', () => { askSend(); }));
document.querySelectorAll('#ask-clear').forEach((b) => b.addEventListener('click', () => {
  if (ASK.ctrl) ASK.ctrl.abort();
  ASK.turns = []; ASK.note = ''; dash.draw('ask_log'); dash.draw('ask_note');
  const q = document.querySelector('#ask-q'); if (q) q.focus();
}));
// Enter sends, Shift+Enter makes a new line, as in a chat
document.querySelectorAll('#ask-q').forEach((q) => q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); askSend(); } }));
askSample().then(() => dash.draw('ask_note'));

