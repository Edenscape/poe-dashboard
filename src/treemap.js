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
/* onlyBad: beside the recommended tree it speaks up only when the marks take more points than there are, since that tree is then made from a wrong one */
window.tmMarks = (el, rows, onlyBad) => {
const a = rows.filter((r) => r.taken && r.taken !== r.was), d = rows.filter((r) => r.was && !r.taken); if (!a.length && !d.length) return;
const P = tmPoints(rows, (charDoc() || {}).level), n = P.now.all - P.was.all, none = a.filter((r) => !r.was && isAttr(r) && /any Attribute$/.test(r.effect)).length;
  if (onlyBad && !P.over.length) return;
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
// a trackpad pinch arrives as Ctrl and a small number; a mouse notch is about 100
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
if (p) { p.style.setProperty('--c', TM_COL[n.taken] || 'light-dark(#b7b2b9, #5c5a54)'); h.append(p); }
dot.style.background = n.taken ? TM_COL[n.taken] : 'light-dark(#b7b2b9, #5c5a54)';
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
const full = window.innerWidth > 860 && el.closest('.tree-on') ? parseFloat(getComputedStyle(document.getElementById('gn')).height) || 0 : 0, h = Math.round(full ? Math.max(520, full) : w > 600 ? Math.max(480, Math.min(w * 0.9, window.innerHeight - (window.innerWidth >= 1440 && window.innerHeight >= 700 ? 176 : 236))) : Math.max(340, Math.min(520, window.innerHeight * 0.56))); // on a computer the map fills the window under its controls; on a phone it leaves room to scroll past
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
const al = ctx.globalAlpha; if (al < 1) { ctx.globalAlpha = 1; ctx.fillStyle = tone('light-dark(#fdfbf8, #0e0e0d)'); ctx.beginPath(); ctx.arc(n.sx, n.sy, q + 1, 0, 6.2832); ctx.fill(); ctx.globalAlpha = al; } // so links do not show through a faint picture
ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.clip(); ctx.drawImage(im, f.a[1], f.a[2], f.a[3], f.a[4], n.sx - q, n.sy - q, q * 2, q * 2); ctx.restore();
ctx.lineWidth = Math.max(2, Math.min(3.5, q * 0.16)); ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.stroke();
if (key) { ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, q + 4.5, 0, 6.2832); ctx.stroke(); }
n.pr = q + (key ? 5 : 1); return true;
}
// Show me: the route to a recommended passive draws itself outward from the passives you have, a point at a time (27 Dec 2026).
// It stays drawn afterwards, so the way there shows on the Current tree as well as the Recommended one.
function tmTrace(P) {
const T = TM.trace; if (!T || TM.view !== 'tree') return null;
if (T.P === P) return T;
const ids = new Set(T.ids), adj = new Map(), node = new Map(), dep = new Map(), segs = [], keys = new Set();
P.edges.forEach((e) => [0, 1].forEach((i) => { const n = e[i]; if (!ids.has(n.id)) return; node.set(n.id, n); if (!adj.has(n.id)) adj.set(n.id, []); adj.get(n.id).push(e[1 - i]); }));
let front = [];
node.forEach((n, id) => { const o = adj.get(id).find((x) => !ids.has(x.id) && x.taken && x.taken !== 'drop'); if (o) { dep.set(id, 1); front.push(id); segs.push([o, n, 0]); } });
while (front.length) { const nx = []; front.forEach((id) => adj.get(id).forEach((o) => { if (!ids.has(o.id) || dep.has(o.id)) return; dep.set(o.id, dep.get(id) + 1); nx.push(o.id); segs.push([node.get(id), o, dep.get(id)]); })); front = nx; }
// what the walk never reached (a route that starts from an earlier step you have not taken yet) shows from the start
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
ctx.lineWidth = 1; ctx.strokeStyle = tone('light-dark(#d9d7da, #2f2e2c)'); ctx.beginPath();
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
ctx.globalAlpha = 0.42; ctx.strokeStyle = tone('light-dark(#807b82, #8b867b)'); const drawn = tmIcon(ctx, n, tmRad(n, k)); ctx.globalAlpha = 1;
if (drawn) return;
}
const r = tmRad(n, k);
ctx.fillStyle = tone(n.kind === 'Normal' ? 'light-dark(#cccacd, #353431)' : 'light-dark(#b2adb4, #4c4b48)');
if (r < 1.6) ctx.fillRect(n.sx - r, n.sy - r, r * 2, r * 2);
else { ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill(); }
});
ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.8, Math.min(3.4, 70 * k));
const isRec = TM.plan === 'rec' && P.list.some((n) => n.taken === 'add' || n.taken === 'drop'), dim = (g) => (isRec && g !== 'add' && g !== 'drop' ? 0.34 : 1), wide = ctx.lineWidth;
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
if (!colored[g].length) return;
ctx.globalAlpha = dim(g); ctx.lineWidth = isRec && dim(g) === 1 ? wide + 1.6 : wide; ctx.setLineDash(g === 'drop' ? [5, 5] : []);
ctx.strokeStyle = tone(TM_COL[g]); ctx.beginPath();
colored[g].forEach((e) => { ctx.moveTo(e[0].sx, e[0].sy); ctx.lineTo(e[1].sx, e[1].sy); });
ctx.stroke();
});
ctx.globalAlpha = 1; ctx.setLineDash([]);
const mine = vis.filter((n) => n.taken && !tmFaded(n));
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
ctx.fillStyle = tone(TM_COL[g]); ctx.strokeStyle = tone(TM_COL[g]); ctx.globalAlpha = dim(g);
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
ctx.strokeStyle = ctx.fillStyle = tone(TM_COL.add); ctx.lineWidth = wide + 1.6; ctx.lineCap = 'round'; ctx.beginPath();
T.segs.forEach(([a, b, d]) => { const f = Math.max(0, Math.min(1, tq - d)); if (f > 0) { ctx.moveTo(a.sx, a.sy); ctx.lineTo(a.sx + (b.sx - a.sx) * f, a.sy + (b.sy - a.sy) * f); } });
ctx.stroke();
T.segs.forEach(([a, b, d]) => { [a, b].forEach((n) => { if (T.dep.has(n.id) && n.taken !== 'add' && T.dep.get(n.id) <= tq) { ctx.beginPath(); ctx.arc(n.sx, n.sy, tmRad(n, k) + 2.2, 0, 6.2832); ctx.fill(); } }); });
if (tracing) m.schedule();
}
const hits = words.length ? vis.filter((n) => words.every((t) => n.hay.includes(t))) : [];
if (hits.length) {
ctx.strokeStyle = tone(TM_HIT); ctx.lineWidth = 2;
hits.forEach((n) => { ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(5, tmRad(n, k) + 4), 0, 6.2832); ctx.stroke(); });
}
const px = Math.round(Math.max(11, Math.min(14, 10 + k * 14)));
/* the next points from levelling: a plus in a gold ring on the one to take first, then their order (desk.js) */
const PT = (window.ptNodes ? window.ptNodes() : []).map((i) => P.list.find((n) => n.id === i)).filter(Boolean);
if (PT.length) {
ctx.save(); ctx.strokeStyle = tone('light-dark(#8f6400, #e3b95a)'); ctx.lineCap = 'round'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 5]); ctx.beginPath(); PT.forEach((n, i) => { if (i) ctx.lineTo(n.sx, n.sy); else ctx.moveTo(n.sx, n.sy); }); ctx.stroke(); ctx.setLineDash([]);
PT.slice().reverse().forEach((n) => { const i = PT.indexOf(n), r = i ? (k > 0.12 ? 9 : 4) : 11; ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fillStyle = tone('light-dark(#ffffff, #17141a)'); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
if (!i) { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(n.sx, n.sy - 5); ctx.lineTo(n.sx, n.sy + 5); ctx.moveTo(n.sx - 5, n.sy); ctx.lineTo(n.sx + 5, n.sy); ctx.stroke(); }
else if (r > 5) { ctx.fillStyle = tone('light-dark(#8f6400, #e3b95a)'); ctx.font = '700 11px "TeX Gyre Heros", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), n.sx, n.sy + .5); } });
ctx.restore();
}
ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
const discs = mine.concat(near ? vis.filter((n) => !mine.includes(n)) : []).filter((n) => n.pr || (mine.includes(n) && n.kind !== 'Normal')).map((n) => ({ n, r: (n.pr || tmRad(n, k) + 2) - 1 }));
const cur = m.hover || m.sel, placed = (m.block || []).slice();
const label = (n, color, must, weight) => {
if (!n.name) return;
ctx.font = (weight || 600) + ' ' + px + 'px "TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif';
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
ctx.lineWidth = 4; ctx.strokeStyle = tone('light-dark(rgba(252,250,253,.94), rgba(10,10,10,.92))'); ctx.strokeText(n.name, hit[0], hit[1]);
ctx.fillStyle = tone(color); ctx.fillText(n.name, hit[0], hit[1]);
};
if (cur && cur.vis && cur.kind !== 'Normal') label(cur, 'light-dark(#130f14, #ffffff)', true, 700);
if (hits.length && hits.length <= 40) hits.forEach((n) => { if (n !== cur) label(n, TM_HIT, true); });
const rank = { Keystone: 0, Notable: 1, Socket: 2, 'Class start': 3, 'Ascendancy start': 3 }, big = (n) => n.kind in rank && n !== cur && !hits.includes(n), order = (a, b) => rank[a.kind] - rank[b.kind];
const news = isRec ? mine.filter((n) => (n.taken === 'add' || n.taken === 'drop') && big(n)) : [];
news.sort(order).forEach((n) => label(n, TM_COL[n.taken], true, 700));
mine.filter((n) => big(n) && !news.includes(n)).sort(order).forEach((n) => label(n, isRec ? 'light-dark(#807b82, #8b867b)' : 'light-dark(#272328, #f0efeb)'));
if (near) vis.filter((n) => (!n.taken || tmFaded(n)) && big(n) && (n.kind === 'Notable' || n.kind === 'Keystone')).sort(order).forEach((n) => label(n, 'light-dark(#726d74, #948f86)', false, 400));
if (cur && cur.vis) {
ctx.strokeStyle = tone('light-dark(#130f14, #ffffff)'); ctx.lineWidth = 2;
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
const key = [TM.view, TM.show, TM.plan, mw, mh, dpr, isLight()].join('|');
if (!m.mcache || m.mcache.key !== key || m.mcache.rows !== m.prep.rows) {
const oc = document.createElement('canvas');
oc.width = Math.round(mw * dpr); oc.height = Math.round(mh * dpr);
const o = oc.getContext && oc.getContext('2d');
if (!o) return;
o.setTransform(dpr, 0, 0, dpr, 0, 0);
o.fillStyle = tone('light-dark(#bfbdc0, #464542)');
P.list.forEach((n) => { if (!n.taken || tmFaded(n)) o.fillRect((n.x - b.x0) * s + L.ox - 0.4, (n.y - b.y0) * s + L.oy - 0.4, 0.9, 0.9); });
['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
o.fillStyle = tone(TM_COL[g]);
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
c.fillStyle = tone('light-dark(rgba(30,25,34,.07), rgba(232,237,243,.10))'); c.strokeStyle = tone('light-dark(rgba(30,25,34,.7), rgba(232,237,243,.85))'); c.lineWidth = 1;
c.beginPath(); c.rect(rx, ry, rw, rh); c.fill(); c.stroke();
}

dash.draw('tree_map', {
mount: (el) => tmMount(el),
update: (el, m) => tmUpdate(el, m),
unmount: (el, m) => { if (m && m.raf) cancelAnimationFrame(m.raf); },
});

