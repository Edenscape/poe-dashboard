/* ===================== Passive tree map ===================== */
const TM = { show: 'all', view: 'tree', q: '', cmd: null, goto: null, plan: 'cur' };
function tmDraw() { dash.draw('tree_map'); }
const TM_COL = { core: '#d7dde5', set1: '#d03038', set2: '#66b01a', set3: '#338ced', add: '#10b981', drop: '#f97316' };
const TM_SET = { core: 'Core, in every weapon set', set1: 'Weapon set 1', set2: 'Weapon set 2', set3: 'Weapon set 3', add: 'Recommended: take', drop: 'Recommended: drop' };
const TM_SZ = { Normal: [26, 0.9, 5], Notable: [48, 1.7, 8], Keystone: [90, 3, 12], Socket: [48, 2, 8], 'Class start': [90, 3, 12], 'Ascendancy start': [90, 3, 12] };
const TM_FONT = '600 11px "Helvetica Neue", Helvetica, Arial, sans-serif';
const TM_HIT = '#fde047';
let TM_PREP = null;

function tmPrepare(rows) {
  if (TM_PREP && TM_PREP.rows === rows) return TM_PREP;
  const nodes = rows.map((r, i) => {
    const name = String(r.name == null ? '' : r.name), effect = String(r.effect == null ? '' : r.effect);
    return { i, id: Number(r.id), x: Number(r.x), y: Number(r.y), kind: String(r.kind), name, effect, taken: r.taken ? String(r.taken) : '', asc: Number(r.asc) === 1, hay: (name + ' ' + effect).toLowerCase() };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  rows.forEach((r, i) => {
    String(r.links == null ? '' : r.links).split(',').forEach((s) => {
      if (!s) return;
      const b = byId.get(Number(s));
      if (b && b.asc === nodes[i].asc) edges.push([nodes[i], b]);
    });
  });
  const part = (asc) => {
    const list = nodes.filter((n) => n.asc === asc);
    const es = edges.filter((e) => e[0].asc === asc);
    const b = tmBox(list);
    return { list, edges: es, box: b };
  };
  TM_PREP = { rows, tree: part(false), asc: part(true) };
  return TM_PREP;
}
function tmBox(list) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  list.forEach((n) => { if (n.x < x0) x0 = n.x; if (n.x > x1) x1 = n.x; if (n.y < y0) y0 = n.y; if (n.y > y1) y1 = n.y; });
  return list.length ? { x0, x1, y0, y1 } : { x0: -1, x1: 1, y0: -1, y1: 1 };
}
function tmWords() { return TM.q.toLowerCase().split(/\s+/).filter(Boolean); }
function tmHits(list) {
  const w = tmWords();
  return w.length ? list.filter((n) => w.every((t) => n.hay.includes(t))) : [];
}

// ----- the recommended tree: passive changes on the upgrade list marked to do now
// Node ids written in a row's text are used as given (before "pay with" / "drop" they are taken, after it dropped);
// a row with no ids gets the shortest path on the map from your tree to the notable it names.
const TM_PLAN = { rows: null, ups: null, out: null };
/** Where a passive change's points come from, when an older analysis only said it in words ("as you level", "levels 95 to 98"). */
function pointsSource(u) {
  if (u && u.pay) return u.pay;
  const t = String(u && u.upgrade || '') + ' ' + String(u && u.detail || '');
  if (/as you level|from level(?:ling|s)? \d|levels? \d+ (?:to|-) \d+/i.test(t)) return 'from levelling, as the row says.';
  return '';
}
function tmPlan(rows, ups) {
  if (TM_PLAN.rows === rows && TM_PLAN.ups === ups && TM_PLAN.out) return TM_PLAN.out;
  const byId = new Map(rows.map((r) => [Number(r.id), r]));
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
  rows.forEach((r) => {
    if (Number(r.asc) === 1) return;
    String(r.links == null ? '' : r.links).split(',').forEach((s) => {
      const b = Number(s), rb = byId.get(b);
      if (!s || !rb || Number(rb.asc) === 1) return;
      link(Number(r.id), b); link(b, Number(r.id));
    });
  });
  const isAsc = (i) => Number((byId.get(i) || {}).asc) === 1;
  const taken = new Set(rows.filter((r) => r.taken).map((r) => Number(r.id)));
  // weapon sets: 'core' nodes are shared by every set; 'set1'..'set3' nodes only count while that set is out
  const core = new Set(rows.filter((r) => r.taken === 'core').map((r) => Number(r.id)));
  const setOf = new Map(rows.filter((r) => /^set[123]$/.test(String(r.taken))).map((r) => [Number(r.id), String(r.taken)]));
  const setNames = Array.from(new Set(setOf.values())).sort();
  const add = new Set(), drop = new Set(), move = new Map(), items = [];
  const idsIn = (s) => (String(s).match(/\b\d{4,5}\b/g) || []).map(Number).filter((n) => byId.has(n));
  // shortest route from the main tree (not through another weapon set's nodes) to a notable
  const pathTo = (target) => {
    const prev = new Map(), q = [];
    core.forEach((t) => { if (!isAsc(t)) { prev.set(t, null); q.push(t); } });
    for (let k = 0; k < q.length; k++) {
      const cur = q[k];
      if (cur === target) break;
      (adj.get(cur) || []).forEach((nb) => { if (!prev.has(nb)) { prev.set(nb, cur); q.push(nb); } });
    }
    if (!prev.has(target)) return [];
    const out = [];
    for (let c = target; c != null && !core.has(c); c = prev.get(c)) out.push(c);
    return out.reverse();
  };
  // the class start: the start node most of your taken nodes hang off
  const starts = rows.filter((r) => Number(r.asc) !== 1 && String(r.kind) === 'Class start').map((r) => Number(r.id));
  let start = null, best = -1;
  starts.forEach((s) => { const n = (adj.get(s) || []).filter((x) => taken.has(x)).length; if (n > best) { best = n; start = s; } });
  if (best <= 0) start = null;
  const reach = (have) => {
    const seen = new Set([start]), q = [start];
    for (let k = 0; k < q.length; k++) (adj.get(q[k]) || []).forEach((nb) => { if (have.has(nb) && !seen.has(nb)) { seen.add(nb); q.push(nb); } });
    return seen;
  };
  // main-tree adds that only connect through a weapon set's nodes: those set nodes have to move to the main tree
  const movesFor = (d, a) => {
    if (start == null) return new Map();
    const base = new Set(Array.from(core).filter((i) => !isAsc(i) && !d.includes(i)).concat(Array.from(add), a));
    const seen = reach(base);
    const lost = a.filter((n) => !seen.has(n));
    const out = new Map();
    if (!lost.length) return out;
    // fewest weapon-set nodes on the route: main-tree steps cost 0, a weapon-set node costs 1
    const ok = (n) => base.has(n) || (setOf.has(n) && !d.includes(n));
    const cost = (n) => (base.has(n) ? 0 : 1);
    const dist = new Map([[start, 0]]), prev = new Map([[start, null]]), dq = [start];
    while (dq.length) {
      const cur = dq.shift(), dc = dist.get(cur);
      (adj.get(cur) || []).forEach((nb) => {
        if (!ok(nb)) return;
        const nd = dc + cost(nb);
        if (!dist.has(nb) || nd < dist.get(nb)) { dist.set(nb, nd); prev.set(nb, cur); if (cost(nb)) dq.push(nb); else dq.unshift(nb); }
      });
    }
    lost.forEach((n) => { for (let c = n; c != null; c = prev.get(c)) if (setOf.has(c) && !base.has(c)) out.set(c, setOf.get(c)); });
    return out;
  };
  const baseCache = new Map();
  const baseSeen = (s) => {
    if (!baseCache.has(s)) baseCache.set(s, reach(new Set(Array.from(core).filter((i) => !isAsc(i)).concat(Array.from(setOf).filter(([, k]) => k === s).map(([i]) => i)))));
    return baseCache.get(s);
  };
  // passives cut off from the class start, checked for the main tree and for each weapon set on top of it
  const cutOff = (d, a, mv) => {
    if (start == null) return { n: 0, where: '' };
    const coreHave = Array.from(core).filter((i) => !isAsc(i) && !d.includes(i)).concat(Array.from(add), a, Array.from(mv.keys()));
    let worst = { n: 0, where: '' };
    (setNames.length ? setNames : ['']).forEach((s) => {
      const have = new Set(coreHave.concat(Array.from(setOf).filter(([i, k]) => k === s && !d.includes(i) && !mv.has(i)).map(([i]) => i)));
      const seen = reach(have), was = baseSeen(s);
      // only count passives that reach the class start today (quest rewards and the like never do)
      let n = 0; have.forEach((i) => { if (!seen.has(i) && was.has(i) && String((byId.get(i) || {}).kind) !== 'Class start') n += 1; });
      if (n > worst.n) worst = { n, where: s };
    });
    return worst;
  };
  (ups || []).filter((u) => u.cost === 'Points' && u.do_now).forEach((u) => {
    const text = String(u.detail || '');
    const N = u.nodes && typeof u.nodes === 'object' ? u.nodes : null;
    const cut = text.search(/pay (?:for it )?with|by dropping|\bdrop(?:ping)? (?:the )?(?:\w+ )?nodes?\b|respec out/i);
    let a = N ? (N.add || []).map(Number).filter((n) => byId.has(n) && !core.has(n)) : idsIn(cut >= 0 ? text.slice(0, cut) : text).filter((n) => !core.has(n));
    const d = N ? (N.drop || []).map(Number).filter((n) => taken.has(n)) : cut >= 0 ? idsIn(text.slice(cut)).filter((n) => taken.has(n)) : [];
    let how = N ? 'analysis' : 'ids';
    const name = String(u.upgrade || '').split(/\s*[(:]/)[0].trim();
    if (!N && !a.length) {
      const tgt = rows.find((r) => Number(r.asc) !== 1 && String(r.name || '').toLowerCase() === name.toLowerCase());
      if (tgt && !core.has(Number(tgt.id))) { a = pathTo(Number(tgt.id)); how = 'path'; }
    }
    // a listed node that a weapon set already has is a move to the main tree, not a new point there
    const mv = new Map(a.filter((n) => setOf.has(n)).map((n) => [n, setOf.get(n)]));
    a = a.filter((n) => !setOf.has(n));
    movesFor(d, a).forEach((s, n) => mv.set(n, s));
    const lost = cutOff(d, a, mv);
    if (lost.n) { items.push({ name, add: a.length, drop: d.length, move: Array.from(mv.values()), how, cut: lost.n, cutSet: lost.where }); return; }
    // every main-tree point has to come from somewhere: a moved node costs a main-tree point too
    const need = a.length + mv.size;
    if (need > d.length && !(N && (N.from_levels || N.from_free)) && !pointsSource(u)) { items.push({ name, add: a.length, drop: d.length, move: Array.from(mv.values()), how, unpaid: need - d.length }); return; }
    a.forEach((n) => add.add(n)); d.forEach((n) => drop.add(n)); mv.forEach((s, n) => move.set(n, s));
    items.push({ name, add: a.length, drop: d.length, move: Array.from(mv.values()), how, checked: start != null });
  });
  const out = { add, drop, move, items, rows: null };
  out.rows = (add.size || drop.size || move.size) ? rows.map((r) => {
    const id = Number(r.id);
    return add.has(id) ? Object.assign({}, r, { taken: 'add' }) : move.has(id) ? Object.assign({}, r, { taken: 'add', moved: move.get(id) }) : drop.has(id) ? Object.assign({}, r, { taken: 'drop' }) : r;
  }) : rows;
  TM_PLAN.rows = rows; TM_PLAN.ups = ups; TM_PLAN.out = out;
  return out;
}
function tmShown(rows) { return TM.plan === 'try' && window.liveTree ? window.liveTree(rows) : TM.plan === 'rec' ? tmPlan(rows, rowsOf('c_upgrades') || []).rows : rows; }
dash.draw('tm_plan_msg', (el) => {
  const rows = rowsOf('c_treemap');
  if (!rows) { el.textContent = ''; return; }
  if (TM.plan !== 'rec') { el.textContent = 'Your tree as saved. Switch to Recommended to see the passive changes your upgrade list marks to do now.'; return; }
  const P = tmPlan(rows, rowsOf('c_upgrades') || []);
  if (!P.items.length) { el.textContent = 'Nothing on the upgrade list is a passive change to do now, so the recommended tree is the same as your current one.'; return; }
  const setWord = (s) => 'weapon set ' + String(s).slice(3);
  const moveWord = (mv) => {
    if (!mv || !mv.length) return '';
    const by = {}; mv.forEach((s) => { by[s] = (by[s] || 0) + 1; });
    return Object.keys(by).sort().map((s) => 'move ' + by[s] + ' from ' + setWord(s)).join(', ');
  };
  const ok = P.items.filter((x) => !x.cut && !x.unpaid), bad = P.items.filter((x) => x.cut), unpaid = P.items.filter((x) => x.unpaid);
  const part = (x) => {
    const bits = [x.add ? 'take ' + x.add : '', x.drop ? 'drop ' + x.drop : '', moveWord(x.move)].filter(Boolean);
    return bits.length ? ' (' + bits.join(', ') + ')' : ' (not found on the map)';
  };
  const moved = ok.some((x) => x.move && x.move.length);
  el.textContent = (ok.length ? 'Recommended: ' + ok.map((x) => x.name + part(x)).join('; ') + '. ' : 'Nothing to change on the map. ')
    + (moved ? 'A moved node is one a weapon set has now that the main tree needs for the new path: it costs a main-tree point and gives that weapon set a point back. ' : '')
    + bad.map((x) => x.name + ' is left out: dropping its nodes would cut ' + x.cut + ' of your passives off from your class start' + (x.cutSet ? ' in ' + setWord(x.cutSet) : '') + ', so it cannot be right.').join(' ') + (bad.length ? ' ' : '')
    + unpaid.map((x) => x.name + ' is left out: it takes ' + x.unpaid + ' more point' + (x.unpaid === 1 ? '' : 's') + ' than it gives up' + (x.move && x.move.length ? ' (counting the nodes it moves out of a weapon set)' : '') + ' and the analysis did not say where they come from. Analyse again.').join(' ') + (unpaid.length ? ' ' : '')
    + (P.items.some((x) => x.how === 'path') ? 'Where the upgrade list names no nodes, the route is the shortest path on the map from your main tree, so check it in Path of Building before you respec.' : '');
});
function tmFaded(n) {
  if (!n.taken || TM.show === 'all' || n.taken === 'add' || n.taken === 'drop') return false;
  if (TM.show === 'core') return n.taken !== 'core';
  return n.taken !== 'core' && n.taken !== TM.show;
}
function tmRad(n, k) {
  const s = TM_SZ[n.kind] || TM_SZ.Normal;
  return Math.max(s[1], Math.min(s[2], s[0] * k));
}
function tmSetName(t) { return t ? TM_SET[t] : 'Not taken'; }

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
      const dx = n.sx - px, dy = n.sy - py, d = dx * dx + dy * dy, r = tmRad(n, v.k) + 7;
      if (d < r * r && d < bd) { best = n; bd = d; }
    }
    return best;
  };
  m.showTip = () => {
    const n = m.hover || m.sel, v = view();
    if (!n || !v || !n.vis) { tip.hidden = true; m.tipNode = null; return; }
    if (m.tipNode !== n) {
      m.tipNode = n;
      tip.replaceChildren();
      tip.append(make('div', 'tm-tn', n.name || n.kind));
      const sub = make('div', 'tm-ts');
      const dot = make('i', 'tm-dot'); dot.style.background = n.taken ? TM_COL[n.taken] : '#475569';
      sub.append(dot, make('span', null, n.kind + ' \u00b7 ' + tmSetName(n.taken)));
      tip.append(sub);
      String(n.effect).split(' / ').filter(Boolean).forEach((l) => tip.append(make('div', 'tm-tl', l)));
      const lt = TM.plan === 'try' && !n.asc && window.liveNodeText ? window.liveNodeText(n.id, n.taken) : '';
      if (lt) tip.append(make('div', 'tm-tl tm-live', lt));
    }
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = Math.max(4, Math.min(m.w - tw - 4, n.sx - 24)), top = n.sy + 18;
    if (top + th > m.h - 4) top = n.sy - th - 18;
    if (top < 4) {
      // too tall for above or below: put it beside the node
      top = Math.max(4, Math.min(m.h - th - 4, n.sy - th / 2));
      left = n.sx + 18;
      if (left + tw > m.w - 4) left = n.sx - tw - 18;
      left = Math.max(4, left);
    }
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  m.setHover = (n) => { if (m.hover === n) return; m.hover = n; m.schedule(); m.showTip(); };

  let down = null;
  cv.addEventListener('pointerdown', (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
    const r = cv.getBoundingClientRect();
    m.ptrs.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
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
  cv.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    m.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0022)));
  }, { passive: false });
  cv.addEventListener('dblclick', (e) => { const r = cv.getBoundingClientRect(); m.zoomAt(e.clientX - r.left, e.clientY - r.top, 1.8); });
  // the small overview in the corner: press or drag on it to move the main view there
  let mdrag = false;
  const mmGo = (e) => {
    const L = m.mm, v = view(); if (!L || !v) return;
    const r = mini.getBoundingClientRect();
    v.cx = (e.clientX - r.left - L.ox) / L.s + L.x0; v.cy = (e.clientY - r.top - L.oy) / L.s + L.y0;
    clampView(v); m.hover = null; m.schedule();
  };
  mini.addEventListener('pointerdown', (e) => {
    try { mini.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events */ }
    mdrag = true; mmGo(e); e.preventDefault();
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
  v.k = Math.min((m.w - 2 * pad) / bw, (m.h - 2 * pad) / bh, maxK || v.kmax);
  v.k = Math.max(v.kmin, Math.min(v.kmax, v.k));
  v.cx = (b.x0 + b.x1) / 2; v.cy = (b.y0 + b.y1) / 2;
}

function tmUpdate(el, m) {
  const d = dash.data('c_treemap');
  if (d.status !== 'ok' || !Array.isArray(d.data) || !d.data.length) {
    m.cv.hidden = true; m.mini.hidden = true; m.tip.hidden = true;
    m.msg.hidden = false; m.msg.classList.remove('tm-warn');
    m.msg.textContent = d.status === 'loading' ? 'Loading the tree\u2026' : 'The tree map did not load.';
    return;
  }
  m.cv.hidden = false; m.mini.hidden = false;
  m.msg.classList.add('tm-warn');
  m.msg.hidden = !d.truncated;
  if (d.truncated) m.msg.textContent = 'Only part of the tree loaded, so some nodes are missing.';
  const w = Math.floor(el.clientWidth);
  if (w < 40) return;
  m.prep = tmPrepare(tmShown(d.data));
  const h = Math.round(w > 600 ? Math.max(480, Math.min(w * 0.9, window.innerHeight - 270)) : Math.max(340, w * 0.74)); // on a computer the map fills the window under its controls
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
  if (!v.fitted || TM.cmd === 'fit') {
    const taken = P.list.filter((n) => n.taken);
    tmFit(m, taken.length ? taken : P.list, 36, TM.view === 'asc' ? 0.35 : 0.2);
    v.fitted = true;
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
  } else if (TM.cmd === 'find') {
    const hits = tmHits(P.list);
    if (hits.length && hits.length <= 60) tmFit(m, hits, 70, 0.3);
  }
  TM.cmd = null;
  m.hover = m.hover && m.hover.asc === (TM.view === 'asc') ? m.hover : null;
  m.sel = m.sel && m.sel.asc === (TM.view === 'asc') ? m.sel : null;
  m.cv.style.cursor = 'grab';
  tmPaint(m);
}

// a taken notable as its game picture, ringed in its weapon set's colour; false while the sheet loads or pictures are off
const TM_SHEET = {};
function tmIcon(ctx, n, r) {
  const f = picsOn() && picFind(n.name, 'node'); if (!f) return false;
  const src = window.SKILL_ART.urls[f.a[0]]; let im = TM_SHEET[src];
  if (!im) { im = TM_SHEET[src] = new Image(); im.addEventListener('load', () => dash.draw('tree_map')); im.src = src; }
  if (!im.complete || !im.naturalWidth) return false;
  const q = Math.max(9, Math.min(20, r * 1.7));
  ctx.save(); ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.clip(); ctx.drawImage(im, f.a[1], f.a[2], f.a[3], f.a[4], n.sx - q, n.sy - q, q * 2, q * 2); ctx.restore();
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, q, 0, 6.2832); ctx.stroke();
  n.pr = q; return true;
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
  // where every node is on screen, for hit tests and drawing
  const vis = [];
  P.list.forEach((n) => {
    n.sx = X(n.x); n.sy = Y(n.y);
    n.vis = n.sx > -margin && n.sx < w + margin && n.sy > -margin && n.sy < h + margin;
    if (n.vis) vis.push(n);
  });
  m.vis = vis;
  // links you did not take
  ctx.lineWidth = 1; ctx.strokeStyle = '#212c3a'; ctx.beginPath();
  const colored = { core: [], set1: [], set2: [], set3: [], add: [], drop: [] };
  P.edges.forEach((e) => {
    const a = e[0], b = e[1];
    if (!a.vis && !b.vis && ((a.sx < 0 && b.sx < 0) || (a.sx > w && b.sx > w) || (a.sy < 0 && b.sy < 0) || (a.sy > h && b.sy > h))) return;
    if (a.taken && b.taken && !tmFaded(a) && !tmFaded(b)) {
      const g = a.taken === 'add' || b.taken === 'add' ? 'add' : a.taken === 'drop' || b.taken === 'drop' ? 'drop' : a.taken === 'core' ? b.taken : a.taken;
      colored[g].push(e);
      return;
    }
    ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
  });
  ctx.stroke();
  // nodes you did not take
  vis.forEach((n) => {
    if (n.taken && !tmFaded(n)) return;
    const r = tmRad(n, k);
    ctx.fillStyle = n.kind === 'Normal' ? '#27323f' : '#3a475a';
    if (r < 1.6) ctx.fillRect(n.sx - r, n.sy - r, r * 2, r * 2);
    else { ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.2832); ctx.fill(); }
  });
  // links you took
  ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.8, Math.min(3.4, 70 * k));
  ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
    if (!colored[g].length) return;
    ctx.strokeStyle = TM_COL[g]; ctx.beginPath();
    colored[g].forEach((e) => { ctx.moveTo(e[0].sx, e[0].sy); ctx.lineTo(e[1].sx, e[1].sy); });
    ctx.stroke();
  });
  // nodes you took
  const mine = vis.filter((n) => n.taken && !tmFaded(n));
  ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
    ctx.fillStyle = TM_COL[g]; ctx.strokeStyle = TM_COL[g];
    mine.forEach((n) => {
      if (n.taken !== g) return;
      const r = tmRad(n, k) + 1.6;
      if (n.kind === 'Keystone') {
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
  // search hits
  const hits = words.length ? vis.filter((n) => words.every((t) => n.hay.includes(t))) : [];
  if (hits.length) {
    ctx.strokeStyle = TM_HIT; ctx.lineWidth = 2;
    hits.forEach((n) => { ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(5, tmRad(n, k) + 4), 0, 6.2832); ctx.stroke(); });
  }
  // names, nearest the top of the list first, skipping any that would overlap
  ctx.font = TM_FONT; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const placed = [];
  const label = (n, color) => {
    if (!n.name) return;
    const tw = ctx.measureText(n.name).width, r = n.pr && n.taken ? n.pr + 1 : tmRad(n, k) + 1.6;
    const free = (lx) => {
      const box = [lx - 2, n.sy - 8, lx + tw + 2, n.sy + 8];
      if (box[0] < 0 || box[2] > w || box[1] < 0 || box[3] > h) return null;
      if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) return null;
      return box;
    };
    let lx = n.sx + r + 6, box = free(lx);
    if (!box) { lx = n.sx - r - 6 - tw; box = free(lx); }
    if (!box) return;
    placed.push(box);
    ctx.lineWidth = 3; ctx.strokeStyle = '#080b10'; ctx.strokeText(n.name, lx, n.sy);
    ctx.fillStyle = color; ctx.fillText(n.name, lx, n.sy);
  };
  if (hits.length && hits.length <= 40) hits.forEach((n) => label(n, TM_HIT));
  const rank = { Keystone: 0, Notable: 1, Socket: 2, 'Class start': 3, 'Ascendancy start': 3 };
  mine.filter((n) => n.kind in rank).sort((a, b) => rank[a.kind] - rank[b.kind]).forEach((n) => {
    label(n, '#e8edf3');
  });
  // the node under the pointer or tapped
  const cur = m.hover || m.sel;
  if (cur && cur.vis) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cur.sx, cur.sy, tmRad(cur, k) + 5, 0, 6.2832); ctx.stroke();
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
    o.fillStyle = '#334155';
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

dash.draw('tm_find_msg', (el) => {
  const d = dash.data('c_treemap');
  el.textContent = '';
  if (d.status !== 'ok' || !Array.isArray(d.data) || !tmWords().length) return;
  const P = tmPrepare(tmShown(d.data))[TM.view];
  const hits = tmHits(P.list);
  if (!hits.length) { el.textContent = 'Nothing in this part of the tree matches that.'; return; }
  const mine = hits.filter((n) => n.taken).length;
  el.textContent = hits.length + (hits.length === 1 ? ' node matches' : ' nodes match') + ', ' + mine + ' of them taken. ' +
    (hits.length <= 60 ? 'Press Enter to zoom to them.' : 'Type more to narrow it down.');
});

dash.draw('tree_picks', (box) => {
  const r0 = rowsOf('c_treemap');
  box.replaceChildren();
  if (!r0) { box.append(make('span', dash.data('c_treemap').status === 'error' ? 'pg-err' : 'pg-note', dash.data('c_treemap').status === 'error' ? 'The list of nodes did not load.' : 'Loading\u2026')); return; }
  const rec = TM.plan === 'rec';
  const r = rec ? tmPlan(r0, rowsOf('c_upgrades') || []).rows : r0;
  const big = (d) => d.kind === 'Keystone' || d.kind === 'Notable';
  const asc = (d) => Number(d.asc) === 1;
  const chipFor = (d) => {
    const b = make('button', 'tm-pchip' + (d.taken === 'add' ? ' tm-new' : d.taken === 'drop' ? ' tm-gone' : ''));
    b.type = 'button';
    const p = d.kind === 'Socket' ? null : pic(d.name, 'px-s', null, 'node');
    if (p) { p.style.setProperty('--c', TM_COL[d.taken] || '#475569'); b.append(p); } else { const dot = make('i', 'tm-dot'); dot.style.background = TM_COL[d.taken] || '#475569'; b.append(dot); }
    b.append(make('span', null, d.name));
    b.title = String(d.effect || '').split(' / ').filter(Boolean).join('\n') || d.name;
    b.setAttribute('aria-label', d.name + ', ' + TM_SET[d.taken] + '. Show on the map');
    b.addEventListener('click', () => tmGoTo(Number(d.id), asc(d)));
    return b;
  };
  const group = (title, list) => {
    if (!list.length) return;
    const g = make('div', 'tm-pg');
    g.append(make('h3', null, title + ' (' + list.length + ')'));
    const w = make('div', 'tm-pchips');
    list.slice().sort((a, b) => (a.taken === 'add') - (b.taken === 'add') || String(a.name).localeCompare(String(b.name))).forEach((d) => w.append(chipFor(d)));
    g.append(w);
    box.append(g);
  };
  const kept = r.filter((d) => d.taken && d.taken !== 'drop');
  group('Keystones', kept.filter((d) => d.kind === 'Keystone' && !asc(d)));
  group('Notables', kept.filter((d) => d.kind === 'Notable' && !asc(d)));
  group('Jewel sockets', kept.filter((d) => d.kind === 'Socket' && !asc(d)));
  group('Ascendancy', kept.filter((d) => big(d) && asc(d)));
  if (rec) {
    group('To drop', r.filter((d) => d.taken === 'drop' && big(d)));
    const sa = r.filter((d) => d.taken === 'add' && !big(d)).length, sd = r.filter((d) => d.taken === 'drop' && !big(d)).length;
    if (sa || sd) box.append(make('p', 'tm-pnote', 'Plus ' + [sa ? sa + ' small travel node' + (sa === 1 ? '' : 's') + ' to take' : '', sd ? sd + ' small node' + (sd === 1 ? '' : 's') + ' to drop' : ''].filter(Boolean).join(' and ') + ', shown on the map.'));
  }
  const small = r0.filter((d) => d.taken && d.kind === 'Normal').length;
  if (small) box.append(make('p', 'tm-pnote', small + ' small travel and stat nodes are not listed.'));
});

// controls
function tmSync() {
  document.querySelectorAll('[data-tmplan]').forEach((x) => { const on = x.dataset.tmplan === TM.plan; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmshow]').forEach((x) => { const on = x.dataset.tmshow === TM.show; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmview]').forEach((x) => { const on = x.dataset.tmview === TM.view; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
function tmGoTo(id, asc) {
  TM.show = 'all'; TM.view = asc ? 'asc' : 'tree'; TM.cmd = 'goto'; TM.goto = id;
  tmSync();
  tmDraw(); dash.draw('tm_find_msg');
  const sec = document.getElementById('sec-treemap');
  if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.querySelectorAll('[data-tmplan]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.plan = ['rec', 'try'].indexOf(b.dataset.tmplan) >= 0 ? b.dataset.tmplan : 'cur';
    tmSync();
    tmDraw(); dash.draw('tm_plan_msg'); dash.draw('tree_picks'); dash.draw('tm_find_msg');
    dash.draw('try_treemsg');
  });
});
document.querySelectorAll('[data-tmshow]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.show = b.dataset.tmshow;
    document.querySelectorAll('[data-tmshow]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    tmDraw();
  });
});
document.querySelectorAll('[data-tmview]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.view = b.dataset.tmview; TM.cmd = 'fit';
    document.querySelectorAll('[data-tmview]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    tmDraw(); dash.draw('tm_find_msg');
  });
});
[['tm-in', 'in'], ['tm-out', 'out'], ['tm-fit', 'fit'], ['tm-all', 'all']].forEach(([id, cmd]) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', () => { TM.cmd = cmd; tmDraw(); });
});
document.querySelectorAll('[data-tmcmd]').forEach((b) => b.addEventListener('click', () => { TM.cmd = b.dataset.tmcmd; tmDraw(); }));
const tmFind = document.getElementById('tm-find');
if (tmFind) {
  tmFind.addEventListener('input', () => { TM.q = tmFind.value; tmDraw(); dash.draw('tm_find_msg'); });
  tmFind.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); TM.cmd = 'find'; tmDraw(); } });
}

const TABS = Array.from(document.querySelectorAll('.nj-tabbtn'));
/* Five tabs. Build ('health') holds the health checks, PoB config, and this character's own settings; older links
   to the config or settings tabs open Build at that part. */
// Checks now sit at the end of Overview, and Config (this character's settings) opens from the More menu: links to either still land.
const TAB_ALIAS = { config: ['charset', 'sec-config'], settings: ['charset', 'sec-charset'], health: ['overview', 'sec-checks'], update: ['overview', 'sec-checks'], treeups: ['upgrades', 'sec-treeups'] };
// On a phone the tab row scrolls sideways: a fade marks the side with more tabs, and the chosen tab is scrolled into view.
function navFade() {
  document.querySelectorAll('.nj-nav').forEach((n) => {
    const l = n.scrollLeft > 4, r = n.scrollLeft + n.clientWidth < n.scrollWidth - 4;
    n.classList.toggle('more-l', l); n.classList.toggle('more-r', r);
  });
}
function navShowOn() {
  document.querySelectorAll('.nj-nav').forEach((n) => {
    const b = n.querySelector('.nj-tabbtn.on'); if (!b || n.scrollWidth <= n.clientWidth) return;
    const lo = b.offsetLeft - 24, hi = b.offsetLeft + b.offsetWidth + 24 - n.clientWidth;
    if (n.scrollLeft > lo) n.scrollLeft = Math.max(0, lo); else if (n.scrollLeft < hi) n.scrollLeft = hi;
  });
  navFade();
}
document.querySelectorAll('.nj-nav').forEach((n) => n.addEventListener('scroll', navFade, { passive: true }));
// Phones: the tab bar and the Ask bubble move to the top of the page (document.body) while a character is open, the way the
// Rotation tracker keeps its bar steady: inside the character view, the frames around them can make pinned elements drift.
// Listeners and drawings go with the elements; on larger screens they go back where they were.
const PORTAL = { nav: document.querySelector('#view-char .nj-nav'), dock: document.querySelector('#view-char .nj-askdock'), marks: [] };
function navPortal() {
  const small = window.matchMedia('(max-width: 640px)').matches, view = document.getElementById('view-char');
  const els = [PORTAL.nav, PORTAL.dock].filter(Boolean); if (!els.length || !view) return;
  if (!PORTAL.marks.length) PORTAL.marks = els.map((e) => { const m = document.createComment('portal'); e.parentNode.insertBefore(m, e); return m; });
  els.forEach((e, i) => {
    if (small && e.parentNode !== document.body) { document.body.appendChild(e); e.classList.add('nj-portal'); }
    else if (!small && e.parentNode === document.body) { PORTAL.marks[i].parentNode.insertBefore(e, PORTAL.marks[i].nextSibling); e.classList.remove('nj-portal'); }
  });
  portalVars();
  const show = small && !view.hidden;
  els.forEach((e) => { if (small) e.hidden = !show; else e.hidden = false; });
  document.documentElement.classList.toggle('nj-barup', show);
}
// The page's colours, accent and font live on .pg (and change with each character's theme); out at the top of the page the
// bar and bubble would lose them, so they carry a copy, refreshed whenever .pg changes.
let PG_VARS = null;
const PORTAL_FONT = ['font-family', 'color', 'font-size', 'line-height', 'letter-spacing', '-webkit-font-smoothing'];
function portalVars() {
  const pg = document.querySelector('.pg'); if (!pg) return;
  if (!PG_VARS) {
    PG_VARS = new Set();
    for (const sh of Array.from(document.styleSheets)) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of Array.from(rules || [])) if (r.selectorText && /\.pg(?![\w-])/.test(r.selectorText)) for (const k of Array.from(r.style)) if (k.indexOf('--') === 0) PG_VARS.add(k);
    }
  }
  const names = new Set(PG_VARS); for (const k of Array.from(pg.style)) if (k.indexOf('--') === 0) names.add(k);
  const cs = getComputedStyle(pg);
  [PORTAL.nav, PORTAL.dock].forEach((e) => {
    if (!e) return;
    const on = e.classList.contains('nj-portal');
    names.forEach((k) => { if (on) e.style.setProperty(k, cs.getPropertyValue(k)); else e.style.removeProperty(k); });
    PORTAL_FONT.forEach((k) => { if (on) e.style.setProperty(k, cs.getPropertyValue(k)); else e.style.removeProperty(k); });
  });
}
if (document.querySelector('.pg')) new MutationObserver(portalVars).observe(document.querySelector('.pg'), { attributes: true, attributeFilter: ['style', 'class'] });
window.addEventListener('resize', navPortal);
if (document.getElementById('view-char')) new MutationObserver(navPortal).observe(document.getElementById('view-char'), { attributes: true, attributeFilter: ['hidden'] });
setTimeout(navPortal, 0);
window.addEventListener('resize', navFade);
setTimeout(navFade, 0);
function selectTab(id) {
  const al = TAB_ALIAS[id]; let jump = null;
  if (al) { id = al[0]; jump = al[1]; }
  TABS.forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('.nj-tab').forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.hidden = !on; });
  const vc = document.getElementById('view-char'), was = vc && vc.classList.contains('tree-on'); if (vc) vc.classList.toggle('tree-on', id === 'tree');
  if (typeof svTab === 'function') svTab(id, jump); // before the map draws, so nothing of the last tab is left if drawing fails
  if (!jump && vc && !vc.hidden && vc.getBoundingClientRect().top < -40) vc.scrollIntoView({ block: 'start' });
  if (id === 'tree') { if (!was) TM.cmd = TM.cmd || 'fit'; tmDraw(); dash.draw('tm_find_msg'); }
  navShowOn();
  if (jump) { const el = document.getElementById(jump); if (el && el.tagName === 'DETAILS') el.open = true; if (el && el.scrollIntoView) setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }
}
TABS.forEach((b, i) => {
  b.addEventListener('click', () => selectTab(b.dataset.tab));
  b.addEventListener('keydown', (e) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!k) return;
    const nb = TABS[(i + k + TABS.length) % TABS.length];
    nb.focus(); selectTab(nb.dataset.tab); e.preventDefault();
  });
});

/* The character header's More menu (a <details>): it closes after a pick, on a click elsewhere, and with Escape. */
document.querySelectorAll('.nj-more').forEach((d) => {
  d.querySelectorAll('.nj-menu button').forEach((b) => b.addEventListener('click', () => { d.open = false; }));
});
document.addEventListener('click', (e) => { document.querySelectorAll('.nj-more[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; document.querySelectorAll('.nj-more[open]').forEach((d) => { d.open = false; const s = d.querySelector('summary'); if (s) s.focus(); }); });
