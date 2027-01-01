// ===== The track record, where the advice is (29 Dec 2026): how earlier advice did, beside the plan and beside a crafting move, how an upgrade felt, and why the
// plan is not the one of last time. All of it is read from what track.py and moved.py wrote (analysis.track, detail.moved), and from the player's own taps =====
const RC_FEW = 5, RC_ROUGH = 10;   // our own choice: under five upgrades it is too few to judge, and a middle miss of more than 10% is worth a warning
const rcAll = () => { const a = guideA(); return a.basic ? [] : (Array.isArray(a.track) ? a.track : []).filter((t) => t && Array.isArray(t.took) && t.took.length); };
const rcDay = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const rcMiss = (said, got) => (said == null || got == null ? null : Math.abs((1 + got / 100) / (1 + said / 100) - 1) * 100);
const rcMid = (L) => { const v = L.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
/* What can be judged: every rare by itself (what that very piece gives, against what the plan said a fair one would), and whatever else was taken in one go
   when nothing else changed. n counts upgrades, not analyses. */
function rcSum() {
  const T = rcAll(), rare = [], rest = []; let n = 0;
  T.forEach((t) => { t.took.forEach((x) => { if (x.gave) rare.push({ x, d: rcMiss(x.dps, x.gave[0]), e: rcMiss(x.ehp, x.gave[1]) }); }); if (t.fair) { const r = t.rest || t; n += t.took.filter((x) => !x.own).length; rest.push({ d: rcMiss(r.said[0], r.got[0]), e: rcMiss(r.said[1], r.got[1]) }); } });
  const all = rest.concat(rare); return { T, rare, rest: n, n: n + rare.length, d: rcMid(all.map((x) => x.d)), e: rcMid(all.map((x) => x.e)) };
}
const rcNear = (S) => (S.d == null && S.e == null ? '' : S.d == null ? 'EHP landed within ' + fmtDec(S.e) + '% of what was promised' : 'Boss DPS landed within ' + fmtDec(S.d) + '% of what was promised' + (S.e != null ? ', EHP within ' + fmtDec(S.e) + '%' : ''));
const rcUps = (n) => n + (n === 1 ? ' upgrade' : ' upgrades');
function rcLine(S) {
  if (!S.T.length) return 'nothing to go by yet. Take a step and analyse again: this then says whether it gave what was promised.';
  if (!S.n) return 'nothing could be judged yet, as too much else changed at the same time. Analyse again after a step or two and it can.';
  const near = rcNear(S); if (S.n < RC_FEW) return rcUps(S.n) + ' checked so far' + (near ? '. ' + near : '') + '. Too few to judge by.';
  return rcUps(S.n) + ' checked' + (near ? '. ' + near : '') + (Math.max(S.d || 0, S.e || 0) > RC_ROUGH ? ', so read the gains as rough.' : '.');
}
// ----- How it felt: the player's own word on an upgrade, saved with the character. Path of Building against itself cannot say this, so it stands beside the figures and is in none of them
const FELT = [['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']], feltKey = (n) => gotKey({ upgrade: n }).slice(0, 120);
let feltLocal = null;   // shown at once, while the save is on its way
const feltMap = () => { if (feltLocal && feltLocal.key === charKey()) return feltLocal.m; const v = charSet().felt; return v && typeof v === 'object' ? v : {}; };
const feltOf = (n) => (feltMap()[feltKey(n)] || {}).v || '';
async function feltSet(n, v) {
  const m = Object.assign({}, feltMap()), k = feltKey(n); if (v) m[k] = { v, at: new Date().toISOString() }; else delete m[k];
  Object.keys(m).sort((a, b) => String(m[b].at).localeCompare(String(m[a].at))).slice(60).forEach((x) => { delete m[x]; });
  const mine = feltLocal = { key: charKey(), m }, draw = () => ['felt_ask', 'progress'].forEach((x) => { try { dash.draw(x); } catch (e) { /* not on this page */ } }); draw();
  try { await saveChar({ felt: Object.keys(m).length ? m : null }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
  if (feltLocal === mine) { feltLocal = null; draw(); }
}
function feltBtns(n) {
  const g = make('span', 'fl-b'), cur = feltOf(n); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'How ' + n + ' felt');
  FELT.forEach(([v, t]) => { const b = make('button', 'fl-o' + (cur === v ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', String(cur === v)); b.addEventListener('click', () => feltSet(n, cur === v ? '' : v)); g.append(b); });
  return g;
}
// asked once for each upgrade: the one ticked off last, else one the last analysis found in the build
function feltNext() {
  const D = doneMap(), up = (rowsOf('c_upgrades') || []).filter((d) => isDone(d)).sort((a, b) => String(D[doneKey(b)] || '').localeCompare(String(D[doneKey(a)] || ''))).map((d) => String(d.upgrade)), T = rcAll(), last = T.length ? T[T.length - 1].took.map((x) => String(x.n)) : [];
  return up.concat(last).find((n) => !feltOf(n)) || '';
}
dash.draw('felt_ask', (el) => {
  const n = guideA().basic ? '' : feltNext(); el.replaceChildren(); el.classList.toggle('nj-off', !n); if (!n) return;
  const p = make('p', 'fl-q'), x = make('button', 'co-lb', 'Skip'); p.append('Played some maps with ', make('b', null, clip(n, 70)), '? It feels:'); x.type = 'button'; x.setAttribute('aria-label', 'Skip ' + n); x.addEventListener('click', () => feltSet(n, 'skip')); el.append(p, feltBtns(n), x);
});
// '+5% DPS and +2% EHP', without the half that is nothing
const rcTwo = (L) => [[L[0], 'DPS'], [L[1], 'EHP']].filter(([v]) => v != null && Math.abs(v) >= 0.05).map(([v, w]) => signPct(v) + ' ' + w).join(' and ') || (L[0] == null && L[1] == null ? 'no figure' : 'no gain in the figures');
// ----- The whole record, in the Overview's Progress section
window.trackBox = (box) => {
  const a = guideA(); if (a.basic || !a.done_at) return;
  const S = rcSum(), el = make('div', 'nj-track'), two = rcTwo; el.id = 'track-rec';
  el.append(make('div', 'nj-sh', 'Was the advice right?'));
  const say = rcLine(S); el.append(make('p', S.n ? null : 'pg-note', say[0].toUpperCase() + say.slice(1))); if (!S.T.length) { box.append(el); return; }
  if (S.rare.length) { const R = S.rare.filter((r) => r.x.range), ok = R.filter((r) => [0, 1].every((i) => !r.x.range[i] || r.x.gave[i] == null || r.x.gave[i] >= Math.min(...r.x.range[i]) - 0.5)).length; el.append(make('p', 'pg-note', 'A rare you chose is judged by itself: what that very piece gives in the gear you wore before, beside what the plan said a fair one would.' + (R.length > 1 ? ' ' + ok + ' of ' + R.length + ' came out at or above the weakest one the plan tried.' : ''))); }
  S.T.slice(-5).reverse().forEach((t) => {
    const s = make('section', 'rc-e'), h = [rcDay(t.from), rcDay(t.at)].filter((x, i, A) => x && A.indexOf(x) === i).join(' to '), ul = make('ul', 'rc-l'), only = t.took.length === 1;
    s.append(make('h4', 'rc-h', h || 'Earlier'));
    t.took.forEach((x) => {
      const li = make('li'), m = make('div', 'rc-m'); m.append(make('b', null, x.n));
      if (x.gave) m.append(make('span', null, 'Yours gives ' + two(x.gave) + '. The plan said ' + two([x.dps, x.ehp]) + ' for a fair one' + (x.range && x.range[0] && x.range[1] ? ', from ' + two([x.range[0][0], x.range[1][0]]) + ' to ' + two([x.range[0][1], x.range[1][1]]) : '') + '.'));
      else m.append(make('span', null, 'Promised ' + two([x.dps, x.ehp]) + (only && t.fair ? ', got ' + two(t.got) : '') + '.' + (x.own ? ' Your own version, not measured by itself.' : '')));
      const f = feltBtns(x.n); f.prepend(make('span', 'fl-w', 'It feels')); li.append(m, f); ul.append(li);
    });
    s.append(ul);
    // a whole build that moved is not put to one upgrade's name when anything else changed with it
    const r = t.rest || t, L = [], judged = t.took.some((x) => x.gave), others = t.took.some((x) => !x.own);
    if (t.fair && !only) L.push((t.rest ? 'The others together' : 'Together') + ': promised ' + two(r.said) + ', got ' + two(r.got) + '.');
    if (!t.fair && (others || !judged)) L.push((judged ? 'The others are not counted' : 'Not counted') + ', as more changed with ' + (only ? 'it' : 'them') + ': ' + (t.why || 'other things') + '. The whole build moved ' + two(t.got) + '.');
    if (L.length) s.append(make('p', 'pg-note', L.join(' '))); el.append(s);
  });
  box.append(el);
};
// ----- Beside the plan on Upgrades: one line, and the way to the rest of it
dash.draw('adv_rec', (el) => {
  const a = guideA(); el.replaceChildren(); el.classList.toggle('nj-off', !!a.basic || !a.done_at); if (a.basic || !a.done_at) return;
  const S = rcSum(), p = make('p', 'rc-p'); if (!S.n) { el.classList.add('nj-off'); return; }   // nothing judged yet is nothing to say here: Progress has it
  p.append(make('b', null, 'Track record: '), rcLine(S));
  if (S.T.length) { const b = make('button', 'co-lb', 'See each one'); b.type = 'button'; b.addEventListener('click', rcGo); p.append(' ', b); } el.append(p);
});
function rcGo() {
  selectTab('overview'); const s = document.getElementById('sec-progress'); if (s) { s.hidden = false; s.open = true; }
  setTimeout(() => { const t = document.getElementById('track-rec') || s; if (t) t.scrollIntoView({ block: 'start' }); }, 120);
}
// ----- Why the plan is not the one of last time (detail.moved)
const mvOf = () => { const a = guideA(), m = (a.detail || {}).moved; return a.basic || !m || typeof m !== 'object' ? null : m; };
const mvUp = (r) => (rowsOf('c_upgrades') || []).find((d) => Number(d.rank) === Number(r));
// every step of that plan, measured again on this build (detail.moved.old, from again.py): the groups it is shown in, the ones to know about first
const OLD_G = [['Dropped', (x) => x.state === 'gone'], ['Still good, but not in this plan', (x) => x.state === 'good' && !x.step], ['Still good, and still a step', (x) => x.state === 'good' && x.step], ['Done', (x) => x.state === 'done'], ['Not measured again', (x) => x.state === 'unknown']];
const oldFig = (v) => Array.isArray(v) && v.some((x) => x != null && Math.abs(x) >= 0.05);
/** 'Gave +5% DPS, gives +0.4% DPS now.', then why. What a step gives in neither figure (movement speed) is left to the words. */
function oldSay(x) {
  const was = oldFig(x.was), now = oldFig(x.now), a = was ? rcTwo(x.was) : '', b = rcTwo(x.now || [0, 0]);
  const f = x.state === 'done' ? (was ? 'Gave ' + a + '.' : '') : !x.now || !was && !now ? '' : a === b ? 'Gives ' + b + ', as it did then.' : was ? (x.rough ? 'Gave ' + a + ' on top of the steps before it, and gives ' + b + ' by itself now.' : 'Gave ' + a + ', gives ' + b + ' now.') : 'Gives ' + b + ' now.';
  return [f, x.why || ''].filter(Boolean).join(' ');
}
function oldCount(old) { const n = (f) => old.filter(f).length, d = n((x) => x.state === 'done'), g = n((x) => x.state === 'good'), o = n((x) => x.state === 'gone'); return [d ? d + ' done' : '', g ? g + ' still good' : '', o ? o + ' dropped' : ''].filter(Boolean).join(', '); }
dash.draw('up_moved', (el) => {
  const M = mvOf(), was = el.querySelector('details'), open = !!was && was.open, L = (k) => (M && Array.isArray(M[k]) ? M[k] : []); el.replaceChildren(); el.classList.toggle('nj-off', !M); if (!M) return;
  const day = rcDay(M.at), n = L('new').length + L('back').length, o = L('out').length, r = L('order').length, old = L('old');
  if (!old.length && !n && !o && !r) { el.append(make('p', 'rc-p', 'The plan holds the same steps as last time' + (day ? ' (' + day + ')' : '') + (M.took ? ', less what you took.' : '.'))); return; }
  const f = make('details', 'mv-d'), sm = make('summary', null, (old.length ? 'What became of the last plan' : 'Why the plan changed') + (day ? old.length ? ' (' + day + ')' : ' since ' + day : '')); f.open = open;
  sm.append(make('span', 'mv-n', [old.length ? oldCount(old) : '', n ? n + ' new' : '', o && !old.length ? o + ' gone' : '', r ? r + ' moved' : ''].filter(Boolean).join(', '))); f.append(sm);
  const c = make('div', 'mv-c'); L('causes').forEach((x) => c.append(make('p', null, x.t)));
  if (!L('causes').length && !M.unknown) c.append(make('p', null, 'Your build, the data and the app\u2019s rules are the same as then.'));
  if (M.unknown) c.append(make('p', null, 'The last analysis kept no note of its data and rules. From this one on they are compared too.'));
  if (old.some((x) => x.now)) c.append(make('p', null, 'Each step of that plan was measured again on this build, by itself.'));
  if (M.took && !old.length) c.append(make('p', null, 'You took ' + rcUps(M.took) + ' from the last plan.' )); f.append(c);
  const list = (t, rows, word) => { if (!rows.length) return; const ul = make('ul', 'mv-l'); f.append(make('h4', 'rc-h', t), ul); rows.forEach((x) => { const li = make('li'), d = x.rank ? mvUp(x.rank) : null; if (d) { const b = make('button', 'co-lb', x.n); b.type = 'button'; b.addEventListener('click', () => goStep(d)); li.append(b); } else li.append(make('b', null, x.n)); li.append(make('span', null, word(x))); ul.append(li); }); };
  OLD_G.forEach(([t, is]) => list(t, old.filter(is), oldSay));
  list('New steps', L('new').concat(L('back')), (x) => (L('back').includes(x) ? 'It was only an idea before. ' : '') + x.why);
  if (!old.length) list('No longer steps', L('out'), (x) => (x.rank ? 'Still an idea. ' : '') + x.why);
  list('Moved', L('order'), (x) => Math.abs(x.by) + ' places ' + (x.by > 0 ? 'earlier' : 'later') + '.'); el.append(f);
});
/** The same in the fold of one card: '' when it did not move. */
function movedLine(d) {
  const M = mvOf(); if (!M) return ''; const at = (k) => (Array.isArray(M[k]) ? M[k] : []).find((x) => x.rank != null && Number(x.rank) === Number(d.rank)), day = rcDay(M.at), n = at('new'), b = at('back'), o = at('out');
  return n ? 'New since ' + (day || 'last time') + '. ' + n.why : b ? 'Only an idea ' + (day ? 'on ' + day : 'last time') + ', a step now. ' + b.why : o ? 'A step ' + (day ? 'on ' + day : 'last time') + ', not any more. ' + o.why : '';
}
// ----- Crafting: how the odds did, by kind of orb. H: the steps recorded in this browser, {p, h, at, k: kind of orb, r: the engine's rules}
const RC_KIND = { exalt: 'Exalted Orbs', chaos: 'Chaos Orbs', augment: 'Orbs of Augmentation', regal: 'Regal Orbs', transmute: 'Orbs of Transmutation', reveal: 'reveals', desecration_bone: 'bones', annul: 'Orbs of Annulment', forgemark: 'Forgemarks', forge_up: 'Forgemarks' };
const rcTally = (H) => { const n = H.length, exp = H.reduce((s, x) => s + x.p, 0), got = H.reduce((s, x) => s + x.h, 0), sd = Math.sqrt(H.reduce((s, x) => s + x.p * (1 - x.p), 0)) || 1; return { n, exp, got, z: (got - exp) / sd, few: n < 20 || exp < 3 || n - exp < 3 }; };
const rcOdds = (t, lim) => (t.few ? 'Too few to judge yet.' : Math.abs(t.z) < 1.5 ? 'In line with the odds.' : Math.abs(t.z) < lim ? (t.z < 0 ? 'Unlucky' : 'Lucky') + ' so far, but luck can still explain it.' : t.z < 0 ? 'Fewer than luck explains, so treat the odds as too kind.' : 'More than luck explains, so the odds may be too harsh.');
const rcHits = (t) => t.got + ' landed, ' + t.exp.toFixed(1) + ' expected';
// under the move to do now: that kind of orb alone. Its own bar is higher (2.6), as with eight kinds one of them is always the unluckiest
window.craftRecLine = (H, k) => {
  const w = RC_KIND[k]; if (!w) return ''; const t = rcTally(H.filter((x) => RC_KIND[x.k] === w));
  return t.n ? t.n + ' ' + (t.n === 1 ? w.replace(/^Orbs/, 'Orb').replace(/s$/, '') : w) + ' recorded: ' + rcHits(t) + '. ' + rcOdds(t, 2.6) : '';   // none yet is said once, under How this was judged
};
window.craftRecord = (H, rules) => {
  const t = rcTally(H), by = {}, old = H.filter((x) => x.r !== rules).length; H.forEach((x) => { const w = RC_KIND[x.k] || (x.k ? 'other steps' : 'steps from before the kind was kept'); (by[w] = by[w] || []).push(x); });
  const K = Object.keys(by).map((w) => [w, rcTally(by[w])]).sort((a, b) => b[1].n - a[1].n), weak = K.filter(([, x]) => !x.few && Math.abs(x.z) >= 2.6).sort((a, b) => Math.abs(b[1].z) - Math.abs(a[1].z))[0];
  return '<li><b>Track record, odds:</b> ' + (t.n ? t.n + (t.n === 1 ? ' step' : ' steps') + ' recorded: ' + rcHits(t) + '. ' + rcOdds(t, 2) + (old ? ' ' + (old === t.n ? (t.n === 1 ? 'It is' : 'All are') : old + (old === 1 ? ' is' : ' are')) + ' from an earlier version of the odds.' : '') : 'none yet. Copy the item in game after each orb, or use Step by step here.') + '</li>'
    + (K.length > 1 || K.length && H[0].k ? '<li><b>By kind:</b> ' + K.map(([w, x]) => w + ' ' + x.got + ' of ' + x.n + ' (' + x.exp.toFixed(1) + ' expected)').join(', ') + '.' + (weak ? ' The weak spot is ' + weak[0] + ': ' + (weak[1].z < 0 ? 'fewer land than the odds say.' : 'more land than the odds say.') : '') + '</li>' : '');
};
['progress', 'adv_rec', 'up_moved', 'felt_ask'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });   // main.js drew the progress box before this was here
// ----- The box over the game, in few words (boxFacts and nextMove in craft_app.js, which has no room left)
/** What a step does. What its name or its odds already say goes. */
window.craftShort = (t) => [[/^Adds one hidden mod\. One per item\.$/, ''], [/^Adds Adds /, 'Adds '], [/, guaranteed\.( The item turns rare\.)?$/, '.'], [/^You want one of these:$/, ''], [/ Once per item\./, '']].reduce((x, [a, b]) => x.replace(a, b), t);
/** A mod's name as players say it: Fire Res, Flat Physical Damage. */
const glMod = (name) => { const n = name.replace(/^\d+% /, '').replace(/^\+?#(?!%) ?to (maximum )?(?=Armour|Evasion|Energy Shield|Runic Ward|Ward)/, 'Flat ').replace(/#%? ?(to )?/g, '').replace(/\+ \+/g, '+ ').replace(/^Adds /, 'Flat ').replace(/^(maximum|increased) /, '').replace(/\bResistances?\b/g, 'Res').replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase()); return n.length > 34 ? n.slice(0, 32).trim() + '\u2026' : n; };
/** What a plan for any mod buyers want is after: the best one it can land, at the best tier its item level allows. The odds are for all of them, so "or similar" when there are more. L: as from goodOdds, best first. */
window.craftBest = (L, name) => {
  const can = L.some((x) => x.p) ? L.filter((x) => x.p) : L, m = (can[0] || {}).m; if (!m) return 'a mod buyers want';
  return glMod(name(m.fam)) + ' T' + (can.length > 1 ? m.top + ' or similar' : m.tier + (m.tier > m.top ? ' or better' : ''));
};
/** The item at a glance: how good its base is, its level, a weapon's DPS, the room left (open: prefixes and suffixes), and its good mods with their tier. */
window.craftGlance = ({ ilvl, b, W, open, good }) => {
  const L = [], n = (k, w) => (k > 0 ? k + ' ' + w + (k > 1 ? 'es' : '') : ''), o = open ? [n(open[0], 'prefix'), n(open[1], 'suffix')].filter(Boolean) : [];
  if (ilvl) L.push('Item level ' + ilvl);
  if (W) L.push(Math.round(W.p + W.e) + ' DPS, ' + Math.min(100, Math.round(100 * W.share)) + '% of the best');
  if (open) L.push(o.length ? o.join(', ') + ' open' : 'Full');
  const G = good.slice().sort((x, y) => x[1] - y[1]).map(([name, t]) => glMod(name) + ' T' + t);
  const P = b ? [b.tier && { text: b.low ? 'Low base' : 'Tier ' + b.tier + ' base', tone: b.tier === 1 ? 'good' : b.low ? 'warn' : '' }, b.slow && { text: 'Less in demand', tone: '' }].filter(Boolean) : [];   // as on the page (basePills)
  return { pills: P, best: b && b.low && b.better.length ? 'Best: ' + b.better[0] : '', facts: L, good: G.length > 4 ? G.slice(0, 3).concat(G.length - 3 + ' more') : G };
};
/** Your crafts on the crafting page (renderCrafts in craft_app.js, which has no room left): what they cost against what the plans expected, and a row for each. */
window.craftLog = (L, o) => {
  const { esc, money, divTxt, sgn, div } = o;
  const E = L.filter(c => c.done && c.exp > 0), a = E.reduce((s, c) => s + c.spent, 0), b = E.reduce((s, c) => s + c.exp, 0), k = b ? a / b : 1, sold = L.filter(c => c.sold > 0), got = sold.reduce((s, c) => s + c.sold * div, 0), cost = sold.reduce((s, c) => s + c.spent + (c.start || 0), 0);
  const sum = `${L.length} craft${L.length === 1 ? '' : 's'}, ${money(L.reduce((s, c) => s + c.spent, 0))} of currency.${E.length ? ` The ${E.length} finished cost ${money(a)}; the plans expected ${money(b)}. ${E.length < 5 ? 'Too few to judge yet.' : k > 1.5 ? 'Dearer than planned by more than luck usually explains, so treat the costs as too kind.' : k < 0.67 ? 'Cheaper than planned so far.' : 'In line with the plans.'}` : ''}${sold.length ? ` ${sold.length} sold for ${money(got)}: <b class="num ${got >= cost ? 'good-t' : 'bad-t'}">${sgn(got - cost)}</b> after currency and what the items were worth at the start.` : ''}`;
  return `<p class="note">${sum}</p>` + L.slice(0, o.n).map(c => `<div class="cl-row"><div class="d-main"><b>${esc(c.name)}</b><p class="note">${esc(c.goal)}</p><p class="note">${c.done ? 'Finished' : o.state(c.id)} after ${c.steps} step${c.steps === 1 ? '' : 's'}${c.items > 1 ? ', ' + c.items + ' items' : ''} · spent <span class="num">${money(c.spent)}</span>${c.exp > 0 ? ` (plan: about ${money(c.exp)})` : ''}${c.note ? ' · ' + esc(c.note) : ''}</p></div>${c.sold > 0 ? `<span class="shop-pay"><small>Sold</small><b class="num">${divTxt(c.sold)}</b></span>` : `<input type="text" class="cl-in" data-clin="${esc(c.id)}" autocomplete="off" placeholder="Sold for" aria-label="What ${esc(c.name)} sold for"><button class="btn small" type="button" data-clsold="${esc(c.id)}">Sold</button>`}<button class="btn small quiet" type="button" data-cldel="${esc(c.id)}" aria-label="Remove ${esc(c.name)} from the log">\u2715</button></div>`).join('') + o.more(L.length - o.n);
};
