// ===== What a running analysis already knows (31 Dec 2026): under its progress bar, before the result is whole =====
// analysis.progress.early, written by ahead.py (the build's own numbers) and autoplan.py (the plan, once it is chosen and measured). Only what the result will say too: a find that may still
// drop out of the plan is not shown. Reasons, trade-offs, searches and what-ifs come with the result. docs/page.md, What a running analysis already knows
const earlyWords = (l) => String(l).replace(/^(Is|Are|Have|Has|Do you have|Do you use|Did) (the |you |your )?/, '').replace(/\?$/, '');
dash.draw('an_early', (box) => {
  box.replaceChildren(); const M = metaRow(), p = M && M.status === 'running' && asObj(M.progress), E = p && asObj(p.early); if (!E || !(E.dps > 0)) return;
  const P = asObj(E.plan), big = (v) => (v >= 1e6 ? d3.format('.3~s')(v) : fmtInt(v)), S = P && Array.isArray(P.steps) ? P.steps : null, h = make('p', 'er-f'), tags = (d, e) => { const g = make('span', 'gts'); if (Math.abs(d || 0) >= 0.05) g.append(gainTag(d, 'DPS')); if (Math.abs(e || 0) >= 0.05) g.append(gainTag(e, 'EHP')); return g; };
  h.append(make('b', 'num', big(E.dps)), ' boss DPS with ' + (E.skill || 'your main skill') + ', ', make('b', 'num', fmtInt(E.ehp)), ' EHP');
  box.append(make('h2', 'pg-h2', S && S.length ? 'Your plan' : 'Measured so far'), h);
  if (Array.isArray(E.counts) && E.counts.length) box.append(make('p', 'pg-note', 'Counted as up on a boss: ' + E.counts.map(earlyWords).join(', ') + '.'));
  if (!S) { box.append(make('p', 'pg-note', 'From Path of Building, for a boss fight. Your upgrades come next, once they are measured together.')); return; }
  if (!S.length) { box.append(make('p', null, 'Nothing measured clearly better inside your budget.')); return; }
  const ol = make('ol', 'er-l');
  S.forEach((s) => { const li = make('li'), t = make('span', 'er-n'); t.append(make('b', null, s.n)); const c = s.cost === 'Free' ? 'free' : s.max > 0 ? 'up to ' + s.max + ' div' : ''; if (c) t.append(make('span', 'pg-note', c)); li.append(t, tags(s.dps, s.ehp)); ol.append(li); });
  const all = make('p', 'er-a'); all.append(make('span', null, S.length > 1 ? 'All ' + S.length + ' together' : 'What it comes to'), tags(P.dps, P.ehp));
  box.append(ol, all, make('p', 'pg-note', (p.by === 'app' ? 'These steps stay as they are.' : 'Claude still goes over these steps, so one may change.') + ' The reasons, trade-offs, searches and what-ifs load with the full result.'));
});
