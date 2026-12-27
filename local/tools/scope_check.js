#!/usr/bin/env node
/* scope_check.js <file.js> [<file.js> ...], in the order the page loads them: the live dashboard runs each script file in a scope of its own.
   What is seen there: a file can use the functions of every file, and the let, const and class of files that loaded BEFORE it, but not the let,
   const or class of a file that loads AFTER it. A browser loading the files as plain scripts shares them all, so the page test passes while the
   live page breaks (27 Dec 2026: the owner's main character vanished, because main.js read a let of more.js).
   Prints one line per fault: "<file> reads <name>, a let/const/class of <other file>". Exit 1 when there is one. Needs terser (npm i -g terser). */
const fs = require('fs'), path = require('path');
let T; try { T = require('terser'); } catch (e) { try { T = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'terser')); } catch (e2) { console.log('skip: terser is not installed'); process.exit(0); } }
(async () => {
  const files = process.argv.slice(2), own = {}, wants = {};
  for (const f of files) {
    const r = await T.minify(fs.readFileSync(f, 'utf8'), { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } });
    if (r.error) { console.log(f + ': ' + r.error); process.exit(2); }
    const top = r.ast; top.figure_out_scope({});
    own[f] = new Set(); wants[f] = new Set();
    top.variables.forEach((d, name) => { const k = d.orig[0] && d.orig[0].TYPE; if (k === 'SymbolLet' || k === 'SymbolConst' || k === 'SymbolClass' || k === 'SymbolDefClass') own[f].add(name); });
    top.globals.forEach((d, name) => wants[f].add(name));
  }
  let bad = 0;
  files.forEach((f, i) => wants[f].forEach((n) => files.slice(i + 1).forEach((g) => { if (own[g].has(n)) { bad++; console.log(path.basename(f) + ' reads ' + n + ', a let/const/class of ' + path.basename(g) + ', which loads after it: the live dashboard cannot see it there. Share it on window, or make it a var or a function.'); } })));
  if (!bad) console.log('ok: no file reads a let, const or class of a file that loads after it (' + files.length + ' files)');
  process.exit(bad ? 1 : 0);
})();
