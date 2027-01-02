/* app.js: what the desktop app (app/, one .exe) changes on top of local.js.
   - Characters are saved by the app in a folder on this PC (runtime.js, window.LOCAL_APP).
   - Deep analysis: the app does it by itself (ahead.py, autoplan.py). Or the player's Claude does: the app writes the request where
     Claude looks, opens the Claude desktop app with the
     message filled in, shows its progress and loads the result by itself. No files to save, find or import.
   - Links open in the player's normal browser, where they are signed in to the trade site.
   - Updates install from the notice. */
const APP_STATE = { deep: {}, sent: {}, bad: {}, failed: {}, ahead: {}, wt: {}, setup: null, updating: false, updateMsg: '', lost: 0 };
async function appApi(path, body) {
  const r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'the app did not answer');
  return j;
}

/* ---------- the window's title bar is light or dark with the page (applyLook in core.js) ---------- */
const appLook = () => appApi('look', { light: isLight() }).catch(() => { /* only the title bar keeps its colour */ });
window.addEventListener('poe2-look', appLook); appLook();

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
// by 'app': this app chooses the upgrades and writes them up too. by 'claude': it only measures, and the player's Claude does the rest.
async function appDeepStart(id, by) {
  if (by === 'app' && !(((dash.data('budget').data || [])[0] || {}).div > 0)) throw new Error('set your divine budget in Settings first, so it knows what to look for.');
  const req = await buildRequest(id); req.by = by;
  if (by === 'claude' && req.previous && req.previous.by === 'app') { req.review = true; req.mode = 'full'; } // a second opinion on what the app chose
  const r = await appApi('deep', { id, name: req.name, request: req });
  if (by === 'claude') APP_STATE.sent[id] = r; else delete APP_STATE.sent[id];
  delete APP_STATE.bad[id]; delete APP_STATE.deep[id]; delete APP_STATE.failed[id]; delete APP_STATE.wt[id];
  const at = new Date().toISOString();
  await setAnalysis(id, by === 'app' ? { status: 'running', run_by: 'app', requested_at: at, last_error: null, progress: { stage: 'Getting ready', step: 1, steps: 4, by: 'app', started_at: at, updated_at: at }, config_sent: req.config_json || '' }
    : { status: 'requested', run_by: 'claude', requested_at: at, last_error: null, progress: null, config_sent: req.config_json || '' });
  localDeepDraw();
}
async function appDeepStop(id, doc, why) {
  await appApi('deep/done', { id });
  const patch = { status: (doc.analysis || {}).done_at ? 'done' : 'cancelled', run_by: null, requested_at: null, progress: null };
  if (why) patch.last_error = String(why).slice(0, 1800);   // saved with the character: still there after the app is closed, and on its card
  await setAnalysis(id, patch);
  delete APP_STATE.deep[id]; delete APP_STATE.ahead[id]; localDeepDraw();
}
let deepBusy = false, deepPolls = 0;
async function pollDeep() {
  if (deepBusy) return;
  deepBusy = true;
  try {
    const { analyses } = await appApi('deep'); deepPolls++;
    if (APP_STATE.lost) { APP_STATE.lost = 0; localDeepDraw(); }
    const E = {}; analyses.forEach((d) => { if (d.eta) { const at = Date.now(); E[d.id] = { left: d.eta.left, at, run: d.eta.run }; } }); window.DEEP_ETA = E;
    for (const d of analyses) {
      const doc = await lcCharDoc(d.id);
      if (!doc) { await appApi('deep/done', { id: d.id }); continue; } // removed from the dashboard since: it would go on using the PC, and hold up the next one
      if (d.result === 'ready') {
        const res = await appApi('deep/result?id=' + encodeURIComponent(d.id));
        if (res.kind !== 'poe2-dashboard-analysis' || !res.analysis || !res.analysis.detail) { appBad(d.id, 'The result is not complete.'); continue; }
        await importObject(Object.assign({}, res, { id: d.id })); window.appSaw('analysed', { doc, res });
        await appApi('deep/done', { id: d.id });
        delete APP_STATE.sent[d.id]; delete APP_STATE.bad[d.id]; delete APP_STATE.deep[d.id]; delete APP_STATE.wt[d.id];
        if (LOCAL_STATE.deep && LOCAL_STATE.deep.id === d.id) LOCAL_STATE.deep = null;
        localDeepDraw();
        // told from here: loading the result clears the old analysis first, so the page never saw it go from running to done
        const own = ((res.analysis.runs || [])[0] || {}).seconds || 0;
        let took = (doc.analysis || {}).requested_at ? (Date.now() - Date.parse(doc.analysis.requested_at)) / 1000 : 0;
        if (deepPolls === 1) took = own; // there when the app opened: it finished while the app was closed
        analysisDone(d.id, doc.name, res.analysis.done_at, took > 0 && took < 7200 ? took : 0);
      } else if (d.result === 'unreadable') appBad(d.id, 'The result could not be read.');
      const A0 = doc.analysis || {}, busyNow = A0.status === 'requested' || A0.status === 'running';
      if (d.result === 'none' && A0.run_by === 'app' && busyNow && d.ahead && d.ahead.state === 'failed') {
        APP_STATE.failed[d.id] = d.ahead.error || 'unknown error'; await appDeepStop(d.id, doc, APP_STATE.failed[d.id]); continue;
      }
      { const k = JSON.stringify(d.ahead || null); if (d.result === 'none' && APP_STATE.ahead[d.id + ':k'] !== k) { APP_STATE.ahead[d.id + ':k'] = k; APP_STATE.ahead[d.id] = d.ahead || null; window.APP_AHEAD = APP_STATE.ahead; localDeepDraw(); } }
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
  } catch (e) {
    console.error('deep analysis', e);
    // three checks in a row with no answer (12 s): say so, instead of a progress bar that just stops moving
    if (++APP_STATE.lost === 3) localDeepDraw();
  } finally { deepBusy = false; }
}
function appBad(id, why) { if (APP_STATE.bad[id] === why) return; APP_STATE.bad[id] = why; localDeepDraw(); }
setInterval(pollDeep, 4000); pollDeep();

// what the app is measuring by itself while Claude is not there yet
function aheadLine(a) {
  const n = a.total ? ' (' + Math.min(a.done, a.total) + ' of ' + a.total + ')' : '';
  const t = a.state === 'running' ? 'Meanwhile, this app is already working: ' + a.stage.charAt(0).toLowerCase() + a.stage.slice(1) + n + '\u2026'
    : a.state === 'ready' ? 'Everything is measured. Claude only has to choose the upgrades and write them up.'
      : 'This app could not measure the build by itself, so Claude will do that part, which takes longer.' + (a.error ? ' ' + a.error.split('\n')[0] : '');
  const p = make('p', a.state === 'ready' ? 'pg-good' : 'pg-note', t); if (a.error) p.title = a.error; return p;
}
// why the deep analysis stopped (app/why.go): what happened and what to do about it, then the details, a line each. One saved before 3 Jan 2027 is a single line
let failOpen = '';   // the text whose details are open: the box is drawn again every few seconds
function failBox(why) {
  const [head, ...more] = String(why).split('\n').map((x) => x.trim()).filter(Boolean), old = !more.length && !/[.!?]$/.test(head);
  const p = make('p', 'pg-bad', 'The deep analysis stopped before it was done. ' + (old ? 'Run it again; if it stops again, have Claude do it.' : head)); p.setAttribute('role', 'alert');
  const list = old ? [head] : more; if (!list.length) return [p];
  const d = make('details'); d.open = failOpen === why; const sum = make('summary', null, 'What went wrong'); sum.addEventListener('click', () => { failOpen = d.open ? '' : why; });   // on the press, not on toggle: that comes after the press has had the box drawn again
  d.append(sum, ...list.map((x) => make('p', 'pg-note', x)));
  return [p, d];
}
const workName = () => String((APP_STATE.setup || {}).work || '').split(/[\\/]/).pop() || 'Exile Desk';   // someone who had the app under its old name still has that folder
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
  if (D && D.step === 'basic') { box.append(make('p', 'pg-note', 'Reading the build\u2026')); return box; }
  const lostNow = APP_STATE.lost >= 3 && (st === 'running' || st === 'requested');
  if (lostNow) { const p = make('p', 'pg-bad', 'This window has lost touch with the app, so progress here has stopped updating. The analysis may still be running. Close the app and open it again to see where it is.'); p.setAttribute('role', 'alert'); box.append(p); }
  const failWhy = APP_STATE.failed[id] || (st !== 'running' && st !== 'requested' && typeof (row.analysis || {}).last_error === 'string' ? row.analysis.last_error : '');
  if (failWhy) box.append(...failBox(failWhy));
  if (APP_STATE.bad[id]) box.append(make('p', 'pg-bad', APP_STATE.bad[id] + ' Ask Claude, in the same chat, to check result.json and write it again. It loads here when it is fixed.'));
  const ah = APP_STATE.ahead[id], app = (row.analysis || {}).run_by === 'app';
  if (st === 'running' && app) {
    btns.append(btn('Stop', () => appDeepStop(id, row))); box.append(btns, msg);
    return box;
  }
  if (st === 'running') {
    if (ah && ah.state === 'running') box.append(aheadLine(ah));
    box.append(make('p', 'pg-note', 'Claude is running the deep analysis. The result loads here by itself; you can close this window and come back. If Claude asks to allow a step, it waits until you do.'));
    return box;
  }
  if (st === 'requested') {
    box.append(make('h3', 'pg-h3', 'Now press Send in Claude'));
    const ol = make('ol', 'lc-steps');
    ['Claude has opened with the message written. If it asks about the \u201c' + workName() + '\u201d folder, allow it.', 'Press Send, and allow the steps Claude asks about.', 'Keep an eye on that chat for the first few minutes: it pauses until you allow a step. Progress and the result show here by themselves.'].forEach((t) => ol.append(make('li', null, t)));
    box.append(ol);
    if (ah) box.append(aheadLine(ah));
    btns.append(btn('Open Claude again', () => appApi('deep/open', { id, name: row.name || '' })));
    const s = APP_STATE.sent[id];
    if (s) btns.append(btn('Copy the message', async () => { await navigator.clipboard.writeText(s.message); msg.textContent = 'Copied. In the Claude desktop app, start a Code session in the folder ' + s.folder + ' and paste it.'; }));
    if (s && !s.opened) msg.textContent = 'Claude did not open. Is the Claude desktop app installed?';
    box.append(btns, msg);
    return box;
  }
  if (D && D.step === 'error') box.append(make('p', 'pg-bad', 'The quick result did not finish: ' + D.err));
  else if (D && D.kept) box.append(make('p', 'pg-note', 'This build has not changed since its deep analysis, so that analysis stays. Run it again for fresh prices or a new budget.'));
  else if (D) box.append(make('p', 'pg-good', 'This is the quick result: the numbers in your build code, what is broken, and upgrades picked by rules.'));
  const chosen = (row.analysis || {}).by === 'app' && !(row.analysis || {}).basic;
  const S = APP_STATE.setup, need = S ? [!S.git && 'Git', !S.uv && 'uv'].filter(Boolean) : [];
  box.append(make('h3', 'pg-h3', 'Deep analysis'));
  box.append(make('p', 'pg-sub', chosen
    ? 'This app chose these upgrades by measuring them. Claude can go over them: it reads how the build plays, compares it with top players, looks at charms and flasks, and rewrites the plan where it disagrees.'
    : 'This app tries gear, uniques, support gems and passives on your build in Path of Building, keeps what gains within your budget and stacks the best into a plan. It takes about 5 to 10 minutes and uses no Claude. Claude can go over the result afterwards.'));
  const own = btn(chosen ? 'Run it again' : 'Run the deep analysis', () => appDeepStart(id, 'app'), !chosen);
  const cl = btn(chosen ? 'Have Claude go over it' : 'Have Claude do it instead', () => appDeepStart(id, 'claude'), chosen);
  cl.title = 'Opens the Claude desktop app with the request written. It takes longer and uses your own Claude plan.';
  btns.append(...(chosen ? [cl, own] : [own, cl]));
  box.append(btns, msg);
  // What stops it from running is said next to a button that goes to the fix; the run button waits until it can work.
  const noBud = !noTrade() && (!((dash.data('budget').data || [])[0] || {}).div);
  const fixRow = (text, label, sel, focus) => {
    const r = make('div', 'lc-fix'); const b = make('button', 'pg-btn', label); b.type = 'button';
    b.addEventListener('click', () => {
      showView('settings');
      setTimeout(() => { const s = document.querySelector(sel); if (!s) return; if (s.tagName === 'DETAILS') s.open = true; s.scrollIntoView({ block: 'start' }); const f = focus && document.querySelector(focus); if (f) f.focus({ preventScroll: true }); }, 60);
    });
    r.append(make('p', 'pg-note', text), b); return r;
  };
  if (noBud) box.append(fixRow('Set your divine budget first: the analysis only suggests what you can afford.', 'Set budget', '#sec-trade', '#bud-in'));
  if (need.length) box.append(fixRow('This needs ' + need.join(' and ') + ' on this PC. The Setup checklist installs ' + (need.length > 1 ? 'them.' : 'it.'), 'Open Setup checklist', '#sec-setup'));
  if (noBud || need.length) { own.disabled = true; own.title = noBud ? 'Set your divine budget first' : 'Install ' + need.join(' and ') + ' first'; }
  if (!need.length && S && S.tools && S.tools.state !== 'ready') box.append(make('p', 'pg-note', S.tools.state === 'running' ? 'The analysis tools are still downloading.' : 'First time? The analysis tools download first, which adds a few minutes.'));
  return box;
}
dash.draw('lc_deep', (el) => {
  el.replaceChildren();
  const top = document.getElementById('an-progress'); const id = activeChar(), r = (dash.data('uploads').data || []).find((x) => x.id === id), run = !!(r && r.analysis && r.analysis.status === 'running');   // Stop stands under what is running; anything that asks something of you stands above it
  if (top && (run ? top.nextElementSibling : el.nextElementSibling) !== (run ? el : top)) { if (run) top.after(el); else top.before(el); }
  if (!id) return;
  const V = document.querySelector('#view-char'); if (V) V.classList.toggle('is-sample', !!(r && r.sample));
  if (r && r.sample) { el.append(sampleBar()); return; }
  const A = r && r.analysis, mine = LOCAL_STATE.deep && LOCAL_STATE.deep.id === id;
  const busy = A && (A.status === 'requested' || A.status === 'running');
  const own = A && A.by === 'app';
  const failed = APP_STATE.failed[id] || (A && typeof A.last_error === 'string' && A.last_error);
  if (!mine && !busy && !(A && A.basic) && !own && !APP_STATE.bad[id] && !failed) return;
  if (mine || busy || APP_STATE.bad[id] || failed) { el.append(deepBox(id)); return; }
  if (own && !A.basic && V) V.append(el);   // what stands behind the plan comes after it on every width; anything that needs you goes back on top (below)
  const d = make('details', 'nj-panel lc-deepmini');
  d.append(make('summary', null, own && !A.basic ? 'Chosen by this app\u2019s own rules. Want a second opinion?' : 'Quick result. Want measured upgrades? Run the deep analysis'), deepBox(id));
  el.append(d);
  if (own && !A.basic && A.detail) el.append(wtBox(id, A));
});

/* ---------- Check the weights: the whole choosing again with each of our own weights moved (claude-kit/scripts/reweigh.py) ----------
   Every analysis says which steps lean on the weights, from what it measured. This is the whole run that finding points to. The
   result is saved with the character as analysis.detail.weights, so it goes when the next analysis replaces the plan. */
let wtOpen = false, wtBusy = false;
async function wtPoll(force) {
  const id = activeChar(); if (!id || wtBusy) return;
  const was = APP_STATE.wt[id]; if (was && was.state !== 'running' && !force) return;
  wtBusy = true;
  try {
    const w = await appApi('weights?id=' + encodeURIComponent(id));
    if (w.state === 'ready' && w.result) {   // kept with the character, then cleared in the app's folder
      const doc = await lcCharDoc(id);
      if (doc && doc.analysis && doc.analysis.detail) { await setAnalysis(id, { detail: { weights: Object.assign({}, w.result, { of: doc.analysis.done_at || '' }) } }); toast('Weights checked: ' + wtHead(w.result)); window.appSaw('weights', { id }); }
      await appApi('weights', { id, stop: true }); w.state = 'none'; delete w.result;
    }
    if (JSON.stringify(was) !== JSON.stringify(w)) { APP_STATE.wt[id] = w; dash.draw('lc_deep'); }
  } catch (e) { console.error('weights', e); } finally { wtBusy = false; }
}
setInterval(wtPoll, 4000);
function wtHead(W) { return W.steps ? (W.firm === W.steps ? (W.steps === 1 ? 'the one step holds' : 'all ' + W.steps + ' steps hold') : W.firm + ' of ' + W.steps + ' steps hold') + ' whatever the weight' : 'the plan has no steps'; }
function wtBox(id, A) {
  const st = APP_STATE.wt[id]; if (!st) wtPoll(true);
  const W = A.detail.weights && A.detail.weights.runs && (A.detail.weights.of || '') === (A.done_at || '') ? A.detail.weights : null;
  const run = st && st.state === 'running', d = make('details', 'nj-panel lc-deepmini wt'); d.open = wtOpen || run; d.addEventListener('toggle', () => { wtOpen = d.open; });
  const n = run && st.total ? ' ' + Math.min(st.done + 1, st.total) + ' of ' + st.total : '';
  d.append(make('summary', null, run ? 'Checking the weights\u2026' + n : W ? 'Weights checked: ' + wtHead(W) : 'How much of this plan rests on this app\u2019s own weights? Check them'));
  const box = make('div', 'lc-deep'), msg = make('p', 'pg-note'); msg.setAttribute('aria-live', 'polite');
  const btn = (label, fn) => {
    const b = make('button', 'pg-btn', label); b.type = 'button';
    b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { msg.textContent = 'That did not work: ' + ((e && e.message) || 'unknown error'); b.disabled = false; } });
    return b;
  };
  const btns = make('div', 'pg-btns');
  if (run) {
    box.append(make('p', 'pg-note', 'Choosing the plan again' + (st.stage ? ': ' + st.stage.charAt(0).toLowerCase() + st.stage.slice(1) : '') + '\u2026 Your plan stays as it is. Leave this PC on.'));
    btns.append(btn('Stop', async () => { await appApi('weights', { id, stop: true }); APP_STATE.wt[id] = null; await wtPoll(true); }));
    box.append(btns, msg); d.append(box); return d;
  }
  if (W) {
    const names = (L) => L.map((o) => o.name).join('; ');
    const lean = (W.plan || []).filter((o) => o.out && o.out.length);
    if (lean.length) box.append(make('p', 'pg-note', (lean.length === 1 ? 'The step that leans on a weight: ' : 'The ' + lean.length + ' steps that lean on a weight: ') + names(lean) + '.'));
    if (!W.same) box.append(make('p', 'pg-note', 'Prices or top builds have moved since this analysis, so today\u2019s weights already choose a little differently. The comparison below is against that.'));
    const ul = make('ul', 'wt-l');
    W.runs.forEach((r) => {
      const li = make('li', 'wt-r'), same = !r.out.length && !r.in.length;
      li.append(make('span', 'wt-n', r.label), make('span', 'wt-v' + (same ? '' : ' moved'), same ? (r.order ? 'Same steps, another order' : 'Nothing moves') : r.stay + ' of ' + W.steps + ' stay'));
      if (r.out.length) li.append(make('span', 'wt-d', 'Out: ' + names(r.out)));
      if (r.in.length) li.append(make('span', 'wt-d', 'In: ' + names(r.in)));
      ul.append(li);
    });
    box.append(ul, make('p', 'pg-note', 'Each line is the whole plan chosen again with one weight moved, so other weights also looked for other things. The share of a boss fight a condition has to be held (90%) is not tried here: the findings say when one sits close to it.'));
  } else {
    box.append(make('p', 'pg-sub', 'The plan ranks upgrades by boss DPS plus defence, movement speed and clear, at weights this app chose. This chooses the whole plan again with each weight at half and at double, and with defence judged two other ways, and shows which steps hold. It takes a few minutes, longer on a big build or an analysis that is some days old. Your plan stays as it is.'));
    if (st && st.state === 'failed') { const p = make('p', 'pg-bad', 'The check stopped before it was done. ' + (st.error || 'Try again; if it stops again, run the deep analysis again first.')); box.append(p); }
  }
  const go = btn(W ? 'Check again' : 'Check the weights', async () => { wtOpen = true; await appApi('weights', { id }); APP_STATE.wt[id] = { state: 'running', done: 0, total: 0, stage: '' }; dash.draw('lc_deep'); });
  if (st && st.can === false) { go.disabled = true; if (!W) box.append(make('p', 'pg-note', 'Run the deep analysis again first: this one was made before the app kept what the check needs.')); }
  btns.append(go); box.append(btns, msg); d.append(box);
  return d;
}

/* ---------- Found a drop? The item measured whole in Path of Building (claude-kit/scripts/measure_item.py) ----------
   live.js calls itemMeasured() each time it draws a pasted item and shows its own sum until this has the answer. One item at a time:
   a new paste stops the one before it. Answers are kept while the page is open, for the analysis they were measured on. */
const IT = { got: new Map(), want: '', wait: 0 };
const itHash = (t) => { let h = 5381, g = 52711; for (let i = 0; i < t.length; i++) { h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; g = ((g * 31) + t.charCodeAt(i)) >>> 0; } return h.toString(36) + g.toString(36); };
window.itemMeasured = (text, slots) => {
  const id = activeChar(); if (!id) return null;
  const a = aqA(), k = itHash([id, a.done_at || '', slots.join('|'), text].join('\n')), g = IT.got.get(k); if (g) return g;
  if (a.basic || !a.detail) return { state: 'cannot' };
  const was = IT.got.get(IT.want); if (was && was.state === 'running') IT.got.delete(IT.want);   // given up for this one: asked again if it is drawn again
  const st = { state: 'running' }; IT.got.set(k, st); IT.want = k; clearTimeout(IT.wait);
  IT.wait = setTimeout(() => itRun(id, k, st, text, slots), 500);   // someone may still be typing
  return st;
};
async function itRun(id, k, st, text, slots) {
  try {
    const c = await appApi('item?id=' + encodeURIComponent(id)); if (!c.can) st.state = 'cannot';
    else {
      await appApi('item', { id, key: k, text, slots }); const t0 = Date.now();
      while (IT.want === k && st.state === 'running') {
        await new Promise((r) => setTimeout(r, 700)); const w = await appApi('item?id=' + encodeURIComponent(id));
        if (w.key === k && w.state === 'ready') { st.slots = w.slots; st.state = 'ready'; } else if (w.key === k && w.state === 'failed' || Date.now() - t0 > 200000) { st.state = 'failed'; if (w.error) console.error('item', w.error); }
      }
    }
  } catch (e) { console.error('item', e); st.state = 'failed'; }
  if (IT.got.get(k) === st && st.state !== 'running' && window.itemAgain) window.itemAgain(text);
}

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
  row(true, 'This dashboard', 'The quick result needs nothing else.' + (S ? ' Characters are saved in ' + S.characters + '.' : ''));
  if (!S) return;
  box.append(make('p', 'nj-sethelp', 'For the deep analysis, install Git and uv, once each:'));
  row(S.claude, 'Claude desktop app (optional)', S.claude ? 'Installed. It can go over an analysis for you, with your own account.' : 'Not found, which is fine: the app does the deep analysis by itself. With it, your own Claude can go over the result.', 'Get it', () => appOpen('https://claude.ai/download'));
  if (POB.found) { const l = make('label', 'pob-auto'), i = make('input'); i.type = 'checkbox'; i.checked = pobAuto(); i.addEventListener('change', () => { localStorage.setItem('poe2app.pobauto', i.checked ? '1' : ''); dash.draw('pob_note'); }); l.append(i, make('span', null, 'Update a character by itself when I save its build in Path of Building')); box.append(l); }
  if (POB.found !== null) row(POB.found, 'Path of Building', POB.found ? 'Found, with ' + POB.total + (POB.total === 1 ? ' saved build' : ' saved builds') + ' in ' + POB.folder + '. Pick one when you add or update a character. This app only reads that folder.' : 'Not found on this PC, which is fine: paste codes instead. The analysis downloads its own copy.');
  row(S.git, 'Git', S.git ? 'Installed.' : 'Not found. It downloads Path of Building and poe2brain. If Claude is open, restart it afterwards.', 'Install Git', () => appApi('install', { tool: 'git' }));
  row(S.uv, 'uv', S.uv ? 'Installed.' : 'Not found. It installs Python for the analysis. If Claude is open, restart it afterwards.', 'Install uv', () => appApi('install', { tool: 'uv' }));
  if (S.git && S.uv && S.tools) {
    const T = S.tools, on = T.state === 'running';
    row(T.state === 'ready', 'Analysis tools', T.state === 'ready' ? 'Ready: Path of Building and poe2brain are on this PC. They keep themselves up to date.' : on ? 'Downloading Path of Building and poe2brain. You can carry on; this takes a few minutes.'
      : (T.state === 'failed' ? 'That did not finish: ' + (T.error || 'unknown error') + '. ' : '') + 'Path of Building and poe2brain, about 600 MB on disk. Get them now and the first analysis starts faster; otherwise they download with it.', on ? null : T.state === 'failed' ? 'Try again' : 'Get ready', async () => { await appApi('ready', {}); setTimeout(readSetup, 1500); });
    if (on && !toolsTimer) toolsTimer = setTimeout(() => { toolsTimer = 0; readSetup(); }, 5000);
  }
});

/* ---------- the player's Path of Building saves (app/pob.go): pick one instead of copying a code ---------- */
const POB = { found: null, folder: '', builds: [], all: {}, q: {}, pick: null, busy: '', err: {}, note: {} };
async function readPob() {
  let r; try { r = await appApi('pob'); } catch (e) { return; }
  const key = JSON.stringify([r.folder, r.builds]); if (key === POB.key) return;
  Object.assign(POB, { key, found: r.found, folder: r.folder || '', builds: r.builds || [], total: r.total || 0 });
  pobDraw(); dash.draw('setup_list'); pobWatch();
}
const pobGet = (file) => appApi('pob/build?file=' + encodeURIComponent(file));
const pobSub = (b) => [b.level ? 'Level ' + b.level : '', b.class || '', b.file.includes('/') ? b.file.slice(0, b.file.lastIndexOf('/')) : '', 'saved ' + ageText(b.at)].filter(Boolean).join(' \u00b7 ');
// what matters in a save: PoB also rewrites its own stats, open tab and notes, which are not a change to the build
function pobCore(xml) { return fnv(String(xml).replace(/<PlayerStat\b[^>]*\/>|<FullDPSSkill\b[^>]*\/>|<TreeView\b[^>]*\/>|<Import\b[^>]*\/>|<Notes>[\s\S]*?<\/Notes>|<NotesHTML>[\s\S]*?<\/NotesHTML>/g, '').replace(/ viewMode="[^"]*"/g, '').replace(/\s+/g, ' ').trim()); }
function pobList(where, current, choose) {
  const box = make('div', 'pob-box');
  if (!POB.found || !POB.builds.length) return box;
  box.append(make('b', 'pob-h', 'Your Path of Building saves'));
  const q = (POB.q[where] || '').toLowerCase();
  if (POB.builds.length > 6) {
    const i = make('input', 'nj-input pob-q'); i.type = 'search'; i.placeholder = 'Find a build'; i.value = POB.q[where] || ''; i.setAttribute('aria-label', 'Find a saved build');
    i.addEventListener('input', () => { POB.q[where] = i.value; pobDraw(); const n = document.querySelector('[data-pob="' + where + '"] .pob-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
    box.append(i);
  }
  const hit = POB.builds.filter((b) => !q || (b.file + ' ' + (b.class || '')).toLowerCase().includes(q)), show = POB.all[where] || q ? hit : hit.slice(0, 5);
  const ul = make('div', 'pob-list');
  show.forEach((b) => {
    const r = make('button', 'pob-row' + (b.file === current ? ' on' : '')); r.type = 'button'; r.disabled = !!POB.busy;
    r.append(make('b', null, b.name), make('span', null, (POB.busy === b.file ? 'Reading\u2026' : pobSub(b)) + (b.file === current ? ' \u00b7 this character' : '')));
    r.addEventListener('click', () => choose(b)); ul.append(r);
  });
  if (!hit.length) ul.append(make('p', 'pg-note', 'No saved build matches that.'));
  box.append(ul);
  if (hit.length > show.length) { const m = make('button', 'pg-btn', 'Show all ' + hit.length); m.type = 'button'; m.addEventListener('click', () => { POB.all[where] = true; pobDraw(); }); box.append(m); }
  const e = make('p', POB.err[where] ? 'pg-bad' : 'pg-note', POB.err[where] || 'Read from the file as you last saved it. If your gear has changed in game, import the character again in Path of Building and save first.');
  e.setAttribute('aria-live', 'polite'); box.append(e);
  return box;
}
async function pobTake(where, b, use) {
  POB.busy = b.file; POB.err[where] = ''; pobDraw();
  try { await use((await pobGet(b.file)).xml); } catch (e) { POB.err[where] = (e && e.message) || 'That build could not be read.'; }
  POB.busy = ''; pobDraw();
}
async function pobAdd(b) {
  await pobTake('add', b, async (xml) => {
    await upRead(xml);
    if (UP.step !== 2) return;            // upRead shows why
    POB.pick = { file: b.file, code: UP.code };
    const nm = upEl('up-name'); if (nm && !/^unnamed build/i.test(b.name)) nm.value = b.name.slice(0, 60);
  });
}
async function pobUpdate(b) {
  const M = metaRow(); if (!M || M.id === 'main') return;
  await pobTake('code', b, async (xml) => {
    const db = await claude.use('db'); await db.doc(CHAR_PATH + M.id).update({ pob_file: b.file });
    delete POB.note[M.id];
    const t = document.querySelector('#code-in'), s = document.querySelector('#code-save'); if (!t || !s) throw new Error('This page is still loading. Try again.');
    t.value = xml; s.click();             // the normal Save and analyse, with the file's text in place of a pasted code
  });
}
function pobDraw() {
  const cur = (rowsOf('uploads') || []).find((x) => x.id === activeChar()) || {};
  document.querySelectorAll('[data-pob="add"]').forEach((e) => e.replaceChildren(pobList('add', '', pobAdd)));
  document.querySelectorAll('[data-pob="code"]').forEach((e) => e.replaceChildren(pobList('code', cur.pob_file || '', pobUpdate)));
  const has = !!(POB.found && POB.builds.length);
  document.querySelectorAll('.pob-or').forEach((e) => { e.hidden = !has; });
  document.querySelectorAll('.pob-paste').forEach((e) => { e.classList.toggle('only', !has); if (!has) e.open = true; else if (!e.dataset.set) { e.dataset.set = '1'; e.open = false; } });
}
// a character that came from a file: offer the file again once it is saved with real changes
async function pobWatch() {
  if (POB.watching) return; POB.watching = true;
  try {
    for (const c of rowsOf('uploads') || []) {
      const b = c.pob_file && POB.builds.find((x) => x.file === c.pob_file), had = Date.parse(c.code_at || c.added_at || 0) || 0;
      const n = POB.note[c.id];
      if (!b || Date.parse(b.at) <= had) { delete POB.note[c.id]; continue; }
      if (n && n.at === b.at && n.code === c.code) continue;
      let changed = false; try { changed = pobCore((await pobGet(b.file)).xml) !== pobCore(await decodeBuild(c.code)); } catch (e) { continue; }
      POB.note[c.id] = { at: b.at, code: c.code, changed, b };
    }
  } finally { POB.watching = false; }
  dash.draw('pob_note');
}
const pobAuto = () => localStorage.getItem('poe2app.pobauto') === '1';
dash.draw('pob_note', (el) => {
  el.replaceChildren(); const id = activeChar(), n = id && POB.note[id];
  const row = id && (rowsOf('uploads') || []).find((x) => x.id === id), st = row && (row.analysis || {}).status;
  if (!n || !n.changed || POB.hidden === id + n.at || st === 'running' || st === 'requested') return;
  // by itself: only while the page shows a basic check. A deep analysis is worth more than being up to date, so that one still asks.
  const basic = !!(row && row.analysis && row.analysis.basic);
  if (pobAuto() && basic && !POB.busy) { if (POB.did !== id + n.at) { POB.did = id + n.at; pobUpdate(n.b).then(() => { POB.said = n.b.name; dash.draw('pob_note'); }); } return; }
  const p = make('div', 'nj-panel pob-note'); p.append(make('span', null, 'You saved \u201c' + n.b.name + '\u201d in Path of Building ' + ageText(n.at) + ', and it has changed.'));
  const go = make('button', 'pg-btn nj-analyse', 'Update and analyse'), no = make('button', 'pg-btn', 'Not now'); go.type = no.type = 'button';
  go.addEventListener('click', () => { go.disabled = true; pobUpdate(n.b).then(() => dash.draw('pob_note')); });
  no.addEventListener('click', () => { POB.hidden = id + n.at; dash.draw('pob_note'); });
  p.append(go, no);
  const l = make('label', 'pob-auto'), i = make('input'); i.type = 'checkbox'; i.checked = pobAuto(); l.append(i, make('span', null, basic ? 'Always do this when I save' : 'Always do this when I save (characters with a deep analysis still ask)'));
  i.addEventListener('change', () => { localStorage.setItem('poe2app.pobauto', i.checked ? '1' : ''); dash.draw('pob_note'); });
  p.append(l); el.append(p);
});
{ // places on the page
  const slot = (w) => { const d = make('div'); d.dataset.pob = w; return d; }, or = (t) => { const p = make('p', 'ob-or pob-or'); p.hidden = true; p.append(make('span', null, t)); return p; };
  const pane = document.querySelector('[data-obpane="1"]');
  if (pane) {                             // with saves to pick from, pasting folds away; without, it is all there is
    const d = make('details', 'pob-paste'), msg = pane.querySelector('[data-draw="up_msg"]'); d.open = true;
    d.append(make('summary', null, 'Paste a code or choose a file instead'), ...[...pane.childNodes].filter((n) => n !== msg));
    pane.append(slot('add')); if (msg) pane.append(msg); pane.append(d);
  }
  const t = document.querySelector('#code-in'); if (t) t.before(slot('code'), or('or paste a code'));
}
document.querySelectorAll('#up-save').forEach((b) => b.addEventListener('click', async () => {
  const k = POB.pick; if (!k || k.code !== UP.code) return;
  for (let i = 0; i < 100 && !(UP.step === 3 && UP.id); i++) { await new Promise((r) => setTimeout(r, 100)); if (UP.saveErr) return; }
  if (UP.step === 3 && UP.id) { const db = await claude.use('db'); await db.doc(CHAR_PATH + UP.id).update({ pob_file: k.file }); POB.pick = null; }
}, true));
// read Path of Building whenever the add panel opens (the Add card, a shortcut) or Update code is pressed
const pobRead = () => { POB.err = {}; readPob(); pobDraw(); };
document.addEventListener('nj:add-open', pobRead);
document.querySelectorAll('#code-open').forEach((b) => b.addEventListener('click', pobRead));
let pobChars = ''; dash.onData(() => { const k = activeChar() + JSON.stringify((rowsOf('uploads') || []).map((x) => [x.id, x.pob_file, x.code_at])); if (k !== pobChars) { pobChars = k; pobDraw(); pobWatch(); } });
readPob(); window.addEventListener('focus', readPob); setInterval(() => { if (!document.hidden) readPob(); }, 15000);

/* ---------- items copied in game (app/clip.go): judged at once, with the answer over the game ---------- */
const CLIP = { on: false, last: -1, over: true, mine: true, big: false, stay: 0, key: '', run: 0, say: '', sent: Promise.resolve() };
try { Object.assign(CLIP, JSON.parse(localStorage.getItem('poe2app.clip') || '{}'), { last: -1, run: 0, say: '', sent: Promise.resolve() }); } catch (e) { /* the defaults */ }
const clipKeep = () => localStorage.setItem('poe2app.clip', JSON.stringify({ on: CLIP.on, over: CLIP.over, mine: CLIP.mine, big: CLIP.big, stay: CLIP.stay, key: CLIP.key }));
const craftHost = () => document.querySelector('#craft .cr');
async function clipSet(on) {
  CLIP.on = on; clipKeep();
  const run = ++CLIP.run; if (on) window.dash.wake('craft_app');
  try { CLIP.last = (await appApi('clip', { on, key: CLIP.over ? CLIP.key : '' })).last; } catch (e) { CLIP.on = false; CLIP.say = 'That could not be switched on: ' + e.message; }
  clipDraw(); gameDraw(); if (CLIP.on) clipLoop(run);
}
/* Is the drop better than what your own character wears? One line under craft or vendor, and only when it is worth a look. The page's own sum says so at once
   and is called an estimate; the whole item is measured in Path of Building when that is close to a gain or over it, about 10 seconds later. */
const YOURS = { worth: 2, catch: 10, near: -3, ehp: 0.6, move: 0.3 };   // our own choice: percent of boss DPS, with 1% EHP and 1% movement speed counted as in the plan (knobs.py, FOCUS both)
/** The character drops are held against: the one that is open, else the one opened last, else the first. Only an analysed one, never the sample. While a
    character without that is on the screen there is none: its place is not taken by another behind the player's back. */
function yoursChar() {
  const r = yoursList(), a = activeChar(), o = r.find((c) => c.id === a); return o || (a && VIEW === 'char' ? null : r.find((c) => c.id === lastChar()) || r[0] || null);
}
const yoursList = () => (rowsOf('roster') || []).filter((c) => !c.sample && c.has_detail && !c.basic);
function yoursSay(text, est) {
  const H = aqHold(text, est); if (H.no || /^Unidentified\s*$/mi.test(text)) return null;
  const x = H.R[0], I = H.I, X = x.X; if (I.wpn && X.cur.type && I.type !== X.cur.type) return null;   // another kind of weapon: your skills and passives may not work with it
  const d = (x.q[0] - 1) * 100, h = (x.q[1] - 1) * 100, mv = X.info['movement speed'] || 0, k = { glass: 0.5, tank: 2 }[safetyKey()] || 1, s = d + YOURS.ehp * k * h + YOURS.move * mv, but = x.warn.slice();
  // what it asks for: the level always, attributes only when Path of Building has not looked
  const lv = Number((/^Requires:?.*?\bLevel:?\s*(\d+)/mi.exec(text) || /^Level:\s*(\d+)/mi.exec(text) || [])[1]) || 0, me = Number((yoursChar() || {}).level) || 0; if (me && lv > me) but.push('You can wear it from level ' + lv);
  if (!H.whole) {
    const req = (/^Requires:.*$/mi.exec(text) || [''])[0], ck = rowsOf('c_checks') || [];
    [['Str', 'Strength'], ['Dex', 'Dexterity'], ['Int', 'Intelligence']].forEach(([a, n]) => { const w = Number((new RegExp('(\\d+)(?: \\([^)]*\\))? ' + a + '\\b').exec(req) || new RegExp('^' + a + ': (\\d+)', 'm').exec(text) || [])[1]) || 0, c = ck.find((y) => y.check === n); if (w && c && c.value + (X.D[a.toLowerCase()] || 0) < w) but.push('It needs ' + w + ' ' + n); });
    if (X.lost.length) but.push('You\u2019d lose, not counted: ' + X.lost[0]);
  }
  const up = s >= (but.length ? YOURS.catch : YOURS.worth), loss = mv < 0 || (d < -0.5 && h < -4 * d) || (h < -0.5 && d < -4 * h),   // a little of one for a lot of the other is no trade-off: as in aqItem
    many = yoursList().length > 1, c = yoursChar();
  const than = (many && c ? c.name.slice(0, 20) + '\u2019s ' : 'your ') + x.s, pc = (v, w) => (Math.abs(v) >= 0.05 ? signPct(v) + ' ' + w : ''), fig = [pc(d, 'boss DPS'), pc(h, 'EHP'), mv ? signPct(mv).replace('.0', '') + ' movement speed' : ''].filter(Boolean).join(', ') || 'No measured change';
  return { up, s, H, than, fig, yours: but.length ? 'Stronger than ' + than + ', with a catch' : loss ? 'A trade-off with ' + than : (H.whole ? 'Better than ' : 'May be better than ') + than, tone: but.length || loss ? 'warn' : 'good', but };
}
async function yoursOf(text, still, say) {
  const wait = async (ok, ms) => { for (const t0 = Date.now(); !ok(); await new Promise((r) => setTimeout(r, 60))) if (!still() || Date.now() - t0 > ms) return false; return still(); };
  if (!(await wait(() => rowsOf('roster'), 8000))) return;
  const c = yoursChar(); if (!c) return;
  if (activeChar() !== c.id) setChar(c.id);   // its figures are only worked out for the character that is open
  if (!(await wait(() => activeChar() === c.id && (metaRow() || {}).id === c.id && rowsOf('c_upgrades') && rowsOf('c_checks'), 8000))) return;
  const line = (a, how) => ({ yours: a.yours, gain: [a.fig].concat(a.but).join('. ') + '. ' + how, tone: a.tone }), e = yoursSay(text, true); if (!e) return;
  const can = window.itemMeasured && e.s > YOURS.near && !e.H.old.length, st = can ? window.itemMeasured(text, e.H.slots) : null, on = !!st && st.state === 'running';
  if (e.up && (!st || st.state !== 'ready')) say(line(e, on ? 'Estimate, measuring it now.' : 'Estimate.'));
  if (!st) return;
  if (on) await wait(() => st.state !== 'running' || activeChar() !== c.id, 90000);
  if (!still() || activeChar() !== c.id) return;
  const m = st.state === 'ready' ? yoursSay(text) : null;
  if (m && m.H.whole && m.up) say(line(m, 'Measured.'));
  else if (e.up && m && m.H.whole) say({ yours: m.s < 0 ? 'Not better than ' + m.than : 'About the same as ' + m.than, gain: [m.fig].concat(m.but).join('. ') + '. Measured.', tone: '' });   // the estimate was too kind
  else if (e.up && on) say(line(e, 'Estimate.'));   // it could not be measured
}
/** The tick that names whose gear it is, or what is missing for it. */
function mineDraw(el) {
  const c = yoursChar(), k = (c ? c.id + c.name : '') + CLIP.mine; if (el.dataset.k === k) return; el.dataset.k = k;
  if (!c) { el.replaceChildren(make('span', 'note', 'Run the deep analysis of a character, and it also says when a drop beats what that one wears.')); return; }
  const l = make('label', 'chk'), i = make('input'); i.type = 'checkbox'; i.checked = CLIP.mine; i.addEventListener('change', () => { CLIP.mine = i.checked; clipKeep(); }); l.append(i, make('span', null, 'Compare it with what ' + c.name + ' wears')); el.replaceChildren(l);
}
async function clipLoop(run) {
  let seq = 0;
  // one item: what to do with it, on the page and over the game. A newer copy takes over, so an answer never comes up for the item before
  const one = async (it) => {
    const n = ++seq, h = craftHost(); if (!h || !h.__crClip) return;
    let v = null, y = null;   // craft or vendor, and the line on your own gear: whichever is there first is shown, and neither waits for the other
    const put = (late) => {
      const m = v.mid ? null : y; CLIP.say = v.title + (v.step ? '. Next: ' + v.step + (v.add ? '. ' + v.add : '') + (v.odds ? '. ' + v.odds : '') : '') + (m ? '. ' + m.yours + ': ' + m.gain : ''); clipDraw();
      if (CLIP.over && !document.hasFocus()) { const t = Object.assign({}, v, m, { late, big: CLIP.big, stay: CLIP.stay }); CLIP.sent = CLIP.sent.then(async () => { if (n === seq) { await appApi('toast', t); window.appSaw('toast', { text: it.text, t }); } }).catch(() => {}); }   // in order: pictures can hold one up
    };
    const show = (x) => { if (n !== seq || !x) return; v = x; put(false); };
    if (CLIP.mine) yoursOf(it.text, () => n === seq, (x) => { y = x; if (v && !v.mid) put(true); }).catch((e) => console.error('copied item, your gear', e));
    try { if (h.__crChars) h.__crChars(); const x = await h.__crClip(it.text, show); show(x); if (x && n === seq) window.appSaw('same', { text: it.text, v: x }); } catch (e) { console.error('copied item', e); }
  };
  while (CLIP.on && run === CLIP.run) {
    let r; try { r = await appApi('clip?after=' + CLIP.last); } catch (e) { await new Promise((k) => setTimeout(k, 3000)); continue; }
    if (run !== CLIP.run) return;
    if (!r.on) { try { await appApi('clip', { on: true, key: CLIP.over ? CLIP.key : '' }); } catch (e) { /* next time round */ } }
    CLIP.last = r.last;
    r.items.forEach(one);
  }
}
function clipDraw() {
  const h = craftHost(), top = h && h.querySelector('header.top'); if (h) h.__crWatch = CLIP.on; if (!top) return false;
  let el = h.querySelector('.clipbar');
  if (!el) { el = make('section', 'panel clipbar'); top.after(el); }
  const chk = (label, val, fn) => { const l = make('label', 'chk'), i = make('input'); i.type = 'checkbox'; i.checked = val; i.addEventListener('change', () => fn(i.checked)); l.append(i, make('span', null, label)); return l; };
  const row = make('div', 'row'); row.append(chk('Watch items I copy', CLIP.on, clipSet));
  if (CLIP.on) row.append(chk('Show the answer beside my cursor', CLIP.over, (v) => { CLIP.over = v; clipKeep(); clipSend(); gameDraw(); }));
  if (CLIP.on) { const w = make('span', 'clip-mine'); row.append(w); mineDraw(w); }
  const say = make('p', 'note', CLIP.say || (CLIP.on ? 'Ready. Copy an item in game and it goes in Your item.' : 'Copy an item in game and its answer comes up here. Only item text is looked at.')); say.setAttribute('role', 'status');
  if (CLIP.on && CLIP.say) { const b = make('button', 'btn small quiet', 'See the list'); b.type = 'button'; b.addEventListener('click', () => h.querySelector('#btn-sort').click()); row.append(b); }
  el.replaceChildren(row, say); return true;
}
/* the same switches in Settings, with the rest of the box: its size, how long it stays, and a key that hides it or brings the last answer back (app/clip_windows.go) */
const clipSend = () => { if (CLIP.on) appApi('clip', { on: true, key: CLIP.over ? CLIP.key : '' }).catch(() => {}); };
const gameDraw = () => { try { dash.draw('game_set'); } catch (e) { /* not yet */ } };
let keyAsk = false;
{ const s = document.getElementById('sec-game'); if (s) s.hidden = false; }
dash.draw('game_set', (el) => {
  const row = (t, ctl, note) => { const r = make('div', 'nj-setrow'), a = make('div', 'nj-setinfo'), b = make('div', 'nj-setctl'); a.append(make('span', 'nj-setname', t)); if (note) a.append(note); b.append(ctl); r.append(a, b); el.append(r); };
  const sw = (t, on, fn) => { const l = make('label', 'nj-switch'), i = make('input'); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', () => fn(i.checked)); l.append(i, make('span', 'nj-slider'), make('span', 'nj-switchtxt', t)); return l; };
  const seg = (t, L, at, fn) => { const g = make('div', 'nj-fswitch'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', t); L.forEach(([v, n]) => { const b = make('button', 'nj-fsw' + (v === at ? ' on' : ''), n); b.type = 'button'; b.setAttribute('aria-pressed', String(v === at)); b.addEventListener('click', () => { fn(v); clipKeep(); gameDraw(); }); g.append(b); }); return g; };
  el.replaceChildren(); row('Watch what I copy', sw('Watch what I copy', CLIP.on, (v) => clipSet(v)), make('p', 'nj-sethelp', 'Ctrl+C on an item in game.')); if (!CLIP.on) return;
  row('Show the box', sw('Show the box', CLIP.over, (v) => { CLIP.over = v; clipKeep(); clipSend(); clipDraw(); gameDraw(); })); if (!CLIP.over) return;
  const k = make('button', 'kc' + (keyAsk ? ' on' : ''), keyAsk ? 'Press a key' : CLIP.key || 'None'); k.type = 'button'; k.setAttribute('aria-label', 'Box key: ' + (CLIP.key || 'none'));
  const set = (v) => { keyAsk = false; CLIP.key = v; clipKeep(); clipSend(); gameDraw(); };
  k.addEventListener('click', () => { keyAsk = !keyAsk; gameDraw(); const n = el.querySelector('.kc'); if (n) n.focus(); }); k.addEventListener('blur', () => { if (keyAsk) { keyAsk = false; setTimeout(gameDraw, 0); } });
  k.addEventListener('keydown', (e) => {
    if (!keyAsk || ['Control', 'Alt', 'Shift', 'Meta', 'Tab'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { set(CLIP.key); return; } if (e.key === 'Backspace' || e.key === 'Delete') { set(''); return; }
    const m = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2}))$/.exec(e.code); if (!m) return; const b = m[1] || m[2] || m[3], mod = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean); if (!mod.length && !m[3]) return;   // a plain letter is typed in chat
    set(mod.concat(b).join('+'));
  });
  const w = CLIP.key === 'Ctrl+D' ? 'Exiled Exchange 2 uses this.' : CLIP.key === 'Ctrl+C' || CLIP.key === 'Ctrl+Alt+C' ? 'The game copies with this.' : '';
  row('Box key', k, make('p', w ? 'nj-sethelp kc-w' : 'nj-sethelp', w || 'Hides the box, or brings the last answer back.'));
  row('Box size', seg('Box size', [[false, 'Small'], [true, 'Large']], CLIP.big, (v) => { CLIP.big = v; })); row('Stays for', seg('Stays for', [[4000, '4 s'], [8000, '8 s'], [0, 'Until I move']], CLIP.stay, (v) => { CLIP.stay = v; }));
});
if (CLIP.on) setTimeout(() => clipSet(true), 1500);
setInterval(() => { if (!document.querySelector('.cr .clipbar')) clipDraw(); else { const m = document.querySelector('.cr .clip-mine'); if (m) mineDraw(m); } }, 500);   // the crafting page is made when it is first opened

/* ---------- updates ---------- */
function checkUpdate() {
  appApi('update').then((v) => { LOCAL_STATE.update = v; LOCAL_STATE.updateErr = null; })
    .catch((e) => { LOCAL_STATE.update = null; LOCAL_STATE.updateErr = e.message; })
    .finally(() => { ['app_panel', 'lc_update'].forEach((n) => dash.draw(n)); });
}
async function appUpdate() {
  APP_STATE.updating = true; APP_STATE.updateMsg = 'Downloading the update. The app restarts when it is done\u2026';
  ['app_panel', 'lc_update'].forEach((n) => dash.draw(n));
  window.appSaw('updating', { to: (LOCAL_STATE.update || {}).version });
  try { await appApi('update', {}); APP_STATE.updateMsg = 'Updated. Restarting\u2026'; } catch (e) { window.appSaw('updateFailed', { why: e.message }); APP_STATE.updating = false; APP_STATE.updateMsg = 'Not updated: ' + e.message + '.'; }
  ['app_panel', 'lc_update'].forEach((n) => dash.draw(n));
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
dash.draw('app_panel', (el) => {
  el.replaceChildren();
  const p = (t, c) => { const x = make('p', c || 'nj-setnote', t); el.append(x); return x; };
  const U = LOCAL_STATE.update;
  p('This is version ' + LV.version + (LV.date ? ' (' + LV.date + ')' : '') + '.', 'pg-sub');
  if (U && U.newer) { p('Version ' + U.version + ' is out. Your characters stay.', 'pg-good'); el.append(updateBtn()); if (APP_STATE.updateMsg) p(APP_STATE.updateMsg); }
  else if (U) p('You have the latest version.');
  else p(LOCAL_STATE.updateErr ? 'Could not check for updates: ' + LOCAL_STATE.updateErr + '.' : 'Checking for updates\u2026');
  const pr = dash.data('cr_prices');
  if (pr.status === 'ok' && pr.data && pr.data.fetchedAt) p('Item prices: ' + pr.data.league + ', from poe.ninja on ' + new Date(pr.data.fetchedAt).toLocaleDateString('en-NZ') + '.');
  el.append(make('h3', 'pg-h3', 'Backup'));
  p('Characters, crafts and what you typed on Strats are saved on this PC and survive updates. A backup file moves them to another PC, or brings in characters from the older browser version.');
  const row = make('div', 'nj-setctl'), m = p(LOCAL_STATE.backupMsg || ''); m.setAttribute('aria-live', 'polite');
  const b1 = make('button', 'pg-btn', 'Save a backup'), b2 = make('button', 'pg-btn', 'Restore a backup'); b1.type = b2.type = 'button';
  b1.addEventListener('click', async () => {
    localSave('exile-desk-backup-' + new Date().toISOString().slice(0, 10) + '.json', { kind: 'poe2-dashboard-backup', format: 1, version: LV.version, saved_at: new Date().toISOString(), docs: await window.LOCAL_RT.exportAll(), craft: craftKept(), strats: stratsKept() });
    m.textContent = LOCAL_STATE.backupMsg = 'Saved to your Downloads.';
  });
  b2.addEventListener('click', async () => {
    b2.disabled = true; let t; try { t = await importFile(); } catch (e) { t = 'Not restored: ' + ((e && e.message) || 'unknown error'); }
    b2.disabled = false; m.textContent = LOCAL_STATE.backupMsg = t;
  });
  row.append(b1, b2); el.insertBefore(row, m);
});
checkUpdate();

/* ---------- the sample character (28 Dec 2026): an invented build with a finished analysis (data/sample.json, local/tools/make_sample.py), to look
   around before anything is installed. It is saved as the character "sample" when someone opens it and is theirs to remove; nothing analyses it. */
const SAMPLE = 'data/users/me/dashboard/characters/sample';
async function sampleTicks() {   // what was ticked off on it goes with it
  const S = settingsNow(); if (S.chars && S.chars.sample) { const c = Object.assign({}, S.chars); delete c.sample; await quietly(saveSettings({ chars: c })); }
}
async function sampleOpen() {
  const db = await claude.use('db'), has = await db.doc(SAMPLE).get();
  if (!has || !has.data) { const f = await fetch('sample.json'); if (!f.ok) throw new Error('the sample could not be read'); await db.doc(SAMPLE).set(await f.json()); }
  for (let n = 0; n < 30 && !(rowsOf('roster') || []).some((c) => c.id === 'sample'); n++) await new Promise((r) => setTimeout(r, 100));
  openChar('sample');
}
async function sampleGone() {
  const db = await claude.use('db'); rememberChar(null); setChar(null); showView('home'); await db.doc(SAMPLE).delete(); await sampleTicks();
  alertLine('Sample removed.');
}
function sampleBtn(label) {
  const b = make('button', 'pg-btn', label); b.type = 'button';
  b.addEventListener('click', async () => { b.disabled = true; try { await sampleOpen(); } catch (e) { alertLine('That did not work: ' + ((e && e.message) || 'unknown error')); } b.disabled = false; });
  return b;
}
function sampleBar() {
  const w = make('div', 'nj-panel sm-bar'), t = make('div'), a = make('div', 'pg-btns');
  t.append(make('b', null, 'A sample'), ' An invented character, worked out for 40 div.');
  [['Add my character', true, 'co-lb'], ['Remove it', false, 'co-lb']].forEach(([l, add, c]) => { const b = make('button', c, l); b.type = 'button'; b.addEventListener('click', () => { if (add) { rememberChar(null); setChar(null); showView('home'); openAdd(); } else { b.disabled = true; sampleGone().catch((e) => { b.disabled = false; alertLine('Not removed: ' + ((e && e.message) || 'unknown error')); }); } }); a.append(b); });
  w.append(t, a); return w;
}
{ const h = document.querySelector('#tour-open'); if (h) h.after(sampleBtn('Open the sample character')); }

/* ---------- home ---------- */
// the place for it is made here: the live dashboard has no use for it
{ const m = document.querySelector('#home-msg'), w = make('section', 'nj-panel nj-welcome nj-off'); w.id = 'home-welcome'; w.dataset.draw = 'welcome'; if (m) m.before(w); }
dash.draw('welcome', (el) => {
  el.replaceChildren();
  const r = dash.data('uploads');
  const show = r.status === 'ok' && !(Array.isArray(r.data) && r.data.length);   // the sample counts: with it the page has a character to open on
  el.classList.toggle('nj-off', !show);
  if (!show) return;
  // the first start fills the page: the code to paste, and the three other ways in
  const art = make('div', 'fs-a'), b = make('div', 'fs-b'), f = make('form'), t = make('textarea', 'nj-input'), l = make('label', null, 'Path of Building code'), add = make('button', 'nj-btn', 'Add'), row = make('div', 'fs-r'), more = make('div', 'fs-r fs-m'), link = (s, run, c) => { const x = make('button', c || 'lv-link', s); x.type = 'button'; x.addEventListener('click', run); return x; }, smp = sampleBtn('Try the sample'), logo = document.querySelector('.gn-logo svg');
  art.innerHTML = ascArtHTML('Master at Arms', 'Duelist') || ''; if (logo) { const m = logo.cloneNode(true); m.setAttribute('class', 'fs-i'); b.append(m); } smp.className = 'lv-link';
  t.id = 'fs-code'; l.htmlFor = 'fs-code'; t.rows = 3; t.spellcheck = false; t.placeholder = 'Paste the code here'; add.type = 'submit'; f.addEventListener('submit', (e) => { e.preventDefault(); const v = t.value.trim(), c = document.getElementById('up-code'); if (!v) { t.focus(); return; } openAdd(); if (c) c.value = v; const g = document.getElementById('up-read'); if (g) g.click(); });
  t.addEventListener('paste', () => setTimeout(() => { if (t.value.trim().length > 60) f.requestSubmit(); }, 0)); row.append(add, link('Pick a saved build', openAdd), smp); f.append(l, t, row);
  more.append(link('New character', () => window.levelPlans && window.levelPlans.show(null), 'pg-btn'), link('Just crafting', () => showView('craft'))); b.append(make('h1', null, 'Exile Desk'), f, more, make('p', 'pg-note', 'Your characters are saved on this PC only.')); el.append(art, b);
});

/* ---------- a saved file that could not be read: said on Home, as the character would only seem to be gone ---------- */
appApi('damaged').then((d) => {
  const m = document.querySelector('#home-msg'), L = d.files || []; if (!m || !L.length) return;
  const w = make('section', 'nj-panel'), chars = L.filter((x) => /\/characters\//.test(x.path)).map((x) => x.name || 'a character'); w.id = 'home-damaged'; w.setAttribute('role', 'status');
  w.append(make('h2', 'pg-h2', chars.length ? chars.join(', ') + ' could not be read' : 'A saved file could not be read'),
    make('p', 'pg-sub', 'The file is damaged, so it was set aside. Everything else is here. ' + (chars.length ? 'Add the character again from its build code, or restore a backup.' : 'Restore a backup, or set it again in Settings.')),
    make('p', 'pg-note', L.map((x) => x.file).join(', ') + ' in ' + d.dir + '. Move it out of that folder and this goes away.'));
  m.before(w);
}).catch(() => { /* an app without it */ });
