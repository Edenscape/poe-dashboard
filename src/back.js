// ===== Back (30 Dec 2026): a round button at the top left of every page but Home, that stays there while the page moves. On a computer it stands in the menu, where the logo is on Home. It goes to where you came from: the page, the
// character, the tab, a farm, or a page inside Crafting, at the height you left it, and in the end Home. docs/page.md =====
const BK = { b: document.getElementById('nav-back'), L: [], at: null, y: 0, t: 0, busy: false, hold: false };   // L: the places before this one, at: this one, y: how far down it is
const BK_IN = { high: 'p-high', shop: 'p-shop', filter: 'p-filter', sort: 'p-sort' };   // the pages inside Crafting: #btn-<name> opens one and #<name>-done closes it
const BK_NAME = { home: 'Home', craft: 'Craft', strats: 'Strats', settings: 'Settings', level: 'the plan' }, BK_TAB = { overview: 'Overview', upgrades: 'Upgrades', 'try': 'Try', gear: 'Gear', skills: 'Skills', tree: 'Tree' };
function bkInner() { return Object.keys(BK_IN).find((k) => { const e = document.getElementById(BK_IN[k]); return e && !e.hidden; }) || ''; }
function bkPlace() {
  const t = document.querySelector('.nj-tabbtn.on');
  return { v: VIEW, char: VIEW === 'char' ? activeChar() || 'main' : VIEW === 'basic' ? basicId : '', tab: VIEW === 'char' && t ? t.dataset.tab : '', sub: VIEW === 'craft' ? bkInner() : VIEW === 'level' && window.levelPlans ? window.levelPlans.at() : VIEW === 'strats' && window.StratsKit && window.StratsKit.at ? window.StratsKit.at() : '' };
}
const bkSame = (a, b) => a.v === b.v && a.char === b.char && a.tab === b.tab && a.sub === b.sub;
// what scrolls: the window in the app, a frame of the dashboard on the live one
function bkRoll() { for (let e = document.querySelector('.pg'); e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return document.scrollingElement || document.documentElement; }
function bkCheck() {
  if (BK.busy) return; if (BK.hold) { bkShow(); return; }
  const p = bkPlace(); if (!BK.at) { BK.at = p; bkShow(); return; }
  if (bkSame(p, BK.at)) return;
  const quick = Date.now() - BK.t < 200;   // Loot filter on Home opens Crafting and then the filter: one press, so one step back
  if (p.v === 'home') BK.L = []; else if (!quick) { BK.L.push(Object.assign({ y: BK.y }, BK.at)); if (BK.L.length > 30) BK.L.shift(); }
  if (!quick) { BK.t = Date.now(); BK.y = 0; } BK.at = p; bkShow();
}
function bkShow() {
  if (!BK.b) return; const p = BK.L[BK.L.length - 1] || { v: 'home' }, n = p.v === 'char' ? BK_TAB[p.tab] || 'the character' : p.v === 'level' && !p.sub ? 'New character' : BK_NAME[p.v] || 'the character';
  BK.b.hidden = VIEW === 'home'; BK.b.setAttribute('aria-label', 'Back to ' + n); BK.b.title = 'Back to ' + n;
}
function bkGo() {
  BK.L.pop();
  const has = (id) => id === 'main' || (rowsOf('roster') || []).some((c) => c.id === id); let p = BK.L.pop(); while (p && p.char && !has(p.char)) p = BK.L.pop();   // a character removed since
  p = p || { v: 'home', y: 0 }; BK.busy = true;
  try {
    if (p.v === 'char') { const id = p.char === 'main' ? null : p.char; rememberChar(id); setChar(id); selectTab(p.tab); }
    if (p.v === 'basic') { setChar(null); basicId = p.char; dash.draw('basic_view'); }
    if (p.v === 'level' && window.levelPlans) { const d = window.levelPlans.doc; window.levelPlans.show(p.sub && d && d.plans[p.sub] ? p.sub : null); } else showView(p.v);
    if (p.v === 'strats' && window.StratsKit && window.StratsKit.at && window.StratsKit.at() !== p.sub) window.StratsKit.open(p.sub || null);
    if (p.v === 'craft') { const now = bkInner(), b = document.getElementById(p.sub ? 'btn-' + p.sub : now + '-done'); if (now !== p.sub && b) b.click(); }
  } finally { BK.busy = false; }
  if (p.v === 'home') BK.L = [];
  BK.at = bkPlace(); BK.t = 0; BK.y = p.y || 0; bkShow();
  // to the height it was left at, once what draws late is there
  const t0 = Date.now(), roll = () => { if (!bkSame(bkPlace(), BK.at)) return; const r = bkRoll(); r.scrollTop = p.y || 0; if (Math.abs(r.scrollTop - (p.y || 0)) > 4 && Date.now() - t0 < 700) setTimeout(roll, 60); }; requestAnimationFrame(roll);
}
if (BK.b) {
  BK.b.addEventListener('click', bkGo);
  // on a phone out of the page's frames, like the bar at the bottom (navPortal), so it does not drift; on a computer in the menu, which stays in place by itself
  const wide = window.matchMedia('(min-width: 861px)'), put = () => { const m = document.getElementById('gn'), held = document.activeElement === BK.b; if (wide.matches && m) m.prepend(BK.b); else document.body.appendChild(BK.b); if (held) BK.b.focus(); };
  put(); wide.addEventListener('change', put);
  document.addEventListener('scroll', (e) => { const r = bkRoll(); if (e.target === document || e.target === r) BK.y = r.scrollTop; }, { capture: true, passive: true });
  const seen = new MutationObserver(bkCheck);
  document.querySelectorAll('.nj-view, .nj-tab').forEach((e) => seen.observe(e, { attributes: true, attributeFilter: ['hidden'] }));
  const cr = document.getElementById('view-craft'); if (cr) seen.observe(cr, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  window.backHold = (on) => { BK.hold = on; if (on) return; BK.t = 0; bkCheck(); };   // Show me around: its pages are not places to go back to, only the one it started from
  window.backCheck = bkCheck; dash.onData(bkCheck);   // another character picked: nothing on the page is hidden or shown for it
}
