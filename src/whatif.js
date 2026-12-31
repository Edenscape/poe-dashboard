/* ===================== Live figures: what the config on screen does, from the analysis's measured toggles ===================== */
// An analysis saves detail.whatif (see whatif.py in the analysis kit):
//   base {dps, ehp, phys_max_hit}, config_used (the analysed settings, whole), unset {var: value once its override is removed},
//   toggles [{var, value, label, dps, ehp, phys_max_hit, gains}], flat [vars that move nothing],
//   pairs [i, j, dps, ehp, phys] (how far two toggles together land from their product), presets [{name, note, set}]
function whatifOf(uploads, maindoc, who) {
  const id = who === undefined ? activeChar() : who === 'main' ? null : who;
  const m = !id ? (maindoc && maindoc[0]) || {} : (charRows(uploads) || []).find((x) => x.id === id);
  if (!m) return { a: {}, cfg: {} };
  const a = asObj(m.analysis) || {}, W = a.whatif || (a.detail && a.detail.whatif) || null;
  const cfg = cfgOf(m.config_json), kept = m.config_base ? cfgOf(m.config_base) : null;
  // the settings the analysis measured: the ones on screen if nothing changed, else the copy kept at the first change
  const is = (c) => !!c && !!a.config_hash && cfgHash(c) === a.config_hash;
  const base = is(cfg) ? cfg : is(kept) ? kept : (W && W.config_used) || {};
  return { a, W, cfg, base, id: id || 'main' };
}
function sameCfg(a, b) { return cfgHash(a) === cfgHash(b); }
const cfgNorm = (v) => (v == null || v === false || v === '' || v === 0 ? null : v);
const sameVal = (a, b) => JSON.stringify(cfgNorm(a)) === JSON.stringify(cfgNorm(b));
function cfgEff(W, cfg, k) {
  if (k in cfg) return cfg[k];
  if (W && W.unset) return k in W.unset ? W.unset[k] : null;
  // analyses from before 23 Dec 2026 do not say what the build code has on, but one that measured "off" had it on
  return ((W && W.toggles) || []).some((t) => t.var === k && t.value === false) ? true : null;
}
function cfgDiffs(W, base, cfg) {
  return Array.from(new Set(Object.keys(cfg).concat(Object.keys(base)))).map((k) => ({ var: k, was: cfgEff(W, base, k), value: cfgEff(W, cfg, k) })).filter((d) => !sameVal(d.was, d.value));
}
// one changed setting as measured points and their weights; a number between two measured values is filled in between them
function cfgPoints(W, d) {
  const pts = (W.toggles || []).map((t, i) => ({ t, i })).filter((x) => x.t.var === d.var);
  const hit = pts.find((x) => sameVal(x.t.value, d.value));
  if (hit) return { w: [[hit.i, 1]], exact: true };
  if (!pts.length) return (W.flat || []).indexOf(d.var) >= 0 ? { w: [], exact: true } : null;
  if (d.value != null && typeof d.value !== 'number') return null;
  const to = d.value || 0, from = d.was || 0; // an empty number box is 0
  const ns = pts.filter((x) => typeof x.t.value === 'number').map((x) => ({ v: x.t.value, i: x.i }));
  if (typeof from === 'number' && !ns.some((x) => x.v === from)) ns.push({ v: from, i: -1 });
  ns.sort((x, y) => x.v - y.v);
  if (ns.length < 2) return null;
  if (to <= ns[0].v) return { w: [[ns[0].i, 1]] };
  if (to >= ns[ns.length - 1].v) return { w: [[ns[ns.length - 1].i, 1]] };
  const n = ns.findIndex((x) => x.v > to), lo = ns[n - 1], hi = ns[n], f = (to - lo.v) / (hi.v - lo.v);
  return { w: [[lo.i, 1 - f], [hi.i, f]] };
}
const SCEN_KEYS = ['dps', 'ehp', 'phys_max_hit'];
function scenModel(W, base, cfg) {
  const B = W.base, diffs = cfgDiffs(W, base, cfg), parts = [], missing = [];
  diffs.forEach((d) => { const p = cfgPoints(W, d); if (p) parts.push(Object.assign({ d }, p)); else missing.push(d.var); });
  const T = W.toggles || [], X = {};
  (W.pairs || []).forEach((p) => { X[p[0] + ':' + p[1]] = p; });
  // number settings were paired at one value only, so any of their values uses that pair
  const first = (i) => (i < 0 ? -1 : typeof T[i].value === 'number' ? T.findIndex((t) => t.var === T[i].var) : i);
  const real = parts.filter((p) => p.w.some((x) => x[0] >= 0));
  const ratio = {};
  SCEN_KEYS.forEach((k, n) => {
    let r = 1;
    real.forEach((p) => { r *= p.w.reduce((s, x) => s + x[1] * (x[0] < 0 || !B[k] ? 1 : T[x[0]][k] / B[k]), 0); });
    for (let a = 0; a < real.length; a++) for (let b = a + 1; b < real.length; b++) {
      const i = first(real[a].w[0][0] >= 0 ? real[a].w[0][0] : real[a].w[1][0]), j = first(real[b].w[0][0] >= 0 ? real[b].w[0][0] : real[b].w[1][0]);
      const x = X[Math.min(i, j) + ':' + Math.max(i, j)];
      if (x && x[2 + n] > 0) r *= x[2 + n];
    }
    ratio[k] = r;
  });
  const exact = !missing.length && real.every((p) => p.exact) && (real.length <= 1 || (real.length === 2 && !!W.pairs && real.every((p) => first(p.w[0][0]) === p.w[0][0] && !T[p.w[0][0]].quest)));
  return { ratio, exact, diffs, real, missing };
}
// what a Pinnacle fight does not hold: the boss number is measured with these, so it is worked out with them too
// (a Banner the analysis found the build keeps up is part of its boss number, so there it stays as the config says)
const bossSet = (a) => (((a && a.detail && a.detail.conditions) || []).some((c) => c.var === 'bannerPlanted' && c.state === 'on') ? { enemyIsBoss: 'Pinnacle' } : { enemyIsBoss: 'Pinnacle', bannerPlanted: false });
// the boss DPS with the config changes in, for any character: the home card and Gear show the same number as Overview
function bossNow(id, was) { try { const s = scenarioOf(rowsOf('uploads') || [], rowsOf('maindoc') || [], null, id || 'main'); return s.now.boss || was; } catch (e) { return was; } }
function scenarioOf(uploads, maindoc, live, who) {
  const C = whatifOf(uploads, maindoc, who), W = C.W, base = C.base || {};
  const cfg = live && live.id === C.id ? cfgOf(live.json) : C.cfg;
  const k = (C.a && C.a.detail && C.a.detail.kpis) || {};
  const now = { sheet: W && W.base ? W.base.dps : k.sheet_dps, map_ehp: W && W.base ? W.base.ehp : null, phys: W && W.base ? W.base.phys_max_hit : null, boss: k.sustainable_dps, boss_ehp: k.ehp };
  if (sameCfg(cfg, base) || (W && W.base && !cfgDiffs(W, base, cfg).length)) return { mode: 'analysed', was: now, now };
  if (!W || !W.base) return { mode: 'unmeasured', diffs: cfgDiffs(W, base, cfg).length, was: now, now };
  const m = scenModel(W, base, cfg);
  if (m.missing.length && !m.real.length) return { mode: 'unmeasured', diffs: m.diffs.length, missing: m.missing, was: now, now };
  const preset = (W.presets || []).find((p) => !cfgDiffs(W, Object.assign({}, base, p.set || p.config || {}), cfg).length);
  const r = preset ? { dps: preset.dps / W.base.dps, ehp: preset.ehp / W.base.ehp, phys_max_hit: W.base.phys_max_hit ? preset.phys_max_hit / W.base.phys_max_hit : 1 } : m.ratio;
  // the boss numbers move by what the same change does in the boss setup
  const b0 = scenModel(W, base, Object.assign({}, base, bossSet(C.a))), b1 = scenModel(W, base, Object.assign({}, cfg, bossSet(C.a)));
  const br = (x) => (b0.ratio[x] ? b1.ratio[x] / b0.ratio[x] : 1);
  const exact = !!preset || m.exact;
  let gains = {};
  if (preset) gains = preset.gains || {};
  else {
    const sets = m.real.map((p) => {
      const i = p.w.slice().sort((x, y) => y[1] - x[1])[0][0]; if (i < 0) return null;
      const t = W.toggles[i]; if (Object.keys(t.gains || {}).length) return t.gains;
      const alt = W.toggles.filter((x) => x.var === t.var && Object.keys(x.gains || {}).length).sort((x, y) => Math.abs(x.value - t.value) - Math.abs(y.value - t.value))[0];
      return alt ? alt.gains : null;
    }).filter(Boolean), sum = {};
    sets.forEach((g) => Object.keys(g).forEach((rk) => { const s = (sum[rk] = sum[rk] || [0, 0, 0]); s[0] += g[rk][0]; s[1] += g[rk][1]; s[2] += 1; }));
    Object.keys(sum).forEach((rk) => { gains[rk] = [sum[rk][0] / sum[rk][2], sum[rk][1] / sum[rk][2]]; });
  }
  const mul = (v, f) => (v == null ? null : v * f);
  return { mode: exact ? 'exact' : 'estimate', label: preset ? preset.name : m.real.length === 1 ? W.toggles[m.real[0].w[0][0] < 0 ? m.real[0].w[1][0] : m.real[0].w[0][0]].label.replace(/: [^:]*$/, '') : m.diffs.length + (m.diffs.length === 1 ? ' change' : ' changes'), was: now,
    now: { sheet: mul(now.sheet, r.dps), map_ehp: mul(now.map_ehp, r.ehp), phys: mul(now.phys, r.phys_max_hit), boss: mul(now.boss, br('dps')), boss_ehp: mul(now.boss_ehp, br('ehp')) },
    gains, missing: m.missing, diffs: m.diffs.length };
}
const pctChange = (x, b) => (b && x != null ? Math.round((x / b - 1) * 1000) / 10 : null);
dash.calc('c_scenario', {
  inputs: ['uploads', 'maindoc'],
  title: 'Numbers with your config changes',
  description: 'Each setting\u2019s effect was measured in PoB during the analysis, alone and in pairs. One or two measured changes are PoB\u2019s own numbers; more than that are multiplied together, with the pairs\u2019 corrections, and shown as an estimate.',
  fn: (uploads, maindoc) => {
    const s = scenarioOf(uploads, maindoc);
    return [{ mode: s.mode, label: s.label || '', dps: s.now.sheet != null ? Math.round(s.now.sheet) : null, ehp: s.now.map_ehp != null ? Math.round(s.now.map_ehp) : null,
      dps_pct: pctChange(s.now.sheet, s.was.sheet), ehp_pct: pctChange(s.now.map_ehp, s.was.map_ehp), boss_pct: pctChange(s.now.boss, s.was.boss),
      missing: (s.missing || []).length, miss_json: JSON.stringify(s.missing || []), diffs: s.diffs || 0, gains_json: JSON.stringify(s.gains || {}) }];
  }
});
function scenRow() { const r = rowsOf('c_scenario'); return r && r[0] ? r[0] : null; }
// the changed settings the analysis did not measure, by the names the Config tab uses
function cfgMiss(S) { const o = dash.data('configopts').data || []; return JSON.parse(S.miss_json || '[]').map((v) => ((o.find((x) => x.var === v) || {}).label || v).replace(/[:?]+$/, '')).join(', ') || 'your config changes'; }
function cfgCovered() { const s = scenRow(); return !!s && s.mode !== 'unmeasured' && !s.missing; }
function scenText(S) {
  if (!S || S.mode === 'analysed') return '';
  if (S.mode === 'unmeasured') return 'These figures leave out ' + cfgMiss(S) + ': this character\u2019s last analysis did not measure that.';
  const bits = [['boss_pct', ' boss DPS'], ['ehp_pct', ' EHP']].filter(([k]) => Math.abs(S[k]) >= 0.05).map(([k, n]) => (S.mode === 'exact' ? '' : '\u2248 ') + signPct(S[k]) + n);
  return 'Your config is in these figures: ' + (bits.join(', ') || 'no change') + ' (' + S.label + ').' + (S.missing ? ' That leaves out ' + cfgMiss(S) + ', which was not measured.' : '');
}
dash.draw('scen_note', (el) => {
  const t = scenText(scenRow());
  el.replaceChildren(); if (t) el.append(sy('cfg'), make('span', null, t)); el.classList.toggle('pg-on', !!t); el.classList.toggle('calm', !/leave|leaves out/.test(t));
});
// what each measured toggle does, shown beside it on the Config tab
function toggleEffects() {
  const W = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).W || null;
  const out = new Map();
  if (!W || !W.base) return { W: null, map: out };
  (W.toggles || []).forEach((t) => out.set(t.var + '=' + JSON.stringify(t.value), t));
  return { W, map: out };
}
// The settings on screen, before the save has come back: a press moves the figures at once, and two quick presses both count.
let cfgLive = null;
function cfgPending() { return cfgLive; }
function cfgNow(M) {
  if (cfgLive && M && cfgLive.id === M.id && (cfgLive.json === M.config_json || Date.now() - cfgLive.at > 15000)) cfgLive = null;
  return cfgOf(cfgLive && M && cfgLive.id === M.id ? cfgLive.json : M && M.config_json);
}
async function writeCfg(M, next, failed) {
  const patch = { config_json: JSON.stringify(next) };
  if (!M.config_changed) patch.config_base = M.config_json; // the analysed settings, kept so the figures know where they started
  cfgLive = { id: M.id, json: patch.config_json, at: Date.now() };
  dash.draw('cfg_live'); dash.draw('cfg_presets');
  try { await writeCharDoc(M, patch); cfgMsg = ''; }
  catch (e) { cfgLive = null; cfgMsg = (failed || 'Not saved: ') + (e && e.message ? e.message : 'unknown error'); dash.draw('cfg_live'); dash.draw('cfg_presets'); dash.draw('cfg_panel'); }
  dash.draw('cfg_status');
}
// upgrade gains under the current config: exact or estimated, from the what-if data
function withScenario(rows, uploads, maindoc) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const s = scenarioOf(uploads, maindoc);
  if (s.mode !== 'exact' && s.mode !== 'estimate') return rows;
  const g = s.gains || {}, r1 = (v) => Math.round(v * 10) / 10;
  return rows.map((d) => {
    const x = g[String(d.rank)];
    if (!x) return d;
    return Object.assign({}, d, { gain_map: r1(x[0]), gain_boss: r1(x[0]), gain_ehp: r1(x[1]), scen: s.mode });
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
  rows.forEach((cells) => { const r = make('tr'); cells.forEach((c, i) => r.append(make('td', heads[i][1] ? 'pg-num' : (i === 0 ? 'pg-strong' : 'pg-detail'), c == null ? '\u2014' : c instanceof Node ? null : String(c)))); cells.forEach((c, i) => { if (c instanceof Node) r.children[i].replaceChildren(c); }); tb.append(r); });
}
const pctTxt = (v) => (v == null ? '\u2014' : signPct(v));
dash.draw('ex_sus', (el) => {
  const x = extraRow(); el.replaceChildren();
  if (!x || !x.sustainable) { el.textContent = 'Not checked yet: tap Analyse at the top.'; return; }
  const s = x.sustainable;
  const f = make('div', 'sus-f');
  [['Boss DPS when analysed', fmtInt(s.sus_dps)], ['Sheet DPS', fmtInt(s.sheet_dps)], ['Sheet reads higher by', signPct(s.inflation_pct)]].forEach(([k, v]) => { const c = make('div'); c.append(make('span', null, k), make('b', null, v)); f.append(c); });
  el.append(f);
  // the audit's own lines, without its tags; the ones the checks and risks above already say are left out
  const seen = [rowsOf('c_risks') || [], rowsOf('c_checks') || []].map((r) => r.map((d) => String(d.title || d.check).toLowerCase())).flat();
  const w = (x.warnings || []).map((t) => String(t).replace(/^\[[A-Z ]+\]\s*/, '').replace(/\s*\([^)]*[\u4e00-\u9fff][^)]*\)/g, '').replace(/^Conditional support padding \(([^)]+)\):\s*/, '').replace(/\s+\u2014\s+/g, ': ').trim()).filter((t) => t && !seen.some((k) => k && t.toLowerCase().indexOf(k.split(' (')[0]) === 0) && !/attribute requirements/i.test(t));
  if (w.length) { const ul = make('ul', 'sus-n'); w.forEach((t) => { const li = make('li'); li.append(sy('info'), make('span', null, t)); ul.append(li); }); el.append(ul); }
});
const withPic = (p, t) => { const b = make('div', 'tdp'); b.append(p, make('span', null, t)); return b; };
dash.draw('ex_boss', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.bosses || []).length) { box.textContent = '\u2014'; return; }
  const l = make('div', 'bs-list');
  // bosses that hit alike and take the same damage are one row with every name on it
  const alike = (b) => JSON.stringify([b.sus_dps, b.max_hits, b.meets, b.slam_target, b.slam_type, b.fix]);
  x.bosses.filter((b, i) => x.bosses.findIndex((y) => alike(y) === alike(b)) === i).forEach((b) => {
    const names = x.bosses.filter((y) => alike(y) === alike(b)).map((y) => y.boss);
    const c = make('div', 'bs'), h = make('div', 'bs-h'), d = make('span', 'gt gt-dps'), hits = make('div', 'bs-hits');
    d.append(sy('swords'), make('b', null, kfmt(b.sus_dps)), ' DPS'); h.append(sy('skull'), names.join(' and '), d);
    if (b.max_hits) ['physical', 'fire', 'cold', 'lightning', 'chaos'].forEach((k) => { const s = make('span', null); s.title = 'Biggest ' + k + ' hit you survive'; s.append(statSym(k), kfmt(b.max_hits[k] || 0)); hits.append(s); });
    c.append(h, hits);
    if (b.slam_target) { const p = make('p'); p.append(sy(b.meets ? 'okc' : 'warn', b.meets ? 'c-dex' : 'c-light'), ' ' + (b.meets ? 'Survives' : 'Below') + ' the ' + fmtInt(b.slam_target) + ' ' + (b.slam_type || '') + ' slam.' + (b.fix ? ' Closest fix: ' + b.fix + '.' : '')); c.append(p); }
    l.append(c);
  });
  box.append(l);
});
dash.draw('ex_runes', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.runes || []).length) return;
  exTable(box, [['Slot'], ['Rune or soul core'], ['Effect'], ['Why']], x.runes.map((r) => [withPic(wornPic(r.slot, 'px-s'), r.slot), withPic(pic(r.augment, 'px-s', 'gem'), (r.count > 1 ? r.count + 'x ' : '') + r.augment), r.effect, r.purpose]));
});
// a setting by the name people know, not Path of Building's own: useFrenzyCharges = True, multiplierRage = 99
const setName = (t) => { const m = /^(?:use|multiplier|condition|buff)([A-Z]\w*) = (.+)$/.exec(t); return m ? m[1].replace(/([a-z])([A-Z])/g, '$1 $2') + (/^\d/.test(m[2]) ? ' (' + m[2] + ')' : '') : t; };
dash.draw('ex_contrib', (box) => {
  const x = extraRow(); box.replaceChildren();
  if (!x || !(x.contributions || []).length) { box.textContent = '\u2014'; return; }
  exTable(box, [['What'], ['Type'], ['DPS without it', 1], ['EHP without it', 1]], x.contributions.map((c) => [withPic(pic(picIn(c.label), 'px-s', slotSym(c.kind + ' ' + c.label)), c.kind === 'config' ? setName(c.label) : c.label), c.kind === 'config' ? 'setting' : c.kind, pctTxt(c.dps_pct), pctTxt(c.ehp_pct)]));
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
// Time left. In the Windows app it comes from the run itself (app/eta.go, by way of window.DEEP_ETA: {id: {left, elapsed, at}});
// elsewhere from how long the last run of the same kind took (eta_s). Never from "step 2 of 4": the steps differ far too much.
const ETA_SHOWN = {};
function secsLeft(id, el, eta_s) {
  const e = window.DEEP_ETA && window.DEEP_ETA[id], now = Date.now();
  if (!e) return eta_s && eta_s - el > 20 ? eta_s - el : null;
  const end = e.at + e.left * 1000, s = ETA_SHOWN[id];
  // a new estimate is taken over gradually, so the figure does not jump about
  if (!s || s.run !== e.run) ETA_SHOWN[id] = { run: e.run, at: e.at, end };
  else if (s.at !== e.at) { s.at = e.at; s.end += (end - s.end) * (Math.abs(end - s.end) > 60000 ? 0.6 : 0.35); }
  return Math.max(0, (ETA_SHOWN[id].end - now) / 1000);
}
function leftText(s) {
  return s >= 90 ? 'about ' + Math.round(s / 60) + ' min left' : s >= 50 ? 'about a minute left' : s >= 15 ? 'less than a minute left' : 'nearly done';
}
function progBar(status, p, id) {
  const box = make('div', 'an-prog' + (status === 'requested' ? ' an-wait' : ''));
  const bar = make('div', 'an-bar'), fill = make('div', 'an-fill');
  bar.append(fill); bar.setAttribute('role', 'progressbar');
  const line = make('div', 'an-line');
  const canCancel = !!id;
  if (status === 'requested') {
    bar.setAttribute('aria-label', 'Waiting for the analysis to start');
    line.append(make('b', null, 'Waiting for Claude'), ' \u00b7 send the analysis message in a Claude chat to start it');
    const w = secsLeft(id, 0, null);
    if (w != null) line.append(' \u00b7 then ' + leftText(Math.max(50, w)).replace(' left', ''));
    box.append(line, bar);
    if (canCancel) { const row = make('div', 'an-actions'); row.append(cancelBtn(id)); box.append(row); }
    return box;
  }
  const now = Date.now(), t0 = p && p.started_at ? Date.parse(p.started_at) : now, tu = p && p.updated_at ? Date.parse(p.updated_at) : now;
  const step = p && p.step ? Number(p.step) : 0, steps = p && p.steps ? Number(p.steps) : 7;
  const el = (now - t0) / 1000, left = secsLeft(id, el, p && p.eta_s);
  const frac = Math.min(0.99, left != null && window.DEEP_ETA && window.DEEP_ETA[id] ? el / Math.max(1, el + left) : steps ? step / steps : 0);
  fill.style.width = Math.max(3, frac * 100) + '%';
  bar.setAttribute('aria-valuenow', String(Math.round(frac * 100))); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
  line.append(make('b', null, (p && p.stage) || 'Analysing'), (p && p.checks ? ' \u00b7 ' + p.checks + (p.checks === 1 ? ' check done' : ' checks done') : '') + ' \u00b7 step ' + step + ' of ' + steps + ' \u00b7 ' + mmss(el) + ' elapsed' + (left != null && now - tu < 3e5 ? ' \u00b7 ' + leftText(left) : ''));
  box.append(line, bar);
  const quiet = Math.round((now - tu) / 60000);
  // the desktop app knows when the run last did anything, and the usual reason for silence is a question waiting in Claude
  if (window.LOCAL_APP && quiet > 5) {
    box.append(make('div', 'an-stale', 'Nothing new for ' + quiet + ' minutes. ' + (p.by === 'app' ? 'If it stays like this, press Stop and run it again.' : 'Look at the chat in the Claude app: it may be waiting for you to allow a step or answer a question. If it has stopped, type \u201ccontinue\u201d there. Do not press Analyse again unless you want to start over.')));
    if (canCancel && quiet > 15) { const row = make('div', 'an-actions'); row.append(cancelBtn(id, 'Clear the stopped run')); box.append(row); }
  } else if (quiet > 15) {
    box.append(make('div', 'an-stale', 'No progress for ' + quiet + ' minutes: the run may have stopped. Check that Claude chat first: it may be waiting for you to allow a step. Press Analyse again to restart it, or clear it.'));
    if (canCancel) { const row = make('div', 'an-actions'); row.append(cancelBtn(id, 'Clear the stopped run')); box.append(row); }
  }
  return box;
}
// the character's own page has room for it: what it is doing, how long is left, and the four parts with what each has found
const RUN_PARTS = ['Your build', 'Everything that could go in', 'The best of it as one plan', 'Writing it up'];
function runBox(p, id) {
  const box = make('section', 'rn'), now = Date.now(), t0 = p && p.started_at ? Date.parse(p.started_at) : now, tu = p && p.updated_at ? Date.parse(p.updated_at) : now, left = secsLeft(id, (now - t0) / 1000, p && p.eta_s), quiet = Math.round((now - tu) / 60000), step = Number(p && p.step) || 1, A = (window.APP_AHEAD || {})[id], E = (p && asObj(p.early)) || {};
  const l = left != null && now - tu < 3e5 ? leftText(left) : '';
  box.append(make('h2', null, (p && p.stage) || 'Analysing'), make('p', 'rn-t', (l ? l.charAt(0).toUpperCase() + l.slice(1) + '. ' : '') + 'You can leave this page.'));
  if (p && p.by === 'app') {
    const ol = make('ol', 'rn-l'); RUN_PARTS.forEach((t, i) => { const li = make('li', i + 1 < step ? 'done' : i + 1 === step ? 'on' : ''), f = i === 0 && E.dps > 0 ? (E.dps >= 1e6 ? d3.format('.3~s')(E.dps) : fmtInt(E.dps)) + ' DPS, ' + fmtInt(E.ehp) + ' EHP' : i === 1 && step === 2 && A && A.total ? Math.min(A.done, A.total) + ' of ' + A.total : ''; if (i + 1 === step) li.setAttribute('aria-current', 'step'); li.append(make('i'), make('span', null, t)); if (f) li.append(make('b', 'num', f)); ol.append(li); }); box.append(ol);
  } else box.append(progBar('running', p, null).querySelector('.an-bar'));
  if (quiet > 5) { box.append(make('p', 'an-stale', 'Nothing new for ' + quiet + ' minutes. ' + (p && p.by === 'app' ? 'If it stays like this, press Stop and run it again.' : 'Look at the chat with Claude: it may be waiting for you to allow a step or answer a question. If it has stopped, type \u201ccontinue\u201d there.'))); if (quiet > 15 && !(p && p.by === 'app')) box.append(cancelBtn(id, 'Clear the stopped run')); }
  return box;
}
window.runBox = runBox;
function paintProgress(el) {
  const M = metaRow();
  if (M && cancelling.has(M.id)) return; // keep the pressed button while the cancel saves
  el.replaceChildren();
  if (M && M.status === 'running') el.append(runBox(M.progress, M.id)); else if (M && M.status === 'requested') el.append(progBar(M.status, M.progress, M.id));
}
dash.draw('an_progress', {
  mount: (el) => ({ t: setInterval(() => { if (VIEW === 'char' && el.firstChild) paintProgress(el); }, 1000) }),
  update: (el) => paintProgress(el),
  unmount: (el, m) => { if (m) clearInterval(m.t); },
});
// relative times ("5 minutes ago") stay current
setInterval(() => dash.draw('code_status'), 60000);

// --- data loading bar at the top of the page
const LOAD_IDS = ['uploads', 'maindoc', 'settings', 'budget'];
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
  sel.value = cur; if (sel.matches('.nj-namepick')) sel.hidden = sel.options.length < 2;   // over the name in the column (look.css): nothing to switch to, so no arrow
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

