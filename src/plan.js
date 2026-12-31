/* ===================== Do next, tab badges, points chart, start-on ===================== */
const DONE_COST = { Done: 1, Skip: 1, Keep: 1 };
const byRank = (a, b) => Number(a.ord || a.rank) - Number(b.ord || b.rank); // ord: its place in the plan picked
/* Upgrade checklist: steps the player ticks as done are saved with this character's settings, just for them. */
function doneKey(d) { return String(d.rank) + ':' + String(d.upgrade || '').slice(0, 60); }
function doneMap() { const v = charSet().done; return v && typeof v === 'object' ? v : {}; }
// Done here and Done on the Upgrades tab are one tick, though they were saved in two places (settings: done and got)
function isDone(d) { return !!doneMap()[doneKey(d)] || isGot(d); }
async function setDone(d, on) {
  const cur = Object.assign({}, doneMap());
  if (on) cur[doneKey(d)] = new Date().toISOString(); else delete cur[doneKey(d)];
  const got = gotList().filter((k) => on || k !== gotKey(d));
  await saveChar({ done: Object.keys(cur).length ? cur : null, got: got.length ? got : null });
  tickDraws();
  // a slip of the thumb is one press to take back, without opening the done list
  if (on) toast('Done: ' + clip(d.upgrade, 60), { label: 'Undo', run: () => setDone(d, false) }); else toast('Back on the list: ' + clip(d.upgrade, 60));
}
function openUpgrades(tree) {
  const r = rowsOf('c_upgrades');
  if (!r) return null;
  const open = r.filter((d) => !d.off && !apart(d) && isTreeUp(d) === !!tree && !DONE_COST[d.cost] && !isDone(d)).sort(byRank), off = (d) => (!d.ord && d.fits === 'boss' && focusKey() === 'map' ? 1 : 0); // boss-only last while mapping, unless a plan was picked
  open.sort((x, y) => off(x) - off(y));
  return open.filter((d) => d.do_now).concat(open.filter((d) => !d.do_now));
}
function clip(text, n) {
  const t = String(text == null ? '' : text).trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n), sp = cut.lastIndexOf(' ');
  return cut.slice(0, sp > n * 0.6 ? sp : n).replace(/[\s,;:.]+$/, '') + '\u2026';
}

// a short list first, the rest one press away
const MORE = {};
function upMore(key, rows, n, redraw) {
  const all = !!MORE[key]; if (rows.length <= n + 1) return [rows, null];   // one row is not worth a button
  const b = make('button', 'pg-btn up-morebtn', all ? 'Show fewer' : 'Show ' + (rows.length - n) + ' more'); b.type = 'button'; b.setAttribute('aria-expanded', String(all));
  b.addEventListener('click', () => { MORE[key] = !all; redraw(); }); return [all ? rows : rows.slice(0, n), b];
}
// what has been ticked off, with a way to undo it
function doneList(box, tk) {
  const all = rowsOf('c_upgrades') || [], ticked = all.filter((d) => isDone(d) && isTreeUp(d) === tk).sort(byRank);
  if (ticked.length) {
    const f = document.createElement('details'); f.className = 'nj-donelist';
    const sm = document.createElement('summary'); sm.textContent = ticked.length + ' done';
    f.append(sm);
    ticked.forEach((d) => {
      const row = make('div', 'nj-donerow'); const u = make('button', 'pg-btn', 'Undo'); u.type = 'button';
      u.addEventListener('click', () => { u.disabled = true; setDone(d, false); });
      row.append(make('span', null, '\u2713 ' + d.upgrade), u); f.append(row);
    });
    box.append(f);
  }
}
// an older analysis has no plans to take boss steps out of: say so when only those are left
function focusNote(rows) {
  return focusKey() === 'map' && rows.length && !rows[0].ord && rows.every((d) => d.fits === 'boss') ? 'Nothing left here helps mapping. These are for bosses.' : '';
}
// one count across gear, gems and passives: a step's number is its place among everything still to do
function openAll() { return openUpgrades(false).concat(openUpgrades(true)).filter((d) => !isGot(d)).sort((a, b) => (b.do_now ? 1 : 0) - (a.do_now ? 1 : 0) || byRank(a, b)); }
function stepNo(d) { return openAll().findIndex((x) => Number(x.rank) === Number(d.rank)) + 1 || ''; }
// the step that helps a failing check most: a resistance by name, the biggest hit by what each upgrade was measured to do to it
function weakFix(c) {
  const open = openAll(), t = String(c.check || ''), m = /(fire|cold|lightning|chaos) resist/i.exec(t); let d = null, by = '';
  if (m) d = open.find((x) => new RegExp(m[1] + '( and \\w+)? resist', 'i').test(x.upgrade));
  else if (/physical.*(hit|survived)/i.test(t)) {
    const D = (whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {}).detail || {}, U = (D.live && D.live.ups) || {}, r = (x) => ((U[x.rank] || {}).r || [])[2] || 0;
    d = open.filter((x) => r(x) >= 100).sort((a, b) => r(b) - r(a))[0]; if (d) by = signPct(r(d) / 100);
  }
  if (!d) return null;
  const no = stepNo(d);
  return { d, no, btn: () => { const b = make('button', 'sv-fixb'); b.type = 'button'; b.append(make('b', null, 'Step ' + no), ' ' + (by ? 'helps most (' + by + '): ' : 'helps: ') + d.upgrade); b.addEventListener('click', () => goStep(d)); return b; } };
}
// opens Upgrades at one step and marks it for a moment
function goStep(d) {
  const tree = isTreeUp(d); MORE['svu' + tree] = true; MORE['svs' + tree] = true; MORE.buys = MORE.buyp = true;
  selectTab('upgrades'); ['sv_ups', 'buys'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
  setTimeout(() => {
    const el = Array.from(document.querySelectorAll('.up1 [data-rank="' + d.rank + '"], .up1 [data-buy="' + d.rank + '"]')).find((x) => x.getClientRects().length); if (!el) return;
    el.scrollIntoView({ block: 'center' }); el.classList.add('up-flash'); setTimeout(() => el.classList.remove('up-flash'), 2200);
  }, 120);
}
// what the plan leaves out because of what the character is played for, folded away under the list
function laterList(box, tree) {
  const L = (rowsOf('c_upgrades') || []).filter((d) => d.later && isTreeUp(d) === !!tree && !isDone(d) && !isGot(d)).sort((a, b) => a.rank - b.rank); if (!L.length) return;
  const f = make('details', 'nj-donelist up-later'); f.append(make('summary', null, L.length + (focusKey() === 'map' ? ' more for bosses' : ' more for mapping')));
  L.forEach((d) => { const r = make('div', 'up-lrow'), g = make('span', 'gts'); if (d.gain_map) g.append(gainTag(d.gain_map, 'DPS')); if (d.gain_ehp) g.append(gainTag(d.gain_ehp, 'EHP')); r.append(make('span', null, d.upgrade), g); f.append(r); });
  box.append(f);
}
dash.draw('badge_upgrades', (el) => {
  const r = rowsOf('c_upgrades');
  const n = r ? r.filter((d) => d.do_now && !DONE_COST[d.cost] && !isTreeUp(d)).length : 0;
  el.textContent = String(n); el.hidden = n === 0;
  el.title = n + (n === 1 ? ' upgrade to do now' : ' upgrades to do now');
});
// ---------- passive points
function pointParts() {
  const r = rowsOf('c_tree');
  if (!r) return null;
  const core = r.find((x) => x.kind === 'core'), pool = r.find((x) => x.kind === 'pool'), sets = r.filter((x) => x.kind === 'set');
  if (!core) return null;
  const cm = pool ? /up to (\d+)/.exec(String(pool.note || '')) : null;
  return { core, pool, sets, cap: cm ? Number(cm[1]) : 30, big: sets.length ? Math.max.apply(null, sets.map((x) => Number(x.points))) : 0 };
}
dash.draw('points_sent', (el) => {
  const P = pointParts();
  if (!P) { el.textContent = dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : ''; return; }
  if (!P.sets.length) {
    const pn = P.pool ? Number(P.pool.points) : Number(P.core.points), left = pn - Number(P.core.points);
    // pn is the most this level allows with every campaign book: a ceiling, not proof that points are missing
    el.textContent = 'You use ' + P.core.points + ' points' + (left > 0 ? ' (up to ' + pn + ' at this level with every campaign book).' : '.') + ' No points sit in a weapon set.';
    return;
  }
  const free = P.sets.map((s, i) => ({ n: i + 1, free: P.big - Number(s.points) })).filter((x) => x.free > 0);
  el.textContent = 'You use ' + (Number(P.core.points) + P.big) + ' points: ' + P.core.points + ' in the core plus ' + P.big + ' from your largest weapon set. '
    + (free.length
      ? free.map((x) => 'Weapon set ' + x.n + ' can take ' + x.free + ' more point' + (x.free === 1 ? '' : 's') + ' without costing a pool point').join(', and ') + '.'
      : 'Your weapon sets are all the same size, so any new point in one costs a pool point.');
});
dash.draw('tree_points', (box) => {
  box.replaceChildren();
  const P = pointParts();
  if (!P) { box.append(make('span', 'pg-err', dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : 'Loading\u2026')); return; }
  const A = make('div', 'pg-bars'), B = make('div', 'pg-bars');
  const poolN = P.pool ? Number(P.pool.points) : Number(P.core.points);
  box.append(make('div', 'nj-sh', 'Core, shared by every weapon set'), A);
  if (P.sets.length) box.append(make('div', 'nj-sh', 'Weapon sets, up to ' + P.cap + ' points each'), B);
  const of = (txt) => make('small', null, txt);
  barRows(A, [{
    label: 'Core', value: Number(P.core.points), where: 'label=' + encodeURIComponent(P.core.label), color: TM_COL.core, extra: of('of ' + poolN + ' pool'),
    tip: P.core.label + ': ' + P.core.points + ' points. With your largest weapon set (' + P.big + ') that is ' + (Number(P.core.points) + P.big) + ' of a pool of at least ' + poolN + '.'
  }], { max: poolN, source: 'c_tree', field: 'points' });
  barRows(B, P.sets.map((s, i) => {
    const free = P.big - Number(s.points);
    return {
      label: 'Set ' + (i + 1), value: Number(s.points), where: 'label=' + encodeURIComponent(s.label), color: TM_COL['set' + (i + 1)], extra: of('of ' + P.cap),
      tip: s.label + ': ' + s.points + ' points' + (s.mastery ? ', ' + s.mastery + ' mastery' : '') + '. ' + (free > 0 ? free + ' more would cost no pool point.' : 'It is as big as your largest set.')
    };
  }), { max: P.cap, source: 'c_tree', field: 'points' });
});

// ---------- Settings: where the page opens (called from the one dash.onData in the settings block)
document.querySelectorAll('#set-start').forEach((el) => el.addEventListener('change', () => saveSettings({ start: el.value === 'home' || START_KEYS.indexOf(el.value) < 0 ? null : el.value })));
applyStart();

/* ===================== Change log ===================== */
// passive tree changes are shown apart from gear and gems
function isTreeUp(d) { return /^passives?$/i.test(String((d && d.slot) || '').trim()) || (d && (d.cost === 'Points' || d.cost === 'Respec')); }
dash.draw('upg_count', (el) => { const r = rowsOf('c_upgrades'); el.textContent = r ? String(r.filter((d) => !isTreeUp(d)).length) : '\u2014'; });

// ----- change log
let LOG = { f: 'top', n: 0, msg: '' }; // 'top' = highlights: only entries with a short line, a few words each
function logRows() {
  const r = rowsOf('changelog');
  if (!r) return null;
  return r.filter((x) => x && x.at && x.area !== 'Build').slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function logDay(iso) {
  const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00Z' : iso);
  return isNaN(d) ? String(iso) : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function logTime(iso) {
  if (String(iso).length <= 10) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
dash.draw('log_meta', (el) => {
  const r = logRows();
  if (!r) { el.textContent = dash.data('changelog').status === 'error' ? 'did not load' : '\u2014'; return; }
  el.textContent = r.length ? r.length + (r.length === 1 ? ' entry, latest ' : ' entries, latest ') + logDay(r[0].at) : 'no entries yet';
});
dash.draw('log_list', (box) => {
  const all = logRows(), box0 = box.querySelectorAll('details[open]');
  box.replaceChildren();
  if (!all) { if (dash.data('changelog').status === 'error') box.append(make('p', 'pg-err', 'The change log did not load.')); return; }
  const f = LOG.f;
  document.querySelectorAll('.nj-logf').forEach((b) => { const on = b.dataset.logf === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  // a page at a time (LOG.n presses): all of it at once was 340 entries and a stop of a fifth of a second. The last page offers the way back
  const more = (total, step) => { const end = LOG.n > 0 && step[0] + LOG.n * step[1] >= total; document.querySelectorAll('#log-more').forEach((b) => { b.hidden = total <= step[0]; b.dataset.end = end ? '1' : ''; b.querySelectorAll('[data-logm]').forEach((s) => { s.hidden = (s.dataset.logm === 'less') !== end; }); }); };
  const page = (L, step) => L.slice(0, step[0] + LOG.n * step[1]), DAYS = [3, 7], ROWS = [6, 25], open = new Set(Array.from(box0).map((d) => d.dataset.k));
  if (f === 'top') {
    const days = []; let cur = null;
    all.filter((x) => x.area !== 'Note').forEach((x) => { const dk = logDay(x.at); if (!cur || cur.k !== dk) { cur = { k: dk, hi: [], rest: 0 }; days.push(cur); } if (x.short) cur.hi.push(x.short); else cur.rest++; });
    if (!days.length) box.append(make('p', 'pg-note', 'Nothing logged here yet.'));
    page(days, DAYS).forEach((d) => {
      box.append(make('div', 'nj-log-day', d.k));
      const ul = make('ul', 'nj-log-hi');
      d.rest += Math.max(0, d.hi.length - 6); // a busy day still reads at a glance
      d.hi.slice(0, 6).forEach((s) => ul.append(make('li', null, s)));
      if (d.rest) ul.append(make('li', 'nj-log-rest', (d.hi.length ? 'and ' : '') + d.rest + (d.hi.length ? ' smaller change' : ' small change') + (d.rest === 1 ? '' : 's')));
      box.append(ul);
    });
    more(days.length, DAYS);
    return;
  }
  const r = all.filter((x) => f === 'all' || x.area === f);
  if (!r.length) { box.append(make('p', 'pg-note', 'Nothing logged here yet.')); }
  const shown = page(r, ROWS);
  let day = null, ul = null;
  shown.forEach((x) => {
    const dk = logDay(x.at);
    if (dk !== day) { day = dk; box.append(make('div', 'nj-log-day', dk)); ul = make('ul', 'nj-log-ul'); box.append(ul); }
    const li = make('li', 'nj-log-item');
    const head = make('details', 'nj-log-det'); head.dataset.k = x.id || x.at; head.open = open.has(head.dataset.k);
    const sm = make('summary');
    const t = logTime(x.at);
    if (t) sm.append(make('span', 'nj-log-time', t));
    sm.append(chip(x.area || 'Note', 'nj-log-a-' + String(x.area || 'note').toLowerCase().split(' ')[0]));
    sm.append(make('span', 'nj-log-t', x.title || ''));
    head.append(sm);
    if (x.detail) head.append(make('p', null, x.detail)); else head.classList.add('nj-log-nodet');
    li.append(head); ul.append(li);
  });
  more(r.length, ROWS);
});
dash.draw('log_msg', (el) => { el.textContent = LOG.msg; });
document.querySelectorAll('.nj-logf').forEach((b) => b.addEventListener('click', () => { LOG.f = b.dataset.logf; LOG.n = 0; dash.draw('log_list'); }));
document.querySelectorAll('#log-more').forEach((b) => b.addEventListener('click', () => { LOG.n = b.dataset.end ? 0 : LOG.n + 1; dash.draw('log_list'); }));
document.querySelectorAll('#log-add').forEach((f) => f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#log-text');
  const txt = inp ? inp.value.trim() : '';
  if (!txt) { LOG.msg = 'Type a note first.'; dash.draw('log_msg'); return; }
  try {
    const db = await claude.use('db');
    await db.collection('data/team/changelog').add({ at: new Date().toISOString(), area: 'Note', title: txt.slice(0, 300), detail: '' });
    if (inp) inp.value = '';
    LOG.msg = 'Added.';
  } catch (e) { LOG.msg = 'Not saved: only an editor of this dashboard can add notes.'; }
  dash.draw('log_msg');
}));


/* ===================== What the analysis noted (Overview, under Checks) ===================== */
dash.calc('c_findings', {
  inputs: ['uploads', 'maindoc'],
  title: 'Key findings',
  description: 'The headline and findings from the analysis of the character on screen.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const out = [];
    if (a.headline) out.push({ n: 0, kind: 'headline', text: String(a.headline) });
    (Array.isArray(a.findings) ? a.findings : []).forEach((f, i) => out.push({ n: i + 1, kind: 'finding', text: String(f) }));
    return out;
  }
});
// liveHeadline() is in dashboard/live.js (part 11): main.js is at the 256 KB a stored file may hold.
dash.draw('glance_find', (el) => {
  const r = rowsOf('c_findings') || [], said = new Set((rowsOf('c_risks') || []).map((d) => d.summary));   // a risk above says it already
  el.replaceChildren();
  r.forEach((x, i) => {
    if (x.kind !== 'finding' || said.has(x.text)) return;
    const li = make('li', null, x.text);
    li.setAttribute('data-source', 'c_findings'); li.setAttribute('data-field', 'text'); li.setAttribute('data-row', String(i));
    el.append(li);
  });
});
const ATT_SHORT = { 'Largest physical hit survived': 'Biggest physical hit', 'Net life regeneration per second': 'Net life regen', 'Unselected quest rewards': 'Quest rewards unpicked', 'Strength (weapon set 1)': 'Strength', 'Intelligence (weapon set 3)': 'Intelligence' };
/* ===================== Progress over time and the build summary ===================== */
// Each analysis appends {at, sus_dps, ehp, life, phys} to the character's history (see the analysis guide), so the
// page can show how boss DPS and EHP moved. Until there are two points it says so.
function charDoc() {
  const id = activeChar();
  if (!id) return (rowsOf('maindoc') || [])[0] || null;
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
function historyOf(doc) {
  if (!doc) return [];
  let h = doc.history;
  if (typeof h === 'string') { try { h = JSON.parse(h); } catch (e) { h = null; } }
  const out = Array.isArray(h) ? h.filter((p) => p && p.at) : [];
  const a = asObj(doc.analysis) || {}, k = (a.detail && a.detail.kpis) || {};
  if (a.done_at && !out.some((p) => p.at === a.done_at) && k.sustainable_dps != null) {
    const ph = ((a.detail && a.detail.defence) || []).find((d) => /phys/i.test(d.type || ''));
    out.push({ at: a.done_at, sus_dps: k.sustainable_dps, ehp: k.ehp, life: k.life, phys: ph ? ph.max_hit : null });
  }
  return out.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
function sparkline(vals) {
  const W = 140, H = 34, n = vals.length, lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
  const pts = vals.map((v, i) => [n === 1 ? W / 2 : (i * (W - 6)) / (n - 1) + 3, H - 4 - ((v - lo) / sp) * (H - 8)]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'nj-spark'); svg.setAttribute('aria-hidden', 'true');
  const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  pl.setAttribute('points', pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
  svg.append(pl);
  const last = pts[pts.length - 1], c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', 3); svg.append(c);
  return svg;
}
dash.draw('progress', (box) => {
  box.replaceChildren();
  const h = historyOf(charDoc());
  if (!h.length) { box.append(make('p', 'pg-note', 'Analyse this character to start tracking its progress.')); return; }
  if (h.length < 2) { box.append(make('p', 'pg-note', 'One analysis so far. After the next one, this shows how boss DPS, EHP and your biggest physical hit have moved.')); }
  const when = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  [['Boss DPS', 'sus_dps'], ['EHP', 'ehp'], ['Biggest physical hit', 'phys']].forEach(([label, key]) => {
    const pts = h.filter((p) => typeof p[key] === 'number');
    if (!pts.length) return;
    const vals = pts.map((p) => p[key]), first = vals[0], last = vals[vals.length - 1];
    const row = make('div', 'nj-progrow');
    const txt = make('div', 'nj-progtxt');
    const k = make('span', 'nj-progk'); k.append(sy(key === 'sus_dps' ? 'swords' : key === 'ehp' ? 'shield' : 'burst'), label);
    txt.append(k, make('b', null, shortNum(last)));
    if (vals.length > 1 && first) {
      const ch = (last / first - 1) * 100;
      txt.append(make('span', 'nj-progch ' + (ch >= 0 ? 'pg-good' : 'pg-bad'), (ch >= 0 ? '+' : '') + ch.toFixed(1) + '% since ' + when(pts[0].at)));
    }
    row.append(txt);
    if (vals.length > 1) row.append(sparkline(vals));
    box.append(row);
  });
  if (window.trackBox) window.trackBox(box);   // record.js, in guide.js
});

// a plain-text summary to paste in Discord or a forum post
function buildSummary() {
  const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {}, k = D.kpis || {};
  const run = (rowsOf('c_run') || [])[0] || {};
  const name = doc.name || run.name || 'My character';
  const lines = [name + ' \u2014 Level ' + (doc.level || run.level || '?') + ' ' + (doc.asc || doc.cls || '') + (doc.main_skill ? ' (' + doc.main_skill + ')' : '')];
  const ph = (D.defence || []).find((d) => /phys/i.test(d.type || ''));
  const nums = [];
  if (k.sustainable_dps != null) nums.push('Boss DPS ' + fmtInt(k.sustainable_dps));
  if (k.ehp != null) nums.push('EHP ' + fmtInt(k.ehp));
  if (k.life != null) nums.push('Life ' + fmtInt(k.life));
  if (ph) nums.push('Phys max hit ' + fmtInt(ph.max_hit));
  if (nums.length) lines.push(nums.join(' \u00b7 '));
  const res = (D.checks || []).filter((c) => /resistance/i.test(c.check || '')).map((c) => String(c.check).split(' ')[0] + ' ' + c.value + (c.over_cap ? ' (+' + c.over_cap + ')' : ''));
  if (res.length) lines.push('Res: ' + res.join(', '));
  const next = (openUpgrades() || []).slice(0, 3).map((d, i) => (i + 1) + ') ' + d.upgrade + (d.gain_map ? ' (' + signPct(d.gain_map) + ' DPS)' : d.gain_ehp ? ' (' + signPct(d.gain_ehp) + ' EHP)' : ''));
  if (next.length) lines.push('Next: ' + next.join('  '));
  if (a.done_at) lines.push('Analysed ' + new Date(a.done_at).toLocaleDateString() + ' with poe2brain and Path of Building');
  return lines.join('\n');
}
