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
let LOCAL = [], setMsg = '', dataMsg = '', dataArm = null;
// ---------- Budget: price cap on trade links, and the best-buys table
const DEFAULT_BUDGET = 6;
let budMsg = '';
function savedBudget() {
  const r = rowsOf('budget');
  const v = r && r[0] ? Number(r[0].div) : 0;
  return v > 0 ? v : 0;
}
function budgetDiv() { return savedBudget() || DEFAULT_BUDGET; }
// typed prices (buyKey in qol.js). Ones from before 29 Dec 2026 were saved by an idea's number, which the next analysis gives to another, so they are left out
function priceMap() {
  const r = rowsOf('prices'), out = {};
  if (r && r[0]) Object.keys(r[0]).forEach((k) => { if (/^b:/.test(k) && Number(r[0][k]) > 0) out[k] = Number(r[0][k]); });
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
  const [db, dir] = await Promise.all([claude.use('db'), userDir()]);
  if (!db) throw new Error('Saving is not available in this view.');
  return db.doc(dir + '/' + name);
}
const fmtDiv = (v) => (Math.round(v * 100) / 100).toString();

dash.onData(() => {
  const rs = rowsOf('settings');
  if (rs) {
    const saved = rs[0] || {};
    // saved and come back, or written over on another device since. Saves go out in order, so with one come back those before it are too: an Undo under a second Done was laid over it again
    const at = LOCAL.map((c) => !!c.at && isSame(applyPatch(readBack(saved), c.p), readBack(saved))).lastIndexOf(true); LOCAL = LOCAL.filter((c, i) => !c.at || (i > at && Date.now() - c.at < 5000));
  }
  const free = (el) => document.activeElement !== el;
  const s = settingsNow();
  document.querySelectorAll('#bud-in').forEach((inp) => { if (free(inp)) { const v = savedBudget(); inp.value = v ? String(v) : ''; } });
  document.querySelectorAll('#set-listing').forEach((el) => { if (free(el)) el.value = listingStatus(); });
  document.querySelectorAll('#set-solo').forEach((el) => { if (free(el)) el.value = noTrade() ? 'none' : 'yes'; });
  document.querySelectorAll('#set-safety').forEach((el) => { if (free(el)) el.value = safetyKey(); });
  document.querySelectorAll('#set-spirit').forEach((el) => { if (free(el)) { const cv = Number(charSet().max_spirit); el.value = cv > 0 ? String(cv) : ''; } });
  const ga = accentOf(s.accent), cs = charSet();
  document.querySelectorAll('input[name="set-theme"]').forEach((el) => { el.checked = el.value === ga; });
  document.querySelectorAll('.nj-sw-any').forEach((l) => { const v = s.accent, on = /^#/.test(v || ''); l.classList.toggle('on', on); if (on) l.firstElementChild.value = v; });
  if ((s.look || '') !== LOOK_SET && dash.data('settings').status === 'ok') applyLook(s.look || '');
  document.querySelectorAll('input[name="set-look"]').forEach((el) => { el.checked = el.value === LOOK_SET; });
  document.querySelectorAll('#set-large').forEach((el) => { el.checked = s.large === true; });
  applyTheme();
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
// ---- Refresh button: reloads every dataset from the dashboard store ----
const REFRESH_IDS = ['treemap', 'uploads', 'budget', 'prices', 'settings', 'maindoc'];
const RF_STATE = { busy: false, at: null, before: null, after: null, failed: 0 };
function snapIso() { const mu = mainU(rowsOf('maindoc') || []); return mu ? String(mu.analysis.done_at || '') : ''; }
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
  if (!RF_STATE.at) { el.textContent = ''; return; }
  const changed = RF_STATE.before && RF_STATE.after && RF_STATE.before !== RF_STATE.after;
  let t = 'Reloaded ' + hhmm(RF_STATE.at) + '. ';
  if (RF_STATE.failed) t += RF_STATE.failed + ' table' + (RF_STATE.failed === 1 ? '' : 's') + ' did not reload. ';
  t += changed ? 'New snapshot loaded.' : 'Snapshot is still ' + (r && r[0] ? ageText(r[0].snapshot_at).replace(' ago', '') + ' old' : 'the same') + '.';
  el.textContent = t;
});


// ---- note on which budget the search set was built for
dash.draw('tiers_note', (el) => {
  const r = rowsOf('c_run'), built = (r && r[0] && divOf(r[0].budget_used)) || 0;
  const bud = budgetDiv();
  if (!savedBudget()) { el.textContent = 'Not set yet: searches go up to ' + fmtDiv(bud) + ' div until you do.'; return; }
  if (!built) { el.textContent = ''; return; }
  el.textContent = built === bud ? '' : 'Built for ' + fmtDiv(built) + ' div; the links are capped at ' + fmtDiv(bud) + ' div.';
});


// ================= Settings: kept per reader in data/users/me/settings =================
// the saved settings document, with writes that have not come back yet laid over it
function settingsNow() {
  const r = rowsOf('settings');
  return LOCAL.reduce((o, c) => applyPatch(o, c.p), readBack((r && r[0]) || {}));
}
// saved objects (the per-character settings in chars) come back from the store as JSON text: read them back
function readBack(row) {
  const out = {}, back = (v) => { if (typeof v === 'string' && /^[[{]/.test(v)) { try { return JSON.parse(v); } catch (e) { return v; } } return v; };
  Object.keys(row).forEach((k) => { if (k !== 'id') out[k] = back(row[k]); });
  return noNull(out);
}
/* Only what changed is saved, never the whole document: a page on another device may have saved since this one read it, and its ticks were written over (1 Jan 2027).
   patchOf: what turns a into b, as the store's update() takes it: it merges at every depth, and a page cannot take a key out with it, so what went is saved as null, and noNull leaves it out on reading. applyPatch: the same, done here. */
function noNull(o) { const out = {}; Object.keys(o).forEach((k) => { if (o[k] != null) out[k] = isMap(o[k]) ? noNull(o[k]) : o[k]; }); return out; }
function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }   // functions, as onData above runs before this line is reached
function isSame(a, b) { return !Object.keys(patchOf(a, b)).length; }
function patchOf(a, b) {
  const out = {};
  new Set(Object.keys(a || {}).concat(Object.keys(b || {}))).forEach((k) => {
    const x = (a || {})[k], y = (b || {})[k];
    if (y == null) { if (x != null) out[k] = null; }
    else if (isMap(x) && isMap(y)) { const d = patchOf(x, y); if (Object.keys(d).length) out[k] = d; }
    else if (JSON.stringify(x) !== JSON.stringify(y)) out[k] = y;
  });
  return out;
}
function applyPatch(o, p) {
  const out = Object.assign({}, o);
  Object.keys(p).forEach((k) => { const v = p[k]; if (v == null) delete out[k]; else out[k] = isMap(v) ? applyPatch(isMap(out[k]) ? out[k] : {}, v) : v; });
  return out;
}
/** update() only works on a document that is there: the first save of all makes it. whole: what it then holds. */
async function savePatch(ref, patch, whole) {
  try { await ref.update(patch); } catch (e) {
    let s = null; try { s = await ref.get(); } catch (x) { /* the first error says it */ }
    if (!s || s.exists) throw e;
    await ref.set(whole());
  }
}
function listingStatus() { const v = settingsNow().listing; return LISTING_KEYS.indexOf(v) >= 0 ? v : DEFAULT_LISTING; }
// what the character is played for: map, boss or both
function focusKey() { const v = charSet().focus || settingsNow().focus; return v === 'boss' || v === 'both' ? v : 'map'; }
// what defence counts for against damage when a plan is chosen: glass, even or tank (the analysis reads it; knobs.SAFE)
function safeWord(k) { return k === 'glass' ? 'Glass cannon' : k === 'tank' ? 'Tank' : 'Balanced'; }
function safetyKey() { const v = charSet().safety || settingsNow().safety; return v === 'glass' || v === 'tank' ? v : 'even'; }
// no trade (solo self-found): nothing is bought, so no prices, budget or searches, and the plan is what can be found or crafted (autoplan.py: SOLO)
function noTrade(id) { return charSet(id).trade === 'none'; }
function budgetReady() { return noTrade() || !!savedBudget(); }
const TRADE_DRAWS = ['bud_ask', 'stale', 'code_status', 'bd_step', 'bd_item', 'bd_rest', 'bd_money', 'up_list', 'up_side', 'sv_ups', 'upg_body', 'plan_pick', 'gear_cards', 'buys', 'an_est'];
async function setTrade(none) {
  try { await saveChar({ trade: none ? 'none' : null }); } catch (e) { notSaved(e); }
  TRADE_DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
}
function hideDone() { return true; }   // what is done or skipped stays out of the lists; each list has its own fold for them (the setting went on 1 Jan 2027)
function maxSpirit() {
  const cv = Number(charSet().max_spirit);
  if (cv >= 1 && cv <= 1000) return Math.round(cv);
  const cr = rowsOf('c_run'); return (cr && cr[0] && Number(cr[0].max_spirit)) || DEFAULT_SPIRIT;
}

let saveLast = Promise.resolve();   // one save at a time
/** Throws when it was not saved, so whoever says Done afterwards does not say it then. quietly() is for those with nothing to say: Settings shows the reason itself. */
async function saveSettings(patch) {
  const now = settingsNow(), c = { p: patchOf(now, Object.assign({}, now, patch)) };
  if (!Object.keys(c.p).length) return;
  LOCAL.push(c);
  const turn = saveLast.then(async () => savePatch(await userDoc('settings'), c.p, settingsNow));
  saveLast = turn.catch(() => { /* said below */ });
  try {
    await turn; c.at = Date.now();
    setMsg = document.querySelector('#view-settings.on, #view-char.on[data-at="charset"]') ? 'Saved.' : '';   // other pages save too, and nobody asked there
  } catch (e) {
    LOCAL = LOCAL.filter((x) => x !== c);
    setMsg = 'Not saved: ' + (e && e.message ? e.message : 'unknown error');
    throw e;
  } finally { dash.draw('set_msg'); }
}
const quietly = (p) => p.catch(() => { /* under Settings */ });
const notSaved = (e) => toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write'));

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

document.querySelectorAll('#set-listing').forEach((el) => el.addEventListener('change', () => quietly(saveSettings({ listing: LISTING_KEYS.indexOf(el.value) >= 0 ? el.value : DEFAULT_LISTING }))));
document.querySelectorAll('#set-safety').forEach((el) => el.addEventListener('change', async () => { await quietly(saveChar({ safety: ['glass', 'tank'].indexOf(el.value) >= 0 ? el.value : null })); ['stale', 'code_status'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }));
document.querySelectorAll('#set-solo').forEach((el) => el.addEventListener('change', () => setTrade(el.value === 'none')));
document.querySelectorAll('#set-large').forEach((el) => el.addEventListener('change', async () => { await quietly(saveSettings({ large: el.checked ? true : null })); applyTheme(); }));
document.querySelectorAll('input[name="set-look"]').forEach((el) => el.addEventListener('change', () => { if (!el.checked) return; applyLook(el.value); quietly(saveSettings({ look: el.value || null })); }));
document.querySelectorAll('input[name="set-theme"]').forEach((el) => el.addEventListener('change', async () => { if (!el.checked) return; await quietly(saveSettings({ accent: el.value === 'ivory' ? null : accentOf(el.value) })); applyTheme(); dash.draw('home_cards'); }));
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
  await quietly(saveChar({ max_spirit: raw === '' ? null : v }));
  btn.disabled = false;
}));
let setT = 0;
dash.draw('set_msg', (el) => { el.textContent = setMsg || ''; clearTimeout(setT); if (setMsg === 'Saved.') setT = setTimeout(() => { if (setMsg === 'Saved.') { setMsg = ''; dash.draw('set_msg'); } }, 4000); });
dash.draw('charset_name', (el) => { const r = rowsOf('roster') || []; const c = r.find((x) => x.id === charKey()); el.textContent = c ? c.name : 'this character'; });
dash.draw('data_msg', (el) => { el.textContent = dataMsg || ''; });
dash.draw('saved_sum', (el) => {
  const n = Object.keys(priceMap()).length;
  el.textContent = n ? n + (n === 1 ? ' price' : ' prices') + ' you typed in.' : 'None typed in.';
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
    if (box.dataset.k !== key) return;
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
  mk('prices', 'Clear', 'Click again to clear ' + n + ' price' + (n === 1 ? '' : 's'), n === 0, async () => {
    await (await userDoc('prices')).delete();
    dataMsg = 'Typed prices cleared.';
  });
  mk('reset', 'Reset', 'Click again to reset both', false, async () => {
    await Promise.all(['settings', 'budget'].map(async (n) => (await userDoc(n)).delete()));
    LOCAL = [];
    setMsg = '';
    dataMsg = 'Budget and settings are back to their defaults (6 div, 100 Spirit).';
  });
});

