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

