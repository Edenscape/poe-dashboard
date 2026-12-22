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
  line.append(make('b', null, (p && p.stage) || 'Analysing'), (p && p.checks ? ' \u00b7 ' + p.checks + (p.checks === 1 ? ' check done' : ' checks done') : '') + ' \u00b7 step ' + step + ' of ' + steps + ' \u00b7 ' + mmss(el) + ' elapsed' + (left != null && now - tu < 3e5 ? ' \u00b7 about ' + Math.max(1, Math.round(left / 60)) + ' min left' : ''));
  box.append(line, bar);
  const quiet = Math.round((now - tu) / 60000);
  // the desktop app knows when the run last did anything, and the usual reason for silence is a question waiting in Claude
  if (window.LOCAL_APP && quiet > 5) {
    box.append(make('div', 'an-stale', 'Nothing new for ' + quiet + ' minutes. Look at the chat in the Claude app: it may be waiting for you to allow a step or answer a question. If it has stopped, type \u201ccontinue\u201d there. Do not press Analyse again unless you want to start over.'));
    if (canCancel && quiet > 15) { const row = make('div', 'an-actions'); row.append(cancelBtn(id, 'Clear the stopped run')); box.append(row); }
  } else if (quiet > 15) {
    box.append(make('div', 'an-stale', 'No progress for ' + quiet + ' minutes: the run may have stopped. Check that Claude chat first: it may be waiting for you to allow a step. Press Analyse again to restart it, or clear it.'));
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

