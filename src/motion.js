/* ===================== motion.js: movement that says what changed (29 Dec 2026) =====================
   live.js already rolls the headline numbers and folds a ticked step. This adds three more, each after something the player pressed:
   - the mark of the chosen tab or option glides from the old one to the new one
   - when another plan or sort is picked, the steps move from where they were to where they are now, so you see what went up or down
   - on the crafting page the next move steps in when it is a new one
   Nothing on the page itself moves on load, or for someone who asked their system for less motion. What comes before it is the loading screen (local/boot.html), taken away here. */
const mvStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MV_EASE = 'cubic-bezier(.2,.8,.2,1)';
// ----- the mark glides. The lists are drawn again on a press, so the old place is kept as numbers, not as an element
const MV_ON = '.nj-fsw, .nj-tabbtn, .gn-b';
const mvOn = (b) => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true';
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest(MV_ON); if (!b || mvStill() || mvOn(b)) return;
  const g = b.parentElement, was = g && Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)); if (!was) return;
  const r = was.getBoundingClientRect(); if (!r.width) return;
  let n = 0; const wait = () => {
    if (!g.isConnected || n++ > 20) return;
    const now = Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)), q = now && now !== was && now.getBoundingClientRect();
    if (!q || !q.width || Math.abs(q.left - r.left) + Math.abs(q.top - r.top) < 2) { requestAnimationFrame(wait); return; }
    const cs = getComputedStyle(now), solid = !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor); if (!solid) return;   // the underlined tabs keep their line
    now.style.setProperty('--mv-bg', cs.backgroundColor); now.classList.add('mv-g');
    const a = now.animate([{ transform: `translate(${r.left - q.left}px, ${r.top - q.top}px)`, width: r.width + 'px', height: r.height + 'px' }, { transform: 'none', width: q.width + 'px', height: q.height + 'px' }], { duration: 260, easing: MV_EASE, pseudoElement: '::after' });
    const end = () => { now.classList.remove('mv-g'); now.style.removeProperty('--mv-bg'); }; a.onfinish = end; a.oncancel = end;
  };
  requestAnimationFrame(wait);
}, true);
// ----- steps change places
const MV_LISTS = '.nj-nextlist, .upc-list'; let mvUntil = 0, mvAt = new Map(), mvAct = new Map(), mvT = 0;
// where each step sits in its list, whatever is moving at the time
const mvPlaces = () => {
  const m = new Map();
  document.querySelectorAll(MV_LISTS).forEach((l) => {
    if (!l.getClientRects().length) return; const own = l.closest('[data-draw]'), id = (own ? own.dataset.draw + (own.dataset.kind || '') : '') + (l.closest('.nj-panel') && l.closest('.nj-panel').previousElementSibling ? 'b' : 'a');
    const L = l.querySelectorAll(':scope > .upc[data-rank]'); if (L.length) { const t = L[0].offsetTop; L.forEach((c) => m.set(id + '|' + c.dataset.rank, { y: c.offsetTop - t, c })); }
  }); return m;
};
document.addEventListener('click', (e) => {
  if (!e.target.closest || mvStill() || !e.target.closest('.pl3-b, .nj-fsw')) return;
  mvAt = mvPlaces(); mvAct.clear(); mvUntil = performance.now() + 1800;
}, true);
new MutationObserver(() => {
  if (mvT || performance.now() > mvUntil || !mvAt.size) return;
  mvT = requestAnimationFrame(() => {
    mvT = 0; const t = performance.now(), now = mvPlaces(); let k0 = 0;
    now.forEach((n, k) => {
      const w = mvAt.get(k), a = mvAct.get(k), going = a && t - a.t < 440; if ((w && w.c === n.c) || k0++ > 24) return;   // the same element: still on its way, or never moved
      // a list is often drawn twice for one press: the second drawing takes the movement over where the first one was
      const from = going ? a.y : w ? w.y : null, dy = from == null ? null : from - n.y; if (dy != null && (Math.abs(dy) < 4 || Math.abs(dy) > 1600)) return;
      if (!going) mvAct.set(k, { y: from, t });
      const an = n.c.animate(dy == null ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: MV_EASE }); if (going) an.currentTime = t - a.t;
    });
    mvAt = now;
  });
}).observe(document.querySelector('.pg') || document.body, { subtree: true, childList: true });
// ----- crafting: a new next move steps in
let mvMove = '';
new MutationObserver(() => {
  const on = document.querySelector('#craft .cr.trk-on'), t = document.querySelector(on ? '#craft .cr #trk .moves' : '#craft .cr #results .top1 .moves'); if (!t) { if (!document.querySelector('#craft .cr #results > *')) mvMove = ''; return; }
  const li = t.querySelector('li') || t, k = (li.textContent || '').replace(/\s+/g, ' ').slice(0, 90); if (k === mvMove) return;
  const had = mvMove; mvMove = k; if (!had || mvStill()) return;
  li.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: MV_EASE });
}).observe(document.querySelector('#craft') || document.body, { subtree: true, childList: true });
// ----- the loading screen: taken away once the characters are drawn, and not before the logo is in its place and the skeleton has stood for a moment
const BOOT_MIN = 2100;   // from the first line of the logo, in ms. The owner asked for the skeleton to stay a little, also when everything is there (30 Dec 2026)
{ const el = document.getElementById('boot'); let gone = 0;
  if (el) {
    const go = el.querySelector('.lg').getAnimations().find((a) => a.animationName !== undefined), d = -parseFloat(el.style.getPropertyValue('--d')) || 0;
    const left = () => (mvStill() || !go ? 0 : Math.max(0, BOOT_MIN - d - (Number(go.currentTime) || 0)));   // the CSS clock: it began when the screen was first there, not when this ran
    const leave = () => { if (gone) return; gone = 1; document.querySelectorAll('#boot').forEach((x) => { x.classList.add('gone'); setTimeout(() => { x.hidden = true; }, 400); }); };   // hidden and not removed: on the live dashboard a script may not take a part of the page out
    const check = () => {
      // __dashSetup: whether this is the owner, without which the main character is not on Home yet (setup.js)
      if (gone || !(window.__dashSetup || {}).loaded || !['uploads', 'maindoc', 'settings', 'budget'].every((id) => dash.data(id).status !== 'loading')) return;
      // two frames for the cards to draw, then up to 0.7 s for the pictures on screen, so nothing pops in afterwards
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const imgs = Array.from(document.querySelectorAll('.nj-view.on img')).filter((i) => !i.complete && i.getBoundingClientRect().top < innerHeight);
        Promise.race([Promise.all(imgs.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))), new Promise((r) => setTimeout(r, 700))]).then(() => setTimeout(leave, left()));
      }));
    };
    dash.onData(check); check(); window.bootCheck = check; setTimeout(leave, 12000);   // never left on screen if something is slow
  }
}
