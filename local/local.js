/* local.js: what changes when the dashboard runs in the Windows app instead of as a Claude artifact.
   Loaded after the page's own scripts, before app.js. Functions declared here replace main.js's functions of the same
   name (they are global), and drawings registered here replace main.js's drawings of the same name.
   - Analyse saves the quick result at once (dashboard/quick.js); app.js then offers the deep analysis (by the app itself, or by Claude).
   - No owner: the characters are the player's own, saved on this PC.
   - Backup: every saved character, analysis and setting to one file, and back. */
(function () { window.__LOCAL_LOADED = true; })();

const LV = window.LOCAL_VERSION || { version: '0', notes: '' };
const LOCAL_STATE = { update: null, updateErr: null, deep: null, importMsg: '', backupMsg: '' };

/* ---------- no owner ---------- */
function ownerView() { return false; }
function savedErr(e) { return (e && e.message) || 'unknown error'; }

/* ---------- small helpers ---------- */
function localSave(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function lcCharDoc(id) { const db = await claude.use('db'); const g = await db.doc('data/users/me/dashboard/characters/' + id).get(); return g && g.exists ? g.data : null; }
function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept || '.json,application/json';
    inp.addEventListener('change', () => resolve(inp.files && inp.files[0] ? inp.files[0] : null));
    inp.click();
  });
}

/* ---------- Analyse: the basic check now, the deep analysis on request ---------- */
async function sameBuild(a, b) {
  if (a === b) return true;
  try { const core = typeof pobCore === 'function' ? pobCore : (x) => x; return core(await decodeBuild(a)) === core(await decodeBuild(b)); } catch (e) { return false; }
}
function openChat(id, name, mode) {
  // called straight from every Analyse button. The page then saves "requested"; the basic check runs just after and replaces it.
  if (!id || id === 'main') return true;
  LOCAL_STATE.deep = { id, name, mode: mode || 'full', step: 'basic' };
  const doc = () => (dash.data('uploads').data || []).find((x) => x.id === id) || {};
  const box = document.querySelector('#code-in'), saving = !!(box && box.value.trim()), was = doc().code_at;
  setTimeout(async () => {
    try {
      // "Save and analyse" calls this before the new code is saved: wait for it, or an update would be compared with the old build
      for (let n = 0; saving && doc().code_at === was && n < 60; n++) await new Promise((r) => setTimeout(r, 100));
      const cur = doc(), ca = cur.analysis;
      // a deep analysis of this same build stays: Analyse then only offers to run the deep analysis again
      if (ca && !ca.basic && ca.detail && ca.code_analysed && await sameBuild(ca.code_analysed, cur.code)) {
        const db = await claude.use('db'); await db.doc('data/users/me/dashboard/characters/' + id).update({ analysis: { status: 'done', requested_at: null, progress: null } });
        LOCAL_STATE.deep = { id, name, mode: mode || 'smart', step: 'offer', kept: true };
      } else { await window.LOCAL_ANALYSE.runBasic(id); LOCAL_STATE.deep.step = 'offer'; }
    } catch (e) { LOCAL_STATE.deep = { id, name, step: 'error', err: (e && e.message) || 'unknown error' }; console.error(e); }
    localDeepDraw();
  }, 400);
  localDeepDraw();
  return true;
}
function chatLink(label) {
  const a = make('a', 'nj-chatlink', label || 'Open Claude');
  a.href = 'https://claude.ai/download'; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
function analyseAsk() { return deepBox(LOCAL_STATE.deep && LOCAL_STATE.deep.id); }

async function buildRequest(id) {
  const row = await lcCharDoc(id);
  if (!row) throw new Error('That character is no longer saved.');
  const rows = (k) => { const d = dash.data(k); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
  const budget = (rows('budget')[0] || {}).div || null;
  const st = rows('settings')[0] || {};
  const a = row.analysis || {}, cs = (st.chars || {})[id] || {}, dn = cs.done || {}, gt = Array.isArray(cs.got) ? cs.got : [];
  const ticked = (u) => !!dn[String(u.rank) + ':' + String(u.upgrade || '').slice(0, 60)] || (typeof gotKey === 'function' && gt.includes(gotKey(u)));
  return {
    kind: 'poe2-dashboard-request', format: 1, dashboard_version: LV.version, made_at: new Date().toISOString(),
    id, name: row.name, cls: row.cls, asc: row.asc, level: row.level, main_skill: row.main_pick || '', main_skill_last: a.done_at && !a.basic || a.deep_prev ? row.main_skill || '' : '', code: row.code, config_json: row.config_json || null, buffs_off: row.buffs_off || [], tree_marks: row.tree_marks || null,
    trade: st.chars && st.chars[id] && st.chars[id].trade === 'none' ? 'none' : 'yes', budget_div: budget, focus: (st.chars && st.chars[id] && st.chars[id].focus) || st.focus || 'map', safety: (function (v) { return v === 'glass' || v === 'tank' ? v : 'even'; })((st.chars && st.chars[id] && st.chars[id].safety) || st.safety),
    mode: (LOCAL_STATE.deep && LOCAL_STATE.deep.id === id && LOCAL_STATE.deep.mode) || 'full',
    previous: (a.basic ? a.deep_prev : a) ? (function (d) { return { by: d.by || null, plan: d.plan || null, code_analysed: d.code_analysed || null, config_hash: d.config_hash || null, tree_marks: d.tree_marks || null, budget_used: d.budget_used || null, sections_at: d.sections_at || null, runs: d.runs || [], conditions: (d.detail || {}).conditions || [], track: d.track || [], followed: d.followed || [], focus: d.focus || null, safety: d.safety || null, made: (d.detail || {}).made || null, was: { done_at: d.done_at || null, kpis: (d.detail || {}).kpis || null, upgrades: ((d.detail || {}).upgrades || []).map(function (u) { return { rank: u.rank, upgrade: u.upgrade, slot: u.slot, cost: u.cost, gain_dps: u.gain_dps, gain_ehp: u.gain_ehp, nodes: u.nodes || null, range: u.range || null, step: /stacked in plan order/.test(u.evidence || ''), done: ticked(u) }; }) } }; })(a.basic ? a.deep_prev : a) : null,
  };
}
// what the crafting page keeps in the window's own storage: crafts under way, the log, sale prices noted
const CRAFT_KEYS = ['poe2craft.v1'];
function craftKept() { const o = {}; try { CRAFT_KEYS.forEach((k) => { const v = localStorage.getItem(k); if (v) o[k] = v; }); } catch (e) { /* no storage */ } return o; }
// what the player typed and chose on Strats (dashboard/strats.js, strats_maps.js): its name when it cannot be put back, and whether the page can read it. Not where Strats was left (strats-nav)
// or what is open there. A new entry of Strats gets a line here, or it is in no backup
const STRATS_KEYS = (() => {
  const small = (n) => Number.isInteger(n) && n >= 0, each = (o, ok) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every(ok), word = (t) => /^[a-z]+$/.test(t); return {
  'strats-maps': ['your farm and Atlas choices', (t) => { const o = JSON.parse(t); return typeof o.goal === 'string' && each(o.mine, small); }],
  'strats-genesis': ['your Genesis tree points', (t) => { const o = JSON.parse(t); return typeof o.g === 'string' && each(o.pts, small); }],
  'strats-pace': ['your minutes a map', (t) => /^\d+(\.\d)?$/.test(t) && +t >= 1 && +t <= 60],
  'strats-temple': ['your Temple board', word], 'strats-faction': ['your faction', word],
  'strats-first': ['the ticks on League', (t) => { const a = JSON.parse(t); return Array.isArray(a) && a.every(small); }],
}; })();
function stratsKept() { const o = {}; try { Object.keys(STRATS_KEYS).forEach((k) => { const v = localStorage.getItem(k); if (v) o[k] = v; }); } catch (e) { /* no storage */ } return o; }
/** Puts the Strats entries of a backup back. One that is not in it, or that Strats could not read, stays as it is now. Hands out how many went in, and the names of the damaged ones. */
function stratsBack(from) {
  const r = { n: 0, bad: [] }; if (!from || typeof from !== 'object') return r;
  Object.keys(STRATS_KEYS).filter((k) => k in from).forEach((k) => {
    const [name, ok] = STRATS_KEYS[k], t = from[k]; let good = false; try { good = typeof t === 'string' && ok(t); } catch (e) { /* not JSON, or null */ }
    if (good) { localStorage.setItem(k, t); r.n += 1; } else r.bad.push(name);
  });
  return r;
}
window.addEventListener('load', () => { try { const t = sessionStorage.getItem('poe2app.said'); if (t) { sessionStorage.removeItem('poe2app.said'); LOCAL_STATE.backupMsg = t; toast(t); } } catch (e) { /* no storage */ } });
async function importFile() {
  const f = await pickFile('.json,application/json');
  if (!f) return '';
  let j;
  try { j = JSON.parse(await f.text()); } catch (e) { return 'That file is not one the dashboard made.'; }
  return importObject(j);
}
async function importObject(j) {
  const db = await claude.use('db');
  if (j && j.kind === 'poe2-dashboard-backup') {
    await window.LOCAL_RT.importAll(j.docs || {}, false);
    const n = Object.keys(j.docs || {}).filter((k) => /\/dashboard\/characters\//.test(k)).length; let said = 'Restored ' + n + (n === 1 ? ' character' : ' characters') + ' and your settings from the backup.';
    let again = false;
    try { const s = stratsBack(j.strats); again = s.n > 0; if (s.bad.length) said += ' Damaged in the file, so left as it is here: ' + s.bad.join(', ') + '.'; } catch (e) { again = true; said += ' What you typed on Strats could not be put back: ' + e.message + '.'; }
    if (j.craft && typeof j.craft === 'object') try { CRAFT_KEYS.forEach((k) => { if (typeof j.craft[k] === 'string') localStorage.setItem(k, j.craft[k]); }); again = true; } catch (e) { said += ' Your crafts could not be put back: ' + e.message + '.'; }
    if (!again) return said;
    // the crafting page and Strats hold their memory while they are open and would write it back over this one, so the page starts again
    try { sessionStorage.setItem('poe2app.said', said); } catch (e) { /* no storage: only the words are lost */ }
    setTimeout(() => location.reload(), 50); return said;
  }
  if (!j || j.kind !== 'poe2-dashboard-analysis' || !j.analysis) return 'That file is not an analysis result. Pick the .poe2-analysis.json file Claude wrote.';
  const col = 'data/users/me/dashboard/characters';
  let id = j.id && (await lcCharDoc(j.id)) ? j.id : null;
  if (!id) {
    const all = await db.collection(col).get();
    const m = all.find((r) => r.data && (r.data.code === j.code || r.data.name === j.name));
    id = m ? m.id : null;
  }
  if (!id) {
    if (!j.code) return 'No saved character matches that result, and it has no build code to add it with.';
    const ref = await db.collection(col).add({ name: j.name || 'Imported character', cls: j.cls || '', asc: j.asc || '', level: j.level || null, main_skill: j.main_skill || '', code: j.code, added_at: new Date().toISOString() });
    id = ref.id;
  }
  const A = Object.assign({}, j.analysis, { status: 'done', requested_at: null, progress: null, basic: false, imported_at: new Date().toISOString() });
  // the analysis may have switched on conditions the build makes: keep that config, unless the player changed theirs meanwhile
  const was = await lcCharDoc(id);
  // Progress and Then and now: the deep analysis being replaced becomes a point in this character's history
  if (was) { const p = was.analysis || {}, old = p.basic ? p.deep_prev : p, h = historyOf({ history: was.history, analysis: old || {} }).slice(-5); if (h.length) await db.doc(col + '/' + id).update({ history: h }); }
  const sent = was && was.analysis && was.analysis.config_sent;
  if (j.config_json && typeof j.config_json === 'string' && sent === ((was && was.config_json) || '')) await db.doc(col + '/' + id).update({ config_json: j.config_json, config_base: { __delete__: true } });
  // the skill it measured (it works that out itself unless the player chose one)
  if (typeof j.main_skill === 'string' && j.main_skill && j.main_skill.length <= 60) await db.doc(col + '/' + id).update({ main_skill: j.main_skill });
  await db.doc(col + '/' + id).update({ analysis: { __delete__: true } });
  await db.doc(col + '/' + id).update({ analysis: A });
  try { dash.refresh('uploads'); } catch (e) { /* the store updates the page */ }
  return 'Imported the deep analysis for ' + (j.name || 'the character') + '.';
}

function localDeepDraw() { dash.draw('lc_deep'); dash.draw('basic_view'); }
/* step 3 of Add a character: the quick result, and a button that saves it and opens the character */
dash.draw('up_done', (box) => {
  box.replaceChildren();
  if (UP.step !== 3) return;
  const head = make('p', 'ob-done');
  head.append(make('span', 'ob-tick', '\u2713'), make('b', null, UP.name), ' is on your list.');
  box.append(head); if (window.quickPanel && UP.P) box.append(window.quickPanel(UP.id, UP.code));
  const btns = make('div', 'pg-btns');
  const id = UP.id;
  if (id) {
    const a = make('button', 'nj-btn', UP.started ? 'Opening\u2026' : 'Open its page'); a.type = 'button'; a.disabled = !!UP.started;
    a.addEventListener('click', async () => {   // saved as its first analysis on the way, so every tab has something in it
      const name = UP.name; UP.started = true; a.disabled = true; a.textContent = 'Opening\u2026';
      try { await window.LOCAL_ANALYSE.runBasic(id); LOCAL_STATE.deep = { id, name, mode: 'full', step: 'offer' }; } catch (e) { LOCAL_STATE.deep = { id, name, step: 'error', err: (e && e.message) || 'unknown error' }; }
      closeAdd(); setTimeout(() => openSaved(id), 300);
    });
    btns.append(a);
  }
  const more = make('button', 'pg-btn', 'Add another'); more.type = 'button';
  more.addEventListener('click', upReset);
  btns.append(more);
  box.append(btns);
});

/* ---------- a line at the bottom of the window ---------- */
function alertLine(text) {
  let n = document.querySelector('#lc-toast');
  if (!n) { n = make('div', 'lc-toast'); n.id = 'lc-toast'; n.setAttribute('role', 'status'); document.body.append(n); }
  n.textContent = text; n.classList.add('on');
  clearTimeout(alertLine.t); alertLine.t = setTimeout(() => n.classList.remove('on'), 6000);
}
