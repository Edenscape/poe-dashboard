/* ===== src/setup.js ===== */
const SETUP_KEYS = ['pob', 'pc'];
let setupTicks = {}, setupEdit = null, setupLoaded = false, setupOwn = null, setupOwner = null;
/* The live dashboard runs each script file in a scope of its own, so main.js cannot read this file's variables: what it needs
(ownerView in characters.js: is this the owner?) goes on window. Without it the owner's main character was hidden (27 Dec 2026). */
function setupShare() { try { window.__dashSetup = { loaded: setupLoaded, owner: setupOwner, edit: setupEdit }; } catch (e) { /* no window: nothing reads it */ } }
async function setupLoad() {
try {
const user = await claude.use('user');
if (user) {
let w = null;
try { w = await user.can('data.write'); } catch (e) { w = null; }
setupEdit = w === null ? (user.canEdit ? !!(await user.canEdit()) : null) : !!w;
try { setupOwner = user.isOwner ? !!(await user.isOwner()) : null; } catch (e) { setupOwner = null; }
const db = await claude.use('db');
if (db && user.id) {
const id = await user.id();
const d = await db.doc('data/users/' + id + '/setup').get();
const v = d && (d.data ? (typeof d.data === 'function' ? d.data() : d.data) : d);
if (v && typeof v === 'object') SETUP_KEYS.forEach((k) => { setupTicks[k] = !!v[k]; });
try { await db.doc('data/users/' + id + '/setup').set(Object.assign({}, setupTicks, { seen_at: new Date().toISOString() })); setupOwn = true; } catch (e2) { setupOwn = false; }
}
}
} catch (e) { /* the checklist still shows, unticked */ }
setupLoaded = true;
setupShare();
dash.draw('setup_list');
dash.draw('app_panel');
if (ownerView()) { try { dash.refresh('maindoc'); } catch (e) { /* the Duelist shows on the next refresh */ } }
else if (VIEW === 'char' && !activeChar()) showView('home');
}
setupLoad();
async function setupSave() {
try {
const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
if (!db || !user) return false;
await db.doc('data/users/' + (await user.id()) + '/setup').set(Object.assign({}, setupTicks));
return true;
} catch (e) { return false; }
}
let setupDone = false;
dash.draw('setup_meta', (el) => { el.textContent = !setupLoaded ? '' : setupDone ? 'all set' : 'something still to do'; });
dash.draw('setup_list', (box) => {
box.replaceChildren();
const row = (state, title, help) => {
const r = make('div', 'nj-setuprow');
const mark = make('span', 'nj-setupmark ' + (state === true ? 'pg-good' : state === false ? 'pg-bad' : 'pg-note'), state === true ? '\u2713' : state === false ? '\u2717' : '?');
const t = make('div', 'nj-setupinfo');
t.append(make('b', null, title), make('p', 'nj-sethelp', help));
r.append(mark, t);
return r;
};
const e = setupEdit;
const ok = setupEdit === true || setupOwn === true, no = setupLoaded && !ok && setupOwn === false;
box.append(row(setupLoaded ? (ok ? true : no ? false : null) : null, 'Can save your own characters (checked for you)',
ok ? 'Your list is yours alone.' : no ? 'This dashboard is shared with you to look at only. Ask its owner to share it with you so you can use it (not just view), then reload.' : 'Checking\u2026'));
box.append(row(true, 'The analysis guide (built in)', 'Nothing to install on your Claude: the Analyse message tells Claude where this dashboard keeps the guide and its scripts. It runs on your own Claude account.'));
const manual = [
['pob', 'Path of Building (PoE2) app', 'Used only to copy your build code: Import/Export Build, then Generate. Free from the Path of Building Community GitHub page. Nothing else needs installing: the analysis downloads Path of Building and poe2brain itself.'],
['pc', 'Analysis set up on my PC (optional)', 'Follow the steps below once if you want analyses to run on your own PC. Skip it and they run in Claude\u2019s cloud instead.'],
];
manual.forEach(([k, title, help]) => {
const r = row(!!setupTicks[k], title, help);
const lab = make('label', 'nj-setuptick');
const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!setupTicks[k];
cb.addEventListener('change', async () => { setupTicks[k] = cb.checked; dash.draw('setup_list'); if (!(await setupSave())) { const m = document.querySelector('#setup-msg'); if (m) m.textContent = 'That tick wasn\u2019t saved.'; } });
lab.append(cb, ' I have this');
r.append(lab);
box.append(r);
});
box.append(pcGuide());
box.append(make('p', 'nj-sethelp', 'Your ticks are saved just for you. A page cannot see what is installed on your computer, so those are yours to tick.'));
const done = ok && !!setupTicks.pob, sec = box.closest('details');
if (sec && setupLoaded && setupAuto !== done) { setupAuto = done; sec.open = !done; }
setupDone = done; dash.draw('setup_meta');
});
let setupAuto = null;

/* Optional: run analyses on your own PC (faster, nothing to set up per run). Without it they run in Claude's cloud. */
const PC_STEPS = [
['Open PowerShell', 'Press Start, type PowerShell and open it. Paste each line below with a right-click and press Enter. Wait for one to finish before the next.', null],
['Install Git', 'Skip if you already have it (typing git --version prints a version).', 'winget install --id Git.Git -e --source winget'],
['Install uv', 'uv installs Python and poe2brain\u2019s other parts for you. Skip if uv --version prints a version.', 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"'],
['Close PowerShell and open it again', 'So it finds Git and uv.', null],
['Download poe2brain', 'It goes in a poe2-analysis folder in your user folder, where the analysis looks for it.', 'git clone https://github.com/lifan-builds/poe2brain.git $HOME\\poe2-analysis\\poe2brain; cd $HOME\\poe2-analysis\\poe2brain; uv sync'],
['Set it up', 'The first line sets the international realm in English. The second line downloads the Path of Building engine; no compiler needed.', 'uv run poe2 init international --lang en; uv run poe2 bootstrap pob2'],
['Check it works', 'It lists what is ready. Path of Building and the game data should show as ready.', 'uv run poe2 doctor'],
['Let Claude use it', 'In the Claude desktop app, open a chat, choose Add folder from the + menu and pick the poe2-analysis folder in your user folder. When an analysis first asks to run commands on your computer, allow it. Your PC needs to be on, with the desktop app open, when you press Analyse.', null],
];
function pcGuide() {
const d = document.createElement('details'); d.className = 'nj-pcguide';
const sm = document.createElement('summary'); sm.textContent = 'Run analyses on your own PC (optional, Windows, about 10 minutes once)';
d.append(sm, make('p', 'nj-sethelp', 'Without this, analyses run in Claude\u2019s cloud and set themselves up each time (about a minute). With it, they run on your PC and start straight away. On a Mac use Terminal: install uv with  curl -LsSf https://astral.sh/uv/install.sh | sh  then the same poe2brain lines with ~/poe2-analysis/poe2brain as the folder.'));
const ol = document.createElement('ol'); ol.className = 'nj-pcsteps';
PC_STEPS.forEach(([t, help, cmd]) => {
const li = document.createElement('li');
li.append(make('b', null, t), make('p', 'nj-sethelp', help));
if (cmd) {
const row = make('div', 'nj-pccmd'); const code = make('code', null, cmd);
const b = make('button', 'nj-btn nj-ghost', 'Copy'); b.type = 'button';
b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cmd); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Select and copy it'; } setTimeout(() => { b.textContent = 'Copy'; }, 2000); });
row.append(code, b); li.append(row);
}
ol.append(li);
});
d.append(ol);
return d;
}

(function keepAskDock() {
let raf = 0;
function place() {
raf = 0;
document.querySelectorAll('.nj-askdock').forEach((d) => {
const cs = getComputedStyle(d);
d.style.transform = '';
const r = d.getBoundingClientRect();
if (!r.width && !r.height) return;
const vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight || document.documentElement.clientHeight;
const dx = Math.round((vw - (parseFloat(cs.right) || 0)) - r.right), dy = Math.round((vh - (parseFloat(cs.bottom) || 0)) - r.bottom);
if (dx || dy) d.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
});
}
const soon = () => { if (!raf) raf = requestAnimationFrame(place); };
document.addEventListener('scroll', soon, { capture: true, passive: true });
window.addEventListener('resize', soon, { passive: true });
if (window.ResizeObserver) document.querySelectorAll('.nj-askdock').forEach((d) => new ResizeObserver(soon).observe(d));
document.addEventListener('click', () => setTimeout(soon, 0), true);
soon(); setTimeout(soon, 500);
})();


/* ===== src/more.js ===== */
/* ===================== more.js: loaded after main.js (main.js is near the 256 KB document limit) =====================
Added 21 Dec 2026: focus switch, before a boss, then vs now, compare characters, price alerts.
Everything here only registers its own drawings and listeners and calls main.js's functions; main.js never calls into it. */

let focusLocal = null;
dash.draw('focus_switch', (el) => {
el.replaceChildren();
const cur = focusLocal && focusLocal.key === charKey() ? focusLocal.v : focusKey();
el.append(make('span', 'nj-fsw-l', 'Playing for'));
[['map', 'Mapping'], ['boss', 'Bosses'], ['both', 'Both']].forEach(([v, t]) => {
const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button';
b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
b.title = v === 'both' ? 'Weigh mapping and boss picks the same' : v === 'map' ? 'Plan for mapping: steps that only help on bosses are left out and folded away' : 'Plan for bosses: steps that only help mapping are left out and folded away';
b.addEventListener('click', async () => {
if (cur === v) return;
focusLocal = { key: charKey(), v };
dash.draw('focus_switch');
try { await saveChar({ focus: v }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
focusLocal = null;
['focus_switch', 'do_next', 'plan_pick', 'sv_gear', 'sv_tree', 'simple_view'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
toast(v === 'map' ? 'Planned for mapping.' : v === 'both' ? 'Planned for mapping and bosses alike.' : 'Planned for bosses.');
});
el.append(b);
});
});

const UP_SORTS = [['plan', 'Plan order'], ['dps', 'DPS gained'], ['ehp', 'EHP gained'], ['both', 'Both']];
const UP_DRAWS = ['do_next', 'sv_ups', 'up_sort', 'up_note', 'up_gear_h', 'gear_ups', 'tree_ups', 'upg_body', 'tier_per', 'tier_body', 'budget_sent', 'budget_pick', 'chk'];
const UP_FOR = { map: 'mapping', boss: 'bosses', both: 'mapping and bosses' };
let upLocal = null;
function upGoal() { const v = upLocal && upLocal.key === charKey() ? upLocal.v : charSet().up_sort; return v === 'dps' || v === 'ehp' || v === 'both' ? v : ''; }
function upWord() { return { dps: 'DPS', ehp: 'EHP', both: 'DPS and EHP' }[upGoal()] || ''; }
function upData() {
const C = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []), W = C.W, D = (C.a && C.a.detail) || {}, boss = {};
(D.upgrades || []).forEach((d) => { boss[d.rank] = [pctOf(d.gain_dps), pctOf(d.gain_ehp)]; });
const L = (D.live && D.live.ups) || {};
Object.keys(L).forEach((k) => { const r = L[k].r, b = boss[k]; if (r && b) boss[k] = [b[0] == null && !r[0] ? null : r[0] / 100, b[1] == null && !r[1] ? null : r[1] / 100]; });
let map = null, now = '';
if (W && W.base) {
const foe = (cfg) => cfgEff(W, cfg, 'enemyIsBoss') || 'Pinnacle';
const one = (W.presets || []).find((p) => p.set && Object.keys(p.set).length === 1 && p.set.enemyIsBoss === 'None') || (W.toggles || []).find((t) => t.var === 'enemyIsBoss' && t.value === 'None');
map = foe(C.base || {}) === 'None' ? W.gains_base : one ? one.gains : null;
now = foe(C.cfg) === 'None' ? 'map' : 'boss';
}
return { boss, map: map || {}, now };
}
function upVal(d, M, play) {
const k = String(d.rank), r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
if (play === 'both') {
const m = upVal(d, M, 'map'), b = upVal(d, M, 'boss'), mid = (x, y) => (x == null && y == null ? null : ((x || 0) + (y || 0)) / 2);
return { dps: mid(m.dps, b.dps), ehp: mid(m.ehp, b.ehp), m, b };
}
if (d.scen && M.now === play) return { dps: d.gain_map, ehp: d.gain_ehp, about: d.scen === 'estimate' }; // the settings changed on the Config tab
const b = M.boss[k] || [null, null];
if (play === 'map') {
if (M.map[k]) return { dps: r1(M.map[k][0]), ehp: r1(M.map[k][1]) };
if (d.fits === 'boss') return { dps: null, ehp: null, off: true };
return { dps: r1(b[0]), ehp: r1(b[1]), about: true };
}
return { dps: r1(b[0]), ehp: r1(b[1]) };
}
function upScore(d, M) {
const v = upVal(d, M, focusKey()), g = upGoal();
v.s = g === 'dps' ? v.dps : g === 'ehp' ? v.ehp : v.dps == null && v.ehp == null ? null : (v.dps || 0) + (v.ehp || 0);
return v;
}
const upOrder = (a, b) => (b.v.s == null ? -1e6 : b.v.s) - (a.v.s == null ? -1e6 : a.v.s) || byRank(a.d, b.d);
function upTable(r) {
if (!upGoal()) return null;
const M = upData();
const last = (x) => (x.d.cost === 'Done' || x.d.cost === 'Keep' ? 1 : 0);
return r.map((d) => ({ d, v: upScore(d, M) })).sort((a, b) => last(a) - last(b) || upOrder(a, b)).map(({ d, v }) => Object.assign({}, d, { gain_map: v.dps, gain_ehp: v.ehp, scen: v.about ? 'estimate' : '', gain_dps_text: v.dps == null && !v.off ? d.gain_dps_text : '', gain_ehp_text: v.ehp == null && !v.off ? d.gain_ehp_text : '' }));
}
function upTier(t) {
const d = upGoal() && (rowsOf('c_upgrades') || []).find((x) => String(x.rank) === String(t.rank));
if (!d) return t;
const v = upScore(d, upData()); return Object.assign({}, t, { gain_map: v.dps, gain_ehp: v.ehp, s: v.s || 0 });
}
function upPick(d) { return upGoal() ? upScore(d, upData()) : null; }
function upRanked(box, tree, o) {
o = o || {};
if (!upGoal()) return false;
const M = upData(), play = focusKey(), word = upWord();
const all = (rowsOf('c_upgrades') || []).filter((d) => isTreeUp(d) === tree && d.cost !== 'Done' && d.cost !== 'Keep' && !isDone(d) && !isGot(d)).map((d) => ({ d, v: upScore(d, M), alt: d.cost === 'Skip' || !!d.off })).sort(upOrder);
const good = all.filter((x) => x.v.s >= 0.05), blank = all.filter((x) => x.v.s == null && !x.v.off && !x.alt), rest = all.filter((x) => (!x.alt || x.d.off) && good.indexOf(x) < 0 && blank.indexOf(x) < 0);
if (!good.length && !blank.length) box.append(make('p', 'pg-note', 'Nothing left here has a measured ' + word + ' gain for ' + UP_FOR[play] + '.'));
const list = good.concat(blank), un = (x) => window.guideUnsure(x.d), sorted = list.filter((x) => !un(x)).concat(list.filter(un));   // unsure ones after the rest, each part by its gain
const [some, mb] = o.key ? upMore(o.key, sorted, o.show, o.redraw) : [sorted, null], ds = some.map((x) => x.d);
some.forEach(({ d, v, alt }, i) => {
window.guideSplit(box, ds, i);
const c = Object.assign({}, d, alt ? { do_now: false, cost: d.cost !== 'Skip' ? d.cost : isTreeUp(d) ? 'Points' : isGearRow(Object.assign({}, d, { cost: 'Gear' })) ? 'Gear' : 'Gems' } : {});
const card = upCard(c, i + 1, { actions: (a) => { if (o.more) o.more(a, d); a.append(gotBtn(d)); } }), g = card.querySelector('.gts'), cost = g.querySelector('.gt-cost');
const tags = [], sheet = /sheet/i.test(d.gain_dps_text || '');
const add = (x, what, est, after) => { if (typeof x !== 'number' || Math.abs(x) < 0.05) return; const t = gainTag(x, what, est ? '\u2248' : ''); if (after) t.append(' ' + after); if (est) t.title = 'Only measured against a boss, so this is a guide for mapping'; tags.push(t); };
[['dps', 'DPS'], ['ehp', 'EHP']].forEach(([k, what]) => {
const s = k === 'dps' && sheet ? 'on the sheet' : '';
if (play === 'both' && v.m[k] !== v.b[k]) { add(v.m[k], what, v.m.about, 'mapping'); add(v.b[k], what, v.b.about, ('bosses ' + s).trim()); }
else add(v[k], what, play === 'both' ? v.m.about : v.about, s);
});
if (v.s == null) tags.push(make('span', 'gt gt-zero', word + ' not measured'));
g.replaceChildren(...tags, cost, ...g.querySelectorAll('.sure'));
if (alt) { const f = make('span', 'nj-fits nj-fits-off', 'Not in your plan'); f.title = 'Measured, but the plan prefers something else: read the trade-off'; card.querySelector('.upc-t').append(f); }
box.append(card);
});
if (mb) box.append(mb);
if (rest.length && !o.brief) box.append(make('p', 'pg-note', 'Left out, no measured ' + word + ' gain for ' + UP_FOR[play] + ': ' + rest.map((x) => x.d.upgrade).join('; ') + '.'));
return true;
}
const PASS_GOALS = [['dps', 'DPS', 'swords'], ['balanced', 'Balanced', 'flag'], ['ehp', 'EHP', 'shield']];
const PASS_NONE = { dps: 'No passive in reach adds damage right now.', balanced: 'No passive in reach adds enough of either right now.', ehp: 'No passive in reach adds EHP right now.' };
let passLocal = null;
function passGoal() {
if (passLocal && passLocal.key === charKey()) return passLocal.v;
const p = planPicked(planUnit()); return { dps: 'dps', ehp: 'ehp', both: 'balanced' }[upGoal()] || (p && p.id) || 'balanced';
}
function passSplit(g) {
const all = (rowsOf('c_upgrades') || []).filter((d) => isTreeUp(d) && !DONE_COST[d.cost] && !isDone(d) && !isGot(d));
const u = planUnit(), cur = planPicked(u), P = cur && u.analysis.detail.plans, q = P && P.list.find((x) => x.id === g), p = q && planFocus(u, q), M = upData(), play = focusKey();
const steps = [], used = new Set(), txt = (v) => (v == null ? '' : signPct(v));
((p && p.steps) || []).forEach((s) => {
const d = all.find((x) => Number(x.rank) === Number(s.rank)); if (!d) return; used.add(d);
steps.push(p.id === cur.id ? d : Object.assign({}, d, { off: false, later: false, gain_map: s.dps, gain_boss: s.dps, gain_ehp: s.ehp, gain_dps_text: txt(s.dps), gain_ehp_text: txt(s.ehp) }));
});
const more = all.filter((d) => !used.has(d) && !d.clash && !(p && p.later && p.later.has(Number(d.rank)))).map((d) => { const v = upVal(d, M, play), a = v.dps || 0, b = v.ehp || 0; return { d, v, s: g === 'dps' ? a : g === 'ehp' ? b : a + b }; })
.filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s || byRank(a.d, b.d)).map(({ d, v }) => Object.assign({}, d, { off: false, do_now: false, gain_map: v.dps, gain_boss: v.dps, gain_ehp: v.ehp, gain_dps_text: txt(v.dps), gain_ehp_text: txt(v.ehp) }));
const clash = all.filter((d) => d.clash && !used.has(d)).sort(byRank).map((d) => Object.assign({}, d, { off: false, do_now: false }));   // Path of Building and top players disagree: apart from the rest, whatever the goal
return { steps, more, clash, mine: !!p && p.id === cur.id, cur, est: !!(p && p.est) };
}
function passBox(box, o) {
if (!rowsOf('c_upgrades')) return false;
const g = passGoal(), S = passSplit(g), bar = make('div', 'nj-fswitch ps-bar'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Show passives for');
PASS_GOALS.forEach(([v, t, i]) => {
const b = make('button', 'nj-fsw' + (v === g ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(v === g)); b.append(sy(i), t);
b.addEventListener('click', () => { if (v === passGoal()) return; passLocal = { key: charKey(), v }; ['tree_ups', 'do_next', 'sv_tree', 'sv_ups'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); });
bar.append(b);
});
box.append(bar);
if (!S.steps.length && !S.more.length) box.append(make('p', 'pg-note', PASS_NONE[g]));
if (S.steps.length > 1) {
const tot = (k) => (S.steps.reduce((m, d) => m * (1 + (d[k] || 0) / 100), 1) - 1) * 100, r = make('p', 'ps-sum'), G_ = make('span', 'gts'), r1 = (v) => Math.round(v * 10) / 10;
[['gain_map', 'DPS'], ['gain_ehp', 'EHP']].forEach(([k, w]) => { const v = r1(tot(k)); if (v) G_.append(gainTag(v, w, S.est ? '\u2248' : '')); }); r.append(make('span', null, 'All ' + S.steps.length + ' together'), G_); box.append(r);
}
S.steps = sureLast(S.steps); S.more = sureLast(S.more);
S.steps.forEach((d, i) => { window.guideSplit(box, S.steps, i); box.append(o.card(d, S.mine && !upGoal() ? stepNo(d) || i + 1 : i + 1)); });
if (S.more.length) {
if (S.steps.length) box.append(make('p', 'pg-note ps-or', (g === 'balanced' ? 'Other good ones' : 'Other good ones for ' + g.toUpperCase()) + '. These can compete for the same points.'));
const [some, mb] = upMore('pass' + (o.key || '') + g, S.more, o.show || 3, o.redraw); some.forEach((d, i) => { window.guideSplit(box, some, i); box.append(o.card(d, S.steps.length ? '' : i + 1)); }); if (mb) box.append(mb);
}
if (S.clash.length) {
box.append(make('p', 'pg-note ps-or', 'Path of Building and top players disagree on these, so they are not in your plan.'));
const [some, mb] = upMore('passc' + (o.key || ''), S.clash, 2, o.redraw); some.forEach((d) => box.append(o.card(d, ''))); if (mb) box.append(mb);
}
if (S.cur && !S.mine) box.append(make('p', 'pg-note', 'Your plan and tree map still follow ' + (PLAN_ABOUT[S.cur.id] || [S.cur.name])[0] + '.'));
return true;
}
dash.draw('gear_ups', (box) => {
box.replaceChildren();
const on = !!rowsOf('c_upgrades') && upRanked(box, false), sec = box.closest('#sec-roadmap');
if (sec) sec.classList.toggle('up-on', on);
});
dash.draw('up_gear_h', (el) => { el.textContent = upGoal() ? 'Gear and gems, by ' + upWord() : 'Gear and gems plan'; });
dash.draw('tier_per', (el) => { el.textContent = (upWord() || 'DPS') + ' per div'; });
dash.draw('up_note', (el) => {
const g = upGoal(), play = focusKey();
if (el.dataset.kind === 'short') { const pq = !g && planPicked(planUnit()); if (pq) { el.textContent = 'Numbered in the order to do them, across both lists.' + (pq.est ? ' Only steps that help ' + UP_FOR[play] + ' count.' : ''); el.classList.remove('nj-off'); return; } el.textContent = g ? 'Biggest ' + upWord() + ' gain for ' + UP_FOR[play] + ' first. Each is measured on its own, so the gains overlap.' : ''; el.classList.toggle('nj-off', !g); return; }
const pp = planPicked(planUnit());
el.textContent = !g ? 'Numbered in the order to do them, across both lists. ' + (pp && pp.est ? 'Only steps that help ' + UP_FOR[play] + ' count, so the totals are estimates.' : 'Each step is measured on top of the ones before it.') + (pp ? ' Ideas this plan leaves out show when you sort by a gain, and in the full list.' : '')
: 'Biggest ' + upWord() + ' gain for ' + UP_FOR[play] + ' first' + (g === 'both' ? ' (the two percentages added together)' : '') + '. Each is measured on its own, so gains overlap and picks can compete for the same points or slot.' + (play === 'both' ? ' Best buys and the full list show the average of the two.' : '') + (play === 'boss' ? '' : ' \u2248 means it was only measured against a boss.');
});
const PLAN_ABOUT = { dps: ['Damage', 'Hits hardest'], balanced: ['Balanced', 'More of both'], ehp: ['Survival', 'Hardest to kill'] };
function planUnit() { const id = activeChar(); return id ? (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) : mainU(rowsOf('maindoc') || []); }
dash.draw('plan_pick', (el) => {
el.replaceChildren();
const u = planUnit(), P = u && u.analysis && u.analysis.detail && u.analysis.detail.plans, cur = planPicked(u); el.classList.toggle('nj-off', !cur || P.list.length < 2); if (!cur || P.list.length < 2) return;
const PL = P.list.map((q) => planFocus(u, q)), D = PL.find((q) => q.id === 'dps');
PL.forEach((p) => {
const A0 = PLAN_ABOUT[p.id] || [p.name, ''], tie = D && p !== D && p.dps_pct >= D.dps_pct - 0.5 && p.ehp_pct >= D.ehp_pct + 1, A = tie ? [A0[0], 'Hits as hard as Damage, and tougher'] : A0, on = p.id === cur.id, b = make('button', 'pl3-b' + (on ? ' on' : '')), g = make('span', 'gts'), top = make('span', 'pl3-t');
b.type = 'button'; b.setAttribute('aria-pressed', String(on)); top.append(sy(p.id === 'dps' ? 'swords' : p.id === 'ehp' ? 'shield' : 'flag'), make('b', null, A[0]), make('small', null, A[1]));
const c = make('span', 'gt gt-cost'); c.append(pic('Divine Orb', 'px-xs') || sy('coin'), 'up to ' + fmtDiv(p.cost) + ' div'); c.title = 'The search limits of its steps added up, not checked prices. Made for ' + fmtDiv(P.budget) + ' div.';
g.append(gainTag(p.dps_pct, 'DPS', p.est ? '\u2248' : ''), gainTag(p.ehp_pct, 'EHP', p.est ? '\u2248' : '')); if (!noTrade()) g.append(c); b.append(top, g);
b.addEventListener('click', async () => {
if (on) return; passLocal = null; const mine = planLocal = { key: u.id, v: p.id }; dash.draw('plan_pick');
try { await saveChar({ plan: p.id === P.default ? null : p.id, up_sort: null }, u.id); toast(A[0] + ' plan: the steps, the tree and the totals follow it.'); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
if (planLocal === mine) { planLocal = null; ['plan_pick'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }
});
el.append(b);
});
});
dash.draw('up_sort', (el) => {
el.replaceChildren(make('span', 'nj-fsw-l', 'Sort by'));
const cur = upGoal() || 'plan';
UP_SORTS.forEach(([v, t]) => {
const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
b.addEventListener('click', async () => {
if (cur === v) return; passLocal = null;
const redraw = () => UP_DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
const mine = upLocal = { key: charKey(), v }; redraw();
try { await saveChar({ up_sort: v === 'plan' ? null : v }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
if (upLocal === mine) { upLocal = null; redraw(); }
});
el.append(b);
});
});
['tree_ups', 'upg_body', 'tier_body', 'budget_sent', 'budget_pick'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });

dash.draw('boss_check', (el) => {
el.replaceChildren();
const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {};
if (!D.kpis) { el.append(make('p', 'pg-note', 'Analyse this character to get its boss checklist.')); return; }
const ul = make('ul', 'nj-bcheck');
const add = (state, text, note) => { const li = make('li', 'nj-bc-' + state); li.append(make('span', 'nj-bc-mark', state === 'ok' ? '\u2713' : state === 'bad' ? '!' : '\u2022')); const t = make('span'); t.append(text); if (note) t.append(make('span', 'nj-bc-note', ' ' + note)); li.append(t); ul.append(li); };
const checks = rowsOf('c_checks') || [];
const res = checks.filter((c) => /resist/i.test(String(c.area || '') + ' ' + String(c.check || '')));
const resBad = res.filter((c) => c.status === 'bad' || c.status === 'warn');
if (res.length) add(resBad.length ? 'bad' : 'ok', resBad.length ? 'Resistances: ' + resBad.map((c) => c.check + ' ' + c.value + (c.unit || '') + ' of ' + c.target + (c.unit || '')).join(', ') : 'Resistances capped', resBad.length ? 'Fix these before a pinnacle fight.' : '');
checks.filter((c) => !/resist/i.test(String(c.area || '') + ' ' + String(c.check || '')) && (c.status === 'bad' || c.status === 'warn')).slice(0, 4)
.forEach((c) => add(c.status === 'bad' ? 'bad' : 'warn', c.check + (c.value != null && c.value !== '' ? ': ' + c.value + (c.unit || '') + (c.target != null && c.target !== '' ? ' of ' + c.target + (c.unit || '') : '') : ''), c.note || ''));
const cov = (rowsOf('c_coverage') || []).filter((c) => /charm|flask/i.test(String(c.area || '')));
if (cov.length) {
const filled = cov.filter((c) => String(c.verdict).toLowerCase() !== 'empty');
const empty = cov.length - filled.length;
add(empty ? 'warn' : 'ok', 'Flasks and charms: ' + (filled.map((c) => c.item || c.slot).join(', ') || 'none'), empty ? empty + ' slot' + (empty === 1 ? '' : 's') + ' empty.' : '');
}
const off = buffsOff(doc);
if (off.length) add('warn', 'Switched off on the Skills tab: ' + off.join(', '), 'Turn them back on if you run them for bosses.');
if (D.basis) add('info', 'The boss number assumes: ', D.basis);
const k = D.kpis;
if (k.sustainable_dps != null) add('info', 'Boss DPS ' + fmtInt(k.sustainable_dps) + (k.ehp != null ? ', EHP ' + fmtInt(k.ehp) : ''), '');
el.append(ul);
});

const diffCache = {};
function decodeOnce(code) {
if (!code) return Promise.resolve(null);
if (!diffCache[code]) diffCache[code] = decodeBuild(code).then((x) => parseProfile(x)).catch(() => null);
return diffCache[code];
}
const diffReady = {};
function profileNow(code) {
if (!code) return null;
if (diffReady[code] !== undefined) return diffReady[code];
decodeOnce(code).then((P) => { diffReady[code] = P; dash.draw('changes'); dash.draw('changes_sum'); });
return undefined;
}
function nodeNames() {
const r = rowsOf('c_treemap') || [];
const m = {};
r.forEach((n) => { if (n && n.id != null) m[String(n.id)] = n; });
return m;
}
function diffProfiles(A, B) {
const out = [];
if (A.level !== B.level && B.level) out.push(['Level', A.level + ' \u2192 ' + B.level]);
const slots = Array.from(new Set(Object.keys(A.items).concat(Object.keys(B.items))));
slots.forEach((s) => {
const a = A.items[s], b = B.items[s];
const nm = (x) => (x ? (x.rarity === 'rare' || x.rarity === 'unique' ? x.name : x.name || x.base) : 'nothing');
if (!a || !b || nm(a) !== nm(b)) out.push([s, nm(a) + ' \u2192 ' + nm(b)]);
else if (a.mods.join('|') !== b.mods.join('|')) {
const add = b.mods.filter((m) => a.mods.indexOf(m) < 0), rem = a.mods.filter((m) => b.mods.indexOf(m) < 0);
out.push([s, nm(b) + ': ' + [add.length ? 'gained ' + add.slice(0, 3).join('; ') : '', rem.length ? 'lost ' + rem.slice(0, 3).join('; ') : ''].filter(Boolean).join(', ')]);
}
});
const na = new Set(A.nodeIds || []), nb = new Set(B.nodeIds || []);
const added = [...nb].filter((x) => !na.has(x)), removed = [...na].filter((x) => !nb.has(x));
if (added.length || removed.length) {
const nn = nodeNames(), big = (ids) => ids.map((i) => nn[i]).filter((n) => n && n.name && /notable|keystone|mastery/i.test(n.kind || '')).map((n) => n.name);
const ba = big(added), br = big(removed);
out.push(['Passives', '+' + added.length + ' / \u2212' + removed.length + ' points' + (ba.length ? '; took ' + ba.slice(0, 5).join(', ') : '') + (br.length ? '; dropped ' + br.slice(0, 5).join(', ') : '')]);
}
const gems = (P) => { const m = {}; P.groups.forEach((g) => g.active.concat(g.supports).forEach((x) => { m[x.name] = x.level; })); return m; };
const ga = gems(A), gb = gems(B);
const gAdd = Object.keys(gb).filter((n) => !(n in ga)), gRem = Object.keys(ga).filter((n) => !(n in gb));
const gLvl = Object.keys(gb).filter((n) => n in ga && ga[n] !== gb[n]).map((n) => n + ' ' + ga[n] + '\u2192' + gb[n]);
if (gAdd.length) out.push(['Gems added', gAdd.join(', ')]);
if (gRem.length) out.push(['Gems removed', gRem.join(', ')]);
if (gLvl.length) out.push(['Gem levels', gLvl.join(', ')]);
return out;
}
function changeSets() {
const doc = charDoc();
if (!doc) return null;
const a = asObj(doc.analysis) || {};
const sets = [];
if (a.code_analysed && doc.code && doc.code !== a.code_analysed) sets.push({ key: 'pending', title: 'Since the last analysis (not measured yet)', from: a.code_analysed, to: doc.code });
if (a.prev_code && a.code_analysed) sets.push({ key: 'last', title: 'Between the last two analyses', from: a.prev_code, to: a.code_analysed });
return { doc, a, sets };
}
dash.draw('changes_sum', (el) => {
const c = changeSets();
if (!c) { el.textContent = '\u2014'; return; }
if (!c.sets.length) { el.textContent = c.a.code_analysed ? 'nothing since the last analysis' : 'shows after the next analysis'; return; }
el.textContent = c.sets.some((s) => s.key === 'pending') ? 'you have unanalysed changes' : 'since the previous analysis';
});
dash.draw('changes', (box) => {
box.replaceChildren();
const c = changeSets();
if (!c) return;
if (!c.sets.length) {
box.append(make('p', 'pg-note', c.a.code_analysed ? 'Your build code is the one last analysed. After the next analysis this lists what changed between the two, and how boss DPS and EHP moved.' : 'Each analysis from now on keeps the code it measured, so after the next one this lists every gear, passive and gem change, and how the numbers moved.'));
return;
}
c.sets.forEach((st) => {
const A = profileNow(st.from), B = profileNow(st.to);
const sec = make('div', 'nj-chset');
sec.append(make('h4', 'nj-chh', st.title));
if (A === undefined || B === undefined) { sec.append(make('p', 'pg-note', 'Reading the two builds\u2026')); box.append(sec); return; }
if (!A || !B) { sec.append(make('p', 'pg-err', 'One of the two build codes could not be read.')); box.append(sec); return; }
if (st.key === 'last') {
const h = historyOf(c.doc);
if (h.length >= 2) {
const p0 = h[h.length - 2], p1 = h[h.length - 1];
const pct = (x, y) => (x && y ? ((y / x - 1) * 100) : null);
const bits = [['Boss DPS', pct(p0.sus_dps, p1.sus_dps)], ['EHP', pct(p0.ehp, p1.ehp)], ['Biggest physical hit', pct(p0.phys, p1.phys)]].filter((b) => b[1] != null);
if (bits.length) {
const line = make('p', 'nj-chnums');
bits.forEach((b, i) => { if (i) line.append(' \u00b7 '); line.append(b[0] + ' '); line.append(make('b', b[1] >= 0 ? 'pg-good' : 'pg-bad', (b[1] >= 0 ? '+' : '') + b[1].toFixed(1) + '%')); });
sec.append(line);
}
}
}
const rows = diffProfiles(A, B);
if (!rows.length) sec.append(make('p', 'pg-note', 'No gear, passive or gem changes: only settings changed.'));
else {
const ul = make('ul', 'nj-chlist');
rows.forEach((r) => { const li = make('li'); li.append(make('b', null, r[0] + ': '), r[1]); ul.append(li); });
sec.append(ul);
}
box.append(sec);
});
});

let thenAt = null;
dash.draw('then_now', (el) => {
el.replaceChildren();
const h = historyOf(charDoc());
if (h.length < 2) { el.append(make('p', 'pg-note', 'After the next analysis you can compare it with this one here.')); return; }
const now = h[h.length - 1], past = h.slice(0, -1);
if (!thenAt || !past.some((p) => p.at === thenAt)) thenAt = past[0].at;
const then = past.find((p) => p.at === thenAt);
const when = (iso) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso).slice(0, 10); } };
const lab = make('label', 'nj-tn-pick'); lab.append('Compare the latest analysis with ');
const sel = make('select', 'nj-input'); sel.setAttribute('aria-label', 'Earlier analysis');
past.slice().reverse().forEach((p) => { const o = make('option', null, when(p.at)); o.value = p.at; if (p.at === thenAt) o.selected = true; sel.append(o); });
sel.addEventListener('change', () => { thenAt = sel.value; dash.draw('then_now'); });
lab.append(sel); el.append(lab);
const tbl = make('table', 'pg-tbl nj-tntbl');
const hd = make('tr'); ['', 'Then', 'Now', 'Change'].forEach((t) => hd.append(make('th', t ? 'pg-num' : null, t)));
const th = make('thead'); th.append(hd); tbl.append(th);
const tb = make('tbody');
[['Boss DPS', 'sus_dps'], ['Sheet DPS', 'sheet_dps'], ['EHP', 'ehp'], ['Life', 'life'], ['Biggest physical hit', 'phys'], ['Level', 'level']].forEach(([t, key]) => {
const a = then[key], b = now[key];
if (typeof a !== 'number' && typeof b !== 'number') return;
const tr = make('tr'); tr.append(make('td', 'pg-strong', t), make('td', 'pg-num', typeof a === 'number' ? fmtInt(a) : '\u2014'), make('td', 'pg-num', typeof b === 'number' ? fmtInt(b) : '\u2014'));
const ch = typeof a === 'number' && typeof b === 'number' && a ? (b / a - 1) * 100 : null;
tr.append(make('td', 'pg-num ' + (ch == null ? '' : ch >= 0 ? 'pg-good' : 'pg-bad'), ch == null ? '\u2014' : signPct(ch)));
tb.append(tr);
});
tbl.append(tb); el.append(tbl);
const ga = then.gear && typeof then.gear === 'object' ? then.gear : null, gb = now.gear && typeof now.gear === 'object' ? now.gear : null;
if (ga && gb) {
const slots = Array.from(new Set(Object.keys(ga).concat(Object.keys(gb)))).filter((s) => ga[s] !== gb[s]);
if (slots.length) {
const ul = make('ul', 'nj-tngear');
slots.forEach((s) => { const li = make('li'); li.append(make('b', null, s + ': '), (ga[s] || 'empty') + ' \u2192 ' + (gb[s] || 'empty')); ul.append(li); });
el.append(make('p', 'pg-sub', 'Gear swapped since then:'), ul);
} else el.append(make('p', 'nj-setnote', 'Same gear in every slot.'));
} else el.append(make('p', 'nj-setnote', 'Gear is compared for analyses from 21 Dec 2026 on.'));
});

function trackBox(box) {
const a = asObj((charDoc() || {}).analysis) || {};
if (a.basic || !a.done_at) return;
const T = (Array.isArray(a.track) ? a.track : []).filter((t) => t && Array.isArray(t.took) && t.took.length), fair = T.filter((t) => t.fair);
const el = make('div', 'nj-track'); el.append(make('div', 'nj-sh', 'Was the advice right?'));
if (!T.length) { el.append(make('p', 'pg-note', 'No record yet. Take some upgrades, update your code and analyse again: this then shows what they were meant to give against what they gave.')); box.append(el); return; }
const pc = (v) => (v == null ? '\u2014' : signPct(v));
if (fair.length) {
const n = fair.reduce((s, t) => s + t.took.length, 0), miss = (i) => { const v = fair.filter((t) => t.said[i] != null && t.got[i] != null).map((t) => Math.abs((1 + t.got[i] / 100) / (1 + t.said[i] / 100) - 1) * 100).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
const d = miss(0), e = miss(1);
el.append(make('p', null, n + (n === 1 ? ' upgrade' : ' upgrades') + ' checked. ' + [d != null ? 'DPS landed within ' + fmtDec(d) + '%' : '', e != null ? 'EHP within ' + fmtDec(e) + '%' : ''].filter(Boolean).join(', ') + ' of what was promised' + (fair.length > 2 ? ', typically.' : '. That is too few to judge by yet.')));
} else el.append(make('p', 'pg-note', 'Nothing can be judged yet: only uniques, gems and passives taken with nothing else changed can be compared fairly.'));
const ul = make('ul', 'nj-chlist');
T.slice(-5).reverse().forEach((t) => {
const li = make('li');
li.append(make('b', null, t.took.map((x) => x.n + (x.own ? ' (your own version)' : '')).join('; ')), ': promised ' + pc(t.said[0]) + ' DPS and ' + pc(t.said[1]) + ' EHP, got ' + pc(t.got[0]) + ' and ' + pc(t.got[1]) + '.');
if (!t.fair) li.append(make('span', 'pg-note', ' Not counted: ' + (t.why || 'other things changed') + '.'));
ul.append(li);
});
el.append(ul); box.append(el);
}
try { dash.draw('progress'); } catch (e) { /* not on this page */ } // main.js drew it before this was here

let cmpA = null, cmpB = null;
const cmpProfiles = {};
function cmpProfile(code) {
if (!code) return null;
if (cmpProfiles[code] !== undefined) return cmpProfiles[code];
cmpProfiles[code] = undefined;
decodeOnce(code).then((P) => { cmpProfiles[code] = P || null; dash.draw('compare'); });
return undefined;
}
function cmpDoc(id) {
if (id === 'main') return (rowsOf('maindoc') || [])[0] || null;
return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
dash.draw('compare', (el) => {
el.replaceChildren();
const r = rowsOf('roster') || [];
if (r.length < 2) { el.append(make('p', 'pg-note', 'Add a second character to compare two side by side.')); return; }
if (!r.some((x) => x.id === cmpA)) cmpA = r[0].id;
if (!r.some((x) => x.id === cmpB) || cmpB === cmpA) cmpB = (r.find((x) => x.id !== cmpA) || r[1]).id;
const pick = (val, set) => {
const s = make('select', 'nj-input'); s.setAttribute('aria-label', 'Character');
r.forEach((x) => { const o = make('option', null, x.name || x.id); o.value = x.id; if (x.id === val) o.selected = true; s.append(o); });
s.addEventListener('change', () => { set(s.value); dash.draw('compare'); });
return s;
};
const top = make('div', 'nj-cmp-pick');
top.append(pick(cmpA, (v) => { cmpA = v; }), make('span', 'nj-cmp-vs', 'vs'), pick(cmpB, (v) => { cmpB = v; }));
el.append(top);
const A = r.find((x) => x.id === cmpA), B = r.find((x) => x.id === cmpB);
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
const boss = (x) => num(x.sus_dps) != null ? x.sus_dps : num(x.dps_boss);
const rows = [['Class', (x) => [x.cls, x.asc].filter(Boolean).join(' \u00b7 '), false], ['Level', (x) => x.level, false], ['Main skill', (x) => x.main_skill, false],
['Boss DPS', boss, true], ['EHP', (x) => num(x.ehp), true], ['Life', (x) => num(x.life), true]];
const tbl = make('table', 'pg-tbl nj-cmptbl'), tb = make('tbody');
const hd = make('tr'); hd.append(make('th', null, ''), make('th', null, A.name || A.id), make('th', null, B.name || B.id));
const th = make('thead'); th.append(hd); tbl.append(th);
rows.forEach(([t, f, isNum]) => {
const a = f(A), b = f(B);
const tr = make('tr'); tr.append(make('td', 'pg-strong', t));
[[a, b], [b, a]].forEach(([v, w]) => {
const better = isNum && typeof v === 'number' && typeof w === 'number' && v > w;
tr.append(make('td', (isNum ? 'pg-num' : '') + (better ? ' pg-good' : ''), v == null || v === '' ? '\u2014' : isNum ? fmtInt(v) : String(v)));
});
tb.append(tr);
});
const da = cmpDoc(cmpA), db = cmpDoc(cmpB);
const pa = cmpProfile(da && da.code), pb = cmpProfile(db && db.code);
if (pa && pb) {
const order = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'];
order.forEach((s) => {
const ia = pa.items[s], ib = pb.items[s];
if (!ia && !ib) return;
const tr = make('tr', 'nj-cmpgear'); tr.append(make('td', null, s));
[ia, ib].forEach((it) => { const td = make('td', it ? 'nj-rar-' + it.rarity : null, it ? it.name : '\u2014'); if (it && it.base && it.base !== it.name) td.append(make('span', 'nj-cmpbase', ' ' + it.base)); tr.append(td); });
tb.append(tr);
});
} else if (pa === undefined || pb === undefined) {
const tr = make('tr'); const td = make('td', 'pg-note', 'Reading the gear\u2026'); td.colSpan = 3; tr.append(td); tb.append(tr);
}
tbl.append(tb); el.append(tbl);
});

function allUpgrades() {
const out = [];
const take = (id, name, doc) => {
const a = asObj(doc && doc.analysis) || {}, up = (a.detail && a.detail.upgrades) || [];
const got = (() => { const c = settingsNow().chars; const v = c && c[id] && c[id].got; return Array.isArray(v) ? v : []; })();
up.forEach((d) => { if (d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && got.indexOf(gotKey(d)) < 0) out.push({ id, name, d }); });
};
const m = (rowsOf('maindoc') || [])[0];
if (m && ownerView()) take('main', m.name || 'Duelist', m);
(charRows(rowsOf('uploads') || []) || []).forEach((u) => take(u.id, u.name, u));
return out;
}
let alertsSeenLocal = null;
function priceAlerts() {
const U = uniqMap(); if (!U) return null;
const seen = alertsSeenLocal || (settingsNow().uq_seen && typeof settingsNow().uq_seen === 'object' ? settingsNow().uq_seen : {});
const bud = budgetDiv(), out = [], have = new Set();
allUpgrades().forEach(({ id, name, d }) => {
if (noTrade(id) || id === 'sample') return;
uniquesIn([d.upgrade, d.detail].join(' ')).forEach((u) => {
if (!(u in U.m) || have.has(u + '|' + id)) return;
const now = U.m[u], was = typeof seen[u] === 'number' ? seen[u] : null;
const dropped = was != null && now <= was * 0.85, fits = now <= bud;
if (!fits) return;
if (was != null && !dropped) return;  // seen at this price already
have.add(u + '|' + id);
out.push({ u, now, was, dropped, char: name, id, d });
});
});
return out.sort((a, b) => (b.dropped - a.dropped) || (a.now - b.now));
}
dash.draw('price_alerts', (el) => {
el.replaceChildren();
el.hidden = true;
const A = priceAlerts();
if (!A || !A.length) return;
el.hidden = false;
el.append(make('div', 'nj-pa-h', 'Price alerts: ' + A.length + (A.length === 1 ? ' unique or Lineage gem' : ' uniques and Lineage gems') + ' from your upgrade lists fit your ' + fmtDiv(budgetDiv()) + ' div budget'));
const ul = make('ul', 'nj-pa');
A.slice(0, 6).forEach((x) => {
const li = make('li');
{ const p = pic(x.u, 'px-s'); if (p) li.append(p, ' '); } li.append(make('b', null, x.u), ' ' + (x.now < 10 ? x.now.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.now)) + ' div');
if (x.dropped) li.append(make('span', 'nj-pa-drop', ' down from ' + (x.was < 10 ? x.was.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.was))));
li.append(make('span', 'nj-setnote', ' \u00b7 ' + x.char + ', upgrade #' + x.d.rank));
ul.append(li);
});
el.append(ul);
const b = make('button', 'pg-btn', 'Seen these'); b.type = 'button';
b.title = 'Hide these until their price drops again';
b.addEventListener('click', async () => {
const U = uniqMap(); if (!U) return;
const cur = Object.assign({}, settingsNow().uq_seen || {});
A.forEach((x) => { cur[x.u] = U.m[x.u]; });
alertsSeenLocal = cur; dash.draw('price_alerts');
try { await saveSettings({ uq_seen: cur }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
alertsSeenLocal = null;
});
el.append(b);
});

let budAskOpen = false, budAskMsg = '', budAskT = 0;
dash.draw('bud_ask', (el) => {
const v = savedBudget(), M = metaRow(), built = M && M.budget_built > 0 ? M.budget_built : 0;
el.replaceChildren();
const solo = noTrade(), asking = budAskOpen || !v && !solo;
el.hidden = !asking && el.dataset.when === 'unset';
el.classList.toggle('ba-q', asking);
if (!asking) {
const row = make('div', 'ba-line'); if (solo) row.append(sy('search'), make('span', null, 'No trade: '), make('b', null, 'find or craft'), make('span', null, ' everything')); else row.append(sy('coin'), make('span', null, 'You have '), make('b', null, fmtDiv(v) + ' div'), make('span', null, ' to spend'));
const b = make('button', 'pg-btn ba-change', 'Change'); b.type = 'button';
b.addEventListener('click', () => { budAskOpen = true; budAskMsg = ''; dash.draw('bud_ask'); setTimeout(() => { const i = el.querySelector('.ba-in'); if (i) i.focus(); }, 0); });
row.append(b); if (budAskMsg) row.append(make('span', 'ba-ok', budAskMsg)); el.append(row);
if (!solo && built && Math.abs(built - v) > 0.001 && el.dataset.when !== 'unset') el.append(make('p', 'ba-note', 'The last analysis planned for ' + fmtDiv(built) + ' div. Press Analyse to plan again for ' + fmtDiv(v) + '.'));
return;
}
el.append(make('h2', 'ba-h', 'How many divines do you have?'), make('p', 'ba-sub', 'Your upgrade plan, Lineage gems and every trade search are kept to what you can afford. You can change it any time.'));
const f = make('form', 'ba-form'), i = make('input', 'nj-input ba-in'), s = make('button', 'nj-btn ba-save', 'Save');
i.type = 'number'; i.min = '0'; i.step = '0.5'; i.inputMode = 'decimal'; i.placeholder = 'e.g. 50'; i.setAttribute('aria-label', 'Divines you have'); if (v) i.value = String(v);
s.type = 'submit'; f.append(i, make('span', 'ba-unit', 'div'), s);
if (v || solo) { const c = make('button', 'pg-btn', 'Cancel'); c.type = 'button'; c.addEventListener('click', () => { budAskOpen = false; budAskMsg = ''; dash.draw('bud_ask'); }); f.append(c); }
f.addEventListener('submit', async (e) => {
e.preventDefault();
const m = await saveBudget(i, s);
if (solo && /^Saved/.test(m)) await setTrade(false);   // a budget means they trade after all
if (/^Saved/.test(m)) { budAskOpen = false; budAskMsg = 'Saved'; clearTimeout(budAskT); budAskT = setTimeout(() => { budAskMsg = ''; dash.draw('bud_ask'); }, 2500); } else budAskMsg = m;
dash.draw('bud_ask');
});
el.append(f);
if (!solo) {
const p = make('p', 'ba-sub ba-solo', 'Solo self-found, or still in the campaign with nothing to spend? '), n = make('button', 'pg-btn', 'I don\u2019t trade'); n.type = 'button';
n.addEventListener('click', async () => { n.disabled = true; budAskOpen = false; budAskMsg = ''; await setTrade(true); }); p.append(n); el.append(p);
}
if (budAskMsg && !/^Saved/.test(budAskMsg)) el.append(make('p', 'ba-err', budAskMsg));
});

const NOT_MAIN = new Set(["Alchemist's Boon", "Align Fate", "Ancestral Cry", "Ancestral Warrior Totem", "Animus Splinters", "Arcane Parry", "Archmage", "Arctic Armour", "Arctic Howl", "Assassin's Mark", "Attrition", "Barkskin", "Barrier Invocation", "Berserk", "Black Powder Blitz", "Blasphemy", "Blink", "Blood Boil", "Blood Reservoir", "Bloodhound's Mark", "Briarpatch", "Cadigan's Masterwork", "Called Shots", "Cast on Block", "Cast on Charm Use", "Cast on Critical", "Cast on Dodge", "Cast on Elemental Ailment", "Cast on Freeze", "Cast on Ignite", "Cast on Melee Kill", "Cast on Melee Stun", "Cast on Minion Death", "Cast on Shock", "Charge Regulation", "Cloak of Darkness", "Combat Frenzy", "Conductivity", "Convalescence", "Crackling Palm", "Curse on Block", "Defiance Banner", "Demon Magus", "Despair", "Discipline", "Dread Banner", "Elemental Conflux", "Elemental Invocation", "Elemental Weakness", "Enfeeble", "Eternal Rage", "Explosive Transmutation", "Ezomyte Standard", "Feral Invocation", "Ferocious Roar", "Fire Spell on Hit", "Flammability", "Fortifying Cry", "Freezing Mark", "Fulmination", "Future-Past", "Gelid Palm", "Ghost Dance", "Grim Bargain", "Hand of Chayula", "Harbinger of Madness", "Heart of Ice", "Herald of Ash", "Herald of Blood", "Herald of Chayula", "Herald of Ice", "Herald of Plague", "Herald of Thunder", "Herald of the Royal Queen", "Hollow Focus", "Hollow Form", "Hypothermia", "Impurity", "Infernal Cry", "Intimidate", "Into the Breach", "Iron Ward", "Jagged Edge", "Kalguuran Standard", "Karui Standard", "Keeper of the Flame", "Leylines", "Liberator's Chariot", "Life Remnants", "Lingering Illusion", "Lunar Blessing", "Magma Barrier", "Malice", "Mana Remnants", "Maraketh Standard", "Midnight Zenith", "Mirage Deadeye", "Mirror of Refraction", "Mortar Cannon", "Overwhelming Presence", "Plague Bearer", "Pounce", "Projected Mirage", "Purity of Fire", "Purity of Ice", "Purity of Lightning", "Pyromantic Pact", "Reaper's Invocation", "Remnants of Kalguur", "Repulsion", "Sanguine Revelry", "Savage Fury", "Scapegoat", "Scavenged Plating", "Scrap Collector", "Seething Metal", "Seismic Cry", "Shard Scavenger", "Siphon Elements", "Sniper's Mark", "Sorcery Ward", "Spell Totem", "Spellslinger", "Spirit Vessel", "Spirits of Solerai", "Summon Squire", "Temporal Chains", "Temporal Rift", "Thundergod's Wrath", "Time of Need", "Trail of Caltrops", "Trinity", "Vaal Standard", "Virtuous Barrier", "Void Illusion", "Voltaic Mark", "Vulnerability", "War Banner", "Weaver's Trap", "Whispers of the Damned", "Wildwood's Gifts", "Wind Dancer", "Withering Presence"]);
function mainCands(groups) { return (groups || []).filter((g) => g.on !== false && !g.src && g.active && g.active.length && !NOT_MAIN.has(g.active[0].name)); }
function pickMain(groups, sel) {
const ok = mainCands(groups); if (!ok.length) return null;
if (sel && ok.indexOf(sel) >= 0 && sel.supports.length) return { g: sel, ties: [] };
const top = Math.max(...ok.map((g) => g.supports.length)), tied = ok.filter((g) => g.supports.length === top);
return { g: tied[0], ties: tied.length > 1 ? tied.map((g) => g.active[0].name) : [] };
}
let mainAskSel = '', mainAskT = 0, mainAskN = 0;
function mainAskNow() {
const M = metaRow(), doc = typeof charDoc === 'function' ? charDoc() : null; if (!M || !M.code) return null;
const c = profileCache[M.id];
if (!c || c.code !== M.code || !c.P) { if (typeof wornItems === 'function') wornItems(); return null; }
const opts = Array.from(new Set(mainCands(c.P.groups).map((g) => g.active[0].name)));
const saved = (doc && opts.indexOf(doc.main_pick) >= 0 && doc.main_pick) || '', key = M.id + ':' + M.code.length;
if (mainAskSel.split('|')[0] !== key) mainAskSel = key + '|' + saved;
return { M, opts, saved, pick: mainAskSel.split('|')[1] || '' };
}
dash.draw('main_ask', (el) => {
const S = mainAskNow(); el.replaceChildren();
if (!S) { // the build is still being read: look again until it is there 
el.style.display = 'none'; clearTimeout(mainAskT);
if (metaRow() && metaRow().code && mainAskN++ < 40) mainAskT = setTimeout(() => dash.draw('main_ask'), 500);
return;
}
mainAskN = 0;
el.style.display = S.opts.length ? '' : 'none';
const lab = make('label', 'ma-line'), sel = make('select', 'nj-input nj-select ma-sel');
[''].concat(S.opts).forEach((n) => { const o = make('option', null, n || (S.opts.length > 1 ? 'Automatic: the skill with the most damage' : 'Automatic: ' + S.opts[0])); o.value = n; o.selected = n === S.pick; sel.append(o); });
sel.setAttribute('aria-label', 'Main skill to measure');
sel.addEventListener('change', () => { mainAskSel = mainAskSel.split('|')[0] + '|' + sel.value; });
lab.append(sy('swords'), make('span', null, 'Measuring for'), sel); el.append(lab);
});
async function mainAskSave() {
const S = mainAskNow(); if (!S || S.pick === S.saved) return;
try { await writeCharDoc(S.M, { main_pick: S.pick }); } catch (e) { /* the analysis picks by itself then */ }
}

const DONE_CARDS = [], doneShown = new Set();
function analysisDone(id, name, at, took) {
const key = id + '|' + (at || ''), had = DONE_CARDS.find((c) => c.id === id);
if (doneShown.has(key)) { if (had && took && !had.took) { had.took = took; dash.draw('done_cards'); } return; } // both callers may tell of the same run
doneShown.add(key);
const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1);
DONE_CARDS.push({ id, name: name || 'your character', took: took || 0 });
dash.draw('done_cards');
}
function doneClose(id) { const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1); dash.draw('done_cards'); }
dash.draw('done_cards', (el) => {
el.replaceChildren();
DONE_CARDS.forEach((c) => {
const r = (rowsOf('roster') || []).find((x) => x.id === c.id) || {};
const box = make('div', 'dn-card'), x = make('button', 'nj-askx', '\u2715'), t = make('div', 'dn-t');
x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => doneClose(c.id));
const tick = make('span', 'dn-tick', '\u2713'); tick.setAttribute('aria-hidden', 'true');
t.append(make('b', null, 'Analysis done'), make('span', null, r.name || c.name));
const head = make('div', 'dn-head'); head.append(tick, t, x); box.append(head);
const dps = r.id === 'main' ? r.dps_boss : r.sus_dps, big = (v) => (v >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)), nx = typeof cardNext === 'function' ? cardNext(c.id) : null;
const st = make('div', 'dn-st');
[[dps, 'boss DPS', big], [r.ehp, 'EHP', fmtInt], [c.took || null, 'taken', mmss]].forEach(([v, k, f]) => { if (v == null) return; const s = make('span'); s.append(make('b', null, f(v)), ' ' + k); st.append(s); });
if (st.childNodes.length) box.append(st);
if (nx) { const n = make('p', 'dn-next'); n.append(make('b', null, 'Next: '), nx.text + (nx.gain ? ' (' + nx.gain + ')' : '')); n.title = nx.full; box.append(n); }
const go = make('button', 'pg-btn nj-analyse', 'See the result'); go.type = 'button';
go.addEventListener('click', () => {
doneClose(c.id); document.querySelectorAll('.nj-keys').forEach((k) => { k.hidden = true; });
openChar(c.id === 'main' ? null : c.id); selectTab('overview');
});
box.append(go); el.append(box);
});
});

let svPeek = false, svLocal = null;
function svSimple() { if (svPeek) return false; const v = svLocal || settingsNow().view; return v === 'simple'; }
const SV_TABS = ['overview', 'upgrades', 'skills', 'tree'];
const svOn = () => (TABS.find((b) => b.classList.contains('on')) || { dataset: {} }).dataset.tab;
let svWas = null;
function svApply() {
const on = svSimple(), tab = svOn();
document.querySelectorAll('.pg').forEach((e) => { e.classList.toggle('sv-on', on); e.classList.toggle('sv-home', on && tab === 'overview'); });
if (PORTAL.nav) PORTAL.nav.classList.toggle('sv-nav', on); // on a phone the tab bar sits outside the view
if (on !== svWas) { // the simple tree shows the tree to aim for; the full one opens on the tree as it is
if (on || svWas) { TM.plan = on ? 'rec' : 'cur'; TM.show = 'all'; TM.q = ''; tmSync(); ['tree_map', 'tm_plan_msg', 'tree_picks', 'tm_find_msg'].forEach((n) => dash.draw(n)); }
svWas = on; SV_DRAWS.forEach((n) => dash.draw(n));
}
}
function gnMark(v) { const at = v === 'char' || v === 'basic' ? 'home' : v; document.querySelectorAll('.gn-b').forEach((b) => { if (b.dataset.go === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
const SV_DRAWS = ['simple_view', 'sv_gear', 'sv_tree', 'sv_ups', 'view_switch', 'chk', 'log_list'];
function svTab(id, jump) {
if (VIEW === 'char' && svSimple()) {
const el = jump && document.getElementById(jump);
if (SV_TABS.indexOf(id) < 0 || (jump && (id === 'overview' || (el && !el.getClientRects().length)))) svPeek = true;
}
svApply();
}
function gnFit() {
document.querySelectorAll('.pg').forEach((pg) => {
let h = window.innerHeight; for (let p = pg.parentElement; p; p = p.parentElement) if (p.clientHeight > 300 && p.clientHeight < h && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) h = p.clientHeight;
pg.style.setProperty('--gn-h', Math.round(h / (pg.classList.contains('nj-large') ? 1.1 : 1)) + 'px');
});
}
window.addEventListener('resize', gnFit); [0, 400, 2000].forEach((t) => setTimeout(gnFit, t)); document.addEventListener('change', () => setTimeout(gnFit, 50));
function svView(v) { gnMark(v); if (v !== 'char' && svPeek) { svPeek = false; svApply(); dash.draw('view_switch'); } } // a peek at the full page ends when you leave the character
function svReset() { svPeek = false; if (svSimple() && SV_TABS.indexOf(svOn()) < 0) selectTab('overview'); svApply(); SV_DRAWS.forEach((n) => dash.draw(n)); }
async function svSet(v) {
svLocal = v; svReset();
const pg = document.querySelector('.pg'); if (pg && pg.scrollIntoView) pg.scrollIntoView({ block: 'start' });
await saveSettings({ view: v }); svLocal = null; svApply(); dash.draw('view_switch');
}
dash.draw('view_switch', (el) => {
el.replaceChildren(make('span', 'vh', 'Dashboard view')); svApply();
const cur = svSimple() ? 'simple' : 'full';
[['simple', 'Simple', 'The short version of every page: what to do, without the numbers behind it'], ['full', 'Details', 'Every tab, number and setting']].forEach(([v, t, tip]) => {
const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button'; b.title = tip; b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
b.addEventListener('click', () => { if (cur !== v) svSet(v); }); el.append(b);
});
});

const TERMS = {
dps: ['DPS', 'Damage per second: how fast you kill things. +10% DPS means a boss dies about 10% faster.'],
boss: ['Boss DPS', 'The damage you can really keep up in a long boss fight. It leaves out buffs that run out or that a boss does not let you use.'],
sheet: ['Sheet DPS', 'What Path of Building shows with every buff in the build switched on at once. It is usually higher than what you get in a fight, so use it only to compare.'],
ehp: ['EHP', 'Effective hit points: roughly how much damage it takes to kill you, counting life, armour, evasion and resistances. Higher is safer.'],
life: ['Life', 'What keeps you alive. When it reaches 0 you die, and most other defences only slow that down.'],
chaosres: ['Chaos resistance', 'How much less chaos damage you take. It stops at 75%, and it is the one most builds forget.'],
hit: ['Biggest hit you survive', 'The largest single hit of that type you live through from full life. If a boss slam is bigger than this, you die in one go.'],
es: ['Energy shield', 'A second pool on top of life. Hits take it first, and it recharges by itself once you have not been hit for a moment.'],
ward: ['Runic Ward', 'Your last line of defence. A hit that would kill you leaves you on 1 life instead, and your ward takes the rest.'],
mana: ['Mana', 'What your skills cost to use. If it runs out, you cannot use them until it comes back.'],
spirit: ['Spirit', 'The pool that keeps auras and other always-on buffs running. If they need more than you have, one of them will not start.'],
div: ['div', 'Divine Orbs, the currency most good items are priced in. \u201cUp to 30 div\u201d is the most the trade search will show, not the item\u2019s price.'],
points: ['Points', 'Passive tree points. You get one for each level, and swapping one out costs gold.'],
about: ['\u2248', 'About: worked out from other measurements, or measured in a slightly different setup. A good guide, not an exact figure.'],
plan: ['Not in your plan', 'It was measured and it helps, but the plan found something better overall. The trade-off line says why.']
};
let termAt = null; // { key, x, y, from }
function termOpen(key, el) { const r = el.getBoundingClientRect(); termAt = termAt && termAt.from === el ? null : { key, from: el, x: r.left, y: r.bottom + 6, at: Date.now() }; dash.draw('term_pop'); }
function termClose() { if (termAt) { termAt = null; dash.draw('term_pop'); } }
function termBtn(key, text) { const b = make('button', 'term', text || TERMS[key][0]); b.type = 'button'; b.dataset.term = key; b.setAttribute('aria-label', (text || TERMS[key][0]) + ': what does this mean?'); return b; }
function termList() { const d = make('details', 'sv-words'); d.append(make('summary', null, 'What the words mean')); const l = make('dl'); Object.keys(TERMS).forEach((k) => l.append(make('dt', null, TERMS[k][0]), make('dd', null, TERMS[k][1]))); const own = new Set(Object.values(TERMS).map((t) => t[0])); GLOSS.filter((g) => !own.has(g[1])).sort((a, b) => a[1].localeCompare(b[1])).forEach((g) => l.append(make('dt', null, g[1]), make('dd', null, g[2]))); d.append(l); return d; }
dash.draw('term_pop', (el) => {
el.replaceChildren(); el.style.display = termAt ? '' : 'none';
if (!termAt) return;
const T = termAt.def ? termAt.def.slice(1) : TERMS[termAt.key]; el.append(make('b', null, T[0]), make('p', null, T[1]));   // def: a word of terms.js
const w = Math.min(300, innerWidth - 24), h = el.offsetHeight || 120;
el.style.width = w + 'px'; el.style.left = Math.max(12, Math.min(termAt.x, innerWidth - w - 12)) + 'px';
el.style.top = (termAt.y + h > innerHeight - 90 ? Math.max(12, termAt.y - h - 44) : termAt.y) + 'px';
});
dash.draw('term_list', (el) => { el.replaceChildren(termList()); });
document.addEventListener('click', (e) => {
const t = e.target.closest && e.target.closest('[data-term], .gt-dps, .gt-ehp, .pg .nj-fits-off');
if (!t || (t.closest('button, a, summary') && !t.dataset.term)) { if (!e.target.closest('.term-pop')) termClose(); return; }
if (t.classList.contains('nj-fits-off') && t.textContent !== TERMS.plan[0]) { termClose(); return; }
termOpen(t.dataset.term || (t.classList.contains('gt-dps') ? (/sheet/.test(t.textContent) ? 'sheet' : 'dps') : t.classList.contains('gt-ehp') ? 'ehp' : 'plan'), t);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') termClose(); });
window.addEventListener('scroll', () => { if (termAt && Date.now() - termAt.at > 400) termClose(); }, { passive: true, capture: true });

const SV_WHY = [[/resist/i, 'Every percent short means more damage from each hit of that type.'], [/max hit|hit survived/i, 'One big hit can kill you from full life. More life, armour or resistances raise it.'], [/spirit/i, 'Your always-on buffs need more Spirit than you have, so one of them will not start.'], [/strength|dexterity|intelligence|attribute/i, 'Too low to use something you have equipped, so it may stop working.'], [/mana/i, 'You can run out of mana in a long fight and stop attacking.'], [/life regen|recover|leech/i, 'You get little life back during a fight, so damage adds up.']];
function svCard(d, n, more) {
const card = upCard(d, n, { actions: (a) => { if (more) more(a, d); const b = make('button', 'nj-donebtn'); b.type = 'button'; b.append(sy('ring0'), 'Done'); b.addEventListener('click', async () => { b.disabled = true; await setDone(d, true); SV_DRAWS.forEach((n) => dash.draw(n)); }); a.append(b); } });
if (d.gain_map == null && d.gain_ehp == null) card.querySelectorAll('.gt-zero').forEach((g) => { g.textContent = 'Gain not measured'; });
return card;
}
function svCards(list, rows, more) { rows.forEach((d, i) => { window.guideSplit(list, rows, i); list.append(svCard(d, stepNo(d) || i + 1, more)); }); }
function svSide(box, tree, title, none, more, full) {
if (!full) box.replaceChildren(); if (!svSimple()) return;
const all = openUpgrades(tree); if (!all) return;
if (tree) {   // DPS, Balanced or EHP
const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy(full ? 'tree' : 'up'), title); s.append(h, b); b.append(l);
passBox(l, { key: full ? 'svu' : 'side', show: full ? 5 : 2, redraw: () => dash.draw(full ? 'sv_ups' : 'sv_tree'), card: (d, n) => svCard(d, n, more) }); laterList(b, true); if (full) doneList(b, true); box.append(s); return;
}
if (full && upGoal()) {   // sorted by what each one gains, the same list as in Details
const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy(tree ? 'tree' : 'swords'), title); s.append(h, b); b.append(l);
upRanked(l, tree, { key: 'svs' + tree, show: 5, redraw: () => dash.draw('sv_ups'), more, brief: true }); doneList(b, tree); box.append(s); return;
}
const [rows, mb] = upMore((full ? 'svu' : 'side') + tree, all, full ? 5 : 3, () => dash.draw(full ? 'sv_ups' : tree ? 'sv_tree' : 'sv_gear')), s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist');
h.append(sy(full ? (tree ? 'tree' : 'swords') : 'up'), title); s.append(h, b); if (!rows.length) b.append(make('p', 'pg-note', none)); svCards(l, rows, more); { const fn = focusNote(rows); if (fn) b.append(make('p', 'pg-note up-fnote', fn)); } b.append(l); if (mb) b.append(mb); laterList(b, tree); if (full) doneList(b, tree); box.append(s);
}
function svShow(a, d) {   // to the passive on the map

const ids = d.nodes && d.nodes.add || []; if (!ids.length) return;
const b = make('button', 'pg-btn upc-link'); b.type = 'button'; b.append(sy('tree'), 'Show me'); b.addEventListener('click', () => { if (svOn() !== 'tree') selectTab('tree'); TM.traceNext = ids.map(Number); tmGoTo(Number(ids[ids.length - 1]), false); }); a.append(b);
}
dash.draw('sv_gear', (box) => svSide(box, false, 'What to change', 'Nothing here needs changing right now.'));
dash.draw('sv_tree', (box) => svSide(box, true, 'Passives to change', 'No passives to change right now.', svShow));
dash.draw('sv_ups', (box) => {
box.replaceChildren();
svSide(box, false, 'Gear and gems', 'Nothing left to buy or swap.', null, true);
svSide(box, true, 'Passive tree', 'No passives to change right now.', svShow, true);
});
const POOLS = [['es', 'es', 'Energy shield'], ['ward', 'ward', 'Runic Ward'], ['mana', 'drop', 'Mana']];
const poolWait = {};
function pools() {
const M = metaRow(); if (!M || !M.code) return null;
const c = profileCache[M.id];
if (!c || c.code !== M.code) {
if (poolWait[M.id] !== M.code) { poolWait[M.id] = M.code; const id = M.id, code = M.code; decodeBuild(code).then((x) => { profileCache[id] = { code, P: parseProfile(x) }; }).catch((e) => { profileCache[id] = { code, err: (e && e.message) || 'unknown error' }; }).then(() => { ['kpi_pool', 'simple_view'].forEach((n) => dash.draw(n)); }); }
return null;
}
const s = (c.P && c.P.stats) || {}, v = (k) => (isFinite(s[k]) ? s[k] : null);
return { es: v('EnergyShield'), ward: v('Ward'), mana: v('Mana'), esR: v('EnergyShieldRegenRecovery'), wardR: v('WardRegenRecovery'), manaR: v('ManaRegenRecovery') };
}
function poolSub(k, p) {
if (p[k] == null) return 'Not in this build code';
if (!p[k]) return 'None on this build';
const r = p[k + 'R']; return r ? '+' + Math.round(r * 10) / 10 + ' a second' : k === 'es' ? 'On top of your life' : 'No regeneration';
}
dash.draw('kpi_pool', (el) => {
const x = POOLS.find((q) => q[0] === el.dataset.k), p = pools(), h = make('div', 'pg-kl'); h.append(sy(x[1]), termBtn(x[0], x[2]));
el.replaceChildren(h, make('div', 'pg-kn', !p || p[x[0]] == null ? '\u2014' : fmtInt(p[x[0]])), make('div', 'pg-kd', p ? poolSub(x[0], p) : ''));
});
function topSteps(n) {
const M = metaRow() || {}, run = M.code_changed && !M.basic, out = nextSteps(rowsOf('c_checks') || [], openAll(), doneMap(), n);
if (run) out.unshift({ run: true, sym: 'spark', upgrade: 'Analyse your new build', why: 'Your build code changed after the last analysis, so the steps below are for the old one.' });
return out.slice(0, n);
}
function weakStep(p, c, next) {
const k = (/^(\w+) resist/i.exec(c.check) || [])[1], at = next.findIndex((d) => k && (d.helps || []).indexOf(k.toLowerCase()) >= 0);
if (at >= 0) { p.append(make('p', 'sv-at', 'Step ' + (at + 1) + ' above ' + 'helps with this.')); return; }
const f = weakFix(c); if (!f) return;
const b = f.btn(), h = b.querySelector('b'); if (h) { h.textContent = 'See'; if (h.nextSibling) h.nextSibling.textContent = ' what ' + h.nextSibling.textContent.trim(); } p.append(b);
}
function fixCard(d, i) {   // the same row as an upgrade, for a step that is not one
const card = make('article', 'upc'), p = make('div', 'upc-p'), b = make('div', 'upc-b'), t = make('div', 'upc-t'), h = make('b'), a = make('div', 'upc-a'); card.dataset.rank = d.rank || 'run';
p.append(pic('', 'px-l', d.sym)); h.append(make('span', 'upc-n', i + '\u2002'), d.upgrade); t.append(h); b.append(t);
if (d.have) { const g = make('div', 'gts'), s = make('span', 'gt'); s.append(sy('warn'), d.have); g.append(s); b.append(g); }
b.append(make('p', 'upc-l', d.why));
if (d.run) { const r = make('button', 'pg-btn', 'Analyse'); r.type = 'button'; r.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(r); }
else { const x = make('button', 'nj-donebtn'); x.type = 'button'; x.append(sy('ring0'), 'Done'); x.addEventListener('click', async () => { x.disabled = true; await setDone(d, true); SV_DRAWS.forEach((k) => dash.draw(k)); }); a.append(x); }
b.append(a); card.append(p, b); return card;
}
dash.draw('simple_view', (box) => {
box.replaceChildren();
if (!svSimple()) return;
const L = (rowsOf('c_live') || [])[0], R = (rowsOf('c_run') || [])[0], ups = rowsOf('c_upgrades');
if (!ups || !R) { box.append(make('p', 'pg-note', 'Loading\u2026')); return; }
const basic = !!whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a.basic;
const panel = (sym, title, sub) => { const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'); h.append(sy(sym), title); if (sub) b.append(make('p', 'pg-sub', sub)); s.append(h, b); box.append(s); return b; };
const todo = openAll(), next = topSteps(3);
let co = false; if (!basic) { const c = make('section', 'co'); co = coachBox(c); if (co) box.append(c); }
const nb = panel('up', next.length === 1 ? 'Your next step' : next.length ? 'Your next ' + next.length + ' steps' : 'Your next steps', focusNote(next.filter((d) => !d.sym)));
if (!next.length) nb.append(make('p', 'pg-note', basic ? 'The quick result found nothing urgent. The deep analysis above finds and measures your upgrades.' : 'Nothing left on your list. Change your build in game, press Update code under More, and analyse again.'));
const list = make('div', 'nj-nextlist'); nb.append(list);
next.forEach((d, i) => {
if (d.sym) { list.append(fixCard(d, i + 1)); return; }
const c = svCard(d, i + 1, svShow);
if (d.helps && d.helps.length) { const l = c.querySelector('.upc-l'), w = 'Your ' + (d.helps.length > 1 ? d.helps.slice(0, -1).join(', ') + ' and ' : '') + d.helps[d.helps.length - 1] + ' resistance ' + (d.helps.length > 1 ? 'are' : 'is') + ' under the cap, and this closes more of the gap than any other step.'; if (l) l.textContent = w; }
list.append(c);
});
if (todo.some((d) => !next.some((x) => Number(x.rank) === Number(d.rank)))) { const b = make('button', 'pg-btn up-morebtn', 'See all ' + todo.length + ' upgrades'); b.type = 'button'; b.addEventListener('click', () => selectTab('upgrades')); nb.append(b); }

const now = L || {}, n = (v) => typeof v === 'number' && v > 0;
const stats = make('section', 'sv-stats');
const stat = (sym, key, label, v, sub) => { if (!n(v)) return; const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy(sym), termBtn(key, label)); const nv = make('div', 'sv-n', shortNum(v)); if (v >= 1e6) nv.title = fmtInt(v); c.append(h, nv, make('p', null, sub)); stats.append(c); };
const boss = basic ? null : now.dps || R.sus_dps, sheet = now.sheet || R.sheet_dps; // the basic check only has the sheet
if (n(boss)) stat('swords', 'boss', 'Boss DPS', boss, 'How fast you kill bosses'); else stat('swords', 'sheet', 'Sheet DPS', sheet, 'Path of Building\u2019s number. The deep analysis works out your real boss damage');
if (basic && !n(sheet)) { const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy('swords'), termBtn('dps', 'DPS')); c.append(h, make('div', 'sv-n', '\u2014'), make('p', null, 'Not in this build code. The deep analysis works it out')); stats.append(c); }
stat('shield', 'ehp', 'EHP', now.ehp || R.ehp, 'How much damage you can take');
const put = (sym, key, label, v, sub) => { const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy(sym), termBtn(key, label)); c.append(h, make('div', 'sv-n', v), make('p', null, sub)); stats.append(c); };
const pl = pools(), life = R.life > 1 ? R.life : 0;   // a build on 1 life lives off its energy shield
if (life) put('heart', 'life', 'Life', fmtInt(life), 'What you have left when a hit gets through');
const cr = (rowsOf('c_checks') || []).find((c) => /^chaos resist/i.test(c.check) && typeof c.value === 'number');
if (cr && !co) put('chaos', 'chaosres', 'Chaos resistance', cr.value + '%', cr.value >= (cr.target || 75) ? 'Capped' : 'Aim for ' + (cr.target || 75) + '%');
const df = (rowsOf('c_defence') || []).filter((d) => n(d.max_map)).sort((a, b) => a.max_map - b.max_map)[0];
if (df && !co) stat('burst', 'hit', 'Biggest ' + String(df.type).toLowerCase() + ' hit', df.max_map, 'Your weak spot: a bigger ' + String(df.type).toLowerCase() + ' hit kills you');
if (pl) POOLS.filter(([k]) => pl[k] > (k === 'mana' ? 0 : 0.1 * (life + (pl.es || 0)))).slice(0, Math.max(0, 6 - stats.children.length)).forEach(([k, sym, label]) => put(sym, k, label, fmtInt(pl[k]), poolSub(k, pl)));
if (stats.children.length) box.append(stats);

const ord = { bad: 0, warn: 1 }, weak = (rowsOf('c_checks') || []).filter((c) => c.status in ord).sort((a, b) => ord[a.status] - ord[b.status]);
const bad = weak.filter((c) => !next.some((d) => d.fix && d.fix.check === c.check));   // a step above already says it
if (bad.length || !weak.length) {
const fb = panel(bad.length ? 'warn' : 'ok', bad.length ? 'Weak spots' : 'No weak spots found', bad.length ? '' : 'Every check on this build passes.');
bad.slice(0, 4).forEach((c) => {
const p = make('div', 'sv-fix'), h = make('div'), u = c.unit || '', val = (v) => (typeof v === 'number' ? fmtInt(v) : String(v)) + u, why = SV_WHY.find(([re]) => re.test(c.check));
h.append(statSym(c.check) || sy('warn'), make('b', null, c.check));
if (c.value != null && c.target != null) h.append(make('span', null, /spirit/i.test(c.check) && c.value > c.target ? 'your buffs need ' + val(c.value) + ', you have ' + val(c.target) : val(c.value) + ', aim for ' + val(c.target)));
p.append(h, make('p', null, why ? why[1] : firstSentence(c.note || ''))); weakStep(p, c, next); fb.append(p);
});
if (bad.length > 4) fb.append(make('p', 'pg-note', (bad.length - 4) + ' more under Details.'));
}

if (window.mapPanel && focusKey() !== 'boss') { const mb = panel('map', 'Mapping score'); if (!window.mapPanel(mb, true)) mb.parentElement.remove(); }
if (window.wayPanel && focusKey() !== 'boss') { const wb = panel('search', 'Waystones to skip'); wb.classList.add('wy'); if (!window.wayPanel(wb, true)) wb.parentElement.remove(); }

const foot = make('div', 'sv-foot'), all = make('button', 'pg-btn', 'Show details'); all.type = 'button'; all.addEventListener('click', () => svSet('full'));
foot.append(termList(), all, make('span', 'pg-note', 'The numbers behind every upgrade, all settings, and a page to try changes.')); box.append(foot);
});
dash.onData(svApply);
dash.onData(() => {
const M = metaRow(), k = document.querySelector('#kpis'), b = k && k.querySelector('#kpi-saved .term'), on = !!(M && M.basic); if (!b || k.classList.contains('kp-quick') === on) return;
k.classList.toggle('kp-quick', on); b.textContent = on ? 'Sheet DPS' : 'Boss DPS now'; b.dataset.term = on ? 'sheet' : 'boss'; b.parentElement.title = on ? 'From your build code, with every buff on' : 'What the build can keep up against a Pinnacle boss';
});

document.querySelectorAll('.nj-sw-any input').forEach((el) => {
el.addEventListener('input', () => document.querySelectorAll('.pg').forEach((p) => setAccentVars(p, el.value)));
el.addEventListener('change', async () => {
if (el.parentElement.dataset.any === 'set') { await saveSettings({ accent: el.value }); dash.draw('home_cards'); } else await saveChar({ accent: el.value });
applyTheme();
});
});

window.gearMore = (it, card, meta, ul, up, foot) => {
card.classList.toggle('nj-corr', !!it.corrupted);
const state = (cls, t) => { const d = make('div', 'nj-tstate ' + cls, t); ul.parentNode.append(d); };
if (it.corrupted) state('nj-corrt', it.corrupted === 2 ? 'Twice Corrupted' : 'Corrupted');
if (it.sanctified) state('nj-sanct', 'Sanctified');
if (it.mirrored) state('nj-mirr', 'Mirrored');
const sb = slotBest(it.slot, up), v = make('p', 'sv-verdict' + (sb ? ' up' : ''), sb ? 'Upgrade found: +' + (Math.round(sb.g * 10) / 10) + '% ' + ((sb.u.gain_map || 0) >= (sb.u.gain_ehp || 0) ? 'DPS' : 'EHP') : 'Keep it: no upgrade suggested'); if (up.length) meta.after(v);
const socks = String(it.src || '').split('\n').map((l) => /^\s*Rune: *(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => m[1]);
if (!socks.length) return;
const w = make('div', 'nj-runes'), full = socks.filter((n) => n !== 'None').length; w.append(make('span', 'nj-runes-h', 'Sockets ' + full + ' / ' + socks.length));
socks.forEach((n) => { const e = n === 'None', r = make('div', 'nj-rune' + (e ? ' empty' : '')); r.append(e ? make('i') : pic(n, 'px-xs', 'gem'), make('span', null, e ? 'Empty socket' : n)); w.append(r); });
(foot || ul.parentNode).append(w);
};

const X_OWN = {
'support gems|supports|support gem|support': 'Gems you socket beside a skill gem. Each one changes how that skill works, for example more damage or a larger area.',
'skill gems|skills|skill gem': 'Gems that give you a skill to use: an attack, a spell, a minion or a buff.',
'spirit gems|auras|buffs|spirit buffs': 'Always-on effects. Each one keeps some of your Spirit for as long as it runs.',
'main skill': 'The skill this build does most of its damage with. The damage figures are for this one.',
'gear & skills|gear': 'What you wear and the skills you use, with the best upgrade marked on each piece.',
'upgrades': 'Everything worth changing on this character, best order first.',
'try changes|try': 'Swap items, gems and passives and see what each change does, without touching your character.',
'passive tree|tree|passives': 'The points you get from levelling. Green shows what to take and red what to drop.',
'overview': 'The short answer: how strong you are now, and what to do next.',
'analyse': 'Runs the build through Path of Building again and works out new upgrades. Use it after you change gear, gems or passives.',
'mapping': 'Puts clear speed and everyday survival first.', 'bosses': 'Puts single-target damage in long fights first.', 'both': 'Weighs mapping and bosses the same.',
'plan order': 'The order to do them in. Each step is measured on top of the ones before it.',
'sockets': 'Slots on an item that hold runes and soul cores.', 'empty socket': 'A free slot: put a rune or soul core in it for a bonus.',
'corrupted|corruption': 'Changed unpredictably by a Vaal Orb, or found that way. Most crafting no longer works on it. Wearing it has no downside.', 'twice corrupted': 'Corrupted a second time. Crafting no longer works on it.',
'desecrated|desecration': 'A mod added by an abyssal bone and revealed at the Well of Souls. An item with one cannot be desecrated again.',
'fractured': 'Locked onto the item for good. Crafting cannot remove or change it.',
'conquerors of wraeclast|conquerors': 'A mod from this league\u2019s Reforging Bench: a Forgemark, which comes out fractured, or a Bloodmark.',
'sanctified': 'Each of its mods was multiplied by a random amount, from 78% to 122%. Most crafting no longer works on it.', 'mirrored': 'A copy of another item. Most crafting does not work on it.',
'crafted': 'Guaranteed by an essence or alloy instead of rolled at random. An item can only have one.', 'bonded': 'An extra effect some runes and idols have. Only a character with the Shaman\u2019s Wisdom of the Maji passive gets it.',
'prefix|prefixes': 'One of the two kinds of mod. A rare item holds up to three prefixes: mostly life, defences and flat damage.',
'suffix|suffixes': 'One of the two kinds of mod. A rare item holds up to three suffixes: mostly resistances, attributes and speed.',
'implicit': 'A mod that comes with the item\u2019s base type. It does not use up a prefix or suffix.', 'enchantment': 'An extra line, usually from corruption, that does not use up a prefix or suffix.',
'notable': 'A bigger passive at the centre of a cluster.', 'keystone': 'A passive that changes how your character works, with a real downside.', 'weapon set 1|weapon set 2|weapon set 3': 'You can carry more than one weapon set, each with its own passives. The game swaps to the set a skill uses.',
'frenzy charges|frenzy charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them, as Eviscerate does to strike more times.',
'power charges|power charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them.', 'endurance charges|endurance charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them.',
'runic ward|ward': TERMS.ward[1], 'energy shield': TERMS.es[1], 'life': 'Your health. At zero, you die.', 'dps': TERMS.dps[1], 'ehp': TERMS.ehp[1], 'spirit': TERMS.spirit[1], 'mana': TERMS.mana[1], 'div': TERMS.div[1], 'boss dps|boss dps now': TERMS.boss[1], 'sheet|sheet dps': TERMS.sheet[1],
'after your next steps': 'Boss DPS once every step in your plan is done.', 'biggest physical hit|biggest chaos hit|biggest fire hit|biggest cold hit|biggest lightning hit': TERMS.hit[1],
'cheaper option': 'A lower roll of the upgrade above it: less gain, but easier to find and afford.', 'weak spots': 'What is most likely to get this character killed.',
'no measured change': 'Path of Building shows no difference on its own. It can still matter: the reason is written on the card.',
'search trade': 'Opens the official trade site with this item already filled in.', 'omens|omen': 'Items that change what your next orb does. Keep one active in your inventory, then use the orb.',
'waystone|waystones': 'The item you use to open a map. A higher tier opens a harder area with better drops.', 'tablet|tablets': 'Put in the Map Device to add things like Breach or Ritual to your maps.'
};
const X_MAP = new Map(); Object.keys(X_OWN).forEach((k) => k.split('|').forEach((n) => X_MAP.set(n, [n.length < 4 ? n.toUpperCase() : n.charAt(0).toUpperCase() + n.slice(1), '', X_OWN[k]])));
const X_PLAIN = new Set('life mana maximum quality limit recently equipment equipped items item power pack level energy attacks spells damage hit hits duration area speed chance main support supports skills skill gear tree try both sheet passives upgrades maps map rare unique magic normal overview'.split(' '));
let xData = null, xAsk = false;
function xLoad() { if (xAsk || typeof crData !== 'function') return; // craft_app.js, which has it, loads last
xAsk = true; crData('explain').then((d) => { xData = (d && d.x) || null; }).catch(() => { /* the page's own words still work */ }); }
function xFind(name) {
const k = String(name || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase().replace(/^[\u2713+(]\s*|[.,:;!?)]+$/g, '').replace(/ \([^)]*\)$/, ''); if (k.length < 3 || k.length > 60) return null;
const m = /^([ps])(\d+)$/.exec(k) || null; if (m) return [k.toUpperCase(), '', (m[1] === 'p' ? 'A prefix' : 'A suffix') + ', tier ' + m[2] + '. Tier 1 rolls the highest numbers.'];
if (/^(preserved|gnawed|ancient|altered) (rib|collarbone|jawbone|cranium|vertebrae|spine)$/.test(k)) return [String(name).trim(), 'Abyssal bone', 'Desecrates an item: it adds one hidden mod, which you reveal and choose at the Well of Souls.'];
const own = String(name).trim(), has = (n) => (X_MAP.has(n) ? [own, '', X_MAP.get(n)[2]] : null) || (xData && Object.prototype.hasOwnProperty.call(xData, n) ? xData[n] : null);
return has(k) || has(k.replace(/'s$/, '')) || has(k + 's') || (/s$/.test(k) ? has(k.slice(0, -1)) : null) || has(k + ' i') || has('omen of ' + k);
}
function xAt(x, y) {
let n = null, o = 0;
if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { n = p.offsetNode; o = p.offset; } } else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) { n = r.startContainer; o = r.startOffset; } }
if (!n || n.nodeType !== 3) return null;
const t = n.nodeValue, w = []; const re = /[^\s(),.;:!?\u201c\u201d"\/]+/g; let m; while ((m = re.exec(t))) w.push([m.index, m.index + m[0].length, m[0]]);
const at = w.findIndex((q) => o >= q[0] && o <= q[1]); if (at < 0) return null;
const box = document.createRange(); box.setStart(n, w[at][0]); box.setEnd(n, w[at][1]); const b = box.getBoundingClientRect(); if (x < b.left - 3 || x > b.right + 3 || y < b.top - 3 || y > b.bottom + 3) return null;
for (let len = 6; len > 0; len--) for (let i = Math.max(0, at - len + 1); i <= at && i + len <= w.length; i++) {
if (!/^[A-Z]/.test(w[i][2])) continue;
const s = t.slice(w[i][0], w[i + len - 1][1]); if (len > 1 && /[.;:!?]\s/.test(s)) continue;
if (len === 1 && (X_PLAIN.has(s.toLowerCase()) || !(/[a-z,] $/.test(t.slice(0, w[i][0])) || t[w[i][1]] === ':'))) continue;   // one word: only a capital in the middle of a sentence is a game term
const f = xFind(s); if (f) return f;
}
return null;
}
const pic0 = pic; pic = function (name) { const e = pic0.apply(this, arguments); if (e && name) e.dataset.x = name; return e; };   // a picture says what it is of
function xFor(e, x, y) {
const g0 = e.closest('.gt-dps, .gt-ehp'), T0 = g0 && TERMS[g0.classList.contains('gt-ehp') ? 'ehp' : /sheet/.test(g0.textContent) ? 'sheet' : 'dps']; if (T0) return [T0[0], '', T0[1]]; // the sword and the shield stand for the words
let el = e; const own = (q) => (q.textContent || '').trim();
for (let i = 0; el && i < 3 && el !== document.body; i++, el = el.parentElement) {
if (el.dataset && el.dataset.x) { const f = xFind(el.dataset.x); if (f) return f; }
const t = own(el); if (t.length > 60) break;
const f = t && xFind(t); if (f) return f;
const p = i < 2 && el.querySelector(':scope > [data-x]'), g = p && xFind(p.dataset.x); if (g) return g;
}
return xAt(x, y);
}
let xT = 0, xBox = null, xTip = null;
function xHide() { clearTimeout(xT); if (xBox) xBox.style.display = 'none'; if (xTip) { if (!xTip[0].title) xTip[0].title = xTip[1]; xTip = null; } }
function xShow(e, x, y) {
const u = glHit(x, y, 1), f = u ? [u.g[1], '', u.g[2]] : xFor(e, x, y); if (!f || termAt) return;
if (!xBox) { xBox = make('div', 'term-pop x-pop'); xBox.setAttribute('role', 'tooltip'); (document.querySelector('.pg') || document.body).append(xBox); }
xBox.replaceChildren(make('b', null, f[0])); if (f[1]) xBox.append(make('i', null, f[1])); String(f[2]).split('\n').forEach((l) => xBox.append(make('p', null, l)));
const h = e.closest('[title]'); if (h && h.title) { if (h.title.length > 3 && f[2].indexOf(h.title) < 0 && h.title.toLowerCase() !== f[0].toLowerCase()) xBox.append(make('p', 'x-more', h.title)); xTip = [h, h.title]; h.removeAttribute('title'); }   // one box, not two
xBox.style.display = ''; const w = Math.min(320, innerWidth - 24); xBox.style.width = 'auto'; xBox.style.maxWidth = w + 'px';
const bw = xBox.offsetWidth, bh = xBox.offsetHeight; xBox.style.left = Math.max(12, Math.min(x + 12, innerWidth - bw - 12)) + 'px'; xBox.style.top = (y + 20 + bh > innerHeight - 10 ? Math.max(10, y - bh - 14) : y + 20) + 'px';
}
let xLast = null;
document.addEventListener('pointermove', (ev) => {
if (ev.pointerType === 'touch') return; xLoad();
if (xLast && Math.abs(ev.clientX - xLast[0]) + Math.abs(ev.clientY - xLast[1]) < 5) return;
xLast = [ev.clientX, ev.clientY]; xHide(); const e = ev.target;
if (!e || !e.closest || ev.buttons || !e.closest('.pg, .nj-nav') || e.closest('#tree-map, .tm-map, svg.tm, input, textarea, select, .term-pop')) return;
xT = setTimeout(() => xShow(e, ev.clientX, ev.clientY), 380);
}, { passive: true });
['pointerdown', 'wheel', 'keydown'].forEach((n) => document.addEventListener(n, xHide, { passive: true, capture: true }));
document.addEventListener('scroll', xHide, { passive: true, capture: true }); document.documentElement.addEventListener('pointerleave', xHide);

const TOUR = {
home: [
['.nj-addcard, #add-toggle', 'Start with a character', 'Paste a Path of Building code here. Importing your character in Path of Building and pressing Generate gives you one.'],
['.sv-seg', 'Simple or Details', 'Simple shows only what to do. Details has every number behind it. Switch whenever you like.'],
['[data-go="craft"]', 'Found something good?', 'Copy an item in game and paste it in Crafting. It says keep, sell, craft or vendor, and how. Bases to buy lists what is worth making.'],
['[data-go="strats"]', 'Maps and Breach', 'Strats holds map setups, Atlas choices and the Genesis tree, with every choice spelled out.'],
['#home-settings', 'Your budget', 'Tell Settings what you can spend. Upgrades and trade searches then stay inside it. You can replay this tour there too.']
],
char: [
['#char-analyse', 'Press Analyse', 'It measures your build in Path of Building and works out what to change. Do it again after you change gear, gems or passives.'],
['.nj-tabbtn[data-tab="upgrades"]', 'Upgrades', 'What to change, best first. Pick Damage, Balanced or Survival at the top, then work down the list and tick things off.'],
['.nj-tabbtn[data-tab="skills"]', 'Gear and skills', 'What you wear and which buffs to run with the Spirit you have.'],
['.nj-tabbtn[data-tab="tree"]', 'Passive tree', 'Your tree, with the suggested passives marked. Every suggestion says which points pay for it.']
]
};
let tourAt = null;
const tourSeen = () => { const v = settingsNow().tour; return v && typeof v === 'object' ? v : {}; };
const tourEl = (sel) => Array.from(document.querySelectorAll(sel)).find((x) => x.getClientRects().length) || null;
function tourEnd(all) {
const k = tourAt && tourAt.k, back = tourAt && tourAt.back; tourAt = null; document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove()); removeEventListener('resize', tourPlace); removeEventListener('scroll', tourPlace, true);
saveSettings({ tour: Object.assign({}, tourSeen(), all ? { home: 1, char: 1 } : { [k]: 1 }) }).catch(() => { /* it may show once more */ }); if (back && back.focus) back.focus();
}
function tourPlace() {
if (!tourAt) return; const t = tourEl(tourAt.steps[tourAt.i][0]), ring = document.querySelector('.tour-ring'), box = document.querySelector('.tour'); if (!t || !ring || !box) return;
const r = t.getBoundingClientRect(), w = innerWidth, h = innerHeight; Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
const b = box.getBoundingClientRect(), below = r.bottom + 16 + b.height < h - 8;
box.style.top = Math.max(8, Math.min(h - b.height - 8, below ? r.bottom + 16 : r.top - b.height - 16)) + 'px'; box.style.left = Math.max(12, Math.min(w - b.width - 12, r.left + r.width / 2 - b.width / 2)) + 'px';
}
function tourShow() {
const A = tourAt, [sel, head, text] = A.steps[A.i], last = A.i === A.steps.length - 1; document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove());
const ring = make('div', 'tour-ring'), box = make('div', 'tour'), row = make('div', 'tour-b'), btn = (t, cls, f) => { const b = make('button', cls, t); b.type = 'button'; b.addEventListener('click', f); return b; };
box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Walkthrough'); ring.setAttribute('aria-hidden', 'true');
row.append(btn('Skip', 'pg-btn tour-skip', () => tourEnd(true)), make('span', 'tour-n', (A.i + 1) + ' of ' + A.steps.length)); if (A.i) row.append(btn('Back', 'pg-btn', () => { A.i--; tourShow(); }));
const go = btn(last ? 'Done' : 'Next', 'pg-btn tour-go', () => { if (last) tourEnd(false); else { A.i++; tourShow(); } }); row.append(go);
box.append(make('h3', null, head), make('p', null, text), row); (document.querySelector('.pg') || document.body).append(ring, box);
const t = tourEl(sel); if (t) t.scrollIntoView({ block: 'nearest' }); tourPlace(); go.focus({ preventScroll: true });
}
function tourStart(k) {
if (tourAt) return; const steps = TOUR[k].filter(([s]) => tourEl(s)); if (!steps.length) return;
tourAt = { k, steps, i: 0, back: document.activeElement }; addEventListener('resize', tourPlace); addEventListener('scroll', tourPlace, true); tourShow();
}
document.addEventListener('keydown', (e) => { if (tourAt && e.key === 'Escape') { e.stopPropagation(); tourEnd(true); } }, true);
document.addEventListener('click', (e) => { if (tourAt && !(e.target.closest && e.target.closest('.tour'))) setTimeout(() => { if (tourAt && !tourEl(tourAt.steps[tourAt.i][0])) { tourAt.back = null; tourEnd(false); } }, 200); });
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#tour-open')) { showView('home'); setTimeout(() => tourStart('home'), 150); } });
function tourAuto() {
const S = dash.data('settings'), U = dash.data('uploads'), wn = document.getElementById('whats-new'), sees = tourSeen();
if (tourAt || !S || S.status !== 'ok' || !U || U.status !== 'ok' || (wn && !wn.hidden)) return;
const n = (charRows(rowsOf('uploads') || []) || []).length + (mainU(rowsOf('maindoc') || []) ? 1 : 0);
if (VIEW === 'home' && !n && !sees.home) tourStart('home'); else if (VIEW === 'char' && sees.home && !sees.char) tourStart('char');
}
setInterval(tourAuto, 1500);

const CHK_G = [['skipped', 'Not checked'], ['found', 'Found something'], ['none', 'Checked, nothing better']];
const MONTH = (iso) => { const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }); };
function chkRank(n) { const d = (rowsOf('c_upgrades') || []).find((x) => Number(x.rank) === Number(n)); return d || null; }
function chkTop(T, short) {
const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'); h.append(sy('swords'), 'What top players use'); s.append(h, b);
const p = make('p', 'pg-sub', 'Not on your build, and how many of ' + fmtInt(T.n) + (T.any ? ' ' + T.asc + ' characters, whatever their main skill, at level ' : ' characters with your ascendancy and skill at level ') + T.min_level + ' or higher use it (' + MONTH(T.at) + ').'); b.append(p);
const L = T.list || []; if (!L.length) { b.append(make('p', 'pg-note', 'You use everything most of them do.')); }
const ul = make('ul', 'chk-l'), [some, mb] = upMore('chktop' + (short ? 's' : ''), L, short ? 5 : 8, () => dash.draw('chk'));
some.forEach((t) => {
const li = make('li', 'chk-r'), n = make('span', 'chk-p', t.pct + '%'), m = make('span', 'chk-m'), d = t.rank && chkRank(t.rank); m.append(make('b', null, t.name), make('small', null, [t.kind, t.note].filter(Boolean).join('. ').replace(/\.\. /g, '. ')));
li.append(n, m); if (d) li.append(make('span', 'pg-chip pg-c-swap', d.off ? 'In your ideas' : isGot(d) || isDone(d) ? 'Done' : 'In your plan')); ul.append(li);
});
b.append(ul); if (mb) b.append(mb);
if (/^https:\/\/poe\.ninja\//.test(T.url || '')) { const a = make('a', 'pg-btn', 'See them on poe.ninja'); a.href = T.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; b.append(a); }
b.append(make('p', 'pg-note', 'Popular is not the same as better for you. Read each one before you copy it.')); return s;
}
function chkList(C) {
const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), by = (k) => C.filter((c) => c.state === k); h.append(sy('rows'), 'What was checked'); s.append(h, b);
b.append(make('p', 'pg-sub', by('found').length + ' of ' + C.length + ' areas have something for you. ' + (by('skipped').length ? by('skipped').length + ' were not checked, so look at those yourself.' : 'Everything was checked.')));
CHK_G.forEach(([k, t]) => {
const L = by(k); if (!L.length) return; const f = make('details', 'nj-donelist chk-g'); f.open = MORE['chk' + k] == null ? k === 'skipped' || k === 'found' && !by('skipped').length : MORE['chk' + k]; f.addEventListener('toggle', () => { MORE['chk' + k] = f.open; });
f.append(make('summary', null, t + ' (' + L.length + ')')); const ul = make('ul', 'chk-l');
L.forEach((c) => { const li = make('li', 'chk-r chk-' + k), m = make('span', 'chk-m'); m.append(make('b', null, c.area), make('small', null, c.note)); li.append(make('span', 'chk-s', k === 'found' ? '\u2191' : k === 'none' ? '\u2713' : '?'), m); if (c.ranks && c.ranks.length) li.append(make('span', 'chk-n', c.ranks.length + (c.ranks.length === 1 ? ' idea' : ' ideas')));
if (c.ranks && c.ranks.length) {   // the ideas themselves, the biggest first: some of them (a skill, a corrupted item) are on no other short list
const W = (d) => Math.max(Number(d.gain_map) || 0, Number(d.gain_ehp) || 0), I = c.ranks.map(chkRank).filter(Boolean).sort((a, b) => W(b) - W(a)).slice(0, 3), il = make('span', 'chk-i');
I.forEach((d) => { const r = make('span', 'chk-ir'); r.append(make('span', null, d.upgrade), gainTags(d)); r.title = [d.detail, d.tradeoff].filter(Boolean).join(' '); il.append(r); }); m.append(il);
}
ul.append(li); });
f.append(ul); b.append(f);
});
return s;
}
dash.draw('chk', (el) => {
el.replaceChildren(); const u = planUnit(), D = (u && u.analysis && u.analysis.detail) || null; if (!D || !D.kpis) return; const short = el.dataset.kind === 'short'; if (short !== svSimple()) return;
if (D.top_players) el.append(chkTop(D.top_players, short));
if (Array.isArray(D.checked) && D.checked.length) el.append(chkList(D.checked));
else if (!short) el.append(make('p', 'pg-note', 'This analysis is from before the checklist. Analyse again to see what was checked and what was not.'));
});

/* ===== src/terms.js ===== */
const xw = (k) => X_MAP.get(k)[2];
const GLOSS = [
[/\bover-?capp?(?:ed)?\b|\b(?:over|above) the cap\b/i, 'Overcapped', 'Resistance above the most that counts, normally 75%. It is a buffer: when a curse or Exposure lowers your resistance, you stay at the cap.'],
[/\b(?:under|short of|below|at) the cap\b|\bresistances? (?:is|are) capped\b|\bresistance cap\b/i, 'Resistance cap', 'The most resistance that counts, normally 75%. At the cap you take a quarter of that damage, so every percent short hurts.'],
[/\bsheet DPS\b/i, TERMS.sheet[0], TERMS.sheet[1]], [/\bboss DPS\b/i, TERMS.boss[0], TERMS.boss[1]], [/\bDPS\b/, TERMS.dps[0], TERMS.dps[1]], [/\bEHP\b/, TERMS.ehp[0], TERMS.ehp[1]],
[/\bSpirit\b/, TERMS.spirit[0], TERMS.spirit[1]], [/\benergy shield\b/i, TERMS.es[0], TERMS.es[1]], [/\bRunic Ward\b/i, TERMS.ward[0], TERMS.ward[1]], [/\bdiv\b/, TERMS.div[0], TERMS.div[1]],
[/\btiers?(?: [1-9])?\b(?! ?\d)|\bT[1-9]\b/i, 'Tier', 'How good a mod\u2019s roll is. Tier 1 has the highest numbers, and higher tier numbers are weaker.', '#view-strats'],
[/\bdesecrat(?:ed|e|es|ion|ing)\b/i, 'Desecrated', xw('desecrated')], [/\bfractur(?:ed|e|es|ing)\b/i, 'Fractured', xw('fractured')],
[/\bsanctif(?:ied|y)\b/i, 'Sanctified', xw('sanctified')], [/\bcorrupt(?:ed|s|ion)?\b/i, 'Corrupted', xw('corrupted')],
[/\bprefix(?:es)?\b/i, 'Prefix', xw('prefix')], [/\bsuffix(?:es)?\b/i, 'Suffix', xw('suffix')], [/\bimplicit\b/i, 'Implicit', xw('implicit')],
[/\bitem level\b/i, 'Item level', 'Set by how hard the area was where the item dropped. A higher item level lets stronger mods roll on it.'],
[/\bkeystones?\b/i, 'Keystone', xw('keystone')], [/\bnotables?\b/i, 'Notable', xw('notable')], [/\bweapon[- ]sets?\b/i, 'Weapon set', xw('weapon set 1')],
[/\bLineage\b/, 'Lineage support', 'Rare, named support gems with stronger effects than ordinary ones. The best of them cost a lot.'],
[/\bstun threshold\b/i, 'Stun threshold', 'How hard a hit has to be to stun you. Higher is safer.'],
[/\bExposure\b/, 'Exposure', 'A debuff that lowers a target\u2019s fire, cold and lightning resistance, so those hits land harder.'],
[/\bShock(?:ed)?\b/, 'Shock', 'An ailment from lightning damage. A shocked target takes more damage from every hit.'],
[/\bElemental Ailments?\b|\bailments?\b/i, 'Ailments', 'Effects that come with damage: bleeding, poison, ignite, chill, freeze, shock and electrocute.'],
[/\bleech(?:es|ed)?\b/i, 'Leech', 'Gives back life, mana or energy shield from the damage of your hits, over one second.'],
[/\bpenetrat(?:es|ion|ing|e)\b/i, 'Penetration', 'Your hits ignore part of the target\u2019s resistance.'],
[/\bdeflect(?:s|ed|ion)?\b/i, 'Deflection', 'A chance to take a hit at less than full strength. Evasion avoids the hit altogether.'],
[/\bpinnacle boss(?:es)?\b/i, 'Pinnacle boss', 'One of the hardest bosses, at the end of the game. Boss figures here are for a boss like that.'],
[/\bcharms?\b/i, 'Charm', 'A small item on your belt that goes off by itself when its danger comes, such as being frozen or stunned.'],
[/\bOmens? of [A-Z][a-z]+(?: [A-Z][a-z]+)*|\bomens?\b/i, 'Omen', xw('omens')],
[/\bsoul cores?\b/i, 'Soul Core', 'Goes into an item\u2019s socket for a bonus, as a rune does.'], [/\brunes?\b/i, 'Rune', 'Goes into an item\u2019s socket for a bonus. The bonus depends on the kind of item.'],
[/\bwaystones?\b/i, 'Waystone', xw('waystone')], [/\btablets?\b/i, 'Tablet', xw('tablet')],
[/\bPath of Building\b/, 'Path of Building', 'A free program that works out a build\u2019s numbers. The code you paste here comes from it.']
];
const GL_ANY = new RegExp(GLOSS.map((g) => '(' + g[0].source + ')').join('|'), 'gi');
const GL_NOT = 'button, a, summary, label, input, textarea, select, option, svg, h1, h2, h3, h4, th, dt, dl, pre, code, kbd, [role=button], [role=tab], [role=dialog], .term, .term-pop, .tour, .nj-nav, .nj-cards, .nj-name, .nj-rm-g';
let glAt = [], glT = 0;   // glAt: [{ range, g }], what is underlined now
const glOn = () => settingsNow().terms !== 'off';
function glScan() {
glT = 0; glAt = [];
const view = document.querySelector('.nj-view.on');
if (view && glOn()) {
const seen = new Map(), w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT); let n;
while ((n = w.nextNode())) {
const t = n.nodeValue, el = n.parentElement; if (t.length < 3 || !el) continue;
GL_ANY.lastIndex = 0; let m, ok = null, panel;
while ((m = GL_ANY.exec(t))) {
const i = m.slice(1).findIndex((x) => x != null), g = GLOSS[i]; if (!g || !new RegExp('^(?:' + g[0].source + ')', g[0].flags).test(t.slice(m.index)) || (g[3] && el.closest(g[3]))) continue;
if (ok === null) { ok = !el.closest(GL_NOT) && el.checkVisibility() && getComputedStyle(el).cursor !== 'pointer'; panel = el.closest('.nj-panel') || view; if (!seen.has(panel)) seen.set(panel, new Set()); }
if (!ok) break; const S = seen.get(panel); if (S.has(g[1])) continue; S.add(g[1]);
const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); glAt.push({ range: r, g });
}
}
}
if (window.Highlight && window.CSS && CSS.highlights) { if (glAt.length) CSS.highlights.set('gloss', new Highlight(...glAt.map((x) => x.range))); else CSS.highlights.delete('gloss'); }
}
function glSoon() { if (!glT) glT = setTimeout(glScan, 250); }
function glHit(x, y, pad) {
let best = null, far = 1e9;
glAt.forEach((a) => { for (const r of a.range.getClientRects()) { const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom); if (dx <= pad && dy <= pad && dx + dy < far) { far = dx + dy; best = { g: a.g, r, t: a.range.toString() }; } } });
return best;
}
document.addEventListener('click', (e) => {
if (e.detail === 0 || !e.target.closest || !e.target.closest('.nj-view.on') || e.target.closest(GL_NOT)) return;   // a real press, not one a script or a key made
if (String(getSelection() || '')) return;   // selecting text is not asking about it
const h = glHit(e.clientX, e.clientY, e.pointerType === 'mouse' ? 1 : 12); if (!h) return;
e.stopPropagation(); xHide(); xLoad();
const f = h.g[1] === 'Omen' && / of /.test(h.t) && xFind(h.t), def = f ? [0, f[0], f[2]] : h.g;   // a named omen: what that one does
const same = termAt && termAt.def && termAt.def[1] === def[1] && termAt.x === h.r.left; termAt = same ? null : { def, x: h.r.left, y: h.r.bottom + 6, at: Date.now() }; dash.draw('term_pop');
}, true);
new MutationObserver(glSoon).observe(document.querySelector('.pg') || document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
document.querySelectorAll('#set-terms').forEach((el) => el.addEventListener('change', () => saveSettings({ terms: el.checked ? null : 'off' }).then(glSoon)));
dash.onData(() => { document.querySelectorAll('#set-terms').forEach((el) => { el.checked = glOn(); }); glSoon(); });
glSoon();

/* ===== src/refresh.js ===== */
/* ===================== Analyse panel: smart refresh, chosen sections or a full analysis =====================
After the first full analysis, Analyse opens this panel. Smart refresh compares the build code with the one the
last analysis measured (in this browser) and says which sections the change touches; Claude checks it again with
changes.py before it starts. The choice is saved on the character as analysis.refresh {mode, sections, slots}. */
const AN_SECS = [
{ id: 'gear', label: 'Gear and upgrades' }, { id: 'skills', label: 'Skills and supports' }, { id: 'passives', label: 'Passives' },
{ id: 'bosses', label: 'Bosses and what-ifs' }, { id: 'risks', label: 'Risks' },
];
const AN_WORD = { overview: 'Overview', gear: 'Gear', skills: 'Skills', passives: 'Passives', bosses: 'Bosses', risks: 'Risks' };
const SMART = { key: '', busy: false, res: null };
function canRefresh(M) { return !!(M && M.analysed_at && M.has_plan && M.prev_code); }
function defaultRefresh(M) {
if (!canRefresh(M)) return { mode: 'full', sections: null, slots: null, preview: '' };
const r = SMART.key === smartKey(M) && SMART.res ? SMART.res : null;
return { mode: 'smart', sections: r ? r.sections : null, slots: r ? r.slots : null, preview: r ? r.text : '' };
}
function smartKey(M) { return M ? M.id + ':' + fnv(String(M.code || '')) + ':' + fnv(String(M.prev_code || '')) + ':' + (M.config_changed ? 1 : 0) + (M.buffs_changed ? 1 : 0) + (M.have_changed ? 1 : 0) + ':' + (noTrade() ? 'none' : savedBudget()) : ''; }
function secAges(M) { return (M && asObj(M.sections_at)) || {}; }

/* Build-to-build comparison, the same rules as the analysis kit's changes.py */
function buildFacts(xml) {
const doc = new DOMParser().parseFromString(xml, 'text/xml');
if (doc.querySelector('parsererror')) throw new Error('unreadable build');
const b = doc.querySelector('Build') || { getAttribute: () => '' };
const norm = (t) => String(t || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(Unique ID|UniqueID|Item Level|Quality|LevelReq):/.test(l)).sort().join('\n');
const text = {}, slots = {};
doc.querySelectorAll('Items > Item').forEach((it) => { text[it.getAttribute('id')] = norm(it.textContent); });
doc.querySelectorAll('Items > ItemSet').forEach((set) => set.querySelectorAll(':scope > Slot').forEach((s) => {
const n = s.getAttribute('name') || '', id = s.getAttribute('itemId');
if (!n || /^(Arm|Leg) \d/.test(n)) return;
(slots[n] = slots[n] || []).push(id && id !== '0' ? text[id] || '' : '');
}));
Object.keys(slots).forEach((k) => { slots[k] = slots[k].slice().sort().join('\u0001'); });
const spec = doc.querySelector('Tree > Spec');
const tree = [spec ? ['nodes', 'masteryEffects', 'ascendClassId', 'classId'].map((k) => spec.getAttribute(k) || '').join('|') : '']
.concat(Array.from(doc.querySelectorAll('Tree WeaponSet1, Tree WeaponSet2, Tree WeaponSet3')).map((w) => w.tagName + ':' + (w.getAttribute('nodes') || '')).sort())
.concat(Array.from(doc.querySelectorAll('Tree Override')).map((o) => Array.from(o.attributes).map((a) => a.name + '=' + a.value).sort().join(',')).sort()).join('\n');
const attrs = (e) => Array.from(e.attributes).map((a) => a.name + '=' + a.value).sort().join(',');
const gems = Array.from(doc.querySelectorAll('Skills Skill')).map((s) => attrs(s) + '[' + Array.from(s.querySelectorAll(':scope > Gem')).map(attrs).join(';') + ']').sort().join('\n');
return { slots, tree, gems, level: b.getAttribute('level') || '', cls: (b.getAttribute('className') || '') + '/' + (b.getAttribute('ascendClassName') || ''), main: b.getAttribute('mainSocketGroup') || '' };
}
function compareBuilds(o, n, M) {
const out = { sections: [], slots: [], why: [], full: false, unchanged: false };
const add = (s, w) => { if (out.sections.indexOf(s) < 0) out.sections.push(s); out.why.push(w); };
if (o.cls !== n.cls) { out.full = true; out.why.push('class or ascendancy changed'); }
else if (o.main !== n.main) { out.full = true; out.why.push('main skill changed'); }
if (!out.full && M.safety_built && safetyKey() !== M.safety_built) { out.full = true; out.why.push('Damage or defence set to ' + safeWord(safetyKey())); }   // what defence is worth decides every pick
if (!out.full && M.trade_built && (noTrade() ? 'none' : 'yes') !== M.trade_built) { out.full = true; out.why.push(noTrade() ? 'you play without trade now' : 'you trade now'); }
if (out.full) { out.sections = AN_SECS.map((s) => s.id); return out; }
const ch = Array.from(new Set(Object.keys(o.slots).concat(Object.keys(n.slots)))).filter((k) => o.slots[k] !== n.slots[k]).sort();
if (ch.length) { add('gear', 'new item' + (ch.length === 1 ? '' : 's') + ' in ' + ch.join(', ')); out.slots = ch.length > Math.max(4, Object.keys(n.slots).length * 0.4) ? [] : ch; }
const bud = noTrade() ? 0 : savedBudget();
if (bud && M.budget_built && bud !== M.budget_built) { add('gear', 'budget ' + M.budget_built + ' to ' + bud + ' divine'); out.slots = []; }
if (o.tree !== n.tree) add('passives', 'passive tree changed');
if (o.level !== n.level) add('passives', 'level ' + o.level + ' to ' + n.level);
if (o.gems !== n.gems) add('skills', 'gems or supports changed');
if (M.buffs_changed) add('skills', 'Spirit buffs switched on or off');
if (M.have_changed) add('passives', 'passives you marked on the tree');
if (M.config_changed) add('bosses', 'config settings changed');
const ra = secAges(M).risks;
if (out.sections.length && ra && Date.now() - Date.parse(ra) > 7 * 86400000) add('risks', 'risks last checked ' + ageText(ra));
if (!out.sections.length) out.unchanged = true;
return out;
}
function smartText(r) {
if (r.full) return 'This change (' + r.why.join('; ') + ') touches everything, so Smart refresh runs a full analysis.';
if (r.unchanged) return 'Nothing in the build changed since the last analysis. Smart refresh updates the overview and measures the plan again (a couple of minutes).';
const secs = ['overview'].concat(r.sections).map((s) => AN_WORD[s] + (s === 'gear' && r.slots.length ? ' (' + r.slots.join(', ') + ')' : ''));
return 'Refreshes ' + secs.join(', ') + ': ' + r.why.join('; ') + '.';
}
function runSmart(M) {
const k = smartKey(M);
if (!M || !canRefresh(M) || SMART.busy || SMART.key === k) return;
SMART.busy = true; SMART.key = k; SMART.res = null;
Promise.all([decodeBuild(M.prev_code), decodeBuild(M.code)])
.then(([a, b]) => { const r = compareBuilds(buildFacts(a), buildFacts(b), M); r.text = smartText(r); SMART.res = r; })
.catch(() => { SMART.res = { sections: null, slots: null, full: false, unchanged: false, text: 'The codes could not be compared here; Claude works out what changed when it starts.' }; })
.then(() => { SMART.busy = false; dash.draw('an_est'); });
}

dash.draw('an_age', (el) => {
const M = metaRow(), at = secAges(M)[el.dataset.sec];
el.textContent = at ? 'refreshed ' + ageText(at) : M && M.analysed_at ? 'analysed ' + ageText(M.analysed_at) : '';
});
function anRuns(M) { try { const r = JSON.parse((M && M.runs) || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
function minText(s) { return s == null ? '' : s < 90 ? Math.round(s) + ' seconds' : Math.round(s / 60) + ' minutes'; }
dash.draw('an_est', (el) => {
const M = metaRow(), mode = anMode();
runSmart(M);   // works out which sections a smart refresh needs; only the time estimate shows it
const runs = anRuns(M).filter((r) => r && r.seconds);
const same = runs.find((r) => r.mode === mode);
const guess = { smart: SMART.res && (SMART.res.full) ? 'about 10 to 20 minutes' : 'usually a few minutes', custom: 'a few minutes, more with Passives or every gear slot', full: 'about 10 to 20 minutes' }[mode];
el.textContent = same ? 'Your last ' + (mode === 'smart' ? 'smart refresh' : mode === 'full' ? 'full analysis' : 'chosen refresh') + ' took ' + minText(same.seconds) + '.' + (mode === 'smart' && SMART.res && !SMART.res.unchanged ? ' More changes take longer.' : '') : 'Expect ' + guess + '.';
});
dash.draw('an_runs', (el) => {
const runs = anRuns(metaRow());
el.replaceChildren();
if (!runs.length) { el.append(make('li', null, 'No timed runs yet: the next analysis records one.')); return; }
runs.forEach((r) => {
const m = r.modules || {};
const bits = [(r.mode === 'smart' ? 'Smart refresh' : r.mode === 'custom' ? 'Chosen sections' : 'Full analysis') + ', ' + (r.at ? ageText(r.at) : ''),
(r.sections || []).map((s) => AN_WORD[s] || s).join(', ') + (Array.isArray(r.slots) && r.slots.length ? ' (' + r.slots.join(', ') + ')' : ''),
r.seconds ? minText(r.seconds) + ' in all' : '', m.seconds != null ? 'Path of Building ' + minText(m.seconds) + (m.reused ? ', ' + m.reused + ' results reused' : '') : ''];
el.append(make('li', null, bits.filter(Boolean).join(' \u00b7 ')));
});
});

const CODE_OLD = 45 * 60000;
function codeAge(M) { const t = M && M.code_at ? Date.parse(M.code_at) : NaN; return isFinite(t) ? Date.now() - t : null; }
function clockText(iso) { const d = new Date(iso), day = d.toDateString() === new Date().toDateString(); return (day ? '' : d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) + ', ') + d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' }); }
dash.draw('an_code', (el) => {
const M = metaRow(), age = codeAge(M); el.replaceChildren(); el.classList.remove('an-old');
if (!M || !M.code) return;
if (age != null && age < CODE_OLD) { el.append(make('p', 'pg-note', 'Build code saved ' + ageText(M.code_at) + '.')); return; }
el.classList.add('an-old');
const t = make('p'); t.append(make('b', null, age == null ? 'Your build code has no date.' : 'Your build code is from ' + ageText(M.code_at) + ' (' + clockText(M.code_at) + ').'), ' Changed any gear, gems or passives since? Paste a new code first, or the advice will be for your old build.');
const b = make('button', 'pg-btn', 'Paste a new code'); b.type = 'button';
b.addEventListener('click', () => {
document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; }); document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; });
const i = document.getElementById('code-in'); if (i) { i.focus(); if (i.scrollIntoView) i.scrollIntoView({ block: 'center' }); }
});
el.append(t, b);
});
function anMode() { const r = document.querySelector('#sec-analyse input[name="an-mode"]:checked'); return r ? r.value : 'smart'; }
function anSyncMode() {
const M = metaRow(), ok = canRefresh(M);
document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach((r) => { if (r.value !== 'full') r.disabled = !ok; if (!ok && r.value === 'full') r.checked = true; });
const mode = anMode();
document.querySelectorAll('#an-secs').forEach((f) => { f.hidden = mode !== 'custom'; });
document.querySelectorAll('#an-msg').forEach((m) => { m.hidden = true; });
}
function openAnalysePanel() {
document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = false; });
anSyncMode();
dash.draw('main_ask'); dash.draw('an_code'); dash.draw('an_est'); dash.draw('an_age'); dash.draw('an_runs');
const p = document.querySelector('#sec-analyse'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' });
}
document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach((r) => r.addEventListener('change', () => { anSyncMode(); dash.draw('an_est'); }));
document.querySelectorAll('#an-cancel').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; }); }));
document.querySelectorAll('#an-start').forEach((btn) => btn.addEventListener('click', async () => {
const M = metaRow();
if (!M) return;
if (!budgetReady()) { budFirst('Enter how many divines you have first, then press Start.'); return; } // the analysis plans around it
const mode = anMode();
let R;
if (mode === 'custom') {
const secs = Array.from(document.querySelectorAll('#an-secs input[type="checkbox"]:checked')).map((c) => c.value).filter((v) => v !== 'overview');
if (!secs.length) { document.querySelectorAll('#an-msg').forEach((m) => { m.hidden = false; }); return; }
R = { mode: 'custom', sections: secs, slots: null, preview: 'Refreshes ' + ['Overview'].concat(secs.map((s) => AN_WORD[s])).join(', ') + '.' };
} else if (mode === 'smart' && canRefresh(M)) R = defaultRefresh(M);
else R = { mode: 'full', sections: null, slots: null, preview: '' };
openChat(M.id, M.name || (M.id === 'main' ? 'Eviscerate Duelist' : ''), R.mode);  // before any await, or the new tab may be blocked
document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; });
await mainAskSave();
await analyseNow(M, btn, R);
}));

function budFirst(msg) {
budAskOpen = true; budAskMsg = msg; openAnalysePanel(); dash.draw('bud_ask');
setTimeout(() => { const i = document.querySelector('#sec-analyse .ba-in'); if (i) i.focus(); }, 0);
}
document.querySelectorAll("#char-analyse").forEach(btn => btn.addEventListener("click", ev => {
const M = metaRow();
if (M && M.code && M.status !== "running" && !budgetReady()) { ev.stopImmediatePropagation(); ev.preventDefault(); budFirst('Enter how many divines you have, then press Start.'); return; }
if (!M || !M.code || M.status === "running" || !canRefresh(M) && !(codeAge(M) > CODE_OLD)) return;
ev.stopImmediatePropagation();
ev.preventDefault();
document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach(r => {
r.checked = r.value === "smart";
});
openAnalysePanel();
}, true));

let codeSeen = { t: "", bad: false };
document.querySelectorAll("#code-in").forEach(t => t.addEventListener("input", () => {
const seen = codeSeen = { t: t.value.trim(), bad: false };
if (seen.t) readCode(seen.t).catch(() => { seen.bad = true; });
}));
document.querySelectorAll("#code-save").forEach(btn => btn.addEventListener("click", () => {
const M = metaRow(), t = document.querySelector("#code-in");
if (!M || !t || !t.value.trim() || M.status === "running") return;
if (codeSeen.bad && codeSeen.t === t.value.trim()) return; // character.js says what is wrong with it
if (!budgetReady()) { budFirst('Your code is saved. Enter how many divines you have, then press Start.'); return; }
const mode = canRefresh(M) ? "smart" : "full";
openChat(M.id, M.name || (M.id === "main" ? "Eviscerate Duelist" : ""), mode);
const R = mode === "smart" ? {
mode: "smart",
sections: null,
slots: null,
preview: "Claude works out what changed when it starts."
} : {
mode: "full",
sections: null,
slots: null,
preview: ""
};
const t0 = Date.now();
const wait = () => {
if (btn.disabled && Date.now() - t0 < 6e4) {
setTimeout(wait, 300);
return;
}
if (typeof codeMsg === "string" && codeMsg.indexOf("Saved:") === 0) analyseNow(metaRow() || M, null, R);
};
setTimeout(wait, 300);
}, true));

const APP_URL = "https://github.com/Edenscape/poe-dashboard/releases/latest";

function appLink(text) {
const a = make("a", "pg-btn nj-btn", text);
a.href = APP_URL;
a.target = "_blank";
a.rel = "noopener noreferrer";
return a;
}

let welcomeTries = 0;

dash.draw("welcome", el => {
el.replaceChildren();
el.classList.add("nj-off"); // a class, not the hidden attribute: the page never draws inside a hidden element
if (!setupLoaded) {
if (welcomeTries++ < 40) setTimeout(() => dash.draw("welcome"), 500);
return;
}
if (ownerView()) return;
el.classList.remove("nj-off");
el.append(make("h2", "pg-h2", "Get the Windows app"), make("p", "nj-setnote", "It keeps your own characters on your PC, reads your Path of Building saves, and updates itself. Download it, open it, and add a character."));
const row = make("div", "nj-setctl");
row.append(appLink("Download the app"));
el.append(row);
});

dash.draw("app_panel", el => {
el.replaceChildren();
el.append(make("p", "pg-sub", ownerView() ? "Friends use the Windows app. It starts empty, keeps their characters on their own PC and updates itself. Send them this link." : "It keeps your own characters on your PC and updates itself."));
const row = make("div", "nj-setctl"), b = make("button", "pg-btn", "Copy the link");
b.type = "button";
b.addEventListener("click", () => copyText(APP_URL, "Link copied."));
row.append(appLink("Download the app"), b);
el.append(row);
});

document.querySelectorAll("#char-settings").forEach(b => b.addEventListener("click", () => selectTab("settings")));

document.querySelectorAll("#go-tree").forEach(b => b.addEventListener("click", () => selectTab("treeups")));

/* ===== src/treemap.js ===== */
/* The passive tree map's drawing and touch handling. In more.js, because main.js is at the live dashboard's 256 KB limit;
the plan, the controls and tmGoTo are in tree.js. */
function tmFaded(n) {
if (!n.taken || TM.show === 'all' || n.taken === 'add' || n.taken === 'drop') return false;
if (TM.show === 'core') return n.taken !== 'core';
return n.taken !== 'core' && n.taken !== TM.show;
}
function tmRad(n, k) {
const s = TM_SZ[n.kind] || TM_SZ.Normal;
return Math.max(s[1], Math.min(s[2], s[0] * k));
}
/* On a passive's card: "I have this" or "I don't have this", for a build code that differs from the game (tree.js, marks). */
const MARK_SET = (n) => (/^set[123]$/.test(TM.show) && !n.asc && n.kind !== 'Keystone' && n.kind !== 'Socket' && !lockNeeds(n.id) ? Number(TM.show.slice(3)) : 0);
/* { on: true, ids } to take it with the way to it, { on: false, ids } to take it off with what hangs off it, or null when nothing leads there */
function markPlan(rows, id, set) {
const by = new Map(rows.map((r) => [Number(r.id), r])), r = by.get(id); if (!r || !window.treeGraph || /start$/.test(r.kind)) return null;
const asc = Number(r.asc) === 1, mine = rows.filter((x) => (Number(x.asc) === 1) === asc), T = window.treeGraph(rows); let adj = T.adj, start = T.start;
if (asc) {
adj = new Map(); const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
mine.forEach((x) => String(x.links == null ? '' : x.links).split(',').forEach((s) => { const b = by.get(Number(s)); if (s && b && Number(b.asc) === 1) { link(Number(x.id), Number(s)); link(Number(s), Number(x.id)); } }));
start = Number((mine.find((x) => x.kind === 'Ascendancy start') || {}).id);
}
const all = new Set(rows.filter((x) => x.taken).map((x) => Number(x.id))), of = (n) => new Set(mine.filter((x) => x.taken === 'core' || (n && x.taken === 'set' + n)).map((x) => Number(x.id)));
if (r.taken) {
const reach = (n, no) => { const have = of(n), seen = new Set([start]), q = [start]; if (no) { have.delete(no); } const has = (i) => i !== no && (have.has(i) || (asc ? false : all.has(i) && Number(by.get(i).asc) === 1)); for (const i of q) (adj.get(i) || []).forEach((m) => { if (have.has(m) && !seen.has(m) && lockOpen(m, has)) { seen.add(m); q.push(m); } }); return seen; };
const ids = new Set([id]);
[0, 1, 2, 3].forEach((n) => { const a = reach(n), b = reach(n, id); a.forEach((i) => { if (i !== start && !b.has(i) && by.get(i).taken === (n ? 'set' + n : 'core')) ids.add(i); }); });
return { on: false, ids: Array.from(ids) };
}
const have = of(set); if (asc) have.add(start);
const ok = (n) => { const x = by.get(n); return x && (!x.taken || have.has(n)) && !/start$/.test(x.kind); }, has = (i) => have.has(i) || all.has(i);
if (!lockOpen(id, has)) { const p = lockPlan(adj, of(0), id, ok, new Set(rows.filter((x) => x.taken && Number(x.asc) === 1).map((x) => Number(x.id)))); return p ? { on: true, ids: p.keep } : null; }
const prev = new Map(), q = Array.from(have); q.forEach((i) => prev.set(i, null));
for (let k = 0; k < q.length && !prev.has(id); k++) (adj.get(q[k]) || []).forEach((n) => { if (!prev.has(n) && ok(n) && lockOpen(n, has)) { prev.set(n, q[k]); q.push(n); } });
if (!prev.has(id)) return null;
const ids = []; for (let c = id; c != null && !have.has(c); c = prev.get(c)) ids.push(c);
return { on: true, ids };
}
async function markSave(m) {
const doc = charDoc(), M = metaRow(), none = !Object.keys(m.have).length && !m.gone.length;
await writeCharDoc(M, { tree_marks: none ? '' : JSON.stringify({ code: fnv(String(doc.code || '')), have: m.have, gone: m.gone, attr: m.attr }) });   /* as text: a write merges objects, and a mark taken back would stay */
dash.refresh(M.id === 'main' ? 'maindoc' : 'uploads');
}
/* what the tree on the map costs, and what the character's level gives: 24 points come from the campaign, and as many can go in a weapon set.
Never less than the build code has: gear can give more. over: what does not fit, in words */
function tmPoints(rows, level) {
const count = (k) => { const c = { core: 0, set1: 0, set2: 0, set3: 0, asc: 0 }; rows.forEach((r) => { if (r[k] && !/start$/.test(r.kind)) c[Number(r.asc) === 1 ? 'asc' : r[k]] += 1; }); c.set = Math.max(c.set1, c.set2, c.set3); c.all = c.core + c.set; return c; };
const now = count('taken'), was = count('was'), L = Number(level) || 0, max = L ? Math.max(L - 1 + 24, was.all) : 0, over = [];
if (max && now.all > max) over.push('it needs ' + now.all + ' points and ' + (max === was.all ? 'your build code has ' : 'level ' + L + ' gives ') + max);
[1, 2, 3].forEach((s) => { const m = Math.max(24, was.set); if (now['set' + s] > m) over.push('weapon set ' + s + ' has ' + now['set' + s] + ' passives and a set holds ' + m); });
if (now.asc > Math.max(8, was.asc)) over.push('it needs ' + now.asc + ' ascendancy points and there are ' + Math.max(8, was.asc));
return { now, was, max, over };
}
/* Strength, Dexterity or Intelligence, for passives that give the one you pick */
function tmAttr(on, pick) {
const w = make('div', 'nj-fswitch tm-attr'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Attribute');
Object.keys(ATTR_NAME).forEach((k) => { const b = make('button', 'nj-fsw' + (k === on ? ' on' : ''), ATTR_NAME[k]); b.type = 'button'; b.setAttribute('aria-pressed', String(k === on));
b.addEventListener('click', () => { w.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); pick(k); }); w.append(b); });
return w;
}
/* the attribute the build has least to spare of */
function attrShort() { const c = (rowsOf('c_checks') || []).filter((x) => x.area === 'Attributes' && Number(x.target) > 0).sort((a, b) => (a.value - a.target) - (b.value - b.target))[0]; return c && Object.keys(ATTR_NAME).find((k) => String(c.check).indexOf(ATTR_NAME[k]) === 0) || 'Str'; }
function tmHave(tip, n) {
const doc = typeof charDoc === 'function' ? charDoc() : null, rows = rowsOf('c_treemap') || [], M = metaRow(); if (!doc || !doc.code || !M || !rows.some((r) => r.taken)) return;
const box = make('div', 'tm-have'), say = make('p', 'pg-note');
if (M.code_changed) { say.textContent = 'Your new build code is not on the map yet. Press Analyse first.'; box.append(say); tip.append(box); return; }
let set = MARK_SET(n), p = markPlan(rows, Number(n.id), set); if (/start$/.test(n.kind)) return;
if (!p && !n.asc && n.kind !== 'Keystone' && n.kind !== 'Socket' && !lockNeeds(n.id)) [1, 2, 3].forEach((s) => { const q = markPlan(rows, Number(n.id), s); if (q && (!p || q.ids.length < p.ids.length)) { p = q; set = s; } });   /* only a weapon set's passives lead there */
if (!p) { say.textContent = 'None of your passives leads here yet, so it cannot be marked as taken.'; box.append(say); tip.append(box); return; }
const by = new Map(rows.map((r) => [Number(r.id), r])), rest = p.ids.filter((i) => i !== Number(n.id)), b = make('button', 'nj-btn', p.on ? 'I have this' + (set ? ' in weapon set ' + set : ' in game') : 'I don\u2019t have this');
say.textContent = !rest.length ? '' : p.on ? 'Also counts ' + lockNames(rest, by) + ' as taken.' : rest.length > 6 ? 'Also takes off the ' + rest.length + ' passives that hang off it. If you go another way in game, mark that way first.' : 'Also takes off ' + lockNames(rest, by) + ', which hang' + (rest.length === 1 ? 's' : '') + ' off it.';
b.type = 'button';
const at = p.on ? p.ids.filter((i) => isAttr(by.get(i)) && !by.get(i).was) : [], mine = marksOf(doc); let attr = attrShort();
if (at.length) box.append(make('p', 'pg-note', at.length === 1 ? 'Which attribute did you pick' + (at[0] === Number(n.id) ? '?' : ' on the way?') : 'Which attribute did you pick on these ' + at.length + '? You can change one by itself afterwards.'), tmAttr(attr, (k) => { attr = k; }));
else if (!p.on && mine.have[n.id] != null && isAttr(n) && !by.get(Number(n.id)).was) box.append(make('p', 'pg-note', mine.attr[n.id] ? 'The attribute you picked:' : 'Which attribute did you pick?'), tmAttr(mine.attr[n.id], (k) => { markSave(Object.assign({}, mine, { attr: Object.assign({}, mine.attr, { [n.id]: k }) })).then(() => toast('Marked as ' + ATTR_NAME[k] + '.')).catch((e) => toast('Not saved: ' + savedErr(e))); }));
if (p.on) { const ids = new Set(p.ids), P = tmPoints(rows.map((x) => (ids.has(Number(x.id)) ? Object.assign({}, x, { taken: set ? 'set' + set : 'core' }) : x)), doc.level); if (P.over.length) box.append(make('p', 'pg-note tm-over', 'More than you have: ' + P.over.join(', and ') + '.')); }
b.addEventListener('click', async () => {
b.disabled = true;
const old = marksOf(charDoc()), m = { have: Object.assign({}, old.have), gone: old.gone.slice(), attr: Object.assign({}, old.attr) }, place = p.on && set ? 'set' + set : 'core';
p.ids.forEach((i) => { const was = by.get(i).was; delete m.have[i]; delete m.attr[i]; m.gone = m.gone.filter((x) => x !== i); if (p.on ? was !== place : was) { if (p.on) m.have[i] = set; else m.gone.push(i); } });
at.forEach((i) => { m.attr[i] = attr; });
try { await markSave(m); toast((p.on ? 'Marked as taken: ' : 'Marked as not taken: ') + n.name + (rest.length ? ' and ' + rest.length + ' more' : ''), { label: 'Undo', run: () => markSave(old).catch((e) => toast('Not saved: ' + savedErr(e))) }); }
catch (e) { say.textContent = 'Not saved: ' + savedErr(e); b.disabled = false; }
});
if (say.textContent) box.append(say); box.append(b); tip.append(box);
}
/* under the map's buttons: how the marked tree differs from the code */
window.tmMarks = (el, rows) => {
const a = rows.filter((r) => r.taken && r.taken !== r.was), d = rows.filter((r) => r.was && !r.taken); if (!a.length && !d.length) return;
const P = tmPoints(rows, (charDoc() || {}).level), n = P.now.all - P.was.all, none = a.filter((r) => !r.was && isAttr(r) && /any Attribute$/.test(r.effect)).length;
const w = make('div', 'tm-marks'), b = make('button', 'nj-btn', 'Clear marks'); b.type = 'button';
w.append(make('p', 'tm-say' + (P.over.length ? ' tm-over' : ''), 'You marked ' + [a.length ? a.length + ' as taken' : '', d.length ? d.length + ' as not taken' : ''].filter(Boolean).join(' and ') + '. ' + (P.over.length ? 'That is more than you have: ' + P.over.join(', and ') + '. Mark what you refunded as well, or paste a new build code if you have levelled since.' : n > 0 ? 'That is ' + n + ' point' + (n === 1 ? '' : 's') + ' more than your build code' + (P.max ? ', and it fits: ' + P.now.all + ' of the ' + P.max + ' you have' : ': if you refunded others to pay for them, mark those too') + '.' : n < 0 ? 'That is ' + -n + ' point' + (n === -1 ? '' : 's') + ' fewer than your build code.' : 'The points match your build code.') + (none ? ' ' + none + ' attribute passive' + (none === 1 ? ' has' : 's have') + ' no attribute picked: press it on the map to pick one.' : '')), b);
b.addEventListener('click', async () => { const old = marksOf(charDoc()); b.disabled = true; try { await markSave(NO_MARKS); toast('Marks cleared.', { label: 'Undo', run: () => markSave(old).catch((e) => toast('Not saved: ' + savedErr(e))) }); } catch (e) { b.disabled = false; toast('Not saved: ' + savedErr(e)); } });
el.append(w);
};
function tmSetName(t) { return t ? TM_SET[t] : 'Not taken'; }

/** The scroll wheel zooms a tree map towards the mouse, anywhere over it, buttons and all. Shared with the Genesis tree in strats.js.
Scrolling the page past the map doesn't turn into a zoom halfway: that needs a short pause or a move of the mouse first. */
let pageWheel = null;
document.addEventListener('wheel', (e) => { if (!(e.target.closest && e.target.closest('[data-wheelzoom]'))) pageWheel = { at: performance.now(), x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
function wheelZoom(host, cv, zoom) {
host.dataset.wheelzoom = '';
let left = 0, x = 0, y = 0, raf = 0;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const step = () => {
raf = 0;
const now = Math.abs(left) < 0.004 || calm.matches ? left : left * 0.32;
left -= now; zoom(x, y, Math.exp(now));
if (left) raf = requestAnimationFrame(step);
};
host.addEventListener('wheel', (e) => {
if (!e.deltaY || cv.hidden) return;
if (!e.cancelable) { pageWheel = { at: performance.now(), x: e.clientX, y: e.clientY }; return; } // the browser is already scrolling the page with this one
if (!e.ctrlKey && pageWheel && performance.now() - pageWheel.at < 250 && Math.hypot(e.clientX - pageWheel.x, e.clientY - pageWheel.y) < 12) { pageWheel.at = performance.now(); return; }
e.preventDefault();
const r = cv.getBoundingClientRect(), px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
x = e.clientX - r.left; y = e.clientY - r.top;
left = Math.max(-1.2, Math.min(1.2, left - Math.max(-160, Math.min(160, px)) * (e.ctrlKey && Math.abs(px) < 40 ? 0.01 : 0.0024)));
if (!raf) raf = requestAnimationFrame(step);
}, { passive: false });
}
window.wheelZoom = wheelZoom;

function tmMount(el) {
el.replaceChildren();
const m = { el, w: 0, h: 0, dpr: 1, vs: {}, hover: null, sel: null, prep: null, vis: [], ptrs: new Map(), raf: 0 };
const cv = make('canvas', 'tm-cv');
cv.tabIndex = 0;
cv.setAttribute('aria-label', el.dataset.canvasLabel || 'Passive tree map');
const tip = make('div', 'tm-tip'); tip.hidden = true; tip.setAttribute('role', 'status');
const msg = make('p', 'tm-err pg-err'); msg.hidden = true;
const mini = make('canvas', 'tm-mini');
mini.setAttribute('aria-hidden', 'true');
el.append(cv, mini, tip, msg);
m.cv = cv; m.mini = mini; m.tip = tip; m.msg = msg; m.ctx = cv.getContext('2d'); m.mctx = mini.getContext('2d');
const view = () => m.vs[TM.view];
const clampView = (v) => {
const b = m.prep[TM.view].box, padx = (b.x1 - b.x0) * 0.15 + 400, pady = (b.y1 - b.y0) * 0.15 + 400;
v.cx = Math.max(b.x0 - padx, Math.min(b.x1 + padx, v.cx));
v.cy = Math.max(b.y0 - pady, Math.min(b.y1 + pady, v.cy));
v.k = Math.max(v.kmin, Math.min(v.kmax, v.k));
};
m.zoomAt = (px, py, f) => {
const v = view(); if (!v) return;
const wx = (px - m.w / 2) / v.k + v.cx, wy = (py - m.h / 2) / v.k + v.cy;
v.k = Math.max(v.kmin, Math.min(v.kmax, v.k * f));
v.cx = wx - (px - m.w / 2) / v.k; v.cy = wy - (py - m.h / 2) / v.k;
clampView(v); m.schedule();
};
m.panBy = (dx, dy) => { const v = view(); if (!v) return; v.cx -= dx / v.k; v.cy -= dy / v.k; clampView(v); m.schedule(); };
m.schedule = () => { if (m.raf) return; m.raf = requestAnimationFrame(() => { m.raf = 0; tmPaint(m); }); };
m.pick = (px, py) => {
const v = view(); if (!v) return null;
let best = null, bd = Infinity;
for (const n of m.vis) {
const dx = n.sx - px, dy = n.sy - py, d = dx * dx + dy * dy, r = Math.max(n.pr || 0, tmRad(n, v.k)) + 7;
if (d < r * r && d < bd) { best = n; bd = d; }
}
return best;
};
m.showTip = () => {
const n = m.hover || m.sel, v = view(), dock = !!n && n === m.sel;
if (!n || !v || (!n.vis && !dock)) { tip.hidden = true; m.tipNode = null; return; }
if (m.tipNode !== n || m.tipDock !== dock) {
m.tipNode = n; m.tipDock = dock;
tip.classList.toggle('tm-dock', dock);
tip.replaceChildren();
const p = n.kind === 'Notable' || n.kind === 'Keystone' ? pic(n.name, 'px-m', null, 'node') : null;
const h = make('div', 'tm-th'), w = make('div', 'tm-tw'), sub = make('div', 'tm-ts'), dot = make('i', 'tm-dot');
if (p) { p.style.setProperty('--c', TM_COL[n.taken] || '#5c5a54'); h.append(p); }
dot.style.background = n.taken ? TM_COL[n.taken] : '#5c5a54';
sub.append(dot, make('span', null, (n.kind === 'Normal' ? 'Small passive' : n.kind) + ', ' + tmSetName(n.taken).toLowerCase().replace(/^core, /, '')));
w.append(make('div', 'tm-tn', n.name || n.kind), sub); h.append(w);
if (dock) { const x = make('button', 'tm-x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => { m.sel = null; tip.hidden = true; m.tipNode = null; m.schedule(); }); h.append(x); }
tip.append(h);
String(n.effect).split(' / ').filter(Boolean).forEach((l) => tip.append(make('div', 'tm-tl', l)));
if (lockNeeds(n.id) && !n.asc) { const by = new Map((rowsOf('c_treemap') || []).map((r) => [Number(r.id), r])); tip.append(make('div', 'tm-tl tm-lock', (n.taken ? 'Opened by ' : 'Locked until you have ') + lockNeeds(n.id).map((i) => (by.get(i) || {}).name || (i === 5571 ? 'The Unseen Path (Oracle)' : 'another passive')).join(', '))); }
if (dock && TM.plan !== 'try') tmHave(tip, n);
const lt = TM.plan === 'try' && !n.asc && window.liveNodeText ? window.liveNodeText(n.id, n.taken) : '';
if (lt) tip.append(make('div', 'tm-tl tm-live', lt));
}
tip.hidden = false;
if (dock) { tip.style.left = ''; tip.style.top = ''; return; }
const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 14 + (n.pr || tmRad(n, v.k));
let left = Math.max(4, Math.min(m.w - tw - 4, n.sx - 24)), top = n.sy + gap;
if (top + th > m.h - 4) top = n.sy - th - gap;
if (top < 4) {
top = Math.max(4, Math.min(m.h - th - 4, n.sy - th / 2));
left = n.sx + gap;
if (left + tw > m.w - 4) left = n.sx - tw - gap;
left = Math.max(4, left);
}
tip.style.left = left + 'px'; tip.style.top = top + 'px';
};
m.fly = (from) => {
const v = view(), to = { cx: v.cx, cy: v.cy, k: v.k }, t0 = performance.now(), far = Math.abs(Math.log(to.k / from.k)) + Math.hypot(to.cx - from.cx, to.cy - from.cy) * to.k / Math.max(200, m.w);
if (far < 0.02 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const ms = Math.min(520, 260 + far * 120), id = m.flying = {};
Object.assign(v, from);
const step = (now) => {
if (m.flying !== id || view() !== v) return;
const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
v.k = from.k * Math.pow(to.k / from.k, e); v.cx = from.cx + (to.cx - from.cx) * e; v.cy = from.cy + (to.cy - from.cy) * e;
tmPaint(m);
if (p < 1) requestAnimationFrame(step); else m.flying = null;
};
requestAnimationFrame(step);
};
m.setHover = (n) => { if (m.hover === n) return; m.hover = n; m.schedule(); m.showTip(); };

let down = null;
cv.addEventListener('pointerdown', (e) => {
try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
const r = cv.getBoundingClientRect();
m.ptrs.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
if (m.flying) m.flying = null;
down = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, touch: e.pointerType === 'touch' };
cv.style.cursor = 'grabbing';
});
cv.addEventListener('pointermove', (e) => {
const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
const prev = m.ptrs.get(e.pointerId);
if (prev && m.ptrs.size === 1) {
m.panBy(x - prev.x, y - prev.y);
if (down) down.moved += Math.abs(x - prev.x) + Math.abs(y - prev.y);
prev.x = x; prev.y = y;
if (down && down.moved > 4) { m.hover = null; if (!m.sel) tip.hidden = true; }
} else if (prev && m.ptrs.size === 2) {
const other = [...m.ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(x - other.x, y - other.y);
const mx = (x + other.x) / 2, my = (y + other.y) / 2, pmx = (prev.x + other.x) / 2, pmy = (prev.y + other.y) / 2;
m.panBy(mx - pmx, my - pmy);
if (d0 > 8) m.zoomAt(mx, my, d1 / d0);
prev.x = x; prev.y = y;
if (down) down.moved += 10;
} else if (!prev && e.pointerType !== 'touch') {
m.setHover(m.pick(x, y));
cv.style.cursor = m.hover ? 'pointer' : 'grab';
}
});
const end = (e) => {
const had = m.ptrs.delete(e.pointerId);
cv.style.cursor = 'grab';
if (had && down && down.id === e.pointerId && down.moved <= 4 && m.ptrs.size === 0) {
const r = cv.getBoundingClientRect();
const n = m.pick(e.clientX - r.left, e.clientY - r.top);
m.sel = n && n !== m.sel ? n : null;
m.hover = m.sel ? null : m.hover;
if (n && TM.plan === 'try' && window.liveNode) { m.sel = null; m.tipNode = null; window.liveNode(n.id, n.asc); }
m.schedule(); m.showTip();
}
if (m.ptrs.size === 0) down = null;
};
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);
cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') m.setHover(null); });
wheelZoom(el.closest('.tm-stage') || el, cv, (x, y, f) => { m.flying = null; m.zoomAt(x, y, f); });
cv.addEventListener('dblclick', (e) => { const r = cv.getBoundingClientRect(); m.zoomAt(e.clientX - r.left, e.clientY - r.top, 1.8); });
let mdrag = false;
const mmGo = (e) => {
const L = m.mm, v = view(); if (!L || !v) return;
const r = mini.getBoundingClientRect();
v.cx = (e.clientX - r.left - L.ox) / L.s + L.x0; v.cy = (e.clientY - r.top - L.oy) / L.s + L.y0;
clampView(v); m.hover = null; m.schedule();
};
mini.addEventListener('pointerdown', (e) => {
try { mini.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
m.flying = null; mdrag = true; mmGo(e); e.preventDefault();
});
mini.addEventListener('pointermove', (e) => { if (mdrag) mmGo(e); });
const mend = () => { mdrag = false; };
mini.addEventListener('pointerup', mend); mini.addEventListener('pointercancel', mend);
cv.addEventListener('keydown', (e) => {
const step = 70;
if (e.key === 'ArrowLeft') m.panBy(step, 0);
else if (e.key === 'ArrowRight') m.panBy(-step, 0);
else if (e.key === 'ArrowUp') m.panBy(0, step);
else if (e.key === 'ArrowDown') m.panBy(0, -step);
else if (e.key === '+' || e.key === '=') m.zoomAt(m.w / 2, m.h / 2, 1.3);
else if (e.key === '-' || e.key === '_') m.zoomAt(m.w / 2, m.h / 2, 1 / 1.3);
else if (e.key === '0') { TM.cmd = 'fit'; tmDraw(); }
else if (e.key === 'Escape') { m.sel = null; m.hover = null; tip.hidden = true; m.schedule(); }
else return;
e.preventDefault();
});
return m;
}

function tmFit(m, list, pad, maxK) {
const v = m.vs[TM.view]; if (!v || !list.length) return;
const b = tmBox(list);
const bw = Math.max(b.x1 - b.x0, 500), bh = Math.max(b.y1 - b.y0, 500);
const top = m.w > 600 ? 0 : 56; // on a phone the buttons lie along the top of the map
v.k = Math.min((m.w - 2 * pad) / bw, (m.h - top - 2 * pad) / bh, maxK || v.kmax);
v.k = Math.max(v.kmin, Math.min(v.kmax, v.k));
v.cx = (b.x0 + b.x1) / 2; v.cy = (b.y0 + b.y1) / 2 - top / 2 / v.k;
}

function tmUpdate(el, m) {
const d = dash.data('c_treemap');
if (d.status !== 'ok' || !Array.isArray(d.data) || !d.data.length) {
m.cv.hidden = true; m.mini.hidden = true; m.tip.hidden = true;
m.msg.hidden = false; m.msg.classList.remove('tm-warn');
m.msg.textContent = d.status === 'loading' ? 'Loading the tree\u2026' : 'The tree map did not load.';
return;
}
m.cv.hidden = false; m.mini.hidden = TM.view === 'asc'; // the ascendancy is small enough to need no overview
m.msg.classList.add('tm-warn');
m.msg.hidden = !d.truncated;
if (d.truncated) m.msg.textContent = 'Only part of the tree loaded, so some nodes are missing.';
const w = Math.floor(el.clientWidth);
if (w < 40) return;
m.prep = tmPrepare(tmShown(d.data));
const same = (n) => (n && n.asc === (TM.view === 'asc') ? m.prep[TM.view].list.find((x) => x.id === n.id) || null : null);
m.hover = same(m.hover); m.sel = same(m.sel); m.tipNode = null;
const h = Math.round(w > 600 ? Math.max(480, Math.min(w * 0.9, window.innerHeight - (window.innerWidth >= 1440 && window.innerHeight >= 700 ? 176 : 236))) : Math.max(340, Math.min(520, window.innerHeight * 0.56))); // on a computer the map fills the window under its controls; on a phone it leaves room to scroll past
const dpr = Math.min(2, window.devicePixelRatio || 1);
if (w !== m.w || h !== m.h || dpr !== m.dpr) {
m.w = w; m.h = h; m.dpr = dpr;
m.cv.width = Math.round(w * dpr); m.cv.height = Math.round(h * dpr);
m.cv.style.width = w + 'px'; m.cv.style.height = h + 'px';
el.style.height = h + 'px';
m.mw = Math.round(Math.max(84, Math.min(150, w * 0.2)));
m.mini.style.width = m.mw + 'px';
m.mcache = null;
}
['tree', 'asc'].forEach((k) => {
if (m.vs[k]) return;
const b = m.prep[k].box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
const all = Math.min((w - 24) / bw, (h - 24) / bh);
m.vs[k] = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k: all, kmin: all * 0.85, kmax: k === 'asc' ? 0.9 : 0.55, fitted: false };
});
['tree', 'asc'].forEach((k) => {
const b = m.prep[k].box;
m.vs[k].kmin = Math.min((w - 24) / (b.x1 - b.x0), (h - 24) / (b.y1 - b.y0)) * 0.85;
});
const v = m.vs[TM.view], P = m.prep[TM.view];
let from = v.fitted && TM.cmd ? { cx: v.cx, cy: v.cy, k: v.k } : null;
if (TM.cmd) m.flying = null;
if (!v.fitted || TM.cmd === 'fit') {
const taken = P.list.filter((n) => n.taken);
tmFit(m, taken.length ? taken : P.list, w > 600 ? 56 : 34, TM.view === 'asc' ? 0.35 : 0.2);
v.fitted = true;
if (!from && TM.cmd === 'goto') from = { cx: v.cx, cy: v.cy, k: v.k };   // Show me from another tab: start from the whole build, then fly in
}
if (TM.cmd === 'all') tmFit(m, P.list, 12);
else if (TM.cmd === 'in') m.zoomAt(w / 2, h / 2, 1.5);
else if (TM.cmd === 'out') m.zoomAt(w / 2, h / 2, 1 / 1.5);
else if (TM.cmd === 'goto') {
const t = P.list.find((n) => n.id === TM.goto);
if (t) {
v.k = Math.max(v.kmin, Math.min(v.kmax, TM.view === 'asc' ? 0.6 : 0.3));
v.cx = t.x; v.cy = t.y;
m.sel = t; m.hover = null; m.tipNode = null;
}
} else if (TM.cmd === 'near') {
const ids = new Set(TM.near || []), list = P.list.filter((n) => ids.has(n.id));
if (list.length) { tmFit(m, list, 110, 0.22); m.sel = null; m.hover = null; }
} else if (TM.cmd === 'find') {
const hits = tmHits(P.list);
if (hits.length && hits.length <= 60) { tmFit(m, hits, w > 600 ? 90 : 60, 0.24); m.sel = null; m.hover = null; }
}
TM.cmd = null;
m.cv.style.cursor = 'grab';
const at = m.cv.getBoundingClientRect();
m.block = Array.from(el.parentNode.querySelectorAll('.tm-on, .tm-mini')).map((x) => x.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - at.left - 4, r.top - at.top - 4, r.right - at.left + 4, r.bottom - at.top + 4]);
if (from) m.fly(from);
tmPaint(m); m.showTip();
}

const TM_SHEET = {};
function tmIcon(ctx, n, r) {
const f = picsOn() && picFind(n.name, 'node'); if (!f) return false;
const src = window.SKILL_ART.urls[f.a[0]]; let im = TM_SHEET[src];
if (!im) { im = TM_SHEET[src] = new Image(); im.addEventListener('load', () => dash.draw('tree_map')); im.src = src; }
if (!im.complete || !im.naturalWidth) return false;
const key = n.kind === 'Keystone', q = Math.max(key ? 13 : 9, Math.min(key ? 40 : 30, r * (key ? 1.5 : 1.7)));
const al = ctx.globalAlpha; if (al < 1) { ctx.globalAlpha = 1; ctx.fillStyle = '#0e0e0d'; ctx.beginPath(); ctx.arc(n.sx, n.sy, q + 1, 0, 6.2832); ctx.fill(); ctx.globalAlpha = al; } // so links do not show through a faint picture
ctx.save(); ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.clip(); ctx.drawImage(im, f.a[1], f.a[2], f.a[3], f.a[4], n.sx - q, n.sy - q, q * 2, q * 2); ctx.restore();
ctx.lineWidth = Math.max(2, Math.min(3.5, q * 0.16)); ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.stroke();
if (key) { ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, q + 4.5, 0, 6.2832); ctx.stroke(); }
n.pr = q + (key ? 5 : 1); return true;
}
function tmTrace(P) {
const T = TM.trace; if (!T || TM.view !== 'tree') return null;
if (T.P === P) return T;
const ids = new Set(T.ids), adj = new Map(), node = new Map(), dep = new Map(), segs = [], keys = new Set();
P.edges.forEach((e) => [0, 1].forEach((i) => { const n = e[i]; if (!ids.has(n.id)) return; node.set(n.id, n); if (!adj.has(n.id)) adj.set(n.id, []); adj.get(n.id).push(e[1 - i]); }));
let front = [];
node.forEach((n, id) => { const o = adj.get(id).find((x) => !ids.has(x.id) && x.taken && x.taken !== 'drop'); if (o) { dep.set(id, 1); front.push(id); segs.push([o, n, 0]); } });
while (front.length) { const nx = []; front.forEach((id) => adj.get(id).forEach((o) => { if (!ids.has(o.id) || dep.has(o.id)) return; dep.set(o.id, dep.get(id) + 1); nx.push(o.id); segs.push([node.get(id), o, dep.get(id)]); })); front = nx; }
node.forEach((n, id) => { if (dep.has(id)) return; dep.set(id, 0); adj.get(id).forEach((o) => { if (ids.has(o.id) && !keys.has(o.id + '-' + id)) { keys.add(id + '-' + o.id); segs.push([n, o, -1]); } }); });
segs.forEach((s) => { keys.add(s[0].id + '-' + s[1].id); keys.add(s[1].id + '-' + s[0].id); });
T.P = P; T.segs = segs; T.dep = dep; T.keys = keys; T.n = Math.max(1, ...segs.map((s) => s[2] + 1)); T.ms = Math.min(1300, 240 + 190 * T.n);
return T;
}
function tmPaint(m) {
if (!m.prep || !m.w) return;
const ctx = m.ctx; if (!ctx) return;
const v = m.vs[TM.view], P = m.prep[TM.view], w = m.w, h = m.h, k = v.k;
ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
ctx.clearRect(0, 0, w, h);
const X = (x) => (x - v.cx) * k + w / 2, Y = (y) => (y - v.cy) * k + h / 2;
const margin = 24;
const words = tmWords();
const vis = [];
P.list.forEach((n) => {
n.sx = X(n.x); n.sy = Y(n.y); n.pr = 0;
n.vis = n.sx > -margin && n.sx < w + margin && n.sy > -margin && n.sy < h + margin;
if (n.vis) vis.push(n);
});
m.vis = vis;
ctx.lineWidth = 1; ctx.strokeStyle = '#2f2e2c'; ctx.beginPath();
const colored = { core: [], set1: [], set2: [], set3: [], add: [], drop: [] };
const T = tmTrace(P), tq = !T ? 0 : window.matchMedia('(prefers-reduced-motion: reduce)').matches ? T.n : Math.max(0, (performance.now() - T.t0) / T.ms) * T.n, tracing = T && tq < T.n;
P.edges.forEach((e) => {
const a = e[0], b = e[1];
if (!a.vis && !b.vis && ((a.sx < 0 && b.sx < 0) || (a.sx > w && b.sx > w) || (a.sy < 0 && b.sy < 0) || (a.sy > h && b.sy > h))) return;
if (a.taken && b.taken && !tmFaded(a) && !tmFaded(b) && !(tracing && T.keys.has(a.id + '-' + b.id))) {
const g = a.taken === 'add' || b.taken === 'add' ? 'add' : a.taken === 'drop' || b.taken === 'drop' ? 'drop' : a.taken === 'core' ? b.taken : a.taken;
colored[g].push(e);
return;
}
ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
});
ctx.stroke();
const near = k > 0.17;
vis.forEach((n) => {
if (n.taken && !tmFaded(n)) return;
if (near && (n.kind === 'Notable' || n.kind === 'Keystone')) {
ctx.globalAlpha = 0.42; ctx.strokeStyle = '#8b867b'; const drawn = tmIcon(ctx, n, tmRad(n, k)); ctx.globalAlpha = 1;
if (drawn) return;
}
const r = tmRad(n, k);
ctx.fillStyle = n.kind === 'Normal' ? '#353431' : '#4c4b48';
if (r < 1.6) ctx.fillRect(n.sx - r, n.sy - r, r * 2, r * 2);
else { ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill(); }
});
ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.8, Math.min(3.4, 70 * k));
const isRec = TM.plan === 'rec' && P.list.some((n) => n.taken === 'add' || n.taken === 'drop'), dim = (g) => (isRec && g !== 'add' && g !== 'drop' ? 0.34 : 1), wide = ctx.lineWidth;
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
if (!colored[g].length) return;
ctx.globalAlpha = dim(g); ctx.lineWidth = isRec && dim(g) === 1 ? wide + 1.6 : wide; ctx.setLineDash(g === 'drop' ? [5, 5] : []);
ctx.strokeStyle = TM_COL[g]; ctx.beginPath();
colored[g].forEach((e) => { ctx.moveTo(e[0].sx, e[0].sy); ctx.lineTo(e[1].sx, e[1].sy); });
ctx.stroke();
});
ctx.globalAlpha = 1; ctx.setLineDash([]);
const mine = vis.filter((n) => n.taken && !tmFaded(n));
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
ctx.fillStyle = TM_COL[g]; ctx.strokeStyle = TM_COL[g]; ctx.globalAlpha = dim(g);
mine.forEach((n) => {
if (n.taken !== g || (tracing && g === 'add' && T.dep.get(n.id) > tq)) return;
const r = tmRad(n, k) + (isRec && dim(g) === 1 ? 2.6 : 1.6);
if (n.kind === 'Keystone') {
if (tmIcon(ctx, n, r)) return;
ctx.beginPath(); ctx.moveTo(n.sx, n.sy - r * 1.25); ctx.lineTo(n.sx + r * 1.25, n.sy); ctx.lineTo(n.sx, n.sy + r * 1.25); ctx.lineTo(n.sx - r * 1.25, n.sy); ctx.closePath(); ctx.fill();
} else if (n.kind === 'Socket') {
ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.stroke();
ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(1.2, r * 0.4), 0, 6.2832); ctx.fill();
} else if (n.kind === 'Class start' || n.kind === 'Ascendancy start') {
ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 1, 0, 6.2832); ctx.stroke();
ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(2, r * 0.5), 0, 6.2832); ctx.fill();
} else {
if (n.kind === 'Notable' && tmIcon(ctx, n, r)) return;
ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill();
if (n.kind === 'Notable') { ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 2.5, 0, 6.2832); ctx.stroke(); }
}
});
});
ctx.globalAlpha = 1;
if (T && T.segs.length) {
ctx.strokeStyle = ctx.fillStyle = TM_COL.add; ctx.lineWidth = wide + 1.6; ctx.lineCap = 'round'; ctx.beginPath();
T.segs.forEach(([a, b, d]) => { const f = Math.max(0, Math.min(1, tq - d)); if (f > 0) { ctx.moveTo(a.sx, a.sy); ctx.lineTo(a.sx + (b.sx - a.sx) * f, a.sy + (b.sy - a.sy) * f); } });
ctx.stroke();
T.segs.forEach(([a, b, d]) => { [a, b].forEach((n) => { if (T.dep.has(n.id) && n.taken !== 'add' && T.dep.get(n.id) <= tq) { ctx.beginPath(); ctx.arc(n.sx, n.sy, tmRad(n, k) + 2.2, 0, 6.2832); ctx.fill(); } }); });
if (tracing) m.schedule();
}
const hits = words.length ? vis.filter((n) => words.every((t) => n.hay.includes(t))) : [];
if (hits.length) {
ctx.strokeStyle = TM_HIT; ctx.lineWidth = 2;
hits.forEach((n) => { ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(5, tmRad(n, k) + 4), 0, 6.2832); ctx.stroke(); });
}
const px = Math.round(Math.max(11, Math.min(14, 10 + k * 14)));
ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
const discs = mine.concat(near ? vis.filter((n) => !mine.includes(n)) : []).filter((n) => n.pr || (mine.includes(n) && n.kind !== 'Normal')).map((n) => ({ n, r: (n.pr || tmRad(n, k) + 2) - 1 }));
const cur = m.hover || m.sel, placed = (m.block || []).slice();
const label = (n, color, must, weight) => {
if (!n.name) return;
ctx.font = (weight || 600) + ' ' + px + 'px Archivo, "Helvetica Neue", Helvetica, Arial, sans-serif';
const tw = ctx.measureText(n.name).width, r = (n.pr || tmRad(n, k) + 1.6) + (n === cur ? 5 : 0), hh = px / 2 + 2;
const free = (lx, ly, hard) => {
const box = [lx - 3, ly - hh, lx + tw + 3, ly + hh];
if (box[0] < 2 || box[2] > w - 2 || box[1] < 2 || box[3] > h - 2) return null;
if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) return null;
if (!hard && discs.some((d) => { if (d.n === n) return false; const qx = Math.max(box[0], Math.min(box[2], d.n.sx)), qy = Math.max(box[1], Math.min(box[3], d.n.sy)); return Math.hypot(qx - d.n.sx, qy - d.n.sy) < d.r; })) return null;
return box;
};
const spots = [[n.sx + r + 6, n.sy], [n.sx - r - 6 - tw, n.sy], [n.sx - tw / 2, n.sy + r + hh + 3], [n.sx - tw / 2, n.sy - r - hh - 3]];
let hit = null;
for (const hard of must ? [false, true] : [false]) for (const s of spots) if (!hit && free(s[0], s[1], hard)) hit = s;
if (!hit) return;
placed.push([hit[0] - 3, hit[1] - hh, hit[0] + tw + 3, hit[1] + hh]);
ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,10,10,.92)'; ctx.strokeText(n.name, hit[0], hit[1]);
ctx.fillStyle = color; ctx.fillText(n.name, hit[0], hit[1]);
};
if (cur && cur.vis && cur.kind !== 'Normal') label(cur, '#ffffff', true, 700);
if (hits.length && hits.length <= 40) hits.forEach((n) => { if (n !== cur) label(n, TM_HIT, true); });
const rank = { Keystone: 0, Notable: 1, Socket: 2, 'Class start': 3, 'Ascendancy start': 3 }, big = (n) => n.kind in rank && n !== cur && !hits.includes(n), order = (a, b) => rank[a.kind] - rank[b.kind];
const news = isRec ? mine.filter((n) => (n.taken === 'add' || n.taken === 'drop') && big(n)) : [];
news.sort(order).forEach((n) => label(n, TM_COL[n.taken], true, 700));
mine.filter((n) => big(n) && !news.includes(n)).sort(order).forEach((n) => label(n, isRec ? '#8b867b' : '#f0efeb'));
if (near) vis.filter((n) => (!n.taken || tmFaded(n)) && big(n) && (n.kind === 'Notable' || n.kind === 'Keystone')).sort(order).forEach((n) => label(n, '#948f86', false, 400));
if (cur && cur.vis) {
ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
ctx.beginPath(); ctx.arc(cur.sx, cur.sy, (cur.pr || tmRad(cur, k)) + 5, 0, 6.2832); ctx.stroke();
m.showTip();
}
tmPaintMini(m);
}

function tmPaintMini(m) {
const c = m.mctx; if (!c || !m.prep || !m.mw) return;
const P = m.prep[TM.view], v = m.vs[TM.view], b = P.box, dpr = m.dpr;
const bw = Math.max(b.x1 - b.x0, 1), bh = Math.max(b.y1 - b.y0, 1);
const mw = m.mw, mh = Math.round(Math.max(48, Math.min(150, mw * bh / bw)));
if (m.mini.style.height !== mh + 'px') { m.mini.style.height = mh + 'px'; m.mcache = null; }
const s = Math.min((mw - 10) / bw, (mh - 10) / bh);
const L = { s, x0: b.x0, y0: b.y0, ox: (mw - bw * s) / 2, oy: (mh - bh * s) / 2 };
m.mm = L;
const key = [TM.view, TM.show, TM.plan, mw, mh, dpr].join('|');
if (!m.mcache || m.mcache.key !== key || m.mcache.rows !== m.prep.rows) {
const oc = document.createElement('canvas');
oc.width = Math.round(mw * dpr); oc.height = Math.round(mh * dpr);
const o = oc.getContext && oc.getContext('2d');
if (!o) return;
o.setTransform(dpr, 0, 0, dpr, 0, 0);
o.fillStyle = '#464542';
P.list.forEach((n) => { if (!n.taken || tmFaded(n)) o.fillRect((n.x - b.x0) * s + L.ox - 0.4, (n.y - b.y0) * s + L.oy - 0.4, 0.9, 0.9); });
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
o.fillStyle = TM_COL[g];
P.list.forEach((n) => { if (n.taken === g && !tmFaded(n)) o.fillRect((n.x - b.x0) * s + L.ox - 1, (n.y - b.y0) * s + L.oy - 1, 2, 2); });
});
m.mcache = { key, rows: m.prep.rows, oc };
}
if (m.mini.width !== Math.round(mw * dpr) || m.mini.height !== Math.round(mh * dpr)) { m.mini.width = Math.round(mw * dpr); m.mini.height = Math.round(mh * dpr); }
c.setTransform(1, 0, 0, 1, 0, 0);
c.clearRect(0, 0, m.mini.width, m.mini.height);
c.drawImage(m.mcache.oc, 0, 0);
c.setTransform(dpr, 0, 0, dpr, 0, 0);
const vw = m.w / v.k, vh = m.h / v.k;
const rx = (v.cx - vw / 2 - b.x0) * s + L.ox, ry = (v.cy - vh / 2 - b.y0) * s + L.oy, rw = vw * s, rh = vh * s;
c.fillStyle = 'rgba(232,237,243,.10)'; c.strokeStyle = 'rgba(232,237,243,.85)'; c.lineWidth = 1;
c.beginPath(); c.rect(rx, ry, rw, rh); c.fill(); c.stroke();
}

dash.draw('tree_map', {
mount: (el) => tmMount(el),
update: (el, m) => tmUpdate(el, m),
unmount: (el, m) => { if (m && m.raf) cancelAnimationFrame(m.raf); },
});


/* ===== src/guide.js ===== */
/* ===================== guide.js: the guidance around the advice (29 Dec 2026) =====================
Three things, all worked out on the page from what an analysis already wrote, so no build has to be analysed again:
- how sure each suggestion is, and what makes one unsure (sureOf); unsure ones go below the others everywhere (main.js asks window.guideUnsure)
- how to do it in game, step by step, in the fold of each card (howTo)
- where the build stands and whether the plan followed fits it (coach)
main.js and pics.js cannot see this file's names on the live dashboard: what they call is on window. */

const DOUBTS = [
[/that part of the gain is an estimate/i, 'Part of the gain is an estimate, not a measurement.'],
[/their effect was put in by hand/i, 'Path of Building cannot read all of its lines, so their effect was put in by hand.'],
[/mostly means it cannot score/i, 'Path of Building cannot score what you would give up for it.'],
[/counts it as always up/i, 'It is counted as always on. The real gain depends on how often you keep it up.'],
[/Path of Building cannot score (?:it|this|that)\b|picked by its text/i, 'Path of Building cannot score it, so it was picked by what its text says.']
];
const guideA = () => (whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {});
function topShare(d) {
const T = ((guideA().detail || {}).top_players || {}).list || [], t = T.find((x) => x.rank != null && Number(x.rank) === Number(d.rank)), m = /(\d+)% of (?:the level|top players)/.exec(d.why || '');
return t ? t.pct : m ? +m[1] : null;
}
function sureOf(d) {
const text = [d.why, d.detail, d.tradeoff, d.confidence].filter(Boolean).join(' '), no = [], yes = [], pct = topShare(d), basic = !!guideA().basic;
if (basic) return { n: 0, word: 'A rule', no: ['A rule of thumb, not measured. The deep analysis measures it on your build.'], yes: [] };
if (d.clash) no.push(d.clash === 'pob' ? 'Top players take it, but it gains next to nothing here in Path of Building.' : 'It gains in Path of Building, but few top players take it.');
if (Array.isArray(d.unsure)) no.push(...d.unsure);
DOUBTS.forEach(([re, t]) => { if (re.test(text) && no.indexOf(t) < 0) no.push(t); });
const seen = /PoB-measured|measured in path of building/i.test(d.confidence || '');
if (!seen && !no.length) no.push('Not measured in Path of Building.');
if (seen) yes.push(/stacked in plan order/.test(d.confidence) || d.ord ? 'Measured on your build in Path of Building, on top of the steps before it.' : 'Measured on your build in Path of Building.');
if (pct != null && pct >= 35) yes.push(pct + '% of top players of this build use it.');
return no.length ? { n: 1, word: 'Unsure', no, yes } : pct != null && pct >= 50 ? { n: 3, word: 'Very sure', no, yes } : { n: 2, word: 'Sure', no, yes };
}
window.guideUnsure = (d) => { const s = sureOf(d); return s.n === 1; };
function sureTag(d) {
const s = sureOf(d), t = make('span', 'gt sure sure-' + s.n), p = make('span', 'sure-p'); if (!s.n) return null;
p.setAttribute('aria-hidden', 'true'); for (let i = 1; i < 4; i++) p.append(make('i', i <= s.n ? 'on' : '')); t.append(p, s.word); t.title = s.no.concat(s.yes).join(' '); return t;
}
window.guideSplit = (box, L, i) => {
if (window.guideUnsure(L[i]) && (i === 0 || !window.guideUnsure(L[i - 1]))) box.append(make('p', 'pg-note ps-or sure-h', (i ? 'Less sure. ' : 'All of these are less sure. ') + 'Each says why. Do them after the others, or skip them.'));
};

function whyLine(d) {
const g = Math.max(d.gain_map || 0, d.gain_ehp || 0), pct = topShare(d), hit = /The biggest (\w+) hit you survive goes from ([\d,]+) to ([\d,]+)\./.exec(d.tradeoff || ''), n = (s) => Number(String(s).replace(/,/g, ''));
if (d.clash || d.back) return '';
if (g < 0.5 && hit && n(hit[3]) > n(hit[2]) * 1.1) return 'It closes a gap the EHP figure does not show: the biggest ' + hit[1] + ' hit you survive goes from ' + hit[2] + ' to ' + hit[3] + '.';
if (/^(It swaps the lines? that helps? you least|One of the best \w+ gains per point)/.test(d.why || '') || (pct >= 50 && d.cost === 'Points')) {
const lose = /You lose: ([^.]+?)\.(?:\s|$)/.exec(d.tradeoff || ''), per = d.cost === 'Points' && d.nodes && d.nodes.add && d.nodes.add.length;
if (pct >= 50) return pct + '% of top players of this build take it, and it gains on yours too.';
if (lose && d.slot) return 'The least useful line on your ' + String(d.slot).toLowerCase().replace(/ (\d)$/, ' $1') + ' is ' + lose[1].split(';')[0].trim() + '. This does more in its place.';
if (per && g >= 0.5) return 'About ' + fmtDec(Math.round(g / per * 10) / 10) + '% a point: one of the best you can still reach.';
}
if (/^[^.]{1,40} is used in weapon set \d, so this only/.test(d.why || '')) { const st = /^(.+?)\.\s+[+\u2212-]?\d/.exec(d.detail || ''); if (st) return 'Gives ' + st[1].split(';')[0].trim() + '.'; }
return '';
}

const listNames = (t) => { const m = new Map(); String(t).split(/,\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return Array.from(m, ([k, n]) => k + (n > 1 ? ' \u00d7' + n : '')).join(', '); };
function howTo(d) {
const up = String(d.upgrade || ''), out = [], swap = /^(.+?) in place of (.+?)(?: \(.*)?$/.exec(up), slot = String(d.slot || '').toLowerCase(), pay = d.pay || (d.cost === 'Points' ? pointsSource(d) : '') || '', set = /weapon set (\d)/.exec(up), code = 'Back here, press Update code under More so the next advice knows about it.';
if (d.cost === 'Points' || /^passive/.test(slot)) {
const drop = /dropping ([^.]+)\./.exec(pay), name = up.replace(/ in weapon set \d/, '').replace(/ \(\d+ points?\)$/, '').replace(/ in place of .*/, ''), n = d.nodes && d.nodes.add ? d.nodes.add.length : 0;
if (drop) out.push('In town, talk to the Hooded One and choose Refund Passives. Refund ' + listNames(drop[1]) + '. Each point costs gold.');
else if (/level/.test(pay)) out.push('Wait for the points: ' + pay.replace(/^Paid for by /, '').replace(/\.$/, '') + '.');
if (set) out.push('Open the passive tree and pick weapon set ' + set[1] + ', so the points only count with those weapons out.');
out.push('Take ' + name + (n > 1 ? ' and the ' + (n > 2 ? n - 1 + ' passives' : 'passive') + ' on the way. Show me lights the path up' : '') + '.');
out.push('Look at your resistances and attributes before you leave town. Nothing you wear should turn red.');
return out;
}
if (/already corrupted/.test(up)) return ['Nothing to do today.', 'When you next replace your ' + slot + ', pay a little more for one that already has this line.', 'Do not use a Vaal Orb on the one you wear: it can change or ruin its mods.'];
if (/rune|soul core|idol/i.test(up) && swap) return ['Get ' + swap[1] + ' from the Currency Exchange or trade.', 'Put it in the socket that holds ' + swap[2] + '. The old one is destroyed, so be sure first.', 'Check your resistances: a rune often carries some.'];
if (d.cost === 'Spirit' || /skill gem|support/.test(slot)) {
if (swap) out.push('Turn ' + swap[2] + ' off or take it out' + (d.cost === 'Spirit' ? ', which frees its Spirit' : '') + '.');
out.push('Get ' + (swap ? swap[1] : up.replace(/^Add /, '')) + ': cut it from an uncut gem, or buy it.');
out.push(d.cost === 'Spirit' ? 'Put it in and switch it on. Your Spirit figure should not go red.' : 'Put it in' + (swap ? ' the same place' : ' a free skill slot') + '. If it stays red, you are short of an attribute.');
return out;
}
if (safeTradeUrl(d.link1_url)) {
const lose = /You lose: ([^.]+?)\.(?:\s|$)/.exec(d.tradeoff || '');
out.push('Press Search trade. It opens the trade site with what helps your build most' + (noTrade() ? '' : ', inside your budget') + '.');
out.push('Compare it with yours before you buy. Fire, cold and lightning resistance have to stay at 75% with it on' + (lose && /resist/i.test(lose[1]) ? ': yours gives ' + lose[1].split(';').map((x) => x.trim()).filter((x) => /resist/i.test(x)).join(' and ') : '') + '.');
if (/random/.test(d.tradeoff || '') && /jewel/.test(slot)) out.push('Its lines are random. Buy only one that has the lines named above.');
out.push(safeTradeUrl(d.link2_url) ? 'Nothing you can afford? Use the looser search, or leave this step and do the next.' : 'Nothing you can afford? Leave this step and do the next.');
out.push(code); return out;
}
return out;
}
window.guideCard = (d, card, gains, more) => {
const s = sureOf(d), t = sureTag(d); if (t) gains.append(t);
const l = card.querySelector('.upc-l:not(.upc-get)'), w = whyLine(d); if (l && w) { l.textContent = w; if (d.why && firstSentence(d.why) === String(d.why).trim()) { const p = make('p'); p.append(make('b', null, 'Why: '), d.why); more.append(p); } }
if (s.n === 1 && !d.clash) { const u = make('p', 'upc-l sure-l'); u.append(make('b', null, 'Unsure: '), s.no[0].charAt(0).toLowerCase() === 'p' && /^Path of/.test(s.no[0]) ? s.no[0] : s.no[0].charAt(0).toLowerCase() + s.no[0].slice(1)); if (l) l.after(u); }
const H = howTo(d), first = more.children[1] || null;
const two = make('div', 'how2'); if (H.length) { const b = make('div', 'how'), ol = make('ol'); b.append(make('b', 'how-h', 'How to do it')); H.forEach((x) => ol.append(make('li', null, x))); b.append(ol); two.append(b); }
if (s.n) { const b = make('div', 'how how-s'); b.append(make('b', 'how-h', 'How sure is this?')); const ul = make('ul'); s.yes.forEach((x) => { const li = make('li'); li.append(sy('ok'), x); ul.append(li); }); s.no.forEach((x) => { const li = make('li', 'no'); li.append(sy('warn'), x); ul.append(li); });
const c = /^(Gear|Cheap|Gems)$/.test(d.cost) ? /Price[^.]*:.*$/.exec(evidenceOf(d) || '') : null; if (c) { const li = make('li', 'inf'); li.append(sy('coin'), c[0] + '.'); ul.append(li); }
b.append(ul); two.append(b); }
if (two.children.length) more.insertBefore(two, first);
const sm = more.querySelector('summary'); if (sm && H.length) sm.replaceChildren(sy('why'), 'How and why');
};

const LANE = { good: ['Strong', 'ok'], mid: ['Fair', 'scales'], low: ['Weak', 'warn'], none: ['', 'info'] };
function standing() {
const A = guideA(), D = A.detail; if (!D || A.basic) return null;
const C = rowsOf('c_checks') || [], parts = ((D.mapping || {}).parts || []), part = (k) => parts.find((p) => p.key === k), boss = focusKey() === 'boss', by = (v) => (v == null ? 'none' : v >= 75 ? 'good' : v >= 55 ? 'mid' : 'low'), L = [];
const el = C.filter((c) => /^(fire|cold|lightning) resist/i.test(c.check) && typeof c.value === 'number'), un = el.filter((c) => c.value < (c.target || 75)), ch = C.find((c) => /^chaos resist/i.test(c.check) && typeof c.value === 'number'), hit = C.find((c) => /hit survived/i.test(c.check) && typeof c.value === 'number' && c.target);
const kill = part('kill'), safe = part('safe'), move = part('speed'), live = (rowsOf('c_live') || [])[0] || {};
L.push({ k: 'dmg', sym: 'swords', name: 'Damage', s: !boss && kill ? by(kill.score) : 'none', v: live.dps ? shortNum(live.dps) + ' boss DPS' : '', why: !boss && kill ? kill.value + ', ' + Math.round(kill.score) + ' of 100 for killing in a tier 15 map' : 'A boss has no pass mark here: compare it with how long your fights take' });
const r = hit ? hit.value / hit.target : null, sv = r != null ? (r >= 1 ? 'good' : r >= 0.7 ? 'mid' : 'low') : by(safe && safe.score);
L.push({ k: 'safe', sym: 'shield', name: 'Survival', s: sv, v: hit ? 'biggest ' + (/physical|fire|cold|lightning|chaos/i.exec(hit.check) || [''])[0].toLowerCase() + ' hit ' + fmtInt(hit.value) : safe ? safe.value : '', why: hit ? 'The hardest hits want ' + fmtInt(hit.target) + ' or more' : '' });
if (el.length) L.push({ k: 'res', sym: 'ward', name: 'Resistances', s: un.length ? 'low' : ch && ch.value < 50 ? 'mid' : 'good', v: un.length ? un.map((c) => c.check.split(' ')[0] + ' ' + c.value + '%').join(', ') : 'elements capped' + (ch ? ', chaos ' + ch.value + '%' : ''), why: un.length ? 'Fire, cold and lightning should all be 75% in maps' : ch && ch.value < 50 ? 'Chaos is not a must, but it is the next one to raise' : 'Nothing to do here' });
if (move && !boss) L.push({ k: 'speed', sym: 'boots', name: 'Speed', s: by(move.score), v: String(move.value).replace(' movement speed', ''), why: 'Movement speed saves the time between packs' });
const g = (k) => (L.find((x) => x.k === k) || {}).s;
const focus = g('res') === 'low' ? 'res' : g('safe') === 'low' ? 'safe' : g('dmg') === 'low' ? 'dmg' : g('safe') === 'mid' && g('dmg') !== 'mid' ? 'safe' : g('dmg') === 'mid' ? 'dmg' : g('speed') === 'low' ? 'speed' : '';
return { L, focus, un, hit, D };
}
const COACH = {
res: ['Cap your resistances first', 'Every percent under 75% makes each hit of that type hurt more. It is the cheapest safety there is, so it comes before damage.'],
safe: ['Survival is what to fix next', 'You will gain more from not dying than from killing faster.'],
dmg: ['Damage is what to fix next', 'You survive well enough. Killing faster now also means fewer hits taken.'],
speed: ['Speed is what to fix next', 'You hit hard and live. Moving faster is where the time goes now.'],
'': ['Nothing is holding you back', 'No weak area stands out, so follow the plan in order and take what is cheap first.']
};
function planFit(S) {
const u = planUnit(), P = u && u.analysis && u.analysis.detail && u.analysis.detail.plans, cur = planPicked(u); if (!P || !cur || P.list.length < 2) return null;
const L = P.list.map((q) => planFocus(u, q)), nm = (p) => (PLAN_ABOUT[p.id] || [p.name])[0], pc = (v) => fmtDec(Math.abs(v)) + '%';
if (S.focus === 'safe' && cur.ehp_pct < 0) {
const b = L.filter((p) => p.id !== cur.id && p.ehp_pct > 0 && p.dps_pct > 0).sort((x, y) => y.dps_pct - x.dps_pct)[0]; if (!b) return null;
return { to: b, text: 'You follow the ' + nm(cur) + ' plan, which takes ' + pc(cur.ehp_pct) + ' off your EHP. ' + nm(b) + ' adds ' + pc(b.ehp_pct) + ' instead and still gives about ' + pc(b.dps_pct) + ' more damage.', stay: 'Rarely die? Then staying on ' + nm(cur) + ' is fine.' };
}
if (S.focus === 'dmg' && cur.id === 'ehp') {
const b = L.find((p) => p.id === 'balanced') || L.find((p) => p.id === 'dps'); if (!b || b.dps_pct < cur.dps_pct + 5) return null;
return { to: b, text: 'You follow the ' + nm(cur) + ' plan. ' + nm(b) + ' gives about ' + pc(b.dps_pct) + ' more damage against ' + pc(cur.dps_pct) + '.', stay: 'Still dying a lot? Then stay on ' + nm(cur) + '.' };
}
return null;
}
async function planFollow(p) {
const u = planUnit(), P = u.analysis.detail.plans, nm = (PLAN_ABOUT[p.id] || [p.name])[0]; passLocal = null; const mine = planLocal2(u.id, p.id);
try { await saveChar({ plan: p.id === P.default ? null : p.id, up_sort: null }, u.id); toast(nm + ' plan: the steps, the tree and the totals follow it.'); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
mine(); ['plan_pick', 'coach', 'simple_view'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
}
function planLocal2(key, v) { const m = planLocal = { key, v }; return () => { if (planLocal === m) planLocal = null; }; }
function coachBox(box) {
const S = standing(); if (!S) return false;
const [head, line] = COACH[S.focus], h = make('h2', 'co-h', head), row = make('div', 'co-l'); row.setAttribute('role', 'list');
box.append(h, make('p', 'co-p', S.focus === 'safe' && S.hit ? 'A ' + (/physical|fire|cold|lightning|chaos/i.exec(S.hit.check) || ['single'])[0].toLowerCase() + ' hit over ' + fmtInt(S.hit.value) + ' kills you from full life. ' + line : line));
S.L.forEach((x) => {
const c = make('div', 'co-i co-' + x.s + (x.k === S.focus ? ' co-now' : '')), t = make('div', 'co-t'), [w, i] = LANE[x.s]; c.setAttribute('role', 'listitem');
t.append(sy(x.sym), x.name); c.append(t, make('b', 'co-w', w || x.v)); if (w) c.append(make('span', 'co-v', x.v)); if (x.why) c.append(make('small', null, x.why)); row.append(c);
});
box.append(row);
const F = planFit(S);
if (F) { const f = make('div', 'co-f'), b = make('button', 'pg-btn co-b', 'Follow ' + (PLAN_ABOUT[F.to.id] || [F.to.name])[0]); b.type = 'button'; b.addEventListener('click', () => { b.disabled = true; planFollow(F.to); }); f.append(make('p', null, F.text), b, make('span', 'pg-note', F.stay)); box.append(f); }
return true;
}
dash.draw('coach', (el) => { el.replaceChildren(); const on = !(typeof svSimple === 'function' && svSimple()) && coachBox(el); el.classList.toggle('nj-off', !on); });
window.guideBuild = () => {
const c = startChar(); if (!c) return null;
const u = c.id === 'main' ? mainU(rowsOf('maindoc') || []) : (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === c.id), M = u && u.analysis && u.analysis.detail && u.analysis.detail.mapping;
if (!M || !Array.isArray(M.parts) || !M.parts.length) return null;
const score = {}; M.parts.forEach((p) => { if (typeof p.score === 'number') score[p.key] = p.score; }); return { name: c.name, score };
};

window.craftWhy = (x) => {
const n = x.open, slots = n === 1 ? 'one open slot' : n + ' open slots', keep = x.good ? 'the ' + (x.good === 1 ? 'good mod' : x.good + ' good mods') + ' on it ' + (x.good === 1 ? 'is' : 'are') + ' safe' : 'nothing on it is lost';
const W = {
exalt: x.two && n >= 2 ? 'It has ' + slots + '. With the omen one orb adds two mods, so you get two chances at a good one, and ' + keep + '.' : n > 0 ? 'It has ' + slots + ', and this orb only adds, so ' + keep + '.' : '',
desecration_bone: n > 0 ? 'It adds a hidden mod, and at the Well of Souls you pick one of three. Three choices beat one blind roll, and ' + keep + '.' : 'Every slot is taken, so it swaps one mod for a hidden one. At the Well of Souls you then pick the best of three.',
reveal: 'It costs nothing, and you choose the best of three before anything else is spent.',
regular_essence: 'An essence adds the mod it names every time. Take the sure one first, then roll for the rest.',
perfect_essence_or_alloy: 'It adds the mod it names every time, in place of one the item has.',
transmute: 'A white item cannot take most orbs. This is the cheapest way in: see what the first mod is before you spend more.',
augment: 'It has room for a second mod, and this is the cheapest way to fill it.',
regal: 'It turns the item rare and keeps what is on it, which opens the other slots.',
alchemy: 'It makes the item rare in one go, for less than doing it mod by mod.',
chaos: 'No slot is free, so a mod has to go before a better one can come. This does both in one orb, but it picks which one goes.',
annul: 'It takes one mod off to open a slot. Only do it when the odds favour losing a bad one.',
forgemark: 'It rolls only what you mark, so ' + keep + '. An item can be reforged once, so it is worth doing well.'
};
const t = W[x.kind]; if (!t) return '';
return t + (x.alt != null && x.p > x.alt + 0.05 ? ' The next best way gets there ' + Math.round(100 * x.alt) + '% of the time, this one ' + Math.round(100 * x.p) + '%.' : '');
};
UP_DRAWS.concat(['coach', 'simple_view', 'rm_list']).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });

/* ===== src/motion.js ===== */
/* ===================== motion.js: movement that says what changed (29 Dec 2026) =====================
live.js already rolls the headline numbers and folds a ticked step. This adds three more, each after something the player pressed:
- the mark of the chosen tab or option glides from the old one to the new one
- when another plan or sort is picked, the steps move from where they were to where they are now, so you see what went up or down
- on the crafting page the next move steps in when it is a new one
Nothing moves on load, or for someone who asked their system for less motion. */
const mvStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MV_EASE = 'cubic-bezier(.2,.8,.2,1)';
const MV_ON = '.nj-fsw, .nj-tabbtn, .gn-b';
const mvOn = (b) => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true';
document.addEventListener('click', (e) => {
const b = e.target.closest && e.target.closest(MV_ON); if (!b || mvStill() || mvOn(b)) return;
const g = b.parentElement, was = g && Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)); if (!was) return;
const r = was.getBoundingClientRect(); if (!r.width) return;
let n = 0; const wait = () => {
if (!g.isConnected || n++ > 20) return;
const now = Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)), q = now && now !== was && now.getBoundingClientRect();
if (!q || !q.width || Math.abs(q.left - r.left) + Math.abs(q.top - r.top) < 2) { requestAnimationFrame(wait); return; }
const cs = getComputedStyle(now), solid = !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor); if (!solid) return;   // the underlined tabs keep their line
now.style.setProperty('--mv-bg', cs.backgroundColor); now.classList.add('mv-g');
const a = now.animate([{ transform: `translate(${r.left - q.left}px, ${r.top - q.top}px)`, width: r.width + 'px', height: r.height + 'px' }, { transform: 'none', width: q.width + 'px', height: q.height + 'px' }], { duration: 260, easing: MV_EASE, pseudoElement: '::after' });
const end = () => { now.classList.remove('mv-g'); now.style.removeProperty('--mv-bg'); }; a.onfinish = end; a.oncancel = end;
};
requestAnimationFrame(wait);
}, true);
const MV_LISTS = '.nj-nextlist, .upc-list'; let mvUntil = 0, mvAt = new Map(), mvAct = new Map(), mvT = 0;
const mvPlaces = () => {
const m = new Map();
document.querySelectorAll(MV_LISTS).forEach((l) => {
if (!l.getClientRects().length) return; const own = l.closest('[data-draw]'), id = (own ? own.dataset.draw + (own.dataset.kind || '') : '') + (l.closest('.nj-panel') && l.closest('.nj-panel').previousElementSibling ? 'b' : 'a');
const L = l.querySelectorAll(':scope > .upc[data-rank]'); if (L.length) { const t = L[0].offsetTop; L.forEach((c) => m.set(id + '|' + c.dataset.rank, { y: c.offsetTop - t, c })); }
}); return m;
};
document.addEventListener('click', (e) => {
if (!e.target.closest || mvStill() || !e.target.closest('.pl3-b, .co-b, .nj-fsw')) return;
mvAt = mvPlaces(); mvAct.clear(); mvUntil = performance.now() + 1800;
}, true);
new MutationObserver(() => {
if (mvT || performance.now() > mvUntil || !mvAt.size) return;
mvT = requestAnimationFrame(() => {
mvT = 0; const t = performance.now(), now = mvPlaces(); let k0 = 0;
now.forEach((n, k) => {
const w = mvAt.get(k), a = mvAct.get(k), going = a && t - a.t < 440; if ((w && w.c === n.c) || k0++ > 24) return;   // the same element: still on its way, or never moved
const from = going ? a.y : w ? w.y : null, dy = from == null ? null : from - n.y; if (dy != null && (Math.abs(dy) < 4 || Math.abs(dy) > 1600)) return;
if (!going) mvAct.set(k, { y: from, t });
const an = n.c.animate(dy == null ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: MV_EASE }); if (going) an.currentTime = t - a.t;
});
mvAt = now;
});
}).observe(document.querySelector('.pg') || document.body, { subtree: true, childList: true });
let mvMove = '';
new MutationObserver(() => {
const t = document.querySelector('#craft .cr #results .top1 .moves, #craft .cr #results .top1 ol, #craft .cr #results .top1'), h = document.querySelector('#craft .cr #results .top1 b'); if (!t) { if (!document.querySelector('#craft .cr #results > *')) mvMove = ''; return; }
const li = t.querySelector('li') || t, k = (li.textContent || '').replace(/\s+/g, ' ').slice(0, 90); if (!h || k === mvMove) return;
const had = mvMove; mvMove = k; if (!had || mvStill()) return;
li.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: MV_EASE });
}).observe(document.querySelector('#craft') || document.body, { subtree: true, childList: true });
