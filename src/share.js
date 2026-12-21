/* ===================== Your own copy: each player owns a copy of this dashboard, and their own Claude analyses into it =====================
   Added 21 Dec 2026. Only the owner's Claude can write analyses into a dashboard, so a friend gets a copy of their own.
   The copy is made by the friend's Claude from data/team/copy_kit (its guide and list of parts), which also updates a copy later.
   The copy's main.js has DASH_URL set to the copy's own address, so isCopy() tells the two apart. */
const ORIGIN_SLUG = '75fcd5a4-11ae-44eb-a6fe-172c345d4928';
const ORIGIN_URL = 'https://claude.ai/artifact/' + 'Fa3Bx4ezu4ntCkEJmwDQeB';
function isCopy() { return DASH_URL !== ORIGIN_URL; }
function copyPrompt(update) {
  if (update) return 'Update my copy of the PoE2 characters dashboard (' + DASH_URL + ') from the original (' + ORIGIN_URL + ', slug ' + ORIGIN_SLUG + '). ' +
    'Read the document data/team/copy_kit in the original and follow its guide, in update mode.';
  return 'Make me my own copy of the PoE2 characters dashboard at ' + ORIGIN_URL + ' (slug ' + ORIGIN_SLUG + '). ' +
    'Read the document data/team/copy_kit in it and follow its guide.';
}
let copyChatOpened = false;
/* Call straight from the click, before any await, or the browser may block the new tab. */
function openCopyChat(update) {
  const txt = copyPrompt(update);
  try { navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) { /* copy is optional */ }
  let w = null;
  try { w = window.open('https://claude.ai/new?q=' + encodeURIComponent(txt), '_blank', 'noopener'); } catch (e) { w = null; }
  copyChatOpened = true;
  toast(w ? 'A Claude chat opened with the request written: send it.' : 'The prompt is copied: paste it into a new Claude chat.');
  dash.draw('own_copy');
}
/* A real link, not window.open: a page inside Claude may not open windows from script, but a link the person
   presses opens. The click also copies the prompt, in case the new chat does not fill it in. */
function copyBtn(label, update, cls) {
  const a = make('a', cls || 'pg-btn', label);
  a.href = 'https://claude.ai/new?q=' + encodeURIComponent(copyPrompt(update));
  a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.addEventListener('click', () => {
    try { navigator.clipboard.writeText(copyPrompt(update)).catch(() => {}); } catch (e) { /* copy is optional */ }
    copyChatOpened = true;
    toast('The prompt is copied too: if no chat opened, paste it into a new Claude chat.');
    dash.draw('own_copy'); dash.draw('welcome');
  });
  return a;
}
function promptBtn(update) {
  const b = make('button', 'pg-btn', 'Copy the prompt'); b.type = 'button';
  b.addEventListener('click', () => copyText(copyPrompt(update), 'Prompt copied. Paste it into a new Claude chat.'));
  return b;
}
dash.draw('own_copy', (el) => {
  el.replaceChildren();
  const p = (t, c) => el.append(make('p', c || 'pg-sub', t));
  const row = make('div', 'nj-setctl');
  if (isCopy()) {
    p('This is your own copy. Your characters, analyses and settings are kept here, and your Claude writes its analyses straight into it.');
    p('The original gets new features and fresh item prices. To bring them into this copy, ask your Claude to update it: your characters and analyses are left as they are.');
    row.append(copyBtn('Update my copy', true, 'pg-btn nj-btn'), promptBtn(true));
    el.append(row);
    const a = make('a', 'nj-chatlink', 'Open the original'); a.href = ORIGIN_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
    el.append(a);
    return;
  }
  if (ownerView()) {
    p('Only your Claude can write analyses into this dashboard. A friend who wants their characters analysed gets a copy of their own: their Claude makes it from this one and analyses into it, and the copy can be updated from here later.');
    p('Before they start, share this dashboard with them by name (Share, then add them): Claude can copy the item and crafting data only from a dashboard shared with that person. They then press Make my own copy in this panel, or you send them the prompt.');
    p('A copy has the page, the crafting data, prices and the analysis guide. It has none of your characters, your Duelist, notes or settings.', 'nj-setnote');
    row.append(promptBtn(false));
    el.append(row);
    return;
  }
  p('Only the owner\u2019s Claude can save analyses here. Make your own copy and your own Claude can add, analyse and update your characters in it, with the same crafting advisor and prices.');
  p('Your Claude makes the copy in a few minutes. It needs the owner to have shared this dashboard with you by name; if they haven\u2019t, Claude will say so.', 'nj-setnote');
  row.append(copyBtn('Make my own copy', false, 'pg-btn nj-btn'), promptBtn(false));
  el.append(row);
  if (copyChatOpened) el.append(make('p', 'nj-setnote pg-good', 'Once Claude has finished, open the link it gives you: that copy is yours.'));
});
