#!/usr/bin/env node
/* scope_check.js <file.js> [<file.js> ...], in the order the page loads them: the live dashboard runs each script file in a scope of its own.
   What is seen there: a file can use what files that loaded BEFORE it declare, functions, let, const and class, but nothing of a file that loads AFTER it,
   functions included, unless that file puts it on window (functions: seen on the live page 30 Dec 2026, the menu's mark never left Home, as a call
   behind "typeof x === 'function'" is skipped without an error). A browser loading the files as plain scripts shares them all, so the page test passes while the
   live page breaks (27 Dec 2026: the owner's main character vanished, because main.js read a let of more.js).
   Prints one line per fault: "<file> reads <name>, a let/const/class (or function) of <other file>". Exit 1 when there is one. Needs terser (npm i -g terser). */
const fs = require('fs'), path = require('path');
let T; try { T = require('terser'); } catch (e) { try { T = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'terser')); } catch (e2) { console.log('skip: terser is not installed'); process.exit(0); } }
(async () => {
  const files = process.argv.slice(2), own = {}, fn = {}, wants = {};
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8'), shared = new Set(Array.from(text.matchAll(/window\.(\w+)\s*=(?!=)/g), (m) => m[1]));
    const r = await T.minify(text, { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } });
    if (r.error) { console.log(f + ': ' + r.error); process.exit(2); }
    const top = r.ast; top.figure_out_scope({});
    own[f] = new Set(); fn[f] = new Set(); wants[f] = new Set();
    top.variables.forEach((d, name) => { const k = d.orig[0] && d.orig[0].TYPE; if (k === 'SymbolLet' || k === 'SymbolConst' || k === 'SymbolClass' || k === 'SymbolDefClass') own[f].add(name); else if (k === 'SymbolDefun' && !shared.has(name)) fn[f].add(name); });
    top.globals.forEach((d, name) => wants[f].add(name));
  }
  let bad = 0;
  files.forEach((f, i) => wants[f].forEach((n) => files.slice(i + 1).forEach((g) => { if (own[g].has(n)) { bad++; console.log(path.basename(f) + ' reads ' + n + ', a let/const/class of ' + path.basename(g) + ', which loads after it: the live dashboard cannot see it there. Share it on window.'); } else if (fn[g].has(n) && !files.slice(0, i + 1).some((h) => fn[h].has(n))) { bad++; console.log(path.basename(f) + ' calls ' + n + ', a function of ' + path.basename(g) + ', which loads after it: the live dashboard cannot see it there. Add window.' + n + ' = ' + n + ' to that file.'); } })));
  if (!bad) console.log('ok: no file reads a variable or calls a function of a file that loads after it (' + files.length + ' files)');
  process.exit(bad ? 1 : 0);
})();
