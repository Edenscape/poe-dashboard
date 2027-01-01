// ===== Unsure rules (30 Dec 2026): what the crafting plans take for true on thin evidence, checked against the player's own items. Two copies of one item, before and after
// a step, settle most of it; what only shows in the game (an orb that refuses) is asked. A rule that turns out wrong changes the plans at once (setRules in craft_engine.js).
// And a step that did what the app says cannot happen is shown, so a wrong rule nobody thought to list comes up too. docs/crafting.md, Unsure rules =====
(() => {
  /* S.learn = { seen: [{q, v, at, on}], odd: [{op, omens, t, at, on, ok}] }. q: the rule, v: what was seen, on: the item's name. ok: did the player use just that orb (null: not said) */
  const box = (S) => { const L = S.learn && typeof S.learn === 'object' ? S.learn : (S.learn = {}); if (!Array.isArray(L.seen)) L.seen = []; if (!Array.isArray(L.odd)) L.odd = []; return L; };
  const of = (S, q) => box(S).seen.filter((x) => x.q === q), said = (S, q) => { const L = of(S, q).filter((x) => x.said); return L.length ? L[L.length - 1].v : null; };
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  const SURE = 5;   // our own choice: a rule that would hold by luck half the time counts as settled after five in a row (3%)
  /* Each rule: q the question, now what the plans assume and why that is thin, how to settle it, ask the two answers a player can tap (none: only his items can say),
     sure: seen in the game, or trusted by the owner, so it is only listed when a copied item says otherwise.
     read(S) => { st: 'open' | 'held' | 'wrong' | 'yes' | 'no', say, rule }: rule is handed to setRules */
  const RULES = [
    { id: 'markFloor', q: 'Does a bone on the Mark skip low rolls?', now: 'Yes: those under 40% of the item level (33 at item level 82). Players\u2019 tests, no official figure.', how: 'Use a bone on an item with the Mark, reveal it, then copy the item.',
      read: (S) => { const M = of(S, 'markFloor'), L = M.map((x) => x.v), low = Math.min(...L); return !L.length ? null : M.some((x) => x.v < Math.ceil(0.4 * (x.il || 82) - 1e-9)) ? { st: 'wrong', say: 'You got a level ' + low + ' roll. The plans now count from level ' + low + '.', rule: { markFloor: low } } : { st: 'open', say: 'Held ' + times(L.length) + '. The lowest was level ' + low + '.' }; } },
    { id: 'markSide', q: 'Does the hidden mod stay on the Mark\u2019s side?', now: 'Yes, prefix for prefix.', how: 'Copy the item with the Mark on it, use a bone, then copy it again with Ctrl+Alt+C.',
      read: (S) => { const L = of(S, 'markSide').map((x) => x.v), no = L.filter((v) => !v).length; return !L.length ? null : no ? { st: 'wrong', say: 'It changed sides ' + times(no) + ' in ' + L.length + '. The plans no longer use the Mark.', rule: { mark: false } } : { st: L.length >= SURE ? 'held' : 'open', say: 'Held ' + times(L.length) + (L.length >= SURE ? '.' : '. Luck could still explain that.') }; } },
    { id: 'lich', sure: 1, q: 'Does a lich omen cover one offer or all three?', now: 'All three, as far as that lich has mods for that side; ordinary mods fill the rest. The wiki says so and the reveals players posted fit.', how: 'Use a lich omen and a bone on a junk amulet of item level 65 or more, and read the three offers before you pick. Hold Alt: each names its lich.', ask: ['One is', 'All three are'],
      read: (S) => { const v = said(S, 'lich'); return v == null ? null : v ? { st: 'wrong', say: 'You saw only one. The plans now count on that, so a lich omen is worth far less.', rule: { lich: 'one' } } : { st: 'yes', say: 'You saw all three. The plans count on that.' }; } },
    { id: 'forgeSide', sure: 1, q: 'Does a Forgemark\u2019s new mod stay on the same side?', now: 'Yes: a prefix gives a prefix, a suffix a suffix.', how: 'Copy an item with room on both sides before you mark it, and again after the reforge.',
      read: (S) => { const L = of(S, 'forgeSide').map((x) => x.v), no = L.filter((v) => !v).length; return !L.length ? null : no ? { st: 'wrong', say: 'It changed sides ' + times(no) + ' in ' + L.length + '. The plans now count on either side.', rule: { forgeSide: false } } : { st: L.length >= SURE ? 'held' : 'open', say: 'Held ' + times(L.length) + (L.length >= SURE ? '.' : '. Luck could still explain that.') }; } },
    { id: 'markOmen', q: 'Do lich omens work on a bone that takes the Mark?', now: 'Yes, says the wiki, and all three offers are that lich\u2019s. No plan does it yet.', how: 'If you ever try it: did the reveal offer that lich\u2019s mods?', ask: ['They work', 'They do not'],
      read: (S) => { const v = said(S, 'markOmen'); return v == null ? null : { st: v ? 'yes' : 'no', say: v ? 'You saw them work. The plans do not use it yet.' : 'You saw them do nothing, so it is right that no plan does it.' }; } },
    { id: 'twice', q: 'Can an item take a second bone once it was reforged?', now: 'The wiki and one guide say yes, which would give it two desecrated mods. The game\u2019s own text does not say so, and no plan counts on it.', how: 'On a junk rare with a desecrated mod and nothing fractured, put a Forgemark on another mod, reforge, then use a bone.', ask: ['It takes it', 'Refused'],
      read: (S) => { const v = of(S, 'twice').some((x) => !x.said) ? true : said(S, 'twice'); return v == null ? null : { st: v ? 'yes' : 'no', say: v ? 'You saw it work. No plan uses it yet.' : 'You saw it refused, so it is right that no plan does it.' }; } },
    { id: 'markBeside', q: 'Is Essence of the Abyss refused beside a desecrated mod?', now: 'Yes, says the wiki. An old bug let it through and ruined the item.', how: 'Try one on a junk item with a desecrated mod: does the game refuse it?', ask: ['Refused', 'It goes on'],
      read: (S) => { const v = of(S, 'markBeside').some((x) => !x.said) ? false : said(S, 'markBeside'); return v == null ? null : { st: v ? 'yes' : 'wrong', say: v ? 'You saw it refused.' : 'You saw it go on. The plans still keep away from it, as no bone fits after.' }; } },
    { id: 'fluxTier', q: 'Which tier does Void Flux give?', now: 'T1 and T2 stay, T3 and T4 go up one, T5 to T8 up two. The wiki and poe2db agree.', how: 'Copy the item before and after a Void Flux.',
      read: (S, E) => {
        const M = {}; of(S, 'fluxTier').forEach((x) => { const [a, b] = x.v; ((M[a] = M[a] || {})[b] = (M[a][b] || 0) + 1); }); const K = Object.keys(M); if (!K.length) return null;
        const BASE = [0, 1, 2, 2, 3, 3, 4, 5, 6], got = K.map((a) => [+a, +Object.keys(M[a]).sort((x, y) => M[a][y] - M[a][x])[0]]), off = got.filter(([a, b]) => BASE[a] !== b), flux = {}; off.forEach(([a, b]) => { flux[a] = b; });
        return off.length ? { st: 'wrong', say: 'You got ' + off.map(([a, b]) => 'T' + b + ' from a T' + a).join(', ') + '. The plans now use that.', rule: { flux } } : { st: got.length > 7 ? 'held' : 'open', say: 'Right for ' + got.map(([a, b]) => 'T' + a + ' to T' + b).join(', ') + '.' };
      } },
    { id: 'fluxLevel', q: 'Can Void Flux give T1 chaos under item level 81?', now: 'Yes: item level is taken not to matter.', how: 'Copy an item under level 81 with a T1 or T2 resistance, before and after.',
      read: (S) => { const L = of(S, 'fluxLevel').map((x) => x.v); return !L.length ? null : L.some(Boolean) ? { st: 'yes', say: 'You got one, so item level does not matter.' } : { st: 'wrong', say: 'Yours came out lower than its item level allows. Trust the tier less on items under level 81.' }; } },
    { id: 'fluxLock', q: 'Can a Flux change a fractured resistance?', now: 'No. Since patch 0.5.1 it is left alone, says the wiki, and the Flux takes another one.', how: 'Try one on a junk item whose only resistance is fractured: does the game refuse it?', ask: ['Refused', 'It changed'],
      read: (S) => {
        const L = of(S, 'fluxLock').filter((x) => !x.said).map((x) => x.v), v = L.some((x) => x === 'take') ? false : said(S, 'fluxLock'), n = L.length;
        return v === false ? { st: 'yes', say: 'You saw it change one. The plans now count on that.', rule: { fluxLock: 'take' } } : v || n >= SURE ? { st: 'no', say: 'A fractured one is safe. The plans count on that.', rule: { fluxLock: 'skip' } } : n ? { st: 'open', say: 'It took the other one ' + times(n) + '. Luck could still explain that.' } : null;
      } },
  ];
  const put = (S, q, v, on, more) => { const L = box(S).seen; L.push(Object.assign({ q, v, at: Date.now(), on: on || '' }, more)); while (L.length > 120) L.shift(); };
  const el = (x) => /^(Fire|Cold|Lightning)Resistance$/.test(x.m.fam), sideWord = (s) => (s === 'prefix' ? 'prefix' : 'suffix');
  /** What one step did, between two copies of an item: { gone: [x], add: [x] } with x as in a state. */
  const diff = (a, b) => { const L = b.mods.slice(), gone = a.mods.filter((x) => { const i = L.findIndex((y) => y.m.id === x.m.id && y.m.side === x.m.side); if (i < 0) return true; L.splice(i, 1); return false; }); return { gone, add: L }; };
  /** Read two copies of one item. step: { op, omens } when the app knows what was used. Gives the number of new findings. */
  function see(E, S, before, after, step) {
    const ia = E.parseItem(before), ib = E.parseItem(after); if (!ia || !ib || !ia.slug || ia.slug !== ib.slug || ia.unsure || ib.unsure || !E.G[ia.slug].loaded) return 0;
    const a = E.stateFromInfo(ia), b = E.stateFromInfo(ib); if (!a || !b || a.ilvl !== b.ilvl || b.mods.concat(a.mods).some((x) => !x.m || x.m.fam === '__unknown')) return 0;
    const L = box(S), was = L.seen.length + L.odd.length, on = ib.name || (ib.base && ib.base.n) || '', { gone, add } = diff(a, b), hid = E.isUnrevealed, mark = a.mods[E.markIdx(a)], op = step && step.op;
    if (!gone.length && !add.length) return 0;
    if (b.mods.some((x) => x.de) && E.markIdx(b) >= 0) put(S, 'markBeside', false, on);
    const two = (s) => (String(s).match(/^\s*\{[^}\n]*Desecrated[^}\n]*\}|^\s*Unrevealed Desecrated/gm) || []).length; if (two(after) > 1 && two(before) === 1) put(S, 'twice', true, on);   // two desecrated mods on one item: it took a second bone
    // a bone on the Mark: the Mark went and one hidden or desecrated mod came. The side is only known when the copy says so
    if (mark && gone.length === 1 && gone[0] === mark && add.length === 1 && add[0].de) {
      const x = add[0], told = (i) => (i.mods.find((y) => y.placeholder || y.de) || {}).side; if (!hid(x) || told(ib)) put(S, 'markSide', x.m.side === mark.m.side, on);
      if (!hid(x)) floor(E, S, a, x, on); else S.learn.mark = { on, key: key(ib) };
    } else if (S.learn.mark && S.learn.mark.key === key(ib) && gone.length === 1 && hid(gone[0]) && add.length === 1 && add[0].de) { floor(E, S, a, add[0], on); delete S.learn.mark; }
    // a Void Flux: known from the step, or from a lock, bone or essence mark that stayed while the resistance changed
    if (gone.length === 1 && add.length === 1 && el(gone[0]) && add[0].m.fam === 'ChaosResistance') {
      const g = gone[0], x = add[0], kept = (g.fr && x.fr) || (g.de && x.de) || (g.cr && x.cr);
      if (op === E.FLUX || kept) {
        const top = E.G[a.slug].pools.normal.find((m) => m.fam === 'ChaosResistance' && m.tier === E.FLUX_TIER[g.m.tier]), capped = top && top.lvl > a.ilvl;
        if (!capped) put(S, 'fluxTier', [g.m.tier, x.m.tier], on); else if (x.m.lvl > a.ilvl || x.m.tier > E.FLUX_TIER[g.m.tier]) put(S, 'fluxLevel', x.m.lvl > a.ilvl, on);
        if (g.fr) put(S, 'fluxLock', 'take', on); else if (a.mods.some((y) => y.fr && el(y))) put(S, 'fluxLock', 'skip', on);
      }
    }
    // a Forgemark: one mod went and a fractured one came. Only an item with room on the other side can say whether it keeps its side
    if (gone.length === 1 && add.length === 1 && add[0].fr && !gone[0].fr && !a.mods.some((y) => y.fr) && !hid(gone[0]) && add[0].m.p !== 'blood' && (!op || (E.OPS.get(op) || {}).kind === 'forgemark')) {
      const x = add[0], g = gone[0], o = E.openOn(a); if (x.m.side !== g.m.side || o[g.m.side === 'prefix' ? 'suffix' : 'prefix'] > 0) put(S, 'forgeSide', x.m.side === g.m.side, on);
    }
    // the other three change one element into another: only whether a fractured one is taken is learnt from them
    if (E.FLUXES[op] && op !== E.FLUX && gone.length === 1 && add.length === 1 && el(gone[0]) && add[0].m.fam === E.FLUXES[op] + 'Resistance') { if (gone[0].fr) put(S, 'fluxLock', 'take', on); else if (a.mods.some((y) => y.fr && el(y) && y.m.fam !== add[0].m.fam)) put(S, 'fluxLock', 'skip', on); }
    if (step) { const t = cannot(E, a, b, gone, add, step); if (t) { L.odd.unshift({ op, omens: step.omens || [], t, at: Date.now(), on, ok: null }); L.odd.length = Math.min(L.odd.length, 20); } }
    return L.seen.length + L.odd.length - was;
  }
  const key = (i) => [i.base && i.base.n, i.ilvl, i.name].join('|');
  // a kind of mod with no tier at level 33 offers its best one, so that is no sign of a missing floor
  function floor(E, S, st, x, on) { const min = Math.ceil(0.4 * (st.ilvl || 82) - 1e-9), P = E.G[st.slug].pools, better = ['normal', 'desecrated'].some((p) => (P[p] || []).some((m) => m.fam === x.m.fam && m.lvl > x.m.lvl && m.lvl >= min && m.lvl <= st.ilvl)); if (x.m.lvl >= min || better) put(S, 'markFloor', x.m.lvl, on, { il: st.ilvl }); }
  /** Did this step do something the engine gives no chance at all? In words, or ''. Only for steps whose outcome is fully known from a copy. */
  function cannot(E, a, b, gone, add, step) {
    const kind = (E.OPS.get(step.op) || {}).kind, om = step.omens || []; if (!/^(exalt|augment|regal|transmute|chaos|annul|desecration_bone|perfect_essence_or_alloy|flux)$/.test(kind || '')) return '';
    if (a.mods.some(E.isUnrevealed)) return '';
    const sig = (g, d) => g.map((x) => a.mods.indexOf(x)).sort().join() + '>' + d.map((x) => x.m.side).sort().join(), mine = sig(gone, add), rng = PoE2Craft.mulberry32(7); let ok = 0, tries = 0;
    for (let i = 0; i < 3000 && !ok; i++) { const r = E.applyOp(a, step.op, om, rng); if (!r.ok) continue; tries++; const L = r.state.mods.slice(), g = a.mods.filter((x) => { const k = L.findIndex((y) => y.m.id === x.m.id && y.m.side === x.m.side); if (k < 0) return true; L.splice(k, 1); return false; }); if (sig(g, L) === mine) ok = 1; }
    const list = (L) => L.map((x) => (E.isUnrevealed(x) ? 'a hidden ' + sideWord(x.m.side) : String(x.m.txt).replace(/\s*\n\s*/g, ' / '))).join(' and ');
    if (!tries) return 'The app says this item does not take it.';
    if (!ok) return (gone.length ? 'Took off ' + list(gone) + (add.length ? ', put on ' + list(add) : '') : 'Put on ' + list(add)) + '. The app says it cannot do that here.';
    if (add.length === 1 && /^(exalt|augment|regal|transmute|chaos)$/.test(kind)) { const p = E.stepHitProb(a, step.op, om, new Set([add[0].m.id]), new Set()); if (p === 0) return 'Put on ' + list(add) + ' (T' + add[0].m.tier + ', level ' + add[0].m.lvl + '). The app says that roll cannot come up.'; }
    return '';
  }
  const state = (S, E) => RULES.map((r) => ({ r, x: r.read(S, E) })).filter(({ r, x }) => !r.sure || (x && x.st === 'wrong'));
  /** Hand the engine what the player's items showed. True when that changed something. */
  function apply(E, S) { const o = {}; state(S, E).forEach(({ x }) => { if (x && x.rule) Object.assign(o, x.rule); }); const k = JSON.stringify(o), was = E.learnt || '{}'; if (k === was) return false; E.learnt = k; E.setRules(o); return true; }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const WORD = { open: 'Open', held: 'Holds', wrong: 'Was wrong', yes: 'Settled', no: 'Settled' };
  const count = (S, E) => { const L = state(S, E), done = L.filter(({ x }) => x && x.st !== 'open').length, odd = box(S).odd.filter((o) => o.ok !== false).length; return { n: L.length, done, odd }; };
  const sub = (S, E) => { const c = count(S, E); return (c.odd ? c.odd + (c.odd === 1 ? ' surprise, ' : ' surprises, ') : '') + (c.done ? c.done + ' of ' + c.n + ' settled' : c.n + ' to settle'); };
  function html(S, E) {
    const L = state(S, E), rank = ({ x }) => (x && x.st === 'wrong' ? 0 : x && x.st === 'open' ? 1 : x ? 3 : 2), odd = box(S).odd.filter((o) => o.ok !== false);
    return '<p class="note">The plans rest on these, and the sources for them are thin. Copy an item before and after each step and the app checks them. A wrong one changes the plans at once.</p>'
      + (odd.length ? '<h4 class="ln-h">The game did something the app rules out</h4>' + odd.map((o) => `<div class="cl-row"><div class="d-main"><b>${esc([o.op].concat(o.omens).join(' with '))}${o.on ? ' on ' + esc(o.on) : ''}</b><p class="note">${esc(o.t)}</p>${o.ok ? '<p class="note">You used just that, so the app is wrong here. Tell Claude, so the rule can be corrected.</p>' : '<p class="note">Did you use just that between the two copies?</p>'}</div>${o.ok ? '' : `<button class="btn small" type="button" data-lnodd="${o.at}" data-v="1">Just that</button>`}<button class="btn small quiet" type="button" data-lnodd="${o.at}" data-v="0">${o.ok ? 'Remove' : 'Something else'}</button></div>`).join('') : '')
      + L.sort((a, b) => rank(a) - rank(b)).map(({ r, x }) => { const v = r.ask ? said(S, r.id) : null; return `<div class="cl-row"><div class="d-main"><b>${esc(r.q)}</b>${x ? `<p class="note"><span class="pill">${WORD[x.st]}</span> ${esc(x.say)}</p>` : ''}${!x || x.st === 'open' ? `<p class="note">${x ? '' : esc(r.now) + ' '}<i>To settle it:</i> ${esc(r.how)}</p>` : ''}</div>${r.ask ? r.ask.map((t, i) => { const on = v === !i; return `<button class="btn small${on ? ' primary' : ''}" type="button" aria-pressed="${on}" data-lnask="${r.id}" data-v="${i ? 0 : 1}">${esc(t)}</button>`; }).join('') : ''}</div>`; }).join('');
  }
  /** A tap on one of its buttons. True when something changed. */
  function click(e, S) {
    const a = e.target.closest('[data-lnask]'), o = e.target.closest('[data-lnodd]'), L = box(S);
    if (a) { const q = a.dataset.lnask, v = a.dataset.v === '1', was = said(S, q); L.seen = L.seen.filter((x) => !(x.q === q && x.said)); if (was !== v) put(S, q, v, '', { said: 1 }); return true; }
    if (o) { const x = L.odd.find((y) => String(y.at) === o.dataset.lnodd); if (!x) return false; if (o.dataset.v === '1') x.ok = true; else L.odd = L.odd.filter((y) => y !== x); return true; }
    return false;
  }
  const line = (S, E) => { const c = count(S, E); return `<li><b>Unsure rules:</b> the plans rest on ${c.n} that nobody has proved. ${c.done ? 'Your items settled ' + c.done + '.' : 'Your copied items can settle them.'} See Unsure rules, further down.</li>`; };
  window.craftLearn = { see, apply, cannot, html, sub, click, line, RULES, state };
})();
