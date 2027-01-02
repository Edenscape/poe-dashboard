/* ===================== Passive tree map ===================== */
const TM = { show: 'all', view: 'tree', q: '', cmd: null, goto: null, plan: 'cur' };
function tmDraw() { dash.draw('tree_map'); }
const TM_COL = { core: 'light-dark(#373339, #e3e0d9)', set1: 'light-dark(#bf4a44, #cc5650)', set2: 'light-dark(#5f8420, #86ab4c)', set3: 'light-dark(#3f78b4, #6a9dd4)', add: 'light-dark(#0a7a57, #6fd6ab)', drop: 'light-dark(#b5570f, #e8955a)' };   // light, dark: a drawing on the canvas takes one with tone()
const TM_SET = { core: 'Core, in every weapon set', set1: 'Weapon set 1', set2: 'Weapon set 2', set3: 'Weapon set 3', add: 'Recommended: take', drop: 'Recommended: drop' };
const TM_SZ = { Normal: [26, 0.9, 9], Notable: [48, 1.7, 17], Keystone: [78, 3, 24], Socket: [48, 2, 15], 'Class start': [78, 3, 20], 'Ascendancy start': [78, 3, 20] };
const TM_HIT = 'light-dark(#8a7500, #fde047)';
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
// ----- locked passives: some open only once others are taken (local/tools/locks.py). Until then no path goes through one; after
// that it is a path like any other, so the small passives that led to the ones it needs can be refunded.
const TREE_LOCKS = new Map();
(/* locks */ [[[6475, 8827], [22247]], [[1594, 28272], [27512]], [[41401, 46070, 62743], [28254]], [[49356, 59657], [42078]], [[24344, 29530, 53835], [48549]], [[9535, 50239, 61309], [51850]], [[23537, 43370], [55483]], [[4914, 19195, 56156], [60267]], [[10451], [2024, 20445, 35965, 49819]], [[20677], [10451, 12080, 25226, 40171]], [[5571], [479, 483, 761, 829, 1628, 1887, 2733, 3281, 3544, 3681, 3896, 4621, 4663, 4681, 4873, 6088, 6100, 6874, 6999, 7066, 7258, 7553, 8107, 8248, 8423, 8693, 8723, 9212, 9414, 9554, 10636, 10713, 11160, 11428, 11464, 11580, 11666, 11861, 11984, 12601, 12610, 12683, 12940, 13108, 13228, 13468, 13691, 13950, 14432, 14980, 15141, 15580, 15672, 15842, 16332, 16615, 16947, 17059, 17587, 17729, 17894, 18081, 18353, 18441, 18713, 18972, 19162, 19953, 19966, 20391, 20496, 20637, 20963, 21218, 21374, 21549, 21809, 22133, 22221, 23436, 23708, 23932, 24929, 24993, 25058, 25337, 25570, 25678, 26228, 26300, 27096, 27405, 27572, 28201, 28223, 28489, 28770, 29126, 29197, 29663, 29985, 30781, 31554, 31757, 32768, 33203, 33423, 34143, 34181, 34490, 34769, 34940, 34990, 35393, 35720, 35745, 35980, 36025, 36197, 36408, 37694, 37778, 37888, 38474, 38697, 39102, 39857, 40511, 42762, 43324, 43385, 43486, 43721, 44309, 44452, 44485, 44560, 45226, 45400, 45422, 46069, 47633, 48079, 48160, 48761, 48828, 48935, 49153, 49258, 49543, 49769, 49929, 50142, 50184, 50908, 51454, 51618, 52115, 52993, 53910, 54289, 54297, 54380, 55033, 55897, 56090, 56174, 56320, 56466, 56890, 57002, 57079, 57202, 57386, 57596, 58058, 58197, 58368, 59039, 59136, 59908, 60014, 60708, 61113, 61367, 61471, 61811, 61974, 61977, 62378, 63170, 63243, 63772, 64083, 64139, 64239, 65192]]] /* /locks */).forEach(([need, ids]) => ids.forEach((i) => TREE_LOCKS.set(i, need)));
const lockNeeds = (id) => TREE_LOCKS.get(Number(id)) || null;
const lockOpen = (id, has) => { const n = TREE_LOCKS.get(id); return !n || n.every(has); };
/** The cheapest way to a locked passive. have: passives taken, asc: ascendancy ones, ok: may be walked on.
    { keep: what to end up with, temp: what to take on the way in and refund, needs } or null when it cannot be opened from here. */
function lockPlan(adj, have0, id, ok, asc) {
  const need = TREE_LOCKS.get(id); if (!need) return null;
  const has = (H) => (i) => H.has(i) || !!(asc && asc.has(i));
  const way = (H, to, open) => {
    if (H.has(to)) return [];
    const prev = new Map(), q = Array.from(H); q.forEach((i) => prev.set(i, null));
    for (let k = 0; k < q.length && !prev.has(to); k++) (adj.get(q[k]) || []).forEach((n) => { if (!prev.has(n) && ok(n) && (n === open || lockOpen(n, has(H)))) { prev.set(n, q[k]); q.push(n); } });
    if (!prev.has(to)) return null;
    const out = []; for (let c = to; c != null && !H.has(c); c = prev.get(c)) out.push(c); return out.reverse();
  };
  const plus = (H, L) => { const S = new Set(H); L.forEach((i) => S.add(i)); return S; };
  const join = (H, goals, open) => {
    let got = [], S = new Set(H), g = goals.filter((i) => !S.has(i));
    while (g.length) { const p = g.map((i) => way(S, i, open)).filter(Boolean).sort((a, b) => a.length - b.length)[0]; if (!p) return null; got = got.concat(p); S = plus(S, p); g = g.filter((i) => !S.has(i)); }
    return got;
  };
  const todo = need.filter((i) => !has(have0)(i)); if (todo.some((i) => !adj.has(i))) return null;
  let best = null;
  const tries = todo.length ? todo.map((i) => [i]).concat(...todo.map((a) => todo.filter((b) => b !== a).map((b) => [a, b])), todo.length < need.length ? [[]] : []) : [[]];   // one that is taken already can be the way in
  tries.forEach((first) => {
    const base = join(have0, first.slice(0, 1)); if (!base) return;
    const a = join(plus(have0, base), first.slice(1)); if (!a) return;
    const H = plus(have0, base.concat(a)), w = way(H, id, id), b = w && join(plus(H, w), todo, id); if (!b) return;
    const keep = base.concat(a, w, b), on = join(H, todo); if (!on) return;
    const all = base.concat(a, on), last = way(plus(have0, all), id, id) || [], temp = all.concat(last).filter((i) => keep.indexOf(i) < 0);
    if (!best || keep.length < best.keep.length || (keep.length === best.keep.length && temp.length < best.temp.length)) best = { keep, temp, needs: need };
  });
  return best;
}
// ----- passives marked by hand on the tree ("I have this", "I don't have this"), for a build code that differs from the game. Saved on the
// character as tree_marks, text holding {code: fnv of the build code, have: {id: weapon set, 0 for all}, gone: [ids], attr: {id: Str, Dex or Int}}. They belong to that code: a new
// one is the truth again. The map shows them at once; the next analysis puts them into the code (treepath.py, mark).
const NO_MARKS = { have: {}, gone: [], attr: {} };
const ATTR_NAME = { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' };
const isAttr = (r) => /^\+5 to (any Attribute|Strength|Dexterity|Intelligence)$/.test(String(r.effect));   // the map's own copy of one may show a choice already
function marksIn(m) {
  m = asObj(m); if (!m) return NO_MARKS;
  const have = {}; Object.keys(asObj(m.have) || {}).forEach((k) => { const s = Number(m.have[k]); if (Number(k) > 0 && s >= 0 && s <= 3) have[k] = s; });
  const attr = {}, at = asObj(m.attr) || {}; Object.keys(at).forEach((k) => { if (have[k] != null && ATTR_NAME[at[k]]) attr[k] = at[k]; });
  return { have, attr, gone: (Array.isArray(m.gone) ? m.gone : []).map(Number).filter((n) => n > 0).sort((a, b) => a - b) };
}
function marksOf(doc) { const m = doc && asObj(doc.tree_marks); return m && m.code === fnv(String(doc.code || '')) ? marksIn(m) : NO_MARKS; }
const marksKey = (m) => JSON.stringify([Object.keys(m.have).map(Number).sort((a, b) => a - b).map((k) => (m.attr[k] ? [k, m.have[k], m.attr[k]] : [k, m.have[k]])), m.gone]);
/** every passive's place, '' or core or set1..3: an = as analysed, was = as the code has it, now = with the marks */
function treePlaces(u) {
  const D = u.analysis.detail, ws = D.tree_sets || {}, an = new Map((D.tree_nodes || []).map((n) => [Number(n), 'core']));
  ['set1', 'set2', 'set3'].forEach((k) => (ws[k] || []).forEach((n) => { if (an.has(Number(n))) an.set(Number(n), k); }));
  if (changedSince(u, u.analysis, u.analysis.done_at || null).code) return { an, was: an, now: an };   // a newer code is waiting: the map is still the old tree
  const t = D.tree_marked || {}, was = new Map(an), m = marksOf(u); (t.add || []).forEach((n) => was.delete(Number(n))); Object.keys(t.drop || {}).forEach((n) => was.set(Number(n), t.drop[n] ? 'set' + t.drop[n] : 'core'));
  const now = new Map(was); m.gone.forEach((n) => now.delete(n)); Object.keys(m.have).forEach((n) => now.set(Number(n), m.have[n] ? 'set' + m.have[n] : 'core'));
  return { an, was, now };
}
/** true for an upgrade that offers a passive the player marked as taken (the small ones on the way to another do not count) */
function haveUp(u, d) {
  const add = d && d.nodes && d.nodes.add; if (!Array.isArray(add) || !add.length || !u.tree_marks) return false;
  const h = marksOf(u).have, has = (n) => h[n] != null; return add.every(has) || has(add[add.length - 1]) || add.some((n) => TREE_LOCKS.has(Number(n)) && has(n));
}
/** The names in a list of passives, small ones counted: "Shock Chance (2), Attribute". */
function lockNames(ids, by) { const n = new Map(); ids.forEach((i) => { const k = (by.get(i) || {}).name || 'passive'; n.set(k, (n.get(k) || 0) + 1); }); return Array.from(n).map(([k, c]) => k + (c > 1 ? ' (' + c + ')' : '')).join(', '); }
/** Where a passive change's points come from, when an older analysis only said it in words ("as you level", "levels 95 to 98"). */
function pointsSource(u) {
  if (u && u.pay) return u.pay;
  const t = String(u && u.upgrade || '') + ' ' + String(u && u.detail || '');
  if (/as you level|from level(?:ling|s)? \d|levels? \d+ (?:to|-) \d+/i.test(t)) return 'from levelling, as the row says.';
  return '';
}
function tmPlan(rows, ups) {
  if (TM_PLAN.rows === rows && TM_PLAN.ups === ups && TM_PLAN.out) return TM_PLAN.out;
  const given = ups; ups = (ups || []).filter((d) => !d.off).sort(byRank);   // only what the plan picked has in it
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
  const add = new Set(), drop = new Set(), move = new Map(), addIn = new Map(), items = [];   // addIn: passives to take in one weapon set only
  const idsIn = (s) => (String(s).match(/\b\d{4,5}\b/g) || []).map(Number).filter((n) => byId.has(n));
  // shortest route from the main tree (not through another weapon set's nodes) to a notable
  const pathTo = (target) => {
    if (!lockOpen(target, (i) => taken.has(i))) { const p = lockPlan(adj, new Set(Array.from(core).filter((t) => !isAsc(t))), target, (n) => !setOf.has(n) && String((byId.get(n) || {}).kind) !== 'Class start', taken); return p ? p.keep : []; }
    const prev = new Map(), q = [];
    core.forEach((t) => { if (!isAsc(t)) { prev.set(t, null); q.push(t); } });
    for (let k = 0; k < q.length; k++) {
      const cur = q[k];
      if (cur === target) break;
      (adj.get(cur) || []).forEach((nb) => { if (!prev.has(nb) && lockOpen(nb, (i) => taken.has(i))) { prev.set(nb, cur); q.push(nb); } });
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
    for (let k = 0; k < q.length; k++) (adj.get(q[k]) || []).forEach((nb) => { if (have.has(nb) && !seen.has(nb) && lockOpen(nb, (i) => have.has(i) || (isAsc(i) && taken.has(i)))) { seen.add(nb); q.push(nb); } });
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
  const cutOff = (d, a, mv, into) => {
    if (start == null) return { n: 0, where: '' };
    const coreHave = Array.from(core).filter((i) => !isAsc(i) && !d.includes(i)).concat(Array.from(add), into ? [] : a, Array.from(mv.keys()));
    let worst = { n: 0, where: '' };
    const names = into && !setNames.includes(into) ? setNames.concat(into) : setNames;
    (names.length ? names : ['']).forEach((s) => {
      const have = new Set(coreHave.concat(Array.from(setOf).concat(Array.from(addIn)).filter(([i, k]) => k === s && !d.includes(i) && !mv.has(i)).map(([i]) => i), s === into ? a : []));
      const seen = reach(have), was = new Set(baseSeen(s));
      if (s === into) a.forEach((i) => was.add(i));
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
    const into = N && /^[123]$/.test(String(N.set)) ? 'set' + N.set : '';   // the row is for one weapon set only
    const mv = new Map(into ? [] : a.filter((n) => setOf.has(n)).map((n) => [n, setOf.get(n)]));
    a = a.filter((n) => !setOf.has(n));
    if (!into) movesFor(d, a).forEach((s, n) => mv.set(n, s));
    const lost = cutOff(d, a, mv, into);
    if (lost.n) { items.push({ name, add: a.length, drop: d.length, move: Array.from(mv.values()), how, cut: lost.n, cutSet: lost.where }); return; }
    // every main-tree point has to come from somewhere: a moved node costs a main-tree point too
    // a weapon set with fewer passives than the largest one has points open, which cost nothing (N.from_set)
    const need = a.length + mv.size - (into ? Number(N.from_set) || 0 : 0);
    if (need > d.length && !(N && (N.from_levels || N.from_free)) && !pointsSource(u)) { items.push({ name, add: a.length, drop: d.length, move: Array.from(mv.values()), how, unpaid: need - d.length }); return; }
    a.forEach((n) => (into ? addIn.set(n, into) : add.add(n))); d.forEach((n) => drop.add(n)); mv.forEach((s, n) => move.set(n, s));
    items.push({ name, add: a.length, drop: d.length, temp: (N && N.temp) || [], move: Array.from(mv.values()), how, into, took: a, gone: d, rank: u.rank, checked: start != null, go: a.concat(Array.from(mv.keys()), d) });
  });
  const out = { add, drop, move, addIn, items, rows: null };
  out.rows = (add.size || addIn.size || drop.size || move.size) ? rows.map((r) => {
    const id = Number(r.id);
    return add.has(id) ? Object.assign({}, r, { taken: 'add' }) : addIn.has(id) ? Object.assign({}, r, { taken: 'add', only: addIn.get(id) }) : move.has(id) ? Object.assign({}, r, { taken: 'add', moved: move.get(id) }) : drop.has(id) ? Object.assign({}, r, { taken: 'drop' }) : r;
  }) : rows;
  TM_PLAN.rows = rows; TM_PLAN.ups = given; TM_PLAN.out = out;
  return out;
}
function tmShown(rows) { return TM.plan === 'try' && window.liveTree ? window.liveTree(rows) : TM.plan === 'rec' ? tmPlan(rows, rowsOf('c_upgrades') || []).rows : rows; }
// the recommended tree's changes, each a button that shows it on the map
dash.draw('tm_plan_msg', (el) => {
  el.replaceChildren(); el.classList.remove('tm-isplan');
  const rows = rowsOf('c_treemap');
  if (rows && TM.plan !== 'try' && window.tmMarks) window.tmMarks(el, rows, TM.plan === 'rec');
  if (!rows || TM.plan !== 'rec') return;
  const P = tmPlan(rows, rowsOf('c_upgrades') || []);
  el.classList.add('tm-isplan');
  const say = (s) => { if (s) el.append(make('p', 'tm-say', s)); };
  if (!P.items.length) { say('Nothing on the upgrade list is a passive change to do now, so the recommended tree is the same as your current one.'); return; }
  const pts = (n) => n + (n === 1 ? ' point' : ' points'), setWord = (s) => 'weapon set ' + String(s).slice(3);
  const moveWord = (mv) => {
    const by = {}; (mv || []).forEach((s) => { by[s] = (by[s] || 0) + 1; });
    return Object.keys(by).sort().map((s) => 'move ' + by[s] + ' from ' + setWord(s)).join(', ');
  };
  const ok = P.items.filter((x) => !x.cut && !x.unpaid), bad = P.items.filter((x) => x.cut), unpaid = P.items.filter((x) => x.unpaid);
  let inOrder = false;   // the steps in order say which weapon set to pick already
  if (ok.length) {
    const box = make('div', 'tm-changes'), U = rowsOf('c_upgrades') || [];
    ok.forEach((x) => {
      const u = U.find((d) => Number(d.rank) === Number(x.rank)), done = !!u && isDone(u), row = make('div', 'tm-row' + (done ? ' tm-done' : '')), side = make('span', 'tm-side');
      const b = make('button', 'tm-change' + (x.add ? '' : ' tm-gone')); b.type = 'button';
      const p = pic(x.name, 'px-s', null, 'node');
      if (p) b.append(p); else { const d = make('i', 'tm-dot'); d.style.background = TM_COL[x.add ? 'add' : 'drop']; b.append(d); }
      b.append(make('b', null, x.name), make('span', null, [x.add ? 'take ' + pts(x.add) + (x.into && !/weapon set/i.test(x.name) ? ' in ' + setWord(x.into) : '') : '', x.drop ? 'drop ' + x.drop : x.add && u && u.nodes ? (u.nodes.from_levels ? 'paid for by levelling' : u.nodes.from_set || u.nodes.from_free ? 'with points you have open' : '') : '', moveWord(x.move), x.temp.length ? 'plus ' + x.temp.length + ' on the way in' : ''].filter(Boolean).join(', ') || 'not on the map'));
      if (x.go.length) {
        b.setAttribute('aria-label', b.textContent + '. Show it on the map');
        b.addEventListener('click', () => { TM.view = 'tree'; TM.show = 'all'; TM.cmd = 'near'; TM.near = x.go; tmSync(); tmDraw(); });
      } else b.disabled = true;
      row.append(b);
      if (u) {   // what it is worth, then the two things to do with it: tick it off, or read why
        row.append(gainTags(u, u.scen === 'estimate' ? '\u2248' : ''));
        const k = make('button', 'nj-donebtn', done ? 'Undo' : 'Done'), w = make('button', 'co-lb', 'How and why'); k.type = w.type = 'button'; if (!done) k.prepend(sy('ring0'));
        k.setAttribute('aria-label', (done ? 'Undo: ' : 'Done: ') + x.name); w.setAttribute('aria-label', 'How and why: ' + x.name);
        k.addEventListener('click', () => { k.disabled = true; setDone(u, !done).then(() => { k.disabled = false; }); }); w.addEventListener('click', () => goStep(u)); side.append(k); if (!done) side.append(w); row.append(side);
        const ro = !done && window.restLine ? window.restLine(u) : null; if (ro) row.append(ro); if (!done && window.upNextRank && window.upNextRank() === Number(u.rank)) { row.classList.add('tm-lead'); b.prepend(make('em', null, 'Do this next')); }
      }
      box.append(row);
    });
    el.append(box); if (window.treeOrder) inOrder = window.treeOrder(el, ok, rows);
  } else say('Nothing to change on the map.');
  if (window.treeFrom) window.treeFrom(el);
  say([!inOrder && ok.some((x) => x.into) ? 'Passives for one weapon set only work while that set is out. In game, pick the set at the top of the passive tree before you take them.' : ''].concat([ok.some((x) => x.move && x.move.length) ? 'A moved node is one a weapon set has now that the main tree needs for the new path: it costs a main-tree point and gives that weapon set a point back.' : ''],
    bad.map((x) => x.name + ' is left out: dropping its nodes would cut ' + x.cut + ' of your passives off from your class start' + (x.cutSet ? ' in ' + setWord(x.cutSet) : '') + ', so it cannot be right.'),
    unpaid.map((x) => x.name + ' is left out: it takes ' + x.unpaid + ' more point' + (x.unpaid === 1 ? '' : 's') + ' than it gives up' + (x.move && x.move.length ? ' (counting the nodes it moves out of a weapon set)' : '') + ' and the analysis did not say where they come from. Analyse again.'),
    ok.filter((x) => x.temp.length).map((x) => 'To open ' + x.name + ', take ' + lockNames(x.temp, new Map(rows.map((r) => [Number(r.id), r]))) + ' as well, then refund ' + (x.temp.length === 1 ? 'it' : 'them') + ': once it is open, it is the path.'),
    P.items.some((x) => x.how === 'path') ? 'Where the upgrade list names no nodes, the route is the shortest path on the map from your main tree, so check it in Path of Building before you respec.' : '').filter(Boolean).join(' '));
});
dash.draw('tm_rec_n', (el) => { const r = rowsOf('c_treemap'), n = r ? tmPlan(r, rowsOf('c_upgrades') || []).items.filter((x) => !x.cut && !x.unpaid && !(rowsOf('c_upgrades') || []).some((d) => Number(d.rank) === Number(x.rank) && isDone(d))).length : 0; el.textContent = n ? String(n) : ''; });
dash.draw('tm_set_n', (el) => {
  const r = rowsOf('c_tree'), k = el.dataset.k, x = r && r.find((d) => (k === 'core' ? /^core|every weapon set$/i : new RegExp('set ' + k.slice(3) + '$', 'i')).test(String(d.label)));
  const moved = (rowsOf('c_treemap') || []).reduce((n, d) => n + (Number(d.asc) === 1 ? 0 : (d.taken === k ? 1 : 0) - (d.an === k ? 1 : 0)), 0);   // marked by hand since the analysis
  el.textContent = x && x.points != null ? String(x.points + moved) : '';
});
dash.draw('tm_find_msg', (el) => {
  const d = dash.data('c_treemap');
  el.textContent = '';
  if (d.status !== 'ok' || !Array.isArray(d.data) || !tmWords().length) return;
  const P = tmPrepare(tmShown(d.data))[TM.view];
  const hits = tmHits(P.list);
  if (!hits.length) { el.textContent = 'Nothing in this part of the tree matches that.'; return; }
  const mine = hits.filter((n) => n.taken).length;
  el.textContent = hits.length + (hits.length === 1 ? ' passive matches' : ' passives match') + ', ' + mine + ' taken.' + (hits.length <= 60 ? '' : ' Type more to narrow it down.');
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
    if (p) { p.style.setProperty('--c', TM_COL[d.taken] || 'light-dark(#b7b2b9, #5c5a54)'); b.append(p); } else { const dot = make('i', 'tm-dot'); dot.style.background = TM_COL[d.taken] || 'light-dark(#b7b2b9, #5c5a54)'; b.append(dot); }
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
  document.querySelectorAll('#sec-treemap').forEach((x) => x.classList.toggle('tm-isrec', TM.plan === 'rec'));
  document.querySelectorAll('[data-tmplan]').forEach((x) => { const on = x.dataset.tmplan === TM.plan; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmshow]').forEach((x) => { const on = x.dataset.tmshow === TM.show; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-tmview]').forEach((x) => { const on = x.dataset.tmview === TM.view; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
function tmGoTo(id, asc) {
  TM.show = 'all'; TM.view = asc ? 'asc' : 'tree'; TM.cmd = 'goto'; TM.goto = id;
  TM.trace = TM.traceNext ? { ids: TM.traceNext, t0: performance.now() + 460 } : null; TM.traceNext = null;   // the route waits for the flight to land
  tmSync();
  tmDraw(); dash.draw('tm_find_msg');
  const sec = document.getElementById('sec-treemap');
  if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.querySelectorAll('[data-tmplan]').forEach((b) => {
  b.addEventListener('click', () => {
    TM.plan = ['rec', 'try'].indexOf(b.dataset.tmplan) >= 0 ? b.dataset.tmplan : 'cur'; TM.trace = null;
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
  let wait = 0;
  tmFind.addEventListener('input', () => {
    TM.q = tmFind.value; tmDraw(); dash.draw('tm_find_msg');
    clearTimeout(wait); wait = setTimeout(() => { TM.cmd = tmWords().length ? 'find' : 'fit'; tmDraw(); }, 450); // go to the matches once the typing stops
  });
  tmFind.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); TM.cmd = 'find'; tmDraw(); } });
}

const TABS = Array.from(document.querySelectorAll('.nj-tabbtn'));
/* Five tabs. Build ('health') holds the health checks, PoB config, and this character's own settings; older links
   to the config or settings tabs open Build at that part. */
// Checks now sit at the end of Overview, and Config (this character's settings) opens from the More menu: links to either still land.
const TAB_ALIAS = { gear: ['overview'], config: ['charset', 'sec-config'], settings: ['charset', 'sec-charset'], health: ['overview', 'sec-checks'], update: ['overview', 'sec-checks'], treeups: ['upgrades', 'sec-treeups'] };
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
const PORTAL = { nav: document.querySelector('#view-char .nj-nav'), dock: document.querySelector('#view-char .nj-askdock'), gn: document.getElementById('gn-nav'), marks: [] };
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
  // the main menu is the bar at the bottom on every other page; on a character it is the row of symbols at the top
  const g = PORTAL.gn; if (g) {
    if (!PORTAL.gnAt) PORTAL.gnAt = g.parentNode;
    const low = small && view.hidden; g.classList.toggle('nj-portal', low);
    if (low) { if (g.parentNode !== document.body) document.body.appendChild(g); } else if (g.parentNode === document.body) PORTAL.gnAt.appendChild(g);
    portalVars();
  }
  document.documentElement.classList.toggle('nj-barup', small);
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
  [PORTAL.nav, PORTAL.dock, PORTAL.gn].forEach((e) => {
    if (!e) return;
    const on = e.classList.contains('nj-portal');
    names.forEach((k) => { if (on) e.style.setProperty(k, cs.getPropertyValue(k)); else e.style.removeProperty(k); });
    PORTAL_FONT.forEach((k) => { if (on) e.style.setProperty(k, cs.getPropertyValue(k)); else e.style.removeProperty(k); });
  });
}
if (document.querySelector('.pg')) new MutationObserver(portalVars).observe(document.querySelector('.pg'), { attributes: true, attributeFilter: ['style', 'class'] });
window.addEventListener('poe2-look', () => { portalVars(); tmDraw(); });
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
  const vc = document.getElementById('view-char'), was = vc && vc.classList.contains('tree-on'); if (vc) { vc.classList.toggle('tree-on', id === 'tree'); vc.dataset.at = id; }
  if (!jump && vc && !vc.hidden && vc.getBoundingClientRect().top < -40) (innerWidth <= 860 ? vc.closest('.pg') || vc : vc).scrollIntoView({ block: 'start' });   // on a phone the name stood under the Back button
  if (id === 'tree') { if (!was) TM.cmd = TM.cmd || 'fit'; tmDraw(); dash.draw('tm_find_msg'); }
  navShowOn(); if (window.deskMark) window.deskMark();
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
