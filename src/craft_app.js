/* Crafting advisor, folded into the dashboard (was its own artifact). The engine is in craft_engine.js;
 * item data comes from the cr_* datasets; character targets are built from each character's analysis. */
const { MARKUP } = window.PoE2CraftData;   // the page's fixed layout, in craft_data.js
/* PoE2 crafting advisor: page logic. Engine is in engine.js; data/index.json holds bases, currency and omens, and each item type's mod pool loads on demand from data/g/<group>.json. */
window.craftMount = function (ROOT, API) {
  'use strict';
  const $ = s => ROOT.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** The game's own picture of an orb, omen, essence or base, as HTML ('' when there is none or pictures are switched off). */
  const icoOf = n => (API && API.icons && !API.icons() ? null : (window.ITEM_ART || {})[String(n || '').toLowerCase().replace(/\u2019/g, "'").replace(/^desecrate: |^\d+ × | on a junk mod$/g, '')] || null);
  function ico(n, cls) {
    const a = icoOf(n); if (!a) return '';
    if (!Array.isArray(a)) return `<img class="ico ${cls || ''}" src="${esc(a)}" alt="" draggable="false" loading="lazy" decoding="async">`;
    const T = window.ITEM_SHEETS || {}; if (!T.urls) return '';
    return `<svg class="ico ${cls || ''}" viewBox="0 0 ${a[3]} ${a[4]}" aria-hidden="true" focusable="false"><svg width="${a[3]}" height="${a[4]}" overflow="hidden"><image href="${esc(T.urls[a[0]])}" x="${-a[1]}" y="${-a[2]}" width="${T.size[0]}" height="${T.size[1]}"/></svg></svg>`;
  }
  ROOT.addEventListener('error', e => { const x = e.target && e.target.closest && e.target.closest('.ico'); if (x) (x.parentNode.closest && x.parentNode.closest('svg.ico') || x).remove(); }, true);   // offline: the words carry it alone

  const { EXAMPLE_SPECS, EXAMPLES, priceKit, wantKit, leanKit, leanOf, idleKit, armourKit, armourSay, armourNote, GOOD, LIFE, DEMAND, FILLER, ENCHANT, WHOLE, COND, NICHE, niche, boneSale, thrifty } = window.PoE2CraftData; let WORN = window.PoE2CraftData.WORN;   // craft_data.js; a fresher WORN comes with the nightly prices
  let ENG = null, BUNDLE = null, SNAP = null, TRADE_IDS = {}, CHARS = null, PLAN_VERDICT = null;
  let PLAN_EV = null, RR_PAYS = null, RR_FILL = null;   // what the best plan, and the best single reroll, earn on average: the two boxes have to agree on what to do
  const GROUP_LOADS = new Map();
  /** Fetch one item type's mod pool the first time it is needed. */
  function ensureGroup(slug) {
    const g = ENG.G[slug]; if (!g || g.loaded) return Promise.resolve();
    if (!GROUP_LOADS.has(slug)) GROUP_LOADS.set(slug, API.group(slug).then(j => { ENG.loadGroup(slug, j); }).catch(e => { GROUP_LOADS.delete(slug); throw e; }));
    return GROUP_LOADS.get(slug);
  }
  /** Fetch what a list of items is about to need, side by side: asked for one at a time, each new kind of item was a wait of its own. A failure is met again, and said, where it is needed. */
  const warm = L => new Set(L).forEach(s => { if (s && ENG.G[s]) ensureGroup(s).catch(() => {}); }), warmDrops = () => warm(drops().filter(d => d.g == null && !/^Rarity:\s*Unique/mi.test(d.text)).map(d => ENG.detectSlug(d.text)));
  let S = null;               // persisted state
  let INFO = null, STATE = null, TARGETS = [];
  let runId = 0, lastResult = null, exploreSel = null;

  // ---------- formatting ----------
  const DIV = () => ENG.DIV;
  /** Chaos Orbs per divine, from the price table (Chaos Orb's price in exalted), else the snapshot's own rate. */
  const CPD = () => { const c = ENG && ENG.price('Chaos Orb'); return c > 0 ? DIV() / c : ((BUNDLE && BUNDLE.prices && BUNDLE.prices.chaos_per_divine) || 20); };
  /** Amounts under a divine show in chaos (c); under one chaos, in exalted (ex). */
  function money(ex, opts) {
    if (ex == null || !isFinite(ex)) return '—';
    const d = ex / DIV();
    const a = Math.abs(d);
    if (a < 1 && !(opts && opts.div)) {
      const c = d * CPD(), ac = Math.abs(c);
      if (ac < 1) return (Math.abs(ex) < 10 ? ex.toFixed(1) : Math.round(ex)) + ' ex';
      return (ac >= 10 ? c.toFixed(0) : c.toFixed(1)) + ' c';
    }
    return (a >= 100 ? d.toFixed(0) : a >= 10 ? d.toFixed(1) : d.toFixed(2)) + ' div';
  }
  /** An amount said beside another one, in that one's currency: a try that costs a little under 1 c reads "0.9 c" next to a plan
      that costs "1.5 c", not "12 ex". Only for chaos, and only when it is not too small to say in chaos. */
  function moneyLike(ex, ref) {
    if (ex == null || !isFinite(ex) || ref == null || !isFinite(ref)) return money(ex);
    const c = ex / DIV() * CPD(), rc = Math.abs(ref / DIV() * CPD());
    return Math.abs(c) < 1 && Math.abs(c) >= 0.1 && rc >= 1 && Math.abs(ref) < DIV() ? c.toFixed(1) + ' c' : money(ex);
  }
  /** What a plan's costs are said beside (its cost per finished item, or the finished value if dearer), so all read in one currency. */
  let COST_REF = null;
  const costRef = r => r ? Math.min(Math.max((r.comb && r.comb.expected) || 0, r.win || 0), DIV() * 0.99) || null : null;
  const divTxt = d => money(d * DIV());
  /** A typed amount in divines: a bare number is divines; "5c", "5 chaos", "30ex" and "1.5 div" are read in their unit. */
  function parseAmt(t) {
    t = String(t == null ? '' : t).trim(); if (t === '') return null;
    const m = /^(-?\d+(?:[.,]\d+)?)\s*([a-z][a-z ]*)?$/i.exec(t); if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    return m[2] ? toDiv(v, m[2].trim()) : v;
  }
  /** Turns a price input into a number box with a currency menu. The input itself stays (hidden) and holds the text everything else
      reads and sets, such as "5c"; "5c" can still be typed. It reports a change once you leave the box, so picking the currency
      after typing the number does not redraw it under your hand. */
  let LAST_UNIT = null;
  function moneyBox(el) {
    if (!el || el.__box) return; el.__box = true;
    const V = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), ph = /^([\d.]+)?\s*(div|c|ex)?/.exec(el.placeholder || '') || [];
    const box = document.createElement('span'), num = document.createElement('input'), sel = document.createElement('select');
    box.className = 'mbox'; num.type = 'text'; num.inputMode = 'decimal'; num.autocomplete = 'off'; num.placeholder = ph[1] || '0'; if (el.id) num.id = el.id + '-n';
    const name = String((el.closest('label') || el).textContent || 'Price').trim(); num.setAttribute('aria-label', name); sel.setAttribute('aria-label', name + ': currency');
    for (const [v, t] of [['div', 'Divine'], ['c', 'Chaos'], ['ex', 'Exalted']]) sel.add(new Option(t, v));
    sel.value = ph[1] ? ph[2] || 'div' : LAST_UNIT || 'div';
    const split = v => { const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*([a-z][a-z ]*)?$/i.exec(String(v == null ? '' : v)); return m && [m[1], !m[2] || /^d/i.test(m[2]) ? 'div' : /^c/i.test(m[2]) ? 'c' : 'ex', !!m[2]]; };
    const show = v => { const p = split(v); num.value = p ? p[0] : String(v || ''); if (p) sel.value = p[1]; };
    let sent = V.get.call(el);
    const store = () => { const p = split(num.value); if (p && p[2]) { sel.value = p[1]; } const n = p ? p[0] : num.value.trim(); V.set.call(el, n === '' ? '' : p ? n + (sel.value === 'div' ? '' : sel.value) : n); };
    const commit = () => { const v = V.get.call(el); if (v === sent) return; sent = v; show(v); el.dispatchEvent(new Event('change', { bubbles: true })); };
    Object.defineProperty(el, 'value', { configurable: true, get: () => V.get.call(el), set: v => { V.set.call(el, v); sent = V.get.call(el); show(sent); } });
    num.addEventListener('input', e => { e.stopPropagation(); store(); el.dispatchEvent(new Event('input', { bubbles: true })); });
    num.addEventListener('change', e => e.stopPropagation());
    num.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); });
    sel.addEventListener('input', e => e.stopPropagation());
    sel.addEventListener('change', e => { e.stopPropagation(); LAST_UNIT = sel.value; const p = split(num.value); if (p) num.value = p[0]; store(); if (num.value.trim() === '') return; el.dispatchEvent(new Event('input', { bubbles: true })); commit(); });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) commit(); });
    el.before(box); box.append(num, sel); el.hidden = true; el.focus = o => num.focus(o); el.scrollIntoView = o => box.scrollIntoView(o); show(sent);
  }
  /** odds as ten dots, always out of ten, beside the number (31 Dec 2026) */
  const ten = p => { const n = p > 0 && p < 1 ? Math.min(9, Math.max(p >= 0.05 ? 1 : 0, Math.round(p * 10))) : p >= 1 ? 10 : 0; return `<span class="ten" role="img" aria-label="${n ? `about ${n} in 10` : 'less than 1 in 10'}">${Array.from({ length: 10 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`; };
  const pctf = (p, d) => p == null ? '—' : p >= 0.995 && p < 1 ? 'over 99%' : (p * 100).toFixed(d == null ? (p < 0.1 ? 1 : 0) : d) + '%';
  const divIn = id => { const el = $(id); return el ? parseAmt(el.value) : null; };
  // names never change for a loaded item type; menus sort by them, so each is worked out once
  const NAME_CACHE = new Map();
  const nameOf = (fam, slug) => {
    const L = ENG.familyList(slug, 82), ck = slug + '|' + fam;
    if (NAME_CACHE.L !== L) { NAME_CACHE.clear(); NAME_CACHE.L = L; }
    let v = NAME_CACHE.get(ck); if (v === undefined) { v = nameOf0(fam, slug, L); NAME_CACHE.set(ck, v); }
    return v;
  };
  const nameOf0 = (fam, slug, L) => {
    const f = L.find(x => x.fam === fam); if (!f) return fam;
    const parts = x => (x.tiers[0].txt || x.fam).split(/\n|;/).map(s => s.replace(/\([^)]*\)/g, '#').replace(/^\+?\d+(?= to Level)/, '#').replace(/^\+/, '').replace(/\s+/g, ' ').trim()), p = parts(f);
    // a two-line mod that starts like another one is named in full
    return p.length > 1 && L.some(x => x !== f && parts(x)[0] === p[0]) ? p.join(' + ') : p[0];
  };
  const BOSS_LABEL = { ulaman: 'Sovereign (Ulaman)', amanamu: 'Liege (Amanamu)', kurgal: 'Blackblooded (Kurgal)' };
  const sideTag = s => s === 'prefix' ? '<span class="side-p">prefix</span>' : '<span class="side-s">suffix</span>';

  // ---------- persistence ----------
  function collect() {
    S.itemText = $('#item-text').value; S.compsText = $('#comps-text').value;
    S.econ = { value: $('#e-value').value, cur: $('#e-cur').value, rank: $('#e-rank').value, chaos: $('#e-chaos').value, rate: $('#e-rate').value, sellmin: $('#e-sellmin').value };
    S.exclude = readEx(); S.sort = ($('#res-sort') || {}).value || S.sort || 'fit';
    return S;
  }
  const EX_IDS = { omens: '#x-omens', desec: '#x-desec', forge: '#x-forge', essence: '#x-essence', fracture: '#x-fracture' };
  function readEx() { const o = {}; for (const [k, id] of Object.entries(EX_IDS)) { const el = $(id); o[k] = !!(el && el.checked); } return o; }
  let saveT = null;
  /** Settings folded away under Prices and settings still count, so say how many are set. */
  function markMore() {
    const n = ['#e-rate', '#e-sellmin', '#e-chaos'].filter(id => $(id).value.trim() !== '').length + ($('#e-rank').value !== 'auto' ? 1 : 0) + Object.values(readEx()).filter(Boolean).length;
    const lim = sellMinDiv(); $('#e-v1').checked = lim >= 1; $('#e-v1-n').textContent = lim > 1 ? limTxt() : '1 div';
    $('#econ-set').textContent = n ? n + ' set by you' : 'what it sells for, what to leave out';
  }
  function persist() {
    markMore(); collect(); clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem('poe2craft.v1', JSON.stringify(S)); } catch (e) { /* storage unavailable */ } }, 300);
  }
  function applyEcon() {
    const e = S.econ || {};
    $('#e-value').value = e.value ?? ''; $('#e-cur').value = e.cur ?? '';
    $('#res-sort').value = SORTS[S.sort] ? S.sort : 'fit';
    $('#e-rank').value = e.rank && e.rank !== 'budget' ? e.rank : 'auto'; $('#e-chaos').value = e.chaos ?? ''; $('#e-rate').value = e.rate ?? ''; $('#e-sellmin').value = e.sellmin ?? '';
    for (const [k, id] of Object.entries(EX_IDS)) { const el = $(id); if (el) el.checked = !!(S.exclude && S.exclude[k]); }
  }

  // ---------- must-have or nice-to-have (28 Dec 2026) ----------
  // A mod of the goal with nice: true is an extra. TARGETS holds the must-haves alone, so plans, odds, costs and Done go by them, and carries the extras as
  // TARGETS.nice, which the engine reads to keep one where it has the choice. A list made from TARGETS by filter or map has none: that is wanted.
  const mustOf = L => L.filter(t => !t.nice), niceT = () => TARGETS.nice || [], allT = () => TARGETS.concat(niceT()), asT = (t, tier) => Object.assign({ fam: t.fam, maxTier: tier }, t.nice ? { nice: true } : {});
  const eitherOf = (L, w) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' ' + w + ' ' + L[L.length - 1]), pct0 = p => (p > 0 && p < 0.01 ? 'under 1%' : p > 0.99 && p < 1 ? 'over 99%' : Math.round(100 * p) + '%');
  /** Goal mods as the engine's targets: the must-haves, with the extras beside them. */
  function resolved(slug, L) { const f = q => q.map(t => ENG.resolveTarget(slug, t.fam, t.maxTier)).filter(t => t.ids.size), T = f(mustOf(L)); T.nice = f(L.filter(t => t.nice)); return T; }
  /** After the must-haves on a reveal: the extra to take when it is on offer. */
  function niceTake(state, side) { const L = ENG.missingTargets(state, niceT()).filter(t => !side || t.side === side); return L.length ? ` If not, take ${eitherOf(L.map(shortGoal), 'or')} (nice to have).` : ''; }
  /** Under the plan: how many finished ones have the extras, free slots filled. */
  function niceLine(wins) {
    const o = niceT().length && ENG.niceOdds(wins || [], niceT()); if (!o) return '';
    return `<div class="nice"><b>Nice to have, on a finished one</b><ul>${o.each.map(x => `<li>${esc(shortGoal(x.t))} <span class="num">${pct0(x.p)}</span></li>`).join('')}</ul><p class="note">A miss here is still done.${o.cost >= 0.5 ? ` Filling its free slots is counted: about <span class="num">${money(o.cost)}</span> more.` : ''}</p></div>`;
  }
  /** The must-haves are on and an extra is not: the safe way to try for it, and a button to make it a must-have. '' when none is missing. */
  function niceLeft() {
    const L = STATE && STATE.rarity === 'rare' ? ENG.missingTargets(STATE, niceT()) : []; if (!L.length) return ''; const a = ENG.niceStep(STATE, L);
    return `<p><b>Nice to have, not on it:</b> ${esc(eitherOf(L.map(shortGoal), 'and'))}.</p><p>${a ? `<b>${esc(a.op)}</b>${a.omens.length ? ' with ' + esc(a.omens.join(', ')) : ''} fills a free slot: <span class="num">${pctf(a.p)}</span> to land ${L.length > 1 ? 'one' : 'it'}, for <span class="num">${money(a.c)}</span>. It takes nothing off.` : 'No free slot can take ' + (L.length > 1 ? 'them' : 'it') + ', so going on risks the mods on it.'}</p><div class="row">${L.map(t => `<button class="btn small" type="button" data-gomust="${esc(t.fam)}">Go for ${esc(shortGoal(t))}</button>`).join('')}</div>`;
  }
  /** A goal mod becomes a must-have or an extra, and it is planned again, also half way through a craft. */
  function setNice(fam, on) {
    const t = S.targets.find(x => x.fam === fam); if (!t || !STATE) return; const any = TRK && TRK.targets && TRK.targets.some(x => x.anyGood);
    if (on) t.nice = true; else delete t.nice; S.autoTargets = false; S.goal = 'exact'; S.targetsSlug = STATE.slug;
    goalDraw(); if (any) return; if (TRK) TRK.targets = TARGETS; verPrice();
    if (STATE.rarity === 'normal' && !STATE.mods.length && !TRK && S.copy && S.copy.made) return goalEdit();
    return runPlan(false).then(() => { renderTrack(); renderTriage(); });
  }

  // ---------- item ----------
  let HELD = '';   // the text of the item on show, for when a paste has just replaced it in the box
  function parseCurrent() {
    INFO = ENG.parseItem(HELD = $('#item-text').value || ''); const rv = S.reveal || {};
    STATE = INFO && INFO.slug ? ENG.stateFromInfo(INFO, { unrevealedSide: rv.side || 'suffix', bone: rv.bone || null, boss: rv.boss || null, mark: !!rv.mark }) : null;
    TARGETS = []; if (!STATE && $('#plan-note')) $('#plan-note').textContent = '';
    if (STATE) {
      S.targets = (S.targets || []).filter(t => ENG.familyList(STATE.slug, STATE.ilvl).some(f => f.fam === t.fam));
      if (S.targets.length && !mustOf(S.targets).length) delete S.targets[0].nice;   // a goal needs one must-have
      TARGETS = resolved(STATE.slug, S.targets);
    }
  }
  /** A mod line without the roll ranges Ctrl+Alt+C adds. */
  const noRange = t => String(t || '').replace(/(\d)\([+-]?\d+(?:\.\d+)?-[+-]?\d+(?:\.\d+)?\)/g, '$1');
  /** One of the item's own lines, written the same way in every card: the roll as it is on the item. */
  function itemLine(idx) {
    const x = STATE && STATE.mods[idx]; if (!x) return '';
    return modLabel(Object.assign({}, x, { text: ((INFO.mods || []).filter(y => y.m || y.placeholder)[idx] || {}).text }));
  }
  function modLabel(x) { return esc(noRange(x.text) || (x.m ? nameOf(x.m.fam, STATE ? STATE.slug : '') + ' (T' + x.m.tier + ')' : '')); }
  /** The item's mods as menu entries under Prefixes and Suffixes; the value is the mod's place on the item. */
  function sideOpts(keep, sel) {
    const L = (INFO.mods || []).map((x, i) => ({ x, i, sd: x.m ? x.m.side : x.side || 'suffix' })).filter(o => keep(o.x));
    return ['prefix', 'suffix'].map(sd => { const G = L.filter(o => o.sd === sd); return G.length ? `<optgroup label="${sd === 'prefix' ? 'Prefixes' : 'Suffixes'}">${G.map(o => `<option value="${o.i}"${o.i === sel ? ' selected' : ''}>${esc(noRange(o.x.text))}</option>`).join('')}</optgroup>` : ''; }).join('');
  }
  /** Corrupted, sanctified, mirrored and unique items cannot be crafted on: only their price matters. */
  const noCraft = () => !!(INFO && (INFO.corrupted || INFO.rarity === 'unique'));
  // ---------- the base: tier and demand ----------
  /** What to warn about before paying to craft this base for sale, or ''. */
  function baseFlag(b) {
    return [b.low ? `<b>Low base.</b> The same mods sell for more on ${esc(b.better[0] || 'a tier 1 base')} (tier 1).` : '', b.slow ? 'Evasion is less in demand than armour this league.' : ''].filter(Boolean).join(' ');
  }
  function basePills(b) {
    return (b.tier ? `<span class="pill ${b.tier === 1 ? 'good' : b.low ? 'warn' : ''}"${b.tier > 1 && b.better.length ? ` title="Tier 1 here: ${esc(b.better.slice(0, 3).join(', '))}"` : ''}>${b.low ? 'Low base' : 'Tier ' + b.tier + ' base'}</span>` : '') + (b.slow ? '<span class="pill">Less in demand</span>' : '');
  }
  const baseNow = () => (INFO && INFO.slug && INFO.base && INFO.rarity !== 'unique' ? ENG.baseInfo(INFO.slug, INFO.base.n) : null);
  /** Under a weapon's name: its DPS as buyers search it, and how close that is to the best its type rolls. This is what its price is read from. */
  function dpsNote() {
    const W = STATE && INFO.rarity !== 'unique' ? weaponDps(STATE) : null; if (!W) return '';
    const n = x => Math.round(x).toLocaleString('en-US'), parts = [W.e < 1 || W.p >= 0.15 * W.e ? `${n(W.p)} physical` : '', W.e >= 1 ? `${n(W.e)} elemental` : ''].filter(Boolean);
    return `<span class="note it-dps" title="Damage per second from the base and the mods on it, at 20% quality, without runes. The best: perfect mods on the strongest base that drops (${n(W.top.p)} physical${W.top.e ? `, ${n(W.top.e)} elemental` : ''}). The price estimate reads a weapon by this, not by adding up its damage mods.">${parts.join(' + ')} DPS · ${Math.min(100, Math.round(100 * W.share))}% of the best</span>`;
  }
  function renderItem() {
    const v = $('#item-view'), st = $('#start'); st.innerHTML = '';
    ROOT.classList.toggle('no-craft', noCraft());
    // until there is an item, only the paste box shows
    ROOT.classList.toggle('is-empty', !(INFO && INFO.slug));
    if (!INFO || !INFO.slug) {
      const blank = !(($('#item-text').value || '').trim());
      v.innerHTML = blank ? '' : `<div class="errbox">${esc(INFO && INFO.warnings.length ? INFO.warnings[0] : 'Could not read that as an item.')}</div>`; st.innerHTML = goalPick(); return;
    }
    const gd = anyGoal() && ENG.G[STATE.slug].loaded ? GOOD_FOR() : null, sat = x => (gd ? !!x.m && gd.has(x.m.id) : TARGETS.some(t => x.m && t.ids.has(x.m.id)));
    const cap = n => (INFO.rarity === 'magic' ? Math.min(1, n) : n);
    let h = `<div class="it-head">${ico(INFO.base.n, 'base')}<div><b class="r-${esc(INFO.rarity || 'rare')}">${esc(INFO.name && INFO.rarity !== 'normal' ? INFO.name : INFO.base.n)}</b><span class="note">${INFO.name && INFO.rarity !== 'normal' && INFO.name !== INFO.base.n ? esc(INFO.base.n) + ' · ' : ''}item level ${INFO.ilvl}${INFO.locked ? ' · ' + esc(INFO.locked.toLowerCase()) : ''}</span>${dpsNote() || (STATE && INFO.rarity !== 'unique' ? armourNote(armourDef(STATE)) : '')}${(b => { const h = b && basePills(b); return h ? `<span class="b-pills">${h}</span>` : ''; })(baseNow())}</div></div>`;
    // a plain copy that fits more than one set of mods: say so first, with how to get an exact read, before any advice built on a guess
    if (INFO.unsure) h += `<div class="warnbox" role="status"><b>Copy this item with Ctrl+Alt+C for an exact read.</b> A plain copy does not name its mods, and more than one set fits these numbers. Shown: the likeliest (${Math.max(1, Math.round(INFO.unsure.p * 100))}%). It could also have ${INFO.unsure.alt.map(esc).join(', ') || 'one mod fewer'}.</div>`;
    const q = INFO.quality ? 1 + INFO.quality.pct / 100 : 0, rollTxt = x => { const a = x.m._cl ? ENG.rollOf(x.m, x.parts || [x.text], q, INFO.quality && INFO.quality.kind) : null; return a == null ? '' : ` <span class="note${a >= 0.8 ? ' good-t' : ''}" title="How high it rolled in its tier: 0% is the lowest, 100% the highest">${Math.round(100 * a)}%</span>`; };
    const line = x => !x.m ? `<tr><td>${esc(x.text)}</td><td>?</td><td><span class="pill warn">unrevealed</span></td></tr>`
      : x.unk ? `<tr><td>${modLabel(x)}</td><td>?</td><td><span class="pill">not known</span></td></tr>`
      : `<tr><td>${modLabel(x)}</td><td class="num">T${x.m.tier}${rollTxt(x)}</td><td>${x.fr ? '<span class="pill acc">fractured</span> ' : ''}${x.de ? '<span class="pill">desecrated</span> ' : ''}${x.cr ? `<span class="pill acc" title="${isJewel(INFO.slug) ? 'From a Liquid Emotion. A jewel holds one' : 'From an essence or alloy. An item holds one, or two with Astrid\u2019s Creativity'}">${isJewel(INFO.slug) ? 'emotion slot' : 'essence slot'}</span> ` : ''}${sat(x) ? '<span class="tick" role="img" aria-label="A mod you want" title="A mod you want">✓</span>' : ''}</td></tr>`;
    const head = (cls, t, note) => `<tr class="grp"><th colspan="3"><span class="${cls}">${t}</span>${note ? ` <span class="note">${note}</span>` : ''}</th></tr>`;
    const plainRow = x => `<tr><td colspan="3">${esc(noRange(x.text))}</td></tr>`;
    const imp = INFO.implicits.length ? head('side-i', 'Implicit', '') + INFO.implicits.map(plainRow).join('') : '';
    const ext = INFO.extras.length ? head('side-i', INFO.extras.every(x => x.kind === 'rune') ? 'Runes' : INFO.extras.every(x => x.kind === 'enchant') ? 'Enchantments' : 'Runes and enchantments', '') + INFO.extras.map(plainRow).join('') : '';
    if (INFO.mods.length) {
      h += '<div class="scroll"><table class="it-mods"><tbody>' + imp;
      const at = x => x.m ? x.m.side : x.side || (S.reveal || {}).side || 'suffix';
      for (const [sd, t, cls, n] of [['prefix', 'Prefixes', 'side-p', INFO.base.mp], ['suffix', 'Suffixes', 'side-s', INFO.base.ms]]) {
        const L = INFO.mods.filter(x => at(x) === sd), max = cap(n);
        h += head(cls, t, `<span class="pips" role="img" aria-label="${L.length} of ${max} used">${Array.from({ length: Math.max(max, L.length) }, (_, i) => `<i${i < L.length ? ' class="on"' : ''}></i>`).join('')}</span>${L.length < max ? `${max - L.length} open` : ''}`) + L.map(line).join('');
      }
      h += ext + '</tbody></table></div>';
      // the copied text may not say which mod came from an essence, so it can be set by hand
      if (STATE && STATE.rarity === 'rare' && !INFO.corrupted) { const ci = INFO.mods.findIndex(x => x.cr); h += `<details class="ess-pick"${ci >= 0 ? ' open' : ''}><summary>${isJewel() ? 'Liquid Emotion' : 'Essence or alloy'} mod on it?</summary><select id="it-ess" aria-label="${isJewel() ? 'Liquid Emotion' : 'Essence or alloy'} mod on the item"><option value="-1">None</option>${sideOpts(x => x.m, ci)}</select></details>`; }
    } else h += (imp || ext ? `<div class="scroll"><table class="it-mods"><tbody>${imp}${ext}</tbody></table></div>` : '') + '<p class="note">No prefixes or suffixes yet.</p>';
    if (INFO.mods.some(x => !x.m)) {
      const rv = S.reveal || {}; const noSide = INFO.mods.some(x => !x.m && !x.side);
      const bones = ENG.bonesFor(INFO.slug).filter(b0 => !(b0.maxIlvl != null && INFO.ilvl > b0.maxIlvl));
      const bosses = ['ulaman', 'amanamu', 'kurgal'].filter(k => ENG.bossOmenOk(k, INFO.slug));
      const curBone = rv.bone && bones.some(b0 => b0.name === rv.bone) ? rv.bone : (bones[0] ? bones[0].name : '');
      const opt = (v, t, cur) => `<option value="${v}"${v === (cur || '') ? ' selected' : ''}>${t}</option>`;
      h += `<div class="warnbox"><b>Unrevealed mod.</b> How was it made? That decides what the Well of Souls can offer.
        <div class="fgrid" style="margin-top:6px">
          <label class="f">Bone used<select id="rv-bone">${bones.map(b0 => opt(b0.name, b0.name.split(' ')[0] + (b0.name.startsWith('Ancient') ? ' (mods level 40+)' : ''), curBone)).join('')}</select></label>
          ${bosses.length ? `<label class="f">Boss omen used<select id="rv-boss">${opt('', 'None', rv.boss)}${bosses.map(k => opt(k, BOSS_LABEL[k], rv.boss)).join('')}</select></label>` : ''}
          ${noSide ? `<label class="f">Slot type<select id="rv-side">${opt('prefix', 'Prefix', rv.side)}${opt('suffix', 'Suffix', rv.side || 'suffix')}</select></label>` : ''}
        </div></div>`;
    }
    for (const w of INFO.warnings.slice(0, 4)) h += `<div class="warnbox">${esc(w)}</div>`;
    const unk = INFO.mods.filter(x => x.unk);
    if (unk.length) h += `<div class="warnbox">${unk.length === 1 ? 'One mod is' : unk.length + ' mods are'} not in my data. ${unk.length === 1 ? 'It counts' : 'They count'} as filling a slot, and plans treat ${unk.length === 1 ? 'it' : 'them'} as fair game to remove.${unk.some(x => x.guess) ? ' Prefix or suffix is a guess: Ctrl+Alt+C says which.' : ''}</div>`;
    if (INFO.unparsed.length) h += `<div class="warnbox">Not recognised, ignored: ${INFO.unparsed.slice(0, 4).map(esc).join('; ')}</div>`;
    h += copyNote() || aimHtml();
    v.innerHTML = h;
  }

  // ---------- targets ----------
  function famOptions(slug, ilvl, sel) {
    const fl = ENG.familyList(slug, ilvl).filter(f => f.fam === sel || !STATE || ENG.canRoll(slug, STATE.base, f.fam)).sort((a, b) => (a.side === b.side ? 0 : a.side === 'prefix' ? -1 : 1) || (DEM ? DEM.want(b, DEM.kind(slug)) - DEM.want(a, DEM.kind(slug)) : 0) || nameOf(a.fam, slug).localeCompare(nameOf(b.fam, slug)));
    let h = '', cur = null;
    for (const f of fl) {
      if (f.side !== cur) { if (cur) h += '</optgroup>'; cur = f.side; h += `<optgroup label="${f.side === 'prefix' ? 'Prefixes' : 'Suffixes'}">`; }
      h += `<option value="${esc(f.fam)}"${f.fam === sel ? ' selected' : ''}>${esc(nameOf(f.fam, slug))}${f.essOnly ? ` (${sureBy(slug)})` : f.desecOnly ? ' (desecrated)' : ''}</option>`;
    }
    return h + '</optgroup>';
  }
  function tierOptions(slug, ilvl, fam, sel) {
    const f = ENG.familyList(slug, ilvl).find(x => x.fam === fam); if (!f) return '';
    const tiers = f.tiers.filter(t => !t.desec || f.desecOnly || true);
    const seen = new Set(); let h = '';
    for (const t of tiers) {
      if (seen.has(t.tier)) continue; seen.add(t.tier);
      const ok = t.lvl <= ilvl;
      h += `<option value="${t.tier}"${t.tier === sel ? ' selected' : ''}${ok ? '' : ' disabled'}>${t.tier === 1 ? 'T1' : 'T' + t.tier + '+'} · ${esc((t.txt || '').replace(/\s*(?:\n|;)\s*/g, ' / ').replace(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g, '$1–$2'))}${ok ? '' : ' (needs ilvl ' + t.lvl + ')'}</option>`;
    }
    return h;
  }
  function renderTargets() {
    const v = $('#targets');
    if (!STATE) { v.innerHTML = '<p class="note">Paste an item first.</p>'; queueReroll(); return; }
    let h = S.goal !== 'exact' ? `<p class="note goal-mode"><b>Aiming for any good mod:</b> the plans count one more mod worth having, prefix or suffix, as a win. Change or add a mod below to aim for exact ones.</p>`
      : `<p class="note goal-mode"><b>${S.targets.some(t => t.nice) ? 'Aiming for the must-haves below. The others are a bonus.' : 'Aiming for the mods below, exactly.'}</b> <button class="btn small quiet" id="btn-anygoal" type="button">Aim for any good mod instead</button></p>`;
    const locks = ENG.blockReport(STATE, allT()).filter(b => b.locks.length);
    S.targets.forEach((t, i) => {
      const lk = locks.find(b => b.locks.some(x => x.fam === t.fam));
      const f = ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === t.fam);
      const have = STATE.mods.some(x => allT().some(r => r.fam === t.fam && r.ids.has(x.m.id)));
      const sel = `<select id="tf-${i}" data-i="${i}" class="tsel-f" aria-label="Target mod ${i + 1}">${famOptions(STATE.slug, STATE.ilvl, t.fam)}</select>
        <select id="tt-${i}" data-i="${i}" class="tsel-t" aria-label="Tier limit ${i + 1}">${tierOptions(STATE.slug, STATE.ilvl, t.fam, t.maxTier)}</select>${S.targets.length > 1 ? `<select id="tn-${i}" data-i="${i}" class="tsel-n" aria-label="Must-have or nice to have, mod ${i + 1}"><option value="">Must have</option><option value="1"${t.nice ? ' selected' : ''}${!t.nice && mustOf(S.targets).length < 2 ? ' disabled' : ''}>Nice to have</option></select>` : ''}`;
      const del = `<button class="btn small quiet tdel" data-i="${i}" type="button" aria-label="Remove target ${i + 1}">✕</button>`;
      // a mod the item has already is one line, open it to change the tier asked for
      h += have ? `<div class="trow on"><details><summary><span class="tick" aria-hidden="true">✓</span> ${esc(nameOf(t.fam, STATE.slug).replace(/^\+?#%? (to )?/, '').replace(/^./, x => x.toUpperCase()))} <span class="num">T${t.maxTier}${t.maxTier > 1 ? '+' : ''}${t.nice ? ' · nice to have' : ''}</span></summary>${sel}</details>${del}</div>`
        : `<div class="trow">${sel}${del}${lk ? `<div class="sd bad-t">${esc(textOf(lk))} has to come off first: only one mod of this kind fits</div>` : ''}${f && f.essOnly ? `<div class="sd">Only ${isJewel() ? 'a' : 'an'} ${sureBy()} adds it</div>` : f && f.desecOnly ? `<div class="sd">Desecrated only, ${esc(f.boss || '?')}</div>` : ''}</div>`;
    });
    if (!S.targets.length) h = '<p class="note">Add the mods the finished item should have.</p>';
    { const L = S.targets.map(t => ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === t.fam)).filter(Boolean);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i] !== L[j] && [...L[i].groups].some(g => L[j].groups.has(g))) h += `<p class="note bad-t">${esc(nameOf(L[i].fam, STATE.slug))} and ${esc(nameOf(L[j].fam, STATE.slug))} cannot be on one item together: remove one.</p>`; }
    v.innerHTML = h + withHtml(); renderIdeas();
    NOFIT = S.targets.length ? null : 'No wanted mod fits this item as it stands.'; queueReroll();
    renderLinks();
  }
  /** Same template rule as export_trade.py: numbers and ranges become #. */
  const tplOf = t => String(t).toLowerCase().replace(/\([+-]?\d+(?:\.\d+)?-[+-]?\d+(?:\.\d+)?\)|[+-]?\d+(?:\.\d+)?/g, '#');
  /** One mod's trade filters, a line at a time: [{ids, min}]. */
  function tradeParts(slug, t, better) {
    const row = [].concat(ENG.G[slug].pools.normal, ENG.G[slug].pools.desecrated).find(m => m.fam === t.fam && m.tier === t.maxTier), out = []; if (!row) return out;
    const rolls = ENG.lineRanges(row), txts = row.txt.split(/\s*;\s*|\n/);
    for (const [k, [ids]] of (TRADE_IDS[(row.p === 'desecrated' ? 'desecrated' : 'explicit') + '|' + tplOf(row.txt) + '|' + (row.stats || []).map(x => x.id).join(',')] || []).entries()) {
      if (!ids.length) continue;
      // the lowest roll asked for; "Adds # to #" is searched by its average, and a line that lowers something only has to be there
      const st = rolls[k] || [], lo = st.length ? st.reduce((s, x) => s + (better ? (x[0] + x[1]) / 2 : x[0]), 0) / st.length : 0, min = lo > 0 && !/\b(reduced|less)\b/i.test(txts[k] || '') ? Math.floor(lo * 100 + 1e-6) / 100 : null;
      out.push({ ids, min });
    }
    return out;
  }
  /** [{fam, maxTier}] -> stat filters using the lowest allowed tier's minimum roll. locked: only as a fractured mod. */
  function tradeStats(list, better, locked) {
    const all = new Map(), any = [], parts = t => tradeParts(STATE.slug, t, better).map(p => (locked ? { ids: p.ids.map(id => id.replace(/^explicit\./, 'fractured.')), min: p.min } : p));
    for (const t of list) {
      const mix = ENG.anyOf(t.fam);
      if (mix) { const filters = mix.flatMap(fam => parts({ fam, maxTier: t.maxTier }).flatMap(p => p.ids.map(id => (p.min == null ? { id } : { id, value: { min: p.min } })))); if (filters.length) any.push({ type: 'count', value: { min: 1 }, filters }); continue; }
      for (const { ids, min } of parts(t)) {
        if (ids.length > 1) any.push({ type: 'count', value: { min: 1 }, filters: ids.map(id => min == null ? { id } : { id, value: { min } }) });
        else all.set(ids[0], (all.get(ids[0]) || 0) + (min || 0));   // the site adds up mods with the same stat, so their minimums add up too
      }
    }
    return [{ type: 'and', filters: [...all].map(([id, min]) => min > 0 ? { id, value: { min: Math.round(min * 100) / 100 } } : { id }) }, ...any];
  }
  function tradeUrl(list, better) {
    const cat = ENG.G[STATE.slug].cat; const tf = { rarity: { option: 'rare' } }; if (cat) tf.category = { option: cat };
    const q = { query: { status: { option: 'securable' }, stats: tradeStats(list, better), filters: { type_filters: { filters: tf } } }, sort: { price: 'asc' } };
    return 'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(BUNDLE.prices.league) + '?q=' + encodeURIComponent(JSON.stringify(q));
  }
  /** The item's own mods as a trade search list. */
  const likeThis = () => STATE ? STATE.mods.filter(x => x.m && !x.de).map(x => ({ fam: x.m.fam, maxTier: x.m.tier })) : [];
  function renderLinks() {
    const v = $('#trade-links'); if (!STATE) { v.innerHTML = ''; return; }
    const link = (list, label) => `<a target="_blank" rel="noopener" href="${tradeUrl(list)}">${label}</a>`, cur = likeThis(), L = [];
    if (cur.length) L.push(link(cur, 'items like this one'));
    if (S.targets.length) L.push(link(mustOf(S.targets), 'finished item'));
    const h = L.length ? '<span class="note">Trade: ' + L.join(' · ') + '</span>' : '';
    v.innerHTML = h;
  }

  // ---------- plan ----------
  const OMEN_FX = {
    'Omen of Sinistral Exaltation': 'adds a prefix only', 'Omen of Dextral Exaltation': 'adds a suffix only',
    'Omen of Catalysing Exaltation': 'uses up the quality to favour what it boosts', 'Omen of Greater Exaltation': 'adds two mods',
    'Omen of Whittling': 'removes the lowest-level mod', 'Omen of Sinistral Erasure': 'removes a prefix only', 'Omen of Dextral Erasure': 'removes a suffix only',
    'Omen of Sinistral Annulment': 'removes a prefix only', 'Omen of Dextral Annulment': 'removes a suffix only',
    'Omen of Sinistral Coronation': 'adds a prefix only', 'Omen of Dextral Coronation': 'adds a suffix only',
    'Omen of Light': 'removes the desecrated mod only', 'Omen of Sinistral Necromancy': 'adds a prefix only', 'Omen of Dextral Necromancy': 'adds a suffix only',
    'Omen of Sinistral Crystallisation': 'removes a prefix only', 'Omen of Dextral Crystallisation': 'removes a suffix only',
    'Omen of the Sovereign': 'guarantees an Ulaman mod', 'Omen of the Liege': 'guarantees an Amanamu mod', 'Omen of the Blackblooded': 'guarantees a Kurgal mod',
    'Omen of Abyssal Echoes': 'lets you reroll the three offers once', 'Omen of Putrefaction': 'swaps every mod for a hidden one and corrupts the item'
  };
  function omenList(np) {
    if (!np) return [];
    const l = [].concat(np.fill ? [np.fill] : [], np.necro, np.boss ? [np.boss] : [], np.echoes ? ['Omen of Abyssal Echoes'] : [], np.light ? ['Omen of Light'] : [], np.exalt, np.dbl ? [PoE2Craft.DBL_OMEN] : [], np.cat ? [PoE2Craft.CAT_OMEN] : [], np.whittle ? ['Omen of Whittling'] : [], np.erase, np.annul, np.cryst || []);
    return [...new Set(l)];
  }
  const rangeTxt = t => String(t || '').replace(/\n/g, ' / ').replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, '$1\u2013$2');
  const shortGoal = t => goalName(t).replace(/ \u2014 need .*$/, '').replace(/ \((T1|T\d+ or better)\)$/, '').replace(/; /g, ' with ');
  /** What guarantees a mod on this kind of item: Liquid Emotions on a jewel, essences and alloys on the rest. */
  const isJewel = slug => ENG.JEWEL.test(slug || (STATE || {}).slug || ''), sureBy = slug => (isJewel(slug) ? 'Liquid Emotion' : 'essence or alloy');
  /** What an essence or alloy adds to this item, in words. */
  function forcedAll(name) { const op = ENG.OPS.get(name); try { return op ? ENG.forcedOptions(STATE.slug, op) : []; } catch (e) { return []; } }
  function forcedTxt(name) { const L = forcedAll(name); return L.length ? L.map(m => rangeTxt(m.txt)).join(' or ') : 'its own mod'; }
  /** What one omen does, plus when it applies if the route switches between two of them. */
  function omenLine(n, kind, now) {
    const alt = kind && kind.length > 1, side = /Sinistral/.test(n) ? 'prefix' : 'suffix';
    const when = /Crystallisation/.test(n) ? `if the mod you can spare is a ${side}` : `while a ${side} is still missing`;
    const lead = !alt ? '' : now === true ? `Use this one now (${when}): ` : now === false ? `Then switch to this one (${when}): ` : when + ': ';
    return { n, alt, now: now === true, fx: lead + (OMEN_FX[n] || '') };
  }
  /** Which Exalted Orb omen to use first on the item as it is now: the same rule the simulation follows, the side with
   *  the most missing target mods that still has a free slot (prefix on a tie). */
  function exaltNow(state, miss) {
    const [mp, ms] = ENG.maxSlots(state, 'rare'), [pc, sc] = ENG.counts(state), room = { prefix: mp - pc, suffix: ms - sc };
    const cnt = { prefix: 0, suffix: 0 }; miss.forEach(t => { if (room[t.side] > 0) cnt[t.side]++; });
    if (!cnt.prefix && !cnt.suffix) return null;
    return cnt.prefix >= cnt.suffix ? 'Sinistral' : 'Dextral';
  }
  /** An alloy over a reveal nobody wants, or the Mark of the Abyssal Lord: what goes, and what it is for. */
  function overGets(state, op, omens) {
    const sd = omens.length ? (/Sinistral/.test(omens[0]) ? 'prefix' : 'suffix') : null, X = (op === ENG.ABYSS ? ENG.removableIdx(state, { side: sd }) : ENG.givesUp(state, op, sd)).map(i => state.mods[i]), L = X.map(x => rangeTxt(x.m.txt));
    const bad = X.filter(x => TARGETS.some(t => t.ids.has(x.m.id))).map(x => rangeTxt(x.m.txt)), risk = bad.length ? ` Risk: it can take ${eitherOf(bad, 'or')}, which you want.` : '';
    const off = L.length === 1 ? `Removes ${L[0]}` : L.length ? `Removes one of these at random: ${L.join(', ')}` : `Removes one random ${sd || 'mod'}`;
    return op === ENG.ABYSS ? `${off}. The Mark of the Abyssal Lord takes a free prefix or suffix slot. A bone then always replaces the Mark and nothing else, and offers no low tiers.${risk}`
      : `${off}. That clears the way for another bone, for far less than Omen of Light. What it adds (${forcedTxt(op)}) is only filler.${risk}`;
  }
  /** A Flux on this item (op, Void Flux unless given): what it turns into what. With no such resistance on it yet: what the orb does. */
  const fluxEl = op => (ENG.FLUXES[op || ENG.FLUX] || 'Chaos').toLowerCase(), fluxFrom = op => ['fire', 'cold', 'lightning'].filter(e => e !== fluxEl(op)).join(', ').replace(/, (\w+)$/, ' or $1');
  function fluxGets(state, op) {
    const M = ENG.fluxMap(state.slug, op), L = ENG.fluxable(state, op).map(i => state.mods[i].m), to = [...new Set(L.map(m => rangeTxt(M.get(m.id).txt)))];
    return !L.length ? `Turns ${fluxEl(op) === 'chaos' ? 'an elemental' : 'a ' + fluxFrom(op)} resistance into ${fluxEl(op)} resistance.` : L.length < 2 ? `Turns ${rangeTxt(L[0].txt)} into ${to[0]}. The new number is rolled in that range.` : `Turns one of these at random into ${fluxEl(op)} resistance (${to.join(' or ')}): ${L.map(m => rangeTxt(m.txt)).join(', ')}.`;
  }
  /** The mods a Flux turns into the goal, worth taking on this step when the goal itself does not come up. brief: for the box over the game. */
  function fluxTake(nx, brief) {
    if (!nx || !nx.fluxTo) return ''; const ids = nx.fluxTo.ids, op = nx.fluxTo.op, el = fluxEl(op), P = ENG.G[STATE.slug].pools, bone = (ENG.OPS.get(nx.op) || {}).kind === 'desecration_bone', hyb = (bone || nx.op === PoE2Craft.REVEAL_OP) && P.desecrated.some(m => ids.has(m.id)), max = /^Max/.test(nx.fluxTo.fam);
    const low = P.normal.filter(m => ids.has(m.id)).sort((a, b) => b.tier - a.tier)[0], n = low && !(bone ? nx.omens.some(o => Object.values(PoE2Craft.BOSS_OMEN).includes(o)) : hyb && (STATE.reveal || {}).boss) && (/\d+/.exec(low.txt) || [])[0], ele = n ? `${max ? 'maximum ' : ''}${fluxFrom(op)} resistance of ${n}% or more` : '';
    const L = [hyb ? (el === 'chaos' ? 'an elemental and chaos resistance' : `a ${fluxFrom(op)} and chaos resistance`) : '', ele].filter(Boolean).join(', or ');
    return !L ? '' : brief ? `${hyb && !bone ? 'If not, take' : 'Also good:'} ${L}. ${op} makes it ${el}.` : bone ? `At the reveal ${L} counts too: a ${op} turns it into the ${el} resistance you want.` : `${hyb ? 'If that is not offered, take' : 'Also good:'} ${L}. A ${op} then turns it into the ${el} resistance you want.`;
  }
  /** Astrid's Creativity: what it does and what it costs beyond its price. */
  const runeMove = () => ({ use: ENG.ASTRID, on: 'in an empty socket', gets: 'Lets the item hold a second essence or alloy mod. No socket yet? An Artificer\u2019s Orb adds one, and its price is counted here.', after: 'The rune keeps that socket for good, and a character can wear only one item with it.' });
  /** The route as separate moves, one orb or one visit each: {k, use, on, omens:[{n,fx}], when, gets, then, slot, cost, share}.
   *  U = what the simulation did on this item (r.used): moves it never needed are left out and the rest follow its order. */
  function planMoves(p, state, np, U) {
    const T = PoE2Craft.TIER_NAMES, L = []; np = np || {}; let k = '';
    const used = x => !U || ENG.useOf(U, x), did = op => !U || !U.k.open || !!U.k.open.ops[op];
    const push = o => L.push(Object.assign({ k, omens: [] }, o));
    const miss = ENG.missingTargets(state, TARGETS), sure = [p.opener && p.opener.startsWith('ess:') ? p.opener.slice(4) : null, p.forcedOp].filter(Boolean).map(forcedAll).filter(L => L.length === 1).map(L => L[0].id);
    // a mod an essence or alloy guarantees is not something to look for in the random steps
    const rest = miss.filter(t => !sure.some(i => t.ids.has(i))), list = (rest.length ? rest : miss).map(shortGoal).join(' or '), good = (rest.length ? rest : miss).find(t => t.anyGood && t.mods.length > 1), goodOff = good && good.again.length ? Object.assign({}, good, { mods: good.mods.concat(good.again.filter(m => !good.mods.includes(m))).sort((x, y) => y.want - x.want || y.w - x.w) }) : good;
    const names = L => L.map(shortGoal), either = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' or ' + L[L.length - 1], wantNow = names(TARGETS.filter(t => !t.anyGood && ENG.targetSatisfied(state, t)));
    const om = l => (l || []).map(n => omenLine(n, l)), junkEx = 'a mod you do not want';
    const ess = op => ({ slot: true, gets: forcedAll(op).length > 1 ? `Adds one of these at random: ${forcedTxt(op)}` : `Adds ${forcedTxt(op)}, guaranteed` });
    if (p.smart && state.rarity === 'rare') return smartMoves(p, state, U, list, om, ess);
    k = 'open';
    if (state.rarity === 'normal' || state.rarity === 'magic') {
      const es = p.opener && p.opener.startsWith('ess:') ? p.opener.slice(4) : null;
      if (p.opener === 'alch') push({ use: 'Orb of Alchemy', gets: 'Turns it rare with 4 random mods.' });
      else {
        const orb = k => PoE2Craft.openOrb(k, es ? 0 : p.to), tr = orb('transmute');
        if (state.rarity === 'normal') push({ use: tr, gets: es ? 'Turns it magic, which essences need.' : 'Turns it magic with 1 random mod.' });
        if (es) push(Object.assign({ use: es }, ess(es), { gets: `Adds ${forcedTxt(es)}, guaranteed. The item turns rare.` }));
        else {
          if (did(orb('augment'))) push({ use: orb('augment'), when: 'Only if it has 1 mod', gets: 'Adds a second random mod.' });
          push({ use: orb('regal'), gets: 'Turns it rare and adds a random mod.' });
        }
      }
    }
    k = 'frac'; if (p.fracture) push({ use: 'Fracturing Orb', when: wantNow.length || list ? `Once it has 4 or more mods and one of them is ${either(wantNow.length ? wantNow : names(miss.filter(t => !t.anyGood)).length ? names(miss.filter(t => !t.anyGood)) : ['a good one'])}` : 'Once it has 4 or more mods', gets: 'Locks one random mod for good.' });
    /** The wanted mods an orb that removes at random can take. */
    const riskTxt = (sd, safe) => { const w = names(TARGETS.filter(t => ENG.targetSatisfied(state, t) && (!sd || t.side === sd) && !state.mods.some(x => t.ids.has(x.m.id) && (x.fr || (safe && safe(x)))))); return w.length ? `Risk: it can take ${w.length < 2 ? w[0] : `one of the ${w.length} ${sd === 'prefix' ? 'prefixes' : sd ? 'suffixes' : 'mods'} you want (${either(w)})`}.` : ''; };
    k = 'desec';
    const lich = good && p.desec && p.desec.boss && good.mods.filter(m => m.boss === p.desec.boss), offer = lich && lich.length ? Object.assign({}, good, { mods: lich }) : null;
    // only what this orb can land: one side when an omen or the free slots say so
    const goodAt = l => { if (!good || !good.both) return good; const o = ENG.openOn(state), n = (l || []).length === 1 ? (/Sinistral/.test(l[0]) ? 'prefix' : 'suffix') : state.rarity !== 'rare' || p.fix === 'annul' ? null : o.suffix <= 0 && o.prefix > 0 ? 'prefix' : o.prefix <= 0 && o.suffix > 0 ? 'suffix' : null, L = n && good.mods.filter(m => m.side === n); return L && L.length ? Object.assign({}, good, { mods: L }) : good; };
    const pickOne = good ? `Three mods are offered. Take one of these${good.mods.length > 1 ? ', the higher on the list the better' : ''}:` : `Take ${list || 'a wanted mod'} if it is one of the three offered.`;
    // nothing wanted offered: name the kinds worth taking on this very item, the ones that shut out the most junk
    const elseTake = (side, floor, boss) => {
      const later = used('fill') || used('blk') || used('cat'), L = later ? ENG.blockerList(state, ENG.wantSet(TARGETS), { side, floor, boss }).slice(0, 4) : [];
      const nm = x => nameOf(x.fam, state.slug).replace(/^#%?\s+(to\s+)?/, '').replace(/ # to #/, '').replace(/^of /, '% of ');
      const x = niceTake(state, side), rest = L.length ? `If not, take the first of these on offer: ${L.map(nm).join(', ')}. They are the most useful of what can show up.` : 'If not, keep the most useful one.';
      return (x ? x.slice(1) + ' ' + rest.replace(/^If not/, 'Failing that') : rest) + ' Skip a low roll of a mod you want: it blocks the good one.';
    };
    if (p.desec && p.desec.reveal) push({ use: 'Reveal the hidden mod', on: 'at the Well of Souls', free: true, omens: p.desec.echoes ? om(['Omen of Abyssal Echoes']) : [], gets: pickOne, good: offer || good, after: elseTake((state.mods.find(ENG.isUnrevealed) || { m: {} }).m.side, (state.reveal || {}).floor, (state.reveal || {}).boss) });
    else if (p.desec) {
      const l = [].concat(np.necro || []), bs = l.length !== 1 ? null : /Sinistral/.test(l[0]) ? 'prefix' : 'suffix', bf = state.rarity === 'rare' && (bs ? !ENG.openOn(state)[bs] : !roomOn(state)), oms = om(l).concat(p.desec.boss ? om([PoE2Craft.BOSS_OMEN[p.desec.boss]]) : []);
      if (p.desec.redo) { k = 'over'; push({ use: p.desec.redo, when: 'Only if the reveal had nothing you want', gets: overGets(state, p.desec.redo, []), slot: true }); k = 'desec'; }
      push({ use: p.desec.bone, omens: oms, gets: ENG.markIdx(state) >= 0 ? 'Takes the Mark off and adds one hidden mod in its place.' : `${bf ? `The item is full, so it removes one random ${bs || 'mod'} first. The hidden mod is the same kind (prefix or suffix).` : 'Adds one hidden mod.'} One per item.`, then: bf && ENG.markIdx(state) < 0 ? riskTxt(bs) : '' });
      push({ use: 'Reveal the hidden mod', on: 'at the Well of Souls', free: true, omens: p.desec.echoes ? om(['Omen of Abyssal Echoes']) : [], gets: pickOne, good: offer || goodAt(l), after: elseTake(bs, (ENG.OPS.get(p.desec.bone) || {}).floor, p.desec.boss) });
    }
    if (p.free && p.free.rune) { k = 'rune'; push(runeMove()); }
    else if (p.free) {
      k = 'free'; const x = state.mods[ENG.craftedIdx(state)], nm = x ? rangeTxt(x.m.txt) : 'the essence mod';
      if (p.free.annul) push({ use: p.free.op, omens: om(np.annul), gets: `You are after ${nm} coming off, which frees the ${isJewel() ? 'emotion' : 'essence'} slot.` });
      else {
        push({ use: p.free.op, on: 'on the essence mod', gets: p.free.up ? 'Marks the essence mod to go up a tier.' : `Marks ${nm} to be replaced.` });
        push({ use: 'Reforge', on: 'at the Reforging Bench', free: true, gets: (p.free.up ? 'The mod goes up a tier and is locked in for good.' : 'A random locked (fractured) mod takes its place.') + ' That frees the essence slot. Once per item.' });
      }
    }
    if (p.forcedOp) {
      const cr = np.cryst || [], sd = !p.cryst || cr.length !== 1 ? null : /Sinistral/.test(cr[0]) ? 'prefix' : 'suffix';
      k = 'prep'; if (p.cryst) push({ use: T.exalt[p.t], omens: om(np.exalt), when: 'Only if there is no unwanted mod to give up', gets: 'Adds a throwaway mod for the next step to remove.' });
      // only what can make room comes off: with three suffixes on, a suffix alloy never takes a prefix
      const now = state.rarity === 'rare' && !(p.free && p.free.annul) ? ENG.givesUp(state, p.forcedOp, sd).map(i => state.mods[i]) : [], up = now.length ? now : null;
      const from = sd || (up && up.every(x => x.m.side === up[0].m.side) ? up[0].m.side : null), one = up && up.length === 1 && !L.length && !ENG.isUnrevealed(up[0]) ? rangeTxt(up[0].m.txt) : '';
      k = 'forced'; push(Object.assign({ use: p.forcedOp }, ess(p.forcedOp), { omens: om(cr), gets: `Removes ${one || `one random ${from || 'mod'}`}, then adds ${forcedTxt(p.forcedOp)}, guaranteed.`, then: riskTxt(from, x => (x.cr && p.free && p.free.up) || (up && !up.includes(x))) }));
    }
    k = 'cat';
    if (p.cat) {
      if (p.catN) push({ use: `${p.catN} \u00d7 ${p.cat}`, unit: p.cat, n: p.catN, gets: `Brings quality to 20%.${state.rarity === 'rare' ? '' : ' Far cheaper before the item is rare.'}` });
      push({ use: T.exalt[p.t], omens: om([PoE2Craft.CAT_OMEN]), gets: `Leans toward what the quality boosts. These odds are an estimate.${good ? ' You want one of these:' : list ? ` You want ${list}.` : ''}`, good: goodAt(np.exalt) });
    }
    k = 'blk'; if (p.blk) push({ use: 'Exalted Orb', omens: om(np.fill ? [np.fill] : []), when: `Until every ${np.fillSide || 'unwanted'} slot is full`, gets: 'Fills the side you want nothing on, so later orbs land on the other.' });
    const exOm = (l) => { const first = (l || []).length > 1 ? exaltNow(state, miss) : null; if (!first) return om(l);
      return l.slice().sort((a, b) => (b.includes(first) ? 1 : 0) - (a.includes(first) ? 1 : 0)).map(n => omenLine(n, l, n.includes(first))); };
    k = 'fill'; push({ use: T.exalt[p.t], omens: exOm(np.exalt).concat(np.dbl ? [{ n: PoE2Craft.DBL_OMEN, fx: 'adds two mods; only while two slots are open' }] : []), when: 'Repeat until it hits or the item is full', gets: good ? 'You want one of these:' : `You want ${list || 'the missing mod'}.`, good: goodAt(np.exalt) });
    if (p.forge != null) {
      k = 'forge'; const fl = ENG.FORGE_TIERS[p.forge].floor;
      if (p.forgeAll) {
        const nm = ENG.forgeMarks(state, TARGETS).length;
        push({ use: (nm > 1 ? nm + ' × ' : '') + p.forgeName, unit: p.forgeName, n: nm > 1 ? nm : null, on: 'on every mod you do not want', when: 'Only if the item is full and still missing a mod', gets: `One on each${nm > 1 ? ` (${nm} now)` : ''}: the one reforge then rerolls every slot you do not need.` });
        push({ use: 'Reforge', on: 'at the Reforging Bench', free: true, gets: `Random fractured mods${fl > 1 ? ' (level ' + fl + '+)' : ''} replace every marked one. Once per item.${good ? ' You want one of these:' : list ? ` You want ${list}.` : ''}`, good: goodOff });
      } else {
        push({ use: p.forgeName, on: `on ${junkEx}`, when: 'Only if the item is full and still missing a mod', gets: 'Marks that mod to be replaced.' });
        push({ use: 'Reforge', on: 'at the Reforging Bench', free: true, gets: `A random fractured mod${fl > 1 ? ' (level ' + fl + '+)' : ''} replaces it. Once per item.${good ? ' You want one of these:' : list ? ` You want ${list}.` : ''}`, good });
      }
    }
    k = 'flux'; if (p.flux) push({ use: p.fluxOp || ENG.FLUX, when: 'Once it has a resistance it is sure to turn', gets: fluxGets(state, p.fluxOp) });
    k = 'fix';
    if (p.fix === 'chaos') push({ use: T.chaos[p.tc], omens: om(p.whittle && np.whittle !== false ? ['Omen of Whittling'] : []).concat(om(np.erase)), when: 'Only if the item is full and still missing a mod', gets: `Swaps one random mod. ${CHAOS_CAP} at most.${good ? ' You want one of these:' : list ? ` You want ${list}.` : ''}`, good: goodOff });
    else if (p.fix === 'annul') push({ use: 'Orb of Annulment', omens: om(np.annul), when: 'Only if the item is full and still missing a mod', gets: 'Removes one mod to open a slot.' });
    const at = x => (U && U.k[x] ? U.k[x].at / U.k[x].runs : 0), keep = L.filter(x => used(x.k));
    if (U) keep.sort((a, b) => at(a.k) - at(b.k));
    const pi = keep.findIndex(x => x.k === 'prep'), fi = keep.findIndex(x => x.k === 'forced'); if (pi > fi && fi >= 0) keep.splice(fi, 0, keep.splice(pi, 1)[0]);   // the spare mod always goes on first
    if (U && keep[0] && /^(forge|fix)$/.test(keep[0].k) && U.k[keep[0].k] && U.k[keep[0].k].runs / U.N > 0.95) keep[0].when = '';   // already true of the item on the page
    // two free slots and an Exalted Orb of any kind next: one orb can fill both
    { const i = keep.findIndex(m => m.k === 'fill'), f = keep[i];
      if (f && !np.dbl && !p.blk) {
        const [mp, ms] = ENG.maxSlots(state, 'rare'), [pc, sc] = ENG.counts(state), side = (np.exalt || []).length === 1 ? (/Sinistral/.test(np.exalt[0]) ? 'p' : 's') : null;
        const started = state.rarity === 'rare' ? 0 : p.opener === 'alch' ? 4 - pc - sc : p.opener && p.opener.startsWith('ess:') ? 2 - pc - sc : 3 - pc - sc;
        const before = started + keep.slice(0, i).filter(m => m.use === (p.desec && p.desec.bone) || (m.k === 'cat' && !m.unit)).length;
        const room = (side === 'p' ? mp - pc : side === 's' ? ms - sc : mp + ms - pc - sc) - before, omen = ENG.price(PoE2Craft.DBL_OMEN), orb = ENG.price(f.use);
        if (room >= 2) f.tip = { n: PoE2Craft.DBL_OMEN, t: `${room === 2 ? 'Two slots are' : 'Two or more slots are'} free: one orb then adds two mods. ${omen == null || orb == null ? '' : orb > omen ? `Saves ${money(orb - omen)} against using two orbs.` : `Costs ${money(omen - orb)} more than a second orb.`}` };
      } }
    for (const m of keep) {
      m.share = U && U.k[m.k] ? U.k[m.k].runs / U.N : 1;
      const list = [m.unit || m.use].concat(m.omens.length > 1 && m.omens[0].alt ? [m.omens[0].n].concat(m.omens.slice(1).filter(o => !o.alt).map(o => o.n)) : m.omens.map(o => o.n));
      const pr = m.free ? list.slice(1).map(n => ENG.price(n)) : list.map((n, q) => { const v = ENG.price(n); return v == null ? null : v * (q === 0 && m.n ? m.n : 1); });
      m.cost = pr.some(v => v == null) ? null : pr.reduce((a, b) => a + b, 0);
    }
    return keep;
  }
  /** The adaptive plan as moves: the one to use now, then the others it may ask for, with how often each comes up. */
  function smartMoves(p, state, U, list, om, ess) {
    const hid = state.mods.some(ENG.isUnrevealed), a = hid ? null : p.smart.act(state), L = ENG.smartUse(U), now = a && { op: a.op, omens: a.omens, k: a.k }, N = TARGETS.length, out = [];
    const reveal = o => ({ use: 'Reveal the hidden mod', on: 'at the Well of Souls', free: true, omens: o.includes('Omen of Abyssal Echoes') ? om(['Omen of Abyssal Echoes']) : [], gets: `Take ${list || 'a wanted mod'} if it is one of the three offered.`, after: `${niceTake(state)} Failing that, skip low rolls of a mod you want: they block the good one.`.trim() });
    for (const x of (now ? [now] : []).concat(L)) {
      const op = ENG.OPS.get(x.op) || {}, kind = op.kind, bone = kind === 'desecration_bone', o = x.omens.filter(n => !bone || n !== 'Omen of Abyssal Echoes'), first = x === now, aim = first ? ` You want ${list}.` : '';
      const m = { k: x.k || 'fill', use: x.op, omens: om(o).map(y => Object.assign(y, { alt: false, fx: OMEN_FX[y.n] || y.fx })), share: 1,
        when: first ? '' : `${x.each >= 1.5 ? `About ${Math.round(x.each)} an item` : x.each >= 0.75 ? 'About one an item' : `On ${pctf(x.each, 0)} of items`}, mostly with ${x.had} of ${N} on` };
      if (kind === 'exalt') m.gets = `${o.includes(PoE2Craft.DBL_OMEN) ? 'Adds two random mods.' : 'Adds a random mod.'}${aim}`;
      else if (kind === 'chaos') m.gets = 'Swaps one random mod.' + aim;
      else if (kind === 'annul') m.gets = o.includes('Omen of Light') ? 'Takes the desecrated mod off.' : 'Takes one random mod off, to make room or clear junk.';
      else if (kind === 'fracture') m.gets = 'Locks one random mod for good.';
      else if (kind === 'flux') m.gets = fluxGets(state, x.op);
      else if (kind === 'rune') Object.assign(m, runeMove());
      else if (bone) m.gets = first && ENG.markIdx(state) >= 0 ? 'Takes the Mark off and adds one hidden mod in its place.' : 'Adds one hidden mod. One per item.';
      else if (x.k === 'over' || x.op === ENG.ABYSS) Object.assign(m, { slot: true, gets: overGets(state, x.op, x.omens) });
      else if (/^forge/.test(kind)) Object.assign(m, { on: 'on a mod you do not want', gets: 'Marks that mod. Then reforge it at the Reforging Bench: a random locked (fractured) mod takes its place. Once per item.' });
      else if (kind === 'perfect_essence_or_alloy') Object.assign(m, ess(x.op), { gets: `Removes one random mod, then adds ${forcedTxt(x.op)}, guaranteed.` });
      else continue;
      const pr = [m.use].concat(m.omens.map(y => y.n)).map(n => ENG.price(n)); m.cost = pr.some(v => v == null) ? null : pr.reduce((u, v) => u + v, 0); out.push(m); if (bone && first) out.push(Object.assign(reveal(x.omens), { cost: x.omens.includes('Omen of Abyssal Echoes') ? ENG.price('Omen of Abyssal Echoes') : 0, share: 1, k: 'desec', now: true }));
    }
    if (hid) out.unshift(Object.assign(reveal([]), { cost: 0, share: 1, k: 'desec', now: true }));   // a hidden mod comes first, whatever the plan would do next (the box over the game named an orb here)
    if (out[0] && now) out[0].now = true;
    return out;
  }
  /** When to stop: said once, after the last step. */
  function planEnd(p, U) {
    if (p.smart) return { n: TARGETS.length, done: TARGETS.map(shortGoal).join(', '), stop: fallEx() ? 'the next step says a white base is cheaper than saving this one' : 'the next step says another item is cheaper than saving this one' };
    const fix = p.fix !== 'none' && (!U || ENG.useOf(U, 'fix'));
    return { n: TARGETS.length, done: TARGETS.map(shortGoal).join(', '), stop: p.fix === 'chaos' && fix ? `the ${CHAOS_CAP === 1 ? 'Chaos Orb is' : CHAOS_CAP + ' Chaos Orbs are'} used and a mod is still missing` : 'the item is full and a mod is still missing' };
  }
  /** Why this mod is the one to mark (worded in craft_engine.js). brief: for the box over the game. */
  function markWhy(d, brief) {
    const at = i => STATE.mods[i], x = d.choices && at(d.victimIdx); if (!x || !x.m) return '';
    const good = GOOD_FOR(), f = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base).find(y => y.fam === x.m.fam), T = f ? f.tiers.filter(t => good.has(t.id)).map(t => t.tier) : [];
    return PoE2Craft.markReason({ list: d.choices.map(c => ({ me: c.idx === d.victimIdx, p: c.p, up: c.up, v: c.v, get: c.get, lose: c.lose, side: at(c.idx).m.side, name: itemLine(c.idx) })), tier: x.m.tier, cut: T.length ? Math.max(...T) : 0, full: !roomOn(STATE), all: d.allHit, brief, mine: mineOn() });
  }
  /** One move on the page. n = its number, first = the engine's look at the very next move (its odds and what it replaces). */
  function moveHtml(m, n, first, now) {
    const cost = m.free && !m.omens.length ? 'free' : m.cost == null ? 'no price' : moneyLike(m.cost, COST_REF), each = n => { const p = m.cost > 0 && m.omens.length ? ENG.price(n) : null; return p > 0 ? ` <span class="num">${moneyLike(p, COST_REF)}</span>` : ''; };
    const pic = ico(m.unit || m.use, 'orb');
    return `<li class="mv${now ? ' now' : ''}${pic ? ' pic' : ''}">${pic ? `<span class="mv-i">${pic}${n ? `<span class="mv-n" aria-hidden="true">${n}</span>` : ''}</span>` : `<span class="mv-n" aria-hidden="true">${n || '•'}</span>`}<div class="mv-b">
      ${m.when ? `<p class="mv-when">${esc(m.when)}</p>` : ''}
      <p class="mv-use"><b>${esc(m.use)}</b>${m.on ? ' ' + esc(m.on) : ''}${m.slot ? ' <span class="pill acc" title="' + (isJewel() ? 'A jewel holds one Liquid Emotion mod' : 'An item holds one essence or alloy mod, or two with Astrid\u2019s Creativity') + '">takes the ' + (isJewel() ? 'emotion' : 'essence') + ' slot</span>' : ''}</p>
      ${m.omens.map(o => `<p class="mv-om">${ico((PoE2Craft.CAT_USE.exec(o.n) || [])[2] || o.n, 'sm')}<span><b>${o.alt ? 'With' : PoE2Craft.CAT_USE.test(o.n) ? 'First use' : 'First turn on'} ${esc(o.n)}</b>${each(o.n)} ${esc(o.fx)}</span></p>`).join('')}
      ${m.tip ? `<p class="mv-om mv-tip">${ico(m.tip.n, 'sm')}<span><b>Worth adding: ${esc(m.tip.n)}</b> ${esc(m.tip.t)}</span></p>` : ''}
      ${first && first.victimIdxs && first.victimIdxs.length > 1 ? `<p class="mv-gets">Put one on each: ${first.victimIdxs.map(i => `<b>${itemLine(i)}</b>`).join(', ')}.</p>` : ''}${m.gets ? `<p class="mv-gets">${esc(m.gets)}</p>` : ''}${m.good ? goodList(m.good, first) : ''}${m.after ? `<p class="mv-gets">${esc(m.after)}</p>` : ''}
      ${first && first.victim ? `<p class="mv-gets">Put it on <b>${first.victimIdx != null && itemLine(first.victimIdx) ? itemLine(first.victimIdx) : esc(rangeTxt(first.victim))}</b>. ${markWhy(first)}</p>` : ''}
      ${m.then ? `<p class="mv-then">${esc(m.then)}</p>` : ''}
      ${first && (first.hit >= 0.0005 || first.flux) || m.share < 0.95 ? `<p class="mv-share">${[first && first.hit >= 0.0005 ? `${ten(first.hit)}<b class="num">${pctf(first.hit)}</b> to hit` : '', first && first.flux ? `<b class="num">${pctf(first.flux)}</b> for one ${first.fluxTo.op} can turn` : '', m.share < 0.95 ? `needed in ${pctf(m.share, 0)} of tries` : ''].filter(Boolean).join(' · ')}</p>` : ''}
    </div><span class="mv-c num"><small>This step</small>${cost}</span></li>`;
  }
  /** Put the engine's next move on the matching step (normally the first one). */
  function nowAt(M, first) { if (!first) return -1; const i = M.findIndex(m => (m.unit || m.use) === first.op || (first.op === PoE2Craft.REVEAL_OP && /^Reveal/.test(m.use))); return i; }
  /** The one move to show: the engine's next move on this item, in the plan's words. Nothing past it is shown or copied (owner's rule, 28 Dec 2026):
   *  every roll changes what comes after. A mark does not show on a copied item, so the visit to the bench belongs to the same move. */
  function theMove(r, nx) {
    const M = planMoves(r.p, STATE, r.omens, r.used), at = nowAt(M, nx), m = at >= 0 ? M[at] : nx ? { use: nx.op, free: nx.op === PoE2Craft.REVEAL_OP } : M.find(x => x.now) || M[0]; if (!m) return null;
    if (nx && nx.k === 'over') m.gets = overGets(STATE, nx.op, nx.omens);
    if (nx && nx.victimIdxs && nx.victimIdxs.length > 1) m.gets = '';   // moveHtml names the mods
    const mv = Object.assign({ gets: '', omens: [] }, m, nx ? Object.assign(nx.omens.includes(PoE2Craft.DBL_OMEN) ? { tip: null } : {}, { omens: nx.omens.map(n => omenLine(n)), cost: nx.cost, when: '' }) : {}, { share: 1 });
    const fx = fluxTake(nx); if (fx) mv.gets += ' ' + fx;
    const b = at >= 0 && M[at + 1]; if (b && b.use === 'Reforge' && b.k === m.k) { mv.then = 'Reforge it at the Reforging Bench before you copy the item again. ' + b.gets.replace(/ You want one of these:$/, ''); if (b.good) { mv.good = b.good; mv.gets = (mv.gets + ' You want one of these:').trim(); } }
    return mv;
  }
  function movesHtml(r, first) {
    const mv = theMove(r, first), e = planEnd(r.p, r.used), sureOp = !!(r.p.forcedOp && first && first.op === r.p.forcedOp), any = !sureOp && !(mv && mv.good) && TARGETS.find(t => t.anyGood && t.mods.length > 1);
    return `${mv ? `<ol class="moves">${moveHtml(mv, 1, first, true)}</ol>${howMove(first)}` : ''}${any ? `<div class="mv-end mv-hits"><b>A hit is one of these</b>${goodList(any, first)}</div>` : ''}
      <p class="mv-end mv-again">Then ${copyTxt()}</p>
      <p class="mv-end good"><b>Done</b> when ${esc(doneTxt(r.p, !sureOp && (mv && mv.good || any) ? [{ good: 1 }] : [], e))}.</p><p class="mv-end bad">${r.p.smart ? (fallEx() ? '<b>Start again</b> with a white base' : '<b>Start again</b> with another item') : '<b>Stop</b>'} when ${esc(e.stop)}.${r.p.smart ? '' : mineOn() ? ' Use it as it is.' : ' Sell or vendor it.'}</p>`;
  }
  let HOW_OPEN = false;   // left open, it stays open from one step to the next
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.matches && d.matches('.cr .mv-how') && d.isConnected) HOW_OPEN = d.open; }, true);
  /** Why this move, in a sentence or two, for someone who does not know the orbs (the words are in guide.js, for room). alt: the next best route. */
  function whyMove(r, nx, alt) {
    if (!window.craftWhy || !nx) return ''; const [mp, ms] = ENG.maxSlots(STATE, 'rare');
    const t = window.craftWhy({ el: ENG.FLUXES[nx.op], kind: nx.k === 'over' ? 'over' : nx.op === ENG.ABYSS ? 'mark' : kindOf(nx.op) === 'desecration_bone' && ENG.markIdx(STATE) >= 0 ? 'onmark' : kindOf(nx.op), two: (nx.omens || []).includes(PoE2Craft.DBL_OMEN), rarity: STATE.rarity, open: STATE.rarity === 'rare' ? mp + ms - STATE.mods.length : null, good: goodOn(), p: r.A0.p, alt: alt && alt.A0 && alt.A0.p > 0 ? alt.A0.p : null });
    const k = !IS_EX && window.craftRecLine ? window.craftRecLine(S.hits || [], kindOf(nx.op)) : '';
    return (t ? `<p class="mv-why"><b>Why this:</b> ${esc(t)}</p>` : '') + (k ? `<p class="mv-why mv-rec"><b>Track record:</b> ${esc(k)}</p>` : '');
  }
  /** The same move, press by press in the game. */
  function howMove(nx) {
    const h = window.craftHow && nx ? window.craftHow({ kind: kindOf(nx.op), use: nx.op, omens: nx.omens || [], marks: (nx.victimIdxs || []).length }) : [];
    return h.length ? `<details class="mv-how"${HOW_OPEN ? ' open' : ''}><summary>How to do it in game</summary><ol>${h.map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>` : '';
  }
  /** The mods a plan for one more good mod counts as a hit, by name and lowest roll, best first. */
  const modLine = m => `${m.txt} (T${m.tier}${m.tier > m.best ? ' or better' : ''})`;
  const oddsTxt = p => p < 0.001 ? 'under 0.1%' : pctf(p);
  /** What a mod needs before it does anything (COND): [words, short name, what it needs], undefined for one that always works. */
  const condOf = t => COND.find(([re]) => re.test(String(t || ''))), condSay = L => [...new Set(L)].map(c => `<p class="note slot-note"><b>${esc(c[1][0].toUpperCase() + c[1].slice(1))}</b> ${esc(c[2])}.</p>`).join('');
  /** The same for the mods on the item and the exact ones asked for. */
  const condNote = () => condSay((STATE ? STATE.mods.map(x => x.m && condOf(x.m.txt)) : []).concat(TARGETS.filter(t => !t.anyGood).map(t => condOf((((ENG.familyList(STATE.slug, STATE.ilvl).find(f => f.fam === t.fam) || {}).tiers || [])[0] || {}).txt))).filter(Boolean)) + (STATE ? STATE.mods.filter(x => x.m && idle(STATE, x.m)).map(x => `<p class="note slot-note"><b>Not counted as good here:</b> ${esc(rangeTxt(x.m.txt))}. ${idleWhy(STATE, x.m)}</p>`).join('') : '');
  /** Under the hits of a move: what the ones it can land need. When a lich omen makes sure of one of those and nothing else, also how likely the best mod that always works is without that omen, and what another lich would give. */
  const LICHES = Object.values(PoE2Craft.BOSS_OMEN);
  function condHits(L, nx) {
    const on = nx ? L.filter(x => x.p) : L, C = on.map(x => condOf(x.m.txt)).filter(Boolean); if (!C.length) return '';
    const lich = LICHES, om = (nx && nx.omens) || []; let h = '';
    if (plainBone(nx)) h = on.filter(x => x.m.boss && NICHE.test(x.m.txt)).map(x => `<p class="note slot-note"><b>Keeping it for a build with ${esc(condOf(x.m.txt)[1])}?</b> ${esc(PoE2Craft.BOSS_OMEN[x.m.boss])} makes sure of that one, but shuts out the better mods.</p>`).join('');
    if (nx && C.length === on.length && om.some(o => lich.includes(o))) {
      const R = goodOdds({ mods: L.map(x => x.m).filter(m => !condOf(m.txt)).sort((a, b) => b.want - a.want) }, Object.assign({}, nx, { omens: om.filter(o => !lich.includes(o)) })).find(x => x.p);
      if (R) h = `<p class="note slot-note"><b>Safe, not the best.</b> ${esc(modLine(R.m))} works on every build, but without ${esc(om.find(o => lich.includes(o)))} it is only offered ${oddsTxt(R.p)} of the time.</p>`;
      h += L.filter(x => !x.p && x.m.boss && condOf(x.m.txt)).map(x => (c => `<p class="note slot-note"><b>Or ${esc(c[1])}:</b> ${esc(PoE2Craft.BOSS_OMEN[x.m.boss])} in its place makes sure of that one. It ${esc(c[2])}.</p>`)(condOf(x.m.txt))).join('');
    }
    return condSay(C) + h;
  }
  /** Each mod of the list with its odds on this move (p: null when the move rolls no mod). What this move cannot land goes last. */
  function goodOdds(t, nx) {
    const L = t.mods || []; let O = null; try { O = nx ? ENG.landOdds(STATE, nx, L) : null; } catch (e) { O = null; }
    const R = L.map((m, i) => ({ m, p: O ? O[i] : null })); return O && O.some(p => p > 0) ? R.filter(x => x.p > 0).concat(R.filter(x => !x.p)) : R.map(x => ({ m: x.m, p: null }));
  }
  function goodList(t, nx) {
    const L = goodOdds(t, nx), on = L.some(x => x.p), k = on && ((ENG.OPS.get(nx.op) || {}).kind || 'reveal'), can = on ? L.filter(x => x.p).length : L.length, n = can > 7 ? 5 : can, rest = L.length - n;
    const li = L => `<ul class="good-mods${on ? ' odds' : ''}">${L.map(x => `<li><span>${esc(modLine(x.m))}</span>${on ? `<b class="num${x.p ? '' : ' no'}">${x.p ? (x.m.boss ? '<small>rough</small> ' : '') + oddsTxt(x.p) : 'not this step'}</b>` : ''}</li>`).join('')}</ul>`;
    const say = !on ? nx ? 'This step does not roll for them, so there are no odds yet.' : '' : k === 'reveal' || k === 'desecration_bone' ? 'Odds that each is among the three offers.' + (L.some(x => x.p && x.m.boss) ? ' Rough for a lich\u2019s mod: how likely each one is has never been published.' : '') : 'Odds of each on this step.';
    return (say ? `<p class="note good-say">${say}</p>` : '') + li(L.slice(0, n)) + (rest ? `<details class="good-more"><summary>${rest} more ${n === can && on ? 'count, but not on this step' : 'that count'}</summary>${li(L.slice(n))}</details>` : '') + condHits(L, on ? nx : null);
  }
  /** Done when: the list is in the steps, so only point at it when a step has one; an essence or alloy on its own adds a known mod. */
  function doneTxt(p, M, e) {
    if (!TARGETS.some(t => t.anyGood)) return `it has ${e.done}`;
    return `${M.some(m => m.good) ? 'one of the mods listed above lands' : p.forcedOp ? `${forcedTxt(p.forcedOp)} is on it` : `${shortGoal(TARGETS.find(t => t.anyGood))} lands`}${TARGETS.some(t => !t.anyGood) ? ` and it still has ${keepTxt()}` : ''}`;
  }
  /** The mods already on the item that the plan protects. */
  function keepTxt() { const L = TARGETS.filter(t => !t.anyGood).map(shortGoal); return L.length ? L.join(', ') : 'what you want to keep'; }
  /** The essence slot of the item on the page, said once above the plans. */
  function slotNote() {
    const i = STATE ? ENG.craftedIdx(STATE) : -1; if (i < 0) return '';
    if (STATE.xc) return `<p class="note slot-note"><b>${ENG.hasCrafted(STATE) ? 'Both essence slots taken' : 'One of two essence slots taken'}</b>: Astrid\u2019s Creativity is on it.</p>`;
    const x = STATE.mods[i], fr = STATE.mods.some(y => y.fr), low = STATE.ilvl <= 35, up = ENG.upgradeOpFor(STATE.slug), fo = ENG.forgeOpsFor(STATE.slug).filter(o => !(o.maxIlvl != null && STATE.ilvl > o.maxIlvl));
    return `<p class="note slot-note"><b>${isJewel() ? 'Emotion' : 'Essence'} slot taken</b> by ${esc(rangeTxt(x.m.txt))}. No other can go on until that mod is gone${fr || !fo.length ? '' : `, or is reforged with ${esc(fo.map(o => o.name).join(' or '))}${low && up ? ` (or ${esc(up.name)} to keep it)` : ''}`}${ENG.canSocket(STATE.slug) ? ', or Astrid\u2019s Creativity makes room for a second' : ''}.</p>`;
  }
  let CHAOS_CAP = 2;
  /** Crafting has no budget (owner, 28 Dec 2026): mods, base and odds decide, and what it costs is only told. A simulated craft still has to end somewhere:
      one that has used this many Divine Orbs counts as not finished. */
  const FAR_DIV = 150, FAR = 'over ' + FAR_DIV + ' div';
  function econOpts() {
    const cv = $('#e-chaos').value.trim(); const maxChaos = cv === '' || !isFinite(+cv) ? PoE2Craft.DEFAULT_MAX_CHAOS : Math.max(0, Math.min(10, Math.floor(+cv)));
    CHAOS_CAP = maxChaos;
    return { budgetDiv: FAR_DIV, capDiv: FAR_DIV, currentValueDiv: nowDiv(), known: knownPrices(), salvageDiv: 0, value: worthFn(), valueDiv: divIn('#e-value'), rankBy: $('#e-rank').value === 'auto' ? null : $('#e-rank').value, exclude: readEx(), maxChaos, hassleDiv: minProfitDiv() };
  }
  /** Exact mods also get the plan that adapts after every roll. A Chaos limit the player typed is kept to: it then goes without Chaos. While following it,
      starting over means an item like the one the craft began with. Following another plan leaves it out: it would only slow each step. */
  function smartOpts(o) {
    if (TRK && TRK.name !== ENG.SMART) return; o.adaptive = $('#e-chaos').value.trim() === '' ? true : 'nochaos'; if (TRK && TRK.from) o.smartFrom = TRK.from;
  }
  function setProgress(f) { $('#prog').style.width = Math.round(f * 100) + '%'; planLoad(f > 0 && f < 1 ? f : null, 'Loading plans'); }
  /** The bar where the plans appear. The comparison before a new item's first plan fills the first half, the plan the second. f = null: done. */
  let LOAD_HALF = false;
  function planLoad(f, what, comparing) {
    const box = $('#res-load'); if (!box) return;
    if (f == null) { LOAD_HALF = false; box.hidden = true; return; }
    if (comparing) LOAD_HALF = true;
    const n = Math.round(100 * (comparing ? f / 2 : LOAD_HALF ? 0.5 + f / 2 : f));
    box.hidden = false; box.setAttribute('aria-valuenow', n); $('#res-load-t').textContent = what; $('#res-load-n').textContent = n + '%'; $('#res-load-b').style.width = n + '%';
  }
  /** Default goal for a drop: one more good mod. Exact targets only once the player picks or changes mods, or crafts an upgrade. */
  const anyGoal = () => !!STATE && STATE.rarity === 'rare' && S.goal !== 'exact' && !TRK && typeof GOOD_FOR === 'function';
  const roomOn = st => { const [mp, ms] = ENG.maxSlots(st, 'rare'), [pc, sc] = ENG.counts(st); return Math.max(0, mp - pc) + Math.max(0, ms - sc); };
  /** Slots still free once the plan is done. No orb is named: what to use next is planned once you copy the item, and naming one here told you something else. */
  const afterHtml = (states, sure) => { const L = (states || []).filter(s => s.rarity === 'rare' && roomOn(s) > 0), k = L.length && roomOn(L[0]); return !L.length || L.length < 0.1 * states.length ? '' : sure ? `<p class="mv-end"><b>${k} slot${k === 1 ? '' : 's'} still free.</b></p>` : '<p class="mv-end"><b>Slots still free?</b> Copy the item again. The next step depends on what landed.</p>'; };
  const nextBtn = '<p><button class="btn small primary" type="button" data-nextmod>Plan the next mod</button></p>';
  /** The good mods already on the item, as targets, so no plan trades one away; and "any good prefix / suffix" targets. */
  function anyGoodTargets() {
    const good = GOOD_FOR(), taken = new Set(STATE.mods.flatMap(x => x.m ? [...x.m.fams] : [])), have = new Set(STATE.mods.filter(x => x.m && !ENG.isUnrevealed(x) && (x.fr || good.has(x.m.id))).map(x => x.m.fam));
    const keep = []; for (const x of STATE.mods) if (x.m && !ENG.isUnrevealed(x) && good.has(x.m.id)) { const t = ENG.resolveTarget(STATE.slug, x.m.fam, x.m.tier); if (t.ids.size) keep.push(t); }
    const fl = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base).filter(f => !f.any && !have.has(f.fam));   // have: good ones only. A junk roll's own better tiers do land once it is replaced (27 Dec 2026)
    // a mod only an essence or alloy gives fills no free slot, so not while there is room
    const free = roomOn(STATE), alloy = new Set(); for (const op of ENG.OPS.values()) if (op.kind === 'perfect_essence_or_alloy') for (const m of forcedAll(op.name)) alloy.add(m.id);
    const sides = {};
    for (const sd of ['prefix', 'suffix']) {
      const ids = new Set(), mods = [], extra = [], again = [];
      for (const f of fl) if (f.side === sd) {
        const only = f.tiers.every(t => alloy.has(t.id) && !t.w), L = f.tiers.filter(t => good.has(t.id) && !(free && alloy.has(t.id) && !t.w)); for (const t of L) ids.add(t.id);
        if (L.length) { const low = L.reduce((a, b) => (b.tier > a.tier ? b : a)); ([...f.groups].some(g => taken.has(g)) ? again : only ? extra : mods).push({ side: sd, fam: f.fam, ids: L.map(t => t.id), txt: String(low.txt).split('\n').join(', ').replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, '$1\u2013$2'), tier: low.tier, boss: f.boss, best: f.tiers[0].tier, top: Math.min(...L.map(t => t.tier)), want: DEM.want(f, DEM.kind(STATE.slug)), w: L.reduce((a, t) => a + (t.w || 0), 0) }); }
      }
      if (!mods.length) mods.push(...(extra.length ? extra : again));
      mods.sort((a, b) => b.want - a.want || b.w - a.w);   // the best first, then the likeliest
      if (ids.size) sides[sd] = { fam: 'AnyGood:' + sd, maxTier: 99, side: sd, ids, mods, again, anyGood: true, label: mods.length === 1 ? mods[0].txt : `one of ${mods.length} ${sd === 'prefix' ? 'prefixes' : 'suffixes'}` };
    }
    // a run aims at one side, but a good mod landing on the other is a hit too: counted as a miss, the odds came out too low
    if (sides.prefix && sides.suffix) {
      const L = [sides.prefix, sides.suffix], ids = new Set(L.flatMap(t => [...t.ids])), mods = L.flatMap(t => t.mods).sort((x, y) => y.want - x.want || y.w - x.w), again = L.flatMap(t => t.again);
      for (const t of L) Object.assign(t, { ids, mods, again, both: true, label: `one of ${mods.length} mods` });
    }
    return { keep, sides };
  }
  /** The two runs can end on the same craft: the better earner stays. */
  const oncePer = L => { const seen = new Set(); return L.filter(r => { const k = ENG.useKey(r.used) + !!r.p.forgeAll; return !seen.has(k) && !!seen.add(k); }); };
  async function runPlan(fromUser) {
    if (!LOAD_HALF) planLoad(null);
    try { await runPlan0(fromUser); } finally { if (!$('#btn-plan').disabled) planLoad(null); if (PLAN_WAIT) queueReroll(); }
  }
  /** After a wait: true when this run was overtaken, or its item was taken out meanwhile. */
  function planGone(my) {
    if (my !== runId) return true; if (STATE) return false;
    runId++; $('#btn-plan').disabled = false; $('#plan-note').textContent = ''; setProgress(0); return true;
  }
  async function runPlan0(fromUser) {
    if (!STATE) { $('#plan-note').textContent = 'Paste an item first.'; return; }
    if (noCraft()) { runId++; $('#btn-plan').disabled = false; lastResult = null; lastShown = []; PLAN_VERDICT = null; $('#results').innerHTML = ''; $('#verdict').innerHTML = ''; noFit(null); renderTriage(); return; }
    if (TRK && TRK.targets) TARGETS = TRK.targets;
    if (anyGoal()) return runAnyPlan(fromUser);
    if (!TARGETS.length) { $('#plan-note').textContent = 'Add at least one target mod.'; noFit('There is no target to plan for.'); return; }
    if (STATE.rarity === 'rare' && ENG.allSatisfied(STATE, TARGETS)) { $('#results').innerHTML = `<p class="note">It has every ${niceT().length ? 'must-have' : 'mod you want'}.</p>` + (niceLeft() || roomOn(STATE) ? niceLeft() || afterHtml([STATE], true) + nextBtn : ''); $('#verdict').innerHTML = ''; noFit(roomOn(STATE) ? 'It already has every mod you picked.' : 'It already has every target mod, and no other wanted mod has room.'); return; }
    noFit(null); const my = ++runId; const btn = $('#btn-plan'); btn.disabled = true; planStart(); $('#plan-note').textContent = 'Simulating…'; setProgress(0.02); dropBuy();
    const o = econOpts(); o.n1 = STATE.rarity === 'normal' ? 80 : 140; o.n2 = 1500; if (aiming()) aimOpts(o);
    o.onPartial = ranked => { if (my === runId) renderResults({ ranked, restartEx: Math.max(0, (o.currentValueDiv - o.salvageDiv)) * DIV(), V: o.valueDiv != null ? o.valueDiv * DIV() : null, S: o.currentValueDiv * DIV(), partial: true }, o); };
    const t0 = performance.now();
    try {
      const st = STATE, on = st.rarity !== 'rare' && S.goal !== 'exact' && GOOD_FOR, go = f => { if (my === runId) setProgress(Math.max(0.02, f)); }; if (on) o.onPartial = null;
      let res = on ? await thenAny(st, o, go) : null; if (planGone(my)) return;
      if (!res) { smartOpts(o); o.lean = !!TRK; res = await ENG.planAsync(st, TARGETS, o, go);
        // no way to a pasted target inside FAR_DIV: say what one costs, instead of only that there is none
        if (my === runId && aiming() && !res.startOver && !res.ranked.some(r => r.A0.p > 0)) res = await ENG.planAsync(st, TARGETS, Object.assign({}, o, { capDiv: o.budgetDiv * 10, onPartial: null }), go); }
      if (planGone(my)) return; if (res.ranked[0] && res.ranked[0].targets) TARGETS = res.ranked[0].targets; if (TRK && TRK.from && res.adapt) { TRK.from.smart = res.adapt.smart; if (!res.lean) TRK.from.ceil = res.ceil; }
      lastResult = res; renderResults(res, o); setProgress(1); runBuy(res, o); runVers(res, o);
      $('#plan-note').textContent = `${res.evaluated} routes tried in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
      if (fromUser === true && window.matchMedia('(max-width:980px)').matches) { try { $('#verdict').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } catch (e) { /* ignore */ } }
    } catch (e) { $('#plan-note').textContent = 'Planner error: ' + e.message; console.error(e); }
    btn.disabled = false; setTimeout(() => { if (my === runId) setProgress(0); }, 800);
  }

  /** A white or magic item: an essence that gives a wanted mod (or none), then one more good mod, which is what a rare is planned for. So the
      steps after the essence stay the same once you copy the rare. Every essence gets a short run, and the best earner the full one. */
  async function thenAny(st, o, f) {
    const evOf = r => (r.evNet == null ? -Infinity : r.evNet), by = (a, b) => evOf(b) - evOf(a), good = GOOD_FOR(), ex = o.exclude || {}, L = [null];
    if (!ex.essence) for (const op of ENG.OPS.values()) { if (op.kind !== 'regular_essence') continue; const F = forcedAll(op.name); if (F.length === 1 && good.has(F[0].id) && !st.mods.some(x => x.m.fams.some(g => F[0].fams.includes(g)))) L.push({ op: op.name, m: F[0] }); }
    // a better tier of the same mod for the same money or less: the lesser essence is out. Each run has a ceiling of its own on what a finished one sells for, so a dearer essence looked like the better earner
    const cost = e => ENG.price(e.op); for (const e of L.slice(1)) if (L.some(b => b && b.m.fam === e.m.fam && b.m.tier < e.m.tier && cost(b) != null && cost(b) <= cost(e))) L.splice(L.indexOf(e), 1);
    const goals = e => { const { keep, sides } = onItem(INFO, Object.assign({}, st, { rarity: 'rare', mods: st.mods.concat(e ? [{ m: e.m, cr: true }] : []) }), anyGoodTargets); return e && !keep.some(t => t.ids.has(e.m.id)) ? [] : Object.values(sides).map(x => keep.concat(x)); };
    const run = (e, T, more, g) => ENG.planAsync(st, T, Object.assign({}, o, { exclude: Object.assign({}, ex, e ? { only: 'ess:' + e.op } : { essence: true }) }, more), g), best = [];
    for (let i = 0; i < L.length; i++) { let v = null; for (const T of goals(L[i])) { const r = (await run(L[i], T, { n1: 12, n2: 200, keep: 3, refine: 0, fast: true })).ranked.sort(by)[0]; if (st !== STATE) return null; if (r && (!v || by(v, r) > 0)) v = r; } if (v) best.push({ e: L[i], v }); f(0.4 * (i + 1) / L.length); }
    best.sort((a, b) => by(a.v, b.v)); const top = best[0]; if (!top) return null;
    // the essence named last time stays while it is about as good
    const was = onWay() && best.find(b => 'ess:' + (b.e && b.e.op) === WAY.p.opener && near(b.v.evNet, evOf(top.v))), e = (was || top).e, G = goals(e), all = []; let base = null;
    for (let k = 0; k < G.length; k++) { const x = await run(e, G[k], {}, g => f(0.4 + 0.6 * (k + g) / G.length)); if (st !== STATE) return null; if (base) base.evaluated += x.evaluated; else base = x; for (const r of x.ranked) all.push(Object.assign(r, { targets: G[k] })); }
    return all.length ? Object.assign(base, { ranked: oncePer(all.sort(by)) }) : null;
  }

  /** Plan for one more good mod: a run for a good prefix and one for a good suffix, merged by cost per finished item. */
  async function runAnyPlan(fromUser) {
    const { keep, sides } = anyGoodTargets(), L = Object.keys(sides);
    if (!L.length) { $('#plan-note').textContent = 'Nothing good is left for this item to roll: pick a mod to aim for.'; noFit('No mod worth having can still roll on it.'); return; }
    noFit(null); const my = ++runId; const btn = $('#btn-plan'); btn.disabled = true; planStart(); $('#plan-note').textContent = 'Simulating…'; setProgress(0.02);
    const o = econOpts(); o.n1 = 140; o.n2 = 1500; const t0 = performance.now();
    let ranked = [], evaluated = 0, base = null; const st = STATE;
    try {
      for (let k = 0; k < L.length; k++) {
        const T = keep.concat([sides[L[k]]]);
        const res = await ENG.planAsync(st, T, Object.assign({}, o, { onPartial: null }), f => { if (my === runId) setProgress(Math.max(0.02, (k + f) / L.length)); });
        if (planGone(my)) return;
        base = base || res; evaluated += res.evaluated || 0;
        for (const r of res.ranked) { r.targets = T; ranked.push(r); }
      }
      const ex = r => r.comb && r.comb.expected != null ? r.comb.expected : Infinity;
      const ev = r => (r.evNet == null ? 0 : -r.evNet); ranked.sort((a, b) => ev(a) - ev(b) || ex(a) - ex(b) || b.A0.p - a.A0.p);
      ranked = oncePer(ranked);   // all of them: byOdds holds every plan against the likeliest one, often a dear one. Cut to the 16 best earners, chance decided whether that one was there
      const lead = ranked[0]; TARGETS = lead && lead.targets ? lead.targets : keep;
      const res = Object.assign({}, base, { ranked, evaluated });
      lastResult = res; renderResults(res, o); setProgress(1);
      $('#plan-note').textContent = `${evaluated} routes tried in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
    } catch (e) { $('#plan-note').textContent = 'Planner error: ' + e.message; console.error(e); }
    btn.disabled = false; setTimeout(() => { if (my === runId) setProgress(0); }, 800);
  }

  /** An essence or alloy that guarantees a wanted mod, but a tier or two short of what was asked: worth knowing before gambling. */
  function nearEssence() {
    const kind = STATE.rarity === 'rare' ? 'perfect_essence_or_alloy' : 'regular_essence', out = [], fl = ENG.familyList(STATE.slug, STATE.ilvl);
    for (const t of ENG.missingTargets(STATE, TARGETS)) {
      let best = null, sure = false;
      for (const o of ENG.OPS.values()) {
        if (o.kind !== kind || !o.forced || !o.forced[STATE.slug]) continue;
        const L = ENG.forcedOptions(STATE.slug, o); if (L.length !== 1) continue;
        const m = L[0], tier = m.fam === t.fam ? m.tier : m.also && m.also[t.fam];
        if (tier && tier <= t.maxTier && ENG.price(o.name) != null) sure = true;   // one that does reach it: nothing to settle for
        if (tier && tier > t.maxTier && tier <= t.maxTier + 2 && (!best || tier < best.tier)) best = { o, m, tier };
      }
      if (best && !sure && fl.some(f => f.fam === t.fam)) out.push(`<p class="note"><b>${esc(best.o.name)}</b> cannot reach ${esc(shortGoal(t))}. It adds ${esc(rangeTxt(best.m.txt))}, which counts as T${best.tier}. If that is enough, set this target to T${best.tier} for a surer plan.</p>`);
    }
    return out.join('');
  }

  /** One line above the odds when Craft of Exile has no figures of its own for this item. */
  function basisNote(slug, targets) {
    const ids = new Set(); for (const x of targets || []) for (const i of x.ids || []) ids.add(i);
    const b = ENG.weightBasis(slug, ids);
    return b === 'guess' ? '<p class="note basis"><b>These odds are a guess.</b> No roll weights exist for this, so good tiers are probably rarer than shown.</p>'
      : b === 'part' ? '<p class="note basis"><b>Partly a guess.</b> One mod you want has no known roll weight.</p>'
      : b === 'similar' ? '<p class="note basis"><b>Rough odds.</b> Roll weights are borrowed from similar items.</p>' : '';
  }

  // ---------- blocking: what the unwanted mods on the item do ----------
  const plainMod = x => midTxt(x.m.txt).replace(/\n/g, ' / ');
  const textOf = b => { const x = (INFO.mods || []).filter(y => y.m || y.placeholder)[b.i]; return (x && x.text) || plainMod(b); };
  function blockNotes() {
    const L = STATE ? ENG.blockReport(STATE, TARGETS).filter(b => !b.locks.length && b.now > b.without + 1e-6).sort((a, b) => (b.now - b.without) - (a.now - a.without)) : [];
    if (!L.length) return '';
    return `<details class="alt"><summary>Junk mods that help (blocking)</summary><p class="note">These keep their whole group from rolling, and the odds already count it. Remove one only if you need its slot.</p><table><tbody>${L.map(b => `<tr><td>${esc(textOf(b))}</td><td class="num">${pctf(b.without, 2)} → ${pctf(b.now, 2)}</td></tr>`).join('')}</tbody></table><p class="note">Chance that the next plain Exalted Orb lands a wanted mod, without and with the block.</p></details>`;
  }

  // ---------- price memory: what the player has seen things sell for ----------
  const DAY = 864e5, FRESH = 14 * DAY;
  let IS_EX = false;   // an example's made-up prices are never remembered
  const book = () => (Array.isArray(S.book) ? S.book : (S.book = []));
  const setKey = (slug, list) => slug + '|' + list.map(t => t.fam + ':' + t.maxTier).sort().join();
  function remember(list, txt) {
    const d = parseAmt(txt); if (IS_EX || !STATE || !list.length || d == null || !(d > 0)) return;
    const k = setKey(STATE.slug, list); S.book = book().filter(b => setKey(b.s, b.t) !== k || b.lg !== BUNDLE.prices.league);
    S.book.unshift({ s: STATE.slug, t: list.map(x => ({ fam: x.fam, maxTier: x.maxTier })), d, at: Date.now(), lg: BUNDLE.prices.league });
    S.book = S.book.filter(b => Date.now() - b.at < 30 * DAY).slice(0, 150); persist(); renderBook();
  }
  const mine = age => book().filter(b => b.lg === BUNDLE.prices.league && Date.now() - b.at < age);
  const firm = b => b.src !== 'listing';   // an asking price only corrects the estimates: it is not what an item sold for
  const bookOf = list => mine(FRESH).find(b => firm(b) && setKey(b.s, b.t) === setKey(STATE.slug, list));
  const seenPrices = slug => mine(FRESH).filter(b => firm(b) && b.s === slug).map(b => ({ targets: b.t.map(x => ENG.resolveTarget(b.s, x.fam, x.maxTier)), ex: b.d * DIV(), t: b.t }));
  /** Every recent price for this kind of item, plus the item as it was pasted: an item that carries the same mods is worth as much. */
  function knownPrices() {
    if (!STATE) return [];
    const out = seenPrices(STATE.slug);
    const o = TRK && TRK.orig, cur = divIn('#e-cur'), l = o ? o.t : likeThis();
    if (cur > 0 && l.length) out.push({ targets: l.map(x => ENG.resolveTarget(STATE.slug, x.fam, x.maxTier)), ex: cur * DIV(), t: l });
    return out;
  }
  /** What the item sells for right now. Part way through a tracked craft it is judged on the mods it has by then. */
  function nowDiv() { const t = divIn('#e-cur'); return t != null && !(TRK && TRK.log.length) ? t : STATE ? worthFn()(STATE) / DIV() : 0; }

  // ---------- what an item is worth, estimated ----------
  // No feed of rare item prices exists that GGG allows (checked 24 Dec 2026), so this is a model, and always shown as a range.
  // A mod counts by how wanted it is (DEMAND) and how high it rolled. How rarely it rolls is left out: until 25 Dec 2026 it was in, and
  // T1 Chaos Resistance on boots came out worth more than 35% Movement Speed just for being rarer. The price grows exponentially with the
  // total; VAL_K keeps the average good drop of each kind where the old scale had it. The level is an assumption: around 0.1 div for
  // two good mods, a few div for four. The player's own sales, prices and listings move it (priceShift).
  const VAL = { a: -5.35, b: 0.46, cap: 400, span: 2, four: 2.5, sealed: 0.7 };   // four, sealed: how much a +4 amulet or a corrupted item sells for against the same without. Assumptions too
  const styleTxt = x => /cast speed|spell|mana regeneration/i.test(x) ? 'spell' : /attack|accuracy|physical damage|(melee|projectile|trap) skills/i.test(x) ? 'attack' : '';
  const VAL_K = { attack: 6.25, caster: 5.5, body: 4.5, helmet: 4.6, gloves: 5.75, boots: 4.9, shield: 4.8, quiver: 4.7, amulet: 6, ring: 4.65, belt: 5.6 }, VAL_TIER = [0, 1, 0.82, 0.66, 0.4];   // points for a fully wanted mod, and how much of it a T1 to T4 roll keeps
  let VAL_M = {};   // for one base at a time
  // Bloodforged suffixes are on no ordinary list. How many of this league's top players wear one says what it is worth (WORN: 5% of a kind, three
  // ascendancies), on the scale wornMove uses. A mod with the same words from another source is left out: the count cannot tell them apart.
  const bareTxt = s => String(s || '').toLowerCase().split(/;|\n/).map(x => x.replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean), BL_M = new Map();
  function bloodShare(slug, m) {
    const key = slug + '|' + m.id, had = BL_M.get(key); if (had !== undefined) return had; const g = ENG.G[slug], W = ((WORN.share || {})[DEM.kind(slug)]) || {}, L = bareTxt(m.txt);
    const s = L.some(x => W[x]) && !['normal', 'essence', 'perfect_essence', 'desecrated'].some(p => g.pools[p].some(o => bareTxt(o.txt).some(x => L.includes(x)))) ? Math.max(...L.map(x => W[x] || 0)) : 0; BL_M.set(key, s); return s;
  }
  const bloodWant = (slug, m) => { const s = bloodShare(slug, m); return s ? Math.min(1, 1.1 * Math.pow(s / 100, 0.4)) : 0; };
  /** The ones that count as good on this kind of item: what top players wear, with what the player ticked or unticked himself. */
  const ownList = k => (Array.isArray(S && S[k]) ? S[k] : []), bloodStart = slug => (DEM && ENG.G[slug] && ENG.G[slug].loaded ? ENG.G[slug].pools.blood : []).filter(m => bloodWant(slug, m) >= GOOD).map(m => m.id);
  const bloodPicks = slug => { const off = ownList('bloodOff'); return bloodStart(slug).filter(id => !off.includes(id)).concat(ownList('blood')); };
  function bloodTick(slug, id, on) { const st = bloodStart(slug).includes(id); S.blood = ownList('blood').filter(x => x !== id).concat(on && !st ? [id] : []); S.bloodOff = ownList('bloodOff').filter(x => x !== id).concat(!on && st ? [id] : []); VAL_M = {}; persist(); }
  /** One ticked by hand that hardly anyone wears counts as the least a good mod does. */
  function bloodValue(st, m) { const k = bloodPicks(st.slug).includes(m.id) ? (VAL_K[DEM.kind(st.slug)] || 5.3) * Math.max(GOOD, bloodWant(st.slug, m)) : 0; return { k, t: 1, v: k, up: 0.18 * k, down: 0.18 * k, style: styleTxt(String(m.txt)), ms: false, dmg: null }; }
  function modValue(st, m) { let v = modValue0(st, m); if (v.lean) { const q = LEAN(st, m.txt, v.w) / v.w; v = Object.assign({}, v, { k: v.k * q, v: v.v * q, up: v.up * q, down: v.down * q }); } return v.v > 0 && idle(st, m) ? Object.assign({}, v, { k: 0, v: 0, up: 0, down: 0 }) : v; }
  const { lone, idle, why: idleWhy } = idleKit({ eng: () => ENG, dem: () => DEM, stats: n => window.gearBase && window.gearBase(n), val: (st, m) => modValue0(st, m) });   // mods that do nothing on this very item: craft_data.js
  function modValue0(st, m) {
    if (VAL_M.b !== st.base || VAL_M.i !== st.ilvl || VAL_M.s !== st.slug) VAL_M = { b: st.base, i: st.ilvl, s: st.slug, m: new Map() }; const had = VAL_M.m.get(m.id); if (had) return had;
    if (m.p === 'blood') { const b = bloodValue(st, m); VAL_M.m.set(m.id, b); return b; }
    const f = ENG.familyList(st.slug, st.ilvl).find(x => x.fam === m.fam), r = f ? DEM.rank(f, DEM.kind(st.slug)) : Infinity;
    const tier = m.also && Object.keys(m.also).length ? Math.min(...Object.values(m.also)) : m.tier;   // an essence's or desecrated mod counts as the ordinary tier it is as good as
    const want = f && r < Infinity ? DEM.want(f, DEM.kind(st.slug)) : 0, roll = VAL_TIER[tier] || 0;
    const k = (VAL_K[DEM.kind(st.slug)] || 5.3) * want, out = { k, t: tier, v: k * roll, up: roll ? k * ((tier > 1 ? VAL_TIER[tier - 1] : 1.18) - roll) : 0, down: roll ? k * (roll - (VAL_TIER[tier + 1] || 0)) : 0, style: styleTxt(String(m.txt)), ms: /movement speed/i.test(String(m.txt)), dmg: dmgOf(m.txt), w: want, lean: want > 0 && !!leanOf(m.txt) }; VAL_M.m.set(m.id, out); return out;
  }
  /** A roll moves a mod up to halfway to the next tier: a perfect T2 is nearly a low T1, a low T2 nearly a high T3. Not known (a mod still to come): the middle. */
  const rolled = (v, at) => (at == null || !v.v ? v.v : at >= 0.5 ? v.v + v.up * (at - 0.5) : v.v - v.down * (0.5 - at));
  /** For an item you use yourself, a low roll still does something: how much of a mod a T4 and lower keeps. For selling it is worth next to nothing. */
  const OWN_TIER = [0, 1, 0.82, 0.66, 0.52, 0.42, 0.33, 0.25, 0.18, 0.12], mineOn = () => S.use === 'me';
  /** What a mod is worth when the engine picks which one to replace: x is given for a mod on the item, whose roll is known. */
  function markValue(st, m, x) { if (!DEM || !m || m.fam === '__unknown' || /^__/.test(m.fam)) return 0; const v = modValue(st, m); return mineOn() ? v.k * (OWN_TIER[v.t] || 0.08) : x ? Math.max(0, rolled(v, x.at)) : v.v; }
  // ---------- a weapon is priced by its damage ----------
  // Buyers search weapons by physical or elemental DPS, not by lines: 170% increased Physical Damage on a slow, weak base is worth little,
  // and three middling damage lines that multiply can beat one perfect line. So on a martial weapon the lines that change its own damage
  // (added and increased physical, added elemental, attack speed) are not added up as points: the weapon's DPS is worked out as the game
  // does, at 20% quality (buyers add it), and set against the best DPS this weapon type can roll on its best base. Crit, skill levels and
  // the rest still count as lines. WDPS keeps the level where the sum of lines had it for a weapon with every damage line (T3, T2, T1
  // and perfect rolls on the best base came to 14.5, 18, 22 and 24.2 points: a straight line in the share of the best DPS), so only what
  // the sum got wrong moves. `floor` is about what a bare base has. The level itself is still an assumption, like VAL.
  const WDPS = { floor: 0.1, top: 24.2, q: 1.2, ele: 0.92, mix: 0.9 };   // ele: an elemental weapon against a physical one as close to its best, as the sum of lines had it. mix: both together, which fewer builds can use
  const LEAN = leanKit(n => window.gearBase && window.gearBase(n), () => ENG.filterBases());
  const armourDef = armourKit({ stats: n => window.gearBase && window.gearBase(n), eng: () => ENG, dem: () => DEM, k: VAL_K, tiers: VAL_TIER });   // the same for a piece of armour: craft_data.js
  const RUNED = /^(Runeforged|Runemastered) /;   // left out of the best a type can roll, as they are left out of the bases to buy
  const baseDmg = n => { const f = typeof window !== 'undefined' && window.gearBase, B = f ? f(String(n || '')) || f(String(n || '').replace(RUNED, '')) : null; return B && B.length === 5 && B[3] > 0 ? B : null; };
  /** What a mod's lines do to a weapon's own damage: [[kind, low, high]] with kind p (added physical, average), e (added elemental or chaos), i (% physical), s (% attack speed); null when nothing. */
  function dmgOf(txt) {
    const out = [];
    for (const l of String(txt || '').split(/;|\n/)) {
      const t = l.trim(), n = []; t.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g, (_, a, b, c) => { n.push(c != null ? [+c, +c] : [+a, +b]); return ''; });
      const add = /^Adds .+ to .+ (Physical|Fire|Cold|Lightning|Chaos) Damage$/i.exec(t);
      if (add && n.length === 2) out.push([/phys/i.test(add[1]) ? 'p' : 'e', (n[0][0] + n[1][0]) / 2, (n[0][1] + n[1][1]) / 2]);
      else if (n.length === 1 && /% (increased|reduced) Physical Damage$/i.test(t)) { const g = /reduced/i.test(t) ? -1 : 1; out.push(['i', g * n[0][0], g * n[0][1]]); }
      else if (n.length === 1 && /% (increased|reduced) Attack Speed$/i.test(t)) { const g = /reduced/i.test(t) ? -1 : 1; out.push(['s', g * n[0][0], g * n[0][1]]); }
    }
    return out.length ? out : null;
  }
  /** { p, e } DPS of a base with these [dmg, roll] lines on it. A roll that is not known counts as the middle. */
  function dpsOf(B, lines) {
    const t = { p: 0, e: 0, i: 0, s: 0 }; for (const [d, at] of lines) for (const [k, lo, hi] of d) t[k] += lo + (hi - lo) * (at == null ? 0.5 : at);
    const aps = 1000 / B[3] * Math.max(0.1, 1 + t.s / 100);
    return { p: ((B[0] + B[1]) / 2 + t.p) * Math.max(0, 1 + t.i / 100) * WDPS.q * aps, e: t.e * aps };
  }
  /** The best physical and the best elemental DPS this weapon type can roll: every choice of ordinary prefixes, perfect, on its best tier 1 or 2 base, with the best attack speed. */
  const WTOP = new Map();
  function topDps(st) {
    if (typeof window === 'undefined' || !window.gearBase) return null;   // live.js loads after this file: nothing is remembered until it has
    const had = WTOP.get(st.slug); if (had !== undefined) return had;
    const g = ENG.G[st.slug], Bs = [...g.bases.values()].filter(b => !(b.tags || []).includes('not_for_sale') && !RUNED.test(b.n) && ENG.baseInfo(st.slug, b.n).tier !== 3).map(b => baseDmg(b.n)).filter(Boolean);   // tier 1 and 2: the bases that drop and that buyers want (a level 90 one-off is not the yardstick)
    const F = ENG.familyList(st.slug, 82).filter(f => !f.desecOnly && f.tiers[0] && !f.tiers[0].desec && f.tiers[0].w > 0).map(f => ({ f, d: dmgOf(f.tiers[0].txt) })).filter(x => x.d);
    const pre = F.filter(x => x.f.side === 'prefix'), suf = F.filter(x => x.f.side !== 'prefix' && x.d.some(y => y[0] === 's')).sort((a, b) => b.d[0][2] - a.d[0][2]).slice(0, 1);
    const mp = Math.max(1, ...[...g.bases.values()].map(b => b.mp || 0)), top = { p: 0, e: 0 };
    const go = (i, pick) => {
      if (pick.length === mp || i === pre.length) { for (const B of Bs) { const r = dpsOf(B, pick.concat(suf).map(x => [x.d, 1])); top.p = Math.max(top.p, r.p); top.e = Math.max(top.e, r.e); } return; }
      go(i + 1, pick); if (!pick.some(x => [...x.f.groups].some(y => pre[i].f.groups.has(y)))) go(i + 1, pick.concat(pre[i]));
    };
    if (Bs.length && pre.length) go(0, []);
    const out = top.p > 0 ? top : null; WTOP.set(st.slug, out); return out;
  }
  /** A martial weapon's damage: { p, e, top, r (how close to the best of its type, 0 to 1), pts, mods (the lines that are in it) }; null for anything else. */
  function weaponDps(st) {
    if (!st || !DEM || DEM.kind(st.slug) !== 'attack' || !st.base) return null; const B = baseDmg(st.base.n), top = B && topDps(st); if (!top) return null;
    const mods = new Set(), lines = [];
    for (const x of st.mods) { if (!x.m || ENG.isUnrevealed(x) || x.m.fam === '__unknown') continue; const d = modValue(st, x.m).dmg; if (d) { mods.add(x); lines.push([d, x.at]); } }
    const d = dpsOf(B, lines), r = Math.min(1.05, Math.max(d.p / top.p, top.e ? WDPS.ele * d.e / top.e : 0, WDPS.mix * (d.p + WDPS.ele * d.e) / Math.max(top.p, top.e)));   // shopped for as physical, as elemental, or as both together
    return { p: d.p, e: d.e, top, r, share: Math.max(d.p / top.p, top.e ? d.e / top.e : 0, (d.p + d.e) / Math.max(top.p, top.e)), mods, pts: mods.size ? WDPS.top * Math.max(0, r - WDPS.floor) / (1 - WDPS.floor) : 0 };
  }
  /** A corruption enchantment counts as a mod more: how wanted it is, and how much of a good roll it is (our own figures: as given about a T4, the better one about a T1; a whole level, charge or arrow counts for more). */
  const enWant = (slug, txt) => { const k = DEM.kind(slug), b = bareTxt(txt)[0] || '', h = ENCHANT.find(([re]) => re.test(b)); return Math.max(h ? h[1] : 0, DEM.want({ tiers: [{ txt }] }, k)); };
  const enPts = (slug, e) => { const w = enWant(slug, e.text), b = bareTxt(e.text)[0] || ''; return w < GOOD ? 0 : (VAL_K[DEM.kind(slug)] || 5.3) * w * (WHOLE.test(b) ? (e.up ? 1.2 : 0.7) : e.up ? 1 : 0.4); };
  /** How much less a lower base sells for. On armour its defence says that already, so it fades as the defence mods make up for the base. */
  const baseK = (b, A) => { const s = b.slow ? 0.65 : 1, k = b.k / s * (b.low ? 0.6 : 1); return s * (k + (1 - k) * (A && A.keep.size ? Math.min(1, Math.max(0, A.g)) : 0)); };
  /** Divines, before the player's own prices correct it. */
  function rawWorth(st) {
    if (!st || st.rarity !== 'rare' || !DEM || !ENG.G[st.slug] || !ENG.G[st.slug].loaded) return 0;
    const by = { '': 0, spell: 0, attack: 0 }, cnt = { '': 0, spell: 0, attack: 0 }, W0 = weaponDps(st), W = W0 && W0.mods.size ? W0 : null, A = armourDef(st); let ms = false;   // no damage line on it: judged as before
    if (W && W.pts > 0) { by.attack += W.pts; cnt.attack += W.mods.size; }
    if (A) { by[''] += A.pts; cnt[''] += A.n; }
    for (const x of st.mods) {
      if (!x.m || ENG.isUnrevealed(x) || x.m.fam === '__unknown' || (W && W.mods.has(x))) continue; const v = modValue(st, x.m); ms = ms || v.ms;
      const y = rolled(v, x.at) * (A && A.keep.has(x) ? A.keep.get(x) : 1); if (y > 0) { by[v.style] += y; cnt[v.style]++; }
    }
    for (const e of st.en || []) { const y = enPts(st.slug, e); if (y > 0) { const k = styleTxt(e.text); by[k] += y; cnt[k]++; } }
    const s = by.spell > by.attack ? 'spell' : 'attack', n = cnt[''] + cnt[s]; if (!n) return 0;   // nobody shops for attack and spell mods together
    const b = ENG.baseInfo(st.slug, st.base.n), [mp, mx] = ENG.maxSlots(st, 'rare'), open = Math.max(0, mp + mx - st.mods.length);
    return Math.min(VAL.cap, Math.exp(VAL.a + VAL.b * (by[''] + by[s])) * (n < 2 ? 0.2 : 1) * (/^Boots/.test(st.slug) && !ms ? 0.35 : 1) * (st.lvl4 ? VAL.four : 1) * (st.sealed ? VAL.sealed : 1 + 0.06 * open) * (W || !b ? 1 : baseK(b, A)));   // W: the base is already in the weapon's DPS
  }
  /** A made-up item that carries exactly these targets, to price a finished craft or a remembered price. */
  function asItem(slug, list, base, ilvl, socks) {
    const g = ENG.G[slug]; if (!g || !g.loaded) return null; const mods = [];
    for (const t of list) { const r = ENG.resolveTarget(slug, t.fam, t.maxTier); let best = null; for (const id of r.ids) for (const m of g.byId.get(id) || []) if (!best || m.tier > best.tier) best = m; if (best) mods.push({ m: best }); }
    return { slug, base: base || [...g.bases.values()][0], ilvl: ilvl || 82, rarity: 'rare', mods, socks };
  }
  const rawOf = b => (b.raw > 0 ? b.raw : rawWorth(asItem(b.s, b.t)));
  const PRICES = priceKit({ mine: a => mine(a), book: () => book(), set: L => { S.book = L; }, key: setKey, rawOf, kind: s => DEM.kind(s), cpd: () => CPD(), nice: d => rough(d * DIV()), divTxt: d => divTxt(d).replace(/\.0+(?= )/, ''), median: a => median(a), esc, fam: f => plainFam(f), day: a => dayTxt(a) }), priceShift = PRICES.shift;   // in craft_data.js
  /** A price came in or went: what the page says about the item on it was worked out without it. Planned again at once when you are looking, else when you next do. */
  let STALE = false, STALE_T = null;
  function booked() {
    persist(); renderBook(); if (!STATE) return; renderTriage(); renderIdeas(); queueReroll();
    STALE = !TRK && !IS_EX; clearTimeout(STALE_T); if (STALE && document.hasFocus()) STALE_T = setTimeout(replanStale, 900);
  }
  const replanStale = () => { if (STALE && STATE && !TRK) { AUTO_RUN = true; refreshAll(false); } };
  /** Keep a price for an item the player sold or saw listed. Returns { msg } or { err }. */
  async function logPrice(text, txt, src, his) {
    const d = typeof txt === 'number' ? txt : parseAmt(txt); if (!(d > 0)) return { err: 'Type a price first.' };
    const slug = ENG.detectSlug(text); if (!slug || /^Rarity:\s*(Unique|Normal|Magic)/mi.test(text)) return { err: 'Only rare items teach the estimates anything.' };
    if (!ENG.G[slug].loaded) await ensureGroup(slug);
    const info = ENG.parseItem(text), st = info && info.slug ? ENG.stateFromInfo(info) : null, raw = st ? rawWorth(st) : 0; if (!(raw > 0)) return { err: 'It has no mods buyers look for, so there is nothing to learn from it.' };
    const kind = DEM.kind(slug), t = st.mods.filter(x => x.m && !ENG.isUnrevealed(x) && modValue(st, x.m).v > 0).map(x => ({ fam: x.m.fam, maxTier: x.m.tier })), guess = raw * priceShift(kind);
    const name = [info.name, info.base && info.base.n].filter(Boolean).join(', ');
    const b = { s: slug, t, d, at: Date.now(), lg: BUNDLE.prices.league, src, raw, est: guess, name }, how = PRICES.add(b, his); booked();
    const told = PRICES.say(b, how); if (told) return told;
    return { msg: `${src === 'sold' ? 'Sold' : 'Listed'} at ${divTxt(d)}. I had it at ${estTxt(guess * DIV())}. Estimates for ${kind === 'attack' || kind === 'caster' ? kind + ' weapons' : 'items like it'} now follow.`, name, d, guess };
  }
  /** The price a seller put on it, when the copied text carries one ("Note: ~price 5 divine"). */
  function notePrice(text) {
    const m = /^Note:\s*~(?:price|b\/o)\s+(\d+(?:[.,]\d+)?)(?:\/(\d+))?\s+(div|chaos|exa)/mi.exec(text); if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.')) / (m[2] ? +m[2] : 1); return toDiv(v, m[3]);
  }
  /** state => Exalted Orbs. Corrected by the typed price of this item, else by the player's recent prices for this kind. */
  function worthFn() {
    if (!STATE || !DEM) return () => 0;
    const cur = divIn('#e-cur'), clamp = x => Math.min(20, Math.max(0.05, x)); let k = 1; const o = TRK && TRK.orig && asItem(STATE.slug, TRK.orig.t, STATE.base, STATE.ilvl, STATE.socks), r0 = rawWorth(o || STATE);
    if (cur > 0 && r0 > 0) k = clamp(cur / r0);
    else k = priceShift(DEM.kind(STATE.slug));
    const known = seenPrices(STATE.slug), memo = new Map(), D = DIV();
    return st => { const key = ENG.itemKey(st); let v = memo.get(key); if (v == null) { v = Math.max(rawWorth(st) * k * D, known.length ? ENG.valueOf(st, known, 0) : 0); memo.set(key, v); } return v; };
  }
  const isEst = () => divIn('#e-cur') == null || !!(TRK && TRK.log.length);
  /** An estimate is said by its low end. */
  // An estimate is said by its low end (asked 26 Dec 2026), and never as an exact profit
  const rough = ex => { const d = ex / DIV(), c = d * CPD(), n = d >= 0.95 ? d : c; return (n >= 10 ? Math.round(n) : d >= 0.95 ? Math.round(n * 2) / 2 : Math.max(1, Math.round(n))) + (d >= 0.95 ? ' div' : ' c'); };
  const estTxt = ex => (ex < DIV() / CPD() ? 'under 1 c' : `at least ${rough(ex / VAL.span)}`);
  /** Does it pay? firm: still when a finished one sells for half the estimate, which means earning more than all that goes in. */
  const firmly = (r, Sx) => r.evNet > (r.A0.meanCost || 0) + (Sx || 0);
  const payWord = (ev, firm) => (!(ev > 0) ? ['bad-t', 'likely a loss'] : firm ? ['good-t', 'likely pays'] : ['', 'could go either way']);
  /** On a good item the odds pick the plan, not the money (owner, 28 Dec 2026): the best chance leads, and of plans within 5 points of it the cheapest
      (within 10 when it costs less than half: 99% for 4 c is no better advice than 91% for 1 c).
      Money only speaks when it is no close call: a plan that loses even if a finished one sells for twice the
      estimate is not one to lead with, nor is one that rolls over mods already there and does not earn its cost back, nor one that loses by the estimate
      while another earns for less than half of what it costs (95% for 3 div, 76% for 6 c). It still counts for how likely a hit can be. */
  const sane = (r, Sx) => r.win == null || r.A0.p * (fillsSlot(r) ? 2 : 1) * r.win + (1 - r.A0.p) * r.A0.left > (r.A0.meanCost || 0) + (Sx || 0);
  const fillsSlot = r => !(STATE.rarity === 'rare' && !roomOn(STATE)) && !/^(forge|chaos|annul|perfect_essence)/.test((ENG.OPS.get((r.first || {}).op) || {}).kind || '');
  const fineOdds = (r, Sx) => !weakStart() && r.A0.p >= LONG_SHOT && sane(r, Sx);
  /** One plan judged on an estimate: sure (Craft it), pays (a gamble worth naming). The headline and a craft under way both ask this, so a step never ends in
      Stop on an item the page would call Craft (1 Jan 2027: a Greater Essence did just what was said, and the next word was vendor). */
  function estJudge(r, Sx) {
    const long = r.A0.p < LONG_SHOT, word = gambleWord(r.A0.meanCost + Math.max(0, (Sx || 0) - r.A0.left), r.A0.p), bar = Math.max(sellMinDiv(), divIn('#e-rate') || 0) * DIV();
    return { long, word, pays: !lowRolls() && (fineOdds(r, Sx) || (r.evNet >= bar && lowClears(r.win) && (word !== 'Gamble' || r.evLo > 0))),
      sure: !weakStart() && !lowRolls() && sane(r, Sx) && !long && r.A0.p >= (fillsSlot(r) ? FAIR_P : 0.6) };
  }
  function byOdds(L, Sx) {
    if (weakStart()) return L;   // a weak start is a gamble whatever its odds: there the least is put at risk
    const ok = L.filter(r => sane(r, Sx)), out = []; let left = ok.slice();
    while (left.length) { const best = Math.max(...left.map(r => r.A0.p)), near = left.filter(r => r.A0.p >= best - 0.05), least = Math.min(...near.map(r => r.A0.meanCost)), top = left.filter(r => r.A0.p >= best - 0.05 || (r.A0.p >= best - 0.1 && r.A0.meanCost < least / 2)).sort((a, b) => a.A0.meanCost - b.A0.meanCost); out.push(...top); left = left.filter(r => !top.includes(r)); }
    const dear = r => !(r.evNet > 0) && ok.some(x => x.evNet > 0 && x.A0.p >= FAIR_P && x.A0.meanCost < r.A0.meanCost / 2);
    return out.filter(r => !dear(r)).concat(out.filter(dear), L.filter(r => !ok.includes(r)));
  }
  /** Is the item itself a fair start? The mods on it and its base decide this, never a price. '' when it is. */
  const goodOn = () => (GOOD_FOR ? (g => STATE.mods.filter(x => x.m && g.has(x.m.id)).length)(GOOD_FOR()) : 0);
  /** Nothing on it yet: null when there is, else why the base is no good ('' when it is fine). */
  const blank = (st, b) => (st.mods.length ? null : b && b.low ? 'the base is weak' : st.ilvl < 65 ? 'its item level is too low for the best rolls' : '');
  function weakStart() {
    if (!STATE.mods.length) return 'Nothing on it yet, so every mod is still to come.';
    const n = goodOn(), b = baseNow(), need = STATE.rarity === 'rare' ? 2 : 1;
    return n < need ? (n ? 'Only one good mod on it so far.' : 'No good mod on it yet.') : b && b.low ? 'The base is weak.' : '';
  }
  /** A rare with mods and not one of them good, worth less than what is worth selling: vendor it, whatever a gamble might bring (owner, 27 Dec
      2026). Not while you follow a plan, aim for exact mods or make it for yourself, nor with a hidden mod still to reveal for free. */
  const lowRolls = () => !!(STATE && STATE.rarity === 'rare' && STATE.mods.length && !TRK && !mineOn() && anyGoal() && GOOD_FOR && !goodOn() && !STATE.mods.some(ENG.isUnrevealed) && nowDiv() < sellMinDiv());
  // What is at stake is the orbs and whatever a miss takes off the item. Up to 10 chaos is cheap; under one in five is not fair odds
  const CHEAP_C = 10, FAIR_P = 0.2;
  const gambleWord = (ex, p) => (p < LONG_SHOT ? 'Long shot' : ex / DIV() * CPD() <= CHEAP_C ? 'Cheap gamble' : 'Gamble');
  /** Mods on the pricier side of the player's own checks count for more, once there are at least four to go on. */
  function learned() {
    const kind = DEM.kind(STATE.slug), L = mine(30 * DAY).filter(b => DEM.kind(b.s) === kind && !PRICES.stuck(b)); if (L.length < 4) return () => 1;
    const med = Math.log(median(L.map(b => b.d)));
    return fam => { const x = L.filter(b => b.t.some(t => t.fam === fam)); if (!x.length) return 1; const m = x.reduce((s, b) => s + Math.log(b.d) - med, 0) / x.length; return Math.min(1.7, Math.max(0.6, Math.exp(0.5 * m * x.length / (x.length + 2)))); };
  }
  const dayTxt = at => new Date(at).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' });
  const PAGE = 20; let BOOK_N = PAGE, CRAFT_N = PAGE;   // how many rows of the two logs are on the page
  const moreBtn = (k, left) => (left > 0 ? `<button class="btn small quiet" type="button" data-${k}more="1">Show ${Math.min(left, PAGE)} more</button>` : '');
  function renderBook() {
    const v = $('#book-view'); if (!v) return; const L = book().filter(b => b.lg === BUNDLE.prices.league);
    $('#book-n').textContent = L.length ? L.length + ' remembered' : 'fills up as you type prices in';
    v.innerHTML = PRICES.bookHtml(L, BOOK_N);
    const w = $('#p-slow'), x = PRICES.slowHtml(); w.innerHTML = x; w.hidden = !x; renderCrafts();
  }
  // ---------- the craft log: what each followed craft cost against its plan, and what it sold for (28 Dec 2026) ----------
  // Kept up to date after every recorded step, so it needs no end: a craft that is stopped stays as it was. A sale typed here goes to the price
  // checks as well (logPrice), which is what moves the estimates. The costs are only shown against the plans: luck explains a few crafts.
  const crafts = () => (Array.isArray(S.crafts) ? S.crafts : (S.crafts = []));
  function craftNote() {
    if (!TRK || !TRK.id || !TRK.log.length || IS_EX || !STATE || !INFO) return;
    const L = crafts(), i = L.findIndex(c => c.id === TRK.id), T = TRK.targets || TARGETS;
    const e = Object.assign(i >= 0 ? L[i] : { at: Date.now() }, { id: TRK.id, lg: BUNDLE.prices.league, name: shortItem(), goal: T.some(t => t.anyGood) ? 'one more good mod' : T.map(shortGoal).join(', ').slice(0, 200), spent: TRK.spent, exp: TRK.exp, start: TRK.start, steps: TRK.log.length, log: TRK.log.slice(-40).map(x => Object.assign({}, x)), items: 1 + TRK.log.filter(x => x.op === 'New item').length, done: !!(T.length && ENG.allSatisfied(STATE, T)), text: $('#item-text').value });
    if (i < 0) L.unshift(e); S.crafts = L.slice(0, 60); persist(); renderCrafts();
  }
  function renderCrafts() {
    const v = $('#crafts-view'); if (!v) return; const L = crafts().filter(c => c.lg === BUNDLE.prices.league), div = DIV();
    $('#crafts-n').textContent = L.length ? L.length + ' logged' : 'fills up as you follow plans';
    if (!L.length) { v.innerHTML = '<p class="note">Use a plan\u2019s step and copy the item again: the craft is logged here by itself, what it cost against what the plan expected, and what it sold for once you say.</p>'; return; }
    v.innerHTML = window.craftLists ? window.craftLists.crafts(L, { esc, like: moneyLike, money, divTxt, sgn, div, n: CRAFT_N, more: k => moreBtn('cl', k), state: id => (TRK && TRK.id === id ? 'In progress' : shelf().some(x => x.trk.id === id) ? 'Waiting for its next copy' : 'Stopped') }) : '';
  }
  async function craftClick(e) {
    const d = e.target.closest('[data-cldel]'), b = e.target.closest('[data-clsold]');
    if (e.target.closest('[data-clmore]')) { CRAFT_N += PAGE; renderCrafts(); return; }
    if (d) { S.crafts = crafts().filter(c => c.id !== d.dataset.cldel); persist(); renderCrafts(); return; }
    if (!b) return; const c = crafts().find(x => x.id === b.dataset.clsold), box = $(`[data-clin="${b.dataset.clsold}"]`), v = parseAmt(box ? box.value : ''); if (!c) return;
    if (!(v > 0)) { if (box) { box.placeholder = 'e.g. 3 div or 40c'; box.focus(); } return; }
    c.sold = v; c.note = ''; persist(); renderCrafts();
    try { const r = await logPrice(c.text || '', v, 'sold'); c.note = r && r.msg ? 'the estimates now follow it' : ''; } catch (x) { console.error(x); }
    persist(); renderCrafts();
  }
  /** Two copies of one item, before and after a step: do they fit the rules the plans rest on? (src/learn.js) */
  const LEARN = () => window.craftLearn;
  /** What a copy or an answer showed, handed on to the Windows app's own list of what it saw work (local/seen.js). Nowhere else is anybody listening. */
  const SAW = (what, o) => { try { if (window.appSaw) window.appSaw(what, Object.assign({ E: ENG, S }, o)); } catch (e) { console.error('seen', e); } };
  function learnFrom(before, after, step, nx) { try { if (LEARN() && !IS_EX && before && LEARN().see(ENG, S, before, after, step)) { LEARN().apply(ENG, S); persist(); renderLearn(); } } catch (e) { console.error(e); } if (!IS_EX && before) SAW('pair', { before, after, step: nx || null }); }
  function renderLearn() { const v = $('#learn-view'); if (!v || !LEARN()) return; $('#learn-n').textContent = LEARN().sub(S, ENG); v.innerHTML = LEARN().html(S, ENG); }
  function learnClick(e) { if (!LEARN() || !LEARN().click(e, S)) return; persist(); renderLearn(); if (LEARN().apply(ENG, S) && STATE && TARGETS.length && !TRK) runPlan(); }
  /** High-end items, and what goes well with the mods picked (src/high.js). */
  const HIGH = () => window.craftHigh, hiCtx = () => ({ esc, ico, day: at => dayTxt(Date.parse(at)) });
  function renderHigh() { const v = $('#high-view'); if (!v || !HIGH()) return; v.innerHTML = HIGH().html(S, hiCtx()); }
  /** Its own page over the crafting page, as Bases to buy is. */
  function showHigh(on) { if (on) { showSort(false); showFilter(false); showShop(false); renderHigh(); } ROOT.classList.toggle('is-shopping', on); $('#p-high').hidden = !on; pageMark(); }
  function highClick(e) {
    const k = e.target.closest('[data-hikind]'), a = e.target.closest('[data-hiat]'); if (k || a) { if (k) { S.highKind = k.dataset.hikind; S.highAt = null; } else S.highAt = +a.dataset.hiat; persist(); renderHigh(); return; }
    const b = e.target.closest('[data-hiplan]'), x = b && HIGH().sets[+b.dataset.hiplan]; if (!x) return; showHigh(false);
    goalStart(x.slug, x.base, { lvl: SHOP_ILVL, targets: x.fams.map(([fam, maxTier]) => ({ fam, maxTier })), memo: { made: true, v: '', s: x.slug, b: x.base, n: x.base, left: [] } }); const p = $('#p-triage'); if (p) p.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  /** Under the wanted mods: what top players wear beside them that this item can still take. */
  function withHtml() {
    if (!HIGH() || S.goal !== 'exact' || !S.targets.length || S.targets.length > 4 || TRK) return ''; const fl = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base), of = f => fl.find(x => x.fam === f), on = S.targets.map(t => of(t.fam)).filter(Boolean), room = { prefix: STATE.base.mp != null ? STATE.base.mp : 3, suffix: STATE.base.ms != null ? STATE.base.ms : 3 };
    const L = HIGH().goes(STATE.slug, S.targets.map(t => t.fam)).filter(x => { const f = of(x.fam); return f && !lone(STATE, f.tiers[0]) && on.filter(y => y.side === f.side).length < room[f.side] && !on.some(y => y.fam === f.fam || [...y.groups].some(g => f.groups.has(g))) && !(f.essOnly && on.some(y => y.essOnly)) && !(f.desecOnly && on.some(y => y.desecOnly)); }).slice(0, 3);
    return L.length ? `<div class="goes"><p class="note"><b>Goes well with these</b> (top players wear them together)</p><div class="row">${L.map(x => `<button class="btn small" type="button" data-goes="${esc(x.fam)}" title="${x.p}% of those with ${esc(nameOf(x.of, STATE.slug))} also have it">+ ${esc(nameOf(x.fam, STATE.slug))} <span class="note num">${x.p}%</span></button>`).join('')}</div></div>` : '';
  }
  function goesAdd(fam) { const f = ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === fam); if (!f) return; S.autoTargets = false; S.goal = 'exact'; S.targets.push({ fam, maxTier: Math.min(Math.max(...S.targets.map(t => t.maxTier)), Math.max(...f.tiers.map(t => t.tier))) }); parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); goalEdit(); }
  const plainFam = fam => ENG.anyOf(fam) ? ENG.anyOf(fam).map(f => f.replace('Resistance', '').toLowerCase()).join(' / ') + ' resistance' : fam.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^Increased |^Base /, '').toLowerCase();

  // ---------- ways to profit: sellable versions of this item ----------
  let IDEAS = null, ID_SEQ = 0, ID_T = null, DEM = null;   // DEM: the wanted lists, set in bind()
  const canIdea = () => !!(STATE && INFO && !aiming() && !INFO.corrupted && INFO.rarity !== 'unique' && DEM && ENG.G[STATE.slug].loaded);
  /** What a finished one has to sell for so a try on this item earns at least "Worth crafting from", failures included. */
  const lineEx = () => minProfitDiv() * DIV();
  /** What a miss on this route still sells for, on average, at the prices known now. */
  const missEx = (r, w) => { const now = nowDiv() * DIV(), known = seenPrices(STATE.slug), one = x => Math.max(known.length ? ENG.valueOf(x, known, 0) : 0, Math.min(now, w(x))); return r.fails.length ? r.fails.reduce((s, x) => s + one(x), 0) / r.fails.length : 0; };   // never more than the item is worth now, unless you priced one like it
  /** Under this chance a plan is called a long shot, never a profit, whatever the estimate says. */
  const LONG_SHOT = 0.1;
  const ideaRoute = (o, known) => o.routes.map(r => { const left = Math.min(missEx(r, known), ideaSale(o, known)); return { r, left, need: Math.max(0, (r.cost + nowDiv() * DIV() + lineEx() - (1 - r.p) * left) / r.p) }; }).sort((a, b) => a.need - b.need)[0];
  /** Average profit of one try at a sale price, on the route that earns most there. */
  const ideaSale = (o, w) => { const v = parseAmt(o.price); return v > 0 ? v * DIV() : Math.min(w(asItem(STATE.slug, o.targets, STATE.base, STATE.ilvl, STATE.socks)), 3 * (nowDiv() * DIV() + Math.min(...o.routes.map(r => r.cost / r.p)))); };
  const ideaProfit = (o, w) => { const v = ideaSale(o, w), now = nowDiv() * DIV(); return Math.max(...o.routes.map(r => r.p * v + (1 - r.p) * Math.min(v, missEx(r, w)) - r.cost - now)); };
  const ideaOn = o => S.goal === 'exact' && tKey(mustOf(S.targets)) === tKey(o.targets);
  function renderIdeas() {
    const box = $('#p-ideas'), v = $('#ideas'); if (!box) return;
    if (!canIdea() || !IDEAS) { box.hidden = true; return; }
    box.hidden = false;
    if (IDEAS.busy) { $('#id-sub').textContent = 'comparing'; v.innerHTML = `<p class="note" role="status">Comparing sellable versions of this item… <span id="id-prog">${Math.round((IDEAS.f || 0) * 100)}%</span></p>`; return; }
    if (!IDEAS.ideas.length) { $('#id-sub').textContent = 'none found'; v.innerHTML = `<p class="note">${IDEAS.tried ? 'No in-demand version of this item has a fair chance (5% or better).' : 'Nothing in demand fits beside the mods it already has.'}</p>`; return; }
    const known = worthFn(), L = IDEAS.ideas, pr = L.map(o => ideaProfit(o, known)), top = Math.max(...pr.map(x => x == null ? -Infinity : x));
    $('#id-sub').textContent = `${L.length} version${L.length === 1 ? '' : 's'} that sell${L.length === 1 ? 's' : ''}, by estimate`;
    v.innerHTML = '<div class="ideas">' + L.map((o, i) => {
      const have = o.targets.filter(t => ENG.targetSatisfied(STATE, ENG.resolveTarget(STATE.slug, t.fam, t.maxTier))), add = o.targets.filter(t => !have.includes(t)), nm = t => esc(goalName(t).replace(/ \(T.*$/, ''));
      const win = pr[i] != null && pr[i] === top && pr[i] >= lineEx(), best = ideaRoute(o, known);
      const res = pr[i] == null ? '' : !(parseAmt(o.price) > 0) ? (w => `<b class="${w[0]}">${w[1].charAt(0).toUpperCase() + w[1].slice(1)}</b> (estimate)`)(payWord(pr[i], pr[i] > (best.r.cost || 0) + nowDiv() * DIV())) : pr[i] > 0 ? `<b class="num${pr[i] >= lineEx() ? ' good-t' : ''}">+${money(pr[i])}</b> average profit${parseAmt(o.price) > 0 ? '' : ' (estimate)'}${pr[i] >= lineEx() ? '' : `, under your ${money(lineEx())} line`}` : `<b class="num bad-t">Loses ${money(-pr[i])}</b> on average${parseAmt(o.price) > 0 ? '' : ' (estimate)'}`;
      return `<article class="idea${ideaOn(o) ? ' on' : ''}"><h3>${esc(o.label)}${best.r.p < LONG_SHOT ? ' <span class="pill warn">long shot</span>' : ''}${win && best.r.p >= LONG_SHOT ? ' <span class="pill good">best earner</span>' : ''}</h3>
        <ul class="i-add">${add.map(t => `<li>${nm(t).replace(/^\+/, "")}</li>`).join('')}</ul>
        <p class="i-need">${parseAmt(o.price) > 0 ? `Worth it above <b class="num">${money(best.need)}</b>` : `Sells for <b class="num">${estTxt(ideaSale(o, known))}</b>`}</p><p class="note">${pctf(best.r.p)} success · ${money(best.r.cost)} a try${best.left > 0.5 ? ` · a miss sells for ${money(best.left)}` : ''}</p>
        <label class="f">Cheapest one listed${o.at ? ` (checked ${dayTxt(o.at)})` : ''}<input type="text" data-idprice="${i}" autocomplete="off" placeholder="div, or 5c" value="${esc(o.price || '')}"></label>
        <p class="i-res" aria-live="polite">${res}</p>
        <div class="row"><a class="btn small" target="_blank" rel="noopener" href="${tradeUrl(o.targets)}">Listings</a><button class="btn small quiet" type="button" data-idpick="${i}"${ideaOn(o) ? ' disabled' : ''}>${ideaOn(o) ? 'Shown above' : 'Show plan'}</button></div></article>`;
    }).join('') + `</div><p class="note">"Worth it above" counts failed tries. Ideas follow general demand and estimated prices, not live listings.</p>`;
    v.querySelectorAll('[data-idprice]').forEach(moneyBox);
  }
  function pickIdea(i) {
    const o = IDEAS && IDEAS.ideas[i]; if (!o || !STATE) return;
    S.targets = o.targets.map(t => ({ fam: t.fam, maxTier: t.maxTier })); S.autoTargets = true; S.targetsSlug = STATE.slug; $('#e-value').value = o.price || '';
    TRK = null; renderTrack();
    parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); renderIdeas(); return runPlan(false);
  }
  /** then: also show the cheapest idea's plan (a newly pasted item whose targets nobody chose). */
  async function runIdeas(then) {
    if (!canIdea()) { IDEAS = null; renderIdeas(); if (then && STATE && TARGETS.length) runPlan(false); return; }
    if (then) planStart(); const my = ++ID_SEQ, st = STATE; ID_THEN = !!then; const old = IDEAS && IDEAS.ideas || [], kind = DEM.kind(st.slug);
    IDEAS = { busy: true, f: 0, ideas: [] }; renderIdeas(); if (then) planLoad(0.02, 'Comparing versions of this item', true);
    let R = null;
    try { R = await ENG.profitIdeas(st, f => (idle(st, f.tiers[0]) ? Infinity : DEM.rank(f, kind, st)), Object.assign(econOpts(), { learn: learned(), priceOf: l => { const b = bookOf(l); return b ? b.d * DIV() : null; }, knownSets: mine(FRESH).filter(b => b.s === st.slug && b.t.length > 1).sort((a, b) => b.d - a.d).map(b => b.t) }), f => { if (my === ID_SEQ && IDEAS) { IDEAS.f = f; if (then) planLoad(Math.max(0.02, f), 'Comparing versions of this item', true); const e = $('#id-prog'); if (e) e.textContent = Math.round(f * 100) + '%'; } }, () => my !== ID_SEQ); }
    catch (e) { console.error(e); }
    if (my !== ID_SEQ) return; ID_THEN = false; if (!STATE) { IDEAS = null; planLoad(null); renderIdeas(); return; }   // the item was taken out while this ran
    if (PLAN_WAIT) queueReroll();
    IDEAS = R || { ideas: [], tried: 0 };
    IDEAS.ideas.forEach(o => { const p = old.find(x => tKey(x.targets) === tKey(o.targets)); if (p && p.price) { o.price = p.price; o.at = p.at; return; } const b = bookOf(o.targets); if (b && Date.now() - b.at < 3 * DAY) { o.price = divTxt(b.d); o.at = b.at; } });
    renderIdeas();
    if (then) { const pr = IDEAS.ideas.map(o => ideaProfit(o, worthFn())), b = pr.reduce((m, x, k) => x != null && x > 0 && (m < 0 || x > pr[m]) ? k : m, -1); if (IDEAS.ideas.length && S.autoTargets && S.goal !== 'exact' && divIn('#e-value') == null) pickIdea(Math.max(0, b)); else if (STATE && TARGETS.length) runPlan(false); else planLoad(null); }
  }
  function queueIdeas() { clearTimeout(ID_T); ID_T = setTimeout(() => runIdeas(false), 500); }
  function dropIdeas() { ID_SEQ++; ID_THEN = false; planLoad(null); clearTimeout(ID_T); IDEAS = null; renderIdeas(); }

  // ---------- bases to buy: a white base, the recipe that did best on it, and the most it is worth paying for one (25 Dec 2026) ----------
  // Each kind of item gets the same few cheap recipes simulated on a white base of the most wanted type at item level 82, bad results
  // left early, the finished item valued by the estimate (2 div at most). The estimates say almost any base makes a fortune, which cannot be
  // true or everyone would do it. So they only rank the bases: the most to pay assumes a try brings back half its estimate, and never more
  // than SHOP_CEIL times the currency it takes.
  const SHOP_ILVL = 82, SHOP_CEIL = 1.5; let SHOP = null, SHOP_ON = false;
  const SHOP_BASE = { Rings: 'Prismatic Ring', Amulets: 'Stellar Amulet', Belts: 'Heavy Belt', Wands: 'Twisted Wand', Staves: 'Permafrost Staff', Quivers: 'Visceral Quiver' };
  function shopBases() {
    return Object.keys(ENG.G).filter(s => !/_str_dex_int$/.test(s) && !/^(Body_Armours|Boots|Gloves|Helmets|Traps|Sceptres|(Time-Lost_)?(Diamond|Ruby|Emerald|Sapphire))$/.test(s)).map(s => {
      const all = [...ENG.G[s].bases.values()], top = all.filter(b => !b.tags.includes('not_for_sale') && !/^Rune(forged|mastered) /.test(b.n) && (b.dl || 0) <= SHOP_ILVL && ENG.baseInfo(s, b.n).tier === 1), b = SHOP_BASE[s] ? all.find(x => x.n === SHOP_BASE[s]) : top[0];
      return b ? { s, b: b.n, also: SHOP_BASE[s] ? [] : top.slice(1, 4).map(x => x.n) } : null;
    }).filter(Boolean);
  }
  /** The recipes: tier of the first three orbs (or an essence, or Alchemy), the Exalted Orb to fill with, and how many good mods it takes to go on. */
  function shopRecipes(slug) {
    const L = [], ess = [...ENG.OPS.values()].filter(o => o.kind === 'regular_essence' && ENG.price(o.name) != null && (o.forced || {})[slug] && !(o.maxIlvl != null && o.maxIlvl < SHOP_ILVL));
    for (const ex of ['Exalted Orb', 'Greater Exalted Orb']) for (const need of [1, 2]) {
      for (const t of ['', 'Greater ']) L.push({ open: 'orbs', t, ex, need });
      L.push({ open: 'alch', ex, need }); if (need === 2) for (const e of ess) L.push({ open: 'ess', e: e.name, ex, need });
    }
    const ok = r => [r.ex].concat(r.open === 'alch' ? ['Orb of Alchemy'] : r.open === 'ess' ? ['Orb of Transmutation', r.e] : ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb'].map(n => r.t + n)).every(n => ENG.price(n) != null); return L.filter(ok);
  }
  function shopTry(st, r, rng, good, two) {
    let cost = 0; const use = (op, om) => { const x = ENG.applyOp(st, op, om || [], rng, new Set()); if (!x.ok) return false; st = x.state; cost += ENG.price(op) + (om || []).reduce((s, o) => s + ENG.price(o), 0); return true; };
    if (r.open === 'alch') use('Orb of Alchemy');
    else if (r.open === 'ess') { use('Orb of Transmutation'); use(r.e); }
    else { use(r.t + 'Orb of Transmutation'); use(r.t + 'Orb of Augmentation'); if (good(st) >= 1) use(r.t + 'Regal Orb'); }
    for (let k = 0; st.rarity === 'rare' && k < 4 && roomOn(st) && good(st) >= r.need; k++) if (!use(r.ex, two && roomOn(st) >= 2 ? [PoE2Craft.DBL_OMEN] : [])) break;
    return { st, cost };
  }
  async function shopOne(x) {
    if (!ENG.G[x.s].loaded) await ensureGroup(x.s);
    const st = ENG.freshState(x.s, x.b, SHOP_ILVL); if (!st) return null;
    const w = onItem({ slug: x.s, base: st.base, rarity: 'normal', ilvl: SHOP_ILVL, mods: [] }, st, () => worthFn()), good = s => s.mods.filter(m => modValue(s, m.m).v > 0).length, omen = ENG.price(PoE2Craft.DBL_OMEN), top = 2 * DIV();
    const run = (r, n, seed) => { const rng = ENG.mulberry32(seed), two = omen != null && omen < ENG.price(r.ex); let v = 0, c = 0, hit = 0; for (let i = 0; i < n; i++) { const y = shopTry(st, r, rng, good, two), z = Math.min(top, w(y.st)); v += z; c += y.cost; if (z >= DIV() / 2) hit++; } return Object.assign({ v: v / n, c: c / n, hit: hit / n, two }, r); };
    const L = shopRecipes(x.s).map(r => run(r, 200, 7)).sort((a, b) => b.v / 2 - b.c - (a.v / 2 - a.c)).slice(0, 3); await new Promise(r => setTimeout(r, 0));
    const b = L.map(r => run(r, 1500, 99)).sort((a, b) => b.v / 2 - b.c - (a.v / 2 - a.c))[0]; if (!b) return null;
    const kind = DEM.kind(x.s), want = ENG.familyList(x.s, SHOP_ILVL, st.base).filter(f => !f.any && !f.desecOnly && !idle(st, f.tiers[0]) && DEM.rank(f, kind) < Infinity).sort((a, b) => DEM.rank(a, kind, st) - DEM.rank(b, kind, st)).map(f => nameOf(f.fam, x.s).replace(/^[#%+\s]+(to |increased )?/, '').replace(/all (chaos|cold|fire|lightning|physical) spell/i, 'one element\u2019s Spell')).filter((n, i, A) => A.indexOf(n) === i).slice(0, 7);
    return { s: x.s, b: x.b, also: x.also, r: b, want, score: b.v / 2 - b.c, pay: Math.min(b.v / 2, SHOP_CEIL * b.c) - b.c };
  }
  /** Everything the list is worked out from: prices (the nightly ones and typed ones), the player's own sales and marks, and the rules and code themselves. The same mark gives the same list (every try is seeded), so
      a finished one is kept in the browser for the next visit. A change in the mod data alone shows with the next night's prices. */
  const SHOP_KEEP = 'poe2craft.shop'; let CODE = '';
  const mark = t => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const plainly = x => JSON.stringify(x, (k, v) => (typeof v === 'function' || v instanceof RegExp ? String(v) : v));
  function shopKey() {
    if (!CODE) CODE = mark(String(window.craftMount) + plainly(window.PoE2CraftData)) + PoE2Craft.RULES;
    return CODE + mark(plainly([BUNDLE.prices.fetchedAt, BUNDLE.prices.league, ENG.DATA.meta, ENG.priceTable, ENG.learnt, WORN, S.book, S.blood, S.bloodOff, S.use, $('#e-cur').value, TRK && TRK.orig]));
  }
  function shopKept(key) { try { const o = JSON.parse(localStorage.getItem(SHOP_KEEP)); return o && o.key === key && Array.isArray(o.rows) ? { rows: o.rows, n: o.of, of: o.of, key } : null; } catch (e) { return null; } }
  async function runShop(on) {
    const L = shopBases(), my = {}; if (on) SHOP.busy = my; else SHOP = { rows: [], n: 0, of: L.length, busy: my, key: shopKey() }; renderShop(); warm(L.slice(SHOP.n).map(x => x.s));
    for (const x of L.slice(SHOP.n)) {
      if (!SHOP_ON || !SHOP || SHOP.busy !== my) return;
      let r = null; try { r = await shopOne(x); } catch (e) { console.error(e); if (SHOP) SHOP.bad = true; }
      if (!SHOP || SHOP.busy !== my) return;
      SHOP.n++; if (r && r.pay >= 1) SHOP.rows.push(r); renderShop(); await new Promise(r => setTimeout(r, 0));
    }
    SHOP.busy = null; renderShop();
    if (!SHOP.bad) try { localStorage.setItem(SHOP_KEEP, JSON.stringify({ key: SHOP.key, rows: SHOP.rows, of: SHOP.of })); } catch (e) { /* worked out again next time */ }
  }
  const shopSteps = r => {
    const g = n => `${n} good mod${n === 1 ? '' : 's'}`, L = r.open === 'alch' ? [[['Orb of Alchemy'], 'makes it rare']] : r.open === 'ess' ? [[['Orb of Transmutation'], 'makes it magic'], [[r.e], 'makes it rare with a mod you choose']] : [[[r.t + 'Orb of Transmutation', r.t + 'Orb of Augmentation'], 'two mods'], [[r.t + 'Regal Orb'], `only with at least ${g(1)}; if not, stop here`]];
    L.push([[r.ex].concat(r.two ? [PoE2Craft.DBL_OMEN] : []), `keep filling while it has at least ${g(r.need)}${r.two ? '; the omen adds two mods an orb while two slots are free' : ''}`]);
    return `<ol class="shop-steps">${L.map(([o, t]) => `<li>${o.map(n => ico(n, 'sm')).join('')}<span><b>${o.map(esc).join(' + ')}</b> ${t}.</span></li>`).join('')}<li><span><b>Paste it here</b> to see what it is worth and whether to go on. Sell the good ones, vendor the rest.</span></li></ol>`;
  };
  /** White bases of this type on the trade site, up to the most it is worth paying. */
  function shopUrl(r, lvl) {
    const q = { query: { status: { option: 'securable' }, type: r.b, stats: [{ type: 'and', filters: [] }], filters: { type_filters: { filters: { rarity: { option: 'normal' }, ilvl: { min: lvl || SHOP_ILVL } } } } }, sort: { price: 'asc' } };
    if (r.pay >= 1) q.query.filters.trade_filters = { filters: { price: { option: 'exalted', max: Math.floor(r.pay) } } };
    return 'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(BUNDLE.prices.league) + '?q=' + encodeURIComponent(JSON.stringify(q));
  }
  function renderShop() {
    const v = $('#shop-list'); if (!v || !SHOP) return; const L = SHOP.rows.slice().sort((a, b) => b.score - a.score);
    $('#shop-sub').textContent = SHOP.busy ? `Trying recipes on ${SHOP.of} kinds of item… ${SHOP.n} done.` : L.length ? 'Best first, by estimated values. Make two or three and sell them before you buy a stack.' : 'No blank base is worth buying at today\u2019s prices.';
    $('#shop-again').hidden = !!SHOP.busy; v.innerHTML = window.craftLists ? window.craftLists.shop(L, SHOP, { esc, ico, money, url: shopUrl, steps: shopSteps, ilvl: SHOP_ILVL }) : '';
  }
  function shopClick(e) { const k = e.target.closest('[data-shopk]'), b = e.target.closest('[data-shop]'), m = e.target.closest('#shop-more'); if (!SHOP || !(k || b || m)) return; if (k) { SHOP.kind = k.dataset.shopk; SHOP.sel = null; } else if (b) SHOP.sel = b.dataset.shop; else SHOP.all = true; renderShop(); if (b && innerWidth <= 1100) { const a = $('#shop-list .ls-s'); if (a) a.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
  /** The pages inside Craft are tabs under its name: which one is open. */
  function pageMark() { [['btn-high', 'p-high'], ['btn-shop', 'p-shop'], ['btn-sort', 'p-sort'], ['btn-filter', 'p-filter']].forEach(([b, p]) => { const on = !$('#' + p).hidden; $('#' + b).classList.toggle('on', on); $('#' + b).setAttribute('aria-pressed', String(on)); }); }
  function showShop(on) {
    SHOP_ON = on; ROOT.classList.toggle('is-shopping', on); $('#p-shop').hidden = !on; pageMark(); if (!on) { if (SHOP) SHOP.busy = null; return; }   // half done: goes on from there
    showSort(false); const key = shopKey(); if (!SHOP || SHOP.key !== key) SHOP = shopKept(key); if (!SHOP) runShop(); else if (SHOP.n < SHOP.of) runShop(true); else renderShop();
  }

  // ---------- start from a goal: the base to buy, the most to pay for one, and how many (28 Dec 2026) ----------
  // No item yet: pick a kind of item and a base, and the page takes a white one at item level SHOP_ILVL with mods picked by hand as the goal.
  // Such a base has to be bought, so the plan's top route is turned round: what may one cost so that a finished item still leaves "Worth
  // crafting from", every miss written off. On an estimated sale price a finished one counts for half of it and never for more than SHOP_CEIL
  // times its currency, as under Bases to buy. The engine works the adaptive plan out again at the price found (buySteps), since that plan
  // gives up on a base sooner the cheaper the next one is. The same card shows for any white base with picked mods (a pasted one, Craft this).
  const DEF_WORD = { str: 'armour', dex: 'evasion', int: 'energy shield', str_dex: 'armour and evasion', str_int: 'armour and energy shield', dex_int: 'evasion and energy shield' };
  const typeWord = s => { const m = s.match(/^(.*?)_((?:str|dex|int)(?:_(?:dex|int))?)$/); return (m ? m[1] : s).replace(/_/g, ' ') + (m ? ' (' + DEF_WORD[m[2]] + ')' : ''); };
  /** A kind of item's bases worth starting from, best first: tier 1, then tier 2; where a kind has no tiers, every base that drops by SHOP_ILVL. */
  function goalBases(slug) {
    const all = [...ENG.G[slug].bases.values()].filter(b => !b.tags.includes('not_for_sale') && !/^Rune(forged|mastered) /.test(b.n) && (b.dl || 0) <= SHOP_ILVL), t = b => ENG.baseInfo(slug, b.n).tier;
    const L = all.filter(b => t(b) === 1).concat(all.filter(b => t(b) === 2)), first = SHOP_BASE[slug] && all.find(b => b.n === SHOP_BASE[slug]);
    return (L.length ? L : all.slice().sort((a, b) => (b.dl || 0) - (a.dl || 0))).sort((a, b) => (b === first) - (a === first)).map(b => ({ n: b.n, t: t(b) }));
  }
  const goalOpts = slug => goalBases(slug).map(b => `<option value="${esc(b.n)}">${esc(b.n)}${b.t === 2 ? ' (tier 2)' : ''}</option>`).join('');
  function goalPick() {
    if (!ENG) return '';
    const L = shopBases().map(x => x.s).sort((a, b) => typeWord(a).localeCompare(typeWord(b))), cur = L.includes(S.goalType) ? S.goalType : 'Rings';
    const kind = s => s.replace(/_(?:str|dex|int)(?:_(?:dex|int))?$/, ''), P = new Map(); L.forEach(s => { if (!P.has(kind(s))) P.set(kind(s), s); });
    return `<h2>Or start from a goal</h2><div class="gk" role="group" aria-label="What to make">${[...P].map(([k, s]) => `<button type="button" class="gk-b${k === kind(cur) ? ' on' : ''}" data-gk="${s}">${ico((goalBases(s)[0] || {}).n)}<span>${esc(k.replace(/_/g, ' '))}</span></button>`).join('')}</div><div class="row goal-row"><select id="goal-type" aria-label="Kind of item">${L.map(s => `<option value="${s}"${s === cur ? ' selected' : ''}>${esc(typeWord(s))}</option>`).join('')}</select><select id="goal-base" aria-label="Base">${goalOpts(cur)}</select><button class="btn small" id="goal-go" type="button">Start</button></div>${aimHtml()}`;
  }
  /** A white base of that kind becomes the item on the page, with the most wanted mods as a first goal to change. Nothing is planned until asked. */
  async function goalStart(slug, base, copy) {
    clearTimeout(AUTO_RUN_T); AUTO_RUN_T = null; AUTO_RUN = false; S.goalType = slug;
    $('#item-text').value = 'Rarity: Normal\n' + base + '\n--------\nItem Level: ' + (copy ? copy.lvl : SHOP_ILVL) + '\n';
    S.copy = copy ? copy.memo : null; S.targets = []; S.autoTargets = false; S.goal = 'exact'; S.use = ''; TRK = null; IS_EX = false; $('#e-cur').value = ''; $('#e-value').value = '';
    await refreshAll(false); if (!STATE) return;
    if (copy) { S.targets = copy.targets; S.targetsSlug = slug; } else { S.copy = madeMemo('good'); const G = themes(), g = G.find(x => x.id === S.theme) || G[0]; if (g) themeSet(g, 'good'); else { if (ROOT.__crAutoFill) ROOT.__crAutoFill(); S.targets = verTargets('good'); } S.autoTargets = false; S.targetsSlug = slug; } S.goal = 'exact';
    parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); renderTriage(); persist();
    if (S.targets.length) return runPlan(false);
    $('#plan-note').textContent = 'Add the mods you want.';
  }
  // Cheap, Good, Great (28 Dec 2026): the goal's mods at three levels of roll, each planned in full, so a tap shows its plan at once and the figures on
  // the button are the plan's own. S.copy.made marks a goal made here: it is planned like a pasted target (aiming), by chance and currency, never by profit.
  // S.copy.v is the version picked, '' when the tiers were set by hand.
  const VERSIONS = [['cheap', 'Cheap', 4], ['good', 'Good', 3], ['great', 'Great', 2]];
  const madeMemo = v => ({ made: true, v, s: STATE.slug, b: STATE.base.n, n: STATE.base.n, left: [] });
  const madeOn = () => goalOn() && aiming() && !!S.copy.made;
  const verTargets = id => { const k = VERSIONS.find(x => x[0] === id)[2], fl = ENG.familyList(STATE.slug, STATE.ilvl); return S.targets.map(t => { const f = fl.find(x => x.fam === t.fam); return asT(t, f ? Math.min(k, Math.max(...f.tiers.map(x => x.tier))) : t.maxTier); }); };
  const tierSig = L => L.map(t => t.fam + ':' + t.maxTier).sort().join();
  /** The versions that differ. Where the mods have too few tiers for all three, the lower one goes. */
  const verList = () => VERSIONS.filter(([id], i) => !VERSIONS.slice(i + 1).some(y => tierSig(verTargets(y[0])) === tierSig(verTargets(id))));
  const verOn = () => madeOn() && TARGETS.length > 0 && verList().length > 1;   // mods with too few tiers for two versions have nothing to pick
  const verKey = () => JSON.stringify([STATE.base.n, STATE.ilvl, S.targets.map(t => (t.nice ? '~' : '') + t.fam).sort(), readEx(), S.prices || {}].concat(['#e-value', '#e-cur', '#e-chaos', '#e-rank', '#e-rate'].map(q => $(q).value)));
  let VERS = null, VER_SEQ = 0, VER_T = null;   // VERS: { key, r: { id: { top, res, o } } }
  /** On a base bought for the goal: what a finished one takes from a white base, in Exalted Orbs, which is where a miss goes back to. Null otherwise. */
  const fallEx = () => (aiming() && STATE.rarity !== 'normal' && S.copy.from > 0 && S.copy.fromSig === tierSig(S.targets) ? S.copy.from : null);
  /** What a plan to a goal goes by: another white base is easily had, and costs are currency alone. An estimate of what the next item costs would only blur them. */
  function aimOpts(o) { if (!o.rankBy) o.rankBy = 'fit'; if (divIn('#e-cur') == null) o.currentValueDiv = 0; if (fallEx()) { o.fallDiv = fallEx() / DIV(); o.capDiv = Math.max(o.capDiv, 3 * o.fallDiv); } if (STATE.rarity === 'normal') o.hassleDiv = Math.min(o.hassleDiv, 0.1); return o; }
  /** The cheapest finished one, finding every new item counted. */
  function aimTop(L, o) { const all = r => (r.comb.expected == null ? Infinity : r.comb.expected + (o.fallDiv != null ? 1 - r.A0.p : 1 / r.A0.p - 1) * o.hassleDiv * DIV()); return L.filter(r => r.A0.p > 0).sort((a, b) => all(a) - all(b))[0] || null; }
  /** The plan on show goes on its version's button, then the others are planned while the page stays usable. */
  async function runVers(res, o) {
    const my = ++VER_SEQ; if (!madeOn() || !TARGETS.length) { VERS = null; return renderVers(); }
    const key = verKey(), st = STATE, L = verList(); if (!VERS || VERS.key !== key) VERS = { key, r: {} };
    const now = L.find(x => tierSig(verTargets(x[0])) === tierSig(S.targets)); if (now) VERS.r[now[0]] = { top: PLAN_TOP && PLAN_TOP.A0.p > 0 ? PLAN_TOP : null, res: res.V == null ? res : null, o };
    renderVers();
    for (const [id] of L) {
      if (VERS.r[id]) continue;
      const q = aimOpts(Object.assign(econOpts(), { n1: 80, n2: 1500, valueDiv: null })), T = resolved(st.slug, verTargets(id)); smartOpts(q);
      try {
        const g = ENG.planSteps(st, T, q); let x;
        for (;;) { const t0 = Date.now(); do x = g.next(); while (!x.done && Date.now() - t0 < 30); if (x.done) break; await new Promise(f => setTimeout(f, 0)); if (my !== VER_SEQ || st !== STATE) return; }
        VERS.r[id] = { top: aimTop(x.value.ranked, q), res: x.value, o: q };
      } catch (e) { console.error(e); VERS.r[id] = { top: null, res: null, o: q }; }
      renderVers();
    }
  }
  // Ready-made goals: Defence, Attack, Caster (readyGoals in craft_engine.js), from what top players wear together (worn in src/high.js). S.theme: the kind picked last, used for the next item too.
  const themes = () => PoE2Craft.readyGoals(ENG.familyList(STATE.slug, STATE.ilvl, STATE.base), { kind: DEM.kind(STATE.slug), want: f => DEM.want(f, DEM.kind(STATE.slug), STATE), good: GOOD, ilvl: STATE.ilvl, off: DEM.off, worn: HIGH() && HIGH().worn(STATE.slug), room: { prefix: STATE.base.mp != null ? STATE.base.mp : 3, suffix: STATE.base.ms != null ? STATE.base.ms : 3 } });
  const themeSet = (g, v) => { S.targets = g.fams.map(fam => ({ fam, maxTier: 1 })); S.targets = verTargets(v); };
  const famSig = L => L.slice().sort().join();
  function themePick(id) { const g = madeOn() && themes().find(x => x.id === id); if (!g) return; S.theme = id; S.copy.v = S.copy.v || 'good'; themeSet(g, S.copy.v); S.autoTargets = false; goalEdit(); }
  function themeBar() { const G = themes(), now = famSig(S.targets.map(t => t.fam)); return G.length > 1 || (G.length && famSig(G[0].fams) !== now) ? `<div class="ths" role="group" aria-label="Kind of goal">${G.map(g => `<button type="button" class="btn small" data-theme-id="${g.id}" aria-pressed="${famSig(g.fams) === now}">${g.name}</button>`).join('')}</div>` : ''; }
  /** What a ready-made goal rests on, in a line: only while it is the goal as it was offered. */
  function themeWhy() {
    const now = famSig(S.targets.map(t => t.fam)), g = themes().find(x => famSig(x.fams) === now), w = g && HIGH() && HIGH().worn(STATE.slug); if (!g) return '';
    return `<p class="note" id="th-why">${g.real ? `Top players wear these together: ${g.real.n} of the ${g.real.of} ${w.near ? 'most similar ' : ''}${esc(w.kind.replace(/armour$/, 'armours'))} read have ${g.fams.length === 2 ? 'both' : 'all three'}.` : 'Our own pick: too few top players were seen with one set of mods here.'}</p>`;
  }
  function renderVers() {
    const v = $('#vers'); if (!v) return; const bar = madeOn() ? themeBar() + themeWhy() : '', on = verOn(), at = document.activeElement && document.activeElement.dataset; v.hidden = !on && !bar; const th = at && at.themeId;
    if (!on) { v.innerHTML = bar; if (th) refocus(v, 'theme-id', th); return; }
    const C = VERS && VERS.key === verKey() ? VERS.r : {}, sig = tierSig(S.targets), had = at && at.ver;
    v.innerHTML = bar + `<div class="vers" role="group" aria-label="How good it should be">${verList().map(([id, name, k]) => {
      const c = C[id], r = c && c.top, sel = tierSig(verTargets(id)) === sig, e = r && r.comb.expected, n = r ? Math.max(1, Math.round(1 / r.A0.p)) : 0;
      return `<button type="button" class="ver" data-ver="${id}" aria-pressed="${sel}"><span class="ver-n">${name}</span><small>T${k} or better</small>${!c ? '<b class="num">\u2026</b><small>Working it out</small>' : !r || e == null || e > 10 * FAR_DIV * DIV() ? '<b>Out of reach</b><small>Tap to plan it anyway</small>' : `<b class="num">${costTxt(e, r.noPrice)}</b><small>a finished one</small><small><span class="num">${pctf(r.A0.p)}</span> a base \u00b7 <span class="num">${n}</span> base${n > 1 ? 's' : ''}</small>`}</button>`; }).join('')}</div>`;
    if (had) refocus(v, 'ver', had); if (th) refocus(v, 'theme-id', th);
  }
  const refocus = (v, k, x) => { const b = v.querySelector(`[data-${k}="${x}"]`); if (b) b.focus({ preventScroll: true }); };
  function goalDraw() { parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); }
  /** A sale price is for one set of mods at one version: another gets the price last typed for it, or none. */
  function verPrice() { const b = bookOf(mustOf(S.targets)); $('#e-value').value = b ? divTxt(b.d) : ''; return b; }
  function verPick(id) {
    if (!madeOn()) return; S.copy.v = id; S.targets = verTargets(id); S.autoTargets = false; clearTimeout(VER_T);
    const b = verPrice(); goalDraw(); const c = VERS && VERS.key === verKey() && VERS.r[id];
    if (!c || !c.res || !c.top || b) return runPlan(false);
    runId++; VER_SEQ++; $('#btn-plan').disabled = false; setProgress(0); $('#plan-note').textContent = ''; noFit(null); dropBuy();
    lastResult = c.res; renderResults(c.res, c.o); runBuy(c.res, c.o); runVers(c.res, c.o);
  }
  /** The goal's mods were changed by hand on a white base: a version keeps its tiers, a tier set by hand is kept as it is, and it is planned again after a pause. */
  function goalEdit(tier) {
    if (!STATE || STATE.rarity !== 'normal' || STATE.mods.length || TRK || mineOn()) return;
    if (!S.copy) S.copy = madeMemo(''); if (!S.copy.made) return;
    if (!tier && S.copy.v) S.targets = verTargets(S.copy.v); else { const x = verList().find(y => tierSig(verTargets(y[0])) === tierSig(S.targets)); S.copy.v = x ? x[0] : ''; }
    verPrice();
    runId++; VER_SEQ++; clearTimeout(VER_T); $('#btn-plan').disabled = false; setProgress(0); goalDraw(); lastResult = null; PLAN_VERDICT = null; PLAN_TOP = null;
    $('#verdict').innerHTML = $('#results').innerHTML = ''; dropBuy(); if (S.targets.length) { planStart(); VER_T = setTimeout(() => runPlan(false), 700); } renderTriage();
  }
  // Make one like this: the item on the page (someone else's, corrupted or not) becomes the goal, each mod at its tier or better, from a white one of its
  // base. Mods buyers do not look for are left out unless asked for (all): every extra exact mod makes the craft many times dearer.
  // Paste a target (28 Dec 2026): the text of the item you want sets the goal, and the item in Your item stays the one the craft starts from. With no item,
  // or on request, it starts from a white one (copyItem). S.copy.on: from the item in hand. While aiming, the page says how to get there and never whether it
  // sells: the plans go by chance and currency, and only a typed sale price brings the profit back.
  const aiming = () => !!(S.copy && STATE && S.goal === 'exact' && !mineOn() && (S.copy.s ? S.copy.s === STATE.slug : S.copy.b === STATE.base.n));
  let AIM = null;   // the open paste box: { t: what was pasted, err: why it did not work, white: a white one would work }
  function aimHtml() {
    if (TRK) return '';
    const can = canCopy(), box = !noCraft();
    return `<div class="copy-n"><div class="row">${can ? '<button class="btn small" id="copy-go" type="button">Make one like this</button>' : ''}${box ? `<button class="btn small" id="aim-go" type="button" aria-expanded="${!!AIM}">Paste a target</button>` : ''}</div>${box ? aimBox() : ''}</div>`;
  }
  const aimBox = () => (AIM ? `<div class="aim-box"><textarea id="aim-in" aria-label="The item you want" placeholder="Paste the item you want here" spellcheck="false">${esc(AIM.t || '')}</textarea>${AIM.err ? `<p class="note bad-t" role="status">${AIM.err}</p>` : ''}${AIM.white ? '<button class="btn small" id="aim-white" type="button">Start from a white one</button>' : ''}</div>` : '');
  function aimSay(t, err, white) { AIM = { t, err, white }; renderItem(); }
  /** The mods of a pasted item as a goal, each at its tier or better, for an item of that level. all: also the ones buyers do not look for. A mod only an essence or alloy
      gives has no demand figure, but somebody put it there on purpose, so it counts. */
  function goalOf(info, lvl, all) {
    const fl = ENG.familyList(info.slug, lvl), kind = DEM.kind(info.slug);
    // an essence or alloy mod that only counts as one of the ordinary kind (+3 to all Attack Skills as a +3 to Melee Skills) stands for that one
    const as = x => { const a = (x.m && x.m.also) || {}; return fl.some(f => f.fam === (x.m || {}).fam) ? [x.m.fam, x.m.tier] : Object.entries(a).filter(([k, t]) => t < 99 && fl.some(f => f.fam === k)).sort((p, q) => p[1] - q[1])[0] || []; }, of = x => x.m && !x.unk && fl.find(f => f.fam === as(x)[0]);
    const have = info.mods.filter(of), one = { slug: info.slug, base: info.base, socks: info.socks }, want = have.filter(x => !lone(one, x.m) && (DEM.rank(of(x), kind) < Infinity || of(x).essOnly)), pick = all || !want.length ? have : want, targets = [];
    for (const x of pick) { const [fam, maxTier] = as(x); if (!targets.some(t => t.fam === fam)) targets.push({ fam, maxTier }); }
    return { pick, targets, memo: { s: info.slug, b: info.base.n, n: info.rarity === 'rare' && info.name || info.base.n, left: info.mods.filter(x => !pick.includes(x)).map(x => noRange(x.text) || 'a hidden mod'), more: have.length > pick.length } };
  }
  async function aimItem(text, all) {
    text = String(text || ''); const slug = ENG.detectSlug(text), held = STATE; AIM = null;
    if (slug && !ENG.G[slug].loaded) { try { await ensureGroup(slug); } catch (e) { return aimSay(text, 'Could not load the mod data for that item. Check your connection and paste it again.'); } if (held !== STATE) return; }
    const info = ENG.parseItem(text);
    if (info.rarity === 'unique') return aimSay(text, 'That is a unique: it cannot be crafted.');
    if (!info.slug || !info.mods.some(x => x.m && !x.unk)) return aimSay(text, 'No mods could be read from that. In game, hover the item and press Ctrl+Alt+C, then paste it here.');
    if (!STATE || noCraft()) return copyItem(text, all);
    if (info.slug !== STATE.slug) return aimSay(text, `It can be made, but not from yours. Yours is ${esc(STATE.base.n)} and that is ${esc(info.base.n)}: another kind of item, and a craft never changes the base.`, true);
    const g = goalOf(info, STATE.ilvl, all); if (!g.pick.length) return aimSay(text, 'None of its mods can be crafted.');
    const high = g.pick.filter(x => (x.m.lvl || 0) > STATE.ilvl), no = g.pick.filter(x => !high.includes(x) && !ENG.canRoll(STATE.slug, STATE.base, x.m.fam)), names = L => L.map(x => esc(noRange(x.text))).join('; ');
    if (high.length || no.length) return aimSay(text, `${no.length ? 'Yours cannot get there.' : 'It can be made, but not from yours.'} ${high.length ? `It is item level ${STATE.ilvl}, and this needs ${Math.max(...high.map(x => x.m.lvl))}: ${names(high)}. ` : ''}${no.length ? `${esc(STATE.base.n)} cannot roll: ${names(no)}.` : ''}`, true);
    clearTimeout(AUTO_RUN_T); AUTO_RUN_T = null; AUTO_RUN = false; dropIdeas(); $('#e-value').value = '';
    S.copy = Object.assign(g.memo, { t: text, on: true }); S.targets = g.targets; S.targetsSlug = STATE.slug; S.autoTargets = false; S.goal = 'exact'; S.use = ''; PLAN_VERDICT = null; TRK = null; renderTrack();
    parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); renderTriage(); persist();
    return runPlan(false);
  }
  const canCopy = () => !!(INFO && INFO.slug && INFO.rarity !== 'unique' && !TRK && INFO.mods.some(x => x.m && !x.unk));
  function copyItem(text, all) {
    const info = ENG.parseItem(text); if (!info.slug) return;
    const g = goalOf(info, Math.max(SHOP_ILVL, info.ilvl || 0), all); if (!g.pick.length) return; AIM = null;
    return goalStart(info.slug, info.base.n, { lvl: Math.max(SHOP_ILVL, ...g.pick.map(x => x.m.lvl || 0)), targets: g.targets, memo: Object.assign(g.memo, { t: text }) });
  }
  function copyNote() {
    const c = S.copy; if (!aiming() || (c.made && goalOn())) return ''; const on = c.on, btn = (id, t, q) => `<button class="btn small${q ? ' quiet' : ''}" id="${id}" type="button">${t}</button>`;
    if (c.made) return `<div class="copy-n"><p class="note"><b>On the way to your goal.</b></p>${TRK ? '' : `<div class="row">${btn('aim-go', 'Paste a target') + btn('aim-drop', 'Drop the goal', true)}</div>${aimBox()}`}</div>`;
    return `<div class="copy-n"><p class="note"><b>Making one like ${esc(c.n)}</b>, from ${on ? 'your item' : 'a white base'}.${c.left.length ? ` Left out: ${c.left.map(esc).join('; ')}.` : ''}</p>${TRK ? '' : `<div class="row">${c.more ? btn('copy-all', 'Copy every mod') : ''}${btn('aim-go', 'Another target') + (on ? btn('aim-white', 'Start from a white one') + btn('aim-drop', 'Drop the target', true) : btn('copy-back', 'Back to the item', true))}</div>${aimBox()}`}</div>`;
  }
  /** A white base and mods picked by hand: the craft starts with buying it. */
  const goalOn = () => !!(STATE && STATE.rarity === 'normal' && !STATE.mods.length && S.goal === 'exact' && !TRK && !mineOn());
  let BUY = null, BUY_SEQ = 0;
  function dropBuy() { BUY_SEQ++; BUY = null; renderBuy(); }
  async function runBuy(res, o) {
    const my = ++BUY_SEQ, run = runId, st = STATE; BUY = null;
    if (!goalOn() || !TARGETS.length || !res.ctx) return renderBuy();
    // always the plan under Do this, so the two never give two counts (28 Dec 2026; it used to look for the route that lets a base cost most)
    const typed = res.V != null, keep = minProfitDiv() * DIV(), r = PLAN_TOP && PLAN_TOP.p && PLAN_TOP.A0.p > 0 ? PLAN_TOP : null, sell = r && (a => (typed ? res.V : Math.min((r.raw || 0) / 2, SHOP_CEIL * a.cost / a.p)));
    if (aiming() && !typed && r) { const a = r.A0, q = a.p, n = { p: q, each: 1 / q, n90: q >= 1 ? 1 : Math.ceil(Math.log(0.1) / Math.log(1 - q)) }; BUY = Object.assign({ at: n, cost: a.meanCost, noPrice: r.noPrice, base: st.base.n, ilvl: st.ilvl }, n); renderBuy(); return runPart(res, o, r, my); }
    if (!r) { BUY = { none: true, base: st.base.n, ilvl: st.ilvl }; return renderBuy(); }   // every try ran past FAR_DIV
    BUY = { busy: true }; renderBuy();
    try {
      const g = ENG.buySteps(st, res, r, { sell, keep, capEx: (o.capDiv || 10) * DIV(), n: 800 }); let x;
      for (;;) { const t0 = Date.now(); do x = g.next(); while (!x.done && Date.now() - t0 < 40); if (x.done) break; await new Promise(f => setTimeout(f, 0)); if (my !== BUY_SEQ || run !== runId) return; }
      BUY = Object.assign(x.value, { typed, keep, base: st.base.n, ilvl: st.ilvl, raw: r.raw || 0, smart: !!r.p.smart });
    } catch (e) { console.error(e); BUY = null; }
    renderBuy(); if (BUY) return runPart(res, o, r, my);
  }
  // A base with a wanted mod on it already (29 Dec 2026): what each kind may cost and still come out no dearer than white ones (partSteps in craft_engine.js).
  // It goes by currency prices alone; only a typed sale price that is under what the craft takes brings it down. PART_MIN: the least it has to save to be named.
  const PART_MIN = 0.05;
  async function runPart(res, o, r, my) {
    const st = STATE, buy = BUY, run = runId, V = res.V != null ? res.V - minProfitDiv() * DIV() : Infinity, full = (r.comb.expected || 0) + (res.S || 0), white = Math.min(full, V); if (!(white > 0) || !res.adapt) return;
    buy.white = white; buy.full = full; buy.parting = true; renderBuy();
    try {
      const g = ENG.partSteps(st, res, { white, capEx: Math.max((o.capDiv || 10) * DIV(), 3 * white), exclude: Object.assign({}, o.exclude, o.adaptive === 'nochaos' ? { chaos: true } : null) }); let x;
      for (;;) { const t0 = Date.now(); do x = g.next(); while (!x.done && Date.now() - t0 < 30); if (x.done) break; await new Promise(f => setTimeout(f, 0)); if (my !== BUY_SEQ || run !== runId || BUY !== buy) return; }
      buy.part = x.value;
    } catch (e) { console.error(e); }
    buy.parting = false; renderBuy();
  }
  /** The trade search for one: that base with the mod on it, not corrupted, up to its price. */
  function partUrl(p) {
    const q = { query: { status: { option: 'securable' }, type: BUY.base, stats: tradeStats(p.T, false, p.kind === 'frac'), filters: { type_filters: { filters: { rarity: { option: p.kind === 'frac' ? 'rare' : 'magic' }, ilvl: { min: BUY.ilvl } } }, misc_filters: { filters: { corrupted: { option: 'false' } } }, trade_filters: { filters: { price: { option: 'exalted', max: Math.max(1, Math.floor(p.pay)) } } } } }, sort: { price: 'asc' } };
    return 'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(BUNDLE.prices.league) + '?q=' + encodeURIComponent(JSON.stringify(q));
  }
  function partHtml() {
    if (BUY.parting) return '<div class="buy-p"><p class="note" role="status">Checking bases that already have a mod you want…</p></div>'; if (!BUY.part) return '';
    const L = BUY.part.filter(p => p.pay >= Math.max(1, PART_MIN * BUY.white)); if (!L.length) return '<div class="buy-p"><p class="note">A base that already has one of these mods saves too little here to look for one.</p></div>';
    const seen = new Set(), top = L.filter(p => !seen.has(p.kind) && seen.add(p.kind)), rest = L.filter(p => !top.includes(p));
    const row = p => `<div class="part-row"><div><b>${p.kind === 'frac' ? 'Fractured' : 'Magic'}: ${p.T.map(t => esc(shortGoal(t))).join(' and ')}</b><p class="note">${[...new Set(p.T.map(t => t.maxTier))].sort((a, b) => a - b).map(k => 'T' + k).join(' and ')}${p.T.every(t => t.maxTier === 1) ? '' : ' or better'} \u00b7 <span class="num">${pctf(p.p)}</span> of them finish${p.kind === 'frac' ? ', whatever else is on it' : ''}</p></div><span class="shop-pay"><small>Pay up to</small><b class="num">${money(p.pay)}</b></span><a class="btn small" target="_blank" rel="noopener" href="${esc(partUrl(p))}">Find one</a></div>`;
    return `<div class="buy-p"><h3>Or one with a mod already on it</h3><p class="note">${BUY.white < BUY.full ? 'At that price a finished one still leaves the profit you want, misses written off.' : 'At that price it costs the same as starting white, misses included. Anything under it is saved.'} Bought one? Paste it here and the goal stays.</p>${top.map(row).join('')}${rest.length ? `<details data-k="part"${BUY.open ? ' open' : ''}><summary>${rest.length} more</summary>${rest.map(row).join('')}</details>` : ''}</div>`;
  }
  function renderBuy() {
    renderVers(); const v = $('#buy'); if (!v) return; ROOT.classList.toggle('is-goal', goalOn() || aiming());
    if (!BUY || !goalOn()) { v.innerHTML = ''; v.hidden = true; return; }
    v.hidden = false; if (BUY.busy) { v.innerHTML = '<p class="note">Working out what a base may cost…</p>'; return; }
    const head = `<div><b>Buy: ${esc(BUY.base)}</b><span class="note">white, item level ${BUY.ilvl} or higher</span></div>`;
    if (BUY.none) { v.innerHTML = `<div class="buy"><div class="buy-h">${ico(BUY.base)}${head}</div><p class="note"><b>No try finished, even with ${FAR_DIV * (aiming() ? 10 : 1)} div each</b>, so no count of bases can be given. If one is for sale, buy it.</p></div>`; return; }
    const b = BUY, a = b.at, n = x => Math.max(1, Math.round(x)), ok = b.pay > 0, aim = aiming() && !b.typed, one = a.p >= 0.95, cur = b.cost / b.p;
    const many = one ? '<b class="num">1</b><small>for each finished item</small>' : `<b class="num">${n(a.each)}</b><small>for each finished item, on average${a.n90 > n(a.each) ? ` · ${a.n90} to be nearly sure of one` : ''}</small>`;
    const pay = !ok ? '<b class="num bad-t">Nothing</b><small>no price for the base makes this pay</small>' : b.pay < 1 ? '<b class="num">under 1 ex</b><small>each: only when it is nearly free</small>' : `<b class="num">${money(b.pay)}</b><small>each</small>`;
    const what = b.typed ? `A finished one sells for <span class="num">${money(b.sell)}</span>, the price you typed.` : `A finished one is counted at <span class="num">${money(b.sell)}</span>: ${b.sell < b.raw / 2 - 0.5 ? `no more than ${SHOP_CEIL} times its currency, since its price is an estimate` : 'half its estimated price'}. Type a real one under Real price finished to settle it.`;
    const why = aim ? `Currency is about <span class="num">${costTxt(cur, b.noPrice)}</span> a finished item. <b>If one like it is for sale for less, buy it instead.</b>` : `${what} Currency is about <span class="num">${money(cur)}</span> a finished item${b.keep > 0 ? `, and <span class="num">${money(b.keep)}</span> of profit is kept on each` : ''}.${aiming() ? ` <b>If one like it is for sale for less than ${money(cur)}, buy it instead.</b>` : ''}`;
    const more = aim ? '' : `Worked out on the plan below, with every base that misses written off.${ok && b.smart && Math.abs(b.p - a.p) > 0.03 ? ` At that price the plan gives up on a base less often: about ${n(b.each)} for each finished item.` : ''} Know what one costs? Type it under Real price as it is, and the plan is made for that price.`;
    v.innerHTML = `<div class="buy"><div class="buy-h">${ico(b.base)}${head}${ok || aim ? `<a class="btn small" target="_blank" rel="noopener" href="${esc(shopUrl({ b: b.base, pay: aim ? 0 : b.pay }, b.ilvl))}">Find one</a>` : ''}</div><div class="buy-f">${aim ? '' : `<div><small>Pay up to</small>${pay}</div>`}<div><small>Buy</small>${many}</div></div><p class="note">${why}</p>${more ? `<p class="note buy-d">${more}</p>` : ''}${partHtml()}</div>`;
    const d = v.querySelector('details[data-k="part"]'); if (d) d.ontoggle = () => { b.open = d.open; };
  }

  // ---------- loot filter: the bases this page rates, as rules for the game's item filter ----------
  // The rules go on top of the player's own filter (NeverSink or any other): the game stops at the first rule that matches.
  // The rules themselves are written in craft_engine.js (lootFilter).
  const { SLOT: FILTER_SLOT, DEF: FILTER_DEF, OFF: FILTER_OFF } = PoE2Craft.lootFilter(), filterWeapons = () => PoE2Craft.lootFilter(ENG).weapons(), filterRules = o => PoE2Craft.lootFilter(ENG).rules(o);
  let FILTER_ON = false, FILTER_FILES = null;
  // evasion-only armour is off to start with: less in demand than armour this league
  const filterOpts = () => {
    const o = { body: true, helmet: true, gloves: true, boots: true, str: true, dex: false, int: true, Shields: true, Bucklers: true, Foci: true, normal: true, magic: true, rare: true, t1: true, t2: true, jewel: false, beam: true, icon: true, sound: false, ilvl: 82 };
    if (ENG) for (const w of filterWeapons()) o['w_' + w] = true;
    const old = S.filter || {}; for (const k in old) if (k in o) o[k] = old[k];
    o.ilvl = Math.min(100, Math.max(1, Math.round(+o.ilvl) || 82)); return o;
  };
  function renderFilter() {
    const o = filterOpts(), box = (k, t) => `<label><input type="checkbox" data-flt="${esc(k)}"${o[k] ? ' checked' : ''}>${esc(t)}</label>`, grp = (t, h) => `<fieldset class="flt-g"><legend>${t}</legend>${h}</fieldset>`;
    $('#filter-opts').innerHTML = grp('Armour', FILTER_SLOT.map(x => box(x[0], x[1])).join(''))
      + grp('Defence', FILTER_DEF.map(x => box(x[0], x[1])).join(''))
      + grp('Off-hands', FILTER_OFF.map(x => box(x[0], x[1])).join(''))
      + grp('Weapons', filterWeapons().map(w => box('w_' + w, w.replace(/_/g, ' '))).join('') + `<button class="btn small quiet" type="button" data-fltall="w_">All or none</button>`)
      + grp('Rarity', box('normal', 'Normal') + box('magic', 'Magic') + box('rare', 'Rare'))
      + grp('Base tier', box('t1', 'Tier 1') + box('t2', 'Tier 2'))
      + grp('Jewellery', box('jewel', 'Rings, amulets and belts'))
      + grp('Show', box('beam', 'Beam') + box('icon', 'Map icon') + box('sound', 'Sound'))
      + grp('Item level', `<label>At least <input type="number" data-flt="ilvl" min="1" max="100" step="1" inputmode="numeric" value="${o.ilvl}"></label>`);
    filterShow();
    const A = $('#filter-acts'), app = !!window.LOCAL_APP;
    A.innerHTML = (app ? `<select id="filter-file" aria-label="Your filter"><option value="">Looking for your filters…</option></select><button class="btn primary" id="filter-add" type="button" disabled>Add to my filter</button>` : '')
      + `<button class="btn${app ? '' : ' primary'}" id="filter-dl" type="button">Download file</button><button class="btn" id="filter-join" type="button">Join with a filter file…</button><button class="btn" id="filter-copy" type="button">Copy rules</button><input type="file" id="filter-pick" accept=".filter,.txt,text/plain" hidden>`;
    $('#filter-copy').onclick = async () => { const ok = await copyText($('#filter-out').value); filterSay(ok ? 'Copied. Paste the rules at the very top of your filter file (Documents, My Games, Path of Exile 2), save it, then in game open Options, Game, Item Filter and press reload.' : 'Copy did not work here. Select the rules in the box and copy them.', !ok); };
    $('#filter-dl').onclick = () => filterSave('Exile Desk crafting bases.filter', $('#filter-out').value, 'It works as a filter by itself: everything else keeps the game\u2019s plain look. To keep your own filter\u2019s look for the rest, use Join with a filter file.');
    $('#filter-join').onclick = () => $('#filter-pick').click();
    $('#filter-pick').onchange = async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      if (f.size > 8e6) { filterSay('That file is too big to be a loot filter.', true); return; }
      let t = ''; try { t = await f.text(); } catch (x) { filterSay('That file could not be opened.', true); return; }
      if (!/^\s*(Show|Hide|Minimal)\b/m.test(t)) { filterSay('That does not look like a loot filter: it has no Show or Hide rules.', true); return; }
      const mine = /#==== (PoE2 Dashboard|Exile Desk): crafting bases ====[\s\S]*?#==== \1: end ====\s*/; t = t.replace(mine, '');   // a copy made here before: its old block goes
      const nl = /\r\n/.test(t) ? '\r\n' : '\n';
      filterSave(f.name.replace(/( \+ Dashboard)?\.[^.]+$/, '') + ' + Dashboard.filter', $('#filter-out').value.replace(/\n+$/, '').replace(/\n/g, nl) + nl + nl + t, 'It is your filter with these rules on top.');
    };
    if (app) { $('#filter-add').onclick = filterAdd; filterFiles(); }
  }
  /** Hands a filter file to the browser to save. */
  function filterSave(name, text, what) {
    if (!text) return;
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      filterSay('Saved \u201c' + name + '\u201d to your downloads. ' + what + ' Move it to Documents, My Games, Path of Exile 2, then in game open Options, Game, Item Filter and pick it. If nothing was saved, use Copy rules.');
    } catch (e) { filterSay('This view cannot save files. Use Copy rules and paste them at the top of your filter.', true); }
  }
  function filterSay(t, bad) { const m = $('#filter-msg'); m.textContent = t || ''; m.classList.toggle('bad-t', !!bad); }
  function filterShow() {
    const o = filterOpts(), r = filterRules(o);
    $('#filter-out').value = r.any ? r.text : ''; if (window.craftLists) $('#filter-ground').innerHTML = window.craftLists.ground(r, o, { esc });
    const parts = [r.n1 ? r.n1 + ' tier 1 base' + (r.n1 === 1 ? '' : 's') : '', r.n2 ? r.n2 + ' tier 2' : '', r.n3 ? 'every ring, amulet and belt' : ''].filter(Boolean);
    $('#filter-sub').textContent = r.any ? parts.join(', ') + ', item level ' + o.ilvl + ' and up, ' + r.rar.join(', ').toLowerCase() + '.' + (r.n3 ? '' : '') : !r.rar.length ? 'Tick at least one rarity.' : 'Tick at least one kind of gear and one tier.';
    document.querySelectorAll('#filter-copy, #filter-dl, #filter-join, #filter-add').forEach(b => { if (b.id !== 'filter-add' || ($('#filter-file') && $('#filter-file').value)) b.disabled = !r.any; });
  }
  // the Windows app: the filters in the game's folder, and a copy of the chosen one with the rules on top
  async function filterFiles() {
    const sel = $('#filter-file'), add = $('#filter-add');
    try {
      const r = await fetch('/api/filter'); if (!r.ok) throw new Error('the app did not answer'); FILTER_FILES = await r.json();
    } catch (e) { FILTER_FILES = null; sel.innerHTML = '<option value="">Could not look in the filter folder</option>'; filterSay('The filter folder could not be read (' + e.message + '). Copy the rules and paste them at the top of your filter.', true); return; }
    const L = FILTER_FILES.filters || [], keep = (S.filter || {}).file;
    if (!L.length) {
      sel.innerHTML = '<option value="">No filter found</option>'; add.disabled = true;
      filterSay(FILTER_FILES.folder ? 'No filter file is in ' + FILTER_FILES.folder + '. In FilterBlade press Save & Download, put the file there, then open this again.' : 'The game\u2019s filter folder was not found (Documents, My Games, Path of Exile 2). Copy the rules and paste them at the top of your filter.');
      return;
    }
    sel.innerHTML = L.map(f => `<option value="${esc(f.name)}"${f.name === keep ? ' selected' : ''}>${esc(f.name.replace(/\.filter$/i, ''))}${f.made ? ' (has a copy)' : ''}</option>`).join('');
    sel.onchange = () => { S.filter = Object.assign({}, S.filter, { file: sel.value }); persist(); };
    add.disabled = !$('#filter-out').value;
  }
  async function filterAdd() {
    const sel = $('#filter-file'), add = $('#filter-add'), name = sel.value; if (!name || !$('#filter-out').value) return;
    add.disabled = true; filterSay('Writing the copy…');
    try {
      const r = await fetch('/api/filter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, rules: $('#filter-out').value }) }), j = await r.json();
      if (!r.ok) throw new Error(j.error || 'the app did not answer');
      S.filter = Object.assign({}, S.filter, { file: name }); persist();
      filterSay('Made \u201c' + j.file.replace(/\.filter$/i, '') + '\u201d next to your filter, which is unchanged. In game: Options, Game, Item Filter, pick it and press reload. Do this again whenever you download a newer filter.');
      filterFiles();
    } catch (e) { filterSay('Not written: ' + e.message, true); }
    add.disabled = false;
  }
  function showFilter(on) {
    FILTER_ON = on; ROOT.classList.toggle('is-filtering', on); $('#p-filter').hidden = !on; pageMark(); if (!on) return;
    showSort(false); showShop(false); filterSay(''); renderFilter();
  }

  // ---------- sorting several drops (optional: only runs while the player has it open) ----------
  let SORTING = false, SORT_BUSY = false, UNIQ = null, QUICK = 0;   // QUICK: items being looked at for the app, with the sorter closed
  const drops = () => (Array.isArray(S.drops) ? S.drops : (S.drops = []));
  // group: 0 upgrade, 1 earns, 2 worth a try, 3 price it, 4 vendor, 5 not readable
  const DROP_TAG = [['good', 'Keep'], ['good', 'Worth it'], ['acc', 'Worth a look'], ['', 'Check price'], ['bad', 'Vendor'], ['warn', 'Not read']];
  function showSort(on) {
    SORTING = on; ROOT.classList.toggle('is-sorting', on); $('#p-sort').hidden = !on; pageMark(); renderDrops();
    if (on) { $('#sort-in').focus(); warmDrops(); sortNext(); }
  }
  function addDrops(text) {
    const parts = String(text || '').split(/(?=^Item Class:)/m).map(x => x.trim()).filter(x => /^(Item Class:|Rarity:)/m.test(x));
    let n = 0; for (const x of parts) if (x.length < 4000 && !drops().some(d => d.text === x)) { drops().push({ text: x, at: Date.now() }); n++; }
    S.drops = drops().slice(-60); persist(); renderDrops(); warmDrops(); sortNext(); return n;
  }
  /** Look at an item as if it were the one in the box, then put everything back. */
  function onItem(info, state, fn) { const a = [INFO, STATE, TARGETS]; INFO = info; STATE = state; TARGETS = []; try { return fn(); } finally { [INFO, STATE, TARGETS] = a; } }
  async function sortNext() {
    if (SORT_BUSY || !SORTING) return; const d = drops().find(x => x.g == null); if (!d) return;
    SORT_BUSY = true; renderDrops();
    let v; try { v = await judgeDrop(d.text); } catch (e) { console.error(e); v = { g: 5, why: 'Could not check this one.' }; }
    SORT_BUSY = false; if (v) Object.assign(d, v); persist(); renderDrops(); if (SORTING) setTimeout(sortNext, 0);
  }
  /** A known price joins the sure earners when it clears the player's own line, and waits with the price checks when it is small change. */
  const sellGroup = d => (d * DIV() >= lineEx() ? 1 : d >= sellMinDiv() ? 3 : 4);
  /** A weak base stays on the list, flagged: below every tier 1 or 2 base with the same verdict. */
  async function judgeDrop(text) {
    const out = {}, v = await judgeDrop0(text, out), b = out.b;
    if (v && out.unsure && v.why) v.why = 'Copy it with Ctrl+Alt+C to be sure: a plain copy fits more than one set of mods. If this reading is right: ' + v.why;
    if (!v || !b || !(v.g >= 1 && v.g <= 3) || v.up) return v;
    return Object.assign(v, { sort: (v.sort || 0) * b.k, flag: b.low ? 'Low base' : '', low: b.low });
  }
  async function judgeDrop0(text, out) {
    const first = (/^Rarity:.*\r?\n(.+)/m.exec(text) || [])[1] || 'Item', slug = ENG.detectSlug(text);
    if (/^Rarity:\s*Unique/mi.test(text)) {
      if (!UNIQ) { try { const u = await API.data('uniq_prices'); UNIQ = Array.isArray(u) ? u : []; } catch (e) { UNIQ = []; } }
      const u = UNIQ.find(x => String(x.name).toLowerCase() === first.trim().toLowerCase());
      return u && u.div != null ? { name: first, g: sellGroup(u.div), sell: u.div >= sellMinDiv(), sort: u.div * DIV(), why: `Unique, about ${divTxt(u.div)} on poe.ninja.` } : { name: first, g: 3, sort: 0, why: 'Unique with no price on poe.ninja: look it up.' };
    }
    if (!slug) return { name: first, g: 5, why: 'Not an item the advisor can craft or judge.' };
    if (ENG.UNID.test(text)) return { name: first, g: 5, why: 'Not identified yet: use a Scroll of Wisdom, then copy it again.' };
    if (!ENG.G[slug].loaded) await ensureGroup(slug);
    const info = ENG.parseItem(text); if (out && info && info.unsure) out.unsure = true; const state = info && info.slug ? ENG.stateFromInfo(info) : null; if (!state) return { name: first, g: 5, why: (info && info.warnings[0]) || 'Could not read it.' };
    const name = (info.name && info.rarity !== 'normal' ? info.name + ', ' : '') + info.base.n, kind = DEM.kind(slug); out.b = ENG.baseInfo(slug, info.base.n);
    const c = onItem(info, state, () => {
      const b = bookOf(likeThis());
      return { none: STATE.rarity === 'rare' && STATE.mods.length > 0 && !goodOn(), asIs: b ? b.d : null, w: worthFn(), est: rawWorth(state) > 0 ? worthFn()(state) / DIV() : 0, learn: learned(), good: state.mods.filter(x => x.m.tier <= 3 && !idle(state, x.m) && ENG.familyList(slug, state.ilvl).some(f => f.fam === x.m.fam && DEM.rank(f, kind) < Infinity)).map(x => x.m.fam) };
    });
    if (info.corrupted && state.mods.some(ENG.isUnrevealed)) return { name, g: 2, sort: 0, why: 'Reveal its hidden mods at the Well of Souls, then copy it again.' };
    if (c.none && !info.corrupted && c.asIs == null && c.est < sellMinDiv() && !state.mods.some(ENG.isUnrevealed)) return { name, g: 4, sort: 0, sure: true, why: 'All low rolls: no good mod on it.' };
    const own = c.asIs != null ? `You priced one like it at ${divTxt(c.asIs)}. ` : '';
    let best = null;
    if (!info.corrupted) {
      best = await ENG.quickIdea(state, f => (idle(state, f.tiers[0]) ? Infinity : DEM.rank(f, kind, state)), Object.assign(econOpts(), { currentValueDiv: c.asIs != null ? c.asIs : c.est, value: c.w, known: seenPrices(slug), learn: c.learn, priceOf: l => { const b = mine(FRESH).find(x => setKey(x.s, x.t) === setKey(slug, l)); return b ? b.d * DIV() : null; }, estOf: l => c.w(asItem(slug, l, state.base, state.ilvl, state.socks)), knownSets: mine(FRESH).filter(b => b.s === slug && b.t.length > 1).map(b => b.t) }), () => !SORTING && !QUICK);
      if (best === undefined) return null;   // sorting was closed: look again next time
    }
    const say = o => onItem(info, state, () => o.targets.filter(t => !state.mods.some(x => x.m.fam === t.fam && x.m.tier <= t.maxTier)).map(t => goalName(t).replace(/ \(T.*$/, '')).join(' and '));
    // by estimate it only counts as worth it with a fair chance, and when it still pays at half the price
    const seen = best && mine(FRESH).some(b => setKey(b.s, b.t) === setKey(slug, best.targets)), asEx = (c.asIs != null ? c.asIs : c.est) * DIV(), sale = best && best.gain != null ? best.need + (best.gain - lineEx()) / best.p : 0; if (sale && !seen && !lowClears(sale)) best = null;
    if (best && best.gain != null && best.gain >= lineEx() && !seen && (best.p < LONG_SHOT || best.p * sale / 2 - best.cost - asEx / 2 <= 0)) return { name, g: 2, sort: best.gain, why: `${own}Add ${say(best)}: ${pctf(best.p)} success. It could pay by estimate, but not surely: check what a finished one sells for.` };
    if (best && best.gain != null && best.gain >= lineEx()) return { name, g: 1, sort: best.gain, why: `${own}Add ${say(best)}: ${seen ? `about +${money(best.gain)} a try` : 'likely pays by estimate'}, ${pctf(best.p)} success.` };
    if (c.asIs != null && c.asIs >= sellMinDiv() && !(best && best.score > 0)) return { name, g: sellGroup(c.asIs), sell: true, sort: c.asIs * DIV(), why: own + 'Sell it as it is.' };
    if (c.asIs == null && overLim(c.est, true)) return { name, g: 3, sort: c.est * DIV(), why: `Worth ${estTxt(c.est * DIV())}, and it could be over ${limTxt()}: check its price.` };
    if (c.asIs == null && c.est >= sellMinDiv()) return { name, g: sellGroup(c.est), sell: true, sort: c.est * DIV(), why: `Looks worth ${estTxt(c.est * DIV())} as it is. Check a few listings first.` };
    if (best && best.score > 0 && best.need <= 30 * DIV() && c.good.length + 0 >= (state.rarity === 'rare' ? 1 : 0)) return { name, g: 2, sort: best.score, why: `${own}Add ${say(best)}. Worth it above ${money(best.need)}, ${pctf(best.p)} success, about ${money(best.cost)} a try.` };
    { const w = info.corrupted ? null : blank(state, out.b); if (w != null) return { name, g: w || strict() ? 4 : 2, sort: 0, why: 'Nothing on it yet' + (w ? ', and ' + w + '.' : strict() ? `, so it is worth under ${limTxt()}.` : ': a blank to craft on.') }; }
    if (c.good.length >= 3 && !strict()) return { name, g: 3, sort: c.good.length, why: `${own}${c.good.length} mods buyers want, but little room to improve it: check its price.` };
    return { name, g: 4, sort: 0, why: own + (info.corrupted ? 'Corrupted, and short of mods buyers want.' : strict() ? `Worth under ${limTxt()}, and no craft on it clearly gets there.` : 'Too few mods buyers want, and no craft with fair odds.') };
  }
  // ---------- copied in game (the Windows app): craft, sell or vendor, and what to use next ----------
  let PLAN_FIRST = false;   // a copied rare is planned at once; comparing versions of it waits, it changes nothing in the answer
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
  const shortItem = () => (INFO.name && INFO.rarity !== 'normal' ? INFO.name : (INFO.base && INFO.base.n) || 'Item');
  /** Until the page has its whole answer for this text. False when another item took its place. */
  async function answered(text, late) {
    for (let i = 0; i < 4500; i++) {
      if ($('#item-text').value !== text || (late && late())) return false;
      if (!planBusy() && !PLAN_WAIT && !(TRK && TRK.busy)) return true;
      await new Promise(r => setTimeout(r, 10));
    }
    return false;
  }
  /** One thing to use now, never a chain: the box moves on when the item is copied again. A mark on a mod does not show in the copied text,
      so that one says to reforge first. pics: the pictures of what to use, the orb first. */
  function oneMove(use, omens, o) {
    o = o || {}; const cat = omens.map(n => PoE2Craft.CAT_USE.exec(n)).find(Boolean);
    if (cat) { const c = ENG.price(cat[2]); return { step: cat[0], add: '', pics: pics([cat[2]]), odds: c == null ? '' : money(c * +cat[1]), text: 'To 20% quality.' }; }   // these go on first, by themselves
    const L = omens.length ? omens : o.tip ? [o.tip] : [], mark = /^forge/.test((ENG.OPS.get(o.unit || use) || {}).kind || '');
    return { step: use + (o.on ? ' ' + o.on : ''), add: L.length ? (omens.length ? 'With ' : 'Better with ') + L.join(' and ') : '', pics: pics([o.unit || use].concat(L)),
      odds: [o.odds, o.cost].filter(Boolean).join(' \u00b7 '), text: (o.say || []).concat(mark ? 'Reforge it, then copy it again.' : []).join(' ') };
  }
  /** The item at a glance, for the box over the game: worded by craftGlance in record.js. */
  function boxFacts(info, st) {
    if (!info || !info.slug || !info.base || !st || !window.craftGlance) return {};
    const uniq = info.rarity === 'unique', rare = info.rarity === 'rare' && !info.corrupted, [mp, ms] = ENG.maxSlots(st, 'rare'), [pc, sc] = ENG.counts(st), ok = !uniq && GOOD_FOR && INFO && INFO.slug === info.slug && STATE && STATE.ilvl === st.ilvl && GOOD_FOR();
    return window.craftGlance({ ilvl: info.ilvl, b: uniq ? null : ENG.baseInfo(info.slug, info.base.n), W: uniq ? null : weaponDps(st), D: uniq || !armourDef(st) ? '' : armourSay(armourDef(st)), open: rare ? [mp - pc, ms - sc] : null, good: ok ? st.mods.filter(x => x.m && !ENG.isUnrevealed(x) && ok.has(x.m.id)).map(x => [nameOf(x.m.fam, info.slug), x.m.tier]) : [] });
  }
  const pics = L => L.map(icoOf).filter(u => typeof u === 'string').slice(0, 3);
  /** What the box over the game told the player to use, by item: when that item is copied again, did it land? Counted only when what changed on
      it is just what that one orb does, so a different orb, or three in a row, never counts. */
  let LAST_MOVE = null; const MOVES = new Map();
  const kindOf = op => (ENG.OPS.get(op) || {}).kind || (op === PoE2Craft.REVEAL_OP ? 'reveal' : '');
  /** One step for the track record: the odds, did it land, the kind of orb and the version of the odds. */
  function hitAdd(p, h, op) { S.hits = [{ p, h: h ? 1 : 0, at: Date.now(), k: kindOf(op), r: PoE2Craft.RULES }].concat(S.hits || []).slice(0, 400); persist(); }
  const itemKey = i => i && i.base ? [i.base.n, i.ilvl, i.rarity === 'rare' ? i.name : ''].join('|') : '';
  function moveDone(text) {
    const b = ENG.parseItem(text), g = MOVES.get(itemKey(b)) || MOVES.get(itemKey(Object.assign({}, b, { rarity: 'magic' }))); if (!g || !b.slug) return;
    const sa = ENG.stateFromInfo(ENG.parseItem(g.text)), sb = ENG.stateFromInfo(b); if (!sa || !sb || sb.mods.some(x => !x.m || x.m.fam === '__unknown')) return;
    const { add, gone } = ENG.modDiff(sa, sb);
    if (!add && !gone) return;   // nothing used on it yet
    const kind = (ENG.OPS.get(g.op) || {}).kind, bone = kind === 'desecration_bone'; if (bone && add === 1 && sb.mods.some(ENG.isUnrevealed)) return;   // a bone lands hidden: it counts once the mod is revealed
    MOVES.delete(g.key); const n = g.omens.includes(PoE2Craft.DBL_OMEN) ? 2 : 1;
    const fits = /^(exalt|augment|regal|transmute)$/.test(kind) ? !gone && add === n : kind === 'chaos' || g.op === PoE2Craft.REVEAL_OP ? gone === 1 && add === 1 : /^forge/.test(kind) ? gone === add : bone ? gone < 2 && add === 1 : false;
    if (!fits || !(g.hit > 0.005 && g.hit < 0.995)) return;
    hitAdd(g.hit, g.goals.some(t => ENG.targetSatisfied(sb, t)), g.op);
  }
  /** The very next move of a plan, worded for reading over the game. */
  function nextMove(r) {
    const T0 = TARGETS; if (r.targets) TARGETS = r.targets;
    try {
      let nx = null; try { nx = r.first ? ENG.nextStepDetail(STATE, r.first, TARGETS) : null; } catch (e) { nx = null; }
      const M = planMoves(r.p, STATE, r.omens, r.used), at = nowAt(M, nx), m = M[Math.max(0, at)]; if (!m) return null; if (at < 0) nx = null; if (nx && nx.k === 'over') m.gets = overGets(STATE, nx.op, nx.omens);
      const om = nx ? (nx.omens || []) : m.omens.filter(o => !o.alt || o.now).map(o => o.n), say = [];
      const each = nx && nx.victimIdxs && nx.victimIdxs.length > 1;   // several marks: only which mods they go on (owner's rule, 30 Dec 2026)
      if (each) say.push('Put one on each: ' + nx.victimIdxs.map(k => plain(itemLine(k))).join(', ') + '.');
      else if (nx && nx.victim) say.push('Put it on ' + ((nx.victimIdx != null && plain(itemLine(nx.victimIdx))) || rangeTxt(nx.victim)) + '. ' + markWhy(nx, true));
      else if (m.good && m.free) say.push('Take: ' + m.good.mods.slice(0, 3).map(modLine).join('; ') + (m.good.mods.length > 3 ? '; or similar' : '') + '.');
      else if (!m.good) say.push(window.craftShort(m.gets.replace(', then adds ', ' and adds ')));
      if (nx && nx.flux) say.push(fluxTake(nx, true));
      if (/^Risk:/.test(m.then || '')) say.push(m.then);
      if (nx) LAST_MOVE = { op: nx.op, omens: nx.omens || [], hit: nx.hit, goals: ENG.missingTargets(STATE, TARGETS) };
      if (each) return oneMove(m.use, om, { unit: m.unit, on: m.on, say });
      const cost = nx && nx.cost != null ? nx.cost : m.cost, odds = nx && nx.flux ? pctf(nx.hit + nx.flux) + ' for either' : nx && nx.hit >= 0.0005 && nx.hit < 0.995 ? pctf(nx.hit) + ' to hit' : /, guaranteed\./.test(m.gets || '') ? 'Guaranteed' : '';
      const e = planEnd(r.p, r.used), any = TARGETS.find(t => t.anyGood), end = r.A0 && r.A0.p > 0 ? pctf(r.A0.p) : '', names = any ? window.craftBest(goodOdds(m.good && m.good.mods[0] && m.good.mods[0].fam ? m.good : any, nx), f => nameOf(f, STATE.slug)) : e.done.length > 60 ? `${e.n} mod${e.n === 1 ? '' : 's'}` : e.done;
      // what does not change from one roll to the next stays in the box: the goal, the odds of getting there, when to stop
      return Object.assign(oneMove(m.use, om, { unit: m.unit, on: m.on, tip: m.tip && m.tip.n, say, odds, cost: m.free && !om.length ? (odds ? 'free' : 'Free') : cost == null ? '' : moneyLike(cost, costRef(r)) }),
        // the odds of the goal only when the step's own do not say them (any good mod: two simulations, so within three points they are one number); a craft the app steers says itself when to stop
        { goal: [`Goal: ${names}${end && !odds.startsWith(end + ' to') && !(any && nx && r.A0.p < nx.hit + 0.03) ? ` (${end})` : ''}`, r.p.smart ? '' : /Chaos Orb/.test(e.stop) ? `Stop after ${CHAOS_CAP} Chaos` : 'Stop when full'].filter(Boolean) });
    } finally { TARGETS = T0; }
  }
  /** The first move of a single reroll. */
  const rrMove = (x, say) => {
    const st = x.first, on = L => L.map(k => plain(itemLine(k))).join(', '), rest = st.blood ? st.marks.filter(k => k !== st.blood.i) : [];
    if (st.blood) return oneMove(st.blood.vial, st.omens || [], { unit: st.blood.vial, say: [`Put it on ${on([st.blood.i])}${rest.length ? `, and ${rest.length > 1 ? rest.length + ' \u00d7 ' : ''}${st.op} on ${on(rest)}` : ''}. Reforge it once, then copy it again.`].concat(say) });
    const n = (st.marks || []).length; return oneMove((n > 1 ? n + ' \u00d7 ' : '') + st.op, st.omens || [], { unit: st.cat || st.op, say: (n ? ['Put it on ' + on(st.marks) + '. ' + markWhy(st, true)] : []).concat(say) });
  };
  /** What the page says about its item right now, as the box over the game shows it. d: the same answer for the drops list. */
  /** The box over the game, once done: the safe try for an extra. */
  function niceSay() { const L = ENG.missingTargets(STATE, niceT()), a = L.length && ENG.niceStep(STATE, L); return a ? `Nice to have: ${a.op} has ${pctf(a.p)} to land ${eitherOf(L.map(shortGoal), 'or')} in a free slot, for ${money(a.c)}. ` : ''; }
  function gameAnswer() {
    LAST_MOVE = null;
    const call = callNow(); if (!call || call === 'wait') return null;
    const w = worthNow() || 0, name = shortItem(), worth = w >= sellMinDiv() ? `Worth ${estTxt(w * DIV())}.` : '', out = (title, kind, m, text, d) => ({ title: title + ': ' + name, kind, step: m ? m.step : '', add: m ? m.add : '', pics: m ? m.pics : [], odds: m ? m.odds || '' : '', goal: m ? m.goal || [] : [], text: text + spentSay(kind === 'bad' || call === 'done'), ...boxFacts(INFO, STATE), d: Object.assign({ sell: false, craft: false, sort: 0, why: [m ? 'Next: ' + m.step + (m.add ? ', ' + m.add.charAt(0).toLowerCase() + m.add.slice(1) : '') + '.' : '', m && m.odds ? m.odds + '.' : '', text].filter(Boolean).join(' ') }, d) });
    const bn = baseNow(), sell = w >= sellMinDiv(), src = isEst() ? estTxt(w * DIV()) : 'about ' + divTxt(w);
    if (call === 'reveal') return out('Reveal its hidden mods', 'warn', null, 'At the Well of Souls. Then copy it again.', { g: 2 });
    if (noCraft()) {
      const u = INFO.rarity === 'unique', no = u ? '' : ' Corrupted.', at = u && isEst() ? `about ${divTxt(w)} on poe.ninja` : src;
      if (call === 'sacrifice') { const y = corNow().yes; return out('Improve, then sell', 'good', oneMove(y.op, [], { unit: y.op, say: [], cost: y.cost == null ? '' : money(y.cost) }), `Makes the enchantment ${y.to}.${y.k ? ' ' + pctf(y.lose) + ' to lose a good mod.' : ''}`, { g: 1, sort: w * DIV() }); }
      return call === 'look' ? out('Check price', 'warn', null, 'No price on poe.ninja.', { g: 3 })
        : call === 'check' ? out('Check price', 'warn', null, `Worth ${at}, maybe over ${limTxt()}.${no}`, { g: 3, sort: w * DIV() })
        : call === 'sell' ? out('Sell', 'good', null, `Worth ${at}.${no}`, { g: sellGroup(w), sell: true, sort: w * DIV() })
        : out('Vendor', 'bad', null, (worthNow() == null ? 'Too few mods to sell.' : `Worth under ${limTxt()}.`) + no, { g: 4 });
    }
    if (TRK) {   // following a plan: this copy was recorded as its step
      if (call === 'done') return out('Done', 'good', null, `${niceSay()}${worth} Sell it, or press Stop in the app to plan another mod.`.trim());
      if (lastResult && lastResult.startOver) return out(againTxt(), 'bad', null, plain(overTxt()));
      const r = trkRoute(), c = r && trkCall(r), m = r && nextMove(r);
      if (!r || !m || c.cls === 'bad') return out(c ? c.h : 'Stop here', 'bad', null, c ? plain(c.p) : 'No next move from here.');
      return Object.assign(out('Craft, step ' + (TRK.log.length + 1), 'good', m, m.text), { mid: true });   // half made: not held against what you wear yet (yoursOf in local/app.js)
    }
    const chk = overLim(w, isEst()), orElse = sell ? ` Or ${chk ? 'check its price' : 'sell it'}: worth ${estTxt(w * DIV())}.` : ' Or vendor it.';
    if (call === 'reroll') { const m = Object.assign(rrMove(RR_PAYS, []), { odds: `${pctf(RR_PAYS.p)} to hit \u00b7 ${money(RR_PAYS.cost)}` }), f = RR_PAYS.firm; return out(f ? 'Craft' : RR_PAYS.word, f ? 'good' : 'warn', m, [m.text, 'One go only.', f || /^Only one good/.test(RR_PAYS.why) ? '' : RR_PAYS.why].filter(Boolean).join(' ') + (f ? '' : orElse), { g: 2, sort: RR_PAYS.gain }); }
    if (call === 'mine') { const m = PLAN_VERDICT === 'mine' && PLAN_TOP && nextMove(PLAN_TOP); return out('Improve it', 'good', m || null, m ? m.text : 'No plan improves it.', { g: 0 }); }
    if (call === 'done') return out('Done', 'good', null, `${niceSay()}${worth}`.trim());
    if (call === 'white') return out('Start from a white base', 'bad', null, `From white a finished one costs ${money(fallEx())}, less than saving this. Sell or vendor it.`, { g: 4 });
    if (call === 'aim') { const m = PLAN_VERDICT === 'aim' && PLAN_TOP && nextMove(PLAN_TOP); return out('Next step', m ? 'good' : 'warn', m || null, m ? m.text : neverWhy() ? 'This item cannot become your target.' : 'Your target is too unlikely from this item.', { g: 2 }); }
    if (call === 'craft' || call === 'maybe') {
      const m = PLAN_TOP && nextMove(PLAN_TOP), sure = call === 'craft', why = /^(The base is weak|Nothing on it yet|Only one good)/.test(PLAN_WHY) ? '' : PLAN_WHY.replace('No good mod on it yet', 'Only low rolls so far').replace('The profit is too small to be sure of', 'Small profit');   // the base is said above
      return out(sure ? 'Craft' : PLAN_WORD || 'Maybe craft', sure ? 'good' : 'warn', m || null, !m ? 'Open the app for the steps.' : sure ? `${m.text} ${worth}`.trim() : [m.text, why, orElse.trim()].filter(Boolean).join(' '), { g: sure ? 1 : 2, craft: sure, sort: PLAN_EV || 0 });
    }
    const no = PLAN_VERDICT ? ' No craft pays.' : ' No craft planned.';
    if (call === 'check') return out('Check price', 'warn', null, `${worth} Maybe over ${limTxt()}.${no}`, { g: 3, sort: w * DIV() });
    if (call === 'fill') return out('Fill the free ' + RR_FILL.slot + ', then sell', 'good', Object.assign(rrMove(RR_FILL, []), { odds: `${pctf(RR_FILL.p)} to hit \u00b7 ${money(RR_FILL.cost)}` }), worth, { g: sellGroup(w), sell: true, sort: w * DIV() });
    if (call === 'sell') return out('Sell', 'good', null, worth + no, { g: sellGroup(w), sell: true, sort: w * DIV() });
    if (call === 'blank') return out('A blank', 'warn', PLAN_TOP && nextMove(PLAN_TOP) || null, 'No craft pays. Only start one if you want the item.', { g: 2 });
    if (call === 'item') return out('An item to craft on', 'warn', PLAN_VERDICT && PLAN_TOP && nextMove(PLAN_TOP) || null, 'No sale price to judge it by.', { g: 2 });
    const bw = blank(STATE, bn);
    return out('Vendor', 'bad', null, bw ? (bn && bn.low ? 'Nothing on it.' : 'Item level too low for the best rolls.') : lowRolls() ? 'All low rolls.' : `No craft pays${bw === '' ? '' : `, and worth under ${limTxt()}`}.`, { g: 4 });
  }
  /** Put a copied item in Your item, as if it was pasted there, and wait for its answer. late(): a newer copy came in, which gets the page instead. */
  async function takeItem(text, late) {
    if (late && late()) return null;
    const box = $('#item-text'); let kept = false;
    if (text.trim() !== box.value.trim() || !STATE || (!PLAN_VERDICT && !noCraft()) || STALE) {
      if (TRK && STATE && S.goal === 'exact' && !IS_EX) BACK = TRK.id;
      kept = keepGoal(text); box.value = text; IS_EX = false; S.targets = S.targets || []; TRK = null; AUTO_FILL = true; PLAN_FIRST = true; renderTrack();
      try { await refreshAll(false); } finally { PLAN_FIRST = false; } persist();
    }
    const a = await answered(box.value, late) && STATE && box.value.trim() === text.trim() ? gameAnswer() : null;
    if (kept && a) SAW('goalbase', { text, a, goal: S.goal === 'exact' }); return a;
  }
  /** A copy of the item being crafted is the plan's next step, whichever way it came in; any other item leaves the craft alone. */
  async function trackItem(text, what, late) {
    if (!(await answered($('#item-text').value)) || !STATE) return null;
    if (!follows(text)) return takeItem(text, late);   // the craft ended while this waited
    if (!TRK) { startTrack(PLAN_TOP); TRK.auto = true; }
    const was = HELD, nx = TRK.next, back = TRK.back, went = !trkUnchanged(text); if (went) delete TRK.back;
    if (went) await trkCommit(tagUsed(text.trim()) + '\n', what || 'copied the item'); else if ($('#trk-pmsg')) $('#trk-pmsg').textContent = NO_CHANGE;
    const a = (await answered($('#item-text').value)) && STATE ? gameAnswer() : null; if (went && a) SAW('followed', { before: was, text, nx, a, back });
    const d = a && drops().find(x => dropKey(x.text) === dropKey(text));
    if (d) { delete d.sell; delete d.craft; Object.assign(d, a.d, { text }); persist(); renderDrops(); } return a;
  }
  // a rare you crafted on and copied again is the same drop, not another one
  const dropKey = t => (/^Rarity:\s*Rare/mi.test(t) ? (/^Rarity:.*\r?\n(.+\r?\n.+)/m.exec(t) || [])[1] + (/^Item Level:.*/m.exec(t) || [''])[0] : t);
  /** For the Windows app: an item copied in game. It gets the page's own full plan, and say() shows that it is being worked out. The quick look used to
      call junk at once, but one Vendor in six became a craft once planned, after the player had read the box (28 Dec 2026). Only all low rolls is
      still said at once: no plan changes that. One with a seller's price on it is a listing, and corrects the estimates instead. */
  // One copy at a time, in the order they came: side by side, the older of two quick copies could keep the page and the newer one got no answer, or the older one's (1 Jan 2027).
  // A drop gives way as soon as a newer copy waits, and keeps its quick look in the drops list. A craft's own step is always finished: it has to be recorded.
  let CLIP_N = 0, CLIP_Q = Promise.resolve();
  ROOT.__crClip = (text, say) => { const n = !ENG || ENG.detectSlug(text) || /^Rarity:\s*Unique/mi.test(text) ? ++CLIP_N : CLIP_N, p = CLIP_Q.then(() => clipRun(text, say, () => n !== CLIP_N)); CLIP_Q = p.catch(() => {}); return p; };
  async function clipRun(text, say, late) {
    const a = await clipOne(text, say, late), e = BACK && !late() && $('#item-text').value.trim() === text.trim() && shelf().find(x => x.trk.id === BACK); if (e) takeUp(e);   // a craft for mods picked by hand comes back by itself: bases bought for it have to find it on the page
    const g = ENG && ENG.detectSlug(text); if (g && ENG.G[g].loaded) { const i = ENG.parseItem(text); SAW(notePrice(text) > 0 ? 'listing' : 'copy', { text, i, ask: notePrice(text) * DIV(), W: weaponDps(ENG.stateFromInfo(i)) }); }
    return a;
  }
  /** The facts of a copied item before it is in Your item. Its good mods come with the answer. */
  const glance = text => { try { const i = ENG.parseItem(text); return boxFacts(i, ENG.stateFromInfo(i)); } catch (e) { return {}; } };
  async function clipOne(text, say, late) {
    for (let i = 0; i < 100 && !(ENG && CHARS && DEM); i++) await new Promise(r => setTimeout(r, 100)); if (!ENG || !DEM) return null;
    const ask = notePrice(text), first = (/^Rarity:.*\r?\n(.+)/m.exec(text) || [])[1] || 'Item';
    if (ask > 0) { const r = await logPrice(text, ask, 'listing', true); return r.title ? r : { title: r.err ? first : 'Price noted: ' + r.name, text: r.err || r.msg, kind: '' }; }
    if (!ENG.detectSlug(text) && !/^Rarity:\s*Unique/mi.test(text)) return null;   // currency, maps, gems: nothing to say
    if (follows(text)) return trackItem(text, '', late);
    { const g = ENG.detectSlug(text); if (g) await ensureGroup(g).catch(() => {}); const e = shelfFor(text); if (e) { if (say) say({ title: 'Working it out: ' + first.trim(), text: '', kind: 'wait', ...glance(text) }); return await takeUp(e) ? trackItem(text, '', late) : null; } }
    let d = drops().find(x => x.text === text) || drops().find(x => dropKey(x.text) === dropKey(text));
    try { const s = ENG.detectSlug(text); if (s && !ENG.G[s].loaded) await ensureGroup(s); if (s && d && d.text !== text) { const g = MOVES.get(itemKey(ENG.parseItem(d.text))); learnFrom(d.text, text, null, g && g.text === d.text ? { op: g.op, omens: g.omens, told: 1 } : null); } if (s) moveDone(text); } catch (e) { console.error(e); }
    if (!d) { d = { text }; drops().push(d); S.drops = drops().slice(-60); } d.text = text; d.at = Date.now();
    const wait = { title: 'Working it out: ' + first.trim(), text: '', kind: 'wait', ...glance(text) }, early = say && ENG.detectSlug(text) && !/^(Rarity: Unique|Unidentified|(?:Twice )?Corrupted|Mirrored|Sanctified)\s*$/mi.test(text); if (early) say(wait);   // at once: the quick look takes a moment too
    QUICK++; let v = null; try { v = await judgeDrop(text); } catch (e) { console.error(e); } finally { QUICK--; }
    if (!v) v = { g: 5, name: first, why: 'Could not check this one.' };
    const sure = !!v.sure && S.goal !== 'exact' && !mineOn(); delete v.sure; const keep = x => { delete d.sell; delete d.craft; Object.assign(d, x); persist(); renderDrops(); }; keep(v);
    const tag = dropTag(d), quick = { title: tag[1] + ': ' + (/^Rarity:\s*Rare/mi.test(text) ? first.trim() : d.name), text: sure ? 'All low rolls.' : d.why, ...glance(text), kind: d.g <= 1 || d.sell ? 'good' : d.g === 4 ? 'bad' : 'warn' };
    const info = ENG.parseItem(text), plan = d.g !== 5 && info && info.slug && !info.corrupted && info.rarity !== 'unique';
    if (!plan) { const a = await takeItem(text, late); if (!a) return !late() && $('#item-text').value.trim() === text.trim() ? quick : null; if (info && info.unsure && info.rarity !== 'unique') a.text = 'Ctrl+Alt+C gives an exact read. ' + a.text; keep(a.d); delete a.d; return a; }
    if (say && (sure || !early)) say(sure ? quick : wait);
    const a = await takeItem(text, late); if (a && info.unsure) a.text = 'Ctrl+Alt+C gives an exact read. ' + a.text;   // a plain copy that fits more than one set of mods
    if (!a) return !late() && $('#item-text').value.trim() === text.trim() ? quick : null;
    if (LAST_MOVE && !(TRK && STATE)) { const key = itemKey(info); MOVES.delete(key); MOVES.set(key, Object.assign({ key, text }, LAST_MOVE)); if (MOVES.size > 20) MOVES.delete(MOVES.keys().next().value); }
    keep(a.d); delete a.d; return sure && d.g === 4 && say ? null : a;   // already said
  }
  const dropTag = d => (d.g == null ? ['', 'Waiting'] : d.sell ? ['good', 'Sell'] : d.craft && d.g === 1 ? ['good', 'Craft'] : DROP_TAG[d.g]);
  /** Tell the page what an item went for: a small box with two answers. at: a drop's number, or "now" for the item on the page. */
  let ASK = null;
  const askHtml = at => (ASK && ASK.at === String(at) ? `<div class="ask"><label class="f inline">Price <input type="text" id="ask-in" autocomplete="off" placeholder="div, or 5c"></label><button class="btn small primary" type="button" data-asksave="sold">I sold it for this</button><button class="btn small" type="button" data-asksave="listing">One is listed at this</button><button class="btn small quiet" type="button" data-asksave="">Cancel</button><p class="note bad-t" role="alert">${esc(ASK.err || '')}</p></div>` : '');
  function askDraw() { if (ASK && ASK.at === 'now' || !ASK) renderTriage(); renderDrops(); const e = $('#ask-in'); if (e) { moneyBox(e); if (ASK.val) e.value = ASK.val; const n = $('#ask-in-n') || e; n.focus(); } }
  async function askSave(src) {
    if (!src) { ASK = null; askDraw(); return; }
    const a = ASK, i = a.at === 'now' ? -1 : +a.at, d = i < 0 ? null : drops()[i], val = $('#ask-in').value, r = await logPrice(d ? d.text : $('#item-text').value, val, src);
    if (r.err) { ASK = { at: a.at, val, err: r.err }; askDraw(); return; }
    ASK = null; if (d && src === 'sold') drops().splice(drops().indexOf(d), 1); persist(); askDraw();
    $(d ? '#sort-sub' : '#plan-note').textContent = r.msg;
  }
  function renderDrops() {
    const L = drops(), left = L.filter(d => d.g == null).length, b = $('#btn-sort'); if (!b) return;
    b.textContent = L.length ? `Sort (${L.length})` : 'Sort'; if (!SORTING) return;
    $('#sort-sub').textContent = !L.length ? 'Nothing pasted yet.' : left ? `Checking ${L.length - left + 1} of ${L.length}…` : `${L.length} sorted, best first. A quick look: open one for its real plan.`;
    $('#sort-again').hidden = $('#sort-clear').hidden = !L.length;
    const M = L.map((d, i) => ({ d, i })).sort((x, y) => (x.d.g == null ? 9 : x.d.g) - (y.d.g == null ? 9 : y.d.g) || (x.d.low ? 1 : 0) - (y.d.low ? 1 : 0) || (y.d.sort || 0) - (x.d.sort || 0));
    $('#sort-list').innerHTML = window.craftLists ? window.craftLists.drops(M.map(({ d, i }) => { const [cls, tag] = dropTag(d), m = /^Rarity:.*\r?\n(.+)\r?\n(.+)/m.exec(d.text) || []; return { i, cls, tag, name: d.name || m[1] || 'Item', base: [m[2], m[1]].find(n => n && !/^-/.test(n)), why: d.why || '', flag: d.flag, rare: /^Rarity:\s*Rare/mi.test(d.text), ask: askHtml(i) }; }), { esc, ico }) : '';
  }

  let lastShown = [], lastOpts = null;
  function planText(r, i) {
    const lines = [`Route #${i + 1}, which can use: ${(r.title || r.name).replace(/ \u2192 /g, ', ')}`];
    const a = r.A0, c = r.comb;
    lines.push(`Success on this item ${pctf(a.p)} · spend per attempt ${money(a.meanCost)} · per finished item ${c.expected == null ? 'n/a' : money(c.expected)}${r.evNet != null ? ' · profit vs selling now ' + (r.evNet >= 0 ? '+' : '-') + money(Math.abs(r.evNet)) : ''}`);
    let nx = null; try { nx = r.first ? ENG.nextStepDetail(STATE, r.first, TARGETS) : null; } catch (e) { nx = null; }
    const m = theMove(r, nx); if (m) lines.push(`Next step: ${m.when ? m.when + ': ' : ''}${m.free ? '' : 'Use '}${m.use}${m.on ? ' ' + m.on : ''}${m.omens.length ? ' (' + m.omens.map(o => (o.alt ? 'with ' : 'first turn on ') + o.n).join('; ') + ')' : ''}. ${nx && (nx.victimIdxs || []).length > 1 ? `Put one on each: ${nx.victimIdxs.map(k => plain(itemLine(k))).join(', ')}. ` : ''}${m.gets}${m.good ? ' ' + goodOdds(m.good, nx).map(x => modLine(x.m) + (x.p ? ', ' + oddsTxt(x.p) : '')).join('; ') + '.' : ''}${m.after ? ' ' + m.after : ''}${m.tip ? ' Worth adding: ' + m.tip.n + '. ' + m.tip.t : ''}${m.then ? ' ' + m.then : ''}`, 'Then copy the item again: the step after depends on what this one lands.');
    const e = planEnd(r.p, r.used); lines.push(`Done when ${doneTxt(r.p, m && m.good ? [m] : [], e)}. ${r.p.smart ? 'Start again' : 'Stop'} when ${e.stop}.`); if (niceT().length) lines.push(`Nice to have: ${niceT().map(shortGoal).join(', ')}. Done without them too.`);
    lines.push(`(PoE2 crafting advisor, prices ${BUNDLE.prices.fetchedAt.slice(0, 10)}; chances are simulation estimates)`);
    return lines.join('\n');
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* fall back */ }
    try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; ROOT.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  // Sorting only reorders routes the planner already simulated; it never re-plans.
  const sgn = v => (v >= 0 ? '+' : '−') + money(Math.abs(v));
  const SORTS = {
    fit: { label: null },
    p0: { label: 'success rate on this item', val: r => -r.A0.p, fmt: r => pctf(r.A0.p) + ' success' },
    roi: { label: 'return on investment', needsV: true, val: r => r.roi == null ? null : -r.roi, fmt: r => r.roi == null ? null : 'ROI ' + (r.roi >= 0 ? '+' : '−') + Math.abs(r.roi * 100).toFixed(0) + '%' },
    ev: { label: 'expected profit', needsV: true, val: r => r.evNet == null ? null : -r.evNet, fmt: r => r.evNet == null ? null : 'profit ' + sgn(r.evNet) },
    ppf: { label: 'profit per finished item', needsV: true, val: r => r.profitPerFinished == null ? null : -r.profitPerFinished, fmt: r => r.profitPerFinished == null ? null : sgn(r.profitPerFinished) + ' each' },
    cps: { label: 'cost per finished item', val: r => r.comb.expected, fmt: r => (r.comb.expected == null ? 'n/a' : money(r.comb.expected)) + ' each' },
    attempt: { label: 'spend per attempt', val: r => r.A0.meanCost, fmt: r => money(r.A0.meanCost) + ' per try' },
    p95: { label: 'worst-case cost (95%)', val: r => r.comb.p95, fmt: r => r.comb.p95 == null ? FAR : 'up to ' + money(r.comb.p95) }
  };
  function effectiveSort(V) { const k = (S && S.sort) || 'fit'; const s = SORTS[k]; return !s || (s.needsV && V == null) ? 'fit' : k; }
  function sortedRoutes(R, key) {
    const s = SORTS[key]; if (!s || !s.val) return R.slice();
    return R.map((r, i) => ({ r, i, v: s.val(r) })).sort((x, y) => {
      const p = x.v == null ? Infinity : x.v, q = y.v == null ? Infinity : y.v;
      return p === q ? x.i - y.i : p - q;
    }).map(o => o.r);
  }
  function syncSortControl(V) {
    const sel = $('#res-sort'); if (!sel) return;
    const need = k => !!(SORTS[k] && SORTS[k].needsV), want = SORTS[S && S.sort] ? S.sort : 'fit';
    for (const op of sel.options) if (need(op.value)) op.textContent = op.textContent.replace(/ \(needs sale price\)$/, '');
    sel.value = want;
    $('#sort-note').innerHTML = V == null && need(want) ? `<b class="bad-t">Not sorted by ${esc(SORTS[want].label)} yet.</b>` : '';
  }
  /** Is the profit worth the time? */
  const SEC_PER_ORB = 12, TRADE_MIN = 5, THIN = 0.15;
  function minProfitDiv() { const v = divIn('#e-rate'); return v == null || !(v >= 0) ? 1 : v; }
  function timeEcon(r, Sx) {
    if (r.evNet == null) return null;
    const min = (r.A0.meanSteps || 0) * SEC_PER_ORB / 60 + TRADE_MIN;
    const floorEx = minProfitDiv() * DIV();
    const outlay = (r.A0.meanCost || 0) + (Sx || 0);
    return { min, floorEx, net: r.evNet - floorEx, small: r.evNet < floorEx, thin: outlay > 0 && r.evNet < THIN * outlay };
  }
  const tKey = list => JSON.stringify((list || []).map(t => t.fam + ':' + t.maxTier).sort());
  /** A cost with something in it that has no price ends in "+ ?". */
  const costTxt = (ex, L) => (L && L.length ? (ex > 0 ? money(ex) + ' + ?' : '?') : ex > 0 ? money(ex) : 'free');
  let EST_CALL = '', EST_EV = null, PLAN_TOP = null, PLAN_WORD = '', PLAN_WHY = '';   // PLAN_TOP: the plan the verdict is about; PLAN_WORD and PLAN_WHY: what kind of gamble it is, and why it is not a plain Craft
  /** With a slot free, filling it comes first: a plan that starts on the mods already there (a Forgemark, chaos, an annul) only leads when
   *  it still pays at half prices and earns half as much again. On average profit alone it could tie up a divine to gain a few chaos. */
  /** The item came back after a step: the same way of going on leads while it is about as good, so near ties do not send you back and forth. */
  let WAY = null; const near = (v, top) => v != null && v >= top - Math.max(0.3 * Math.abs(top), 2 * DIV() / CPD());   // two chaos either way is nothing to change a plan for
  const wayOf = p => [!!p.desec, p.fix, p.forge != null].join();
  /** Is this the item that plan was for: one being followed, or the same mods again. A white or magic item has no name of its own, so the plan of the last one
      led on the next drop of that base, and an answer hung on what was pasted before it (1 Jan 2027). */
  const onWay = () => { const m = i => i.rarity + i.mods.map(x => (x.m ? x.m.id : '?')); return !!WAY && sameItem(WAY.i, INFO) && (!!TRK || GOING || m(WAY.i) === m(INFO)); };
  function stay(L) {
    const w = WAY, a = L[0]; if (!onWay() || !a || !(a.evNet > 0)) return L;
    const hid = STATE.mods.some(x => x.de), b = L.find(r => (hid || !!r.p.desec === !!w.p.desec) && near(r.evNet, a.evNet) && r.A0.p >= LONG_SHOT && wayOf(r.p) === wayOf(w.p)) || (hid ? a : L.find(r => !!r.p.desec === !!w.p.desec && near(r.evNet, a.evNet) && r.A0.p >= LONG_SHOT)) || a;
    return b === a ? L : [b].concat(L.filter(r => r !== b));
  }
  /** Bones to sell, on the kinds of boneSale (owner, 1 and 3 Jan 2027): the cheapest plain one leads. A lich omen that only makes sure of a mod few buyers can use (NICHE) gives up every better one, and most of what
      an Ancient bone or Omen of Abyssal Echoes adds, for divines, is those same mods: both stay in the list behind it. docs/crafting.md, Weapon mods that need something. */
  const isBone = a => !!a && kindOf(a.op) === 'desecration_bone', byLich = a => !!a && (a.omens || []).some(o => LICHES.includes(o)), dearBone = a => isBone(a) && (/^Ancient /.test(a.op) || (a.omens || []).some(o => /Echoes/.test(o))), plainBone = a => isBone(a) && !byLich(a) && !dearBone(a);
  const lichHits = (a, T) => { const t = byLich(a) && T.find(t => t.anyGood); return t ? goodOdds(t, a).filter(x => x.p && x.m.boss).map(x => niche(x.m.txt, STATE.slug, x.p)) : []; }, onlyNiche = (a, T) => byLich(a) && T.some(t => t.anyGood) && !lichHits(a, T).includes(false);   // none at all too: that omen is wasted
    // the lich's own: the other offers can be ordinary mods, at a few percent each
  const swordSale = () => !!STATE && boneSale(STATE.slug) && !mineOn() && TARGETS.some(t => t.anyGood);
  function nicheLast(L) {
    if (!L[0] || !swordSale()) return L;
    const P = L.filter(r => plainBone(r.first)), b = P.filter(r => r.A0.p >= FAIR_P).sort((x, y) => x.A0.meanCost - y.A0.meanCost)[0];
    const back = r => !!b && onlyNiche(r.first, r.targets || TARGETS) || P.length > 0 && dearBone(r.first), M = L.filter(r => !back(r));   // without fair odds on the plain one a lich omen keeps its place, a dear bone does not
    return (b && back(L[0]) ? [b].concat(M.filter(r => r !== b)) : M).concat(L.filter(back));
  }
  function slotsFirst(L) {
    if (!STATE || STATE.rarity !== 'rare' || !roomOn(STATE)) return L;
    const fills = fillsSlot, a = L[0]; if (!a || fills(a)) return L;
    const b = L.find(r => fills(r) && (r.evNet > 0 || !(a.evNet > 0) || fineOdds(r, STATE ? nowDiv() * DIV() : 0)) && r.evNet != null && r.A0.p >= LONG_SHOT); if (!b || (a.evLo > 0 && a.evNet >= 1.5 * b.evNet)) return L;
    return [b].concat(L.filter(r => r !== b));
  }
  /** Why the goal can never be met from this item, or '': then no try finished, which is unlikely and not impossible. */
  function neverWhy() {
    const c = STATE && TARGETS.length && !anyGoal() ? ENG.cannotBe(STATE, TARGETS) : null; if (!c) return '';
    return c.lock ? `${esc(plainMod(c.lock))} is fractured, so it never comes off, and it is in the way.` : c.pair ? `${esc(shortGoal(c.pair[0]))} and ${esc(shortGoal(c.pair[1]))} cannot be on one item together.` : `It holds ${c.room} ${c.side}${c.room === 1 ? '' : 'es'}, and the goal has more.`;
  }
  const RARE_TIP = 'Make a mod or two nice to have, or ask for lower tiers.';
  function renderResults(res, o) {
    const R0 = slotsFirst(res.ranked); const div = DIV();
    const R = R0.length ? sortedRoutes(R0, effectiveSort(res.V == null && R0.some(r => r.evNet != null) ? 1 : res.V)).slice() : R0.slice();
    const est = res.V == null && R0.some(r => r.evNet != null); syncSortControl(est ? 1 : res.V);
    if (!R.length) {
      const anyEx = Object.values(readEx()).some(Boolean), why = neverWhy(); PLAN_TOP = null;   // the last item's plan stayed, and the Buy card counted bases by it
      $('#results').innerHTML = `<div class="warnbox">${why || `None of the crafts tried here finished${anyEx ? ' without the things you left out. Untick some under Prices and settings, or make a mod nice to have.' : `. ${RARE_TIP}`}`}</div>${slotNote()}`; $('#verdict').innerHTML = ''; if (!res.partial) noFit('None of the crafts tried reached the goal on this item.'); return;
    }
    const V = res.V, Sx = res.S, weakNow = est && STATE ? weakStart() : '';   // a weak start never reads as likely to pay, whatever the estimate says
    // verdict
    const best = R0[0]; let vh = ''; PLAN_TOP = best || null; PLAN_WORD = PLAN_WHY = '';
    const bn = best ? esc(best.title || best.name) : '';
    if (V != null) {
      // judge the route that is best once your time is counted, not only the planner's top pick
      const timed = nicheLast(R0.filter(r => r.evNet != null && r.evNet > 0).sort((x, y) => y.evNet - x.evNet)).slice(0, 1).map(r => ({ r, t: timeEcon(r, Sx) }))[0];
      if (timed && !timed.t.small && !timed.t.thin) {
        PLAN_TOP = timed.r;
        vh = `<div class="verdict good"><h2>The top plan pays</h2><div>Expected profit <b class="num good-t">+${money(timed.r.evNet)}</b> compared with selling the item as it is. ${pctf(timed.r.A0.p)} chance to hit every target, about ${money(timed.r.A0.meanCost)} spent per attempt.${timed.r.A0.left > 0.5 ? ` A miss still sells for about ${money(timed.r.A0.left)}.` : ''}</div></div>`;
      } else if (timed) {
        const t = timed.t, tr = timed.r;
        const why = t.small
          ? `That is below the <span class="num">${money(t.floorEx)}</span> you set as worth bothering with.`
          : `The margin is under ${Math.round(THIN * 100)}% of what you put in (${money((tr.A0.meanCost || 0) + (Sx || 0))}), so a small drop in the sale price wipes it out.`;
        const W0 = nowDiv(), vend = W0 < sellMinDiv();
        vh = vend
          ? `<div class="verdict warn"><h2>Not worth crafting: vendor it</h2><div>The best route makes only <b class="num">+${money(tr.evNet)}</b> on average, and ${pctf(1 - tr.A0.p)} of attempts miss. ${why} As it is, the item is worth about <span class="num">${divTxt(W0)}</span>, under the ${limTxt()} you set as worth selling. </div></div>`
          : `<div class="verdict warn"><h2>Not worth crafting</h2><div>The best route makes only <b class="num">+${money(tr.evNet)}</b> on average over selling now, and ${pctf(1 - tr.A0.p)} of attempts miss. ${why} </div></div>`;
      }
      else if (best.evNet != null && best.evNet > 0) vh = `<div class="verdict good"><h2>Craft it: ${bn}</h2><div>Expected profit <b class="num good-t">+${money(best.evNet)}</b> compared with selling the item as it is.</div></div>`;
      else vh = `<div class="verdict bad"><h2>Do not craft this for profit</h2><div>The best route loses <b class="num bad-t">${money(-best.evNet)}</b> on average against selling the item now. Buying a finished one at about <span class="num">${money(V)}</span> is cheaper than crafting it for <span class="num">${best.comb.expected == null ? FAR : money(best.comb.expected)}</span>.</div></div>`;
    } else if (est && mineOn()) {
      // for yourself: a fair chance first, then the least spent. What it sells for says nothing here
      const ok = R0.filter(r => r.comb && r.comb.expected != null), fair = ok.filter(r => r.A0.p >= 0.6), L = fair.length ? fair.sort((a, b) => a.A0.meanCost - b.A0.meanCost) : ok.sort((a, b) => b.A0.p - a.A0.p), top = L[0] || best;
      PLAN_TOP = top; EST_EV = null; EST_CALL = 'mine';
      vh = `<div class="verdict"><h2>${top.A0.p >= 0.6 ? 'The cheapest fair way to improve it' : 'No sure way to improve it'}</h2><div><b class="num">${pctf(top.A0.p)}</b> chance of one more good mod, for about <b class="num">${money(top.A0.meanCost)}</b>. What it sells for is left out, as you will use it.${top.A0.p >= 0.6 ? '' : ' A miss can leave it worse, so keep it as it is unless you have a spare.'}</div></div>`;
    } else if (est && aiming()) {
      // a pasted target: how to get there. The cheapest finished one, finding every new item counted; what it sells for is not asked
      const top = aimTop(R0, o) || best, c = top.comb.expected;
      PLAN_TOP = top; EST_EV = null; EST_CALL = fallEx() && !(top.comb.expected < fallEx()) ? 'white' : 'aim';
      const fall = fallEx();
      vh = verOn() ? '' : fall ? `<div class="verdict">${EST_CALL === 'aim' ? `<h2>Go on with this one</h2><div><b class="num">${pctf(top.A0.p)}</b> to finish it, for about <b class="num">${costTxt(top.A0.meanCost, top.noPrice)}</b> of currency. If it misses, start from a white base: about <b class="num">${costTxt(fall)}</b> a finished one.</div>` : `<div>From white a finished one takes about <b class="num">${costTxt(fall)}</b>, and from this one more. A low roll of a mod you want may be in the way, or too many others. Sell or vendor it.</div>`}</div>` : `<div class="verdict"><h2>${c == null ? 'It rarely gets there' : top.A0.p >= 0.95 ? 'It nearly always lands' : top.A0.p >= FAIR_P ? 'A fair chance on this item' : 'Expect to need more than one item'}</h2><div><b class="num">${pctf(top.A0.p)}</b> on this one, for about <b class="num">${costTxt(top.A0.meanCost, top.noPrice)}</b> of currency.${c == null ? '' : top.A0.p >= 0.95 ? '' : ` A finished one takes about <b class="num">${Math.max(1, Math.round(1 / top.A0.p))}</b> item${Math.round(1 / top.A0.p) > 1 ? 's' : ''} and <b class="num">${costTxt(c, top.noPrice)}</b> of currency.`}</div></div>`;
    } else if (est) {
      // on estimates: a clear yes only when it still pays with every price half as high, and the plans are listed whatever the answer
      const EV = nicheLast(stay(thrifty(slotsFirst(byOdds(R0.filter(r => r.evNet != null).sort((a, b) => b.evNet - a.evNet), Sx)), DIV(), FAIR_P))), smart = R0.find(r => r.p.smart), allIn = r => (r.comb.expected == null ? Infinity : r.comb.expected + (1 / r.A0.p - 1) * smart.p.smart.bother), cheapS = smart && smart.comb.expected != null && !R0.some(x => allIn(x) < allIn(smart)) ? smart : null;
      // nothing pays: then the cheapest way to the mods you picked leads, finding every new item counted, not the one that loses least by hardly ever landing
      const strong = !weakStart(), t0 = (strong && EV.find(r => r.A0.p >= LONG_SHOT && sane(r, Sx))) || EV.find(r => r.A0.p >= LONG_SHOT && r.evNet > 0) || cheapS || EV[0], top = nicheLast([t0].concat(EV.filter(r => r !== t0)))[0] /* again: the plain bone was passed over where only its estimate loses */, weak = weakStart(), W0 = nowDiv();
      // the item's mods and base come first, then the odds; the estimate only has to agree. A dear try that fails at half the price is no gamble worth naming
      const { long, word, pays, sure } = estJudge(top, Sx);
      PLAN_WORD = word; PLAN_WHY = weak || (top.A0.p < FAIR_P ? 'The odds are thin.' : strong && !fillsSlot(top) ? 'It starts on the mods already there, and a miss can take a good one.' : 'The profit is too small to be sure of.');
      const nums = `${pctf(top.A0.p)} chance, about ${top.noPrice ? costTxt(top.A0.meanCost, top.noPrice) : moneyLike(top.A0.meanCost, costRef(top))} a try. A finished one is worth <b class="num">${estTxt(top.win)}</b>, against ${isEst() ? estTxt(Sx) : 'about ' + money(Sx)} as it is.`;
      PLAN_TOP = top; EST_EV = top.evNet; EST_CALL = sure ? 'craft' : pays ? 'maybe' : W0 >= sellMinDiv() ? 'sell' : 'vendor';
      vh = sure ? `<div class="verdict good"><h2>Craft it</h2><div>${goodOn()} good mod${goodOn() === 1 ? '' : 's'}, a fair base and ${top.A0.p >= 0.7 ? 'good' : 'fair'} odds: those decide it, not the price. ${nums}${top.evNet > 0 ? '' : ' By the estimate it costs about what it adds, so look at a listing first if you mean to sell it.'}</div></div>`
        : pays && long ? `<div class="verdict warn"><h2>A long shot</h2><div>It misses about ${Math.round(100 * (1 - top.A0.p))} times in 100, and only pays if you do it many times over. ${nums}</div></div>`
        : pays ? `<div class="verdict warn"><h2>${word}</h2><div>${PLAN_WHY} ${top.A0.p >= 0.9 ? 'The craft nearly always lands: the doubt is what it sells for, so look at a listing or two first.' : 'It could go either way, so only do it if you like the odds.'} ${nums}</div></div>`
          : `<div class="verdict bad"><h2>${W0 >= sellMinDiv() ? sellWord(W0) : blank(STATE, baseNow()) === '' && !strict() ? 'Nothing on it yet, and no craft clearly pays' : 'Not worth crafting: vendor it'}</h2><div>${lowRolls() ? 'All low rolls: no good mod on it. ' : ''}The best plan ${top.evNet > 0 ? 'earns too little for what it risks' : 'is likely to lose money'}. ${nums}</div></div>`;
      if (!sure && !pays) vh = vh.replace('</div></div>', ' The plans are below if you want to try anyway.</div></div>');
      vh = vh.replace(/<\/div><\/div>$/, ` <span class="note">Prices are estimates.</span></div></div>`);
    } else {
      const cheap = R0.slice().sort((a, b) => (a.comb.expected ?? 1e18) - (b.comb.expected ?? 1e18))[0];
      vh = `<div class="verdict"><h2>${cheap.comb.expected == null ? 'Crafting it takes ' + FAR : 'Crafting costs about ' + money(cheap.comb.expected) + ' per finished item'}</h2><div>Add a sale price to see if it pays.</div></div>`;
    }
    if (res.partial) vh = '<div class="verdict"><h2>Still planning…</h2></div>';
    if (PLAN_TOP) R.unshift(R.splice(R.indexOf(PLAN_TOP), 1)[0]);   // leads whatever the sort: the box over the game shows it
    $('#verdict').innerHTML = vh;
    if (!res.partial) {
    PLAN_VERDICT = est && best ? EST_CALL : /Craft it|The top plan pays/.test(vh) ? 'craft' : /vendor it/.test(vh) ? 'vendor' : /Not worth crafting/.test(vh) ? 'sell' : /Do not craft/.test(vh) ? 'nocraft' : 'cheap';
    PLAN_EV = est && best ? EST_EV : V != null ? Math.max(...R0.map(r => (r.evNet == null ? -Infinity : r.evNet))) : null; RR_PAYS = RR_FILL = null; renderTriage();
    }
    // with a sale value set, only list routes worth bothering with
    if (!res.partial) noFit(est && best && EST_CALL === 'maybe' ? null : PLAN_VERDICT === 'sell' || PLAN_VERDICT === 'vendor' || PLAN_VERDICT === 'nocraft' ? 'No route to the targets is worth its cost.' : null);
    const worth = r => { const t = timeEcon(r, Sx); return t && r.evNet > 0 && !t.small && !t.thin; };
    const hidden = V != null ? R.filter(r => !worth(r)).length : 0;
    if (V != null && hidden === R.length) { lastShown = []; $('#res-sub').textContent = res.partial ? 'still refining' : ''; $('#results').innerHTML = `<p class="note">No route is worth crafting on this item, so none are listed. Lower "Worth crafting from" under Prices and settings to see the small ones.</p>`; return; }
    if (hidden) { const keep = R.filter(worth); R.length = 0; R.push(...keep); }
    { const sk = effectiveSort(est ? 1 : V); $('#res-sub').textContent = `${res.partial ? 'Still refining' : hidden ? `${hidden} route${hidden === 1 ? '' : 's'} not worth crafting hidden` : ''}${res.partial || sk === 'fit' ? '' : (hidden ? ' · ' : '') + 'Sorted by ' + SORTS[sk].label}`; }
    let h = '', top = '', altLine = ''; const sortKey = effectiveSort(est ? 1 : V);
    // a route that is no likelier and no cheaper than one already shown is no real choice: it waits behind "more routes"
    let FIRST = 3;
    if (sortKey === 'fit') {
      const price = r => r.comb.expected == null ? Infinity : r.comb.expected, show = [], later = [];
      for (const r of R) (show.length < 3 && !show.some(x => x.A0.p >= r.A0.p - 0.005 && price(x) <= price(r) * 1.02) ? show : later).push(r);
      R.length = 0; R.push(...show, ...later); FIRST = show.length;
    }
    { const i = R.findIndex(r => r.p.smart); if (i >= FIRST) R.splice(Math.min(1, FIRST), 0, R.splice(i, 1)[0]); }   // always in sight: it is the only one that changes with the rolls
    FIRST = Math.min(FIRST, R.length);
    const goalLine = (() => { if (anyGoal()) return `<p class="goal-line"><b>Goal:</b> one more good mod, prefix or suffix.</p>`; if (!STATE || !TARGETS.length) return ''; const miss = ENG.missingTargets(STATE, TARGETS); const ex = ENG.missingTargets(STATE, niceT()); return miss.length ? `<p class="goal-line"><b>To add:</b> ${miss.map(t => esc(goalName(t))).join(', ')}${ex.length ? `<br><b>Nice to have:</b> ${ex.map(t => esc(goalName(t))).join(', ')}` : ''}</p>` : ''; })();
    // Omen and Forgemark routes are always tried; say where the best of each landed, or why none could be planned.
    (() => {
      const ex = readEx(), out = [], top = R.slice(0, 3);
      const lead = R[0] && R[0].comb && R[0].comb.expected;
      const line = (label, pick, off, why) => {
        if (off) { out.push(`<b>${label}:</b> left out (ticked under Leave out).`); return; }
        const b = R0.filter(pick).sort((a, c) => (a.comb.expected ?? 1e18) - (c.comb.expected ?? 1e18))[0];
        if (!b) { out.push(`<b>${label}:</b> ${why}`); return; }
        if (top.includes(b)) return;
        const at = R.indexOf(b), more = lead != null && b.comb.expected != null ? b.comb.expected - lead : null;
        out.push(`<b>${label}:</b> best is ${esc((b.title || b.name).replace(/ \u2192 /g, ', '))} at ${b.comb.expected == null ? 'n/a' : money(b.comb.expected)} per finished item${more != null && more > 0 ? ` (${money(more)} more than the top route)` : ''}${at < 0 ? ', hidden as not worth crafting' : ` (route ${at + 1})`}.`);
      };
      line('Omens', r => omenList(r.omens).length > 0, ex.omens, 'no omen route reaches these targets on this item.');
      line('Forgemarks', r => r.p && r.p.forge != null, ex.forge, 'none fits this item (they need a rare with nothing fractured yet).');
      if (out.length) altLine = `<details class="alt"><summary>Omen and Forgemark routes</summary><p class="note alt-line">${out.join('<br>')}</p></details>`;
    })();
    const white = !res.partial && PLAN_VERDICT === 'white', junk = white || !res.partial && STATE.rarity !== 'rare' && /^(sell|vendor|nocraft)$/.test(PLAN_VERDICT) && (blank(STATE, baseNow()) !== '' || strict());   // a rare's title is set in renderReroll
    const why = r => { if (r.p.smart) return 'Or, adapt after every roll'; const t = R[0], cheap = r.comb.expected != null && (t.comb.expected == null || r.comb.expected < 0.9 * t.comb.expected), sure = r.A0.p > t.A0.p * 1.05; return cheap && !sure ? 'Or, cheaper' : sure && !cheap ? 'Or, better odds' : 'Or'; };
    if (STATE && TARGETS.length) h += nearEssence();
    h += slotNote() + condNote();
    if (STATE) h += basisNote(STATE.slug, TARGETS);
    R.forEach((r, i) => { const T0 = TARGETS; if (r.targets) TARGETS = r.targets; try {
      if (i === 1) { top = h; h = ''; } if (i === FIRST && i > 1) h += `<details class="more-routes"><summary>${R.length - FIRST} more route${R.length - FIRST === 1 ? '' : 's'}</summary>`;
      const c = r.comb, a = r.A0;
      COST_REF = costRef(r);
      let first = null;
      try { if (r.first) first = ENG.nextStepDetail(STATE, r.first, TARGETS); } catch (e) { first = null; }
      const ev = r.evNet;
      const chips = (r.parts && r.parts.length ? r.parts : [{ op: r.title || r.name, omens: [], note: '' }]).map(x => `<li><span class="st">${ico(x.op, 'sm')}<span><b>${esc(x.op.replace(/^Desecrate: | on a junk mod$/g, ''))}</b>${x.omens.map(o => `<span class="om">${ico((PoE2Craft.CAT_USE.exec(o) || [])[2] || o, 'xs')}${esc(o)}</span>`).join('')}</span></span></li>`).join('');
      const sortPill = sortKey !== 'fit' && !['p0', 'cps', 'ev'].includes(sortKey) && SORTS[sortKey].fmt(r) ? SORTS[sortKey] : 0;
      const fact = (v, k, cls, dots) => (i ? `<span class="fact"><b class="num${cls ? ' ' + cls : ''}">${v}</b> ${k}</span>` : `<div class="fact"><small>${k || 'By estimate'}</small><b class="num${cls ? ' ' + cls : ''}">${v}</b>${dots || ''}</div>`);
      const line = (k, v) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`;
      h += `<article class="plan${i === 0 ? ' top1' : ''}">
        ${i === 0 ? `<details class="try${white || junk && S.goal !== 'exact' ? ' shut"' : '" open'}><summary><h3 class="plan-t">${junk ? 'If you try it anyway' : 'Do this'}</h3></summary>` : `<h3 class="plan-t">${i >= FIRST ? 'Route ' + (i + 1) : why(r)}</h3>`}
        <div class="facts">${fact(pctf(a.p), 'success', '', ten(a.p))}${fact(r.noPrice || (aiming() && c.expected != null) ? costTxt(c.expected, r.noPrice) : c.expected == null ? 'n/a' : moneyLike(c.expected, COST_REF), 'per finished item')}${!fallEx() && 1 / a.p >= (r.p.smart ? 1.5 : 10) ? fact('about ' + Math.round(1 / a.p), 'items like it') : ''}${ev != null && !mineOn() && !(est && aiming()) ? (est ? (w => i === 0 && EST_CALL === 'craft' && w[1] !== 'likely pays' ? (ev > 0 ? '' : fact('costs about what it adds', '')) : fact(w[1], '', w[0]))(payWord(ev, firmly(r, Sx) && !weakNow)) : fact(sgn(ev), 'profit', ev >= 0 ? 'good-t' : 'bad-t')) : ''}${sortPill ? fact(esc(sortPill.fmt(r)), sortPill.label) : ''}</div>
        ${i === 0 ? goalLine + (res.partial ? '' : whyMove(r, first, R[1])) : ''}
        ${i === 0 ? '<div>' : `<ol class="route" aria-label="What option ${i + 1} can use">${chips}</ol><details><summary>Next step</summary>`}
          ${movesHtml(r, first)}${i === 0 && !res.partial ? niceLine(a.wins) : ''}
          <div class="row"><button class="btn small copy-plan" data-i="${i}" type="button">Copy</button><button class="btn small quiet trk-start" data-i="${i}" type="button">${i ? 'Follow this one' : 'Record by hand'}</button></div>
          <details class="nums"${!i && window.allOpen && allOpen('craft') ? ' open' : ''}><summary>The numbers</summary><table><tbody>
            ${line('Success on this item', `${pctf(a.p)}, 90% range ${pctf(a.lo)}–${pctf(a.hi)}`)}
            ${r.noPrice ? line('Not in the cost', r.noPrice.map(esc).join(', ')) : ''}${line('Spend per attempt', `${money(a.meanCost)}, about ${a.meanSteps.toFixed(1)} orbs`)}
            ${est && r.win && !mineOn() ? line('A finished one sells for (estimate)', estTxt(r.win)) : ''}
            ${a.left > 0.5 ? line('A miss still sells for' + (est ? ' (estimate)' : ''), est ? estTxt(a.left) : `${money(a.left)} on average`) : ''}
            ${line('Per finished item', `${c.expected == null ? 'n/a' : money(c.expected)}, median ${c.p50 == null ? FAR : money(c.p50)}, 95% ${c.p95 == null ? FAR : money(c.p95)}`)}
            ${ev != null && !(est && aiming()) ? line('Profit against selling now' + (est ? ' (estimate)' : ''), est ? payWord(ev, firmly(r, Sx) && !weakNow)[1] : `${sgn(ev)}${r.profitPerFinished != null ? ', per finished item ' + sgn(r.profitPerFinished) : ''}${r.roi != null ? `, <span title="Expected value after one attempt, divided by what you put in (the item's current value plus the average spend), minus 1">return ${r.roi >= 0 ? '+' : '−'}${Math.abs(r.roi * 100).toFixed(0)}%</span>` : ''}`) : ''}
          </tbody></table>
          ${first ? goalHtml(first, !i) : ''}
          </details>
        ${i === 0 ? '</div></details>' : '</details>'}</article>`;
    } finally { TARGETS = T0; } });
    if (R.length === 1) { top = h; h = ''; } else if (R.length > FIRST && FIRST > 1) h += '</details>';
    { const O = R.slice(1), C = O.map(r => r.comb.expected).filter(x => x != null), n = O.length; $('#oth-n').textContent = n ? `${n} other${n === 1 ? '' : 's'}${C.length ? `, from ${money(Math.min(...C))}` : ''}, best odds ${pctf(Math.max(...O.map(r => r.A0.p)))}` : 'no other route'; }
    $('#others').innerHTML = h + altLine + blockNotes();
    lastShown = R; lastOpts = o; if (!res.partial && PLAN_TOP) WAY = { i: INFO, p: PLAN_TOP.p };
    $('#results').innerHTML = top;
    if (TRK && !res.partial) renderTrack();
  }


  // ---------- before you sell: the finishing touches, in the order to do them ----------
  function famValue(fam) { const f = STATE && DEM ? ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === fam) : null; const k = f && !lone(STATE, f.tiers[0]) ? DEM.rank(f, DEM.kind(STATE.slug), STATE) : Infinity; return k === Infinity ? 0.05 : 1 / (1 + k); }
  /** A closed section that holds the answer opens by itself, and shuts when it no longer does. In between it stays as the player left it. */
  const autoOpen = (d, on) => { if (d && d.auto !== on) { d.auto = on; d.classList.toggle('shut', !on); d.open = on || !!(window.allOpen && allOpen('craft')); } };
  const FIN_TAG = { yes: ['good', 'Do it'], no: ['', 'Skip'], maybe: ['warn', 'Maybe'], risk: ['bad', 'Gamble'], ok: ['good', 'Done'] };
  const finRow = (pic, t, tag, txt, cost, more) => `<li class="fin">${ico(pic, 'orb') || '<span></span>'}<div><p class="fin-t"><b>${esc(t)}</b><span class="pill ${FIN_TAG[tag][0]}">${FIN_TAG[tag][1]}</span></p><p class="note">${txt}</p></div><span class="num fin-c">${cost == null ? '' : money(cost)}</span>${more || ''}</li>`;
  /** What Atziri's orbs can still do for a corrupted item: { rows (for finRow), yes: { op, cost, lose, to } when a Sacrifice clearly pays }; null when it is not corrupted. Prices of items are estimates, so only a
      clear gain is Do it: half as much again as what goes in, and at most one good mod in three at risk. The rules: corruptOf in craft_engine.js. docs/crafting.md, Corrupted items. */
  function corNow() {
    if (!STATE || !INFO || !DEM || INFO.rarity === 'unique' || STATE.mods.some(ENG.isUnrevealed)) return null; const c = ENG.corruptOf(INFO); if (!c) return null;
    const w = worthFn(), now = w(STATE), out = { rows: [], yes: null }, good = x => modValue(STATE, x.m).v > 0, name = t => esc(noRange(t)), cost = o => ENG.price(o), want = t => enWant(STATE.slug, t) >= GOOD;
    const L = c.list.filter(x => x.u), go = STATE.mods.filter(x => x.m && !x.fr);
    if (c.orb && L.length && go.length) {
      const mean = up => L.reduce((s, e) => s + go.reduce((q, x) => q + w(Object.assign({}, STATE, { mods: STATE.mods.filter(y => y !== x), en: up ? c.list.map(y => (y === e ? Object.assign({}, y, { text: y.u, up: true, u: null }) : y)) : c.list })), 0) / go.length, 0) / L.length;
      const p = cost(c.orb), pay = p || 0, after = mean(true), need = Math.max(0, now - mean(false)) + pay, k = go.filter(good).length, lose = k / go.length, any = L.some(e => want(e.u)), clear = any && after >= 1.5 * (now + pay) && lose <= 0.34, fr = STATE.mods.length - go.length;
      const to = L.map(e => `${name(e.text)} becomes <b>${name(e.u)}</b>`).join(', or ');
      out.rows.push([c.orb, c.orb, !any ? 'no' : clear ? 'yes' : after > now + pay ? 'maybe' : 'risk', `${to}. In return one of its ${go.length} mod${go.length > 1 ? 's' : ''} goes, at random: ${!k ? 'none of them is a good one' : k === go.length ? 'every one of them is a good one' : `<span class="num">${pctf(lose)}</span> it is a good one`}.${fr ? ' A fractured one should be safe.' : ''} ${any ? `Pays if the better enchantment sells for over ${money(need)} more.` : 'Few buyers look for that.'}${L.length > 1 ? ' Which of the two gets better is luck.' : ''}`, p]);
      if (clear) out.yes = { op: c.orb, cost: p, lose, k, to: noRange(L[0].u), n: L.length };
    }
    if (c.arch && c.pool.length) {
      const p = cost(c.arch), pay = p || 0, G = c.pool.filter(x => want(x.n)).sort((a, b) => enWant(STATE.slug, b.n) - enWant(STATE.slug, a.n)), g = G.length / c.pool.length, need = g && now > 0 ? ((now + pay) / c.lives - (1 - g) * now) / g / now : null;
      out.rows.push([c.arch, c.arch, !G.length || pay > now ? 'no' : 'risk', `Half the time the item is gone. Else it gets ${c.list.length ? 'a second' : 'an'} enchantment, one of ${c.pool.length}: ${G.length ? `${G.length} worth having, such as ${G.slice(0, 2).map(x => name(x.n)).join(' or ')}` : 'none worth having'}. ${!G.length ? '' : pay > now ? 'The orb costs more than the item.' : `Pays only if a lucky one sells for ${need >= 10 ? Math.round(need) : +need.toFixed(1)}\u00d7 as much. How likely each one is, nobody has published.`}`, p]);
    }
    return out;
  }
  function renderFinish() {
    const box = $('#p-finish'), v = $('#finish'); if (!box) return;
    let F = null; try { F = STATE && INFO ? ENG.finish($('#item-text').value, INFO, allT(), famValue) : null; } catch (e) { console.error(e); }
    const cur = STATE ? nowDiv() : null, low = cur != null && STATE && STATE.rarity === 'rare' && cur < sellMinDiv(), C = corNow();
    if (C) { box.hidden = !C.rows.length || (low && !C.yes); v.innerHTML = box.hidden ? '' : `<ol class="fins">${C.rows.map(x => finRow(...x)).join('')}</ol>`; $('#fin-h').textContent = 'Before you sell'; $('#fin-sub').textContent = 'corrupted, but these still work on it'; box.classList.toggle('ready', !!C.yes); return autoOpen(box, !!C.yes); }
    box.hidden = !F || !!F.locked || low || PLAN_WAIT; if (box.hidden) { v.innerHTML = ''; return; }
    const early = F.rarity !== 'rare', done = !early && (!TARGETS.length || ENG.allSatisfied(STATE, TARGETS) || /^(sell|vendor|nocraft)$/.test(PLAN_VERDICT || ''));
    const worthDiv = done ? cur : divIn('#e-value') ?? (lastResult && lastResult.ranked && lastResult.ranked[0] && lastResult.ranked[0].win != null ? lastResult.ranked[0].win / DIV() : null), W = worthDiv == null ? null : worthDiv * DIV();
    let act = false; const rows = [], add = (pic, t, tag, txt, cost, more) => (act = act || /yes|maybe/.test(tag), rows).push(finRow(pic, t, tag, txt, cost, more));
    if (RR_FILL && !early) {
      const nm = f => esc(nameOf(f.fam, STATE.slug).replace(/\+?#%? ?(to )?/g, '')), has = new Set(STATE.mods.flatMap(x => x.m ? [...x.m.fams] : [])), wt = f => f.tiers.reduce((a, x) => a + (x.lvl <= STATE.ilvl ? x.w || 0 : 0), 0);
      const L = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base).filter(f => !f.any && !f.desecOnly && RR_FILL.sides.includes(f.side) && wt(f) && ![...f.groups].some(g => has.has(g))).sort((a, b) => wt(b) - wt(a)), good = GOOD_FOR(), G = L.filter(f => f.tiers.some(x => good.has(x.id)));
      add(RR_FILL.op, `Fill the free ${RR_FILL.slot}`, 'yes', `${RR_FILL.name}. It can only add a mod. ${pctf(RR_FILL.p)} for a good one${G.length ? ` (${G.slice(0, 3).map(nm).join(', ')})` : ''}.${L[0] && !G.includes(L[0]) ? ` Likeliest: ${nm(L[0])}.` : ''}`, RR_FILL.cost);
    }
    const q = F.quality, so = F.socket, pct = x => Math.round(x * 100) + '%';
    if (q) {
      const dear = q.cost != null && (W != null ? q.cost > 0.15 * W : q.cost > 0.5 * DIV()), lift = Math.round(((100 + q.max) / (100 + q.from) - 1) * 100), use = `${q.uses} × ${esc(q.orb)}${early ? '' : ' at most'}`;
      if (!q.uses) add(q.orb, 'Quality', 'ok', `Already ${q.has}%.`);
      else if (early) add(q.orb, 'Quality first', 'yes', `${use}. Once the item is rare it takes about 20.`, q.cost);
      else if (q.orb === "Blacksmith's Whetstone" && !F.physWeapon) add(q.orb, 'Quality', 'no', 'It only raises physical damage, which is not why someone buys this one.');
      else if (q.orb === "Arcanist's Etcher") add(q.orb, 'Quality', 'no', 'It only lifts the skill the weapon grants.');
      else add(q.orb, 'Quality', dear ? 'no' : 'yes', `${use}: ${F.four ? 'at 34% it reads +4' : q.lifts || F.lifts ? `up to ${lift}% more ${esc(noRange(q.gain))}` : `${lift}% more ${esc(q.gain)}`}.${F.swaps ? ' It replaces the quality already on it.' : ''}${dear ? ' Dear for what it adds.' : ''}`, q.cost);
    }
    if (so) { if (!so.need) add(so.orb, 'Sockets', 'ok', `${so.have} of ${so.max}.`); else add(so.orb, so.need > 1 ? 'Add 2 sockets' : 'Add a socket', 'yes', 'Leave it empty: buyers pick their own runes.', so.cost); }
    if (!early && F.rolls) {
      const R = F.rolls, c = F.divine.cost, bars = `<ul class="rolls">${R.list.map(r => `<li><span>${esc(noRange(r.x.text))}</span><i style="--w:${pct(r.at)}"></i><span class="num">${pct(r.at)}</span></li>`).join('')}</ul>`;
      if (R.avg >= 0.5) add('Divine Orb', 'Reroll the numbers', 'no', `Your rolls average ${pct(R.avg)}. A reroll averages 50%.`, c, bars);
      else if (W != null && W < 3 * c) add('Divine Orb', 'Reroll the numbers', 'no', `Rolls average ${pct(R.avg)}, but the orb costs too much for a ${divTxt(worthDiv)} item.`, c, bars);
      else add('Divine Orb', 'Reroll the numbers', 'maybe', `Better ${pct(R.better)} of the time. Do it if well-rolled ones sell for over ${money(c)} more. <a target="_blank" rel="noopener" href="${tradeUrl(TARGETS.length ? TARGETS.map(t => ({ fam: t.fam, maxTier: t.maxTier })) : likeThis(), true)}">Check</a>`, c, bars);
      if (F.sanctify) add('Omen of Sanctification', 'Sanctify', R.avg >= 0.7 && R.list.length >= 4 ? 'risk' : 'no', 'Moves every number by up to 22%, up or down, and locks the item. No gain on average.', F.sanctify.cost);
    }
    if (F.turn && F.turn.length) {   // judged by the weapon's whole damage; never more than a Maybe, as what buyers pay for one element is not known
      const was = weaponDps(STATE), sum = d => d ? d.p + d.e : 0, T = was && F.turn.map(t => { const by = new Map(t.swaps.map(([a, b]) => [a.id, b])); return Object.assign({ up: sum(weaponDps(Object.assign({}, STATE, { mods: STATE.mods.map(x => x.m && by.has(x.m.id) ? Object.assign({}, x, { m: by.get(x.m.id) }) : x) }))) / sum(was) - 1 }, t); }).sort((a, b) => b.up - a.up)[0];
      if (T && T.up >= 0.03) { const dear = W != null && T.cost > T.up * W, el = ['Fire', 'Cold', 'Lightning'].filter(e => T.swaps.some(([a]) => a.id.includes(e))); add(T.rune, `Turn ${el.join(' and ')} into ${T.to}`, dear ? 'no' : 'maybe', `${esc(T.rune)}: ${Math.round(T.up * 100)}% more damage in all, as the same tier of ${T.to} has higher numbers. It takes a socket and can't be undone. ${done ? '' : 'Only once the crafting is finished: a mod added later is not turned. '}${dear ? 'Dear for what it adds.' : 'Skip it if buyers want the element it has.'}`, T.cost); }
    }
    const nf = F.infuse;
    if (nf) {   // judged as quality is (15% of the item's price for 20 points), by the points it adds on average
      const up = Math.round(((100 + nf.max) / (100 + nf.from) - 1) * 100), dear = nf.cost != null && nf.cost > (nf.end - nf.from) / 20 * (W != null ? 0.15 * W : 0.5 * DIV()), what = nf.lifts > 1 ? 'on the mods it boosts' : esc(noRange(nf.gain).replace(/^\+?[\d.]+%? (to )?/, ''));
      if (nf.done) add(nf.orb, 'Quality past the maximum', 'ok', `Already ${nf.from}%.`);
      else if (nf.none) add(nf.orb, 'Quality past the maximum', 'no', 'It lifts +3 no further than +4.');
      else add(nf.orb, 'Quality past the maximum', dear ? 'no' : 'maybe', `Up to ${up}% more ${what}, at ${nf.max}%. Each use adds 1 or 2% and may lock the item: ${nf.from > nf.max - 10 ? 'the risk grows with every point' : 'never on the first, more often with every point'}. About ${Math.max(1, Math.round(nf.uses))} get it to ${Math.round(nf.end)}%${nf.raised ? ', if the risk is the same on this higher maximum' : ''}. ${dear ? 'Dear for what it adds.' : `${nf.cost == null ? '' : `Pays if that sells for over ${money(nf.cost)} more. `}Do it last: a Vaal Orb still fits only ${pct(nf.open)} of the time.`}`, nf.cost);
    }
    if (!early) {
      const z = F.vaal, good = z.kind === 'gear' ? '2 in 4 help: an enchant or an extra socket' : z.kind === 'jewel' ? 'About 3 in 8 help, as many hurt' : '1 in 4 adds an enchant';
      add('Vaal Orb', 'Corrupt', 'risk', `${z.kind === 'jewel' ? good : `1 in 4 rerolls up to 3 mods. ${good}`}. Pays only if a lucky one sells for ${+z.need.toFixed(1)}× as much. Locks the item.`, z.cost);
    }
    $('#fin-h').textContent = early ? 'Do this first' : 'Before you sell'; $('#fin-sub').textContent = early || done ? 'in this order' : 'quality, sockets, rolls, corruption';
    if (!rows.length) { box.hidden = true; v.innerHTML = ''; return; }
    const list = `<ol class="fins">${rows.join('')}</ol>`;
    act = act && (done || early); box.classList.toggle('ready', act); v.innerHTML = list; autoOpen(box, act);   // a list of things to skip is no answer
  }

  // ---------- rerolls: what to try when no target route fits ----------
  let GOOD_FOR = null, NOFIT = null, RR_T = null;   // GOOD_FOR: set in bind(); NOFIT: why no route fits (null = one does, or nothing planned yet)
  function noFit(why) { NOFIT = why; queueReroll(); }
  function queueReroll() { clearTimeout(RR_T); RR_T = setTimeout(() => { if (!planBusy()) PLAN_WAIT = false; renderReroll(); renderTriage(); }, PLAN_WAIT && !planBusy() ? 0 : 60); }
  /** PLAN_WAIT: a new item is still being planned, so no Sell, Craft or Vendor answer yet. */
  let PLAN_WAIT = false, ID_THEN = false;
  /** Selling it, or using it yourself. Chosen per item: the next one you paste is for selling again. */
  const useHtml = () => `<div class="row use-row" role="group" aria-label="What is this item for?"><button type="button" class="btn small${mineOn() ? ' quiet' : ' on'}" data-use="" aria-pressed="${!mineOn()}">To sell</button><button type="button" class="btn small${mineOn() ? ' on' : ' quiet'}" data-use="me" aria-pressed="${mineOn()}">I'll use it</button></div>`;
  const planBusy = () => !!(AUTO_RUN || AUTO_RUN_T || ID_THEN || $('#btn-plan').disabled);
  const planStart = () => { if (!PLAN_VERDICT && !noCraft()) PLAN_WAIT = true; };
  const RR_NAME = { reveal: 'Reveal', forge: 'Forgemark', blood: 'Bloodmark', desec: 'Desecrate', annul: 'Annul and refill', exalt: 'Exalt', chaos: 'Chaos', putre: 'Putrefaction', four: '+3 to +4', serle: 'A fourth suffix' };
  function rrSteps(o) {
    return o.steps.map(st => {
      const om = st.omens.length ? ' + ' + st.omens.map(esc).join(' + ') : '';
      if (!st.marks) return `<li>${ico(st.op, 'xs')}<b>${esc(st.op)}</b>${om}</li>`;
      if (st.blood) {
        const rest = st.marks.filter(i => i !== st.blood.i), n = i => `<b>${itemLine(i)}</b>`;
        return `<li>${ico(st.blood.vial, 'xs')}<b>${esc(st.blood.vial)}</b> on ${n(st.blood.i)}</li>` + (rest.length ? `<li>${ico(st.op, 'xs')}<b>${rest.length > 1 ? rest.length + ' × ' : ''}${esc(st.op)}</b> on ${rest.map(n).join(', ')}</li>` : '') + '<li>Reforge once</li>';
      }
      const names = st.marks.map(i => `<b>${itemLine(i)}</b>`);
      return `<li>${ico(st.op, 'xs')}<b>${st.marks.length > 1 ? st.marks.length + ' × ' : ''}${esc(st.op)}</b> on ${names.join(', ')}, then reforge once${st.marks.length > 1 ? ' (every mod you do not want, for the best chance of any good mod)' : `. ${markWhy(st)}`}</li>`;
    }).join('');
  }
  function rrWhy(o) {
    const n = [];
    if (o.kind === 'reveal') n.push('Free: the hidden mod is already on the item, so look at it before spending anything.');
    if (o.kind === 'forge') n.push('You choose what goes, so the good mods are safe. The new mods are fractured for good and the item can never be reforged again' + (o.steps[0].marks.length > 1 ? ', which is why every unwanted mod is marked in the same go.' : '; mark any other unwanted mods before you reforge.'));
    if (o.kind === 'blood') n.push('You choose the suffix that goes, so the good mods are safe. The new mods are fractured for good, and the item can never be reforged again' + (o.steps[0].marks.length > 1 ? '.' : ': put Forgemarks on any other mod you do not want first.'));
    if (o.kind === 'desec') n.push('You pick one of three at the Well of Souls. An item only gets one desecrated mod.' + (o.redo ? ` ${o.steps[0].op} goes over the old one first, far cheaper than Omen of Light. The mod it adds is only filler.${o.pLoss > 0 ? ' It can take a good mod instead.' : ''}` : o.steps.length > 1 ? ' The Annulment clears the old one first.' : isFull() ? ` The item is full, so the bone removes a random mod first${o.pLoss > 0 ? ', which can be a good one' : ''}, and the new one is the same kind (prefix or suffix).` : ''));
    if (o.kind === 'putre') n.push('A last resort, never the advice here. Every mod on it goes. Each slot gets a hidden mod with three offers to pick from at the Well of Souls. The item is corrupted, so nothing can be changed after.');
    if (o.kind === 'four') n.push(`At 34% of the right quality +3 to skills reads +4.${o.steps.length > 1 ? ' The cap is 20%, and the essence raises it to 40% with a locked prefix.' : ''}${o.pLoss > 0 ? ' The essence takes a random mod off, which can be a good one.' : ''}`);
    if (o.kind === 'annul') n.push(o.pLoss > 0 ? 'The Annulment picks at random, so check what it removed: if a good mod went, stop there and save the Exalted Orb.' : 'The Annulment can only hit unwanted mods here.');
    if (o.kind === 'flux') n.push(fluxGets(STATE, o.steps[0].op) + ` It never adds a second ${fluxEl(o.steps[0].op)} resistance.`);
    if (o.kind === 'serle') n.push(`Your suffixes are full. ${ENG.SERLE} makes room for one more, and nothing on the item is touched. It needs an empty socket: an Artificer\u2019s Orb adds one, and its price is counted here. The rune never comes out.`);
    if (o.kind === 'exalt') n.push('Fills an open slot and removes nothing, but the slot is gone if it misses.');
    if (o.kind === 'chaos') n.push(o.pLoss > 0 ? 'The mod it removes is random, good ones included. Treat it as one try, not a loop.' : 'It can only hit unwanted mods here.');
    return n.join(' ');
  }
  /** Rare, and no slot free on either side: nothing can be added until something comes off. */
  const isFull = () => { if (!STATE || STATE.rarity !== 'rare') return false; const [p, s] = ENG.maxSlots(STATE, 'rare'), [a, b] = ENG.counts(STATE); return a >= p && b >= s; };
  /** A Bloodvial, and the Forgemarks that go in the same reforge. */
  const vialName = st => { const n = st.marks.length - 1; return esc(st.blood.vial) + (n ? ' + ' + (n > 1 ? n + ' × ' : '') + esc(st.op) : ''); };
  /** The suffixes a Bloodvial can leave, to tick the ones worth having on this item. */
  function bloodHtml(o) {
    const on = new Set(bloodPicks(STATE.slug)), k = o.pool.filter(m => on.has(m.id)).length, n = o.pool.length;
    return `<fieldset class="bl"><legend>${n === 1 ? 'It always becomes this.' : `It becomes one of these ${n} at random.`} ${k ? `<b class="num">${pctf(k / n, 0)}</b> for one that is ticked.` : n === 1 ? 'Tick it if you want it.' : 'Tick the ones you would want to get the odds.'}</legend>${o.pool.map(m => `<label><input type="checkbox" data-blood="${esc(m.id)}"${on.has(m.id) ? ' checked' : ''}> ${esc(m.txt.replace(/\n/g, ' ').replace(/(\d)-(\d)/g, '$1\u2013$2'))}${bloodShare(STATE.slug, m) ? ` <span class="note">${bloodShare(STATE.slug, m)}% of top players</span>` : ''}</label>`).join('')}</fieldset>`;
  }
  function renderReroll() {
    const box = $('#p-reroll'), v = $('#reroll'), sub = $('#rr-sub'); if (!box || !v) return;
    if (aiming() && divIn('#e-value') == null) { RR_PAYS = RR_FILL = null; box.hidden = true; box.classList.remove('lead'); v.innerHTML = ''; return; }   // a reroll goes for any good mod, not for the target
    RR_PAYS = RR_FILL = null;
    if (PLAN_WAIT || !STATE || !INFO || INFO.corrupted || INFO.rarity === 'unique' || STATE.rarity !== 'rare' || !GOOD_FOR || !ENG.G[STATE.slug].loaded) { box.hidden = true; v.innerHTML = ''; return; }
    const good = GOOD_FOR(); const eo = econOpts();
    let R; try { R = ENG.rerollOptions(STATE, good, { exclude: eo.exclude, maxChaos: eo.maxChaos, blood: new Set(bloodPicks(STATE.slug)), value: eo.value }); } catch (e) { console.error(e); box.hidden = true; return; }
    v.onchange = e => { const id = e.target && e.target.dataset && e.target.dataset.blood; if (!id) return; bloodTick(STATE.slug, id, e.target.checked); renderReroll(); const b = v.querySelector(`[data-blood="${id}"]`); if (b) b.focus({ preventScroll: true }); };
    box.hidden = false; const full = isFull(); $('#rr-h').textContent = full ? 'The item is full: reroll it?' : 'Reroll options';
    const total = STATE.mods.length;
    sub.textContent = `${R.have} of ${total} mods worth keeping${R.open ? `, ${R.open} open slot${R.open === 1 ? '' : 's'}` : ', full'}`;
    // the best value of each kind, then the strongest version of it when that is clearly better odds
    // Omen of Putrefaction wipes and corrupts the item: listed at the bottom, never the pick or the closest one (owner, 27 Dec 2026)
    const last = R.options.filter(o => o.kind === 'putre' && o.net > 0.002).sort((a, b) => a.cost - b.cost).slice(0, 1).map(o => ({ o }));
    // as in the plans (nicheLast): to sell (boneSale) the cheapest plain bone goes before a lich omen that only makes sure of a mod few buyers can use, and a dearer bone is named beside it
    const sale = swordSale(), dearO = o => sale && o.kind === 'desec' && dearBone(o.steps[o.steps.length - 1]);
    let bone1 = sale && R.options.some(o => onlyNiche(o.steps[0], TARGETS)) && R.options.filter(o => plainBone(o.steps[0]) && (o.pGain >= FAIR_P || PLAN_TOP && plainBone(PLAN_TOP.first))).sort((a, b) => a.cost - b.cost)[0];
    if (bone1) { R.options = R.options.filter(o => !onlyNiche(o.steps[0], TARGETS)); if (R.options.some(o => lichHits(o.steps[0], TARGETS).includes(false))) bone1 = null; }   // one that is worth it goes by its odds, as in the plans
    const by = new Map(); for (const o of R.options) { if (o.kind === 'putre' || (o.net <= 0.002 && o.kind !== 'four') || (o.vial && !o.picked)) continue; const k = o.kind + (o.vial || ''); if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    // a Bloodvial only gives its own suffixes: until some are ticked it is listed without odds
    const vials = [...new Set(R.options.filter(o => o.vial && !o.picked).map(o => o.vial))].map(v => ({ o: R.options.find(o => o.vial === v), plain: true }));
    // an open slot (or the one reforge) can only be spent once, so cheap long shots must not win on price alone: rank by what the
    // gain is worth minus what it costs
    const gainOf = o => o.dv - o.cost, sureOf = o => o.dv / 2 - o.cost, score = mineOn() ? o => o.cost / Math.max(0.01, o.pGain - 1.5 * o.pLoss) + (o.pGain <= 1.5 * o.pLoss ? 1e9 : 0) : o => -gainOf(o), rank = mineOn() ? score : o => -sureOf(o), weakRr = weakStart(), firmRr = o => sureOf(o) > 0 && !weakRr && o.pGain >= FAIR_P, says = o => (o.kind === 'putre' ? ['', 'a last resort'] : pays2(o)), pays2 = mineOn() ? o => (o.pLoss > 0.005 ? ['', 'can lose a good mod'] : ['good-t', 'nothing good at risk']) : o => payWord(gainOf(o), sureOf(o) > 0 && !weakRr);
    // and before what costs divines, or costs more at about the same odds (the measure of byOdds): a 2 div orb at 47% led over the bone at 42% for 3 ex
    const behind = o => !!bone1 && o.cost > bone1.cost && (o.cost >= DIV() || o.pGain < bone1.pGain + (o.cost > 2 * bone1.cost ? 0.1 : 0.05));
    const rows = [...by.values()].map(L => {
      L.sort((a, b) => (b === bone1) - (a === bone1) || dearO(a) - dearO(b) || rank(a) - rank(b)); const top = L[0];
      const alt = L.filter(o => o !== top && o.pGain >= top.pGain + 0.08 && o.pLoss <= top.pLoss + 0.02);
      const within = alt.sort((a, b) => score(a) - score(b))[0];
      // a forgemark is simulated two ways, every unwanted mod marked or only the best one: show the other way too, to compare
      const many = o => !!(o.steps[0] && o.steps[0].marks && o.steps[0].marks.length > 1);
      const other = top.kind !== 'forge' ? null : L.find(o => o !== top && o !== within && o.steps[0] && top.steps[0] && o.steps[0].op === top.steps[0].op && many(o) !== many(top)) || null;
      return { o: top, alt: within, other };
    }).sort((a, b) => (b.o.kind === 'reveal') - (a.o.kind === 'reveal') || behind(a.o) - behind(b.o) || rank(a.o) - rank(b.o));
    const scored = rows.length;
    // the two marks share the one reforge, so each says what the other would do here
    const markF = rows.find(r => r.o.kind === 'forge'), markB = rows.find(r => r.o.kind === 'blood'), landed = o => o.pool.filter(m => bloodPicks(STATE.slug).includes(m.id)).map(m => esc(m.txt.replace(/\n/g, ' ').replace(/(\d)-(\d)/g, '$1\u2013$2')));
    const versus = o => {
      const x = o.kind === 'forge' ? markB : o.kind === 'blood' ? markF : null;
      if (!x) return o.kind === 'forge' && vials.length ? '<p class="note"><b>Or a Bloodmark:</b> few top players wear what it can give here, so only for one you want yourself.</p>' : '';
      return `<p class="note"><b>Or a ${RR_NAME[x.o.kind]}:</b> ${pctf(x.o.pGain)} for ${costTxt(x.o.cost, x.o.noPrice)}${x.o.kind === 'blood' ? `, for ${eitherOf(landed(x.o), 'or')}` : ''}. ${score(x.o) < score(o) ? 'That is the better pick here.' : 'This one is the better pick here.'}</p>`;
    };
    rows.push(...vials, ...last);
    for (const k of ['forge', 'desec', 'annul', 'chaos', 'blood']) if (![...by.keys()].some(x => x.indexOf(k) === 0) && !(k === 'blood' && vials.length) && !R.blocked[k]) R.blocked[k] = R.options.some(o => o.kind === k) ? 'likely to cost you more good mods than it adds.' : 'nothing for it to do here.';
    const afford = rows.slice(0, scored);
    const best = afford[0] && (mineOn() ? score(afford[0].o) < 1e9 : score(afford[0].o) < 0) ? afford[0] : null, safe = afford.find(r => r.o.pLoss === 0);
    const shortName = o => o.steps.map(st => st.blood ? vialName(st) : (st.marks && st.marks.length > 1 ? st.marks.length + ' × ' : '') + esc(st.op) + (st.omens.length ? ' + ' + st.omens.map(esc).join(' + ') : '')).join(', then ');
    if (!R.junk.length && !R.open && !R.hidden) { box.hidden = true; v.innerHTML = ''; return; }   // every mod on it is worth having
    let head;
    // the plan box and this one give one answer: whichever earns more on average is what to do, and the other says so
    const sureRr = !mineOn() && !lowRolls() && !!(best && sureOf(best.o) > 0), planPays = (PLAN_VERDICT === 'craft' || PLAN_VERDICT === 'maybe') && PLAN_EV != null, planWins = planPays && (!best || PLAN_EV >= gainOf(best.o) || (PLAN_VERDICT === 'craft' && !weakRr && PLAN_TOP && PLAN_TOP.A0.p >= best.o.pGain - 0.05) || (PLAN_VERDICT === 'craft' && !firmRr(best.o)));
    const decided = PLAN_VERDICT === 'sell' || PLAN_VERDICT === 'vendor' || PLAN_VERDICT === 'nocraft', tiny = decided && best && (gainOf(best.o) < sellMinDiv() * DIV() || !lowClears(best.o.hit));   // under what is worth selling at all: not a reason to craft
    // no plan or reroll pays, but filling a free slot is cheap and puts nothing at risk: do it, then sell
    if (PLAN_VERDICT === 'sell' && !overLim(nowDiv(), isEst()) && R.open && !(sureRr && !tiny)) {
      const x = R.options.filter(o => o.kind === 'exalt' && !o.pLoss && (gainOf(o) > 0 || o.cost <= 0.03 * eo.value(STATE))).sort((a, b) => score(a) - score(b))[0];
      if (x) { const [mp, ms] = ENG.maxSlots(STATE, 'rare'), [pc, sc] = ENG.counts(STATE), free = [mp > pc ? 'prefix' : '', ms > sc ? 'suffix' : ''].filter(Boolean); RR_FILL = { name: shortName(x), first: x.steps[0], op: x.steps[0].op, p: x.pGain, cost: x.cost, slot: R.open > 1 ? 'slots' : free[0] || 'slot', sides: free }; }
    }
    if (sureRr && !planWins && !tiny) RR_PAYS = { gain: gainOf(best.o), name: shortName(best.o), first: best.o.steps[0], p: best.o.pGain, cost: best.o.cost, over: planPays, firm: firmRr(best.o), word: gambleWord(best.o.cost + (best.o.pLoss > 0 ? eo.value(STATE) / 2 : 0), best.o.pGain), why: weakRr || 'The profit is too small to be sure of.' };
    if (mineOn()) {
      head = `<div class="tri-head"><h3>${best ? `The best single reroll: ${shortName(best.o)}` : 'No reroll is a fair chance'}</h3><p>${best ? `<b class="num">${pctf(best.o.pGain)}</b> to end with more good mods, for <span class="num">${costTxt(best.o.cost)}</span>${best.o.pLoss > 0.005 ? `, and <b class="num bad-t">${pctf(best.o.pLoss)}</b> to end with fewer` : ', with none of the good ones at risk'}.` : 'Each one costs you good mods about as often as it adds one.'}</p></div>`;
    } else if (planWins) {
      const t = best || rows[0];
      head = `<div class="tri-head"><h3>The crafting plan is the better use of it</h3><p>${t && scored ? `The best single reroll is ${shortName(t.o)}: <b class="num">${pctf(t.o.pGain)}</b> to hit, ${says(t.o)[1]}.` : ''}</p></div>`;
    } else if (RR_FILL) {
      head = `<div class="tri-head good"><h3>Fill the free ${RR_FILL.slot}, then sell it</h3><p>${RR_FILL.name} can only add a mod, so nothing on it is at risk. ${pctf(RR_FILL.p)} odds of a good one for <span class="num">${costTxt(RR_FILL.cost)}</span>. A bigger craft does not pay.</p></div>`;
    } else if (tiny) {
      const w = eo.value(STATE);
      head = `<div class="tri-head bad"><h3>${sellWord(w / DIV())}: a reroll earns next to nothing</h3><p>The best one is ${shortName(best.o)}: ${pctf(best.o.pGain)} to hit, for <span class="num">${costTxt(best.o.cost)}</span>.</p></div>`;
    } else if (scored && !sureRr) {
      const t = best || rows[0], w = eo.value(STATE);
      head = best && !decided ? `<div class="tri-head warn"><h3>Could go either way: ${shortName(t.o)}</h3><p><b class="num">${pctf(t.o.pGain)}</b> odds of a better item for <span class="num">${costTxt(t.o.cost)}</span>. It only pays if that sells for about <span class="num">${money(w + t.o.cost / t.o.pGain)}</span> or more, so check one on trade first.</p></div>`
        : `<div class="tri-head bad"><h3>${decided ? `${sellWord(w / DIV())}: no reroll ${best ? 'clearly pays' : 'earns back its cost'}` : 'No single reroll earns back its cost'}</h3><p>It is worth <span class="num">${estTxt(w)}</span> now. The closest is ${shortName(t.o)}: ${pctf(t.o.pGain)} to hit, worth <span class="num">${estTxt(t.o.hit)}</span> if it does, for <span class="num">${costTxt(t.o.cost)}</span>.${best ? ` It only pays if that sells for about <span class="num">${money(w + t.o.cost / t.o.pGain)}</span> or more.` : ''}</p></div>`;
    } else if (!best) head = `<div class="tri-head bad"><h3>No reroll is worth it</h3><p>${scored ? `The closest is ${shortName(rows[0].o)}: ${pctf(rows[0].o.pGain)} to end with more good mods for about <span class="num">${money(rows[0].o.cost)}</span>.` : 'Nothing here is likely to improve the item.'}${PLAN_VERDICT ? ' Sell or vendor it as it is.' : ''}</p></div>`;
    else {
      const t = R.have === 0 ? ['warn', 'Cheap gamble only', 'It has no mod worth keeping yet, so do not put much in: vendoring it is just as reasonable.']
        : R.have === 1 ? ['warn', 'Only if it is cheap', 'One good mod is a thin start, and one more hit still may not make it sell.']
        : ['good', 'Worth a reroll', `${R.have} good mods are worth building on.`];
      t.splice(0, 3, firmRr(best.o) ? 'good' : 'warn', firmRr(best.o) ? 'Worth a reroll' : gambleWord(best.o.cost + (best.o.pLoss > 0 ? eo.value(STATE) / 2 : 0), best.o.pGain), `${firmRr(best.o) ? '' : (weakRr || 'It could go either way.') + ' '}A hit is worth <span class="num">${estTxt(best.o.hit)}</span>, against ${isEst() ? estTxt(eo.value(STATE)) : 'about ' + money(eo.value(STATE))} now.`);
      head = `<div class="tri-head ${t[0]}"><h3>${t[1]}: ${shortName(best.o)}</h3><p>${t[2]} This has <b class="num">${pctf(best.o.pGain)}</b> odds of ending with more good mods for ${best.o.cost > 0 ? `about <span class="num">${money(best.o.cost)}</span>` : 'nothing'}${best.o.pLoss > 0 ? `, but <b class="num bad-t">${pctf(best.o.pLoss)}</b> odds of ending with fewer` : ', with none of the good ones at risk'}.${best.o.pLoss > 0 && safe ? ` The safe choice is ${shortName(safe.o)}: ${pctf(safe.o.pGain)} for about <span class="num">${money(safe.o.cost)}</span>.` : ''}</p></div>`;
    }
    const over = !!(RR_PAYS && RR_PAYS.over), pt = $('#results .top1 .plan-t'); if (over) head = $('#verdict').innerHTML = ''; box.classList.toggle('lead', full || !!RR_PAYS); autoOpen(box, !!RR_PAYS || full && !decided && !planWins); autoOpen($('#results .try'), !decided || S.goal === 'exact'); if (pt && /^(Do|Or|If)/.test(pt.textContent)) pt.textContent = over ? 'Or, the full plan' : decided ? 'If you try it anyway' : 'Do this';
    { const h = $('#verdict h2'); if (h && decided) { if (h.dataset.own == null) h.dataset.own = h.innerHTML; h.innerHTML = RR_PAYS ? 'No crafting plan pays, but one reroll does' : RR_FILL ? `Fill the free ${RR_FILL.slot}, then sell it` : h.dataset.own; } renderTriage(); }
    let body = '';
    if (rows.length && (R.junk.length || R.open || R.hidden)) {
      body += `<div class="rr-list"><div class="rr-cols" aria-hidden="true"><span>Option</span><span>Better</span><span>${mineOn() ? 'Risk' : 'Pays?'}</span><span>Cost</span></div>` + rows.map(({ o, alt, other, plain }) => `<details class="rr"${over && o === best.o ? ' open' : ''}${o.vial ? ` data-vial="${esc(o.vial)}"${v.querySelector(`details[data-vial="${o.vial}"][open]`) ? ' open' : ''}` : ''}><summary><span class="rr-n"><b>${o.kind === 'flux' ? esc(o.steps[0].op) : RR_NAME[o.kind]}</b>${o.vial ? ` <span class="note">${esc(o.vial.replace('Bloodvial of ', ''))}</span>` : ''}${best && !tiny && (sureRr || !decided) && o === best.o ? ' <span class="pill acc">top pick</span>' : ''}</span><span class="num" aria-label="${plain ? 'open it and tick what you want' : pctf(o.pGain) + ' better'}">${plain ? '<span class="note">pick</span>' : pctf(o.pGain)}</span>${plain ? '<span class="num">–</span>' : `<span class="${says(o)[0]}">${{ 'likely pays': 'likely', 'could go either way': 'maybe', 'nothing good at risk': 'none', 'can lose a good mod': pctf(o.pLoss), 'a last resort': 'last resort' }[says(o)[1]] || 'no'}</span>`}<span class="num">${costTxt(o.cost, o.noPrice)}</span></summary>
        <ol class="steps">${rrSteps(o)}</ol>
        ${o.vial ? bloodHtml(o) : ''}<p class="note">${rrWhy(o)}${o.lands.length && !o.vial ? ` Likeliest good results: ${o.lands.map(l => `${esc(nameOf(l.fam, STATE.slug))} (${pctf(l.p)})`).join(', ')}.` : ''}</p>
        ${!plain && o.hit && !mineOn() ? `<p class="note">If it hits: worth <b class="num">${estTxt(o.hit)}</b>.${o.pLoss > 0 ? ` ${pctf(o.pLoss)} odds of losing a good mod.` : ''}</p>` : ''}${alt ? `<p class="note"><b>Better odds:</b> ${shortName(alt)}, ${pctf(alt.pGain)} for ${money(alt.cost)}${alt.pLoss > 0 ? `, ${pctf(alt.pLoss)} to lose one` : ''}.</p>` : ''}
        ${plain ? '' : versus(o)}${other ? `<p class="note"><b>${other.steps[0].marks.length > 1 ? `Marking all ${other.steps[0].marks.length} instead` : 'Marking only ' + itemLine(other.steps[0].marks[0]) + ' instead'}:</b> ${pctf(other.pGain)} better, ${pctf(other.pLoss)} worse, for ${money(other.cost)}. ${other.steps[0].marks.length > 1 ? 'More slots rerolled for more forgemarks.' : 'Cheaper, but it uses up the one reforge on a single slot.'}</p>` : ''}</details>`).join('') + '</div>';
    }
    const off = ['forge', 'blood', 'desec', 'annul', 'chaos'].filter(k => R.blocked[k]).map(k => `<b>${RR_NAME[k]}:</b> ${esc(R.blocked[k])}`);
    body += `<details class="alt"><summary>What counts as better${off.length ? ', and what was ruled out' : ''}</summary>${off.length ? `<p class="note alt-line">${off.join('<br>')}</p>` : ''}<p class="note">"Better" is ending with more good mods, "worse" is ending with fewer. "Good" means your targets, or a mod buyers want on this kind of item, in the best three tiers this item level can roll. ${mineOn() ? 'Risk is the chance of ending with fewer. ' : ''}Pays? says likely when it still pays with prices half as high, misses included, and maybe when it could go either way. Prices are estimates from how wanted the mods are and how high they rolled, not listings: they can easily be twice too high or low, and are weakest on unusual items. Type a real one under Prices and settings to correct them. Chances are simulated for one go. After each step, paste the item again for fresh advice.</p></details>`;
    v.innerHTML = full && !NOFIT ? `<p class="rr-why">Something has to come off before anything can go on. These try for any good mod${anyGoal() ? ', and so do the plans below' : '; the plans below aim for exact ones'}.</p>${head}${body}` : NOFIT
      ? `<p class="rr-why">${esc(NOFIT)} These rerolls could still improve it.</p>${head}${body}`
      : head + body;
  }

  // ---------- desired outcome: the target mods, in words ----------
  function goalName(t) {
    if (t && t.anyGood) return t.label;
    let txt = '';
    try {
      const f = ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === t.fam);
      const tiers = f ? f.tiers.filter(x => x.tier <= t.maxTier && !x.desec) : [];
      const worst = tiers.length ? tiers.reduce((a, b) => (b.tier > a.tier ? b : a)) : null;
      if (worst) txt = String(worst.txt).split('\n')[0].replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, '$1\u2013$2');
    } catch (e) { txt = ''; }
    if (!txt) txt = nameOf(t.fam, STATE.slug);
    let s = txt + (t.maxTier > 1 ? ` (T${t.maxTier} or better)` : ' (T1)');
    return s;
  }
  function goalHtml(withOdds, listed) {
    if (!STATE || !TARGETS.length) return '';
    const miss = ENG.missingTargets(STATE, TARGETS), have = TARGETS.filter(t => !miss.includes(t));
    const want = ENG.wantSet(TARGETS);
    const odds = t => {
      if (!withOdds) return '';
      try { const p = ENG.stepHitProb(STATE, withOdds.op, withOdds.omens, t.ids, want); return p == null ? '' : ` <span class="note">\u00b7 ${pctf(p)} with this orb</span>`; } catch (e) { return ''; }
    };
    let h = '<div class="goal">';
    if (miss.length) h += `<div><b>Aiming for:</b><ul>${miss.map(t => `<li>${esc(goalName(t))}${odds(t)}${t.anyGood && t.mods.length > 1 && !listed ? goodList(t, withOdds) : ''}</li>`).join('')}</ul></div>`;
    if (have.length) h += `<div class="note"><b>Already on the item:</b> ${have.map(t => esc(goalName(t))).join('; ')}</div>`;
    return h + '</div>';
  }
  // ---------- step check: track a craft one orb at a time ----------
  let TRK = null;
  const midTxt = t => String(t || '').replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, (m, a, b) => { const v = (+a + +b) / 2; return String(Number.isInteger(+a) && Number.isInteger(+b) ? Math.round(v) : +v.toFixed(1)); });
  function trkRoute() {
    if (!lastResult || !lastResult.ranked || !lastResult.ranked.length) return null;
    const L = lastResult.ranked, r = L.find(x => (x.title || x.name) === TRK.name) || (lastShown && lastShown[0]) || L[0];
    return r !== PLAN_TOP && L.includes(PLAN_TOP) && lastResult.V == null && /^(craft|maybe)$/.test(PLAN_VERDICT) && trkCall(r).cls === 'bad' ? PLAN_TOP : r;   // the way it began no longer pays, and another one does
  }
  /** The adaptive plan has given up on this item. */
  const againTxt = () => (fallEx() ? 'Start again with a white base' : 'Start again with another item');
  const overTxt = () => fallEx() ? `Saving this one would cost more than starting from a white base. That takes about ${money(lastResult.startOver.again)} a finished one. Sell or vendor this one.` : `Saving this one would cost more than a new one like it was. Finishing takes about ${money(lastResult.startOver.again)} from there. Sell or vendor this one.`;
  function trkCall(r) {
    const R = r && r.comb ? r.comb.expected : null, div = DIV();
    if (r && r.p.smart) { const left = TRK && TRK.from && STATE.rarity === 'rare' ? r.p.smart.left(STATE) : R;
      // a typed price for the finished item settles it: go on while finishing adds more than it costs from here. An estimate never does
      if (lastResult && lastResult.V != null && left != null && !mineOn()) { const W = nowDiv(), gain = lastResult.V - W * div; return left < gain
        ? { cls: 'good', h: 'Keep going', p: `About ${money(left)} more to finish, new items included, and finishing adds about ${money(gain)} over selling it now.` }
        : { cls: 'bad', h: W < sellMinDiv() ? 'Stop and vendor it' : 'Stop and sell it as it is', p: `Finishing takes about ${money(left)} more, new items included, and adds ${gain > 0 ? 'only about ' + money(gain) : 'nothing'} over selling it now.` }; }
      return { cls: '', h: 'About ' + money(left) + ' more to finish', p: 'New items included, if this one goes wrong.' + (r.evNet != null && !(r.evNet > 0) && !mineOn() && !aiming() ? ' By estimate that is more than you would get back by selling it.' : '') }; }
    if (R == null) return { cls: 'bad', h: 'Stop here', p: 'No route finishes from here.' };
    const W = nowDiv(), has = TRK.log.length && W > 0 ? knownPrices().filter(k => k.ex >= W * div - 1e-6 && ENG.allSatisfied(STATE, k.targets))[0] : null;
    const nowTxt = has ? ` As it is now it should sell for about <b class="num">${money(W * div)}</b>, going by your price for ${has.t.map(t => esc(goalName(t).replace(/ \(T.*$/, ''))).join(' + ')}.` : '';
    if (aiming() && lastResult && lastResult.V == null) return { cls: '', h: 'About ' + money(R) + ' more to finish', p: 'New items included, if this one goes wrong.' };
    const j = r.evNet != null && !(r.evNet > 0) && lastResult.V == null ? estJudge(r, lastResult.S) : null;
    if (j && (j.sure || j.pays)) return { cls: 'good', h: 'Keep going', p: `It is a good item with fair odds: those decide it, not the price. About ${money(R)} more to spend. By the estimate that is about what it adds, so look at a listing first if you mean to sell it.${nowTxt}` };
    if (r.evNet != null) return r.evNet > 0
      ? { cls: 'good', h: 'Keep going', p: `Finishing still looks better than selling it now, with about ${money(R)} more to spend.${nowTxt}` }
      : (() => { const W0 = W; return W0 < sellMinDiv()
        ? { cls: 'bad', h: 'Stop and vendor it', p: `Carrying on is likely to lose money, and as it is the item is worth under the ${limTxt()} you set as worth selling.` }
        : { cls: 'bad', h: 'Stop and sell it as it is', p: `Carrying on is likely to lose money compared with selling now.${nowTxt}` }; })();
    return { cls: '', h: 'About ' + money(R) + ' more to finish', p: 'No value could be estimated for it, so this is the cost alone.' };
  }
  /** The unlucky case of the plan being followed: what finishing costs from here on a typical run, on one run in five and on one in twenty. The figures are
      the plan's own (combine): tries drawn from the simulation until one finishes, a replacement counted as another item like this one (a base bought for a goal: a white one, all the way). */
  function unluckyHtml(r) {
    const c = r && r.comb; if (!c || c.p50 == null) return '';
    const ref = c.p95 || c.p80 || c.p50, f = v => (v == null ? FAR : moneyLike(v, ref)), V = lastResult && lastResult.V, gain = V != null ? V - nowDiv() * DIV() : null, far = gain != null && !mineOn() && (c.p80 == null || c.p80 > gain);
    return `<div class="trk-odds" role="group" aria-label="What finishing can cost from here"><div><small>Typical</small><b class="num">${f(c.p50)}</b></div><div><small>Unlucky, 1 in 5</small><b class="num">${f(c.p80)}</b></div><div><small>Very unlucky, 1 in 20</small><b class="num">${f(c.p95)}</b></div></div><p class="note">Still to spend from here, replacements included.${far ? ` An unlucky run costs more than finishing adds (${money(Math.max(0, gain))}). This is worked out again after every step: stop when it says so.` : ''}</p>`;
  }
  /** A craft that is over stays summed up under its item (ended in high.js) until another comes in. */
  let ENDED = null; const endNow = () => (ENDED && !TRK && ENDED.text === $('#item-text').value ? ENDED : null), endOf = t => { ENDED = t.log.length ? Object.assign({}, t, { text: $('#item-text').value }) : null; };
  const endHtml = t => (t.log.length && window.craftLists ? window.craftLists.ended(t, mineOn() ? null : nowDiv() * DIV(), { esc, money, like: moneyLike, est: estTxt, pay: payWord }) : '');
  const spentSay = k => { const t = TRK ? k && TRK : endNow(), n = t ? t.log.length : 0; return n ? ` Spent ${money(t.spent)} in ${n} step${n > 1 ? 's' : ''}.` : ''; };   // the box over the game, once a craft is over
  function renderTrack() { trackDraw(); shelfPut(); }
  function trackDraw() {
    const box = $('#trk'), panel = $('#p-track'); if (!box || !panel) return;
    ROOT.classList.toggle('trk-on', !!(TRK && STATE));   // the plan being followed is the step on show: the same move is not drawn a second time under it (craft.css)
    // while you follow a plan step by step it sits above the plans, where you are looking; otherwise it stays below them
    const res = $('#p-results');
    if (res && res.parentNode === panel.parentNode) {
      if (TRK && STATE) { if (panel.nextElementSibling !== res) res.parentNode.insertBefore(panel, res); }
      else if (res.nextElementSibling !== panel) res.parentNode.insertBefore(panel, res.nextElementSibling);
    }
    if (!TRK && GOING && STATE) return;   // what landed stays up while the next step is worked out
    const over = STATE && endNow(); $('#trk-stop').hidden = !!over; if (over) { panel.hidden = false; $('#trk-sub').textContent = 'Over'; box.innerHTML = endHtml(over); return; }
    if (!TRK || !STATE) { panel.hidden = true; return; }
    panel.hidden = false;
    $('#trk-sub').textContent = TRK.log.length ? TRK.log.length + (TRK.log.length === 1 ? ' step' : ' steps') + ' · spent ' + money(TRK.spent) : 'Nothing spent yet';
    const CL = window.craftLists, log = TRK.log.length && CL ? '<h3 class="plan-t">Spent so far</h3>' + CL.steps(TRK.log, { esc, like: moneyLike }, 'Total so far') : '';
    if (TARGETS.length && ENG.allSatisfied(STATE, TARGETS)) { box.innerHTML = `<div class="trk-call good"><h3>Done: ${TARGETS.some(t => t.anyGood) ? 'the good mod landed' : niceT().length ? 'every must-have is on the item' : 'every target is on the item'}</h3>${niceLeft() || (roomOn(STATE) ? afterHtml([STATE], true) + nextBtn : '')}</div>${endHtml(TRK)}`; return; }
    if (TRK.busy) { box.innerHTML = '<p class="note" role="status">Planning again from the new item…</p>' + log; return; }
    if (lastResult && lastResult.startOver) { box.innerHTML = `<div class="trk-call bad"><h3>${againTxt()}</h3><p>${overTxt()}</p></div><div class="trk-form trk-pastebox"><b>Have the next one? Paste it here to carry on</b><textarea id="trk-paste" spellcheck="false" style="min-height:90px" aria-label="The next item" placeholder="Paste the item"></textarea><div class="row"><button class="btn small primary" type="button" id="trk-pasteapply">Use this item</button><span class="note" id="trk-pmsg" role="status"></span></div></div>` + log; return; }
    const r = trkRoute(); if (!r || !r.first) { box.innerHTML = '<p class="note">Press Plan crafts to get a next move.</p>' + log; return; }
    let nx = null; try { nx = ENG.nextStepDetail(STATE, r.first, TARGETS); } catch (e) { nx = null; }
    if (!nx) { box.innerHTML = '<p class="note">No next move from here.</p>' + log; return; }
    TRK.next = nx;
    const call = trkCall(r); if (r.A0 && r.A0.p > 0) $('#trk-sub').textContent += ' \u00b7 ' + pctf(r.A0.p) + ' to finish on this item';
    const kind = (ENG.OPS.get(nx.op) || {}).kind;
    const fl = ENG.omenFlags(nx.omens || []);
    let tbl = null; try { tbl = ENG.modPoolTable(STATE, { op: nx.op, omens: nx.omens }, TARGETS); } catch (e) { tbl = null; }
    const tf = new Set(TARGETS.flatMap(t => [...t.ids]));
    const famOpt = () => {
      if (!tbl || !tbl.fams) return '';
      const isT = f => f.tiers.some(t => tf.has(t.id));
      const row = f => { const t = f.tiers.slice().sort((a, b) => a.tier - b.tier)[0]; return `<option value="${esc(midTxt(t.txt).replace(/\n/g, ' / '))}">${esc(nameOf(f.fam, STATE.slug))}</option>`; };
      const nf = new Set(niceT().flatMap(t => [...t.ids])), isN = f => !isT(f) && f.tiers.some(t => nf.has(t.id)), T = tbl.fams.filter(isT), N = tbl.fams.filter(isN), O = tbl.fams.filter(f => !isT(f) && !isN(f));
      return (T.length ? `<optgroup label="Targets (a hit)">${T.map(row).join('')}</optgroup>` : '') + (N.length ? `<optgroup label="Nice to have">${N.map(row).join('')}</optgroup>` : '') + `<optgroup label="Other mods (a miss)">${O.map(row).join('')}</optgroup>`;
    };
    const remOpt = () => sideOpts(x => !x.fr && x.text);
    const adds = ['exalt', 'augment', 'regal', 'transmute'].includes(kind), chaos = kind === 'chaos', annul = kind === 'annul';
    const twoAdds = adds && fl.greaterExalt;
    let form = '';
    if (kind === 'rune') form = '<div class="trk-form"><b>Socketed it?</b><div class="row"><button class="btn small" type="button" id="trk-apply">Record this step</button></div></div>';
    // an essence or alloy always adds the same mod, so recording it takes one press
    if (ENG.isEssence(nx.op)) form = `<div class="trk-form"><b>Used it?</b>${kind === 'perfect_essence_or_alloy' ? `<label class="f">It removed<select id="trk-rem">${remOpt()}</select></label>` : ''}<label class="f">It added (fix the number to match the game)<input type="text" id="trk-line" value="${esc(midTxt((ENG.forcedMod(STATE, ENG.OPS.get(nx.op)) || {}).txt || '').replace(/\n/g, ' / '))}"></label><div class="row"><button class="btn small" type="button" id="trk-apply">Record this step</button></div></div>`;
    if (STATE.rarity === 'rare' && (adds || chaos || annul) && (!adds || (tbl && tbl.fams && tbl.fams.length))) {
      form = '<div class="trk-form"><b>What did it do?</b>';
      if (chaos || annul) form += `<label class="f">It removed<select id="trk-rem">${remOpt()}</select></label>`;
      if (adds || chaos) {
        form += `<div class="row"><button class="btn small" type="button" data-trkpick="hit">Hit a target</button><button class="btn small" type="button" data-trkpick="miss">Missed</button></div>`;
        form += `<label class="f">It added<select id="trk-add">${famOpt()}</select></label><label class="f">Exactly as it reads in game (fix the number)<input type="text" id="trk-line"></label>`;
        if (twoAdds) form += `<label class="f">Second mod (Omen of Greater Exaltation)<select id="trk-add2"><option value="">none</option>${famOpt()}</select></label><label class="f">Second mod as it reads<input type="text" id="trk-line2"></label>`;
      }
      form += '<div class="row"><button class="btn small" type="button" id="trk-apply">Record this step</button></div></div>';
    }
    // a reforge: the marked mod goes, a fractured one comes back
    if (kind === 'forgemark' || kind === 'forge_up') form = `<div class="trk-form"><b>What did the bench do?</b><label class="f">It replaced<select id="trk-rem">${remOpt()}</select></label><label class="f">It added, exactly as it reads in game<input type="text" id="trk-line"></label><div class="row"><button class="btn small" type="button" id="trk-apply">Record this step</button></div></div>`;
    // the easy way first: paste the item after the step and it is recorded at once; picking what happened is the fallback
    // (an essence or alloy stays one press, so its form stays open)
    if (form && !ENG.isEssence(nx.op) && kind !== 'rune') form = `<details class="trk-hand"><summary>Or record it by hand</summary>${form}</details>`;
    form = `<div class="trk-form trk-pastebox"><b>Done the step?</b><p class="note">Now ${copyTxt()}</p><textarea id="trk-paste" spellcheck="false" style="min-height:90px" aria-label="Item after this step" placeholder="Paste the item"></textarea><div class="row"><button class="btn small primary" type="button" id="trk-pasteapply">Use this item</button><span class="note" id="trk-pmsg" role="status"></span></div></div>` + form;
    const mv = theMove(r, nx);
    COST_REF = costRef(r); box.innerHTML = `<h3 class="plan-t">${call.cls === 'bad' ? 'If you carry on anyway' : 'Do this now'}</h3><ol class="moves">${moveHtml(mv, TRK.log.length + 1, nx, true)}</ol>${howMove(nx)}${whyMove(r, nx)}
      ${goalHtml(nx, !!mv.good)}
      <div class="trk-call ${call.cls}"><h3>${call.h}</h3><p>${call.p}${TRK.spent ? ` You have spent ${money(TRK.spent)} so far; that is gone either way, so it does not count in this call.` : ''}</p>${call.cls === 'bad' ? '' : unluckyHtml(r)}</div>${call.cls === 'bad' ? endHtml(Object.assign({}, TRK, { exp: 0 })) : ''}${form}${call.cls === 'bad' ? '' : log}`;
    if (nx.victimIdx != null && $('#trk-rem')) $('#trk-rem').value = String(nx.victimIdx);
    const sel = $('#trk-add'), line = $('#trk-line');
    if (sel && line) { line.value = sel.value; sel.onchange = () => { line.value = sel.value; }; }
    const sel2 = $('#trk-add2'), line2 = $('#trk-line2');
    if (sel2 && line2) sel2.onchange = () => { line2.value = sel2.value; };
  }
  const cleanLine = l => l.replace(/\s*\((fractured|desecrated|crafted)\)\s*/gi, ' ').replace(/\s+\u2014.*$/, '').trim();
  /** Mark one line of the item text as the essence or alloy mod, and only that one (null = none). keep: beside the one marked already (Astrid's Creativity). */
  function tagCrafted(text, modText, keep) {
    const L = String(text || '').split('\n').map(l => (keep ? l : /^\{/.test(l.trim()) ? l.replace(/Crafted /i, '') : l.replace(/\s*\(crafted\)/gi, '')));
    if (modText) { const k = L.findIndex(l => cleanLine(l) === modText); if (k >= 0) L[k] = L[k].replace(/\s+$/, '') + ' (crafted)'; }
    return L.join('\n');
  }
  /** The same by mod: a hybrid or a merged line cannot be marked by one line, so the text is split into its mods first. */
  function markEss(text, info, m, keep) {
    const i = m ? info.mods.findIndex(x => x.m === m) : -1, x = info.mods[i];
    return x && ((x.parts || []).length > 1 || x.merged || info.mods.some(y => y !== x && y.merged && (y.raw || []).some(l => (x.raw || []).includes(l)))) ? ENG.blockText(tagCrafted(text, null), info, null, keep ? info.mods.map((y, k) => (y.cr || k === i ? k : -1)) : i) : tagCrafted(text, x ? x.text : null, keep);
  }
  /** A pasted item right after an essence step: mark that mod when the copied text does not. */
  function tagUsed(text) {
    const op = (TRK.next || {}).op, two = !!(STATE && STATE.xc); if (!ENG.isEssence(op) || (!two && /crafted/i.test(text))) return text;
    const f = forcedAll(op).map(m => m.id), I = ENG.parseItem(text), x = f.length && I.mods.find(y => y.m && f.includes(y.m.id));
    return x && !x.cr ? markEss(text, I, x.m, two) : text;
  }
  function trkPick(kind) {
    const sel = $('#trk-add'); if (!sel) return;
    const g = [...sel.querySelectorAll('optgroup')].find(x => (kind === 'hit' ? /^Targets/ : /^Other/).test(x.label));
    if (g && g.querySelector('option')) { sel.value = g.querySelector('option').value; sel.dispatchEvent(new Event('change')); sel.focus(); }
  }
  /** The item pasted in the step-by-step card: recorded when it reads as an item, otherwise a hint. */
  /** Is this the item the plan is for? Its base and level never change, and a rare keeps its name. */
  const trkSame = text => sameItem(INFO, ENG.parseItem(text));
  function sameItem(a, b) {
    const rare = a && a.rarity === 'rare' && b && b.rarity === 'rare';
    const rank = i => ['normal', 'magic', 'rare'].indexOf(i.rarity);   // nothing turns a rare white or magic again: that is another drop of the same base
    return !!(a && b && b.base && a.base && b.base.n === a.base.n && b.ilvl === a.ilvl && rank(b) >= rank(a) && (!rare || b.name === a.name));
  }
  /** A base bought for the goal on show (the Buy card): the same base, white, or magic or fractured with a wanted mod on it, at a level its mods can roll. */
  function boughtFor(t) {
    const on = goalOn() && BUY && !BUY.busy; if (!(on || (S.copy && S.copy.from > 0 && !TRK && S.goal === 'exact')) || !aiming()) return false; const b = ENG.parseItem(t); if (!b.base || b.base.n !== STATE.base.n || b.slug !== STATE.slug || b.corrupted) return false;
    const fl = ENG.familyList(b.slug, b.ilvl || 0); if (S.targets.some(x => { const f = fl.find(y => y.fam === x.fam); return !f || !f.tiers.some(y => y.tier <= x.maxTier); })) return false;
    if (b.rarity === 'normal') { delete S.copy.from; return true; }
    const L = b.rarity === 'magic' ? b.mods : b.rarity === 'rare' ? b.mods.filter(x => x.fr) : []; if (!L.some(y => y.m && TARGETS.some(x => x.ids.has(y.m.id)))) return false;
    if (on) S.copy.from = BUY.full || (BUY.p > 0 ? BUY.cost / BUY.p : 0); S.copy.fromSig = tierSig(S.targets); return true;
  }
  /** Mods you picked yourself stay the goal when the same item comes back after a step; anything else starts from any good mod. */
  const keepGoal = t => { if (boughtFor(t)) return true; if (!STATE || !trkSame(t)) { S.use = ''; if (S.reveal) S.reveal.boss = S.reveal.mark = null; } if (IS_EX || S.goal !== 'exact' || !STATE || !trkSame(t)) { S.goal = 'any'; S.copy = AIM = null; } };
  /** Nothing has been used on it since: the same lines, whichever way it was copied. */
  function trkUnchanged(text) {
    const n = t => t.split(/\r?\n/).filter(l => !/^\s*(\{|-+\s*$|$)/.test(l)).map(l => l.replace(/\([\d.]+-[\d.]+\)|\s*\(crafted\)/g, '').trim()).join('\n');
    const cur = $('#item-text').value, locked = t => ENG.parseItem(t).mods.filter(x => x.fr).map(x => x.m && x.m.id).join();   // a Fracturing Orb changes no line, only the mark on one
    return n(text) === n(cur) && locked(text) === locked(cur);
  }
  /** The adaptive plan gave up on the last item: another one of its kind carries the same craft on, and its price goes on the bill. */
  function trkNext(text) {
    if (!TRK || !TRK.from || !lastResult || !lastResult.startOver) return false; const b = ENG.parseItem(text); if (!b.slug || !INFO || b.slug !== INFO.slug || b.corrupted || b.rarity === 'unique' || trkSame(text)) return false;
    TRK.next = { op: 'New item', omens: [], cost: TRK.from.redo }; return true;
  }
  const NO_CHANGE = 'Nothing has changed on it yet. Use the step above on it, then copy it again.';
  /** How the next step comes up. __crWatch: the Windows app is reading what is copied in the game (local/app.js). */
  const copyTxt = () => `copy the item in the game again (Ctrl+Alt+C)${ROOT.__crWatch ? '' : ' and paste it on this page'}: the next step shows by itself.`;
  function trkPasted() {
    const ta = $('#trk-paste'), msg = $('#trk-pmsg'), t = ((ta && ta.value) || '').trim();
    if (!t) return;
    if (!/Rarity\s*:|Item Class\s*:/i.test(t)) { if (msg) msg.textContent = 'That does not look like an item: hover it in the game and press Ctrl+Alt+C.'; return; }
    if (STATE && !trkSame(t) && !trkNext(t)) { if (msg) msg.textContent = 'That is a different item. Paste the one you are crafting, or press Stop to leave this plan.'; return; }
    if (STATE && trkUnchanged(t)) { if (msg) msg.textContent = NO_CHANGE; return; }
    trkCommit(tagUsed(t) + '\n', 'pasted the item');
  }
  /** Begin to follow a plan. old: the record it carries on, when a good mod landed and there is a next one to go for. */
  function startTrack(r, old) {
    MOVES.delete(itemKey(INFO));   // the record counts its hits itself
    TRK = { id: Date.now().toString(36), exp: r.comb ? r.comb.expected : null, start: nowDiv() * DIV(), name: r.title || r.name, from: r.p.smart ? { smart: r.p.smart, ceil: lastResult && lastResult.ceil, state: STATE, text: HELD, redo: fallEx() ? 0 : nowDiv() * DIV(), bother: r.p.smart.bother, open: r.p.opener ? r.p.opener + '|' + (r.p.to || 0) : null } : null, spent: 0, log: [], busy: false, orig: { t: likeThis() }, targets: r.targets || Object.assign(TARGETS.slice(), { nice: niceT() }) };
    if (old) Object.assign(TRK, { id: old.id, start: old.start, spent: old.spent, log: old.log, auto: old.auto, exp: old.exp == null || TRK.exp == null ? null : old.exp + TRK.exp });
    if (r.targets) TARGETS = r.targets;
    renderTrack(); renderTriage();
  }
  function seeTrack(top) { const p = $('#p-track'), b = p.getBoundingClientRect(); if (!p.hidden && (top || b.top < 0 || b.top > window.innerHeight * 0.6)) try { p.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) { /* ignore */ } }
  // ---------- crafts under way: each followed craft is kept with its item, so nothing has to be started, stopped or finished first (1 Jan 2027) ----------
  // Any other item gets its full answer; a copy of a crafted one, also after the app was closed, goes on with its own craft. Saved as plain data: a goal's ids are a Set, and the item an adaptive plan began with is kept as its text.
  const SHELF_N = 8, SHELF_MS = 3 * DAY; let BACK = null;   // BACK: the craft to return to once another drop has its answer
  const shelf = () => (S.shelf = (Array.isArray(S.shelf) ? S.shelf : []).filter(e => e && e.trk && e.lg === BUNDLE.prices.league && Date.now() - e.at < SHELF_MS));
  const shelfDrop = id => { S.shelf = shelf().filter(e => e.trk.id !== id); persist(); };
  const packT = L => L && { L: L.map(t => Object.assign({}, t, { ids: [...t.ids] })), nice: (L.nice || []).map(t => Object.assign({}, t, { ids: [...t.ids] })) };
  const openT = o => { const f = L => L.map(t => Object.assign({}, t, { ids: new Set(t.ids) })), T = f(o.L); T.nice = f(o.nice); return T; };
  function shelfPut() {
    if (!TRK || !STATE || TRK.busy || IS_EX || !TRK.targets) return; const nx = TRK.next, f = TRK.from;
    const e = { at: Date.now(), lg: BUNDLE.prices.league, text: HELD, goal: S.goal, targets: S.targets, copy: S.copy, use: S.use, reveal: S.reveal, val: $('#e-value').value, cur: $('#e-cur').value, next: nx ? { op: nx.op, omens: nx.omens } : null,
      trk: Object.assign({}, TRK, { next: null, targets: packT(TRK.targets), from: f ? Object.assign({}, f, { state: null, smart: null }) : null }) };
    S.shelf = [JSON.parse(JSON.stringify(e))].concat(shelf().filter(x => x.trk.id !== TRK.id)).slice(0, SHELF_N); persist();
  }
  /** The craft this copy belongs to. A rare goes by its name; a white or magic one has none, so it is the same copy or what the next step makes of it. */
  function shelfFor(text) {
    const b = ENG.parseItem(text); if (!b || !b.slug || b.corrupted || !ENG.G[b.slug].loaded) return null; const sb = ENG.stateFromInfo(b), rare = b.rarity === 'rare';
    return shelf().find(e => { const a = ENG.parseItem(e.text); return sameItem(a, b) && ((rare && a.rarity === 'rare') || e.text.trim() === text.trim() || (e.next && ENG.stepFits(ENG.stateFromInfo(a), sb, e.next))); }) || null;
  }
  /** Put a craft back on the page as it was left. False when another item came in meanwhile. */
  async function takeUp(e) {
    BACK = null; e = JSON.parse(JSON.stringify(e)); const k = Object.assign(e.trk, { targets: openT(e.trk.targets), busy: true });
    $('#item-text').value = e.text; IS_EX = AUTO_FILL = false; S.goal = e.goal; S.targets = e.targets || []; S.copy = e.copy || null; S.use = e.use || ''; S.reveal = e.reveal || S.reveal; S.autoTargets = false; S.autoSig = ''; $('#e-value').value = e.val || ''; $('#e-cur').value = e.cur || '';
    dropIdeas(); if (k.from) { const st = ENG.stateFromInfo(ENG.parseItem(k.from.text)); if (st) k.from.state = st; else k.from = null; }
    k.back = e.at < (window.APP_RUN || 0) || k.back === 'app' ? 'app' : 'drop';   // went on after the app was closed, or after another item (local/seen.js)
    TRK = k; renderTrack(); await refreshAll(false); if (TRK !== k) return false; k.busy = false; if (!STATE) { TRK = null; renderTrack(); return false; }
    TARGETS = k.targets; if (!ENG.allSatisfied(STATE, TARGETS)) await runPlan(); if (TRK !== k) return false;
    renderTrack(); renderTriage(); if (TARGETS.some(t => t.anyGood) && ENG.allSatisfied(STATE, TARGETS)) await trkOn(); return true;
  }
  /** The page and the box over the game both say to take the plan's next step. */
  const planLeads = () => !!(PLAN_TOP && PLAN_TOP.first && /^(craft|maybe|aim|mine|blank|item)$/.test(callNow()));
  /** With no plan followed yet: is this the item on show, after the step it was told to take? */
  function stepDone(text) {
    if (IS_EX || !STATE || planBusy() || !planLeads() || !trkSame(text) || trkUnchanged(text)) return false;
    let nx = null; try { nx = ENG.nextStepDetail(STATE, PLAN_TOP.first, PLAN_TOP.targets || TARGETS); } catch (e) { /* no step */ } return !!nx && stepFits(text, nx);
  }
  /** What changed on it has to be what the step does (stepFits in craft_engine.js), so another drop that looks like it is still a new item. */
  function stepFits(text, nx) { const b = ENG.parseItem(text), sb = !b.corrupted && ENG.stateFromInfo(b); return !!sb && ENG.stepFits(STATE, sb, nx); }
  /** Does this copy belong in Step by step? Nothing has to be pressed first: the copy after the first step starts the record (TRK.auto). A white or magic item
      has no name of its own, so there the change has to fit. */
  const follows = text => (!TRK || !STATE ? stepDone(text) : trkSame(text) ? !TRK.auto || TRK.busy || !TRK.next || (STATE.rarity === 'rare' && /^Rarity:\s*Rare/mi.test(text)) || trkUnchanged(text) || stepFits(text, TRK.next) : trkNext(text));
  /** A good mod landed. The item is judged afresh, and while a plan still leads the same record goes on to its next step; else the headline says what to do. */
  let GOING = false;
  async function trkOn() {
    const old = TRK, text = $('#item-text').value; GOING = true; S.goal = 'any'; S.copy = null; TRK = null; AUTO_FILL = PLAN_FIRST = true; renderTrack();
    try {
      try { await refreshAll(false); } finally { PLAN_FIRST = false; } persist();
      if (!(await answered(text)) || TRK || !STATE) return;
      GOING = false; if (planLeads()) startTrack(PLAN_TOP, old); else { shelfDrop(old.id); endOf(old); }
    } finally { GOING = false; if (!TRK) renderTrack(); }
  }
  async function trkCommit(newText, what) {
    const nx = TRK.next || {};
    const extra = STATE ? ENG.missingTargets(STATE, niceT()) : [], before = STATE ? ENG.missingTargets(STATE, TARGETS) : [];   // the goals themselves: the list can change once the item does
    TRK.spent += nx.cost || 0;
    if (/ied the item$|^pasted the item$/.test(what || '')) learnFrom($('#item-text').value, newText, nx.op && nx.k !== 'free' && !(nx.marks || []).length ? { op: nx.op, omens: nx.omens } : null, nx);   // a real copy, not lines picked by hand
    const bone = (ENG.OPS.get(nx.op) || {}).kind === 'desecration_bone' && ENG.parseItem(newText).mods.some(x => !x.m);   // its mod is still hidden: neither a hit nor a miss yet
    const said = !bone && nx.hit > 0.005 && nx.hit < 0.995 && !IS_EX && before.length ? nx.hit : null;
    TRK.log.push({ op: nx.op || 'Step', omens: nx.omens || [], cost: nx.cost, what });
    // the copied item does not say which bone or lich omen its hidden mod came from, and the odds of the reveal rest on both
    if ((ENG.OPS.get(nx.op) || {}).kind === 'desecration_bone') S.reveal = Object.assign({}, S.reveal, { bone: nx.op, mark: !!STATE && ENG.markIdx(STATE) >= 0, boss: Object.keys(PoE2Craft.BOSS_OMEN).find(k => nx.omens.includes(PoE2Craft.BOSS_OMEN[k])) || null });
    TRK.busy = true; renderTrack();
    if ((nx.omens || []).includes(PoE2Craft.CAT_OMEN)) newText = newText.replace(/^Quality \([^)]*\):.*\n?/m, '');   // that omen uses the quality up
    $('#item-text').value = newText; persist();
    await refreshAll(false);
    if (!TRK) return;   // stopped or cleared while it was reading
    TRK.busy = false; if (TRK.targets && STATE) TARGETS = TRK.targets;   // the goal this craft started with, not one worked out again from the new item
    if (STATE) { const landed = before.filter(t => ENG.targetSatisfied(STATE, t)); if (said != null) { hitAdd(said, landed.length, nx.op); renderTriage(); } const last = TRK.log[TRK.log.length - 1]; if (last && !(bone && !landed.length)) last.what += last.op === 'New item' || last.op === ENG.ASTRID || (!landed.length && (nx.k === 'over' || nx.op === ENG.ABYSS)) ? '' : !landed.length && nx.fluxTo && STATE.mods.some(y => nx.fluxTo.ids.has(y.m.id)) ? `: a resistance ${nx.fluxTo.op} can turn` : last.op === 'Fracturing Orb' ? (x => (x ? `: locked ${rangeTxt(x.m.txt)}` : ''))(STATE.mods.find(y => y.fr)) : landed.length ? (landed.every(t => t.anyGood) ? ' — hit a good mod' : ' — hit: ' + landed.map(goalName).join(', ')) : (N => (N.length ? ' — nice to have: ' + N.map(goalName).join(', ') : ' — miss'))(extra.filter(t => ENG.targetSatisfied(STATE, t))); }
    if (STATE && TARGETS.length && !ENG.allSatisfied(STATE, TARGETS)) await runPlan();
    renderTrack(); renderTriage();   // also when planning stopped early, or the card would stay on "Planning again"
    craftNote(); if (TRK && !TRK.busy && STATE && TARGETS.some(t => t.anyGood) && ENG.allSatisfied(STATE, TARGETS)) await trkOn();
  }
  function trkApply() {
    let text = $('#item-text').value.replace(/\s+$/, '');
    const parts = [], essence = ENG.isEssence((TRK.next || {}).op);
    const rs = $('#trk-rem'); let split = false;
    if (rs) {
      const x = (INFO.mods || [])[+rs.value];
      if (x) {
        text = ENG.blockText(text, INFO, +rs.value); parts.push('removed ' + x.text); split = true;
      }
    }
    for (const id of ['#trk-line', '#trk-line2']) {
      const el = $(id); const v = el ? el.value.trim() : '';
      if (v) { if (!split) { text = ENG.blockText(text, INFO, null); split = true; } text += '\n{ Modifier }\n' + v.split(' / ').join('\n') + (essence ? ' (crafted)' : /^forge/.test((ENG.OPS.get((TRK.next || {}).op) || {}).kind || '') ? ' (fractured)' : ''); parts.push('added ' + v); }
    }
    if ((TRK.next || {}).op === ENG.ASTRID) { text = text.replace(/\n-{4,}\n(?![\s\S]*\n-{4,}\n)/, '\n--------\nCan have 1 additional Crafted Modifier (rune)\n--------\n'); parts.push('socketed it'); }
    if (!parts.length) return;
    if (essence) text = text.replace(/^Rarity:\s*Magic/mi, 'Rarity: Rare');
    trkCommit(text + '\n', parts.join(', '));
  }


  // ---------- triage: sell, craft or vendor. Judged on profit alone, never on what a character of yours could wear ----------
  /** Smallest value (div) worth listing for sale; below it the advice is to vendor. Set under Money, 1 chaos if blank. */
  /** With "Vendor anything under 1 div" on, an estimate has to clear that by its low end, the figure that is shown, before a craft is worth naming.
      An item that may or may not clear it is not called junk: overLim says so, and the answer is to check its price. */
  const strict = () => sellMinDiv() >= 1, lowClears = ex => !strict() || ex / VAL.span >= sellMinDiv() * DIV();
  const overLim = (w, est) => est && strict() && w >= sellMinDiv() && !lowClears(w * DIV());
  const sellWord = w => (w < sellMinDiv() ? 'Vendor it' : overLim(w, isEst()) ? 'Check its price' : 'Sell it as it is');
  const limTxt = () => (sellMinDiv() === 1 ? '1 div' : divTxt(sellMinDiv()).replace(/\.0(?= )/, ''));
  function sellMinDiv() { const v = divIn('#e-sellmin'); return v == null || !(v >= 0) ? 1 / CPD() : v; }
  const goodHtml = kind => { const W = (DEM && DEM.worn) || {}, n = (W.n || {})[kind]; return `<li><b>Good mods:</b> ${n ? `judged from guides and ${n} rare items worn by top players: ${W.cur >= W.builds ? `${W.builds} builds, all from this league` : `${W.cur} builds from this league, which count the most, and ${W.builds - W.cur} from last league`}. Updated ${dayTxt(Date.parse(W.at))}.` : 'judged from guides only. Too few top players wear a rare one to check against.'}</li>`; };
  /** What the verdict rests on, in plain words: where the odds and the price come from. */
  function sureHtml() {
    if (!STATE || STATE.rarity === 'unique' || !ENG.G[STATE.slug].loaded) return '';
    const kind = DEM.kind(STATE.slug), n = mine(30 * DAY).filter(b => DEM.kind(b.s) === kind).length, w = ENG.weightBasis(STATE.slug, ENG.wantSet(TARGETS));
    const odds = { own: '<b>Odds:</b> solid. Simulated with Craft of Exile\'s roll weights for this item type.', similar: '<b>Odds:</b> fair. Craft of Exile has no weights for this item type, so similar ones stand in.', part: '<b>Odds:</b> fair. One of these mods has no published weight, so it is a guess.', guess: '<b>Odds:</b> weak. There are no published weights for this item type.' }[w];
    const price = divIn('#e-value') != null ? '<b>Sale price:</b> yours.' : n >= 4 ? `<b>Sale price:</b> fair. An estimate corrected by ${n} prices you gave for items like it.` : `<b>Sale price:</b> weak. A rough estimate${n ? `, with only ${n} price${n === 1 ? '' : 's'} from you to correct it` : ', with no real prices to correct it'}. Check one on trade before spending much.`;
    return `<ul class="sure note"><li>${odds}</li><li>${price}</li><li><b>Misses:</b> counted as worth no more than the item is now.</li>${goodHtml(kind)}${recordHtml()}</ul>`;
  }
  /** How the odds and estimates have done so far, from the steps recorded and the prices given in this browser. The odds' words are in record.js. */
  function recordHtml() {
    const E = mine(30 * DAY).filter(b => b.est > 0).map(b => Math.max(b.d / b.est, b.est / b.d)).sort((a, b) => a - b), m = E[Math.floor(E.length / 2)];
    return `${window.craftRecord ? window.craftRecord(S.hits || [], PoE2Craft.RULES) : ''}<li><b>Track record, prices:</b> ${E.length ? `off by ${m < 1.05 ? 'almost nothing' : m.toFixed(1) + '\u00d7'} in the middle case, over ${E.length} price${E.length === 1 ? '' : 's'} you gave.` : 'none yet. Log what an item sold for.'}</li>${LEARN() ? LEARN().line(S, ENG) : ''}`;
  }
  /** What to do with the item now, in one word. The page's headline and the box over the game both word this one, so they cannot disagree.
      worth: in divines, null when the item has no price. */
  function worthNow() {
    const typed = divIn('#e-cur'), uniq = INFO.rarity === 'unique', u = uniq && UNIQ && UNIQ.find(x => String(x.name).toLowerCase() === String(INFO.name || '').toLowerCase());
    return typed != null ? typed : uniq ? (u && u.div != null ? u.div : null) : STATE.rarity === 'rare' ? nowDiv() : null;
  }
  function callNow() {
    if (!INFO || !INFO.slug || !STATE) return '';
    const uniq = INFO.rarity === 'unique', w = worthNow(), sell = w != null && w >= sellMinDiv(), chk = sell && !uniq && overLim(w, isEst());
    if (INFO.corrupted && STATE.mods.some(ENG.isUnrevealed)) return 'reveal';
    if (INFO.corrupted) { const c = corNow(); if (c && c.yes) return 'sacrifice'; }
    if (noCraft()) return w == null ? (uniq ? 'look' : 'vendor') : chk ? 'check' : sell ? 'sell' : 'vendor';
    if (PLAN_WAIT || (TRK && TRK.busy)) return 'wait';
    if (TRK) return TARGETS.length && ENG.allSatisfied(STATE, TARGETS) ? 'done' : 'track';
    if (mineOn() && STATE.rarity === 'rare') return 'mine';
    if (RR_PAYS) return 'reroll';
    if (aiming() && divIn('#e-value') == null) return ENG.allSatisfied(STATE, TARGETS) && STATE.rarity === 'rare' ? 'done' : PLAN_VERDICT === 'white' && fallEx() ? 'white' : 'aim';
    if (PLAN_VERDICT === 'craft' || PLAN_VERDICT === 'maybe') return PLAN_VERDICT;
    if (chk) return 'check';
    if (sell) return RR_FILL ? 'fill' : 'sell';
    if (w != null) return 'vendor';
    const b = blank(STATE, baseNow());   // white or magic: no price of its own
    return b ? 'vendor' : b === '' ? (strict() ? 'vendor' : 'blank') : PLAN_VERDICT && PLAN_VERDICT !== 'cheap' ? 'vendor' : 'item';
  }
  function renderTriage() {
    renderVers(); const v = $('#triage'); if (!v) return;
    if (!INFO || !INFO.slug || !STATE) { v.innerHTML = ''; renderFinish(); return; }
    const uniq = INFO.rarity === 'unique';
    if (uniq && !UNIQ) API.data('uniq_prices').then(r => { UNIQ = Array.isArray(r) ? r : []; renderTriage(); }, () => { UNIQ = []; });
    const typed = divIn('#e-cur'), worth = worthNow(), call = callNow();
    const wTxt = worth == null ? '' : typed != null || uniq ? 'about ' + divTxt(worth) : estTxt(worth * DIV()), how = typed != null ? '' : uniq ? ' on poe.ninja' : ' (estimate)';
    const like = likeThis();
    const priceRow = `<div class="row price-row">${like.length ? `<a class="btn small" target="_blank" rel="noopener" href="${tradeUrl(like)}">Similar ones</a>` : ''}${INFO.rarity === 'rare' ? '<button class="btn small quiet" type="button" data-ask="now">Sold it, or saw a price?</button>' : ''}</div>${askHtml('now')}`;
    const bn = baseNow(), flag = bn ? baseFlag(bn) : '';
    let head;
    if (call === 'reveal') head = '<div class="tri-head"><h3>Reveal its hidden mods</h3><p>Take it to the Well of Souls, pick the best of each three, then copy it again.</p></div>';
    else if (noCraft()) {
      const y = call === 'sacrifice' && corNow().yes;
      head = y ? `<div class="tri-head good"><h3>Use ${esc(y.op)}, then sell it</h3><p>It makes the enchantment ${esc(y.to)}${y.n > 1 ? ', or the other one better' : ''}, for ${y.cost == null ? 'a price not listed' : `<span class="num">${money(y.cost)}</span>`}. ${y.k ? `<span class="num">${pctf(y.lose)}</span> to lose a good mod.` : 'It takes a random mod, and none of them is a good one.'}</p></div>`
        : call === 'look' ? `<div class="tri-head"><h3>Look up its price</h3><p>It cannot be crafted, and there is no price for it on poe.ninja.</p>${priceRow}</div>`
        : call === 'check' ? `<div class="tri-head warn"><h3>Check its price</h3><p>It cannot be crafted. It is worth <span class="num">${wTxt}</span>${how}, and it could be over ${limTxt()}.</p></div>`
        : call === 'sell' ? `<div class="tri-head good"><h3>Sell it</h3><p>It cannot be crafted, but it is worth <span class="num">${wTxt}</span>${how}.</p></div>`
        : `<div class="tri-head bad"><h3>Vendor it</h3><p>${worth == null ? 'It cannot be crafted, and it has too few mods to sell.' : `It cannot be crafted, and it is worth under ${limTxt()}.`}</p></div>`;
    } else if (call === 'wait') {
      head = `<div class="tri-head"><h3>Working out what to do with it…</h3>${worth == null ? '' : `<p>It is worth <span class="num">${wTxt}</span> as it is${how}.</p>`}</div>`;
    } else if (call === 'done') {
      head = `<div class="tri-head good"><h3>Done: it has ${niceT().length ? 'every must-have' : 'what you were after'}</h3></div>`;
    } else if (call === 'track') {
      const r = trkRoute(), c = r && trkCall(r), over = lastResult && lastResult.startOver, stop = over || !r || !r.first || c.cls === 'bad';
      head = `<div class="tri-head ${stop ? 'bad' : 'good'}"><h3>${over ? againTxt() : c && (stop || (c.cls === 'good' && TRK.log.length)) ? c.h : stop ? 'Stop here' : TRK.log.length ? 'Keep going' : 'Craft it, one step at a time'}</h3>${stop ? '' : `<p>Craft, step ${TRK.log.length + 1}.</p>`}</div>`;
    } else if (call === 'white') {
      head = '<div class="tri-head warn"><h3>Start from a white base</h3></div>';
    } else if (call === 'aim') {
      const n = TARGETS.length, k = n - ENG.missingTargets(STATE, TARGETS).length, ok = PLAN_VERDICT === 'aim' || (S.copy.made && !PLAN_VERDICT && !lastResult);
      head = `<div class="tri-head${ok ? ' good' : ' warn'}"><h3>${ok ? S.copy.on ? 'How to get there' : 'How to make it' : neverWhy() ? 'This item cannot become that' : 'Possible, but too unlikely to aim for'}</h3>${ok ? !n ? '<p>Add the mods it should have.</p>' : k ? `<p>It has ${k} of the ${n} ${niceT().length ? 'must-haves' : 'mods'} already.</p>` : '' : `<p>${neverWhy() || 'Nothing forbids it, so one can drop or be for sale. But no craft tried here finished, so there is no cost to give.'}</p>`}</div>`;
    } else if (call === 'mine') {
      head = `<div class="tri-head"><h3>Improve it for yourself</h3></div>`;
    } else if (call === 'reroll' && RR_PAYS.over) {
      head = `<div class="tri-head ${RR_PAYS.firm ? 'good' : 'warn'}"><h3>${RR_PAYS.firm ? 'Craft it' : RR_PAYS.word}: use ${RR_PAYS.name} once</h3><p><span class="num">${pctf(RR_PAYS.p)}</span> to hit for <span class="num">${money(RR_PAYS.cost)}</span>. It earns more than the full plan.</p></div>`;
    } else if (call === 'craft') {
      head = `<div class="tri-head ${bn && bn.low ? 'warn' : 'good'}"><h3>${bn && bn.low ? 'Craft it to sell, but the base is weak' : 'Craft it to sell'}</h3></div>`;
    } else if (call === 'maybe') {
      head = `<div class="tri-head warn"><h3>${PLAN_WORD || 'Maybe craft it'}</h3><p>${worth == null ? '' : `It is worth <span class="num">${wTxt}</span> as it is${how}.`}</p></div>`;
    } else if (call === 'reroll') {
      head = `<div class="tri-head ${RR_PAYS.firm ? 'good' : 'warn'}"><h3>${RR_PAYS.firm ? 'Reroll it once, then sell it' : RR_PAYS.word + ': one reroll'}</h3><p>${RR_PAYS.name}, <span class="num">${pctf(RR_PAYS.p)}</span> to hit for <span class="num">${money(RR_PAYS.cost)}</span>. No full crafting plan pays.</p></div>`;
    } else if (call === 'fill') {
      head = `<div class="tri-head good"><h3>Fill the free ${RR_FILL.slot}, then sell it</h3><p>${RR_FILL.name}, <span class="num">${money(RR_FILL.cost)}</span>. It is worth <span class="num">${wTxt}</span> as it is${how}.</p></div>`;
    } else if (worth == null) {
      const vd = call === 'vendor';
      head = `<div class="tri-head${vd ? ' bad' : ''}"><h3>${vd ? 'Vendor it' : call === 'item' ? 'An item to craft on' : 'A blank to craft on'}</h3></div>`;
    } else if (call === 'check') {
      head = `<div class="tri-head warn"><h3>Check its price</h3><p>It is worth <span class="num">${wTxt}</span> as it is${how}, and it could be over ${limTxt()}.</p></div>`;
    } else if (call === 'sell') {
      head = `<div class="tri-head good"><h3>Sell it</h3><p>It is worth <span class="num">${wTxt}</span> as it is${how}.${PLAN_VERDICT ? '' : ' Plan crafts to see if crafting first pays more.'}</p></div>`;
    } else {
      head = `<div class="tri-head bad"><h3>Vendor it</h3><p>It is worth under ${limTxt()}${how}.</p></div>`;
    }
    const steps = `<div class="tri-steps"><b>1 · Worth</b><span class="${worth != null ? 'ok' : 'no'}">${worth != null ? wTxt + how : 'no price'}</span><b>2 · Craft?</b><span class="${PLAN_VERDICT ? 'ok' : 'no'}">${PLAN_VERDICT === 'craft' ? 'The planner says craft it' : PLAN_VERDICT === 'sell' ? 'The planner says sell as it is' : PLAN_VERDICT === 'vendor' ? 'Not worth crafting or selling' : PLAN_VERDICT === 'nocraft' ? 'Crafting loses money' : PLAN_VERDICT === 'maybe' ? 'It could go either way' : PLAN_WAIT ? 'Planning…' : /^(cheap|mine|aim)$/.test(PLAN_VERDICT) ? 'Planned' : 'Not planned yet'}</span></div>`;
    const goal = call === 'aim' || call === 'white'; if (STATE.rarity === 'rare' && !INFO.corrupted && !goal) head += useHtml();
    if (!goal && !/price-row/.test(head)) head += priceRow;   // a price can be given, or changed, whatever the verdict
    v.innerHTML = head + (flag && !mineOn() ? `<div class="warnbox b-flag">${flag}</div>` : ''); renderFinish();
    $('#tri-detail').innerHTML = steps + sureHtml();
  }
  // ---------- comps ----------
  function findPrice(text) {
    const lines = text.split(/\r?\n/);
    const re = /(\d+(?:[.,]\d+)?)\s*(divines?|div|exalted(?:\s+orbs?)?|exalts?|ex|chaos(?:\s+orbs?)?|c)\b/i;
    for (const l of lines) {
      const t = l.trim();
      if (/^(Price:|Note:\s*~|~price|~b\/o|Listed)/i.test(t) || /^\d+(?:[.,]\d+)?\s*[a-z ]{1,16}$/i.test(t)) {
        const m = re.exec(t); if (m) return toDiv(parseFloat(m[1].replace(',', '.')), m[2]);
      }
    }
    return null;
  }
  function toDiv(v, unit) {
    unit = unit.toLowerCase();
    if (unit.startsWith('div')) return v;
    if (unit.startsWith('ex')) return v / DIV() * 1;
    if (unit === 'c' || unit.startsWith('chaos')) return v / CPD();
    return v;
  }
  function parseComps(text) {
    const rows = []; const lines = text.split(/\r?\n/); const chunks = []; let cur = null;
    for (const l of lines) { if (/^\s*Item Class:/i.test(l)) { cur = [l]; chunks.push(cur); } else if (cur) cur.push(l); }
    if (chunks.length) {
      for (const c of chunks) {
        const body = c.join('\n'); const price = findPrice(body);
        const info = ENG.parseItem(body); const st = info.slug ? ENG.stateFromInfo(info) : null;
        rows.push({ price, info, st, label: info.base ? info.base.n : 'item' });
      }
    } else {
      for (const l of lines) { const p = findPrice(l.trim().match(/^\d/) ? l : 'Price: ' + l); if (p != null) rows.push({ price: p, info: null, st: null, label: l.trim() }); }
    }
    return rows;
  }
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const quant = (a, q) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  function renderComps() {
    const v = $('#comps-view'); const text = $('#comps-text').value.trim();
    if (!text) { v.innerHTML = ''; return; }
    if (!STATE) { v.innerHTML = '<div class="warnbox">Paste an item first so the comps can be matched against it.</div>'; return; }
    const rows = parseComps(text).filter(r => r.price != null);
    if (!rows.length) { v.innerHTML = '<div class="warnbox">No prices found. Add a line such as "Price: 12 divine" under each item.</div>'; return; }
    const curMods = STATE.mods.filter(x => x.m && !x.de);
    const meets = r => r.st && r.st.slug === STATE.slug && TARGETS.length && ENG.allSatisfied(r.st, TARGETS);
    const like = r => r.st && r.st.slug === STATE.slug && curMods.length && curMods.every(x => r.st.mods.some(y => y.m.fam === x.m.fam && y.m.tier <= x.m.tier));
    rows.forEach(r => { r.meets = meets(r); r.like = like(r); });
    const fin = rows.filter(r => r.meets).map(r => r.price), lk = rows.filter(r => r.like).map(r => r.price);
    const unchecked = rows.filter(r => !r.st).length;
    let h = '<div class="row" style="margin:10px 0">';
    const est = (label, arr, id) => `<div class="stat" style="min-width:200px"><div class="k">${label}</div><div class="v">${arr.length ? divTxt(median(arr)) : '—'}</div><div class="d">${arr.length ? arr.length + ' listing' + (arr.length > 1 ? 's' : '') + ', middle half ' + quant(arr, .25).toFixed(1) + '–' + quant(arr, .75).toFixed(1) : 'no matching listings'}${arr.length && arr.length < 3 ? ' · thin sample' : ''}</div>${arr.length ? `<button class="btn small" type="button" data-use="${id}" style="margin-top:4px">Use this</button>` : ''}</div>`;
    h += est('Meets all your targets', fin, 'value') + est('Same as this item now', lk, 'cur');
    h += '</div>';
    if (unchecked) h += `<div class="note">${unchecked} price-only line${unchecked > 1 ? 's' : ''} could not be matched against your targets.</div>`;
    // what the market pays for
    const withState = rows.filter(r => r.st && r.st.slug === STATE.slug);
    if (withState.length >= 4) {
      const byFam = new Map(); const all = withState.map(r => r.price); const med = median(all);
      for (const r of withState) { const seen = new Set(); for (const x of r.st.mods) { if (!x.m) continue; if (seen.has(x.m.fam)) continue; seen.add(x.m.fam); if (!byFam.has(x.m.fam)) byFam.set(x.m.fam, []); byFam.get(x.m.fam).push({ price: r.price, tier: x.m.tier }); } }
      const arr = [...byFam.entries()].filter(([, l]) => l.length >= 2).map(([fam, l]) => ({ fam, n: l.length, med: median(l.map(z => z.price)), tier: Math.max(1, Math.round(median(l.filter(z => z.price >= med).map(z => z.tier)) || 1)) })).sort((a, b) => b.med - a.med).slice(0, 8);
      if (arr.length) {
        h += `<h3 style="font-size:15px;margin:12px 0 4px">What these listings are paying for</h3><div class="scroll"><table><thead><tr><th>Mod</th><th>Listings</th><th>Median price</th><th></th></tr></thead><tbody>`;
        for (const z of arr) h += `<tr><td>${esc(nameOf(z.fam, STATE.slug))}</td><td class="num">${z.n}</td><td class="num">${divTxt(z.med)}</td><td><button class="btn small" type="button" data-addfam="${esc(z.fam)}" data-tier="${z.tier}">Add target</button></td></tr>`;
        h += '</tbody></table></div><p class="note">Higher median price with at least two listings suggests the market wants it. Small samples are noisy.</p>';
      }
    }
    h += `<details><summary>${rows.length} listing${rows.length > 1 ? 's' : ''} read</summary><div class="scroll"><table><thead><tr><th>Item</th><th>Price</th><th>Matches</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.label)}${r.st ? ' · ' + r.st.mods.length + ' mods' : ''}</td><td class="num">${divTxt(r.price)}</td><td>${r.meets ? '<span class="pill good">targets</span> ' : ''}${r.like ? '<span class="pill">like this</span>' : ''}</td></tr>`).join('')}</tbody></table></div></details>`;
    v.innerHTML = h;
  }

  // ---------- explorer ----------
  function renderExplore() {
    const c = $('#ex-controls'), v = $('#ex-view');
    if (!STATE) { c.innerHTML = ''; v.innerHTML = '<p class="note">Paste an item first.</p>'; return; }
    const kinds = ['transmute', 'augment', 'regal', 'exalt', 'chaos', 'annul', 'desecration_bone', 'forgemark'];
    const hasUnrev = STATE.mods.some(x => ENG.isUnrevealed(x)), hasDe = STATE.mods.some(x => x.de);
    let ops = [...ENG.OPS.values()].filter(o => kinds.includes(o.kind) && o.from.includes(STATE.rarity) && !(o.maxIlvl != null && STATE.ilvl > o.maxIlvl) && !(o.kind === 'desecration_bone' && (hasDe || !o.slugs || !o.slugs.includes(STATE.slug))) && !(o.kind === 'forgemark' && !o.slugs.includes(STATE.slug)));
    if (hasUnrev) { ops = ops.filter(o => o.kind !== 'desecration_bone'); ops.unshift({ name: PoE2Craft.REVEAL_OP, kind: 'reveal', from: ['rare'] }); }
    if (!ops.length) { c.innerHTML = ''; v.innerHTML = '<p class="note">No orb from the explorer list applies at this rarity.</p>'; return; }
    // an orb that only adds cannot be used on a full item
    if (isFull()) ops = ops.filter(o => o.kind !== 'exalt');
    if (!exploreSel || !ops.some(o => o.name === exploreSel.op)) exploreSel = { op: (ops.find(o => o.name === (isFull() ? 'Chaos Orb' : 'Exalted Orb')) || ops[0]).name, omens: [] };
    const op = ENG.OPS.get(exploreSel.op) || { kind: 'reveal' };
    const SUPPORTED = new Set(['Omen of Sinistral Exaltation', 'Omen of Dextral Exaltation', 'Omen of Greater Exaltation', 'Omen of Whittling', 'Omen of Sinistral Erasure', 'Omen of Dextral Erasure', 'Omen of Sinistral Coronation', 'Omen of Dextral Coronation', 'Omen of Sinistral Necromancy', 'Omen of Dextral Necromancy', 'Omen of the Sovereign', 'Omen of the Liege', 'Omen of the Blackblooded', 'Omen of Abyssal Echoes', 'Omen of Sinistral Annulment', 'Omen of Dextral Annulment', 'Omen of Greater Annulment', 'Omen of Light']);
    const omens = [...ENG.OMENS.values()].filter(o => (o.target === op.kind || (op.kind === 'reveal' && o.name === 'Omen of Abyssal Echoes')) && SUPPORTED.has(o.name));
    exploreSel.omens = exploreSel.omens.filter(n => omens.some(o => o.name === n));
    c.innerHTML = `<label class="f">Orb<select id="ex-op">${ops.map(o => `<option${o.name === exploreSel.op ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
      <fieldset class="omset"><legend>Omens (tick any that can be combined)</legend>${omens.length ? omens.map(o => { const pr = ENG.price(o.name); return `<label class="chk"><input type="checkbox" class="ex-om" value="${esc(o.name)}"${exploreSel.omens.includes(o.name) ? ' checked' : ''}><span class="omn">${ico(o.name, 'sm')}<span><b>${esc(o.name)}</b> <span class="note">${esc(OMEN_FX[o.name] || '')} · ${pr == null ? 'no price' : money(pr)}</span></span></span></label>`; }).join('') : '<span class="note">No omen applies to this orb.</span>'}</fieldset>`;
    if (op.kind === 'annul') {
      const fl = ENG.omenFlags(exploreSel.omens);
      const rem = ENG.removableIdx(STATE, { side: fl.side, onlyDesec: fl.light });
      const cost0 = ENG.opCost(exploreSel.op, exploreSel.omens);
      if (!rem.length) { v.innerHTML = `<p class="note">With ${exploreSel.omens.length ? esc(exploreSel.omens.join(' + ')) : 'no omen'} nothing on this item can be removed${fl.light ? ' (Omen of Light only removes desecrated modifiers, and this item has none)' : ''}.</p>`; return; }
      const two = fl.greaterAnnul && rem.length >= 2; const per = Math.min(1, (two ? 2 : 1) / rem.length);
      let ah = `<p style="margin:8px 0">Cost <b class="num">${cost0 == null ? 'unpriced' : money(cost0)}</b> · removes ${two ? 'two modifiers' : 'one modifier'} chosen at random from the ${rem.length} that this orb can touch</p>`;
      ah += '<div class="scroll"><table><thead><tr><th>Modifier</th><th>Side</th><th>Chance it is removed</th></tr></thead><tbody>';
      for (const i of rem) { const x = STATE.mods[i]; const isT = TARGETS.some(t => t.ids.has(x.m.id)); ah += `<tr><td>${modLabel(x)} ${x.de ? '<span class="pill warn">desecrated</span>' : ''} ${isT ? '<span class="pill bad">target</span>' : ''}</td><td>${sideTag(x.m.side)}</td><td class="num">${pctf(per, 1)}</td></tr>`; }
      ah += '</tbody></table></div>';
      const prot = STATE.mods.filter(x => x.fr).length; if (prot) ah += `<p class="note">${prot} fractured modifier${prot > 1 ? 's are' : ' is'} never removed.</p>`;
      v.innerHTML = ah; return;
    }
    const isForge = op.kind === 'forgemark';
    if (isForge) {
      const cand = STATE.mods.map((x, i) => ({ x, i })).filter(({ x }) => !x.de && !x.fr && !ENG.isUnrevealed(x));
      if (exploreSel.victim == null || !cand.some(c0 => c0.i === exploreSel.victim)) { const b = ENG.forgeBest(STATE, op.floor || 1, ENG.wantSet(ENG.missingTargets(STATE, TARGETS)), ENG.wantSet(TARGETS)); exploreSel.victim = b ? b.idx : (cand[0] ? cand[0].i : null); }
      c.innerHTML += `<label class="f">Replace<select id="ex-victim">${cand.map(({ x, i }) => `<option value="${i}"${i === exploreSel.victim ? ' selected' : ''}>${modLabel(x)}</option>`).join('')}</select></label>`;
    }
    const action = { op: exploreSel.op, omens: exploreSel.omens, victim: isForge ? exploreSel.victim : null };
    let tbl = null; try { tbl = ENG.modPoolTable(STATE, action, TARGETS); } catch (e) { tbl = null; }
    const missing = ENG.missingTargets(STATE, TARGETS); const miss = ENG.wantSet(missing);
    let hit = null; try { hit = ENG.stepHitProb(STATE, exploreSel.op, exploreSel.omens, miss); } catch (e) { hit = null; }
    if (isForge && tbl && tbl.total) { let hw = 0; for (const f of tbl.fams) for (const t of f.tiers) if (miss.has(t.id)) hw += t.w; hit = hw / tbl.total; }
    const isDes = op.kind === 'desecration_bone' || op.kind === 'reveal';
    const cost = ENG.opCost(exploreSel.op, exploreSel.omens);
    if (!tbl || !tbl.total) { v.innerHTML = '<p class="note">That orb cannot add a modifier to this item right now (no open slot, no eligible mods, or it already has a fractured mod).</p>'; return; }
    const tfam = new Set(TARGETS.map(t => t.fam));
    let h = `<p style="margin:8px 0">Cost <b class="num">${cost == null ? 'unpriced' : money(cost)}</b>${missing.length ? ` · chance of landing a missing target in one use: <b class="num">${hit == null ? '—' : (isDes ? 'about ' : '') + pctf(hit, 2)}</b>` : ' · every target is already present'}</p>${isForge ? '<p class="note" style="margin:0 0 6px">The chosen mod is replaced and the Reforging Bench reveals one fractured mod from this pool (on the same side, unless your own items showed otherwise). Fractured mods are permanent. No bench fee is included.</p>' : ''}${isDes ? '<p class="note" style="margin:0 0 6px">At the Well of Souls you are offered three of these and pick one, so the chance above is higher than any single share below.</p>' : ''}`;
    h += '<div class="scroll"><table class="odds"><thead><tr><th>Mod family</th><th class="shc">Share of the pool</th></tr></thead><tbody>';
    for (const f of tbl.fams.slice(0, 14)) {
      const isT = tfam.has(f.fam) || TARGETS.some(t => f.tiers.some(x => t.ids.has(x.id)));
      const rng = f.tiers.length ? 'T' + Math.min(...f.tiers.map(t => t.tier)) + '–T' + Math.max(...f.tiers.map(t => t.tier)) : '';
      h += `<tr><td><div class="mn">${esc(nameOf(f.fam, STATE.slug))} ${isT ? '<span class="pill acc">target</span>' : ''}</div><div class="ms">${sideTag(f.side)}${rng ? ' · ' + rng : ''}</div></td><td><div class="shr"><div class="bar${isT ? '' : ' t'}"><i style="width:${Math.min(100, f.share * 100 * 4)}%"></i></div><span class="num">${pctf(f.share, 1)}</span></div></td></tr>`;
    }
    h += '</tbody></table></div>';
    if (tbl.fams.length > 14) h += `<p class="note">${tbl.fams.length - 14} more families with smaller shares.</p>`;
    v.innerHTML = h;
  }

  // ---------- prices ----------
  const PRICE_GROUPS = ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb', 'Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb', 'Orb of Annulment', 'Fracturing Orb', 'Void Flux', 'Blazing Flux', 'Chilling Flux', 'Crackling Flux', 'Orb of Alchemy', 'Regal Orb', 'Greater Regal Orb', 'Perfect Regal Orb', 'Orb of Transmutation', 'Greater Orb of Transmutation', 'Perfect Orb of Transmutation', 'Orb of Augmentation', 'Greater Orb of Augmentation', 'Perfect Orb of Augmentation'];
  function priceNames() {
    const names = new Set(PRICE_GROUPS);
    for (const o of ENG.OPS.values()) names.add(o.name);
    for (const o of ENG.OMENS.keys()) names.add(o);
    for (const n of Object.keys(ENG.priceTable)) if (/ Catalyst$|^Bloodvial of |^Vaal .* Infuser$|^(Vaal Orb|Artificer's Orb|Armourer's Scrap|Blacksmith's Whetstone|Arcanist's Etcher)$/.test(n)) names.add(n);   // Catalysing Exaltation, Bloodmarks and the finishing touches
    return [...names].filter(n => n in ENG.priceTable || ENG.OPS.has(n) || ENG.OMENS.has(n)).sort((a, b) => a.localeCompare(b));
  }
  function renderPrices() {
    const q = (($('#price-filter') || {}).value || '').trim().toLowerCase();
    const names = priceNames().filter(n => !q || n.toLowerCase().includes(q));
    $('#price-grid').innerHTML = names.map((n, i) => { const v = ENG.priceTable[n]; const edited = S.prices && n in S.prices; return `<label class="${edited ? 'ed' : ''}" for="pr-${i}"><span class="pn">${ico(n, 'xs')}${esc(n)}</span><input type="number" step="any" min="0" id="pr-${i}" data-name="${esc(n)}" value="${v == null ? '' : +(+v).toFixed(2)}" placeholder="n/a"></label>`; }).join('');
    $('#price-sub').textContent = `1 divine = ${DIV().toFixed(0)} ex = ${CPD().toFixed(1)} c, from poe.ninja, ${BUNDLE.prices.fetchedAt.slice(0, 10)}. Blank ones had no price: type your own.`;
  }

  // ---------- wiring ----------
  // ---------- recent items: the last 10 items pasted, one pick to bring one back (kept in this browser with the rest of the advisor's state)
  function rememberItem() {
    const text = ($('#item-text').value || '').trim();
    if (!text || text.length > 4000 || !STATE) return;
    const name = ((INFO && INFO.name) || (INFO && INFO.base && INFO.base.n) || text.split('\n')[1] || 'Item').slice(0, 60);
    const list = (Array.isArray(S.recent) ? S.recent : []).filter(r => r && r.text !== text);
    list.unshift({ text, name, at: new Date().toISOString() });
    S.recent = list.slice(0, 10);
    renderRecent(); persist();
  }
  function renderRecent() {
    const el = $('#recent'); if (!el) return;
    const list = Array.isArray(S.recent) ? S.recent : [];
    if (!list.length) { el.innerHTML = ''; return; }
    const when = iso => { try { return new Date(iso).toLocaleString('en-NZ', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
    el.innerHTML = '<select class="btn small quiet" id="recent-pick" aria-label="Recent items"><option value="">Recent items…</option>' +
      list.map((r, i) => `<option value="${i}">${esc(r.name)} · ${esc(when(r.at))}</option>`).join('') + '<option value="forget">Forget these</option></select>';
    $('#recent-pick').addEventListener('change', e => {
      if (e.target.value === 'forget') { S.recent = []; renderRecent(); persist(); return; }
      const r = list[Number(e.target.value)]; if (!r) return;
      IS_EX = false; $('#item-text').value = r.text; TRK = null; AUTO_FILL = true;
      renderTrack(); refreshAll(false); persist();
    });
  }
  let refreshSeq = 0;
  /** Re-read the pasted item. The item type's mod pool is fetched first when it has not been loaded yet. */
  let AUTO_FILL = false;
  async function refreshAll(keepResult) {
    const seq = ++refreshSeq; STALE = false;
    const slug = ENG.detectSlug($('#item-text').value || '');
    if (slug && !ENG.G[slug].loaded) {
      $('#item-view').innerHTML = '<p class="note" role="status">Loading mod data for this item type…</p>';
      try { await ensureGroup(slug); } catch (e) { if (seq === refreshSeq) $('#item-view').innerHTML = '<div class="errbox">Could not load the mod data for this item type. Check your connection and paste the item again.</div>'; return; }
      if (seq !== refreshSeq) return;
    }
    parseCurrent();
    // a newly pasted item gets the most wanted mods as targets, unless the player picked their own for it
    if (AUTO_FILL && STATE) {
      AUTO_FILL = false;
      const sig = STATE.slug + '|' + STATE.rarity + STATE.ilvl + '|' + ((INFO && INFO.base && INFO.base.n) || '') + '|' + ((INFO && INFO.name) || '') + '|' + STATE.mods.map(x => x.m ? x.m.id : '?').join(',');
      const isNew = sig !== S.autoSig;
      if (isNew) { dropIdeas(); if (S.goal !== 'exact') $('#e-value').value = ''; $('#e-cur').value = ''; const seen = bookOf(likeThis()); if (seen && Date.now() - seen.at < 3 * DAY) $('#e-cur').value = divTxt(seen.d); const note = ROOT.__crAutoFill && S.goal !== 'exact' ? ROOT.__crAutoFill() : ''; if (note) $('#plan-note').textContent = note; AUTO_RUN = true; $('#item-text').scrollTop = 0; }  // 21 Dec 2026: every new item gets targets and a plan
      else if (!keepResult && !TRK) AUTO_RUN = true;   // the same item with another roll: the answer below is cleared, so plan again
      S.autoSig = sig;
      if (isNew && INFO && INFO.base) rememberItem();
    }
    renderItem(); renderTargets(); renderComps(); renderExplore();
    if (!keepResult) { $('#verdict').innerHTML = ''; PLAN_VERDICT = null; $('#results').innerHTML = ''; $('#res-sub').textContent = ''; dropBuy(); } else renderBuy();
    if (AUTO_RUN) planStart(); renderTriage(); renderIdeas();
    if (AUTO_RUN || AUTO_RUN_T) {   // still waiting: start the pause again, so more typing does not cancel the run
      AUTO_RUN = false; clearTimeout(AUTO_RUN_T);
      // after a short pause, so typing or a slow paste runs it once
      const aim = STATE.rarity !== 'rare' && S.goal !== 'exact' && S.autoTargets && canIdea(), quick = (anyGoal() || aim) && !mine(FRESH).some(b => b.s === STATE.slug);
      AUTO_RUN_T = setTimeout(() => { AUTO_RUN_T = null; if (!STATE) return; const st = STATE; if (quick) runPlan(false).then(() => { if (STATE === st && !TRK) queueIdeas(); }); else runIdeas(true); }, PLAN_FIRST && quick ? 0 : 400);
    }
  }
  let AUTO_RUN = false, AUTO_RUN_T = null;
  function clearItem() {
    clearTimeout(AUTO_RUN_T); AUTO_RUN_T = null; AUTO_RUN = PLAN_WAIT = false; runId++;
    $('#item-text').value = ''; S.targets = []; S.copy = AIM = null; S.autoTargets = false; S.autoSig = ''; S.targetsSlug = '';
    TRK = null; lastResult = null; PLAN_VERDICT = null; dropIdeas();
    $('#plan-note').textContent = ''; $('#verdict').innerHTML = ''; $('#res-sub').textContent = ''; setProgress(0);
    const b = $('#btn-plan'); if (b) b.disabled = false;
    renderTrack(); refreshAll(false); persist(); $('#item-text').focus();
  }
  function exampleRng() {
    let seed; try { const u = new Uint32Array(1); window.crypto.getRandomValues(u); seed = u[0]; } catch (e) { seed = Math.floor(Math.random() * 4294967296); }
    return ENG.mulberry32(seed);
  }
  /** Random money for an example: one scale factor keeps value, item worth and cap in proportion. */
  function exampleEcon(e) {
    const f = 0.6 + Math.random() * 0.9, r1 = v => Math.round(v * f * 10) / 10, r2 = v => Math.round(v * f * 100) / 100;
    return { value: r1(e.value), cur: r2(e.cur), rank: 'auto', cap: Math.max(20, Math.round(e.cap * f / 10) * 10) };
  }
  async function loadExample(kind) {
    const spec = EXAMPLE_SPECS[kind]; if (!spec) return;
    $('#example-note').textContent = 'Building an example…';
    let ex;
    try { await ensureGroup(spec.slug); ex = ENG.randomExample(spec, exampleRng()); }
    catch (e) { $('#example-note').textContent = 'Could not build that example: ' + e.message; return; }
    $('#item-text').value = ex.text; S.targets = ex.targets; S.copy = AIM = null; S.econ = exampleEcon(spec.econ);
    if (kind === 'unrevealed') S.reveal = { side: ex.side, bone: 'Ancient Collarbone', boss: null };
    S.exampleChosen = true; applyEcon(); persist();
    await refreshAll(false); $('#item-text').scrollTop = 0;
    $('#example-note').textContent = 'A made-up item with made-up prices.';
    IS_EX = true; dropIdeas(); await runPlan(); runIdeas(false);
  }
  /** "Price" buttons, on a drop or on the item on the page. */
  function askClick(e) {
    const a = e.target.closest('[data-ask]'), s = e.target.closest('[data-asksave]');
    if (a) { ASK = ASK && ASK.at === a.dataset.ask ? null : { at: a.dataset.ask }; askDraw(); return true; }
    if (s) { askSave(s.dataset.asksave); return true; }
    return !!e.target.closest('.ask');
  }
  const { kind: demandKind, want: demandWant, rank: demandRank, txt: wantTxt, WORD: DEMAND_WORD } = wantKit(() => WORN, LEAN);   // in craft_data.js
  const setDem = () => { DEM = { kind: demandKind, rank: demandRank, want: demandWant, worn: WORN }; };
  function bind() {
    $('#triage').addEventListener('click', askClick);
    $('#triage').addEventListener('click', e => { const b = e.target.closest('[data-use]'); if (!b || (S.use || '') === b.dataset.use) return; S.use = b.dataset.use; AUTO_FILL = true; persist(); refreshAll(false); });
    $('#vers').addEventListener('click', e => { const h = e.target.closest('[data-theme-id]'); if (h) return h.getAttribute('aria-pressed') === 'true' ? null : themePick(h.dataset.themeId); const b = e.target.closest('[data-ver]'); if (b && b.getAttribute('aria-pressed') !== 'true') verPick(b.dataset.ver); });
    $('#crafts-view').addEventListener('click', craftClick); $('#learn-view').addEventListener('click', learnClick); $('#btn-high').onclick = () => showHigh($('#p-high').hidden); $('#high-done').onclick = () => showHigh(false); $('#high-view').addEventListener('click', highClick);
    $('.grid').addEventListener('change', e => { if (e.target.id === 'goal-type') { S.goalType = e.target.value; $('#goal-base').innerHTML = goalOpts(e.target.value); } });
    $('.grid').addEventListener('click', e => { const id = e.target.id;
      if (id === 'goal-go') goalStart($('#goal-type').value, $('#goal-base').value);
      if (id === 'copy-go') copyItem($('#item-text').value); if (id === 'copy-all') (S.copy.on ? aimItem : copyItem)(S.copy.t, true);
      if (id === 'aim-go') { AIM = AIM ? null : {}; renderItem(); if (AIM) $('#aim-in').focus(); } if (id === 'aim-white') copyItem(AIM && AIM.t || S.copy.t); if (id === 'aim-drop') { const was = $('#e-cur').value; TRK = null; renderTrack(); S.goal = 'any'; S.copy = null; S.autoSig = ''; AUTO_FILL = true; persist(); refreshAll(false).then(() => { if (was) $('#e-cur').value = was; }); }
      if (id === 'copy-back') { S.goal = 'any'; $('#item-text').value = S.copy.t; S.copy = null; $('#item-text').dispatchEvent(new Event('input')); } });
    $('.grid').addEventListener('input', e => { if (e.target.id === 'aim-in' && /^\s*(Item Class|Rarity):/m.test(e.target.value)) aimItem(e.target.value); });
    $('#btn-shop').onclick = () => { showHigh(false); showFilter(false); showShop(!SHOP_ON); }; $('#shop-done').onclick = () => showShop(false); $('#shop-again').onclick = () => runShop(); $('#shop-list').addEventListener('click', shopClick);
    $('#btn-sort').onclick = () => { const on = !SORTING; showHigh(false); showShop(false); showFilter(false); showSort(on); }; $('#sort-done').onclick = () => showSort(false);
    $('#btn-filter').onclick = () => { showHigh(false); showFilter(!FILTER_ON); }; $('#filter-done').onclick = () => showFilter(false);
    $('#filter-opts').addEventListener('change', e => { const k = e.target.dataset.flt; if (!k) return; S.filter = Object.assign({}, S.filter, { [k]: k === 'ilvl' ? +e.target.value : e.target.checked }); persist(); filterSay(''); filterShow(); });
    $('#filter-opts').addEventListener('click', e => { const p = e.target.dataset && e.target.dataset.fltall; if (!p) return; const B = [...document.querySelectorAll('#filter-opts input[data-flt^="' + p + '"]')], on = !B.every(b => b.checked), add = {}; B.forEach(b => { b.checked = on; add[b.dataset.flt] = on; }); S.filter = Object.assign({}, S.filter, add); persist(); filterSay(''); filterShow(); });
    $('#sort-clear').onclick = () => { S.drops = []; persist(); renderDrops(); $('#sort-in').focus(); };
    const recheck = () => { drops().forEach(d => { delete d.g; delete d.why; delete d.sell; delete d.craft; }); renderDrops(); sortNext(); };
    $('#sort-again').onclick = recheck;
    $('#e-v1').onchange = e => { const el = $('#e-sellmin'); el.value = e.target.checked ? '1' : ''; el.dispatchEvent(new Event('input', { bubbles: true })); queueReroll(); recheck(); };
    $('#sort-in').addEventListener('input', () => { const el = $('#sort-in'); if (addDrops(el.value)) el.value = ''; else if (/^(Item Class:|Rarity:)/m.test(el.value)) { el.value = ''; $('#sort-sub').textContent = 'That one is already on the list.'; } });
    $('#sort-list').addEventListener('click', e => {
      const o = e.target.closest('[data-dropopen]'), x = e.target.closest('[data-dropdel]');
      if (askClick(e)) return;
      if (x) { ASK = null; drops().splice(+x.dataset.dropdel, 1); persist(); renderDrops(); return; }
      if (o) { const d = drops()[+o.dataset.dropopen]; if (!d) return; showSort(false); $('#item-text').value = d.text; $('#item-text').dispatchEvent(new CustomEvent('input', { detail: 1 })); }
    });
    $('#item-text').addEventListener('input', ev => {
      if (/^insertFromPaste/.test(ev.inputType || '') && /^(Item Class|Rarity):/m.test($('#item-text').value)) setTimeout(() => $('#item-text').blur(), 0);   // tuck the text away again
      if (SORTING) { const v = $('#item-text').value; $('#item-text').value = S.itemText || ''; addDrops(v); return; }   // pasted anywhere on the page while sorting
      const box = $('#item-text'), t = box.value; PLAN_FIRST = !/^(insertText|insertComp|delete)/.test(ev.inputType || '') && /^(Item Class|Rarity):/m.test(t);   // the pause is for typing
      // the item on show, pasted again after a step, goes to Step by step (detail: one opened from the drops list never does)
      if (PLAN_FIRST && !ev.detail && STATE && t.trim() !== HELD.trim()) { box.value = HELD; if (follows(t)) { PLAN_FIRST = false; trackItem(t, 'pasted the item').then(() => seeTrack()); setTimeout(seeTrack, 80); return; } box.value = t; }
      BACK = null; const was = PLAN_FIRST && !(TRK && STATE && t.trim() === HELD.trim()) && shelfFor(t); if (was) { PLAN_FIRST = false; takeUp(was).then(ok => ok && trackItem(t, 'pasted the item')).then(() => seeTrack()); return; }
      if (TRK && STATE && t.trim() === HELD.trim()) { if ($('#trk-pmsg')) $('#trk-pmsg').textContent = NO_CHANGE; PLAN_FIRST = false; return; }
      keepGoal(t); IS_EX = false; S.targets = S.targets || []; TRK = null; AUTO_FILL = true; renderTrack();
      refreshAll(false).finally(() => { PLAN_FIRST = false; }); persist(); });
    $('#comps-text').addEventListener('input', () => { renderComps(); persist(); });
    for (const id of ['#e-value', '#e-cur', '#e-rate', '#e-sellmin']) moneyBox($(id));
    for (const id of ['#e-value', '#e-cur', '#e-rank', '#e-chaos', '#e-rate', '#e-sellmin']) $(id).addEventListener('input', persist);
    $('#e-chaos').addEventListener('input', queueReroll);
    $('#e-sellmin').addEventListener('input', () => { if (lastResult) renderResults(lastResult, lastOpts || econOpts()); else renderTriage(); });
    for (const id of ['#e-value', '#e-cur']) $(id).addEventListener('input', () => { renderTriage(); queueReroll(); });
    $('#comps-text').addEventListener('input', renderTriage);
    $('#right').addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('.trk-start'); if (!b) return;
      const r = lastShown[+b.dataset.i]; if (!r) return;
      startTrack(r); seeTrack(true);
    });
    $('#trk-stop').addEventListener('click', () => { if (TRK) { shelfDrop(TRK.id); TRK.exp = 0; endOf(TRK); } TRK = null; renderTrack(); renderTriage(); if (lastResult && lastResult.lean) runPlan(); });   // lean: the other ways to make it were not looked at
    $('#trk').addEventListener('click', e => {
      const p = e.target.closest('[data-trkpick]'); if (p) { trkPick(p.dataset.trkpick); return; }
      if (e.target.id === 'trk-apply') { trkApply(); return; }
      if (e.target.id === 'trk-pasteapply') trkPasted();
    });
    // pasting is enough: no button to press
    $('#trk').addEventListener('paste', e => { if (e.target && e.target.id === 'trk-paste') setTimeout(trkPasted, 0); });
    // changing the money plans again by itself
    const replan = () => { if (STATE && TARGETS.length) runPlan(false); };
    // a sale price typed on an idea: the best earner so far becomes the plan below
    $('#ideas').addEventListener('change', e => {
      const i = e.target.dataset.idprice; if (i == null || !IDEAS) return;
      const it = IDEAS.ideas[+i]; it.price = e.target.value.trim(); it.at = null; remember(it.targets, it.price);
      const pr = IDEAS.ideas.map(o => ideaProfit(o, worthFn())), b = pr.reduce((m, x, k) => x != null && (m < 0 || x > pr[m]) ? k : m, -1);
      if (b >= 0 && pr[b] > 0 ? !ideaOn(IDEAS.ideas[b]) || b === +i : ideaOn(IDEAS.ideas[+i])) pickIdea(b >= 0 && pr[b] > 0 ? b : +i); else renderIdeas();
    });
    $('#ideas').addEventListener('click', e => { const b = e.target.closest('[data-idpick]'); if (b) { S.goal = 'exact'; S.copy = null; pickIdea(+b.dataset.idpick); } });
    $('#e-cur').addEventListener('change', renderIdeas);
    for (const id of ['#e-chaos', '#e-rate']) $(id).addEventListener('change', queueIdeas);
    $('#e-value').addEventListener('change', () => { const o = IDEAS && IDEAS.ideas.find(ideaOn); remember(mustOf(S.targets), $('#e-value').value); if (o) { o.price = $('#e-value').value.trim(); o.at = null; } renderIdeas(); });
    $('#e-cur').addEventListener('change', () => { if (!(TRK && TRK.log.length)) remember(likeThis(), $('#e-cur').value); });
    $('#book-view').addEventListener('click', e => { if (e.target.closest('[data-bookmore]')) { BOOK_N += PAGE; renderBook(); return; } const b = e.target.closest('[data-bookdel]'); if (!b) return; S.book = b.dataset.bookdel === 'all' ? [] : book().filter(x => String(x.at) !== b.dataset.bookdel); booked(); });
    $('#p-slow').addEventListener('click', e => { const b = e.target.closest('[data-slow]'); if (b) { PRICES.answer(b.dataset.at, b.dataset.slow); booked(); } });
    window.addEventListener('focus', () => { if (DEM && BUNDLE) { renderBook(); replanStale(); } });   // only when a price came in: planning again for nothing hid the answer the box had just given
    for (const id of ['#e-cur', '#e-value', '#e-chaos', '#e-rate', '#e-rank']) $(id).addEventListener('change', replan);
    $('#price-filter').addEventListener('input', () => renderPrices());
    $('#right').addEventListener('click', async e => {
      const b = e.target.closest && e.target.closest('.copy-plan'); if (!b) return;
      const i = parseInt(b.dataset.i, 10); const r = lastShown[i]; if (!r) return;
      const ok = await copyText(planText(r, i)); const old = b.textContent; b.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => { b.textContent = old; }, 1400);
    });
    $('#btn-plan').onclick = () => runPlan(true);
    $('#btn-clear-item').onclick = clearItem;
    $('#res-sort').addEventListener('change', () => { S.sort = $('#res-sort').value; persist(); if (lastResult && !$('#btn-plan').disabled) { renderResults(lastResult, lastOpts || econOpts()); queueReroll(); } });
    $('#x-filters').addEventListener('change', () => { persist(); queueReroll(); queueIdeas(); if (STATE && TARGETS.length) runPlan(false); });
    $('#ex-more').addEventListener('change', e => { const k = e.target.value; e.target.value = ''; if (k) loadExample(k); });
    $('.grid').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) loadExample(b.dataset.ex); const g = e.target.closest('[data-gk]'); if (g) { const t = $('#goal-type'); t.value = g.dataset.gk; t.dispatchEvent(new Event('change', { bubbles: true })); ROOT.querySelectorAll('.gk-b').forEach(x => x.classList.toggle('on', x === g)); } });
    $('#item-text').addEventListener('focus', () => { if (STATE) $('#item-text').select(); });   // so the next paste replaces this item
    $('#item-view').addEventListener('change', e => {
      if (e.target.id === 'it-ess') { const x = INFO.mods[+e.target.value]; $('#item-text').value = markEss($('#item-text').value, INFO, x ? x.m : null); persist(); renderTrack(); refreshAll(false).then(() => { if (STATE && TARGETS.length) runPlan(false); }); return; }
      if (!/^rv-/.test(e.target.id)) return; S.reveal = Object.assign({ side: 'suffix', bone: null, boss: null }, S.reveal);
      if (e.target.id === 'rv-bone') S.reveal.bone = e.target.value; if (e.target.id === 'rv-boss') S.reveal.boss = e.target.value || null; if (e.target.id === 'rv-side') S.reveal.side = e.target.value;
      refreshAll(false); persist();
    });
    /** Fill the targets for a freshly pasted item: keep the wanted mods it already has (at their tier), then add the two
        most wanted mods that still fit. Never replaces targets the player chose. */
    function autoFillTargets() {
      if (!STATE) return '';
      const kind = demandKind(STATE.slug), fams = ENG.familyList(STATE.slug, STATE.ilvl);
      S.targets = [];
      for (const x of STATE.mods) {
        if (!x.m || x.de || S.targets.some(t => t.fam === x.m.fam)) continue;
        const f = fams.find(y => y.fam === x.m.fam); if (f && demandRank(f, kind) < Infinity && !idle(STATE, f.tiers[0])) S.targets.push({ fam: x.m.fam, maxTier: x.m.tier });
      }
      const kept = S.targets.length, added = [];
      for (let i = 0; i < 2; i++) {
        parseCurrent(); const pick = addModPick(true); if (!pick) break;
        S.targets.push({ fam: pick.f.fam, maxTier: pick.tier });
        const tt = pick.f.tiers.find(t => t.tier === pick.tier) || pick.f.tiers[0]; added.push(tt.txt + ' (T' + pick.tier + '+)');
      }
      S.autoTargets = true; S.targetsSlug = STATE.slug; parseCurrent();
      if (!kept && !added.length) return 'Nothing on the wanted list for ' + DEMAND_WORD[kind] + ' fits this item: add targets with + Add mod.';
      return 'Mods filled in for you. Change them as you like.';
    }
    ROOT.__crAutoFill = autoFillTargets;
    setDem();
    DEM.off = f => offBase(f);
    ENG.setUse((m, slug) => wantTxt(m.txt, demandKind(slug)));   // what a missed reveal is still good for
    /** Mod ids worth having on this item, for the reroll advice: the targets, and the
        mods wanted on this kind of item (DEMAND, 0.4 and up) in the best three tiers its item level can roll. */
    // "% increased Energy Shield" does nothing on a base that has none; essence and desecrated lists carry every version
    const offBase = f => { const m = /_(str|dex|int)(_(dex|int))?(_int)?$/.exec(STATE.slug), t = String((f.tiers[0] || {}).txt || ''); if (!m || !/^DefencesPercent/.test(f.fam)) return false;
      return [[/armour/i, 'str'], [/evasion/i, 'dex'], [/energy shield/i, 'int']].some(([re, k]) => re.test(t) && !m[0].includes(k)); };
    // the ordinary tier an essence's or desecrated mod is as good as (their own lists start at T1 however small the roll)
    const asGoodAs = id => { const L = (ENG.G[STATE.slug].byId.get(id) || [])[0], v = L && L.also ? Object.values(L.also) : []; return v.length ? Math.min(...v) : 1; };
    // nobody shops for attack and spell mods on one item: the good ones on it, or asked for, decide which it is
    const clashFor = (fl, kind, more) => { const sty = f => styleTxt(String((f.tiers[0] || {}).txt || '')), on = more.concat(STATE.mods.map(x => x.m && x.m.fam)), s = new Set(fl.filter(f => on.includes(f.fam) && demandRank(f, kind) < Infinity).map(sty).filter(Boolean)); return f => s.size === 1 && !!sty(f) && !s.has(sty(f)); };
    GOOD_FOR = () => {
      const out = new Set(); if (!S.autoTargets) for (const t of allT()) for (const id of t.ids) out.add(id);   // filled-in targets keep low rolls, so they do not count
      const kind = demandKind(STATE.slug), fl = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base).filter(x => !x.any);
      const clash = clashFor(fl, kind, []); for (const id of bloodPicks(STATE.slug)) out.add(id);
      for (const f of fl) {
        if (clash(f)) continue;
        const ts = f.tiers.filter(t => t.lvl <= STATE.ilvl); if (!ts.length) continue;
        if (demandRank(f, kind) === Infinity || offBase(f) || idle(STATE, f.tiers[0])) continue;
        const cut = [...new Set(ts.map(t => t.tier))].sort((a, b) => a - b).slice(0, 3);
        for (const t of ts) if (cut.includes(t.tier) && asGoodAs(t.id) <= 3) out.add(t.id);
      }
      return out;
    };
    $('#btn-addt').onclick = () => {
      if (!STATE) return;
      S.autoTargets = false; S.goal = 'exact'; S.targetsSlug = STATE.slug;
      const pick = addModPick() || addModPick(false, true);   // no slot free: a mod can still take the place of one you do not want
      if (!pick) { $('#plan-note').textContent = 'Nothing else worth having fits on this item.'; return; }
      S.targets.push({ fam: pick.f.fam, maxTier: pick.tier }); parseCurrent(); renderTargets(); renderExplore(); renderComps(); persist();
      const tt = pick.f.tiers.find(t => t.tier === pick.tier) || pick.f.tiers[0];
      $('#plan-note').textContent = 'Added ' + tt.txt + ', tier ' + pick.tier + ' or better (' + pick.why + '). Change it in the list if you want another.'; goalEdit();
    };
    /** The next target worth adding: the most wanted mod on this kind of item (DEMAND) that the item still has room for; failing
        that, the most useful of the rest, never junk because it is common. strict: only wanted mods. */
    function addModPick(strict, swap) {
      const every = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base), taken = new Set(); // one mod of a group per item
      for (const x of STATE.mods) if (x.m) for (const g of x.m.fams) taken.add(g);
      for (const t of S.targets) { const f = every.find(y => y.fam === t.fam); if (f) for (const g of f.groups) taken.add(g); }
      const fams = every.filter(f => !f.desecOnly && !S.targets.some(t => t.fam === f.fam) && ![...f.groups].some(g => taken.has(g)));
      const b = STATE.base || {};
      // every plan takes a normal or magic item to rare first (Alchemy or Regal), so the room is the rare's
      const cap = { prefix: b.mp, suffix: b.ms };
      const used = { prefix: 0, suffix: 0 };
      STATE.mods.forEach(x => { if (x.m && !(swap && !x.fr && !allT().some(t => t.ids.has(x.m.id)))) used[x.m.side] = (used[x.m.side] || 0) + 1; });
      S.targets.forEach(t => { const f = ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === t.fam); if (f && !STATE.mods.some(x => x.m && x.m.fam === t.fam)) used[f.side] = (used[f.side] || 0) + 1; });
      const room = f => (used[f.side] || 0) < (cap[f.side] != null ? cap[f.side] : 3);
      const open = fams.filter(room);
      if (!open.length) return null;
      const tierFor = f => Math.min(2, Math.max(...f.tiers.map(t => t.tier)));
      const kind = demandKind(STATE.slug), clash = clashFor(every, kind, S.targets.map(t => t.fam));
      // of two mods wanted about as much, the one likelier to roll is the better aim (e.g. any elemental resistance over Chaos)
      const odds = f => (f.any ? every.filter(y => f.any.includes(y.fam)) : [f]).reduce((s, y) => s + y.tiers.filter(t => t.tier <= 2 && t.lvl <= STATE.ilvl).reduce((q, t) => q + (t.w || 0), 0), 0);
      const wanted = open.filter(f => demandRank(f, kind) < Infinity && !offBase(f) && !clash(f) && !idle(STATE, f.tiers[0])).map(f => ({ f, s: demandWant(f, kind, STATE) + 0.05 * Math.log(Math.max(1, odds(f))) })).sort((a, b2) => b2.s - a.s || (b2.f.any || []).length - (a.f.any || []).length);
      if (wanted.length) return { f: wanted[0].f, tier: tierFor(wanted[0].f), why: 'one of the most wanted mods on ' + DEMAND_WORD[kind] };
      if (strict) return null;
      const use = open.map(f => ({ f, w: demandWant(f, kind, STATE) })).filter(x => x.w > 0.05).sort((a, b2) => b2.w - a.w)[0];
      return use ? { f: use.f, tier: tierFor(use.f), why: 'nothing buyers pay much for is left, so the most useful of the rest' } : null;
    }
    $('#btn-keep').onclick = () => { if (!STATE) return; S.autoTargets = false; S.goal = 'exact'; S.targets = STATE.mods.filter(x => x.m && !x.de).map(x => ({ fam: x.m.fam, maxTier: x.m.tier })); parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); };
    $('#btn-clear').onclick = () => { S.targets = []; parseCurrent(); renderItem(); renderTargets(); renderExplore(); persist(); goalEdit(); };
    $('#targets').addEventListener('change', e => {
      const i = +e.target.dataset.i; S.autoTargets = false; S.goal = 'exact';
      if (e.target.classList.contains('tsel-n')) { const id = e.target.id; setNice(S.targets[i].fam, !!e.target.value); const b = $('#' + id); if (b) b.focus({ preventScroll: true }); return; }
      if (e.target.classList.contains('tsel-f')) { const f = ENG.familyList(STATE.slug, STATE.ilvl).find(x => x.fam === e.target.value); S.targets[i] = Object.assign({ fam: e.target.value, maxTier: Math.min(2, Math.max(...f.tiers.map(t => t.tier))) }, S.targets[i].nice ? { nice: true } : {}); }
      if (e.target.classList.contains('tsel-t')) S.targets[i].maxTier = +e.target.value;
      parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); goalEdit(e.target.classList.contains('tsel-t'));
    });
    $('#targets').addEventListener('click', e => { if (e.target.id === 'btn-anygoal') { S.goal = 'any'; S.copy = null; persist(); refreshAll(false); return; } });
    $('#targets').addEventListener('click', e => { const g = e.target.closest('[data-goes]'); if (g) return goesAdd(g.dataset.goes); const b = e.target.closest('.tdel'); if (!b) return; S.autoTargets = false; S.goal = 'exact'; S.targets.splice(+b.dataset.i, 1); parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); goalEdit(); });
    $('#comps-view').addEventListener('click', e => {
      const u = e.target.closest('[data-use]'); if (u) { const card = u.closest('.stat'); const txt = card.querySelector('.v').textContent.trim(); if (parseAmt(txt) != null) { $(u.dataset.use === 'value' ? '#e-value' : '#e-cur').value = txt.replace(/\s+(div|c|ex)$/, '$1'); persist(); $('#plan-note').textContent = 'Money updated from comps. Press Plan crafts again.'; } return; }
      const a = e.target.closest('[data-addfam]'); if (a && STATE) { if (!S.targets.some(t => t.fam === a.dataset.addfam)) S.targets.push({ fam: a.dataset.addfam, maxTier: +a.dataset.tier }); parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); persist(); goalEdit(); }
    });
    $('#ex-controls').addEventListener('change', e => {
      if (e.target.id === 'ex-op') exploreSel = { op: e.target.value, omens: [] };
      if (e.target.id === 'ex-victim') exploreSel.victim = parseInt(e.target.value, 10);
      if (e.target.classList.contains('ex-om')) {
        const grp = x => (x && x.boss) ? 'boss' : (x && x.side) ? 'side' : null; const o = ENG.OMENS.get(e.target.value);
        let sel = [...ROOT.querySelectorAll('#ex-controls .ex-om:checked')].map(x => x.value);
        if (e.target.checked && grp(o)) sel = sel.filter(n => n === e.target.value || grp(ENG.OMENS.get(n)) !== grp(o));
        exploreSel.omens = sel;
      }
      renderExplore();
    });
    $('#price-grid').addEventListener('change', e => {
      const n = e.target.dataset.name; if (!n) return; const v = e.target.value === '' ? null : parseFloat(e.target.value);
      ENG.setPrice(n, v); S.prices = S.prices || {}; S.prices[n] = v; e.target.closest('label').classList.add('ed'); persist(); queueReroll(); queueIdeas();
      $('#plan-note').textContent = 'Price changed. Press Plan crafts again.';
    });
    ROOT.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-gomust]'); if (b) { TRK = null; renderTrack(); setNice(b.dataset.gomust, false); } });
    ROOT.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('[data-nextmod]'))) return; S.goal = 'any'; S.copy = null; TRK = null; persist(); renderTrack(); refreshAll(false).then(() => runPlan()); });
    $('#btn-pricereset').onclick = () => { for (const n of Object.keys(S.prices || {})) ENG.setPrice(n, SNAP[n] ?? null); S.prices = {}; renderPrices(); persist(); queueReroll(); };
  }

  /** Older versions saved a pre-filled example: one never chosen with an example button is dropped. */
  function dropAutoExample(saved) {
    if (!saved) return {};
    const txt = String(saved.itemText || '').trim();
    const isEx = txt && Object.values(EXAMPLES).some(t => t.trim() === txt);
    if (!isEx || saved.exampleChosen) return saved;
    const o = Object.assign({}, saved); delete o.itemText; delete o.targets; delete o.econ; delete o.reveal; return o;
  }
  async function start(saved) {
    S = Object.assign({ reveal: { side: 'suffix', bone: null, boss: null }, itemText: '', targets: [], econ: { value: '', cur: '', rank: 'auto', cap: '' }, compsText: '', prices: {} }, dropAutoExample(saved));
    if (!Array.isArray(S.targets)) S.targets = [];
    SNAP = Object.assign({}, ENG.priceTable);
    for (const [n, v] of Object.entries(S.prices || {})) ENG.setPrice(n, v);
    $('#item-text').value = S.itemText; $('#comps-text').value = S.compsText || ''; applyEcon(); markMore(); renderRecent(); if (S.compsText) $('#p-market').open = true;
    const age = (Date.now() - Date.parse(BUNDLE.prices.fetchedAt)) / 36e5, stale = isFinite(age) && age > 36;
    $('#meta').innerHTML = `<span${stale ? ' class="cr-stale"' : ''} title="${stale ? 'The nightly price refresh has not run for a while: prices may be off' : 'Read from poe.ninja'}">${esc(BUNDLE.prices.league)} prices, ${esc(new Date(BUNDLE.prices.fetchedAt).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }))}${stale ? ` (${Math.round(age / 24)} day${Math.round(age / 24) === 1 ? '' : 's'} old)` : ''}</span>${WORN.cur < 50 ? ` · <span title="Good mods are judged from guides and top players' gear. Only ${WORN.cur} of ${WORN.builds} builds read are from this league so far: they count more as they come in">good mods: ${WORN.cur < 10 ? 'last' : 'mostly last'} league's top gear, ${dayTxt(Date.parse(WORN.at))}</span>` : ''}`;
    if (stale) $('#old').innerHTML = $('#meta').innerHTML;
    if (window.allWire) allWire($('.ov-all'));
    $('#foot').innerHTML = PoE2Craft.sources(ENG.DATA.meta && ENG.DATA.meta.patch);
    drops().forEach(d => { if (d.g === 0 || d.up) { delete d.g; delete d.why; delete d.up; } });   // judged against a character, before 25 Dec 2026: look again
    if (LEARN()) LEARN().apply(ENG, S);
    bind(); renderLearn(); renderPrices(); renderBook(); renderDrops(); warm(shelf().map(x => ENG.detectSlug(x.text)));
    { const t = (S.itemText || '').trim(), e = t && shelf().find(x => x.text.trim() === t), g = e && ENG.detectSlug(t); if (g) { try { await ensureGroup(g); } catch (x) { console.error(x); } if ($('#item-text').value.trim() === t && ENG.G[g].loaded) { await takeUp(e); return; } } }   // the craft that was on the page
    await refreshAll(false);
    if (S.targets.length && STATE) { await runPlan(); runIdeas(false); }
  }

  async function boot() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('poe2craft.v1') || 'null'); } catch (e) { saved = null; }
    for (const k in saved) if (Array.isArray(saved[k])) saved[k] = saved[k].filter(x => x != null);   // one broken entry stopped the whole page
    if (saved && saved.itemText && saved.autoSig) API.group(String(saved.autoSig).split('|')[0]).catch(() => {});   // the item that is still in the box: its mods come with the rest, not after it
    try {
      const [idx, prices, trade, stats] = await Promise.all([API.data('cr_index'), API.data('cr_prices'), API.data('cr_trade'), API.data('cr_stats')]);
      if (prices.worn && prices.worn.builds >= 100 && prices.worn.at >= WORN.at) WORN = prices.worn;
      BUNDLE = { data: idx, prices, tradeIds: trade }; TRADE_IDS = trade; STATS = stats;
      CHARS = API.chars(STATS);
    } catch (e) { ROOT.insertAdjacentHTML('afterbegin', '<div class="errbox">Could not load the mod data. Press Refresh on the home page.</div>'); return; }
    ENG = PoE2Craft.createEngine(BUNDLE.data, BUNDLE.prices); ENG.setModWorth(markValue);
    if (API.worth) { S = {}; setDem(); return; }
    try { await start(saved); } catch (e) { console.error(e); localStorage.setItem('poe2craft.bad', JSON.stringify(saved)); await start(null); }   // set aside, not lost
  }
  /** What a rare with these lines would sell for, as [divines, low end, high end], for a gear step of the plan (window.crWorth below); null when a line cannot be read or nobody shops for it. */
  async function worthOf(base, lines) {
    const t = `Rarity: Rare\nA\n${base}\n--------\nItem Level: 82\n--------\n${lines.join('\n')}`, slug = ENG.detectSlug(t); if (!slug) return null; await ensureGroup(slug);
    try { S = JSON.parse(localStorage.getItem('poe2craft.v1')) || {}; } catch (e) { S = {}; }   // the prices he noted since
    const info = ENG.parseItem(t), v = info.unparsed.length || info.mods.some(x => !x.m) ? 0 : rawWorth(ENG.stateFromInfo(info)) * priceShift(DEM.kind(slug)), D = DIV(); return v > 0 ? [v, rough(v / VAL.span * D), rough(v * 3 * D)] : null;   // the high end is wider than for a sale: a buyer pays what is asked, and how seldom all these lines meet is not in the model
  }
  /** Called by the dashboard when a character's analysis changes: used by "Craft this" on its upgrade list, and by nothing else here. */
  let STATS = null;
  ROOT.__crChars = () => { if (!ENG || !STATS) return; CHARS = API.chars(STATS); };
  /** "Craft this" on the dashboard's upgrade list: start from a white base of the item that upgrade replaces (or the base its
      trade search names) with the search's mods as targets, then plan. Returns a short message, or '' when it worked. */
  ROOT.__crLoad = async (req) => {
    for (let i = 0; i < 40 && !(ENG && CHARS); i++) await new Promise(r => setTimeout(r, 150));
    if (!ENG) return 'The crafting data is still loading: try again in a moment.';
    const ch = ((CHARS && CHARS.characters) || []).find(c => c.id === req.char);
    const ts = ch ? ch.targets.filter(t => t.rank === req.rank) : [];
    const t = ts.find(x => x.gain != null) || ts[0];
    const base = (t && t.base) || req.base;
    if (!base) return 'That upgrade names no item base, so there is nothing to craft from.';
    $('#item-text').value = 'Rarity: Normal\n' + base + '\n--------\nItem Level: ' + (req.ilvl || 82) + '\n';
    S.targets = []; S.copy = null; S.autoTargets = false; S.goal = 'exact'; TRK = null;
    await refreshAll(false);
    if (!STATE) return 'The crafting advisor does not know the base ' + base + '.';
    const fams = ENG.familyList(STATE.slug, STATE.ilvl, STATE.base).filter(f => !f.desecOnly);
    const hi = x => { const n = String(x.txt).match(/\(?([\d.]+)(?:-([\d.]+))?\)?/); return n ? Number(n[2] || n[1]) : 0; };
    const missed = [];
    for (const w of ((t && t.wants) || [])) {
      const f = fams.find(x => x.tiers.some(tt => w.phrases.some(ph => String(tt.txt).toLowerCase().indexOf(ph) >= 0)));
      if (!f) { missed.push(w.label); continue; }
      if (S.targets.some(x => x.fam === f.fam)) continue;
      const ok = w.min == null ? [] : f.tiers.filter(tt => hi(tt) >= w.min).map(tt => tt.tier);
      const worst = Math.max(...f.tiers.map(tt => tt.tier));
      S.targets.push({ fam: f.fam, maxTier: w.min == null ? Math.min(2, worst) : ok.length ? Math.max(...ok) : Math.min(...f.tiers.map(tt => tt.tier)) });
    }
    if (!S.targets.length) { const note = ROOT.__crAutoFill ? ROOT.__crAutoFill() : ''; $('#plan-note').textContent = note || 'No target from that upgrade can roll on ' + base + '.'; }
    else $('#plan-note').textContent = 'From ' + (ch ? ch.name + '\u2019s ' : '') + 'upgrade ' + req.rank + ': a white ' + base + ' with its trade search\u2019s mods as targets.' + (missed.length ? ' Not craftable here: ' + missed.join(', ') + ' (buy those, or they come from runes or implicits).' : '');
    parseCurrent(); renderItem(); renderTargets(); renderExplore(); renderComps(); renderTriage(); persist();
    if (S.targets.length) runPlan(false);
    return '';
  };
  if (API.worth) return boot().then(() => ENG && worthOf);
  ROOT.classList.add('is-empty'); ROOT.innerHTML = MARKUP;
  boot();
};

// ----- dashboard side of the crafting advisor -----
function crObj(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  if (typeof v === 'string' && v.charAt(0) === '{') { try { return JSON.parse(v); } catch (e) { return null; } }
  return null;
}
const CR_WAIT = new Map();
/** Resolves with a dataset's data once it has loaded (reading it starts the load). */
window.crData = crData;   // more.js asks it for the explanations, and loads before it
function crData(id) {
  return new Promise((resolve, reject) => {
    const check = () => {
      const d = dash.data(id);
      if (d.status === 'ok') { if (d.meta && d.meta.fresher) return false; resolve(d.data); return true; }   // the app: tonight's prices are on their way
      if (d.status === 'error' || d.status === 'missing' || d.status === 'declined') { reject(new Error(d.message || id)); return true; }
      return false;
    };
    if (!check()) CR_WAIT.set(id, (CR_WAIT.get(id) || []).concat([check]));
  });
}
dash.onData(() => {
  for (const [id, fns] of [...CR_WAIT]) {
    const left = fns.filter((f) => !f());
    if (left.length) CR_WAIT.set(id, left); else CR_WAIT.delete(id);
  }
});
/** Which bundle holds an item type's mod pool. */
function crBundle(slug) {
  if (/^(Rings|Amulets|Belts)$/.test(slug)) return 'jewellery';
  if (/^(Time-Lost_)?(Emerald|Ruby|Sapphire|Diamond)$/.test(slug)) return 'jewels';
  for (const p of ['Body_Armours', 'Boots', 'Gloves', 'Helmets']) if (slug.indexOf(p) === 0) return p.toLowerCase();
  if (/^(Bucklers|Foci|Quivers)$/.test(slug) || slug.indexOf('Shields') === 0) return 'offhand';
  if (/^(Claws|Daggers|Flails|One_Hand_Axes|One_Hand_Maces|One_Hand_Swords|Sceptres|Spears|Wands)$/.test(slug)) return 'weapons1';
  return 'weapons2';
}
function crGroup(slug) {
  return crData('cr_g_' + crBundle(slug)).then((b) => {
    if (!b || !b[slug]) throw new Error('no mod data for ' + slug);
    return b[slug];
  });
}

/** The estimate for the gear steps on Upgrades, from the crafting page's own model but without opening that page: it reads the prices the player noted and saves nothing. */
let CR_WORTH = null;
window.crWorth = (base, lines) => {
  if (!CR_WORTH) CR_WORTH = window.craftMount(document.createElement('div'), { worth: true, data: crData, group: crGroup, chars: () => null }).then((f) => { if (!f) CR_WORTH = null; return f; });
  return CR_WORTH.then((f) => (f ? f(base, lines) : null));
};

// ----- character targets, built from each character's own upgrade rows (no copy to keep in step) -----
const CR_ALIAS = {
  'to strength': ['to all attributes', 'to strength and dexterity', 'to strength and intelligence'],
  'to dexterity': ['to all attributes', 'to strength and dexterity', 'to dexterity and intelligence'],
  'to intelligence': ['to all attributes', 'to strength and intelligence', 'to dexterity and intelligence'],
  'to fire resistance': ['to all elemental resistances', 'to fire and cold resistances', 'to fire and lightning resistances'],
  'to cold resistance': ['to all elemental resistances', 'to fire and cold resistances', 'to cold and lightning resistances'],
  'to lightning resistance': ['to all elemental resistances', 'to fire and lightning resistances', 'to cold and lightning resistances', 'to lightning and chaos resistances'],
  'to chaos resistance': ['to lightning and chaos resistances', 'to fire and chaos resistances', 'to cold and chaos resistances'],
};
function crWant(id, min, texts) {
  const t = texts[id];
  if (!t) return null;
  const parts = t.split('#');
  const phrase = parts[parts.length - 1].replace(/^%/, '').trim().toLowerCase();
  if (!phrase) return null;
  const label = phrase.replace(/^(increased|to|of|reduced) /, '');
  return { stat: id, label: label.charAt(0).toUpperCase() + label.slice(1), phrases: [phrase].concat(CR_ALIAS[phrase] || []), min: min, unit: /#%/.test(t) ? '%' : '' };
}
function crSlotWord(slot) {
  const x = String(slot || '').toLowerCase();
  return /amulet/.test(x) ? 'amulet' : /ring/.test(x) ? 'ring' : /glove/.test(x) ? 'gloves' : /boot/.test(x) ? 'boots' : /helm/.test(x) ? 'helmet' : /belt/.test(x) ? 'belt' : /body/.test(x) ? 'body' : /weapon/.test(x) ? 'weapon' : '';
}
function crTargets(analysis, texts) {
  const rows = (analysis && analysis.detail && analysis.detail.upgrades) || [];
  const out = [];
  rows.forEach((r) => {
    (r.links || []).forEach((l, i) => {
      let q;
      try { q = JSON.parse(new URL(l.url).searchParams.get('q')); } catch (e) { return; }
      if (!q || !q.query) return;
      const ands = (q.query.stats || []).filter((s) => s.type === 'and').flatMap((s) => s.filters || []);
      const wants = ands.map((f) => crWant(f.id, f.value && f.value.min != null ? f.value.min : null, texts)).filter(Boolean);
      if (!wants.length) return;
      const tf = q.query.filters && q.query.filters.type_filters && q.query.filters.type_filters.filters;
      const g = parseFloat(String(r.gain_dps || '').replace('\u2212', '-'));
      out.push({
        slot: r.slot, slot_word: crSlotWord(r.slot), upgrade: r.upgrade, search: l.label || r.upgrade,
        gain: i === 0 && isFinite(g) ? g : null, rank: r.rank, note: r.detail || '',
        base: q.query.type || null, cat: tf && tf.category ? tf.category.option : null, wants: wants,
      });
    });
  });
  return out.filter((t) => t.slot_word);
}
function crChars(stats) {
  // stats: the trade site's explicit stat id -> mod text (from poe2brain's copy of the official list)
  const texts = stats || {};
  const list = [];
  let latest = '';
  const add = (id, name, a) => {
    const an = crObj(a);
    if (!an) return;
    const targets = crTargets(an, texts);
    if (an.done_at && an.done_at > latest) latest = an.done_at;
    if (targets.length) list.push({ id: id, name: name, gain_word: 'boss DPS', targets: targets });
  };
  const md = dash.data('maindoc');
  if (md.status === 'ok' && md.data && md.data[0]) add('main', md.data[0].name || 'Main character', md.data[0].analysis);
  const up = dash.data('uploads');
  if (up.status === 'ok') (up.data || []).filter((u) => !u.sample).forEach((u) => add(u.id, u.name || 'Character', u.analysis));
  return { built_at: latest || null, characters: list };
}

dash.draw('craft_app', {
  mount(el) {
    el.replaceChildren();
    const host = document.createElement('div');
    host.className = 'cr';
    el.append(host);
    window.craftMount(host, { data: crData, group: crGroup, chars: crChars, icons: () => true });
    return { host };
  },
  update(el, made) {
    // read the character sources so a new analysis redraws the targets
    const md = dash.data('maindoc'), up = dash.data('uploads');
    if (made && made.host && made.host.__crChars && md.status === 'ok' && up.status === 'ok') made.host.__crChars();
  },
});
