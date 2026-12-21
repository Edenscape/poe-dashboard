/* local.js: what changes when the dashboard runs as a downloaded folder instead of a Claude artifact.
   Loaded after main.js and more.js. Functions declared here replace main.js's functions of the same name (they are
   global), and drawings registered here replace main.js's drawings of the same name.
   - Analyse runs the basic check in the page at once (analyse.js), then offers the deep analysis with Claude:
     a request file to hand to the player's own Claude, and an Import button for the result it writes.
   - No owner, no copies, no sharing: everyone has their own download, and their characters stay in their browser.
   - Updates: the page asks GitHub for the latest version and shows a notice when there is a newer one.
   - Backup: every saved character, analysis and setting to one file, and back. */
(function () { window.__LOCAL_LOADED = true; })();

const LV = window.LOCAL_VERSION || { version: '0', notes: '' };
const LOCAL_REPO = window.LOCAL_REPO || '';
const LOCAL_STATE = { update: null, updateErr: null, deep: null, importMsg: '', backupMsg: '' };

/* ---------- no owner, no copies ---------- */
function ownerView() { return false; }
function isCopy() { return false; }
function viewOnly() { return false; }

/* ---------- small helpers ---------- */
function localSave(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
const safeName = (s) => String(s || 'character').replace(/[^A-Za-z0-9 _.-]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 40) || 'character';
async function lcCharDoc(id) { const db = await claude.use('db'); const g = await db.doc('data/users/me/dashboard/characters/' + id).get(); return g && g.exists ? g.data : null; }
function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept || '.json,application/json';
    inp.addEventListener('change', () => resolve(inp.files && inp.files[0] ? inp.files[0] : null));
    inp.click();
  });
}

/* ---------- Analyse: the basic check now, the deep analysis on request ---------- */
const BASIC_RUNNING = new Set();
function openChat(id, name, mode) {
  // called straight from every Analyse button. The page then saves "requested"; the basic check runs just after and replaces it.
  if (!id || id === 'main') return true;
  // a deep analysis of this same code stays: Analyse then only offers to run the deep analysis again
  const cur = (dash.data('uploads').data || []).find((x) => x.id === id);
  const ca = cur && cur.analysis;
  if (ca && !ca.basic && ca.detail && ca.code_analysed && ca.code_analysed === cur.code) {
    LOCAL_STATE.deep = { id, name, mode: mode || 'smart', step: 'offer', kept: true };
    setTimeout(async () => { try { const db = await claude.use('db'); await db.doc('data/users/me/dashboard/characters/' + id).update({ analysis: { status: 'done', requested_at: null, progress: null } }); } catch (e) { /* fine */ } localDeepDraw(); }, 400);
    localDeepDraw();
    return true;
  }
  BASIC_RUNNING.add(id);
  LOCAL_STATE.deep = { id, name, mode: mode || 'full', step: 'basic' };
  setTimeout(() => {
    window.LOCAL_ANALYSE.runBasic(id)
      .then(() => { LOCAL_STATE.deep.step = 'offer'; })
      .catch((e) => { LOCAL_STATE.deep = { id, name, step: 'error', err: (e && e.message) || 'unknown error' }; console.error(e); })
      .finally(() => { BASIC_RUNNING.delete(id); localDeepDraw(); });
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

const KIT_MSG = (file) => 'Run a deep analysis of my Path of Exile 2 character. The request file is "' + file + '" (in my Downloads folder). ' +
  'Use the analysis kit in the claude-kit folder of my PoE2 dashboard download: read claude-kit/DEEP_ANALYSIS.md and follow it, then write the result file it describes next to the request file.';

async function buildRequest(id) {
  const row = await lcCharDoc(id);
  if (!row) throw new Error('That character is no longer saved.');
  const rows = (k) => { const d = dash.data(k); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
  const budget = (rows('budget')[0] || {}).div || null;
  const st = rows('settings')[0] || {};
  const a = row.analysis || {};
  return {
    kind: 'poe2-dashboard-request', format: 1, dashboard_version: LV.version, made_at: new Date().toISOString(),
    id, name: row.name, cls: row.cls, asc: row.asc, level: row.level, code: row.code, config_json: row.config_json || null, buffs_off: row.buffs_off || [],
    budget_div: budget, focus: (st.chars && st.chars[id] && st.chars[id].focus) || st.focus || 'map',
    mode: (LOCAL_STATE.deep && LOCAL_STATE.deep.id === id && LOCAL_STATE.deep.mode) || 'full',
    previous: (a.basic ? a.deep_prev : a) ? (function (d) { return { plan: d.plan || null, code_analysed: d.code_analysed || null, config_hash: d.config_hash || null, budget_used: d.budget_used || null, sections_at: d.sections_at || null, runs: d.runs || [] }; })(a.basic ? a.deep_prev : a) : null,
  };
}
async function deepRequest(id) {
  const req = await buildRequest(id);
  const file = safeName(req.name) + '.poe2-request.json';
  localSave(file, req);
  try { await navigator.clipboard.writeText(KIT_MSG(file)); return { file, copied: true }; } catch (e) { return { file, copied: false }; }
}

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
    return 'Restored ' + Object.keys(j.docs || {}).filter((k) => /\/dashboard\/characters\//.test(k)).length + ' characters and your settings from the backup.';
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
  await db.doc(col + '/' + id).update({ analysis: { __delete__: true } });
  await db.doc(col + '/' + id).update({ analysis: A });
  try { dash.refresh('uploads'); } catch (e) { /* the store updates the page */ }
  return 'Imported the deep analysis for ' + (j.name || 'the character') + '.';
}

/* The deep-analysis box: under the character's header after Analyse, and in the basic view. */
function deepBox(id) {
  const D = LOCAL_STATE.deep && LOCAL_STATE.deep.id === id ? LOCAL_STATE.deep : null;
  const box = make('div', 'nj-panel lc-deep');
  if (D && D.step === 'basic') { box.append(make('p', 'pg-note', 'Running the basic check\u2026')); return box; }
  if (D && D.step === 'error') box.append(make('p', 'pg-bad', 'The basic check did not finish: ' + D.err));
  else if (D && D.kept) box.append(make('p', 'pg-note', 'This build has not changed since its deep analysis, so that analysis stays. Run the deep analysis again below for fresh prices or a new budget.'));
  else if (D) box.append(make('p', 'pg-good', 'Basic check done: the page now shows the Path of Building numbers, the checks and rule-based upgrades.'));
  box.append(make('h3', 'pg-h3', 'Deep analysis with Claude'));
  box.append(make('p', 'pg-sub', 'For measured gains, boss numbers, passive and support picks and Lineage gems, your own Claude runs the build through Path of Building and every poe2brain module. It takes about 10\u201315 minutes and runs on your PC with the Claude desktop app.'));
  const ol = make('ol', 'lc-steps');
  [['Save the request', 'Saves a small file with this build to your Downloads and copies a message for Claude.'],
    ['Ask Claude', 'In the Claude desktop app, with your dashboard folder added, paste the message and send it.'],
    ['Import the result', 'Claude writes a .poe2-analysis.json file next to the request. Press Import result and pick it.']].forEach(([h, d]) => { const li = document.createElement('li'); li.append(make('b', null, h + ': '), d); ol.append(li); });
  box.append(ol);
  const row = make('div', 'pg-btns');
  const b1 = make('button', 'pg-btn nj-analyse', 'Save the request'); b1.type = 'button';
  const b2 = make('button', 'pg-btn', 'Import result'); b2.type = 'button';
  const msg = make('p', 'pg-note'); msg.setAttribute('aria-live', 'polite');
  b1.addEventListener('click', async () => {
    try {
      const r = await deepRequest(id || (D && D.id));
      msg.textContent = 'Saved ' + r.file + '. ' + (r.copied ? 'The message for Claude is copied: paste it in the Claude desktop app.' : 'Copy this message into the Claude desktop app:');
      if (!r.copied) { const t = make('textarea', 'nj-owner-text'); t.readOnly = true; t.rows = 3; t.value = KIT_MSG(r.file); msg.append(t); }
      msg.append(' ', chatLink('Get the Claude desktop app'));
    } catch (e) { msg.textContent = 'Not saved: ' + ((e && e.message) || 'unknown error'); }
  });
  b2.addEventListener('click', async () => { msg.textContent = await importFile(); });
  row.append(b1, b2); box.append(row, msg);
  return box;
}
function localDeepDraw() { dash.draw('lc_deep'); dash.draw('basic_view'); }
dash.draw('lc_deep', (el) => {
  el.replaceChildren();
  const id = activeChar();
  if (!id) return;
  const rows = (dash.data('uploads').data || []);
  const r = Array.isArray(rows) ? rows.find((x) => x.id === id) : null;
  const A = r && r.analysis;
  const show = (LOCAL_STATE.deep && LOCAL_STATE.deep.id === id) || (A && A.basic);
  if (!show) return;
  if (A && A.basic && !(LOCAL_STATE.deep && LOCAL_STATE.deep.id === id)) {
    const d = make('details', 'nj-panel lc-deepmini');
    const s = make('summary', null, 'Basic check. Want measured upgrades? Run the deep analysis with Claude');
    d.append(s, deepBox(id));
    el.append(d);
    return;
  }
  el.append(deepBox(id));
});

/* step 3 of Add a character: Analyse runs the basic check and opens the character */
dash.draw('up_done', (box) => {
  box.replaceChildren();
  if (UP.step !== 3) return;
  const head = make('p', 'ob-done');
  head.append(make('span', 'ob-tick', '\u2713'), make('b', null, UP.name), ' is on your list. Its gear, gems and passives show on its page now.');
  box.append(head);
  const btns = make('div', 'pg-btns');
  const id = UP.id;
  if (id) {
    const a = make('button', 'nj-btn', UP.started ? 'Checking\u2026' : 'Analyse now'); a.type = 'button'; a.disabled = !!UP.started;
    a.addEventListener('click', async () => {
      UP.started = true; dash.draw('up_done');
      try { await window.LOCAL_ANALYSE.runBasic(id); LOCAL_STATE.deep = { id, name: UP.name, mode: 'full', step: 'offer' }; } catch (e) { LOCAL_STATE.deep = { id, name: UP.name, step: 'error', err: (e && e.message) || 'unknown error' }; }
      closeAdd(); setTimeout(() => openSaved(id), 300);
    });
    btns.append(a);
  }
  const open = make('button', 'pg-btn', 'Open its page'); open.type = 'button';
  open.addEventListener('click', () => { closeAdd(); if (id) openSaved(id); });
  const more = make('button', 'pg-btn', 'Add another'); more.type = 'button';
  more.addEventListener('click', upReset);
  btns.append(open, more);
  box.append(btns);
});

/* ---------- home: welcome for a blank dashboard, update notice, import ---------- */
dash.draw('welcome', (el) => {
  el.replaceChildren();
  el.classList.add('nj-off');
  const r = dash.data('uploads');
  if (r.status !== 'ok' || (Array.isArray(r.data) && r.data.length)) return;
  el.classList.remove('nj-off');
  el.append(make('h2', 'pg-h2', 'Welcome'));
  el.append(make('p', 'nj-setnote', 'This dashboard starts empty. Your characters, analyses and settings are saved in this browser on this PC only.'));
  const ol = make('ol', 'nj-welcome-steps');
  [['Add a character', 'Press Add a character and paste your Path of Building code (Import/Export Build, then Generate, then Copy).'],
    ['Analyse', 'The basic check runs here straight away: Path of Building\u2019s own numbers, resistance and attribute checks, Spirit and rule-based upgrade searches.'],
    ['Go deeper (optional)', 'Your own Claude can run the deep analysis with the kit in this folder and you import the result.'],
    ['Set your budget', 'In Settings, so trade searches are capped at what you want to spend.']].forEach(([h, d]) => { const li = document.createElement('li'); li.append(make('b', null, h + ': '), d); ol.append(li); });
  el.append(ol);
  const row = make('div', 'nj-setctl');
  const b = make('button', 'pg-btn', 'Restore from a backup'); b.type = 'button';
  const m = make('p', 'nj-setnote'); m.setAttribute('aria-live', 'polite');
  b.addEventListener('click', async () => { m.textContent = await importFile(); });
  row.append(b); el.append(row, m);
});

dash.draw('release_note', (el) => {
  el.replaceChildren();
  el.append(make('span', null, 'Version ' + LV.version + '. '));
  const U = LOCAL_STATE.update;
  if (U && U.newer) {
    const a = make('a', 'nj-chatlink', 'Download version ' + U.version); a.href = U.download || ('https://github.com/' + LOCAL_REPO + '/releases/latest'); a.target = '_blank'; a.rel = 'noopener noreferrer';
    el.append(make('span', null, 'A newer version is out. '), a, '.');
  } else if (U) el.append(make('span', null, 'You have the latest version.'));
});

/* the Settings panel that used to be "Your own copy": updates, prices and backup */
dash.draw('own_copy', (el) => {
  el.replaceChildren();
  const p = (t, c) => { const x = make('p', c || 'pg-sub', t); el.append(x); return x; };
  const U = LOCAL_STATE.update;
  p('This is version ' + LV.version + (LV.date ? ' (' + LV.date + ')' : '') + '.');
  if (U && U.newer) {
    const x = p('Version ' + U.version + ' is out' + (U.notes ? ': ' + U.notes : '.') + ' ', 'pg-good');
    const a = make('a', 'nj-chatlink', 'Download it'); a.href = U.download || ('https://github.com/' + LOCAL_REPO + '/releases/latest'); a.target = '_blank'; a.rel = 'noopener noreferrer';
    x.append(a);
    p('Unzip it over this folder, or anywhere: your characters stay in this browser either way (back them up first to be safe).', 'nj-setnote');
  } else if (U) p('You have the latest version.', 'nj-setnote');
  else if (LOCAL_STATE.updateErr) p('Could not check for updates (' + LOCAL_STATE.updateErr + ').', 'nj-setnote');
  else p('Checking for updates\u2026', 'nj-setnote');
  const pr = dash.data('cr_prices');
  if (pr.status === 'ok' && pr.data && pr.data.fetchedAt) p('Item prices: ' + pr.data.league + ', from poe.ninja on ' + new Date(pr.data.fetchedAt).toLocaleDateString() + ((pr.meta && pr.meta.remote) ? ' (fetched fresh today).' : ' (the copy in this download).'), 'nj-setnote');
  el.append(make('h3', 'pg-h3', 'Backup'));
  p('Everything you saved lives in this browser. A backup file keeps it safe and moves it to another PC or browser.', 'nj-setnote');
  const row = make('div', 'nj-setctl');
  const b1 = make('button', 'pg-btn nj-btn', 'Save a backup'); b1.type = 'button';
  const b2 = make('button', 'pg-btn', 'Restore or import a file'); b2.type = 'button';
  const m = make('p', 'nj-setnote'); m.setAttribute('aria-live', 'polite'); m.textContent = LOCAL_STATE.backupMsg || '';
  b1.addEventListener('click', async () => {
    const docs = await window.LOCAL_RT.exportAll();
    localSave('poe2-dashboard-backup-' + new Date().toISOString().slice(0, 10) + '.json', { kind: 'poe2-dashboard-backup', format: 1, version: LV.version, saved_at: new Date().toISOString(), docs });
    m.textContent = LOCAL_STATE.backupMsg = 'Saved to your Downloads.';
  });
  b2.addEventListener('click', async () => { m.textContent = LOCAL_STATE.backupMsg = await importFile(); });
  row.append(b1, b2); el.append(row, m);
});

dash.draw('setup_list', (box) => {
  box.replaceChildren();
  const row = (ok, title, help) => {
    const r = make('div', 'nj-setuprow');
    r.append(make('span', 'nj-setupmark ' + (ok ? 'pg-good' : 'pg-note'), ok ? '\u2713' : '\u2022'));
    const t = make('div', 'nj-setupinfo'); t.append(make('b', null, title), make('p', 'nj-sethelp', help)); r.append(t);
    return r;
  };
  box.append(row(true, 'This dashboard (you have it)', 'Opened from the folder you downloaded. Characters are saved in this browser. Use the same browser each time, or move them with a backup.'));
  box.append(row(false, 'Path of Building (PoE2)', 'Used to copy your build code: Import/Export Build, then Generate, then Copy. Free from the Path of Building Community GitHub page.'));
  box.append(row(false, 'Claude desktop app (only for the deep analysis)', 'The basic check needs nothing else. For the deep analysis, add this dashboard folder in the Claude desktop app so Claude can read the claude-kit folder. Claude installs Path of Building and poe2brain itself the first time.'));
});

/* ---------- update check ---------- */
function verNewer(a, b) {
  const pa = String(a).split(/[.-]/).map(Number), pb = String(b).split(/[.-]/).map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
}
function checkUpdate() {
  if (!LOCAL_REPO) { LOCAL_STATE.updateErr = 'no update address in this build'; return; }
  fetch('https://raw.githubusercontent.com/' + LOCAL_REPO + '/main/local/version.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error('GitHub answered ' + r.status); return r.json(); })
    .then((v) => { LOCAL_STATE.update = Object.assign({}, v, { newer: verNewer(v.version, LV.version) }); })
    .catch((e) => { LOCAL_STATE.updateErr = (e && e.message) || 'offline'; })
    .finally(() => { ['own_copy', 'release_note', 'lc_update'].forEach((n) => dash.draw(n)); });
}
dash.draw('lc_update', (el) => {
  el.replaceChildren();
  const U = LOCAL_STATE.update;
  el.hidden = false;
  if (!U || !U.newer) { el.classList.add('nj-off'); return; }
  el.classList.remove('nj-off');
  el.append(make('b', null, 'Update available: version ' + U.version + '. '), make('span', null, (U.notes || '') + ' '));
  const a = make('a', 'nj-chatlink', 'Download'); a.href = U.download || ('https://github.com/' + LOCAL_REPO + '/releases/latest'); a.target = '_blank'; a.rel = 'noopener noreferrer';
  el.append(a);
});
checkUpdate();

/* ---------- the Ask bubble needs a Claude artifact: hide it ---------- */
document.querySelectorAll('.nj-askdock').forEach((d) => { d.hidden = true; });

/* ---------- header buttons: Import on the home page ---------- */
document.querySelectorAll('#home-head .nj-hcols').forEach((h) => {
  const b = make('button', 'nj-btn nj-ghost', 'Import'); b.type = 'button'; b.id = 'lc-import';
  b.title = 'Import a deep-analysis result from Claude, or restore a backup';
  b.addEventListener('click', async () => { const m = await importFile(); if (m) alertLine(m); });
  h.insertBefore(b, h.firstChild);
});
function alertLine(text) {
  let n = document.querySelector('#lc-toast');
  if (!n) { n = make('div', 'lc-toast'); n.id = 'lc-toast'; n.setAttribute('role', 'status'); document.body.append(n); }
  n.textContent = text; n.classList.add('on');
  clearTimeout(alertLine.t); alertLine.t = setTimeout(() => n.classList.remove('on'), 6000);
}
