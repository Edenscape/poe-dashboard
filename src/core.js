// asc_art.js (loaded before this script) defines ascArtHTML; a copy without it falls back to the outline icons
window.ascArtHTML = window.ascArtHTML || function () { return null; };
const fmtInt = d3.format(',.0f');
const fmtDec = d3.format('.1f');
const signPct = (v) => (v > 0 ? '+' : v < 0 ? '-' : '') + fmtDec(Math.abs(v)) + '%';
const STALE_HOURS = 168;

function rowsOf(id) {
  const d = dash.data(id);
  return d.status === 'ok' && Array.isArray(d.data) ? d.data : null;
}
// "Still loading" and "failed" both come back from rowsOf() as nothing, so a page that only read rowsOf() showed a dash or
// "Loading..." for ever when a file or the saved characters did not load. These say which, and give a way to try again.
const FREE_COST = { Points: 1, Spirit: 1, Free: 1, Gems: 1, Respec: 1, Swap: 1, Use: 1 };
const RETRY_IDS = ['uploads', 'maindoc', 'settings', 'budget', 'prices', 'treemap', 'configopts', 'modtiers', 'gems_db', 'explain', 'changelog'];
function loadFailed(ids) { return ids.filter((id) => { try { return dash.data(id).status === 'error'; } catch (e) { return false; } }); }
function retryLoad() {
  RETRY_IDS.forEach((id) => { try { if (dash.data(id).status === 'error') Promise.resolve(dash.refresh(id)).catch(() => {}); } catch (e) { /* not a table here */ } });
  if (typeof doRefresh === 'function') doRefresh();
}
function loadFailBox(text, detail) {
  const b = make('div', 'nj-loadfail'); b.setAttribute('role', 'alert');
  const t = make('p', null, text); if (detail) t.title = detail;
  const btn = make('button', 'pg-btn', 'Try again'); btn.type = 'button';
  btn.addEventListener('click', () => { btn.disabled = true; btn.textContent = 'Trying\u2026'; retryLoad(); setTimeout(() => { btn.disabled = false; btn.textContent = 'Try again'; }, 7000); });
  b.append(t, btn); return b;
}
// The character page: one line under the header when any of its tables failed, since the headline cards only show a dash.
dash.draw('load_fail', (el) => {
  const bad = loadFailed(['c_run', 'c_live', 'c_upgrades', 'c_tree', 'c_treemap', 'roadmap', 'configopts']);
  el.replaceChildren();
  if (bad.length) el.append(loadFailBox('Part of this page did not load, so some numbers show as a dash. The analysis itself is still saved.', bad.join(', ')));
});
// The runtime gives the page every table cell as a number, text or true/false. A saved object (a character's analysis) arrives as JSON text, so read it back here.
// Analyses are stored as JSON text, and many drawings read the same one: each text is parsed once (callers only read the result).
const asObjCache = new Map();
function asObj(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  if (typeof v === 'string' && v.charAt(0) === '{') {
    if (asObjCache.has(v)) return asObjCache.get(v);
    let r = null;
    try { const o = JSON.parse(v); r = o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { r = null; }
    if (asObjCache.size > 12) asObjCache.clear();
    asObjCache.set(v, r); return r;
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
// ----- accent colour (the look itself is always Ivory): the dashboard's, or a character's own (Settings, and the gear on each card)
const ACCENTS = {
  ivory: ['#e9e4da', '#cdc6b8', '#f7f3ea', '#14120e'],
  emerald: ['#34d399', '#10b981', '#8ff0cb', '#04140d'], gold: ['#e3b85c', '#c99a3a', '#f3d79a', '#1a1405'],
  frost: ['#56c6f7', '#1ea7e8', '#b3e6fd', '#10100f'], ember: ['#fb8a3c', '#ea6a12', '#fdc39b', '#1c0a02'],
  arcane: ['#b8a1fb', '#8b6cf4', '#ddd2fe', '#130b27'], crimson: ['#f76680', '#e11d48', '#fdb2c0', '#1f0309'],
};
const TAB_KEYS = ['overview', 'upgrades', 'try', 'skills', 'tree', 'health', 'charset'];
function accentOf(key) { return Object.prototype.hasOwnProperty.call(ACCENTS, key) || /^#[0-9a-f]{6}$/i.test(key) ? key : 'ivory'; }
// any colour the player picked: lifted until it reads on black, with a lighter one for text
function accentVals(k) {
  if (ACCENTS[k]) return ACCENTS[k];
  let c = [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16));
  while (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 110) c = c.map((v) => Math.min(255, v + (255 - v) * 0.1 + 1));
  const m = (w) => 'rgb(' + c.map((v) => Math.round(v + (255 - v) * w)).join() + ')';
  return [m(0), m(0), m(0.55), '#14120e'];
}
function setAccentVars(el, key) { const a = accentVals(accentOf(key)); ['--acc', '--acc-2', '--acc-hi', '--acc-ink'].forEach((v, i) => el.style.setProperty(v, a[i])); }
function charKey() { return activeChar() || 'main'; }
/** One character's own settings (colour, opening tab, ranking, hidden rows, Spirit), kept under chars in the settings document. */
function charSet(id) { const c = settingsNow().chars; const v = c && typeof c === 'object' ? c[id || charKey()] : null; return v && typeof v === 'object' ? v : {}; }
function themeKey() { return accentOf((VIEW === 'char' && charSet().accent) || settingsNow().accent); }
function applyTheme() {
  try {
    const k = themeKey(), big = settingsNow().large === true;
    document.querySelectorAll('.pg').forEach((p) => { setAccentVars(p, k); p.classList.toggle('nj-large', big); p.classList.toggle('no-trade', VIEW === 'char' && noTrade()); });
  } catch (e) { /* settings not read yet: the next onData applies it */ }
}
// ----- which character the full view shows: the owner's main character (no filter) or an added one (filter "char" = its id)
function activeChar() { const v = dash.params().char; return typeof v === 'string' && v !== '' && v !== 'main' ? v : null; }
function mainU(maindoc) {
  // the main character's analysis, saved in data/team/meta/main the same way as an added one's
  const m = (maindoc && maindoc[0]) || null;
  const a = m ? asObj(m.analysis) : null;
  if (!a || !a.detail || !a.detail.kpis) return null;
  return Object.assign({}, m, { id: 'main', analysis: a });
}
// Spirit buffs the player switched off (a list of skill names on the character's document)
function buffsOff(doc) { const v = doc && doc.buffs_off; const a = Array.isArray(v) ? v : typeof v === 'string' && v ? (() => { try { return JSON.parse(v); } catch (e) { return []; } })() : []; return a.filter((x) => typeof x === 'string'); }
function pctOf(s) {
  if (s == null) return null;
  if (typeof s === 'number') return isFinite(s) ? s : null;
  const t = String(s);
  if (/per point/i.test(t)) return null;
  const m = /([+\-\u2212]?\d+(?:\.\d+)?)\s*%/.exec(t);
  return m ? Number(m[1].replace('\u2212', '-')) : null;
}
function divOf(s) { const m = /(\d+(?:\.\d+)?)\s*div/i.exec(String(s || '')); return m ? Number(m[1]) : null; }
// ----- Damage, Balanced or Survival (analysis detail.plans, plans.py): the same measured upgrades in three plans. The one picked is
// saved with the character; the rows, the ladder, the recommended tree and the home cards all follow it.
let planLocal = null;
function planPicked(u) {
  const P = u && u.analysis && u.analysis.detail && u.analysis.detail.plans; if (!P || !Array.isArray(P.list) || !P.list.length) return null;
  const want = planLocal && planLocal.key === u.id ? planLocal.v : charSet(u.id).plan, by = (id) => P.list.find((x) => x.id === id);
  return planFocus(u, by(want) || by(P.default) || P.list[0]);
}
// ----- Playing for: a plan was measured with everything in it. While mapping, the steps that only help on bosses are taken out (and the
// other way round), with the steps that only work beside one of them. What is left keeps the gain it was measured with in whichever of the
// plans had the fewest of the taken-out steps before it, so the same step reads the same in every plan; the totals are then an estimate (est).
function playOf(id) { const v = charSet(id).focus || settingsNow().focus; return v === 'boss' || v === 'both' ? v : 'map'; }
function planLater(u, p, play) {
  const own = (u.analysis.detail.upgrades || []).filter((d) => haveUp(u, d)).map((d) => Number(d.rank)); if (play === 'both') return new Set(own);   // passives the player has already
  const ups = u.analysis.detail.upgrades || [], row = (s) => ups.find((d) => Number(d.rank) === Number(s.rank)) || {}, name = (d) => String(d.upgrade || '');
  const S = p.steps.map((s) => ({ s, d: row(s) })), out = new Set(), skip = (x) => out.add(Number(x.s.rank));
  S.forEach((x) => { if (x.d.fits === (play === 'map' ? 'boss' : 'map') || (play === 'map' && /\bpaid with\b[^,;]*\bmapping\b/i.test(name(x.d)))) skip(x); });
  // "only once Aspect is in", "before the belt": which other step a title leans on, by its first capitalised word or its slot
  const near = (text, y) => { const t = text.toLowerCase(), slot = String(y.d.slot || '').toLowerCase().replace(/\s*\d+$/, ''), w = (/[A-Z][a-z']{3,}/.exec(name(y.d)) || [''])[0].toLowerCase(); return (slot && slot !== 'passives' && !/^gems/.test(slot) && t.indexOf(slot) >= 0) || (w && t.indexOf(w) >= 0); };
  S.forEach((x) => {
    if (out.has(Number(x.s.rank))) return;
    const gone = (text) => S.some((y) => y !== x && out.has(Number(y.s.rank)) && near(text, y)), after = /\b(?:only )?once (.+)$/i.exec(name(x.d)), before = /\bbefore the (.+)$/i.exec(name(x.d));
    if ((after && gone(after[1])) || (before && !x.s.dps && !x.s.ehp && gone(before[1]))) skip(x);
  });
  own.forEach((r) => out.add(r)); return out;
}
function planFocus(u, p) {
  const play = playOf(u.id), later = planLater(u, p, play); if (!later.size || !p.steps.some((s) => !later.has(Number(s.rank)))) return p;
  const P = u.analysis.detail.plans, best = {};
  P.list.forEach((q) => { const l = planLater(u, q, play); let n = 0; q.steps.forEach((s) => { if (l.has(Number(s.rank))) { n++; return; } const b = best[s.rank]; if (!b || n < b.n) best[s.rank] = { n, s }; }); });
  let sus = P.base.sus, ehp = P.base.ehp, cut = 0;
  const steps = [];
  p.steps.forEach((s) => {
    if (later.has(Number(s.rank))) { cut += divOf(s.cost) || 0; return; }
    const m = best[s.rank].s; sus *= 1 + (m.dps || 0) / 100; ehp *= 1 + (m.ehp || 0) / 100;
    steps.push(Object.assign({}, s, { dps: m.dps, ehp: m.ehp, sus: Math.round(sus), ehp_n: Math.round(ehp) }));
  });
  const pc = (a, b) => Math.round((a / b - 1) * 1000) / 10;
  return Object.assign({}, p, { steps, est: true, later, cost: Math.max(0, p.cost - cut), sus: Math.round(sus), ehp: Math.round(ehp), dps_pct: pc(sus, P.base.sus), ehp_pct: pc(ehp, P.base.ehp) });
}
// a row of the plan gets its place and the gain it was measured with there; an open row the plan leaves out is marked off
function planRow(o, p) {
  if (!p || o.cost === 'Done' || o.cost === 'Skip' || o.cost === 'Keep') return o;
  const i = p.steps.findIndex((s) => Number(s.rank) === Number(o.rank)), s = p.steps[i]; if (i < 0) return Object.assign(o, { off: true, later: !!(p.later && p.later.has(Number(o.rank))), ord: 1000 + Number(o.rank), do_now: false });
  return Object.assign(o, { ord: i + 1, gain_map: s.dps, gain_boss: s.dps, gain_ehp: s.ehp, gain_dps_text: signPct(s.dps), gain_ehp_text: signPct(s.ehp), do_now: p.steps.slice(0, i + 1).every((x) => /^(points|free|gems|spirit|respec|swap|use)$/i.test(x.cost || '') && !/levels? \d/i.test(x.label || '')) });
}
// a suggestion that is unsure, or that top players or Path of Building speak against, and is no step of the plan: every list shows these last, apart
// An analysis from before 29 Dec 2026 has no `unsure`, but says it in its text, so nobody has to analyse again to see it. test_units.py checks that
// autoplan.py still writes these sentences.
const DOUBTS = [
  [/that part of the gain is an estimate/i, 'Part of the gain is an estimate, not a measurement.'],
  [/their effect was put in by hand/i, 'Path of Building cannot read all of its lines, so their effect was put in by hand.'],
  [/mostly means it cannot score/i, 'Path of Building cannot score what you would give up for it.'],
  [/counts it as always up/i, 'It is counted as always on. What you get depends on how often you keep it up.'],
  [/picked by its text/i, 'It was picked by its text, as Path of Building cannot measure it.']
];
function doubtOf(d) { const t = [d.detail, d.tradeoff, d.evidence].join(' '), h = DOUBTS.find(([re]) => re.test(t)); return h ? h[1] : ''; }
function apart(d) { return !!(d.unsure || d.clash) && !(d.ord < 1000); }
// Turns a character's saved analysis into the rows the page draws.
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
    const p = planPicked(u), B = p && u.analysis.detail.plans.base;
    if (B) return [{ step: 0, label: 'Your build now', cost: 'Saved', dps_map: B.sus, dps_boss: B.sus, ehp: B.ehp, note: 'What a Pinnacle fight gives.' }].concat(p.steps.map((s, i) => ({ step: i + 1, rank: s.rank, label: s.label, cost: s.cost, dps_map: s.sus, dps_boss: s.sus, ehp: s.ehp_n, note: signPct(s.dps) + ' DPS and ' + signPct(s.ehp) + ' EHP at this step.' })));
    const L = (u.analysis.detail.ladder || []).slice().sort((a, b) => a.step - b.step);
    const from = L.some((r) => r.step === 1) ? L.filter((r) => r.step >= 1) : L;
    const sheet = L.find((r) => r.step === 0);
    return from.map((r, i) => ({
      step: i, label: i === 0 ? 'Your build now' : r.label, cost: i === 0 ? 'Saved' : r.cost,
      dps_map: r.dps, dps_boss: r.dps, ehp: r.ehp,
      note: i === 0 && sheet && sheet !== r ? r.note + ' The sheet shows ' + fmtInt(sheet.dps) + ': ' + sheet.note : r.note
    }));
  },
  defence: (u) => (u.analysis.detail.defence || []).map((d) => ({ type: d.type, max_map: d.max_hit, max_boss: d.max_hit })),
  skills: (u) => {
    const k = u.analysis.detail.kpis || {};
    // Spirit buffs the player marked off on the Skills tab (the game's export cannot say which are on): applied here
    // at once, so the meter is right before the next analysis measures the build without them
    const off = new Set(buffsOff(u)), was = new Set(Array.isArray(u.analysis.buffs_off) ? u.analysis.buffs_off : []);
    return (u.analysis.detail.skills || []).map((s, i) => {
      const buff = /spirit buff/i.test(String(s.kind || '')) && !/not in your file/i.test(String(s.kind || '')) && (s.spirit_cost || 0) > 0;
      const isOff = buff && off.has(s.skill), turnedOn = buff && !isOff && (was.has(s.skill) || s.buff_off);
      const now = isOff ? 0 : turnedOn ? s.spirit_cost : s.spirit_now;
      return {
        order: i + 1, skill: s.skill, kind: s.kind, level: '', supports: s.supports || '', spirit_saved: now, spirit_rec: isOff ? 0 : turnedOn ? s.spirit_cost : s.spirit_rec,
        spirit_cost: s.spirit_cost, verdict: isOff ? 'Off' : (s.verdict === 'Off' ? 'Keep' : s.verdict), note: isOff && !s.buff_off ? 'Switched off: press Analyse to measure the build without it.' : turnedOn ? 'Switched back on: press Analyse to measure it.' : s.note,
        max_spirit: k.spirit_total, is_buff: buff, buff_off: isOff
      };
    });
  },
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
    const P = treePlaces(u), at = marksOf(u).attr;
    const want = String(u.asc || '').toLowerCase();
    const mine = (base.asc || []).filter((r) => String(r.ascendancy || '').toLowerCase() === want);
    const tree = base.tree.filter((r) => !(mine.length && Number(r.asc) === 1));
    return tree.concat(mine).map((r) => { const n = Number(r.id), c = at[n] && ATTR_NAME[at[n]]; return Object.assign({}, r, c ? { name: c, effect: '+5 to ' + c } : null, { taken: P.now.get(n) || '', was: P.was.get(n) || '', an: P.an.get(n) || '' }); });
  },
  upgrades: (u) => { const p = planPicked(u); return (u.analysis.detail.upgrades || []).filter((d) => !haveUp(u, d)).map((d) => {
    const o = {
      rank: d.rank, upgrade: d.upgrade, slot: d.slot || (d.cost === 'Points' ? 'Passives' : d.cost === 'Spirit' ? 'Skill gems' : ''),
      detail: d.detail, gain_map: pctOf(d.gain_dps), gain_boss: pctOf(d.gain_dps), gain_ehp: pctOf(d.gain_ehp),
      gain_dps_text: d.gain_dps && d.gain_dps !== '\u2014' ? String(d.gain_dps) : '', gain_ehp_text: d.gain_ehp && d.gain_ehp !== '\u2014' ? String(d.gain_ehp) : '',
      cost: d.cost, confidence: d.evidence, source: d.evidence, do_now: !!d.do_now,
      why: d.why || '', get: d.get || '', tradeoff: d.tradeoff || '', fits: d.fits || '', nodes: d.nodes || null, pay: d.pay || '', needs: Array.isArray(d.needs) ? d.needs : null, back: Array.isArray(d.back) ? d.back : null, clash: d.clash || '', unsure: d.unsure || (d.clash ? '' : doubtOf(d)), alone: !!d.alone, range: d.range || null
    };
    (d.links || []).slice(0, 3).forEach((l, i) => { o['link' + (i + 1) + '_label'] = l.label; o['link' + (i + 1) + '_url'] = l.url; });
    return planRow(o, p);
  }); },
  tiers: (u) => {
    const built = divOf(u.analysis.budget_used);
    const out = [];
    (u.analysis.detail.upgrades || []).forEach((d) => {
      (d.links || []).forEach((l, i) => {
        if (!safeTradeUrl(l.url)) return;
        out.push({
          key: u.id + ':' + d.rank + ':' + i, rank: d.rank, slot: d.slot || 'Gear', tier: l.tier || (d.cost === 'Cheap' ? ['Cheaper', 'Cheaper, looser'] : ['Best', 'Looser', 'Cheaper'])[i] || 'Option ' + (i + 1), need: l.label, up: d.upgrade,
          gain_map: pctOf(d.gain_dps), gain_boss: pctOf(d.gain_dps), gain_ehp: pctOf(d.gain_ehp), fits: d.fits || '', extra: i === 0 ? d.upgrade : '', url: l.url, built_for: built
        });
      });
    });
    return out;
  },
  risks: (u) => {
    const ord = { critical: 0, high: 1, medium: 2, info: 3 };
    return (u.analysis.detail.risks || []).slice().sort((a, b) => (ord[a.severity] ?? 9) - (ord[b.severity] ?? 9));
  },
  // every gear slot, charm, flask and skill group the analysis weighed, with its verdict (asked 20 Dec 2026)
  coverage: (u) => (u.analysis.detail.coverage || []).map((c, i) => ({
    order: i + 1, area: c.area || '', slot: c.slot || '', item: c.item || '', verdict: c.verdict || '', note: c.note || '', rank: c.rank == null ? '' : c.rank
  })),
  picks: (u) => {
    const D = u.analysis.detail;
    return (D.passives_defence || []).map((p) => Object.assign({ kind: 'Survival' }, p)).concat((D.passives_damage || []).map((p) => Object.assign({ kind: 'Damage' }, p)));
  }
};
function charTable(kind, base, uploads, maindoc) {
  const id = activeChar();
  const u = id ? (charRows(uploads) || []).find((x) => x.id === id) : mainU(maindoc);
  if (kind === 'treemap' && (!u || !u.analysis || !u.analysis.detail)) return (base.tree || []).map((r) => Object.assign({}, r, { taken: '' }));
  if (!u || !u.analysis || !u.analysis.detail) return [];
  if (kind === 'treemap' && !(u.analysis.detail.tree_nodes || []).length) return (base.tree || []).map((r) => Object.assign({}, r, { taken: '' }));
  return ADAPT[kind](u, base);
}
dash.calc('c_run', { inputs: ['uploads', 'maindoc'], title: 'Character summary', description: 'The character on screen, from its analysis.', fn: (uploads, maindoc) => charTable('run', null, uploads, maindoc) });
dash.calc('c_ladder', { inputs: ['uploads', 'maindoc', 'settings'], title: 'DPS ladder', description: 'The upgrades of the character on screen, stacked in order from its sustainable DPS.', fn: (uploads, maindoc) => charTable('ladder', null, uploads, maindoc) });
dash.calc('c_defence', { inputs: ['uploads', 'maindoc'], title: 'Largest hit survivable', description: 'Max hit by damage type for the character on screen.', fn: (uploads, maindoc) => charTable('defence', null, uploads, maindoc) });
dash.calc('c_skills', { inputs: ['uploads', 'maindoc'], title: 'Skills and Spirit', description: 'Gem groups and Spirit costs for the character on screen.', fn: (uploads, maindoc) => charTable('skills', null, uploads, maindoc) });
// A resistance over its cap is good (it covers curses and exposure); it only costs something when a rune could go,
// so a capped resistance shows as fine unless its note says a rune could be swapped out.
function capCheck(c) {
  if (!c || c.status !== 'warn' || !/resist/i.test(String(c.check || '') + ' ' + String(c.area || ''))) return c;
  if (c.value == null || c.target == null || Number(c.value) < Number(c.target) || /rune/i.test(String(c.note || ''))) return c;
  return Object.assign({}, c, { status: 'ok' });
}
dash.calc('c_checks', { inputs: ['uploads', 'maindoc'], title: 'Build health checks', description: 'Caps and requirements for the character on screen.', fn: (uploads, maindoc) => { const r = charTable('checks', null, uploads, maindoc); return Array.isArray(r) ? r.map(capCheck) : r; } });
dash.calc('c_gems', { inputs: ['uploads', 'maindoc'], title: 'Skill gems and supports', description: 'Support advice for the character on screen.', fn: (uploads, maindoc) => charTable('gems', null, uploads, maindoc) });
dash.calc('c_tree', { inputs: ['uploads', 'maindoc'], title: 'Passive points', description: 'Passive point split for the character on screen.', fn: (uploads, maindoc) => charTable('tree', null, uploads, maindoc) });
dash.calc('c_treemap', { inputs: ['treemap', 'asctrees', 'uploads', 'maindoc'], title: 'Passive tree map', description: 'The tree map with the nodes of the character on screen lit, and the ascendancy named in that character\u2019s build.', fn: (treemap, asctrees, uploads, maindoc) => { const t = charTable('treemap', { tree: treemap, asc: asctrees }, uploads, maindoc); return t && t.tree ? t.tree : t; } });
dash.calc('c_tiers', { inputs: ['uploads', 'maindoc'], title: 'Gear searches by tier', description: 'Trade searches for the character on screen.', fn: (uploads, maindoc) => charTable('tiers', null, uploads, maindoc) });
dash.calc('c_upgrades', { inputs: ['uploads', 'maindoc', 'settings'], title: 'Upgrade list', description: 'Ranked upgrades for the character on screen. When you change config settings that were measured, the gains are the measured (or estimated) ones for those settings.', fn: (uploads, maindoc) => withScenario(charTable('upgrades', null, uploads, maindoc), uploads, maindoc) });
dash.calc('c_risks', { inputs: ['uploads', 'maindoc'], title: 'Risks the audit flagged', description: 'poe2brain\u2019s hardcore audit risks for the character on screen.', fn: (uploads, maindoc) => {
  if (activeChar() || mainU(maindoc)) return charTable('risks', [], uploads, maindoc);
  const a = asObj(((maindoc || [])[0] || {}).analysis) || {};
  const ord = { critical: 0, high: 1, medium: 2, info: 3 };
  return ((a.extra && a.extra.risks) || []).slice().sort((x, y) => (ord[x.severity] ?? 9) - (ord[y.severity] ?? 9));
} });
dash.calc('c_coverage', { inputs: ['uploads', 'maindoc'], title: 'Everything checked', description: 'Each gear slot, charm, flask and skill group the analysis weighed, and its verdict.', fn: (uploads, maindoc) => charTable('coverage', [], uploads, maindoc) });
dash.calc('c_picks', { inputs: ['uploads', 'maindoc'], title: 'Best passives to take next', description: 'The analysis\u2019s ranked notables.', fn: (uploads, maindoc) => charTable('picks', [], uploads, maindoc) });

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
  description: 'Percent change in DPS (sustainable) from the build as saved to the last ladder step.',
  fn: (ladder) => {
    const saved = ladder.find((r) => r.step === 0), top = ladder[ladder.length - 1];
    if (!saved || !top) return [];
    return [{ top_dps_map: top.dps_map, top_vs_saved: Math.round((top.dps_map / saved.dps_map - 1) * 1000) / 10 }];
  }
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

// its own drawing, so the sign and % do not depend on how the host formats plain numbers
dash.draw('vs_now', (el) => { const r = (rowsOf('c_live') || [])[0], v = r && r.top_vs; el.textContent = v == null || !isFinite(v) ? '\u2014' : signPct(v); });
// a million or more reads as 8.65M; the exact figure shows when you rest on it
function shortNum(v) { return typeof v === 'number' && Math.abs(v) >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v); }
dash.draw('num', (el) => {
  const row = pickRow(el);
  if (!row) { el.textContent = '—'; return; }
  const v = row[el.dataset.field];
  const f = el.dataset.fmt;
  if (v == null) el.textContent = '—';
  else if (f === 'int') el.textContent = fmtInt(v);
  else if (f === 'short') { el.textContent = shortNum(v); if (v >= 1e6) el.title = fmtInt(v); else el.removeAttribute('title'); }
  else if (f === 'pct') el.textContent = signPct(v);
  else if (f === 'pctplain') el.textContent = fmtDec(v).replace(/\.0$/, '') + '%';
  else if (f === 'date') el.textContent = fmtDate(v);
  else el.textContent = String(v);
});

// The day the rules for choosing upgrades last changed for the better, and how. Move this whenever analysis/SKILL.md or autoplan.py
// starts to recommend differently: every analysis made before it says so at the top.
const ADVICE = { at: '2026-12-28T19:30:00Z', what: 'gear is now measured as whole items you could really get' };
const adviceOld = (at) => !!at && String(at) < ADVICE.at;
// Shown as "Out of date" on the Analysed line with a dot on Analyse; a tap on it opens this sentence (27 Dec 2026: it was a box across
// every tab). staleText() works the sentence out; it is in dashboard/live.js, for room.
let staleOpen = false;
dash.draw('stale', (el) => {
  const t = typeof staleText === 'function' ? staleText() : '';
  el.textContent = t; el.classList.toggle('pg-on', !!t && staleOpen);
  document.querySelectorAll('#view-char').forEach((v) => v.classList.toggle('is-stale', !!t));
});

dash.draw('err', (el) => {
  const d = dash.data('c_upgrades');
  el.textContent = d.status === 'error' ? 'The upgrade list did not load.' : '';
});

function chip(text, cls) { return make('span', 'pg-chip ' + cls, text); }
// Everything that was checked: one row per slot or skill group, linked to its upgrade row when it has one.
// a checked slot or skill: the gem, then the item in that slot
function covPic(d) { const n = picIn(d.slot, 'gem') || (/skill|gem|buff/i.test(d.area || '') ? picIn(d.item, 'gem') : ''); return n ? pic(n, null, 'gem', 'gem') : wornPic(d.slot); }
const COV_CLS = { upgrade: 'pg-c-swap', option: 'pg-c-option', keep: 'pg-c-keep', empty: 'pg-c-check', drop: 'pg-c-drop' };
dash.draw('cov_body', (el) => {
  el.replaceChildren();
  const r = rowsOf('c_coverage');
  if (!r) return;
  r.forEach((d) => {
    const tr = document.createElement('tr');
    tr.setAttribute('data-row', String(d.order - 1));
    const v = make('td'), vc = String(d.verdict || '').toLowerCase();
    v.append(chip(d.verdict || '\u2014', COV_CLS[vc] || 'pg-c-keep'));
    if (d.rank !== '' && d.rank != null) v.append(make('span', 'nj-covrank', ' #' + d.rank));
    const nt = make('td', 'pg-detail', d.note);
    { const uc = uniqChips(null, [d.item, d.note]); if (uc) nt.append(uc); }
    const sl = make('td', 'pg-strong'), box = make('div', 'tdp'); box.append(covPic(d), make('span', null, d.slot)); sl.append(box);
    tr.append(make('td', null, d.area), sl, make('td', null, d.item), v, nt);
    el.append(tr);
  });
});
dash.draw('cov_count', (el) => { const r = rowsOf('c_coverage'); el.textContent = r ? String(r.length) : '\u2014'; });
dash.draw('cov_empty', (el) => {
  const r = rowsOf('c_coverage');
  el.textContent = r && !r.length ? 'This analysis predates the full check of every slot and skill. Press Analyse to get it.' : '';
});
// Why a pick, what it gives up, and who it helps (mapping, bosses or both): written by the analysis for each row.
const FITS = { map: 'Mapping', boss: 'Bosses', both: 'Mapping and bosses' };
function upgReasons(el, d) {
  const pts = d.cost === 'Points' && !['Done', 'Skip', 'Keep'].includes(d.cost);
  if (!d.why && !d.tradeoff && !d.fits && !d.get && !pts) return;
  const box = make('div', 'nj-why');
  if (d.fits && FITS[d.fits]) {
    const off = d.fits === 'boss' && focusKey() === 'map';
    const f = make('span', 'nj-fits nj-fits-' + d.fits + (off ? ' nj-fits-off' : ''), 'Helps: ' + FITS[d.fits]);
    if (off) f.title = 'This character is set to mapping (Settings): this pick is for bosses.';
    box.append(f);
  }
  if (d.unsure) { const p = make('p'); p.append(make('b', null, 'Unsure: '), d.unsure); box.append(p); }
  if (d.why) { const p = make('p'); p.append(make('b', null, 'Why: '), d.why); box.append(p); }
  if (d.get) { const p = make('p'); p.append(make('b', null, 'Getting it: '), d.get); box.append(p); }
  if (d.tradeoff) { const p = make('p'); p.append(make('b', null, 'Trade-off: '), d.tradeoff); box.append(p); }
  // every passive point comes from somewhere: say what pays for it, or that the analysis did not say
  if (pts) { const p = make('p', d.pay || pointsSource(d) ? '' : 'nj-paywarn'); p.append(make('b', null, 'Points: '), d.pay || pointsSource(d) || 'the analysis did not say which points pay for this. Analyse again to get it.'); box.append(p); }
  el.append(box);
}

dash.draw('upg_body', (tb) => {
  const r = rowsOf('c_upgrades');
  tb.replaceChildren();
  if (!r) return;
  const hideIt = hideDone();
  const fk = focusKey(), offF = (d) => ((fk === 'map' && d.fits === 'boss') || (fk === 'boss' && d.fits === 'map') ? 1 : 0);
  ((typeof upTable === 'function' && upTable(r)) || r.slice().sort((a, b) => offF(a) - offF(b))).forEach((d) => {
    if (isTreeUp(d) || !upgShown(d)) return;
    if (hideIt && UPG_F !== 'Keep' && (d.cost === 'Done' || d.cost === 'Skip')) return;
    const tr = make('tr', d.do_now ? 'pg-hot' : (d.cost === 'Skip' || d.cost === 'Done') ? 'pg-skip' : '');
    tr.append(make('td', 'pg-num', String(d.rank)));
    { const u = make('td', 'pg-strong'), box = make('div', 'tdp'); box.append(rowPic(d), make('span', null, d.upgrade)); u.append(box); tr.append(u); }
    const dt = make('td', 'pg-detail', d.detail);
    upgReasons(dt, d);
    { const uc = uniqChips(d, [d.upgrade, d.detail, d.why, d.tradeoff]); if (uc) dt.append(uc); }
    const lk = [1, 2, 3].filter((i) => safeTradeUrl(d['link' + i + '_url']));
    if (lk.length) {
      const box = make('div', 'pg-links');
      lk.forEach((i) => {
        const a = make('a', null, d['link' + i + '_label'] || 'Trade search'); a.href = capUrl(d['link' + i + '_url']); a.target = '_blank'; a.rel = 'noopener'; box.append(a);
        const cp = make('button', 'nj-copylink', 'Copy'); cp.type = 'button'; cp.title = 'Copy this trade search link'; cp.setAttribute('aria-label', 'Copy the link for ' + a.textContent);
        cp.addEventListener('click', () => copyText(a.href, 'Trade link copied.')); box.append(cp);
      });
      dt.append(box);
    }
    if (isGearRow(d)) {
      const cb = make('button', 'nj-craftbtn', 'Craft this'); cb.type = 'button';
      cb.title = 'Open the crafting advisor on a white base for this slot, with these mods as targets';
      cb.addEventListener('click', () => craftThis(d));
      dt.append(cb);
    }
    if (typeof gotBtn === 'function' && d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep') { dt.append(gotBtn(d)); if (isGot(d)) tr.classList.add('nj-got'); }
    tr.append(dt);
    const est = d.scen === 'estimate' ? '\u2248' : '';
    const gm = make('td', 'pg-num', d.gain_map == null ? (d.gain_dps_text || '—') : est + signPct(d.gain_map));
    const second = d.gain_ehp;
    const gb = make('td', 'pg-num', second == null ? (d.gain_ehp_text || '—') : signPct(second));
    tr.append(gm, gb);
    const c = make('td');
    c.append(chip(d.cost === 'Cheap' && noTrade() ? 'Easy' : d.cost, 'pg-c-' + String(d.cost).toLowerCase().split(' ')[0]));
    { const k = DONE_COST[d.cost] ? null : costOf(d); if (k && k.real) { const s = make('small', 'nj-uqp', costTxt(k)); s.title = k.how; if (savedBudget() && k.div > savedBudget()) { s.classList.add('gt-over'); s.title += '. More than your ' + fmtDiv(savedBudget()) + ' div.'; } c.append(' ', s); } }
    tr.append(c);
    tr.append(make('td', null, evidenceOf(d)));
    { // labels for the stacked layout on narrow screens (the column headings are hidden there)
      const th = Array.from((tb.closest('table') || document).querySelectorAll('thead th')).map((h) => { const v = Array.from(h.querySelectorAll('span')).find((x) => !x.hidden); return (v || h).textContent.trim(); });
      Array.from(tr.children).forEach((td, k) => { if (th[k]) td.dataset.label = th[k]; });
    }
    tb.append(tr);
  });
});

dash.draw('kpi_weak', (el) => {
  const r = rowsOf('c_defence');
  el.replaceChildren();
  if (!r || r.length < 2) { el.append(make('div', 'pg-kl', 'Smallest max hit'), make('div', 'pg-kn', '—')); return; }
  const s = r.slice().sort((a, b) => a.max_map - b.max_map);
  const kl = make('div', 'pg-kl'); kl.append(statSym(s[0].type) || sy('shield'), 'Biggest ' + s[0].type.toLowerCase() + ' hit'); kl.title = 'The largest single hit you survive, for the damage type you are weakest to';
  el.append(kl, make('div', 'pg-kn', fmtInt(s[0].max_map)), make('div', 'pg-kd', 'next: ' + s[1].type.toLowerCase() + ' ' + fmtInt(s[1].max_map)));
});

dash.draw('gems_err', (el) => {
  const d = dash.data('c_gems');
  el.textContent = d.status === 'error' ? 'The skill and support list did not load.' : '';
});

dash.draw('gems_body', (tb) => {
  const r = rowsOf('c_gems');
  tb.replaceChildren();
  if (!r) return;
  // three columns of dashes say nothing: they show once a swap was measured
  tb.closest('table').classList.toggle('no-gain', !r.some((d) => d.gain_map != null || d.gain_boss != null || d.gain_ehp != null));
  // the Skills card above already shows every support you keep: this table lists only the changes worth making
  const rows = r.filter((d) => String(d.action || '').toLowerCase() !== 'keep');
  tb.closest('.nj-panel').classList.toggle('no-rows', !rows.length); // nothing to change: no empty table
  rows.forEach((d) => {
    const tr = make('tr', d.action === 'Swap' ? 'pg-hot' : d.action === 'Skip' ? 'pg-skip' : '');
    tr.append(make('td', null));
    tr.firstChild.append(chip(d.action, 'pg-c-' + String(d.action).toLowerCase()));
    { const u = make('td', 'pg-strong'), box = make('div', 'tdp'); box.append(pic(d.skill, 'px-m', 'gem', 'gem'), make('span', null, d.skill)); u.append(box); tr.append(u); }
    tr.append(make('td', 'pg-detail', d.now));
    const dt = make('td', 'pg-detail', d.advice);
    if (safeTradeUrl(d.link_url)) {
      const box = make('div', 'pg-links');
      const a = make('a', null, d.link_label || 'Trade search'); a.href = d.link_url; a.target = '_blank'; a.rel = 'noopener'; box.append(a);
      dt.append(box);
    }
    tr.append(dt);
    ['gain_map', 'gain_boss', 'gain_ehp'].forEach((k) => tr.append(make('td', 'pg-num g-col', d[k] == null ? '—' : signPct(d[k]))));
    tr.append(make('td', null, d.evidence));
    tb.append(tr);
  });
});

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
// Picture for an item from ITEM_ART (asc_art.js), which has every gear base and unique: exact name, exact base, then the longest known
// name inside the base or, for a magic or unique item, inside its own name ("Seething Ultimate Life Flask of the Drought").
// Only an empty slot, or an item newer than the picture table, keeps the outline icon.
const ART_ALIAS = { 'life flask': 'ultimate life flask', 'mana flask': 'ultimate mana flask' };
let ART_KEYS = null;
function artFor(it) {
  if (settingsNow().plain_icons === true) return null;
  const IA = window.ITEM_ART || {}, tidy = (s) => String(s || '').toLowerCase().replace(/[\u2019\x60]/g, "'").replace(/^(superior|exceptional) /, '').trim();
  const n = tidy(it.name), b = tidy(it.base), hit = (k) => IA[k] || IA[ART_ALIAS[k]];
  if (!n) return null;
  if (hit(n) || hit(b)) return hit(n) || hit(b);
  ART_KEYS = ART_KEYS || Object.keys(IA).filter((k) => k.length > 3).sort((x, y) => y.length - x.length);
  const within = (s) => { const w = ' ' + s.replace(/[^a-z0-9'\- ]+/g, ' ') + ' '; return s && ART_KEYS.find((k) => w.includes(' ' + k + ' ')); };
  let k = within(b) || (it.rarity !== 'rare' || !b || b === 'charm' ? within(n) : null);
  if (!k && /charm/i.test(it.slot + ' ' + b)) k = ART_KEYS.find((x) => / charm$/.test(x) && n.includes(x.replace(/ charm$/, '')));   // listed without the word "Charm"
  return k ? IA[k] : null;
}
// The picture itself: a plain image address, or [sheet, x, y, width, height] cut out of a packed sheet.
function artEl(a, gone) {
  if (Array.isArray(a)) {
    const S = window.ITEM_SHEETS || {}, NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), cut = document.createElementNS(NS, 'svg'), im = document.createElementNS(NS, 'image');
    s.setAttribute('viewBox', '0 0 ' + a[3] + ' ' + a[4]); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    [['href', S.urls[a[0]]], ['x', -a[1]], ['y', -a[2]], ['width', S.size[0]], ['height', S.size[1]]].forEach(([k, v]) => im.setAttribute(k, v));
    cut.setAttribute('width', a[3]); cut.setAttribute('height', a[4]); cut.setAttribute('overflow', 'hidden');   // the inner frame hides the neighbours on the sheet
    im.addEventListener('error', gone); cut.append(im); s.append(cut); return s;
  }
  // lazy: a page with many pictures (the crafting prices) fetches only the ones scrolled into view
  const im = make('img'); im.alt = ''; im.draggable = false; im.loading = 'lazy'; im.decoding = 'async'; im.addEventListener('error', gone); im.src = a; return im;
}
const EC = { phys: '#c8c2b4', fire: '#e0564f', cold: '#5aa7e8', light: '#f2c94c', chaos: '#e060c0' };
const kfmt = (v) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 10000 ? Math.round(v / 1000) + 'k' : (v / 1000).toFixed(1) + 'k');
function colored(text, color) { const s = make('span', null, text); s.style.color = color; return s; }
function triple(parts) {
  const w = make('span', 'nj-trip');
  parts.forEach(([t, c], i) => { if (i) w.append(make('span', 'nj-sl', ' / ')); w.append(colored(t, c)); });
  return w;
}

dash.draw('head_sub', (el) => {
  const r = rowsOf('c_run');
  if (!r || !r[0]) { el.textContent = '—'; return; }
  const p = String(r[0].class_line).split(' · ');
  const lvl = (p[2] || '').replace(/^level/i, 'Level');
  el.textContent = [lvl, p[1]].filter(Boolean).join(' ');
});
dash.draw('portrait', (el) => {
  const pr = el.closest('#view-char') ? (rowsOf('roster') || []).find((x) => x.id === charKey()) : null;
  el.innerHTML = (pr && ascArtHTML(pr.asc, pr.cls)) || '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
});

dash.draw('stats_panel', (el) => {
  const ck = rowsOf('c_checks'), df = rowsOf('c_defence'), run = rowsOf('c_run'), sk = rowsOf('c_skills'), ld = rowsOf('c_ladder');
  el.replaceChildren();
  if (!ck) { el.append(make('span', 'pg-err', 'The stats did not load.')); return; }
  const get = (name) => ck.find((x) => x.check === name);
  const sec = (t) => el.append(make('div', 'nj-sh', t));
  const line = (label, node, tip) => {
    const r = make('div', 'nj-kv'), k = make('span', 'nj-k'), ic = label === 'Resistances' ? sy('shield') : label === 'Attributes' ? sy('str') : statSym(label); if (ic) k.append(ic); k.append(label); r.append(k);
    const v = make('span', 'nj-v'); v.append(node); r.append(v);
    if (tip) r.title = tip;
    el.append(r);
  };
  const txt = (t, cls) => make('span', cls || null, t);
  sec('Character');
  const st = get('Strength (weapon set 1)') || get('Strength'), dx = get('Dexterity'), it = get('Intelligence (weapon set 3)') || get('Intelligence');
  const setWord = (c) => (c.weapon_set && Array.isArray(c.per_set) && c.per_set.length > 1 ? ' (weapon set ' + c.weapon_set + ')' : '');
  if (st && dx && it) line('Attributes', triple([[fmtInt(st.value), '#e0564f'], [fmtInt(dx.value), '#5bbf6a'], [fmtInt(it.value), '#5aa7e8']]), 'Strength needs ' + st.target + setWord(st) + ', Dexterity ' + dx.target + setWord(dx) + ', Intelligence ' + it.target + setWord(it) + '. Each weapon set only has to meet its own.');
  const pp = get('Passive points used');
  if (pp && pp.target > 0) line('Passive points', txt(fmtInt(pp.value) + ' / ' + fmtInt(pp.target)));
  sec('Defensive');
  const rk = run && run[0];
  if (rk) {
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
  if (rs.length) { const w = make('span', 'nj-res'); rs.forEach(([t, c], i) => { const s = make('span'); s.style.color = c; s.append(sy(['fire', 'cold', 'bolt', 'chaos'][i]), t); w.append(s); }); line('Resistances', w, 'Fire, cold, lightning, chaos, from Path of Building.'); }
  sec('Recovery');
  if (rk && rk.mana_regen != null) line('Mana per second', txt(fmtInt(rk.mana_regen) + ' regen / ' + fmtInt(rk.mana_cost_per_s) + ' spent', rk.mana_regen < rk.mana_cost_per_s ? 'nj-warn' : null));
  const rg = get('Net life regeneration per second');
  if (rg) { const n = txt((rg.value < 0 ? '\u2212' : '') + fmtInt(Math.abs(rg.value)) + '/s', rg.value < 0 ? 'nj-warn' : null); line('Net life regen', n); }
  if (ld && ld.length) {
    sec('Damage');
    const s0 = ld.find((x) => x.step === 0), top = ld[ld.length - 1];
    if (rk && rk.inflation_pct != null) line('Sheet overstates damage by', txt(signPct(rk.inflation_pct), rk.inflation_pct > 25 ? 'nj-warn' : null), 'How much the PoB sheet overstates damage against a Pinnacle boss, from conditions a boss fight does not hold.');
    if (rk && rk.attacks_per_s != null) line('Uses per second', txt(String(rk.attacks_per_s)));
    if (rk && rk.crit_chance != null) line('Critical hit', txt(rk.crit_chance + '% chance, ' + rk.crit_multi + 'x'));
    if (rk && rk.move_pct != null) line('Movement speed', txt('+' + rk.move_pct + '%'));
    sec('Main skill');
    const card = make('div', 'nj-mskill');
    const ic = pic((rk && rk.main_skill) || '', 'px-m', 'swords', 'gem');
    const mid = make('div', 'nj-mmid');
    mid.append(make('div', 'nj-mname', (rk && rk.main_skill) || 'Main skill'), make('div', 'nj-msub', 'Boss DPS'));
    const box = make('div', 'nj-mdps'); box.append(make('b', null, kfmt(bossNow(activeChar(), s0.dps_map))), make('i'));
    card.append(ic, mid, box);
    el.append(card);
  }
});

function runePic(n) { return pic(n, null, null, 'item'); }   // mkTile has a pic of its own
const PL = { main: ['1 / 3', '2 / 6'], off: ['7 / 9', '2 / 6'], 'Helmet': ['4 / 6', '2 / 4'], 'Body armour': ['4 / 6', '4 / 7'], 'Amulet': ['6 / 7', '4 / 5'], 'Ring 1': ['3 / 4', '5 / 6'], 'Ring 2': ['6 / 7', '5 / 6'], 'Gloves': ['2 / 4', '6 / 8'], 'Belt': ['4 / 6', '7 / 8'], 'Boots': ['6 / 8', '6 / 8'], flask0: ['2 / 3', '8 / 10'], flask1: ['7 / 8', '8 / 10'] };
const GS = { main: { wset: 1, selKey: null }, basic: { wset: 1, selKey: null } };

dash.draw('gear_cards', (box) => addedGear(box));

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
    // drawn the way the game draws an item: name band, type and requirements, a rule, then the mods; what the dashboard adds sits underneath (27 Dec 2026)
    detail.dataset.rar = it.rarity;
    const head = make('div', 'nj-th nj-rar-' + it.rarity);
    head.append(make('div', 'nj-tn', it.name));
    if (it.base && it.base !== it.name) head.append(make('div', 'nj-tb', it.base));
    detail.append(head);
    const body = make('div', 'nj-tbody'), foot = make('div', 'nj-tfoot');
    const src = String(it.src || ''), num = (re) => Number((re.exec(src) || [0, 0])[1]) || 0;
    const props = make('div', 'nj-props'), prop = (k, v, aug) => { const d = make('div'); d.append(make('span', 'k', k + ': '), make('span', aug ? 'v aug' : 'v', v)); return d; };
    const kind = window.gearClass ? window.gearClass(it) : '', ql = num(/^\s*Quality: *(\d+)/m), lv = num(/^\s*LevelReq: *(\d+)/m);
    if (kind) props.append(make('div', 'k', kind));
    if (ql) props.append(prop('Quality', '+' + ql + '%', true));
    const ct = window.gearCatalyst ? window.gearCatalyst(it) : null; if (ct) props.append(prop('Quality (' + ct[0] + ' Modifiers)', '+' + ct[1] + '%', true));
    (window.gearProps ? window.gearProps(it) : []).forEach(([k, v, aug]) => props.append(prop(k, v, aug)));
    if (lv > 1) { if (props.children.length) props.append(make('hr', 'nj-rule')); props.append(prop('Requires', 'Level ' + lv)); }
    if (props.children.length) body.append(props, make('hr', 'nj-rule'));
    const meta = make('div', 'nj-tmeta', it.slot);
    foot.append(meta);
    if (it.rarity === 'unique') { const pc = priceChip(it.name); if (pc) foot.append(pc); }
    const ul = make('ul', 'nj-mods');
    if (it.src && window.gearMods) window.gearMods(ul, it); else it.mods.forEach((m) => ul.append(make('li', null, m)));
    body.append(ul); if (window.gearMore) window.gearMore(it, detail, meta, ul, up, foot);
    if (it.flag) foot.append(make('div', 'nj-flag', it.flag));
    const slotKey = it.slot;
    const links = [];
    up.filter((u) => u.slot === slotKey && u.cost !== 'Done' && u.cost !== 'Skip').forEach((u) => {
      [1, 2, 3].forEach((i) => { const url = u['link' + i + '_url']; if (safeTradeUrl(url)) links.push([u['link' + i + '_label'] || 'Trade search', capUrl(url)]); });
      if (u.gain_map != null) { const g = make('div', 'nj-gain gts'); g.append(make('span', 'gt', 'Upgrade')); if (Math.abs(u.gain_map) >= 0.05) g.append(gainTag(u.gain_map, 'DPS')); if (Math.abs(u.gain_ehp || 0) >= 0.05) g.append(gainTag(u.gain_ehp, 'EHP')); if (g.children.length > 1) foot.append(g); }
    });
    if (links.length) {
      const lk = make('div', 'pg-links');
      links.forEach(([t, u]) => { const a = make('a', null, t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; lk.append(a); });
      foot.append(lk);
    }
    detail.append(body, foot);
  };
  const sel = () => vis.find((x) => x.key === st.selKey) || vis[0];

  // the gear picture fills the badge of the three biggest open gains only, so the eye lands on them (27 Dec 2026: every badge was green)
  let cut3 = null;   // topGain() is in dashboard/live.js
  const mkTile = (it, place, cls) => {
    const b = make('button', 'nj-tile nj-rar-' + it.rarity + (it.priority === 'High' ? ' nj-up' : '') + (it.corrupted ? ' nj-corr' : '') + (it.key === st.selKey ? ' sel' : '') + (cls ? ' ' + cls : ''));
    b.type = 'button';
    if (place) { b.style.gridColumn = place[0]; b.style.gridRow = place[1]; }
    b.setAttribute('aria-label', it.slot + ': ' + it.name);
    b.title = it.name;
    const pic = artFor(it);
    const outline = () => { const s = make('span'); s.innerHTML = '<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true">' + (ICONS[it.icon] || ICONS.jewel) + '</svg>'; return s.firstChild; };
    if (pic) { b.classList.add('nj-hasart'); const el = artEl(pic, () => { if (el.isConnected) { el.replaceWith(outline()); b.classList.remove('nj-hasart'); } }); b.append(el); }
    else b.append(outline());
    if (it.priority === 'High') b.append(make('span', 'nj-dot'));
    // what sits in the item's sockets, as in the game: each rune's own picture, a ring for an empty socket (27 Dec 2026)
    const socks = String(it.src || '').split('\n').map((l) => /^\s*Rune: *(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => m[1]);
    if (socks.length) {
      const w = make('span', 'nj-socks');
      socks.forEach((n) => { const e = n === 'None', k = make('i', 'nj-sock' + (e ? ' empty' : '')), f = e ? null : runePic(n); if (f) k.append(f); w.append(k); });
      b.append(w); const full = socks.filter((n) => n !== 'None');
      b.setAttribute('aria-label', it.slot + ': ' + it.name + '. Sockets: ' + (full.join(', ') || 'none filled') + (full.length < socks.length ? ', ' + (socks.length - full.length) + ' empty' : ''));
    }
    if (typeof slotBest === 'function') { const sb = slotBest(it.slot, up); if (sb) { const t = make('span', 'nj-tgain ' + (sb.g >= (cut3 ??= typeof topGain === 'function' ? topGain(vis, up) : 10) ? 'hi' : 'lo'), '+' + (sb.g < 10 ? sb.g.toFixed(1) : Math.round(sb.g)) + '%'); t.title = 'Best open upgrade: #' + sb.u.rank + ' ' + sb.u.upgrade; b.append(t); b.title = it.name + ' \u2014 best open upgrade +' + sb.g.toFixed(1) + '%'; } }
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
  // an empty slot keeps its place and shows the slot's outline, so the picture always has the game's shape (27 Dec 2026)
  const GHOST = { main: ['sword', 'Weapon 1'], off: ['sword', 'Weapon 2'], 'Helmet': ['helm'], 'Body armour': ['body'], 'Amulet': ['amulet'], 'Ring 1': ['ring'], 'Ring 2': ['ring'], 'Gloves': ['gloves'], 'Belt': ['belt'], 'Boots': ['boots'], flask0: ['flask', 'Life flask'], flask1: ['flask', 'Mana flask'] };
  const ghost = (k) => { const e = make('div', 'nj-tile nj-empty'); e.style.gridColumn = PL[k][0]; e.style.gridRow = PL[k][1]; e.title = (GHOST[k][1] || k) + ': empty'; e.innerHTML = '<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true">' + ICONS[GHOST[k][0]] + '</svg>'; return e; };
  doll.append(main ? mkTile(main, PL.main) : ghost('main'), off ? mkTile(off, PL.off) : ghost('off'));
  ['Helmet', 'Body armour', 'Amulet', 'Ring 1', 'Ring 2', 'Gloves', 'Belt', 'Boots', 'flask0', 'flask1'].forEach((k) => doll.append(items[k] ? mkTile(items[k], PL[k]) : ghost(k)));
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

const SEGCOL = ['#c8a45a', '#5aa7e8', '#2ecc8f', '#d36bd1', '#ff6a4d', '#eeece8', '#8b8bff', '#4fd1c5'];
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
    parts.forEach((x) => { const s = make('span', null, x.skill + ' ' + x[field]); const dot = make('i'); dot.style.background = SEGCOL[r.indexOf(x) % SEGCOL.length]; const p = pic(x.skill, 'px-s', null, 'gem'); if (p) s.prepend(p); s.prepend(dot); lg.append(s); });
    wrap.append(lg);
    box.append(wrap);
  };
  const recT = r.reduce((s, x) => s + (x.spirit_rec || 0), 0), allT = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  if (recT === allT) draw('What you run now', 'spirit_saved');
  else { draw('What you run now', 'spirit_saved'); draw('Recommended set', 'spirit_rec'); }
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
    // “Heft 25.6%” in the note belongs beside that support, and scores nobody can use are left out
    const share = {}; sups.forEach((g) => { const at = String(note || '').indexOf(g + ' '), m = at >= 0 && /^ (\d+(?:\.\d+)?%)/.exec(String(note).slice(at + g.length)); if (m) share[g] = m[1]; });
    if (sups.length && Object.keys(share).length === sups.length && /share of damage/i.test(note)) note = ''; else Object.keys(share).forEach((k) => delete share[k]);
    note = String(note || '').replace(/\s*Optimiser value [\d.]+\.?/i, '').trim();
    const c = make('div', 'nj-skill nj-v-' + vcls);
    const top = make('div', 'nj-skill-top');
    const art = pic(name, 'px-m', 'gem', 'gem'), nm = make('span', 'nj-sname', name); art.style.setProperty('--c', SEGCOL[i % SEGCOL.length]); nm.append(make('small', null, kindLine));
    top.append(art, nm, make('span', 'nj-slvl', lvl));
    c.append(top);
    const list = make('div', 'nj-sups');
    sups.forEach((g) => { const row = make('div', 'nj-sup'); row.append(pic(g, 'px-s', 'gem', 'gem'), make('span', null, g)); if (share[g]) { const s = make('small', 'nj-share', share[g]); s.title = 'Share of this skill’s damage'; row.append(s); } list.append(row); });
    if (!sups.length) list.append(make('span', 'nj-snote', 'No supports'));
    c.append(list);
    const foot = make('div', 'nj-sfoot');
    if (verdict !== 'Equipped') { foot.append(chip(verdict, 'pg-c-' + vcls), make('span', 'nj-snote', note || '')); c.append(foot); }
    box.append(c);
    return c;
  };
  const red = (c, a) => { if (a && a.cor) c.querySelector('.nj-slvl').classList.add('nj-corrt'); };
  let i = 0;
  const lq = (a) => (a.quality ? a.level + ' / ' + a.quality : String(a.level || ''));
  r.forEach((d) => {
    const g = findG(d.skill);
    const a = g && g.active.find((x) => x.name.toLowerCase() === String(d.skill).toLowerCase());
    const m = /L(\d+)\s*Q(\d+)/.exec(d.level || '');
    const lvl = a ? lq(a) : (m ? m[1] + ' / ' + m[2] : '');
    const sp = d.spirit_cost != null ? d.spirit_cost : d.spirit_saved;
    const sups = g ? g.supports.map((s) => s.name) : String(d.supports || '').split(', ').map((s) => s.trim()).filter((s) => s && s !== 'No supports');
    const c = card(i++, d.skill, lvl, [d.kind, sp ? sp + ' Spirit' : 'no Spirit'].filter(Boolean).join(' \u00b7 '), sups, d.verdict, String(d.verdict).toLowerCase(), d.note);
    red(c, a); if (d.is_buff) c.querySelector('.nj-skill-top').append(buffToggle(d.skill, !d.buff_off));
  });
  // the same group can be socketed once per weapon set: show it once, with how many copies
  const sig = (g) => g.active.map((x) => x.name).join('|') + '#' + g.supports.map((s) => s.name).join('|');
  const left = [], count = new Map();
  groups.forEach((g, j) => { if (used.has(j)) return; const k = sig(g); if (!count.has(k)) left.push(g); count.set(k, (count.get(k) || 0) + 1); });
  left.forEach((g) => {
    const a = g.active[0], n = count.get(sig(g));
    const others = g.active.slice(1).map((x) => x.name);
    red(card(i++, a ? a.name : g.label, a ? lq(a) : '', ['Equipped' + (n > 1 ? ' \u00d7' + n : '')].concat(others.length ? ['with ' + others.join(', ')] : []).join(' \u00b7 '), g.supports.map((s) => s.name), 'Equipped', 'keep', ''), a);
  });
});

// On/off switch on each Spirit buff's card. The game's export cannot say which buffs are running, so the player says;
// saved on the character's document (buffs_off), shown at once, and the next Analyse measures the build that way.
let buffMsg = '';
function buffToggle(name, on) {
  const b = make('button', 'nj-bufft' + (on ? ' nj-bufft-on' : ''), on ? 'On' : 'Off');
  b.type = 'button';
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ? 'Running in game. Click if you keep it off.' : 'Off in game. Click if you run it.';
  b.addEventListener('click', async () => {
    const M = metaRow();
    if (!M) return;
    b.disabled = true;
    const cur = new Set(buffsOff(currentCharDoc()));
    if (on) cur.add(name); else cur.delete(name);
    try { await writeCharDoc(M, { buffs_off: Array.from(cur).sort() }); buffMsg = ''; }
    catch (e) { buffMsg = 'Not saved: ' + ((e && e.message) || 'unknown error'); b.disabled = false; }
    dash.draw('spirit_sent');
  });
  return b;
}
function currentCharDoc() {
  const id = activeChar();
  if (!id) return (rowsOf('maindoc') || [])[0] || {};
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || {};
}
dash.draw('kpi_spirit', (el) => {
  const r = rowsOf('c_skills');
  el.replaceChildren();
  if (!r) { el.append(make('div', 'pg-kl', 'Spirit'), make('div', 'pg-kn', '\u2014')); return; }
  const max = maxSpirit();
  const rec = r.reduce((s, x) => s + (x.spirit_rec || 0), 0), saved = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const kd = make('div', 'pg-kd');
  kd.append(saved <= max ? 'what you run now: ' : 'all buffs on at once: ', make('b', null, String(saved)));
  const kl = make('div', 'pg-kl'); kl.append(sy('spirit'), rec === saved ? 'Spirit' : 'Spirit, recommended'); if (rec === saved) kd.replaceChildren(max - rec > 0 ? (max - rec) + ' spare' : 'all used');
  el.append(kl, make('div', 'pg-kn', rec + ' / ' + max), kd);
});

dash.draw('spirit_sent', (el) => {
  const r = rowsOf('c_skills');
  if (!r) { el.textContent = ''; return; }
  if (buffMsg) { el.textContent = buffMsg; return; }
  const max = maxSpirit();
  const saved = r.reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const use = r.filter((x) => (x.spirit_rec || 0) > 0).map((x) => x.skill);
  const drop = r.filter((x) => x.verdict === 'Drop').map((x) => x.skill);
  const rec = r.reduce((s, x) => s + (x.spirit_rec || 0), 0);
  if (saved <= max) {
    const add = r.filter((x) => (x.spirit_rec || 0) > (x.spirit_saved || 0)).map((x) => x.skill + ' (' + ((x.spirit_rec || 0) - (x.spirit_saved || 0)) + ')');
    el.textContent = add.length && rec <= max ? 'You have ' + (max - saved) + ' Spirit spare. Add ' + add.join(' and ') + ' to end at ' + rec + ' of ' + max + '.' : '';
    return;
  }
  if (rec > max) { el.textContent = 'Your max Spirit is ' + max + ', but even the recommended set costs ' + rec + '. Something has to come off: press Analyse to re-plan the buffs for ' + max + ' Spirit.'; return; }
  el.textContent = 'Your build code cannot say which Spirit buffs you have on, so if every one were on at once they would cost ' + saved + ' of ' + max + ' Spirit. A set that fits together is ' + use.join(', ') + ' (' + rec + ')' + (drop.length ? ', with ' + drop.join(', ') + ' left off' : '') + '.';
});

// one tile per check: its symbol, the figure against what it needs, and whether that is fine
const CHK_SYM = { ok: ['okc', 'OK'], warn: ['warn', 'Watch'], info: ['info', 'Info'], bad: ['x', 'Fix'] };
dash.draw('risk_count', (el) => { const r = rowsOf('c_risks') || [], n = r.filter((x) => x.severity === 'critical').length; el.textContent = r.length ? '(' + r.length + (n ? ', ' + n + ' critical' : '') + ')' : ''; });
dash.draw('chk_list', (box) => {
  const r = rowsOf('c_checks');
  box.replaceChildren();
  if (!r) return;
  // only what needs attention shows; the checks that pass sit under All checks (kept open once opened)
  const first = { bad: 0, warn: 1, ok: 2, info: 3 }, rest = make('div', 'chk-grid');
  const fold = make('details', 'chk-all'); fold.open = !!chkAllOpen; fold.addEventListener('toggle', () => { chkAllOpen = fold.open; });
  r.slice().sort((a, b) => (first[a.status] ?? 2) - (first[b.status] ?? 2)).forEach((d) => {
    const c = make('div', 'chk chk-' + d.status), u = d.unit || '', st = CHK_SYM[d.status] || CHK_SYM.info, v = make('b', null, d.value == null ? '\u2014' : fmtInt(d.value) + u);
    if (d.target != null && d.target !== '' && !(d.status === 'ok' && d.target === d.value)) v.append(make('small', null, ' / ' + fmtInt(d.target) + u));
    const s = sy(st[0], 'chk-s'); s.title = st[1];
    const mid = make('div'); mid.append(v, make('div', 'chk-n', ATT_SHORT[d.check] || d.check));
    c.append(statSym(d.check) || sy('info'), mid, s, make('span', 'vh', st[1]));
    if (d.note) c.append(make('p', null, firstSentence(d.note)));
    if (d.note && firstSentence(d.note) !== String(d.note).trim()) c.title = d.note;
    (d.status === 'bad' || d.status === 'warn' ? box : rest).append(c);
  });
  if (!box.children.length) box.append(make('p', 'pg-note chk-allok', 'Every check passes.'));
  if (rest.children.length) { fold.append(make('summary', null, 'All checks (' + rest.children.length + ' more that pass)'), rest); box.append(fold); }
});
let chkAllOpen = false;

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
    const rl = make('div', 'pg-rl'); if (it.pic) rl.append(it.pic); rl.append(make('span', null, it.label)); line.append(rl);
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


dash.draw('def_bars', (box) => {
  const r = rowsOf('c_defence');
  if (!r) { box.replaceChildren(make('span', 'pg-err', 'The defence numbers did not load.')); return; }
  const max = d3.max(r, (d) => d.max_map);
  const min = d3.min(r, (d) => d.max_map);
  const items = r.map((d) => ({
    label: d.type, pic: statSym(d.type), value: d.max_map, where: 'type=' + d.type,
    color: d.max_map === min ? '#e0584f' : '#5aa7e8',
    tip: (d.type + ': ' + fmtInt(d.max_map) + ' in the sustainable Pinnacle setup.') + (d.max_map === min ? ' This is your shortest bar.' : '')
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
