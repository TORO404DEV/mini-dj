/* Mini DJ's tests: runs the scenes, prints each check and leaves with 1 if one fails (a scene that breaks is one that fails; the others go on) */
'use strict';
const out = [];
const check = (c, got, want) => out.push({ c, ok: JSON.stringify(got) === JSON.stringify(want), got: JSON.stringify(got), want: JSON.stringify(want) });
async function report(name, parts, only = process.env.SCENE) {
  for (const [title, f] of parts) if (!only || title.includes(only)) try { await f(); } catch (e) { check(title + ': reached its end', String((e && e.stack) || e), ''); }
  const bad = out.filter(r => !r.ok); for (const r of out) if (!r.ok || process.env.VERBOSE) console.log((r.ok ? '  ok    ' : '  FAILS ') + r.c + (r.ok ? '' : `\n         got  ${r.got}\n         want ${r.want}`));
  console.log(`${name}: ${out.length - bad.length} of ${out.length} right`); process.exitCode = bad.length ? 1 : 0;
}
module.exports = { check, report };
