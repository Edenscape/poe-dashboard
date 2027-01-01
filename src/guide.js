/* ===================== guide.js: the guidance around the advice (29 Dec 2026) =====================
   Three things, all worked out on the page from what an analysis already wrote, so no build has to be analysed again:
   - how sure each suggestion is, and what makes one unsure (sureOf); more.js puts the unsure ones below the others
   - how to do it in game, step by step, in the fold of each card (howTo)
   - where the build stands and whether the plan followed fits it (coach)
   main.js and pics.js cannot see this file's names on the live dashboard: what they call is on window. */

// ----- How sure
const guideA = () => (whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {});
// how many top players of this build have it: from the comparison, else from the sentence the analysis wrote
function topShare(d) {
  const T = ((guideA().detail || {}).top_players || {}).list || [], t = T.find((x) => x.rank != null && Number(x.rank) === Number(d.rank)), m = /(\d+)% of (?:the level|top players)|Top players agree: (\d+)%/.exec(d.why || '');
  return t ? t.pct : m ? +(m[1] || m[2]) : null;
}
function sureOf(d) {
  const no = [], no2 = [], yes = [], pct = topShare(d), basic = !!guideA().basic;
  if (basic) return { n: 0, word: 'A rule', no: ['A rule of thumb, not measured. The deep analysis measures it on your build.'], yes: [] };
  if (d.clash) no.push(d.clash === 'pob' ? 'Top players take it, but it gains next to nothing here in Path of Building.' : 'It gains in Path of Building, but few top players take it.');
  if (d.unsure) no.push(d.unsure);   // from the analysis, or read from its text for an older one (doubtOf in core.js)
  { const sh = shortOf(d); if (sh) no2.push('The gain only counts once you have covered what it leaves you short of: ' + sh + '.'); }
  const seen = /PoB-measured|measured in path of building/i.test(d.confidence || '');
  if (!seen && !no.length) no.push('Not measured in Path of Building.');
  if (seen) yes.push(/stacked in plan order/.test(d.confidence) || d.ord ? 'Measured on your build in Path of Building, on top of the steps before it.' : 'Measured on your build in Path of Building.');
  if (d.alone) no2.push('Only Path of Building backs it: nobody has read the trees of this league\u2019s top players of this build yet.');
  if (pct != null && pct >= 35) yes.push(pct + '% of top players of this build use it.');
  return no.length ? { n: 1, word: 'Unsure', no: no.concat(no2), yes } : pct != null && pct >= 50 && !shortOf(d) ? { n: 3, word: 'Very sure', no, yes } : { n: 2, word: 'Sure', no: no2, yes };
}
function sureTag(d) {
  const s = sureOf(d), t = make('span', 'gt sure sure-' + s.n), p = make('span', 'sure-p'); if (!s.n) return null;
  p.setAttribute('aria-hidden', 'true'); for (let i = 1; i < 4; i++) p.append(make('i', i <= s.n ? 'on' : '')); t.append(p, s.word); t.title = s.no.concat(s.yes).join(' '); return t;
}
// ----- The one reason on the card. The analysis's own first sentence is sometimes about the method; what it does for the player comes first here.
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

// ----- Why an idea that gains more than a step of the plan is still not in it: the first question a good number beside the plan raises. Only what the
// analysis wrote or the plan itself shows; '' when neither says
const shortOf = (d) => { const m = /On its own it leaves you (.+?) short, so|On its own it leaves you short of (.+?), so/.exec(d.tradeoff || ''); return m ? (m[1] || m[2]) : ''; };
function whyNot(d, P, R) {
  if (!P || apart(d) || d.cost === 'Done' || d.cost === 'Keep' || P.steps.some((s) => Number(s.rank) === Number(d.rank))) return '';
  const up = String(d.upgrade || ''), sh = shortOf(d), lv = /(\d+) points? from levelling \(([^)]+)\)/.exec(d.pay || ''), row = (s) => R.find((x) => Number(x.rank) === Number(s.rank)), steps = P.steps.map(row).filter(Boolean), nm = (x) => String(x.upgrade).replace(/ \(\d+ points?\)$/, '');
  if (/already corrupted/.test(up)) return 'it only helps on the day you replace that piece.';
  if (sh) return 'on its own it leaves you ' + (/^\d/.test(sh) ? sh + ' short.' : 'short of ' + sh + '.');
  const L = (P.lost || []).find((x) => Number(x.rank) === Number(d.rank)); if (L) return 'on top of its other steps it costs more than it gives (' + [L.dps ? signPct(L.dps) + ' DPS' : '', L.ehp ? signPct(L.ehp) + ' EHP' : ''].filter(Boolean).join(', ') + ').';
  if (lv) return 'it waits for ' + lv[1] + (lv[1] === '1' ? ' point' : ' points') + ' from levelling (' + lv[2] + ').';
  const dr = (d.nodes && d.nodes.drop) || [], rival = dr.length && steps.find((x) => x.nodes && (x.nodes.drop || []).some((n) => dr.includes(n))); if (rival) return 'it is paid for with the same passives as ' + nm(rival) + '.';
  const same = d.slot && !/^(passives|skill gems|jewel)$/i.test(d.slot) && steps.find((x) => x.slot === d.slot); if (same) return /^Cheaper: /.test(up) ? 'it is the cheaper version of a step that is.' : 'the plan already has another change for your ' + String(d.slot).toLowerCase() + '.';
  if (P.id === 'dps' && !(d.gain_map > 0.4) && d.gain_ehp > 0) return 'it adds EHP, and you follow Damage.';
  if (P.id === 'ehp' && !(d.gain_ehp > 0.4) && d.gain_map > 0) return 'it adds damage, and you follow Survival.';
  return '';
}

// ----- How to do it in game
const listNames = (t) => { const m = new Map(); String(t).split(/,\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return Array.from(m, ([k, n]) => k + (n > 1 ? ' \u00d7' + n : '')).join(', '); };
function howTo(d) {
  const up = String(d.upgrade || ''), out = shortOf(d) && !/already corrupted/.test(d.upgrade) ? ['First cover what it leaves you short of: ' + shortOf(d) + '. A line on your next piece of gear, or a rune, does it.'] : [], swap = /^(.+?) in place of (.+?)(?: \(.*)?$/.exec(up), slot = String(d.slot || '').toLowerCase(), pay = d.pay || (d.cost === 'Points' ? pointsSource(d) : '') || '', set = /weapon set (\d)/.exec(up), code = 'Back here, press Update code under More so the next advice knows about it.';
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
  if (noTrade() && /^(Gear|Cheap)$/.test(d.cost) && /^(ring|amulet|belt|boots|gloves|helmet|body|weapon|shield|quiver|focus)/.test(slot)) {   // finds and crafts it: no search to open
    const want = up.replace(/^Cheaper: /, '').replace(/^.*? with /, ''), it = slot.replace(/ \d$/, '');
    out.push('Pick up every ' + (it === 'weapon' ? 'weapon of your type' : it) + ' that drops in your maps, and look for ' + want + ' first.', 'Got one with room on it? Open Crafting and paste it, choose I\u2019ll use it, and set that line as a mod you want. It gives you one move at a time.', 'Nothing yet? In Crafting, start from a goal for the same kind of item: it says which white base to keep and what to use on it.');
    out.push('Before you swap, paste the new one under Check an item. Fire, cold and lightning resistance have to stay at 75% with it on.', code); return out;
  }
  if (safeTradeUrl(d.link1_url)) {
    const lose = /You lose: ([^.]+?)\.(?:\s|$)/.exec(d.tradeoff || '');
    out.push('Open the trade search on this step. It lists what helps your build most' + (noTrade() ? '' : ', inside your budget') + '.');
    out.push('Before you pay, hover it in the seller\u2019s shop, press Ctrl+C and paste it under Check an item. It says whether it beats yours. Fire, cold and lightning resistance have to stay at 75% with it on' + (lose && /resist/i.test(lose[1]) ? ': yours gives ' + lose[1].split(';').map((x) => x.trim()).filter((x) => /resist/i.test(x)).join(' and ') : '') + '.');
    if (/random/.test(d.tradeoff || '') && /jewel/.test(slot)) out.push('Its lines are random. Buy only one that has the lines named above.');
    out.push(safeTradeUrl(d.link2_url) ? 'Nothing you can afford? Use the looser search, or leave this step and do the next.' : 'Nothing you can afford? Leave this step and do the next.');
    out.push(code); return out;
  }
  return out;
}
// how to do it and how sure it is, side by side, put before `first` in a fold
function guideFold(d, s, H, more, first) {
  const two = make('div', 'how2'); if (H.length) { const b = make('div', 'how'), ol = make('ol'); b.append(make('b', 'how-h', 'How to do it')); H.forEach((x) => ol.append(make('li', null, x))); b.append(ol); two.append(b); }
  if (s.n) { const b = make('div', 'how how-s'); b.append(make('b', 'how-h', 'How sure is this?')); const ul = make('ul'); s.yes.forEach((x) => { const li = make('li'); li.append(sy('ok'), x); ul.append(li); }); s.no.forEach((x) => { const li = make('li', 'no'); li.append(sy('warn'), x); ul.append(li); });
    const c = /^(Gear|Cheap|Gems)$/.test(d.cost) ? /Price[^.]*:.*$/.exec(evidenceOf(d) || '') : null; if (c) { const li = make('li', 'inf'); li.append(sy('coin'), c[0] + '.'); ul.append(li); }
    b.append(ul); two.append(b); }
  if (two.children.length) more.insertBefore(two, first);
}
// a gear step is measured with whole items that could turn up: what the least and the best of them give, beside the row's own figure for a fair one
const RANGE_W = { cheap: 'a cheap one', fair: 'a fair one', good: 'a strong one' };
function rangeLine(d) {
  const R = d.range; if (!R || !R.dps || !R.ehp || d.gain_map == null && d.gain_ehp == null) return null;
  const at = (v, x) => ((1 + (v || 0) / 100) * x - 1) * 100, end = (i) => [[d.gain_map, R.dps[i], 'DPS'], [d.gain_ehp, R.ehp[i], 'EHP']].filter((t) => t[0] != null).map(([v, x, w]) => [Math.round(at(v, x) * 10) / 10, w]);
  const say = (L) => L.filter(([v]) => Math.abs(v) >= 0.05).map(([v, w]) => signPct(v) + ' ' + w).join(', ') || 'no change', a = say(end(0)), b = say(end(1));
  return a !== b ? make('p', 'pg-note rng-l', 'Depends on the item: ' + a + ' for ' + RANGE_W[R.from] + ', ' + b + ' for ' + RANGE_W[R.to] + '.') : null;
}
// ----- Rough prices of a gear step (1 Jan 2027). Rares have no price list, so this is the crafting page's own estimate (crWorth in craft_app.js) for the pieces the step was
// measured with, always as a range. It is only shown: costOf does not know it, so it orders nothing and leaves nothing out
/** the pieces the row speaks of, {grade: [line]}, from the words whole_words in autoplan.py writes; those that gain nothing are left out */
function piecesOf(d) {
  const t = String(d.detail || ''), m = /^Measured as a whole new item in place of yours: (.+?)\. That one gives /.exec(t), W = { Cheap: 'cheap', Fair: 'fair', Strong: 'good' }, P = {}; if (!m) return null;
  const cut = (s) => s.split(/, (?!Evasion|Energy Shield|Cold |Lightning |Chaos |and )/); t.replace(/ A (cheap|fair|strong) one \((.+?)\) gives /g, (_, g, l) => { P[W[g[0].toUpperCase() + g.slice(1)]] = cut(l); });
  const main = /^Cheaper: /.test(d.upgrade) ? 'cheap' : /only a strong one beats/.test(d.why || '') ? 'good' : /^Even a cheap one beats yours\./.test(d.why || '') ? 'cheap' : 'fair', L = ['cheap', 'fair', 'good'], R = d.range || {}, a = R.from ? L.indexOf(R.from) : L.indexOf(main), b = R.to ? L.indexOf(R.to) : a;
  P[main] = cut(m[1]); return { main, by: L.filter((g, i) => P[g] && (g === main || (i >= a && i <= b))).map((g) => [g, P[g]]) };
}
/** [divines, low, high] as words: '1 to 6 div', '12 c to 2 div'. Under 10 chaos the low end says nothing */
const roughTxt = ([v, a, b]) => (v > 300 ? 'over 150 div' : / c$/.test(b) && parseFloat(b) <= 10 ? 'under 10 c' : a === b ? 'about ' + a : (a.split(' ')[1] === b.split(' ')[1] ? a.split(' ')[0] : a) + ' to ' + b), ROUGH = new Map(), roughKey = (d) => charKey() + '|' + d.upgrade + '|' + d.detail;
async function roughOf(d) {
  if (noTrade() || !isGearRow(d) || DONE_COST[d.cost] || !window.crWorth) return null; const P = piecesOf(d); if (!P) return null;
  const k = roughKey(d), base = await slotBase(d.slot); if (!base) return null; const L = []; for (const [g, lines] of P.by) { const r = await window.crWorth(base, lines); if (r) L.push([g, r]); }
  const main = (L.find(([g]) => g === P.main) || [])[1]; if (!main) return null; const out = { main: roughTxt(main), low: main[0] / 2, grade: P.main, L }; ROUGH.set(k, out); return out;
}
window.roughTold = (d) => (ROUGH.get(roughKey(d)) || {}).main || '';   // for the Ask box, once a card has worked it out
/** for a row of a list: put(words) at once when it is known, and again when it comes out otherwise */
window.roughPut = (d, put) => { const c = costOf(d); if (!c || c.real || c.find || !isGearRow(d)) return; const a = window.roughTold(d); if (a) put(a); roughOf(d).then((R) => { if (R && R.main !== a) put(R.main); }, () => {}); };
/** the whole of it, for the fold; '' when it would only repeat the card */
function roughLine(d, R) {
  const c = costOf(d), cap = c && !c.real && c.div, ch = R.L.find(([g]) => g === 'cheap'), fits = R.grade !== 'cheap' && ch && ch[1][0] / 2 <= cap; if (R.L.length < 2 && !(cap && R.low > cap)) return '';
  return 'Rough price' + (R.L.length > 1 ? 's, estimates and not listings: ' : ', an estimate and not a listing: ') + (new Set(R.L.map(([, r]) => roughTxt(r))).size > 1 || R.L.length < 2 ? R.L.map(([g, r]) => roughTxt(r) + ' for ' + RANGE_W[g]).join(', ') : R.main + ' for any of them') + '.' + (cap && R.low > cap ? ' The search stops at ' + fmtDiv(cap) + ' div, so ' + RANGE_W[R.grade] + ' may not be in it' + (fits ? ': look for a cheap one first.' : '.') : '');
}
async function roughDraw(d, card) {
  const put = (R) => {
    const c = costOf(d), t = card.querySelector('.gts .gt-cost'); if (!c || c.real || c.find || !R) return;   // a price typed or listed says more
    if (t) { t.childNodes.forEach((n) => { if (n.nodeType === 3) n.textContent = 'Estimate ' + R.main; }); t.title = 'A rough guess for ' + RANGE_W[R.grade] + ', by how wanted its lines are and how high they roll. Not a listing.' + (c.div ? ' The search stops at ' + fmtDiv(c.div) + ' div.' : ''); }
    const more = card.querySelector('.upc-more'), say = roughLine(d, R); if (!more || !say) return; let p = more.querySelector('.rough-l'); if (!p) { p = make('p', 'pg-note rough-l'); (more.querySelector('.rng-l') || more.children[0]).after(p); } p.textContent = say;
  };
  await null; put(ROUGH.get(roughKey(d))); try { put(await roughOf(d)); } catch (e) { /* no mod data: the row stays as it was */ }
}
// where the build stands after a step of the plan and every step before it. Not beside a gain measured another way (sorted by a gain, or a passive of another plan)
function runLine(d) {
  const p = planPicked(planUnit()); if (!p || upGoal() || !(d.ord < 1000) || (isTreeUp(d) && passGoal() !== p.id)) return '';
  const r = (rowsOf('c_ladder') || []).find((x) => x.rank != null && Number(x.rank) === Number(d.rank)); if (!r || !r.dps_map) return '';
  return 'With this and every step before it: about ' + shortNum(r.dps_map) + ' boss DPS' + (r.ehp ? ' and ' + fmtInt(r.ehp) + ' EHP' : '') + '.';
}
// pics.js calls this for every upgrade card, before the fold goes in. A card's fold opens with what to do, then the reasons
window.guideCard = (d, card, gains, more) => {
  const s = sureOf(d), t = sureTag(d), no = guideA().basic ? '' : whyNot(d, planPicked(planUnit()), rowsOf('c_upgrades') || []); if (t) gains.append(t);
  const rg = rangeLine(d); if (rg) { const at = card.querySelector('.gts'); if (at) at.after(rg); }
  if (isGearRow(d)) roughDraw(d, card);
  if (no) { const x = make('p', 'upc-l sure-l not-l'); x.append(make('b', null, 'Not in your plan: '), no); const at = card.querySelector('.upc-l'); if (at) at.before(x); }
  const l = card.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = whyLine(d); if (l && w) { l.textContent = w; if (d.why && firstSentence(d.why) === String(d.why).trim()) { const p = make('p'); p.append(make('b', null, 'Why: '), d.why); more.append(p); } }
  const H = howTo(d); guideFold(d, s, H, more, more.children[1] || null); { const t = runLine(d); if (t) more.append(make('p', 'pg-note', t)); const v = movedLine(d); if (v) more.append(make('p', 'pg-note', v)); }
  // the analysis's notes on its own searches and rows mean nothing on a card, and less to someone who does not trade
  more.querySelectorAll('p').forEach((p) => p.childNodes.forEach((t) => { if (t.nodeType === 3) { const v = t.textContent.replace(/ ?The weighted search for this slot is on row \d+\./, '').replace(noTrade() ? /( ?The first search weighs [^.]*\.| ?Budget share [^.]*\.)/g : /$^/, ''); if (v !== t.textContent) t.textContent = v; } }));
  const sm = more.querySelector('summary'); if (sm && H.length) sm.replaceChildren(sy('why'), 'How and why');
};

// ----- Where the build stands: four words a new player can act on, with the figures behind them, and whether the plan followed fits
const LANE = { good: ['Strong', 'ok'], mid: ['Fair', 'scales'], low: ['Weak', 'warn'], none: ['', 'info'] };
function standing() {
  const A = guideA(), D = A.detail; if (!D || A.basic) return null;
  const C = rowsOf('c_checks') || [], parts = ((D.mapping || {}).parts || []), part = (k) => parts.find((p) => p.key === k), boss = focusKey() === 'boss', by = (v) => (v == null ? 'none' : v >= 75 ? 'good' : v >= 55 ? 'mid' : 'low'), L = [];
  const el = C.filter((c) => /^(fire|cold|lightning) resist/i.test(c.check) && typeof c.value === 'number'), un = el.filter((c) => c.value < (c.target || 75)), ch = C.find((c) => /^chaos resist/i.test(c.check) && typeof c.value === 'number'), hit = C.find((c) => /hit survived/i.test(c.check) && typeof c.value === 'number' && c.target);
  const kill = part('kill'), safe = part('safe'), move = part('speed'), live = (rowsOf('c_live') || [])[0] || {};
  L.push({ k: 'dmg', sym: 'swords', name: 'Damage', s: !boss && kill ? by(kill.score) : 'none', v: live.dps ? shortNum(live.dps) + ' boss DPS' : '', why: !boss && kill ? kill.value + ', ' + Math.round(kill.score) + ' of 100 for killing in a tier 15 map' : 'A boss has no pass mark here: compare it with how long your fights take' });
  const r = hit ? hit.value / hit.target : null, sv = r != null ? (r >= 1 ? 'good' : r >= 0.7 ? 'mid' : 'low') : by(safe && safe.score);
  if (hit || safe) L.push({ k: 'safe', sym: 'shield', name: 'Survival', s: sv, v: hit ? 'biggest ' + (/physical|fire|cold|lightning|chaos/i.exec(hit.check) || [''])[0].toLowerCase() + ' hit ' + fmtInt(hit.value) : safe ? safe.value : '', why: hit ? 'The hardest hits want ' + fmtInt(hit.target) + ' or more' : '', c: hit });
  if (el.length) L.push({ k: 'res', sym: 'ward', name: 'Resistances', s: un.length ? 'low' : ch && ch.value < 50 ? 'mid' : 'good', v: un.length ? un.map((c) => c.check.split(' ')[0] + ' ' + c.value + '%').join(', ') : 'elements capped' + (ch ? ', chaos ' + ch.value + '%' : ''), why: un.length ? 'Fire, cold and lightning should all be 75% in maps' : ch && ch.value < 50 ? 'Chaos is not a must, but it is the next one to raise' : 'Nothing to do here', c: un.slice().sort((a, b) => a.value - b.value)[0] || ch });
  if (move && !boss) L.push({ k: 'speed', sym: 'boots', name: 'Speed', s: by(move.score), v: String(move.value).replace(' movement speed', ''), why: 'Movement speed saves the time between packs' });
  const g = (k) => (L.find((x) => x.k === k) || {}).s;
  // something worn or switched on that the build cannot support comes before any of them
  const broke = C.filter((c) => /^(strength|dexterity|intelligence)$/i.test(c.check) && c.value < c.target).map((c) => fmtInt(c.target - c.value) + ' ' + c.check).concat(C.filter((c) => /^spirit used/i.test(c.check) && c.value > c.target).map((c) => fmtInt(c.value - c.target) + ' Spirit'));
  const focus = broke.length ? 'broke' : g('res') === 'low' ? 'res' : g('safe') === 'low' ? 'safe' : g('dmg') === 'low' ? 'dmg' : g('safe') === 'mid' && g('dmg') !== 'mid' ? 'safe' : g('dmg') === 'mid' ? 'dmg' : g('speed') === 'low' ? 'speed' : '';
  return { L, focus, un, hit, D, broke, all: L.every((x) => x.s !== 'none') };
}
const COACH = {
  broke: ['Why this comes first', 'Every other figure here can be wrong in game until it is fixed.'],
  res: ['Cap your resistances first', 'Every percent under 75% makes each hit of that type hurt more. It is the cheapest safety there is, so it comes before damage.'],
  safe: ['Survival is your weakest side', 'You will gain more from not dying than from killing faster.'],
  dmg: ['Damage is your weakest side', 'You survive well enough. Killing faster now also means fewer hits taken.'],
  speed: ['Speed is your weakest side', 'You hit hard and live. Moving faster is where the time goes now.'],
  '': ['Nothing is holding you back', 'No weak area stands out, so follow the plan in order and take what is cheap first.']
};
// the plan followed against what the build lacks: another one is offered only when it fixes the weak area and still gains in the other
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
// the same press as the plan cards on the Upgrades tab
async function planFollow(p) {
  const u = planUnit(), P = u.analysis.detail.plans, nm = (PLAN_ABOUT[p.id] || [p.name])[0]; passLocal = null; const mine = planLocal2(u.id, p.id);
  try { await saveChar({ plan: p.id === P.default ? null : p.id, up_sort: null }, u.id); toast(nm + ' plan: the steps, the tree and the totals follow it.'); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
  mine(); ['plan_pick', 'coach'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
}
// planLocal is main.js's; more.js already sets it from plan_pick
function planLocal2(key, v) { const m = planLocal = { key, v }; return () => { if (planLocal === m) planLocal = null; }; }
// ----- What the next levels are for: the ideas that wait for points from levelling, best for the points they take. One that is only passives, and one that needs a jewel
function levelUps() {
  const goal = (planPicked(planUnit()) || {}).id || 'dps', L = (rowsOf('c_upgrades') || []).filter((d) => !apart(d) && !shortOf(d) && !isDone(d) && !isGot(d) && !['Done', 'Skip', 'Keep'].includes(d.cost)).map((d) => {
    const m = /(\d+) points? from levelling \(level (\d+)(?: to (\d+))?\)/.exec(d.pay || ''), a = d.gain_map || 0, b = d.gain_ehp || 0, v = goal === 'ehp' ? b : goal === 'balanced' ? a + b : a; return m && v >= 1 ? { d, n: +m[1], from: +m[2], to: +(m[3] || m[2]), v, per: v / m[1], jewel: d.cost !== 'Points' } : null;
  }).filter(Boolean).sort((a, b) => b.per - a.per), p = L.find((x) => !x.jewel), j = L.find((x) => x.jewel);
  return [j, p].filter(Boolean).sort((a, b) => b.per - a.per);
}
const upLvGain = (x) => { const a = x.d.gain_map || 0, b = x.d.gain_ehp || 0; return a >= b ? signPct(a) + ' DPS' : signPct(b) + ' EHP'; };
const upLvName = (x) => String(x.d.upgrade).replace(/ \(\d+ points?\)$/, '').replace(/ in a new socket$/, '');
// ----- The figures on the Characters screen are the ones the Overview showed last: with what is ticked off and set there, not the analysis's own.
// Kept with a mark of what they were worked out from, so after a change elsewhere the card goes back to the analysis's until the character is opened again
const nowMark = (id) => {
  const u = id === 'main' ? (rowsOf('maindoc') || [])[0] : (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id); if (!u) return '';
  const S = charSet(id), at = (asObj(u.analysis) || {}).done_at; return fnv(JSON.stringify([at, u.analysed_at, u.code_at, u.config_json, u.buffs_off, u.have, S.done, S.got, S.focus]));
};
window.nowOf = (id) => { try { const x = JSON.parse(localStorage.getItem('now:' + id) || 'null'); return x && x.m && x.m === nowMark(id) ? x : null; } catch (e) { return null; } };
function nowKeep() {
  const L = (rowsOf('c_live') || [])[0], id = charKey(); if (!L || !L.dps || guideA().basic) return;
  const d = window.leadUp && window.leadUp(), a = d && !d.sym ? d.gain_map || 0 : 0, b = d && !d.sym ? d.gain_ehp || 0 : 0, next = d && (a > 0 || b > 0) ? { t: d.upgrade, g: (d.scen === 'estimate' ? '\u2248' : '') + (a >= b ? signPct(a) + ' DPS' : signPct(b) + ' EHP') } : undefined;
  try { localStorage.setItem('now:' + id, JSON.stringify({ m: nowMark(id), dps: L.dps, ehp: L.ehp, next })); } catch (e) { /* no storage: the card shows the analysis's figure */ }
}
// ----- In plan order the list that holds the next step comes first, so the eye lands on step 1 and not on step 3
window.treeFirst = () => { const low = (t) => Math.min(...(openUpgrades(t) || []).map((d) => stepNo(d) || 999), 999); return !upGoal() && !!planPicked(planUnit()) && low(true) < low(false); };
// ----- Best buys: everything that costs divines, once each. First what the budget covers together, then the rest, best first. A price typed here
// takes the place of the search limit wherever that upgrade shows (costOf in qol.js)
const buyName = (l, i) => (/^best .*overall/i.test(l || '') ? 'Best overall' : /^looser/i.test(l || '') ? 'Looser' : /[%+\d]/.test(l || '') ? 'These lines' : i ? 'Search ' + (i + 1) : 'Search trade');
function buyRow(p, bud, best) {
  const d = p.d, li = make('li', 'by-r' + (p.div > bud ? ' by-over' : '')), m = make('div', 'by-m'), g = make('div', 'gts'), a = make('div', 'by-a'), c = costOf(d) || {}, box = make('label', 'by-p'), inp = make('input', 'nj-input');
  li.dataset.buy = d.rank;
  const t = make('div', 'by-t'); t.append(make('b', null, d.upgrade)); if (best) t.append(make('span', 'nj-fits by-best', 'Best value')); m.append(t);
  if (p.dps) g.append(gainTag(p.dps, 'DPS')); if (p.ehp || p.lose) g.append(gainTag(p.ehp || p.lose, 'EHP'));
  if (c.real) { const s = make('span', 'gt gt-cost', fmtDec(perDiv(p.score, p.div, bud)) + '% a div'); s.title = 'Gain for each divine spent' + (p.div < bud * 0.02 ? '. Anything this cheap counts as ' + fmtDiv(bud * 0.02) + ' div' : ''); g.append(s); }
  m.append(g);
  const L = [1, 2, 3].map((n) => ({ u: d['link' + n + '_url'], l: d['link' + n + '_label'] })).filter((x) => safeTradeUrl(x.u)), lines = L.map((x) => x.l).find((l) => l && !/^best .*overall/i.test(l));
  if (lines && !String(d.upgrade).includes(lines)) m.append(make('small', null, 'Look for: ' + lines));
  { const e = make('small'); window.roughPut(d, (t) => { e.textContent = 'Estimate ' + t + ', not a listing'; m.append(e); }); }
  L.forEach((x, i) => { const b = make('a', 'pg-btn upc-link', L.length > 1 ? buyName(x.l, i) : 'Search trade'); b.prepend(sy('search')); b.href = capUrl(x.u); b.target = '_blank'; b.rel = 'noopener'; b.title = (x.l || 'Trade search') + ', up to ' + fmtDiv(urlCap(x.u)) + ' div'; a.append(b); });
  inp.type = 'number'; inp.min = '0'; inp.step = '0.1'; inp.inputMode = 'decimal'; inp.placeholder = c.real && !c.typed ? divTxt(c.div).replace(/ div$/, '') : 'max ' + fmtDiv(p.div); if (c.typed) inp.value = String(c.div);
  inp.setAttribute('aria-label', 'Price you found for ' + d.upgrade + ', in divines');
  inp.addEventListener('change', async () => {
    const cur = priceMap(), v = Number(inp.value), k = buyKey(d); if (v > 0) cur[k] = v; else delete cur[k];
    try { await (await userDoc('prices')).set(cur); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
  });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  box.append(inp, make('span', null, 'div')); li.append(rowPic(d, 'px-m'), m, box, a); return li;
}
dash.draw('buys', (el) => {
  if (el.contains(document.activeElement) && /^(INPUT|A)$/.test(document.activeElement.tagName)) {   // rows never move under a price being typed or a link in use: they sort once it is left
    if (!el.dataset.wait) { el.dataset.wait = '1'; el.addEventListener('focusout', () => { delete el.dataset.wait; setTimeout(() => dash.draw('buys'), 0); }, { once: true }); } return;
  }
  el.replaceChildren(); if (noTrade()) return;
  const P = budgetPlan(); if (!P) { el.append(make('p', 'pg-note', dash.data('c_upgrades').status === 'error' ? 'The upgrade list did not load.' : 'Loading\u2026')); return; }
  const sum = (k) => P.pick.reduce((s, p) => s + (p[k] || 0), 0), all = P.pick.concat(P.rest), real = all.filter((p) => p.real && p.div <= P.bud).sort((a, b) => perDiv(b.score, b.div, P.bud) - perDiv(a.score, a.div, P.bud))[0], row = (p) => buyRow(p, P.bud, p === real && all.length > 1);
  if (!all.length) { el.append(make('p', 'pg-note', 'Nothing left to buy has a measured gain.')); return; }
  const head = make('div', 'by-h'), g = make('div', 'gts');
  head.append(make('h3', 'pg-h3', P.pick.length ? 'Together for ' + fmtDiv(P.bud) + ' div' : 'Nothing fits ' + fmtDiv(P.bud) + ' div'));
  if (P.pick.length) { if (sum('dps')) g.append(gainTag(sum('dps'), 'DPS', '\u2248')); { const e = sum('ehp') + sum('lose'); if (e) g.append(gainTag(e, 'EHP', '\u2248')); } g.title = 'Each gain was measured on its own, so the total is a rough guide'; head.append(g); }
  el.append(head);
  const note = [savedBudget() ? '' : fmtDiv(P.bud) + ' div is a guess.', all.some((p) => !p.real) ? 'Type the cheapest price you find and this sorts itself again.' : '', P.held ? P.held + (P.held === 1 ? ' idea is' : ' ideas are') + ' for bosses only and left out while you play for mapping.' : '', P.wait ? P.wait + (P.wait === 1 ? ' needs' : ' need') + ' another step first that does not fit the budget as well.' : ''].filter(Boolean).join(' ');
  if (note) el.append(make('p', 'pg-note', note));
  if (P.pick.length) { const ul = make('ul', 'by-l'), [some, mb] = upMore('buyp', P.pick, 5, () => dash.draw('buys')); some.forEach((p) => ul.append(row(p))); el.append(ul); if (mb) el.append(mb); }
  if (P.rest.length) { const ul = make('ul', 'by-l'), [some, mb] = upMore('buys', P.rest, 3, () => dash.draw('buys')); const f = P.pick.length ? upFold('buys', P.rest.length + (P.rest.length === 1 ? ' other buy' : ' other buys')) : el; if (f === el) el.append(make('h3', 'pg-h3', 'What there is to save for')); some.forEach((p) => ul.append(row(p))); f.append(ul); if (mb) f.append(mb); if (f !== el) el.append(f); }
});
// ----- How far along the plan is
window.guideProg = (box) => {
  const p = planPicked(planUnit()), R = rowsOf('c_upgrades') || []; if (!p || !p.steps.length) return;
  const n = p.steps.filter((s) => { const d = R.find((x) => Number(x.rank) === Number(s.rank)); return d && (d.cost === 'Done' || isDone(d) || isGot(d)); }).length, all = p.steps.length, w = make('div', 'pr-l'), t = make('span', 'pr-b'), i = make('i');
  if (!n) return; const prod = (k) => (p.steps.filter((s) => { const d = R.find((x) => Number(x.rank) === Number(s.rank)); return d && (d.cost === 'Done' || isDone(d) || isGot(d)); }).reduce((m, s) => m * (1 + (s[k] || 0) / 100), 1) - 1) * 100, k = p.id === 'ehp' ? 'ehp' : 'dps', end = p[k + '_pct'], w1 = (v) => Math.round(v) + '%';
  i.style.width = 100 * n / all + '%'; t.append(i); t.setAttribute('aria-hidden', 'true'); w.append(t, make('span', null, n + ' of ' + all + ' done' + (end >= 1 && prod(k) >= 0.5 ? ', about ' + w1(prod(k)) + ' of ' + w1(end) + ' ' + k.toUpperCase() : ''))); box.append(w);
};
// ----- The recommended tree as one visit to the Hooded One: every refund first, by name, then what to take, one weapon set after the other. L: the changes on
// the map (tmPlan in tree.js). Left out when a change opens a locked passive or moves one between sets: those have an order of their own, said under the buttons
let ORDER_OPEN = window.innerWidth > 860;
window.treeOrder = (el, all, rows) => {
  const R = rowsOf('c_upgrades') || [], L = all.filter((x) => { const d = R.find((u) => Number(u.rank) === Number(x.rank)); return !d || !isDone(d); });   // what is ticked off is behind you
  if (!L.length || L.some((x) => (x.temp && x.temp.length) || (x.move && x.move.length))) return false;
  const by = new Map(rows.map((r) => [Number(r.id), r])), nm = (ids) => { const m = new Map(); ids.forEach((i) => { const r = by.get(i) || {}, n = r.name || 'a passive'; const e = m.get(n) || { n: 0, big: r.kind && r.kind !== 'Normal' }; e.n++; m.set(n, e); }); return Array.from(m).sort((a, b) => (b[1].big ? 1 : 0) - (a[1].big ? 1 : 0)).map(([n, e]) => n + (e.n > 1 ? ' \u00d7' + e.n : '')).join(', '); };
  const gone = Array.from(new Set(L.flatMap((x) => x.gone || []))), S = [], add = (h, t) => S.push([h, t]);
  if (gone.length) add('Refund ' + gone.length + (gone.length === 1 ? ' passive' : ' passives') + ' at the Hooded One', nm(gone) + '. Orange on the map.');
  Array.from(new Set(L.map((x) => x.into || ''))).sort().forEach((k) => {
    const T = L.filter((x) => (x.into || '') === k && x.took && x.took.length); if (!T.length) return;
    add(k ? 'Pick weapon set ' + k.slice(3) + ' at the top of the tree in game, then take' : 'On the main tree take', T.map((x) => nm(x.took)).join('; then ') + '. Green on the map.' + (k ? ' They only work while that set is out.' : ''));
  });
  add('Look at your character before you leave', 'Resistances still at 75%, and no gem or piece of gear in red.');
  const d = make('details', 'tm-sum'), ol = make('ol', 'tm-order'); d.open = ORDER_OPEN; d.addEventListener('toggle', () => { ORDER_OPEN = d.open; }); d.append(make('summary', null, 'In one visit, step by step'));
  S.forEach(([h, t]) => { const li = make('li'); li.append(make('b', null, h + ': '), t); ol.append(li); }); d.append(ol); el.append(d); return true;
};

// ----- Crafting: why the next move is this one (craft_app.js, whyMove). x: what the move is and what the item has; only what is always true of that kind of
// orb is said, and the odds beside it are the plan's own.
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
    rune: 'The item has an essence or alloy mod you want, and the next one comes the same way. An item holds only one of those: this rune makes room for the second.',
    over: 'An item can only hold one desecrated mod, so the bad reveal has to go before another bone fits. An alloy is the cheap way to push it off.',
    onmark: 'The Mark is on, so the bone can only take that. At the Well of Souls you then pick one of three, with the low tiers cut out.',
    mark: 'It decides what the bone replaces before you spend the bone, and it cuts the low tiers out of the reveal.',
    flux: x.el && x.el !== 'Chaos' ? 'The item is good but for the element of one resistance. This changes only that, keeps the size of the roll, and costs far less than rolling the right one.' : 'Good chaos resistance is hard to roll, elemental resistance is not. This turns the one into the other and touches no other kind of mod.',
    forgemark: 'It rolls only what you mark, so ' + keep + '. An item can be reforged once, so it is worth doing well.'
  };
  const t = W[x.kind]; if (!t) return '';
  return t + (x.alt != null && x.p > x.alt + 0.05 ? ' The next best way gets there ' + Math.round(100 * x.alt) + '% of the time, this one ' + Math.round(100 * x.p) + '%.' : '');
};
// How to do that move in the game, press by press, for someone who never did it (checked against 1.0 guides, 29 Dec 2026). Only the move itself: what
// comes after depends on what it lands. x: kind of orb, its name, the omens that go with it, how many mods to mark
window.craftHow = (x) => {
  const om = x.omens.filter((n) => /^Omen /.test(n)), cat = x.omens.filter((n) => !/^Omen /.test(n)), out = [], rev = x.kind === 'reveal', forge = /^forge/.test(x.kind), many = x.marks > 1;
  if (!x.kind) return [];
  out.push(rev ? 'Travel to the Well of Souls. It is on the Atlas once you have closed an Abyss in a map, and in Act 2 behind the Lightless Passage in the Mastodon Badlands.'
    : 'Not in your stash? The Currency Exchange in town sells ' + (om.length + cat.length ? 'all of it' : 'it') + '. Take the item off if you wear it.');
  if (om.length) out.push('Move ' + om.join(' and ') + ' to your inventory (it does nothing from the stash) and right-click ' + (om.length > 1 ? 'each' : 'it') + '. A red border means it is on. Switch off any other omen the same way: the wrong one can be used up.');
  if (cat.length) out.push('Before the orb, use ' + cat.join(' and ') + ' on the item: right-click it, then click the item.');
  if (rev) out.push('Put the item in the window and press Reveal. You are shown three mods.', 'Compare all three with the list here, then pick one. This cannot be undone, so do not rush it.');
  else if (forge) out.push('Right-click ' + x.use + ', click the item, then pick the mod named here. ' + (many ? 'Do that once for each mod to mark. ' : '') + 'You mark what should go, not what you want to keep.', 'Open the Reforging Bench in town or your hideout, put the item in and press Reforge. An item can only be reforged once, so check ' + (many ? 'every mark' : 'the mark') + ' first.');
  else if (x.kind === 'rune') out.push('No empty socket on it? Right-click an Artificer\u2019s Orb, then click the item.', 'Pick up the rune and click the empty socket with it.');
  else out.push('Right-click ' + x.use + ', then click the item. Do it once, even if you hold a stack.');
  if (x.kind === 'desecration_bone') out.push('The new mod stays hidden for now. That is right.');
  out.push('Hover the item, press Ctrl+Alt+C and bring it back here for the next move.');
  return out;
};
// main.js may have drawn its lists before this file was there
UP_DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
// ----- The game has moved on since the advice was looked at (29 Dec 2026). The nightly job works it out (local/tools/refresh.py --night) and sends it with the prices.
// It only says so: what follows from it is for a person to go through. Prices from before it was there say nothing
window.gameMoved = (g) => {
  const due = g && Array.isArray(g.due) ? g.due : [], v = (x) => String(x || '').split('.').slice(0, 3).join('.'), p = due.includes('patch'), l = due.includes('league');
  if (!due.length) return '';
  const day = new Date(String(g.at) + 'T12:00:00'), on = isNaN(day) ? '' : ' on ' + day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (l ? 'A new league is on: ' + g.league + (p ? ', with patch ' + v(g.now) : '') + '. The advice here was last checked in ' + g.was_league + '.'
    : p ? 'Path of Exile 2 is now on ' + v(g.now) + '. The advice here was last checked for ' + v(g.was) + '.'
      : 'A small update changed something this advice rests on. It was last checked' + on + '.')
    + ' Some of it may be out of date' + (typeof ownerView === 'function' && ownerView() ? '. Tell Claude: check it\u2019s still relevant.' : '.');
};
dash.draw('game_moved', (el) => {
  const d = dash.data('cr_prices'), t = d.status === 'ok' && d.data ? window.gameMoved(d.data.game) : '';
  el.classList.toggle('pg-on', !!t); el.replaceChildren(); if (t) el.append(sy('warn'), make('span', null, t));
});
// ----- The Ask box: how to do the step it just named, how sure that is, and where the build stands (live.js, aqAnswer). n: the question in plain lower case; d: the
// upgrade the last answer was about
window.guideAsk = (n, d) => {
  if (d && /\bhow (do|can|should|would) i (do|get|take|make|buy|use|go about) (that|this|it)\b|\b(show|tell) me how\b|^how$/.test(n)) {
    const H = howTo(d); if (!H.length) return null;
    return { say: 'How to do it: **' + d.upgrade + '**.', rows: H.map((t, i) => ({ t: (i + 1) + '. ' + t, long: true })), next: ['How sure is that?', 'What else?'], ref: { t: 'up', d } };
  }
  if (d && /\bhow sure\b|\bare you sure\b|\bcan i trust\b|\bis (that|this|it) (right|true|certain|reliable)\b/.test(n)) {
    const s = sureOf(d); return { say: '**' + s.word + '**: ' + d.upgrade + '.', notes: s.yes.concat(s.no), next: ['How do I do that?', 'What else?'], ref: { t: 'up', d } };
  }
  if (/\bwhy\b.*\b(in|part of) (my|the) plan\b|^why not( that| this| it)?$/.test(n)) {   // about the one just named, or one named in the question
    const flat = (t) => String(t).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim(), R = rowsOf('c_upgrades') || [], head = (x) => flat(String(x.upgrade).replace(/^(Cheaper: |Add )/, '').split(/ in place of | with | \(| in weapon set /)[0]);
    const x = R.filter((y) => head(y).length > 4 && n.includes(head(y))).sort((p, q) => head(q).length - head(p).length || p.rank - q.rank)[0] || d, P = planPicked(planUnit());
    if (x && P) {
      const w = whyNot(x, P, R), on = P.steps.some((s) => Number(s.rank) === Number(x.rank));
      return { say: '**' + x.upgrade + '** ' + (on ? 'is in your plan.' : 'is not in your plan' + (w ? ': ' + w : apart(x) ? ', because it is unsure.' : '. The other steps did more together when the plan was measured.')), notes: !on && !w && apart(x) ? sureOf(x).no : [], next: ['How do I do that?', 'How sure is that?'], ref: { t: 'up', d: x } };
    }
  }
  if (/\b(level up|levell?ing up|next level|next levels|new level|spare points?|next points?)\b/.test(n)) {
    const U = levelUps(); if (!U.length) return null;
    return { say: '**At level ' + U[0].from + '**, best for the points first.', rows: U.map((x) => ({ t: upLvName(x), sub: x.n + (x.n > 1 ? ' points' : ' point') + ', ' + upLvGain(x) + (x.jewel ? ', and you need the jewel' : '') })), next: ['How do I do that?', 'What should I do next?'], ref: { t: 'up', d: U[0].d } };
  }
  if (/\bwhere (does|do|is) (my|the|this) (build|character)?.*\bstand\b|\bwhats? (is )?wrong with my (build|character)\b|\bhow (good|strong) is my (build|character)\b|\b(im|i am) (new|a beginner)\b|\bwhere (do|should) i (start|begin)\b/.test(n)) {
    const S = standing(); if (!S) return null; const F = planFit(S), [head, line] = COACH[S.focus];
    return { say: '**' + head + '.** ' + (S.broke.length ? 'You are short of ' + S.broke.join(' and ') + '. ' : '') + line, rows: S.L.map((x) => ({ t: x.name + (LANE[x.s][0] ? ': ' + LANE[x.s][0].toLowerCase() : ''), sub: x.v })), notes: [F && F.text], acts: F ? [['Follow ' + (PLAN_ABOUT[F.to.id] || [F.to.name])[0], () => planFollow(F.to)]] : [], next: ['What should I do next?', 'What is most likely to kill me?'] };
  }
  return null;
};
