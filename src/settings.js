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
let LOCAL = {}, setMsg = '', dataMsg = '', dataArm = null;
const START_KEYS = ['home', 'craft', 'strats', 'overview', 'upgrades', 'skills', 'health', 'tree'];
let START_DONE = false;
// where the page opens (the Settings onData below calls these straight away, so they live here)
function startSetting() { const v = settingsNow().start; return START_KEYS.indexOf(v) >= 0 ? v : 'home'; }
function applyStart() {
  const d = dash.data('settings');
  if (START_DONE || d.status === 'loading') return;
  if (d.status !== 'ok' || VIEW !== 'home') { START_DONE = true; return; }
  const s = startSetting();
  if (s === 'home') { START_DONE = true; return; }
  if (s === 'craft' || s === 'strats') { showView(s); START_DONE = true; return; }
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
  document.querySelectorAll('#bud-in').forEach((inp) => { if (free(inp)) { const v = savedBudget(); inp.value = v ? String(v) : ''; } });
  document.querySelectorAll('#set-listing').forEach((el) => { if (free(el)) el.value = listingStatus(); });
  document.querySelectorAll('#set-focus').forEach((el) => { if (free(el)) el.value = focusKey(); });
  document.querySelectorAll('#set-solo').forEach((el) => { if (free(el)) el.value = noTrade() ? 'none' : 'yes'; });
  document.querySelectorAll('#set-safety').forEach((el) => { if (free(el)) el.value = safetyKey(); });
  document.querySelectorAll('#set-spirit').forEach((el) => { if (free(el)) { const cv = Number(charSet().max_spirit); el.value = cv > 0 ? String(cv) : ''; } });
  document.querySelectorAll('#set-hide').forEach((el) => { el.checked = s.hide_done === true; });
  document.querySelectorAll('#set-compact').forEach((el) => { el.checked = s.compact === true; });
  document.querySelectorAll('#set-art').forEach((el) => { el.checked = s.plain_icons !== true; });
  document.querySelectorAll('.pg').forEach((p) => p.classList.toggle('nj-compact', s.compact === true));
  document.querySelectorAll('#set-start').forEach((el) => { if (free(el)) el.value = startSetting(); });
  const ga = accentOf(s.accent), cs = charSet();
  document.querySelectorAll('input[name="set-theme"]').forEach((el) => { el.checked = el.value === ga; });
  document.querySelectorAll('input[name="cs-theme"]').forEach((el) => { el.checked = el.value === (cs.accent ? accentOf(cs.accent) : ''); });
  document.querySelectorAll('.nj-sw-any').forEach((l) => { const v = (l.dataset.any === 'set' ? s : cs).accent, on = /^#/.test(v || ''); l.classList.toggle('on', on); if (on) l.firstElementChild.value = v; });
  if ((s.look || '') !== LOOK_SET && dash.data('settings').status === 'ok') applyLook(s.look || '');
  document.querySelectorAll('input[name="set-look"]').forEach((el) => { el.checked = el.value === LOOK_SET; });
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
  const r = rowsOf('settings'), out = {};
  // saved objects (the per-character settings in chars) come back from the store as JSON text: read them back
  const back = (v) => { if (typeof v === 'string' && /^[[{]/.test(v)) { try { return JSON.parse(v); } catch (e) { return v; } } return v; };
  if (r && r[0]) Object.keys(r[0]).forEach((k) => { if (k !== 'id') out[k] = back(r[0][k]); });
  Object.keys(LOCAL).forEach((k) => { if (LOCAL[k] == null) delete out[k]; else out[k] = LOCAL[k]; });
  return out;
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
const TRADE_DRAWS = ['bud_ask', 'stale', 'code_status', 'lead', 'lead_bar', 'ov_steps', 'sv_ups', 'gear_next', 'upg_body', 'plan_pick', 'gear_cards', 'buys', 'an_est'];
async function setTrade(none) {
  await saveChar({ trade: none ? 'none' : null });
  TRADE_DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
}
function hideDone() { const c = charSet().hide_done; return c != null ? c === true : settingsNow().hide_done === true; }
function maxSpirit() {
  const cv = Number(charSet().max_spirit);
  if (cv >= 1 && cv <= 1000) return Math.round(cv);
  const cr = rowsOf('c_run'); return (cr && cr[0] && Number(cr[0].max_spirit)) || DEFAULT_SPIRIT;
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
document.querySelectorAll('#set-focus').forEach((el) => el.addEventListener('change', () => saveChar({ focus: ['boss', 'both'].indexOf(el.value) >= 0 ? el.value : 'map' })));
document.querySelectorAll('#set-safety').forEach((el) => el.addEventListener('change', async () => { await saveChar({ safety: ['glass', 'tank'].indexOf(el.value) >= 0 ? el.value : null }); ['stale', 'code_status'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }));
document.querySelectorAll('#set-solo').forEach((el) => el.addEventListener('change', () => setTrade(el.value === 'none')));
document.querySelectorAll('#set-hide').forEach((el) => el.addEventListener('change', () => saveChar({ hide_done: el.checked })));
document.querySelectorAll('#set-large').forEach((el) => el.addEventListener('change', async () => { await saveSettings({ large: el.checked ? true : null }); applyTheme(); }));
document.querySelectorAll('input[name="set-look"]').forEach((el) => el.addEventListener('change', () => { if (!el.checked) return; applyLook(el.value); saveSettings({ look: el.value || null }); }));
document.querySelectorAll('input[name="set-theme"]').forEach((el) => el.addEventListener('change', async () => { if (!el.checked) return; await saveSettings({ accent: el.value === 'ivory' ? null : accentOf(el.value) }); applyTheme(); dash.draw('home_cards'); }));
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
dash.draw('set_msg', (el) => { el.textContent = setMsg || ''; });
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
    await (await userDoc('settings')).delete();
    await (await userDoc('budget')).delete();
    LOCAL = {};
    setMsg = '';
    dataMsg = 'Budget and settings are back to their defaults (6 div, 100 Spirit).';
  });
});

