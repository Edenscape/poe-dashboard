// Reads what high-level players use from poe.ninja's public builds pages, for local/data/top_builds.json (see analysis/references/top-trees.md).
// Open https://poe.ninja/poe2/builds/<league>?min-level=96 in a browser, run this in the page, and wait until __done is true (about 4 seconds a page,
// slower while the tab is in the background). Then return JSON.stringify(__R), save it, and run local/tools/top_builds.py on it.
// It opens each page in a hidden frame, one at a time with a pause, and reads the lists the page shows. It calls none of the site's own endpoints.
const LEAGUE = location.pathname.split('/')[3], MIN = 96,   // the league of the page it runs in
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.__R = { league: LEAGUE }; window.__E = []; window.__done = false;
async function one(cls, skill) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:1300px;height:900px;opacity:0.01;pointer-events:none;z-index:-1';
  f.src = '/poe2/builds/' + LEAGUE + '?class=' + encodeURIComponent(cls) + (skill ? '&skills=' + encodeURIComponent(skill) : '') + '&min-level=' + MIN; document.body.append(f);
  try {
    let d; for (let i = 0; i < 80; i++) { await wait(250); d = f.contentDocument; if (d && [...d.querySelectorAll('h2')].some((h) => /Anointed/.test(h.textContent)) && d.querySelectorAll('nav li[data-filter-key]').length > 40) break; }
    await wait(500); const n = ((d.querySelector('main') || {}).innerText || '').match(/Found ([\d,]+)/), out = { n: n ? +n[1].replace(/,/g, '') : null, gaps: [] };
    for (const h of d.querySelectorAll('nav h2')) {
      const t = h.textContent; if (/Traits|Pale Sov|Squire/.test(t)) continue;
      const sec = h.closest('section'), li = () => [...sec.querySelectorAll('li[data-filter-key]')]; if (!li().length) continue;
      let sc = li()[0]; while (sc && sc !== sec && getComputedStyle(sc).overflowY !== 'auto') sc = sc.parentElement;
      const L = {}, ix = {}, most = t === 'Items' ? 80 : 30, next = () => { let i = 0; while (ix[i]) i++; return i; };
      const take = () => { let low = false; for (const x of li()) { const pc = parseFloat(x.innerText.trim().split('\n').pop()); L[x.dataset.filterKey] = pc; ix[x.dataset.reactWindowIndex] = 1; if (pc < 4) low = true; } return low; };
      let low = take();   // the lists only hold the rows in view: scroll until the shares drop under 4%
      while (!low && next() < most && sc && next() * 36 < sc.scrollHeight - 4) {
        const w = next(); sc.scrollTop = Math.max(0, w * 36 - 36); sc.dispatchEvent(new Event('scroll')); let ok = false;
        for (let k = 0; k < 30; k++) { await wait(50); low = take(); if (ix[w]) { ok = true; break; } }
        if (!ok) { out.gaps.push(t + w); break; }
      }
      out[t] = Object.fromEntries(Object.entries(L).filter((e) => e[1] >= 4).sort((a, b) => b[1] - a[1]));
    }
    return out;
  } finally { f.remove(); }
}
// skills that are pressed beside the main one, not builds of their own
const BESIDE = /Herald|Shroud|Mark$|Weakness|Despair|Vulnerability|Enfeeble|Temporal|Cry$|Intimidate|Offering|Roar|Link$|Raise Shield|Frost Wall|Eclipse|Time (Freeze|Snap)|Sigil|Mana Tempest|Armour$|Into The Shadows|Engage$|Demon Form|Powered by|Archon|Hollow Focus|Blood Pool|Deception|Embrace|Charged Staff|Wild Protector|Snap$|Bone Cage/;
(async () => {
  const cls = [...document.querySelectorAll('[role=listbox] [role=option]')].map((o) => [o.children[0].textContent.trim(), parseFloat(o.textContent.match(/([\d.]+)%/)[1])]).filter((c) => c[1] > 0).map((c) => c[0]);
  const get = async (c, s) => { const k = s ? c + '|' + s : c; try { window.__R[k] = await one(c, s); } catch (e) { window.__E.push(k + ': ' + e); } await wait(1100); };
  for (const c of cls) await get(c);
  for (const c of cls) { const r = window.__R[c]; if (r) for (const [s] of Object.entries(r['Main Skills'] || {}).filter((e) => e[1] >= 15 && !BESIDE.test(e[0]) && r.n * e[1] / 100 >= 40).slice(0, 6)) await get(c, s); }
  window.__done = true;
})();
