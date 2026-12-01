/* Mini DJ — uBlock Origin's scriptlets, from their source files to text. Run by shields.cjs in a CHILD process under Node's permission
   model: it may read the folder of downloaded files and nothing else (no network, no writes, no processes), and it runs them in a vm
   context with nothing of Node in it. What it prints is what Brave's build puts in resources.json: each scriptlet's name, aliases,
   dependencies and its function's source text.
     node --permission --allow-fs-read=<dir>/* shields-ubo.cjs <dir>   → JSON on stdout
   The folder holds src/js/resources/<x>.js as <x>.js and src/js/<x>.js as up--<x>.js (shields.cjs downloads them so). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.argv[2];
const names = fs.readdirSync(dir).filter(n => /^[\w-]+\.js$/.test(n));
const src = Object.fromEntries(names.map(n => [n, fs.readFileSync(path.join(dir, n), 'utf8')]));
/* a file's import specifier → the local name of the file it means */
const remoteOf = n => (n.startsWith('up--') ? n.slice(4).replace(/--/g, '/') : 'resources/' + n);
const localOf = r => (r.startsWith('resources/') ? r.slice(10) : 'up--' + r.replace(/\//g, '--'));
const resolve = (from, spec) => localOf(path.posix.normalize(path.posix.join(path.posix.dirname(remoteOf(from)), spec)));
const IMPORT = /^\s*import\s+(?:([\s\S]*?)\s+from\s+)?['"]([^'"]+)['"];?/gm;

/* the modules become one script, each after the modules it imports (the order ES modules run in) */
const order = [], state = {};
const visit = n => { if (state[n] || !src[n]) return; state[n] = 1;
  for (const m of src[n].matchAll(IMPORT)) visit(resolve(n, m[2]));
  for (const m of src[n].matchAll(/^\s*export\s+[\s\S]*?from\s+['"]([^'"]+)['"]/gm)) visit(resolve(n, m[1]));
  order.push(n); };
visit('scriptlets.js'); names.slice().sort().forEach(visit);

/* each module in its own scope, as ES modules are: its imports read from the modules that ran before it, its exports returned.
   The functions' own text is never touched (only `export` before a declaration goes), so toString() gives uBlock's source. */
const wrap = n => {
  const exported = [];
  let body = src[n]
    .replace(IMPORT, (all, what, spec) => { const from = JSON.stringify(resolve(n, spec)); if (!what) return '';
      const ns = what.match(/^\*\s+as\s+([\w$]+)$/); if (ns) return `const ${ns[1]} = __m[${from}];`;
      const parts = [], def = what.match(/^([\w$]+)\s*(?:,|$)/); if (def) parts.push(`default: ${def[1]}`);
      const named = what.match(/\{([\s\S]*)\}/); if (named) for (const x of named[1].split(',').map(s => s.trim()).filter(Boolean)) { const a = x.split(/\s+as\s+/); parts.push(a[1] ? `${a[0]}: ${a[1]}` : a[0]); }
      return `const { ${parts.join(', ')} } = __m[${from}];`; })
    .replace(/^\s*export\s*\{([^}]*)\}\s*;?/gm, (all, list) => { for (const x of list.split(',').map(s => s.trim()).filter(Boolean)) { const a = x.split(/\s+as\s+/); exported.push(a[1] ? `${a[1]}: ${a[0]}` : a[0]); } return ''; })
    .replace(/^(\s*)export\s+default\s+/gm, '$1const __default__ = ')
    .replace(/^(\s*)export\s+(?:async\s+)?(const|let|var|function\*?|class)\s+([\w$]+)/gm, (all, sp, kind, name) => { exported.push(name); return all.replace(/export\s+/, ''); });
  if (/const __default__ = /.test(body)) exported.push('default: __default__');
  return `__m[${JSON.stringify(n)}] = (function () {\n${body}\n;return { ${exported.join(', ')} };\n})();`;
};
const code = 'const __m = {};\n' + order.map(wrap).join('\n') + '\n;__m["base.js"].registeredScriptlets;';
const list = vm.runInNewContext(code, Object.create(null), { timeout: 10000, filename: 'ubo-resources.js' });
const out = [];
for (const d of list) {
  if (!d || typeof d.fn !== 'function' || !d.name) continue;
  /* uBlock marks a few ISOLATED (rmnt, rpnt…): Brave ships them too and runs them in the page; so does this */
  out.push({ name: d.name, aliases: Array.isArray(d.aliases) ? d.aliases : [], dependencies: (d.dependencies || []).map(x => (typeof x === 'function' ? x.details && x.details.name : x)).filter(Boolean),
    src: Function.prototype.toString.call(d.fn) });
}
process.stdout.write(JSON.stringify(out));
