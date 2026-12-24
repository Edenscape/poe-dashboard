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
      const dx = n.sx - px, dy = n.sy - py, d = dx * dx + dy * dy, r = Math.max(n.pr || 0, tmRad(n, v.k)) + 7;
      if (d < r * r && d < bd) { best = n; bd = d; }
    }
    return best;
  };
  // a node under the pointer shows its words beside it; one you tap or jump to keeps them in a card at the map's edge until you close it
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
      const lt = TM.plan === 'try' && !n.asc && window.liveNodeText ? window.liveNodeText(n.id, n.taken) : '';
      if (lt) tip.append(make('div', 'tm-tl tm-live', lt));
    }
    tip.hidden = false;
    if (dock) { tip.style.left = ''; tip.style.top = ''; return; }
    const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 14 + (n.pr || tmRad(n, v.k));
    let left = Math.max(4, Math.min(m.w - tw - 4, n.sx - 24)), top = n.sy + gap;
    if (top + th > m.h - 4) top = n.sy - th - gap;
    if (top < 4) {
      // too tall for above or below: put it beside the node
      top = Math.max(4, Math.min(m.h - th - 4, n.sy - th / 2));
      left = n.sx + gap;
      if (left + tw > m.w - 4) left = n.sx - tw - gap;
      left = Math.max(4, left);
    }
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  // move to a new view smoothly, so you see where you went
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
  // the same node in the new list: the tree on screen may have been swapped (Current, Recommended, Ascendancy)
  const same = (n) => (n && n.asc === (TM.view === 'asc') ? m.prep[TM.view].list.find((x) => x.id === n.id) || null : null);
  m.hover = same(m.hover); m.sel = same(m.sel); m.tipNode = null;
  const h = Math.round(w > 600 ? Math.max(480, Math.min(w * 0.9, window.innerHeight - 236)) : Math.max(340, Math.min(520, window.innerHeight * 0.56))); // on a computer the map fills the window under its controls; on a phone it leaves room to scroll past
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
  const from = v.fitted && TM.cmd ? { cx: v.cx, cy: v.cy, k: v.k } : null;
  if (TM.cmd) m.flying = null;
  if (!v.fitted || TM.cmd === 'fit') {
    const taken = P.list.filter((n) => n.taken);
    tmFit(m, taken.length ? taken : P.list, w > 600 ? 56 : 34, TM.view === 'asc' ? 0.35 : 0.2);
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
  } else if (TM.cmd === 'near') {
    const ids = new Set(TM.near || []), list = P.list.filter((n) => ids.has(n.id));
    if (list.length) { tmFit(m, list, 110, 0.22); m.sel = null; m.hover = null; }
  } else if (TM.cmd === 'find') {
    const hits = tmHits(P.list);
    if (hits.length && hits.length <= 60) { tmFit(m, hits, w > 600 ? 90 : 60, 0.24); m.sel = null; m.hover = null; }
  }
  TM.cmd = null;
  m.cv.style.cursor = 'grab';
  // the controls that lie on the map: names keep clear of them
  const at = m.cv.getBoundingClientRect();
  m.block = Array.from(el.parentNode.querySelectorAll('.tm-on, .tm-mini')).map((x) => x.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - at.left - 4, r.top - at.top - 4, r.right - at.left + 4, r.bottom - at.top + 4]);
  if (from) m.fly(from);
  tmPaint(m); m.showTip();
}

// a notable or keystone as its game picture, ringed in its weapon set's colour; false while the sheet loads or pictures are off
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
    n.sx = X(n.x); n.sy = Y(n.y); n.pr = 0;
    n.vis = n.sx > -margin && n.sx < w + margin && n.sy > -margin && n.sy < h + margin;
    if (n.vis) vis.push(n);
  });
  m.vis = vis;
  // links you did not take
  ctx.lineWidth = 1; ctx.strokeStyle = '#2f2e2c'; ctx.beginPath();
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
  // nodes you did not take: dots from afar, their pictures (faint) once there is room to see them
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
  // links you took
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
  // nodes you took
  const mine = vis.filter((n) => n.taken && !tmFaded(n));
  ['core', 'set1', 'set2', 'set3', 'drop', 'add'].forEach((g) => {
    ctx.fillStyle = TM_COL[g]; ctx.strokeStyle = TM_COL[g]; ctx.globalAlpha = dim(g);
    mine.forEach((n) => {
      if (n.taken !== g) return;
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
  // search hits
  const hits = words.length ? vis.filter((n) => words.every((t) => n.hay.includes(t))) : [];
  if (hits.length) {
    ctx.strokeStyle = TM_HIT; ctx.lineWidth = 2;
    hits.forEach((n) => { ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(5, tmRad(n, k) + 4), 0, 6.2832); ctx.stroke(); });
  }
  // names: the ones that matter most first. A name never covers another name, a node's picture or a control; it tries right, left, below, above
  const px = Math.round(Math.max(11, Math.min(14, 10 + k * 14)));
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const discs = mine.concat(near ? vis.filter((n) => !mine.includes(n)) : []).filter((n) => n.pr || (mine.includes(n) && n.kind !== 'Normal')).map((n) => ({ n, r: (n.pr || tmRad(n, k) + 2) - 1 }));
  const cur = m.hover || m.sel, placed = (m.block || []).slice();
  const label = (n, color, must, weight) => {
    if (!n.name) return;
    ctx.font = (weight || 600) + ' ' + px + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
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
  // the node under the pointer or tapped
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

