/* app.js: what the desktop app (app/, one .exe) changes on top of local.js.
   - Characters are saved by the app in a folder on this PC (runtime.js, window.LOCAL_APP).
   - Deep analysis: one button. The app writes the request where Claude looks, opens the Claude desktop app with the
     message filled in, shows Claude's progress and loads the result by itself. No files to save, find or import.
   - Links open in the player's normal browser, where they are signed in to the trade site.
   - Updates install from the notice. */
const APP_STATE = { deep: {}, sent: {}, bad: {}, ahead: {}, setup: null, updating: false, updateMsg: '' };
async function appApi(path, body) {
  const r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'the app did not answer');
  return j;
}

/* ---------- links ---------- */
function appOpen(url) { appApi('open', { url: String(url) }).catch(() => alertLine('That link could not be opened.')); }
window.open = function (url) { appOpen(url); return {}; };
['click', 'auxclick'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (e.type === 'auxclick' && e.button !== 1) return;
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a || !/^https?:/.test(a.href) || a.href.startsWith(location.origin)) return;
  e.preventDefault();
  appOpen(a.href);
}));

/* ---------- deep analysis ---------- */
const CHAR_PATH = 'data/users/me/dashboard/characters/';
async function setAnalysis(id, patch) { const db = await claude.use('db'); await db.doc(CHAR_PATH + id).update({ analysis: patch }); }
async function appDeepStart(id) {
  const req = await buildRequest(id);
  const r = await appApi('deep', { id, name: req.name, request: req });
  APP_STATE.sent[id] = r; delete APP_STATE.bad[id];
  await setAnalysis(id, { status: 'requested', requested_at: new Date().toISOString(), progress: null });
  localDeepDraw();
}
let deepBusy = false;
async function pollDeep() {
  if (deepBusy) return;
  deepBusy = true;
  try {
    const { analyses } = await appApi('deep');
    for (const d of analyses) {
      const doc = await lcCharDoc(d.id);
      if (!doc) continue; // removed from the dashboard since
      if (d.result === 'ready') {
        const res = await appApi('deep/result?id=' + encodeURIComponent(d.id));
        if (res.kind !== 'poe2-dashboard-analysis' || !res.analysis || !res.analysis.detail) { appBad(d.id, 'Claude\u2019s result is not complete.'); continue; }
        await importObject(Object.assign({}, res, { id: d.id }));
        await appApi('deep/done', { id: d.id });
        delete APP_STATE.sent[d.id]; delete APP_STATE.bad[d.id]; delete APP_STATE.deep[d.id];
        if (LOCAL_STATE.deep && LOCAL_STATE.deep.id === d.id) LOCAL_STATE.deep = null;
        localDeepDraw(); // the page itself says "Analysis of ... is done"
      } else if (d.result === 'unreadable') appBad(d.id, 'Claude\u2019s result could not be read.');
      { const k = JSON.stringify(d.ahead || null); if (d.result === 'none' && APP_STATE.ahead[d.id + ':k'] !== k) { APP_STATE.ahead[d.id + ':k'] = k; APP_STATE.ahead[d.id] = d.ahead || null; localDeepDraw(); } }
      if (d.result === 'none' && d.progress) {
        const key = JSON.stringify(d.progress);
        const st = (doc.analysis || {}).status;
        // progress left by a run the player cancelled is not shown again
        if (APP_STATE.deep[d.id] !== key && (st === 'requested' || st === 'running')) {
          APP_STATE.deep[d.id] = key;
          await setAnalysis(d.id, { status: 'running', progress: d.progress });
          localDeepDraw();
        }
      }
    }
  } catch (e) { console.error('deep analysis', e); } finally { deepBusy = false; }
}
function appBad(id, why) { if (APP_STATE.bad[id] === why) return; APP_STATE.bad[id] = why; localDeepDraw(); }
setInterval(pollDeep, 4000); pollDeep();

// what the app is measuring by itself while Claude is not there yet
function aheadLine(a) {
  const n = a.total ? ' (' + Math.min(a.done, a.total) + ' of ' + a.total + ')' : '';
  const t = a.state === 'running' ? 'Meanwhile, this app is already working: ' + a.stage.charAt(0).toLowerCase() + a.stage.slice(1) + n + '\u2026'
    : a.state === 'ready' ? 'Everything is measured. Claude only has to choose the upgrades and write them up.'
      : 'This app could not measure the build by itself, so Claude will do that part, which takes longer.';
  const p = make('p', a.state === 'ready' ? 'pg-good' : 'pg-note', t); if (a.error) p.title = a.error; return p;
}
function deepBox(id) {
  const D = LOCAL_STATE.deep && LOCAL_STATE.deep.id === id ? LOCAL_STATE.deep : null;
  const row = (dash.data('uploads').data || []).find((x) => x.id === id) || {};
  const st = (row.analysis || {}).status;
  const box = make('div', 'nj-panel lc-deep');
  const msg = make('p', 'pg-note'); msg.setAttribute('aria-live', 'polite');
  const btn = (label, fn, main) => {
    const b = make('button', 'pg-btn' + (main ? ' nj-analyse' : ''), label); b.type = 'button';
    b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { msg.textContent = 'That did not work: ' + ((e && e.message) || 'unknown error'); } b.disabled = false; });
    return b;
  };
  const btns = make('div', 'pg-btns');
  if (D && D.step === 'basic') { box.append(make('p', 'pg-note', 'Running the basic check\u2026')); return box; }
  if (APP_STATE.bad[id]) box.append(make('p', 'pg-bad', APP_STATE.bad[id] + ' Ask Claude, in the same chat, to check result.json and write it again. It loads here when it is fixed.'));
  const ah = APP_STATE.ahead[id];
  if (st === 'running') {
    if (ah && ah.state === 'running') box.append(aheadLine(ah));
    box.append(make('p', 'pg-note', 'Claude is running the deep analysis. The result loads here by itself; you can close this window and come back. If Claude asks to allow a step, it waits until you do.'));
    return box;
  }
  if (st === 'requested') {
    box.append(make('h3', 'pg-h3', 'Now press Send in Claude'));
    const ol = make('ol', 'lc-steps');
    ['Claude has opened with the message written. If it asks about the \u201cPoE2 Dashboard\u201d folder, allow it.', 'Press Send, and allow the steps Claude asks about.', 'Keep an eye on that chat for the first few minutes: it pauses until you allow a step. Progress and the result show here by themselves.'].forEach((t) => ol.append(make('li', null, t)));
    box.append(ol);
    if (ah) box.append(aheadLine(ah));
    btns.append(btn('Open Claude again', () => appApi('deep/open', { id, name: row.name || '' })));
    const s = APP_STATE.sent[id];
    if (s) btns.append(btn('Copy the message', async () => { await navigator.clipboard.writeText(s.message); msg.textContent = 'Copied. In the Claude desktop app, start a Code session in the folder ' + s.folder + ' and paste it.'; }));
    if (s && !s.opened) msg.textContent = 'Claude did not open. Is the Claude desktop app installed?';
    box.append(btns, msg);
    return box;
  }
  if (D && D.step === 'error') box.append(make('p', 'pg-bad', 'The basic check did not finish: ' + D.err));
  else if (D && D.kept) box.append(make('p', 'pg-note', 'This build has not changed since its deep analysis, so that analysis stays. Run it again for fresh prices or a new budget.'));
  else if (D) box.append(make('p', 'pg-good', 'Basic check done: the page now shows the Path of Building numbers, the checks and rule-based upgrades.'));
  box.append(make('h3', 'pg-h3', 'Deep analysis with Claude'));
  box.append(make('p', 'pg-sub', 'For measured gains, boss numbers, passive and support picks and Lineage gems, your own Claude runs the build through Path of Building and every poe2brain module. This app does the measuring while Claude starts. The result loads here by itself.'));
  btns.append(btn('Run the deep analysis', () => appDeepStart(id), true));
  box.append(btns, msg);
  if (!((dash.data('budget').data || [])[0] || {}).div) box.append(make('p', 'pg-note', 'No divine budget is set yet. Set it in Settings first, or Claude will ask you for one.'));
  const S = APP_STATE.setup;
  if (S && !(S.claude && S.git && S.uv)) box.append(make('p', 'pg-note', 'First time? This needs ' + [!S.claude && 'the Claude desktop app', !S.git && 'Git', !S.uv && 'uv'].filter(Boolean).join(', ') + '. Settings > Setup checklist installs them.'));
  else if (S && S.tools && S.tools.state !== 'ready') box.append(make('p', 'pg-note', S.tools.state === 'running' ? 'The analysis tools are still downloading.' : 'First time? The analysis tools download first, which adds a few minutes.'));
  return box;
}
dash.draw('lc_deep', (el) => {
  el.replaceChildren();
  const id = activeChar();
  if (!id) return;
  const r = (dash.data('uploads').data || []).find((x) => x.id === id);
  const A = r && r.analysis, mine = LOCAL_STATE.deep && LOCAL_STATE.deep.id === id;
  const busy = A && (A.status === 'requested' || A.status === 'running');
  if (!mine && !busy && !(A && A.basic) && !APP_STATE.bad[id]) return;
  if (mine || busy || APP_STATE.bad[id]) { el.append(deepBox(id)); return; }
  const d = make('details', 'nj-panel lc-deepmini');
  d.append(make('summary', null, 'Basic check. Want measured upgrades? Run the deep analysis with Claude'), deepBox(id));
  el.append(d);
});

/* ---------- setup: what is installed, and buttons to install it ---------- */
let toolsTimer = 0;
async function readSetup() { try { APP_STATE.setup = await appApi('setup'); } catch (e) { APP_STATE.setup = null; } dash.draw('setup_list'); localDeepDraw(); }
readSetup();
window.addEventListener('focus', readSetup); // back from installing something
dash.draw('setup_list', (box) => {
  box.replaceChildren();
  const S = APP_STATE.setup;
  const row = (ok, title, help, label, fn) => {
    const r = make('div', 'nj-setuprow');
    r.append(make('span', 'nj-setupmark ' + (ok ? 'pg-good' : 'pg-note'), ok ? '\u2713' : '\u2022'));
    const t = make('div', 'nj-setupinfo'); const p = make('p', 'nj-sethelp', help); t.append(make('b', null, title), p);
    if (!ok && label) { const b = make('button', 'pg-btn', label); b.type = 'button'; b.addEventListener('click', async () => { try { await fn(); } catch (e) { p.textContent = e.message; } }); t.append(b); }
    r.append(t); box.append(r);
  };
  row(true, 'This dashboard', 'The basic check needs nothing else.' + (S ? ' Characters are saved in ' + S.characters + '.' : ''));
  if (!S) return;
  box.append(make('p', 'nj-sethelp', 'For the deep analysis, once each:'));
  row(S.claude, 'Claude desktop app', S.claude ? 'Installed. Sign in with your own account.' : 'Not found. Install it and sign in with your own account.', 'Get it', () => appOpen('https://claude.ai/download'));
  row(S.git, 'Git', S.git ? 'Installed.' : 'Not found. Claude uses it to download Path of Building and poe2brain. If Claude is open, restart it afterwards.', 'Install Git', () => appApi('install', { tool: 'git' }));
  row(S.uv, 'uv', S.uv ? 'Installed.' : 'Not found. It installs Python for the analysis. If Claude is open, restart it afterwards.', 'Install uv', () => appApi('install', { tool: 'uv' }));
  if (S.git && S.uv && S.tools) {
    const T = S.tools, on = T.state === 'running';
    row(T.state === 'ready', 'Analysis tools', T.state === 'ready' ? 'Ready: Path of Building and poe2brain are on this PC. They keep themselves up to date.' : on ? 'Downloading Path of Building and poe2brain. You can carry on; this takes a few minutes.'
      : (T.state === 'failed' ? 'That did not finish: ' + (T.error || 'unknown error') + '. ' : '') + 'Path of Building and poe2brain, about 1.5 GB on disk. Get them now and the first analysis starts faster; otherwise they download with it.', on ? null : T.state === 'failed' ? 'Try again' : 'Get ready', async () => { await appApi('ready', {}); setTimeout(readSetup, 1500); });
    if (on && !toolsTimer) toolsTimer = setTimeout(() => { toolsTimer = 0; readSetup(); }, 5000);
  }
});

/* ---------- updates ---------- */
function checkUpdate() {
  appApi('update').then((v) => { LOCAL_STATE.update = v; LOCAL_STATE.updateErr = null; })
    .catch((e) => { LOCAL_STATE.update = null; LOCAL_STATE.updateErr = e.message; })
    .finally(() => { ['own_copy', 'release_note', 'lc_update'].forEach((n) => dash.draw(n)); });
}
async function appUpdate() {
  APP_STATE.updating = true; APP_STATE.updateMsg = 'Downloading the update. The app restarts when it is done\u2026';
  ['own_copy', 'lc_update'].forEach((n) => dash.draw(n));
  try { await appApi('update', {}); APP_STATE.updateMsg = 'Updated. Restarting\u2026'; } catch (e) { APP_STATE.updating = false; APP_STATE.updateMsg = 'Not updated: ' + e.message + '.'; }
  ['own_copy', 'lc_update'].forEach((n) => dash.draw(n));
}
function updateBtn() { const b = make('button', 'pg-btn nj-btn', APP_STATE.updating ? 'Updating\u2026' : 'Update now'); b.type = 'button'; b.disabled = APP_STATE.updating; b.addEventListener('click', appUpdate); return b; }
dash.draw('lc_update', (el) => {
  el.replaceChildren();
  const U = LOCAL_STATE.update;
  el.classList.toggle('nj-off', !(U && U.newer));
  if (!U || !U.newer) return;
  el.append(make('b', null, 'Version ' + U.version + ' is out. '), updateBtn());
  if (APP_STATE.updateMsg) el.append(make('p', 'pg-note', APP_STATE.updateMsg));
});
dash.draw('release_note', (el) => { el.replaceChildren(make('span', null, 'Version ' + LV.version + '.')); });
dash.draw('own_copy', (el) => {
  el.replaceChildren();
  const p = (t, c) => { const x = make('p', c || 'nj-setnote', t); el.append(x); return x; };
  const U = LOCAL_STATE.update;
  p('This is version ' + LV.version + (LV.date ? ' (' + LV.date + ')' : '') + '.', 'pg-sub');
  if (U && U.newer) { p('Version ' + U.version + ' is out. Your characters stay.', 'pg-good'); el.append(updateBtn()); if (APP_STATE.updateMsg) p(APP_STATE.updateMsg); }
  else if (U) p('You have the latest version.');
  else p(LOCAL_STATE.updateErr ? 'Could not check for updates: ' + LOCAL_STATE.updateErr + '.' : 'Checking for updates\u2026');
  const pr = dash.data('cr_prices');
  if (pr.status === 'ok' && pr.data && pr.data.fetchedAt) p('Item prices: ' + pr.data.league + ', from poe.ninja on ' + new Date(pr.data.fetchedAt).toLocaleDateString() + '.');
  el.append(make('h3', 'pg-h3', 'Backup'));
  p('Characters are saved on this PC and survive updates. A backup file moves them to another PC, or brings in characters from the older browser version.');
  const row = make('div', 'nj-setctl'), m = p(LOCAL_STATE.backupMsg || ''); m.setAttribute('aria-live', 'polite');
  const b1 = make('button', 'pg-btn', 'Save a backup'), b2 = make('button', 'pg-btn', 'Restore a backup'); b1.type = b2.type = 'button';
  b1.addEventListener('click', async () => {
    localSave('poe2-dashboard-backup-' + new Date().toISOString().slice(0, 10) + '.json', { kind: 'poe2-dashboard-backup', format: 1, version: LV.version, saved_at: new Date().toISOString(), docs: await window.LOCAL_RT.exportAll() });
    m.textContent = LOCAL_STATE.backupMsg = 'Saved to your Downloads.';
  });
  b2.addEventListener('click', async () => { m.textContent = LOCAL_STATE.backupMsg = await importFile(); });
  row.append(b1, b2); el.insertBefore(row, m);
});
checkUpdate();

/* ---------- wording: no browser, no files ---------- */
{ const b = document.querySelector('#lc-import'); if (b) b.remove(); }
dash.draw('welcome', (el) => {
  el.replaceChildren();
  const r = dash.data('uploads');
  const show = r.status === 'ok' && !(Array.isArray(r.data) && r.data.length);
  el.classList.toggle('nj-off', !show);
  if (!show) return;
  el.append(make('h2', 'pg-h2', 'Welcome'), make('p', 'nj-setnote', 'This dashboard starts empty. Your characters are saved on this PC only.'));
  const ol = make('ol', 'nj-welcome-steps');
  [['Add a character', 'Press Add a character and paste your Path of Building code (Import/Export Build, then Generate, then Copy).'],
    ['Analyse', 'The basic check runs straight away: Path of Building\u2019s own numbers, resistance and attribute checks, Spirit and upgrade searches.'],
    ['Go deeper (optional)', 'One button hands the build to your own Claude, and the result loads here by itself.'],
    ['Set your budget', 'In Settings, so trade searches are capped at what you want to spend.']].forEach(([h, d]) => { const li = document.createElement('li'); li.append(make('b', null, h + ': '), d); ol.append(li); });
  el.append(ol);
});
