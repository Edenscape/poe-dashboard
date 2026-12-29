// ===== The Overview, one page for everyone (29 Dec 2026): where the build stands (coach), the next three steps, its figures, and everything else closed =====
dash.draw('coach', (el) => { el.replaceChildren(); nowKeep(); el.classList.toggle('nj-off', !coachBox(el)); });
// why a failing check matters, in plain words
const SV_WHY = [[/resist/i, 'Every percent short means more damage from each hit of that type.'], [/max hit|hit survived/i, 'One big hit can kill you from full life. More life, armour or resistances raise it.'], [/spirit/i, 'Your always-on buffs need more Spirit than you have, so one of them will not start.'], [/strength|dexterity|intelligence|attribute/i, 'Too low to use something you have equipped, so it may stop working.'], [/mana/i, 'You can run out of mana in a long fight and stop attacking.'], [/life regen|recover|leech/i, 'You get little life back during a fight, so damage adds up.']];
// ----- Your next 3 steps: the top of the Overview. nextSteps (characters.js) picks them, the same way for the card on the Characters screen
function topSteps(n) {
  const M = metaRow() || {}, run = M.code_changed && !M.basic, out = nextSteps(rowsOf('c_checks') || [], openAll(), doneMap(), n);
  if (run) out.unshift({ run: true, sym: 'spark', upgrade: 'Analyse your new build', why: 'Your build code changed after the last analysis, so the steps below are for the old one.' });
  return out.slice(0, n);
}
// under a weak spot: which of the steps above deals with it, else the upgrade that helps most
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
  if (d.run) { const r = make('button', 'pg-btn up-run', 'Analyse'); r.type = 'button'; r.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(r); }
  else { const x = make('button', 'nj-donebtn'); x.type = 'button'; x.append(sy('ring0'), 'Done'); x.addEventListener('click', async () => { x.disabled = true; await setDone(d, true); SV_DRAWS.forEach((k) => dash.draw(k)); }); a.append(x); }
  b.append(a); card.append(p, b); card.classList.add('upq'); return card;
}
dash.draw('ov_steps', (box) => {
  box.replaceChildren();
  const R = (rowsOf('c_run') || [])[0], ups = rowsOf('c_upgrades');
  if (!ups || !R) { box.append(make('p', 'pg-note', dash.data('c_upgrades').status === 'error' ? 'The upgrade list did not load.' : 'Loading\u2026')); return; }
  const basic = !!guideA().basic, todo = openAll(), next = topSteps(3), h = make('h2', 'pg-h2', next.length === 1 ? 'Your next step' : next.length ? 'Your next ' + next.length + ' steps' : 'Your next steps'), nb = make('div', 'nj-pb'), top = make('div', 'ov-h'), list = make('div', 'nj-nextlist'), fn = focusNote(next.filter((d) => !d.sym));
  top.append(h); window.guideProg(top); box.append(top, nb); if (fn) nb.append(make('p', 'pg-note', fn));
  if (!next.length) nb.append(make('p', 'pg-note', basic ? 'The quick result found nothing urgent. The deep analysis finds and measures your upgrades.' : 'Nothing left on your list. Change your build in game, press Update code under More, and analyse again.'));
  nb.append(list);
  next.forEach((d, i) => {
    if (d.sym) { list.append(fixCard(d, i + 1)); return; }
    const c = window.quietCard(svCard(d, i + 1, svShow), d);
    if (d.helps && d.helps.length) { const l = c.querySelector('.upc-l:not(.sure-l)'), w = 'Your ' + (d.helps.length > 1 ? d.helps.slice(0, -1).join(', ') + ' and ' : '') + d.helps[d.helps.length - 1] + ' resistance ' + (d.helps.length > 1 ? 'are' : 'is') + ' under the cap, and this closes more of the gap than any other step.'; if (l) l.textContent = w; }
    list.append(c);
  });
  { const go = list.querySelector('.upc:first-child :is(.upc-link, .up-run)'); if (go) go.classList.add('up-go'); }   // the first step's button is the page's filled one
  if (todo.some((d) => !next.some((x) => Number(x.rank) === Number(d.rank)))) { const b = make('button', 'pg-btn up-morebtn', 'See all ' + todo.length + ' upgrades'); b.type = 'button'; b.addEventListener('click', () => selectTab('upgrades')); nb.append(b); }
});
// a failing check that neither the four words nor a step above already says. With only the quick result there are no four words, so all of them
function weakLeft() {
  const C = rowsOf('c_checks'); if (!C || !rowsOf('c_upgrades')) return [];
  const ord = { bad: 0, warn: 1 }, next = topSteps(3), said = standing() ? /resist|hit survived|^(strength|dexterity|intelligence)$|^spirit used/i : /$^/;
  return C.filter((c) => c.status in ord && !said.test(c.check) && !next.some((d) => d.fix && d.fix.check === c.check || /^empty gear/i.test(c.check) && /\bempty\b/i.test(d.upgrade))).sort((a, b) => ord[a.status] - ord[b.status]);
}
dash.draw('ov_weak', (box) => {
  box.replaceChildren(); const L = weakLeft(); box.hidden = !L.length; if (!L.length) return;
  const b = make('div', 'nj-pb'), next = topSteps(3), four = !!standing(); box.append(make('h2', 'pg-h2', four ? 'Also look at' : 'Weak spots'), b);
  L.slice(0, 4).forEach((c) => {
    const p = make('div', 'sv-fix'), h = make('div'), u = c.unit || '', val = (v) => (typeof v === 'number' ? fmtInt(v) : String(v)) + u, why = SV_WHY.find(([re]) => re.test(c.check));
    h.append(statSym(c.check) || sy('warn'), make('b', null, c.check));
    if (c.value != null && c.target != null) h.append(make('span', null, /spirit/i.test(c.check) && c.value > c.target ? 'your buffs need ' + val(c.value) + ', you have ' + val(c.target) : val(c.value) + ', aim for ' + val(c.target)));
    p.append(h, make('p', null, why ? why[1] : firstSentence(c.note || ''))); weakStep(p, c, next); b.append(p);
  });
  if (L.length > 4) b.append(make('p', 'pg-note', (L.length - 4) + ' more under Checks.'));
});
// the build's figures in one row. Energy shield, Runic Ward and mana only when there is enough to matter
dash.draw('ov_figs', (box) => {
  box.replaceChildren();
  const L = (rowsOf('c_live') || [])[0] || {}, R = (rowsOf('c_run') || [])[0]; if (!R) return;
  const basic = !!guideA().basic, n = (v) => typeof v === 'number' && v > 0;
  const put = (key, label, v, sub, tip) => { const c = make('div', 'ov-fig'), h = make('div', 'ov-fl'), b = make('div', 'ov-fn', v); h.append(key ? termBtn(key, label) : label); if (tip) b.title = tip; c.append(h, b); if (sub) c.append(make('p', null, sub)); box.append(c); return c; };
  const moved = (k) => { const v = L[k], w = L['was_' + k]; return n(v) && n(w) && v !== w ? (L.mode === 'estimate' ? '\u2248 ' : '') + signPct(pctChange(v, w)) + ' since the analysis' : ''; };   // you ticked something off or changed a setting
  const boss = basic ? null : L.dps || R.sus_dps, sheet = L.sheet || R.sheet_dps, ehp = L.ehp || R.ehp, life = R.life > 1 ? R.life : 0, pl = pools();   // a build on 1 life lives off its energy shield
  if (n(boss)) {
    const c = put('boss', 'Boss DPS', shortNum(boss), moved('dps'), fmtInt(boss)); if (n(sheet)) { const p = make('p'); p.append(termBtn('sheet', 'Sheet'), ' ' + shortNum(sheet)); c.append(p); }
    if (n(L.top) && L.top_vs >= 0.5) put('', 'After your plan', shortNum(L.top), signPct(L.top_vs) + ' boss DPS', fmtInt(L.top)).classList.add('ov-up');
  } else put('sheet', 'Sheet DPS', n(sheet) ? shortNum(sheet) : '\u2014', n(sheet) ? 'Path of Building\u2019s number' : 'Not in this build code', n(sheet) ? fmtInt(sheet) : '');
  if (n(ehp)) put('ehp', 'EHP', fmtInt(ehp), moved('ehp'));
  if (life) put('life', 'Life', fmtInt(life));
  if (pl) POOLS.filter(([k]) => pl[k] > (k === 'mana' ? 0 : 0.1 * (life + (pl.es || 0)))).forEach(([k, , label]) => put(k, label, fmtInt(pl[k]), poolSub(k, pl)));
  const S = rowsOf('c_skills'), max = maxSpirit(), rec = (S || []).reduce((s, x) => s + (x.spirit_rec || 0), 0), saved = (S || []).reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const use = rec || saved;   // what to run, or what you run when nothing was recommended
  if (use) put('spirit', 'Spirit', use + ' / ' + max, use > max ? (use - max) + ' too many' : rec && rec !== saved ? 'recommended; you run ' + saved : max > use ? (max - use) + ' spare' : 'all used');
});
// beside the name of each closed section: its answer in a few words. A section with nothing to say for this build is not there at all
const riskSaid = (d) => (rowsOf('c_checks') || []).some((c) => (c.status === 'warn' || c.status === 'bad') && (/^chaos resist/i.test(c.check) ? /chaos/i.test(d.title) : /hit survived/i.test(c.check) ? /slam|max hit/i.test(d.title) && new RegExp((/physical|fire|cold|lightning|chaos/i.exec(c.check) || ['physical'])[0].slice(0, 4), 'i').test(d.title) : false));
window.riskSaid = riskSaid;
const OV_META = {
  mapping: (D) => { const M = D.mapping; if (!M || !(M.parts || []).length) return null; const low = M.parts.find((p) => p.key === M.weakest); return typeof M.score === 'number' ? M.score + ' of 100' + (low && low.score < 80 ? ', ' + low.label.toLowerCase() + ' holds it back' : '') : ''; },
  waystones: (D) => { const W = D.waystones, n = W && Array.isArray(W.avoid) ? W.avoid.length : null; return n == null ? null : n ? n + (n === 1 ? ' modifier is' : ' modifiers are') + ' dangerous for you' : 'none are dangerous for you'; },
  breaks: () => (window.breakTop ? window.breakTop() : null),
  progress: () => { const h = historyOf(charDoc()).filter((p) => typeof p.sus_dps === 'number'), a = h[0], b = h[h.length - 1]; if (!h.length) return null; return h.length < 2 || !a.sus_dps ? 'one analysis so far' : 'boss DPS ' + signPct(pctChange(b.sus_dps, a.sus_dps)) + ' since ' + new Date(a.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); },
  checks: () => { const C = rowsOf('c_checks'); if (!C || !C.length) return null; const n = C.filter((c) => c.status === 'warn' || c.status === 'bad').length + (rowsOf('c_risks') || []).filter((d) => !riskSaid(d)).length; return n ? n + ' to look at' : 'all pass'; },
  boss: () => { const x = extraRow(), B = (x && x.bosses) || []; if (!B.length && !(x && x.sustainable)) return null; const b = B.find((y) => y.slam_target); return b ? (B.every((y) => y.meets) ? 'you survive' : 'you do not survive') + ' the ' + fmtInt(b.slam_target) + ' ' + (b.slam_type || '') + ' slam' : ''; },
  stats: () => { const r = (rowsOf('c_run') || [])[0], C = rowsOf('c_checks'); if (!r || !C) return null; const n = (v) => typeof v === 'number' && v > 0, L = [n(r.armour) && 'armour ' + fmtInt(r.armour), n(r.evasion) && 'evasion ' + fmtInt(r.evasion), n(r.es) && 'energy shield ' + fmtInt(r.es)].filter(Boolean); return L.join(', ') || 'attributes, resistances, speed'; },
  hits: () => { const r = rowsOf('c_defence'); if (!r || !r.length) return null; const m = r.reduce((a, b) => (b.max_map < a.max_map ? b : a)); return m.max_map > 0 ? m.type.toLowerCase() + ' kills you first, over ' + fmtInt(m.max_map) : ''; },
  uptime: (D) => { const U = (D.rotation && D.rotation.uptime) || []; return U.length ? U.length + (U.length === 1 ? ' buff or condition' : ' buffs and conditions') : null; },
  points: () => { const P = pointParts(); return P ? P.core.points + ' in the core' + (P.sets.length ? ', up to ' + P.big + ' in a weapon set' : '') : null; },
  carries: () => { const x = extraRow(); if (!x || !(x.contributions || []).length) return null; const L = x.contributions.filter((c) => c.kind === 'item').map((c) => String(c.label).split(':')[0]); return L.length ? L.slice(0, 2).join(', then ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : ''; }
};
// what is there at all is settled here and not in a drawing: a part that is hidden may not be drawn again when its data comes
function ovShow() {
  const A = guideA(), D = A.detail || {}, x = extraRow();
  document.querySelectorAll('.nj-log-meta[data-k]').forEach((el) => { const t = OV_META[el.dataset.k](D), s = el.closest('details'); if (el.textContent !== (t || '')) el.textContent = t || ''; if (s) s.hidden = t == null; });
  document.querySelectorAll('.ov-find').forEach((e) => { e.hidden = !(rowsOf('c_findings') || []).some((r) => r.kind === 'finding'); });
  document.querySelectorAll('.ov-runes').forEach((e) => { e.hidden = !(x && (x.runes || []).length); });
  document.querySelectorAll('#sec-weak').forEach((e) => { e.hidden = !weakLeft().length; });
  ['overview', 'skills', 'tree'].forEach(allMark);
}
// one press for someone who wants it all: every closed section of the page, and it stays that way in this browser
const ALL_KEY = (k) => 'open-all:' + k, allTab = (k) => document.querySelector(k === 'craft' ? '#view-craft' : '.nj-tab[data-tab="' + k + '"]');
const allSecs = (k) => { const t = allTab(k); return t ? Array.from(t.querySelectorAll('details.nj-log, details.nj-fold, details.nj-changes, details.chk-all, details.cr-f, #tri-why, details.nums')) : []; };
window.allOpen = (k) => { try { return localStorage.getItem(ALL_KEY(k)) === '1'; } catch (e) { return false; } };
function allMark(k) { document.querySelectorAll('.ov-all[data-all="' + k + '"]').forEach((b) => { const L = allSecs(k).filter((d) => d.matches('.nj-log, .cr-f') && !d.hidden), on = L.length > 0 && L.every((d) => d.open); b.textContent = on ? 'Close everything' : 'Open everything'; b.setAttribute('aria-pressed', String(on)); }); }
function allSet(k, on) { allSecs(k).forEach((d) => { d.open = on; }); allMark(k); }
function allWire(b) {
  const k = b.dataset.all; b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; allSet(k, on); try { if (on) localStorage.setItem(ALL_KEY(k), '1'); else localStorage.removeItem(ALL_KEY(k)); } catch (e) { /* no storage: it is only for now */ } });
  const t = allTab(k); if (t) t.addEventListener('toggle', () => allMark(k), true);
  if (window.allOpen(k)) allSet(k, true);
}
window.allWire = allWire;   // the crafting page is drawn later, and calls it for its own button
document.querySelectorAll('.ov-all[data-all]').forEach(allWire);   // Strats has its own (strats_maps.js)
window.ovShow = ovShow; dash.onData(ovShow); ovShow();
