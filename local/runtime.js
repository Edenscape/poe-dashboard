/* runtime.js: the standalone dashboard's own small runtime.
   The page was written for a Claude "Data" artifact, which gives its scripts `dash` (datasets, calcs, drawings,
   filters) and `claude.use('db' | 'user')` (a saved store). This file gives the same calls in the Windows app, so the
   page's own code runs unchanged:
   - datasets come from the bundled data/<id>.js files (loaded on first use), or from the store;
   - the store is a folder of files the app keeps (window.LOCAL_APP, app/server.go); without the app, for trying the page
     in a browser, it is that browser's IndexedDB;
   - drawings run for every visible [data-draw] element after data, filters or the window size change.
   Nothing here talks to a server. */
(function () {
  'use strict';
  const SOURCES = window.LOCAL_SOURCES || {};          // {id: {kind: 'file'|'store'|'remote', path?, remote?}}
  const DB_NAME = 'poe2-dashboard', DB_STORE = 'docs';
  const USER_ID = 'me';

  /* ---------------- the store: path -> document, kept in memory, saved to IndexedDB ---------------- */
  const DOCS = new Map();
  let idb = null;
  const APP = !!window.LOCAL_APP;
  // The app's saved files can fail to read (the app closed, or its folder is locked). storeErr keeps why, so the page can say so
  // and offer Try again (load() below reads the store once more); nothing waits for ever on a read that already failed.
  let storeErr = null;
  const readStore = () => fetch('/api/store').then((r) => { if (!r.ok) throw new Error('the app answered ' + r.status); return r.json(); })
    .then((all) => { Object.keys(all).forEach((k) => DOCS.set(k, all[k])); storeErr = null; });
  let storeTry = APP ? readStore() : null;
  if (storeTry) storeTry.catch((e) => { storeErr = e || new Error('no answer'); });
  const storeReady = APP ? { then: (ok, bad) => storeTry.then(ok, bad), catch: (bad) => storeTry.catch(bad) } : new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(DB_NAME, 1); } catch (e) { resolve(); return; }
    req.onupgradeneeded = () => { req.result.createObjectStore(DB_STORE); };
    req.onerror = () => resolve();
    req.onsuccess = () => {
      idb = req.result;
      try {
        const tx = idb.transaction(DB_STORE, 'readonly'), st = tx.objectStore(DB_STORE);
        const cur = st.openCursor();
        cur.onsuccess = () => { const c = cur.result; if (c) { DOCS.set(c.key, c.value); c.continue(); } else resolve(); };
        cur.onerror = () => resolve();
      } catch (e) { resolve(); }
    };
  });
  // One document's saves go out one after the other. Sent at once they travel side by side, and the older one could reach the disk last
  // (29 Dec 2026: 46 times in 100 with a big document), which showed only after the app was opened again.
  const SAVING = new Map();   // path -> the save under way or last in line
  function inTurn(path, send) {
    const before = SAVING.get(path), p = before ? before.then(send, send) : send();   // one that failed does not hold up the next
    SAVING.set(path, p);
    const done = () => { if (SAVING.get(path) === p) SAVING.delete(path); };
    p.then(done, done);
    return p;
  }
  function persist(path) {
    if (APP) {
      const body = JSON.stringify({ path, data: DOCS.has(path) ? DOCS.get(path) : null });   // as it is now, not when its turn comes
      return inTurn(path, () => fetch('/api/store', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
        .then((r) => { if (!r.ok) return r.json().then((j) => { throw new Error('Could not save: ' + (j.error || r.status)); }); }));
    }
    if (!idb) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(DB_STORE, 'readwrite'), st = tx.objectStore(DB_STORE);
      if (DOCS.has(path)) st.put(DOCS.get(path), path); else st.delete(path);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not save in this browser'));
    });
  }
  const norm = (p) => String(p || '').replace(/^\/+|\/+$/g, '');
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  // update(): merges at every depth; {__delete__: true} removes a key
  function merge(base, patch) {
    const out = isObj(base) ? Object.assign({}, base) : {};
    Object.keys(patch || {}).forEach((k) => {
      const v = patch[k];
      if (isObj(v) && v.__delete__ === true) delete out[k];
      else if (isObj(v)) out[k] = merge(out[k], v);
      else out[k] = clone(v);
    });
    return out;
  }
  let idSeq = 0;
  const newId = () => Date.now().toString(36) + (idSeq++).toString(36) + Math.random().toString(36).slice(2, 8);
  const putBack = (path, was) => { if (was === undefined) DOCS.delete(path); else DOCS.set(path, was); };
  async function writeDoc(path, data) {
    await storeReady;
    path = norm(path); const was = DOCS.get(path);
    if (data === undefined) DOCS.delete(path); else DOCS.set(path, Object.assign(clone(data), { __updated: new Date().toISOString() }));
    const mine = DOCS.get(path); storeChanged(path);
    try { await persist(path); } catch (e) { if (DOCS.get(path) === mine) { putBack(path, was); storeChanged(path); } throw e; }   // not on disk, so not on the page either
  }
  const strip = (d) => { if (!d) return d; const o = Object.assign({}, d); delete o.__updated; return o; };
  const db = {
    doc(path) {
      path = norm(path);
      return {
        id: path.split('/').pop(), path,
        async get() { await storeReady; const d = DOCS.get(path); return { id: path.split('/').pop(), exists: !!d, data: d ? strip(clone(d)) : null }; },
        async set(data) { await writeDoc(path, data || {}); return { id: path.split('/').pop(), path }; },
        async update(patch) { await storeReady; if (!DOCS.has(path)) throw new Error('it is not there any more'); await writeDoc(path, merge(strip(DOCS.get(path)) || {}, patch)); return { id: path.split('/').pop(), path }; },
        async delete() { await writeDoc(path, undefined); },
      };
    },
    collection(path) {
      path = norm(path);
      return {
        path,
        async add(data) { const id = newId(); await writeDoc(path + '/' + id, data || {}); return { id, path: path + '/' + id }; },
        doc(id) { return db.doc(path + '/' + (id || newId())); },
        async get() { await storeReady; return listRows(path).map((r) => ({ id: r.id, data: r })); },
      };
    },
  };
  function listRows(path) {
    const parts = path.split('/').length;
    const rows = [];
    if (parts % 2 === 0) { const d = DOCS.get(path); if (d) rows.push(Object.assign({ id: path.split('/').pop() }, strip(clone(d)))); return rows; }
    const pre = path + '/';
    DOCS.forEach((v, k) => { if (k.indexOf(pre) === 0 && k.slice(pre.length).indexOf('/') < 0) rows.push(Object.assign({ id: k.slice(pre.length) }, strip(clone(v)))); });
    rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return rows;
  }
  // every stored document at once (for the backup file) and putting them back
  async function exportAll() { await storeReady; const o = {}; DOCS.forEach((v, k) => { o[k] = v; }); return o; }
  async function importAll(docs, replace) {
    await storeReady;
    const next = new Map(Object.keys(docs || {}).map((k) => [norm(k), docs[k]])), gone = replace ? Array.from(DOCS.keys()).filter((k) => !next.has(k)) : [];
    const was = new Map(DOCS), all = gone.concat(Array.from(next.keys())); gone.forEach((k) => DOCS.delete(k)); next.forEach((v, k) => DOCS.set(k, v));
    // all at once, each document in its own line (inTurn). Every one is waited for, so that one that fails does not hide what became of the rest
    const bad = (await Promise.allSettled(all.map(persist))).map((r, i) => ({ k: all[i], e: r.reason })).filter((x) => x.e);
    bad.forEach((x) => putBack(x.k, was.get(x.k)));
    Object.keys(SOURCES).forEach((id) => { if (SOURCES[id].kind === 'store') invalidate(id); });
    schedule();
    if (bad.length) throw new Error(bad.map((x) => (docs[x.k] || {}).name || x.k.split('/').pop()).join(', ') + ' (' + (bad[0].e.message || 'no answer') + '). ' + (all.length > bad.length ? 'The other ' + (all.length - bad.length) + ' are back.' : 'Nothing was changed.'));
  }

  /* ---------------- datasets ---------------- */
  const STATE = {};            // id -> {status, data, message, columns, v}
  const CALCS = {};            // id -> {inputs, fn, title, description}
  const CALC_CACHE = {};       // id -> {key, res}
  let VERSION = 0;
  const pending = {};
  function setState(id, st) { st.v = ++VERSION; if (Array.isArray(st.data)) st.columns = st.data.length && isObj(st.data[0]) ? Object.keys(st.data[0]) : []; STATE[id] = st; schedule(); }
  function rowsFromJson(j) {
    if (Array.isArray(j)) return j;
    // like the Data type: objects under rows, data or results are the rows; anything else loads as it came
    if (isObj(j)) { for (const k of ['rows', 'data', 'results']) if (Array.isArray(j[k]) && (!j[k].length || isObj(j[k][0]))) return j[k]; }
    return j;
  }
  // a bundled file registers itself with window.__DS(id, json)
  const FILE_WAIT = {};
  window.__DS = function (id, json) { const w = FILE_WAIT[id]; if (w) { delete FILE_WAIT[id]; w(json); } else window.__DS_EARLY = Object.assign(window.__DS_EARLY || {}, { [id]: json }); };
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = () => resolve(); s.onerror = () => reject(new Error('Missing file ' + src + ': the download is incomplete'));
      document.head.appendChild(s);
    });
  }
  function loadFile(id, src) {
    const early = window.__DS_EARLY && window.__DS_EARLY[id];
    if (early) { delete window.__DS_EARLY[id]; return Promise.resolve(early); }
    return new Promise((resolve, reject) => { FILE_WAIT[id] = resolve; loadScript(src).catch((e) => { delete FILE_WAIT[id]; reject(e); }); });
  }
  // remote: a fresher copy published on GitHub (prices refreshed nightly). The bundled copy shows first; the remote one replaces it when it arrives.
  // meta.fresher says one is on its way, for a page that reads the data only once (the crafting page): up to 6 seconds, then the bundled copy will do.
  function loadRemote(id, url) {
    return fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status + ''); return r.json(); });
  }
  function load(id, force) {
    const s = SOURCES[id];
    if (!s) return null;
    if (pending[id] && !force) return pending[id];
    if (!STATE[id] || force) { if (!STATE[id]) setState(id, { status: 'loading', data: [], message: '' }); else STATE[id].refreshing = true; }
    let p;
    if (s.kind === 'store') {
      if (APP && storeErr && force) { storeErr = null; storeTry = readStore(); storeTry.catch((e) => { storeErr = e || new Error('no answer'); }); }   // Try again
      p = Promise.resolve(storeReady).then(() => { setState(id, { status: 'ok', data: listRows(norm(s.path).replace('/me/', '/' + USER_ID + '/')), message: '' }); },
        (e) => { setState(id, { status: 'error', data: [], message: 'Your saved characters could not be read (' + ((e && e.message) || 'no answer') + ')' }); });
    }
    else if (s.kind === 'empty') p = Promise.resolve().then(() => setState(id, { status: 'ok', data: [], message: '' }));
    else {
      p = loadFile(id, 'data/' + id + '.js').then((j) => { setState(id, { status: 'ok', data: rowsFromJson(j), message: '', meta: { bundled: true, fresher: !!s.remote && window.LOCAL_REMOTE_OK !== false } }); })
        .catch((e) => { setState(id, { status: 'error', data: [], message: (e && e.message) || 'Could not load' }); });
      if (s.remote && window.LOCAL_REMOTE_OK !== false) {
        const settle = () => { const m = STATE[id] && STATE[id].meta; if (m && m.fresher) { m.fresher = false; schedule(); } }; setTimeout(settle, 6000);
        p = p.then(() => loadRemote(id, s.remote).then((j) => { setState(id, { status: 'ok', data: rowsFromJson(j), message: '', meta: { remote: true } }); }).catch(settle));   // the bundled copy stays
      }
    }
    pending[id] = p.finally(() => { delete pending[id]; if (STATE[id]) STATE[id].refreshing = false; });
    return pending[id];
  }
  function invalidate(id) { if (SOURCES[id] && SOURCES[id].kind === 'store' && STATE[id]) setState(id, { status: 'ok', data: listRows(norm(SOURCES[id].path)), message: '' }); }
  function storeChanged(path) {
    Object.keys(SOURCES).forEach((id) => {
      const s = SOURCES[id];
      if (s.kind !== 'store') return;
      const sp = norm(s.path);
      if (path === sp || path.indexOf(sp + '/') === 0) invalidate(id);
    });
    schedule();
  }
  function calcValue(id) {
    const c = CALCS[id];
    const ins = (c.inputs || []).map((i) => dataOf(i));
    const bad = ins.find((x) => x.status !== 'ok');
    if (bad) return { status: bad.status === 'missing' ? 'error' : bad.status, data: null, message: bad.message || '' };
    const key = ins.map((x) => x.v).join(',') + '|' + JSON.stringify(params);
    const cc = CALC_CACHE[id];
    if (cc && cc.key === key) return cc.res;
    let res;
    try { const out = c.fn.apply(null, ins.map((x) => x.data)); res = { status: 'ok', data: out, message: '', v: ++VERSION }; if (Array.isArray(out)) res.columns = out.length && isObj(out[0]) ? Object.keys(out[0]) : []; }
    catch (e) { res = { status: 'error', data: null, message: (e && e.message) || String(e), v: ++VERSION }; console.error('calc ' + id, e); }
    CALC_CACHE[id] = { key, res };
    return res;
  }
  function dataOf(id) {
    if (CALCS[id]) return calcValue(id);
    if (!SOURCES[id]) return { status: 'missing', data: [], message: 'No source called ' + id, v: 0 };
    if (!STATE[id]) load(id);
    return STATE[id] || { status: 'loading', data: [], v: 0 };
  }

  /* ---------------- drawings ---------------- */
  const DRAWS = {};             // name -> fn | {mount, update, unmount}
  const MOUNTED = new WeakMap(); // el -> made
  const ON_DATA = [];
  let queued = false, rendering = false, only = null;
  function schedule(name) {
    if (!name) only = 'all';
    else if (only !== 'all') (only = only || new Set()).add(name);
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || setTimeout)(render);
  }
  function visible(el) { return !el.closest('[hidden]') && !(el.parentElement && el.parentElement.closest('[data-draw]')); }
  function runOne(el) {
    const name = el.getAttribute('data-draw'), d = DRAWS[name];
    if (!d) return;
    try {
      if (typeof d === 'function') d(el);
      else {
        if (!MOUNTED.has(el)) { el.replaceChildren(); MOUNTED.set(el, d.mount ? d.mount(el) : undefined); }
        if (d.update) d.update(el, MOUNTED.get(el));
      }
    } catch (e) {
      console.error('drawing ' + name, e);
      if (typeof d !== 'function') { try { d.unmount && d.unmount(el, MOUNTED.get(el)); } catch (e2) { /* ignore */ } MOUNTED.delete(el); }
    }
  }
  function render() {
    queued = false;
    const which = only; only = null;
    rendering = true;
    try {
      if (which === 'all') ON_DATA.slice().forEach((fn) => { try { fn(); } catch (e) { console.error('onData', e); } });
      const els = document.querySelectorAll('[data-draw]');
      els.forEach((el) => {
        if (which !== 'all' && !(which && which.has(el.getAttribute('data-draw')))) return;
        if (visible(el)) runOne(el);
      });
    } finally {
      rendering = false;
      if (observer) observer.takeRecords();
    }
  }
  let observer = null;
  function watch() {
    observer = new MutationObserver((recs) => {
      if (rendering) return;
      // a section shown or hidden, or new markup added (a tab, a template): draw what is now visible
      // (only a real change on something that holds a drawing: a map re-hiding its tooltip on every paint once redrew the page for ever)
      const holds = (n) => n.nodeType === 1 && (n.matches('[data-draw]') || !!n.querySelector('[data-draw]'));
      if (recs.some((r) => r.type === 'childList' ? Array.from(r.addedNodes).some(holds) : (r.oldValue !== null) !== r.target.hasAttribute('hidden') && holds(r.target))) schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
    let w = window.innerWidth;
    window.addEventListener('resize', () => { if (window.innerWidth !== w) { w = window.innerWidth; schedule(); } });
  }

  /* ---------------- filters (params) ---------------- */
  let params = {};
  try { params = JSON.parse(sessionStorage.getItem('poe2dash:params') || '{}') || {}; } catch (e) { params = {}; }
  const saveParams = () => { try { sessionStorage.setItem('poe2dash:params', JSON.stringify(params)); } catch (e) { /* fine */ } };

  window.dash = {
    data(id) { const d = dataOf(id); return { status: d.status, data: d.data, message: d.message || '', refreshing: !!d.refreshing, truncated: false, meta: d.meta || null, columns: d.columns || [] }; },
    calc(id, spec) { CALCS[id] = spec; delete CALC_CACHE[id]; },
    loader() { /* bundled files are already rows */ },
    // draw something once though its view has not been opened yet (the app judges copied items with the crafting page closed)
    wake(name) { document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { if (!MOUNTED.has(el)) runOne(el); }); },
    onData(fn) { ON_DATA.push(fn); try { fn(); } catch (e) { console.error('onData', e); } },
    draw(name, fn) {
      if (fn === undefined) { schedule(name); return; }
      DRAWS[name] = fn; schedule(name);
    },
    refresh(id) { const p = load(id, true); return p || Promise.resolve(); },
    params() { return Object.assign({}, params); },
    setParams(o) { Object.keys(o || {}).forEach((k) => { if (o[k] === null || o[k] === undefined) delete params[k]; else params[k] = o[k]; }); saveParams(); schedule(); },
    resetParams() { params = {}; saveParams(); schedule(); },
    setLink() { /* links into the page are not used offline */ },
    colors: ['#34d399', '#60a5fa', '#f59e0b', '#f472b6', '#a78bfa', '#22d3ee', '#fb7185', '#a3e635'],
  };
  const user = {
    id: async () => USER_ID, can: async () => true, canEdit: async () => true, isOwner: async () => false,
    name: async () => 'You',
  };
  window.claude = {
    async use(name) {
      if (name === 'db') { await storeReady; return db; }
      if (name === 'user') return user;
      return null;
    },
  };
  window.LOCAL_RT = { db, exportAll, importAll, storeReady, schedule, sources: SOURCES };
  document.addEventListener('DOMContentLoaded', () => { watch(); Promise.resolve(storeReady).then(() => { Object.keys(SOURCES).forEach((id) => { if (STATE[id] && SOURCES[id].kind === 'store') invalidate(id); }); schedule(); }, () => schedule()); });
})();
