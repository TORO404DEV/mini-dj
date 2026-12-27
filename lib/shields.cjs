/* Mini DJ — SHIELDS: Brave's ad blocker, for the player's own browser tab, in any Chromium (Chrome, Edge…) — Brave not required.

   Brave Shields are three things, all of them open:
     1. FILTER LISTS — uBlock Origin's filters, EasyList, EasyPrivacy and Brave's own lists, as Brave's catalog lists them
        (brave/adblock-resources: filter_lists/list_catalog.json, the lists marked default_enabled).
     2. RESOURCES — the «scriptlets» the lists call by name (##+js(json-prune-fetch-response, …)) plus neutral files to redirect to
        (noop.js, 1x1.gif…). Brave ships uBlock Origin's scriptlets plus its own (brave-video-bg-play…) in one resources.json.
     3. THE ENGINE — adblock-rust, which decides which scriptlets and which CSS a page gets and which requests are blocked.
   This file is 3, rewritten in JS for the pages this player opens (YouTube), working from 1 and 2:

     WHERE 1 AND 2 COME FROM, in order:
       a. the Brave installed on this PC (its components in «User Data»): the very files Brave uses, byte for byte;
       b. otherwise the same public sources Brave builds them from: its catalog's lists, its resources.json (Brave's own scriptlets)
          and uBlock Origin's scriptlets (github.com/gorhill/uBlock src/js/resources). uBlock's files are code: they are turned into
          text in a CHILD process with Node's permission model on (it may read that one folder and nothing else: no network, no
          other file, no processes), never in this server.
       Refreshed once a day; the result for YouTube is kept in dataDir/shields/ so a start without network still blocks.

     WHAT IT APPLIES on youtube.com, the way adblock-rust does:
       - scriptlets: every `##+js(name, args…)` whose domains include the page, minus `#@#+js(…)` exceptions; each with its
         dependencies (`.fn` resources) once, in one bundle that runs before YouTube's own scripts (Page.addScriptToEvaluateOnNewDocument);
       - cosmetic CSS: the page's own `##selector` rules (procedural ones are left out), minus `#@#selector`;
       - network: `||host^`, `|`, `*`, `^` and /regex/ patterns with $domain, $third-party, $important, resource types,
         `@@` exceptions, $badfilter and $redirect (answered with the neutral resource). Requests are paused through DevTools'
         Fetch domain only for the Google hosts a YouTube page talks to — never googlevideo.com (the music itself).

   Licences: this file is MIT like the rest. The lists and resources are DOWNLOADED at run time, never shipped here, under their own
   licences (uBlock Origin GPLv3, EasyList CC BY-SA 3.0 / GPLv3, Brave's MPL-2.0). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
const request = require('./net.cjs');

const CATALOG_URL = 'https://raw.githubusercontent.com/brave/adblock-resources/master/filter_lists/list_catalog.json';
const BRAVE_RES_URL = 'https://raw.githubusercontent.com/brave/adblock-resources/master/dist/resources.json';
const UBO_API = 'https://api.github.com/repos/gorhill/uBlock/contents/src/js/resources';
const UBO_RAW = 'https://raw.githubusercontent.com/gorhill/uBlock/master/src/js/resources/';
const RES_COMPONENT = 'mfddibmblmbccpadfndgakiopmmhebop', CATALOG_COMPONENT = 'gkboaolpopklhgplhaaiboijnklogmbc';
const HOSTS = ['www.youtube.com', 'youtube.com', 'm.youtube.com', 'music.youtube.com'];   // the pages this player opens
const PAGE_HOST = 'www.youtube.com';
const DAY = 24 * 3600e3;
/* the hosts whose requests are paused and judged: what a YouTube page loads besides the music (googlevideo.com is never paused) */
const FETCH_PATTERNS = ['youtube.com', 'google.com', 'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com',
  'googletagmanager.com', 'google-analytics.com', 'gstatic.com', 'ytimg.com', 'ggpht.com', 'googleapis.com', 'youtube-nocookie.com']
  .flatMap(h => [`*://${h}/*`, `*://*.${h}/*`]).map(urlPattern => ({ urlPattern, requestStage: 'Request' }));

/* ── where Brave keeps its components ── */
function braveUserData() {
  const h = os.homedir();
  return process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || path.join(h, 'AppData', 'Local'), 'BraveSoftware', 'Brave-Browser', 'User Data')
    : process.platform === 'darwin' ? path.join(h, 'Library', 'Application Support', 'BraveSoftware', 'Brave-Browser')
    : path.join(h, '.config', 'BraveSoftware', 'Brave-Browser');
}
const vcmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
/* the newest installed version of a component that has that file */
function componentFile(ud, id, file) {
  try { const dir = path.join(ud, id); const vs = fs.readdirSync(dir).filter(v => /^\d+(\.\d+)*$/.test(v) && fs.existsSync(path.join(dir, v, file))).sort(vcmp);
    return vs.length ? path.join(dir, vs[vs.length - 1], file) : ''; } catch (e) { return ''; }
}

/* ── which hosts a rule's domain list covers ── */
/* `youtube.com`, `www.youtube.com`, the entity `youtube.*`, `*`; anything else (regex, `>>`, paths) is not ours */
function hostMatches(entry, host) {
  if (entry === '*') return true;
  if (/[/>\\[]/.test(entry)) return false;
  if (entry.endsWith('.*')) { const base = entry.slice(0, -2); const m = ('.' + host).match(new RegExp('\\.' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.([a-z]{2,}(\\.[a-z]{2,})?)$')); return !!m; }
  return host === entry || host.endsWith('.' + entry);
}
/* a list of domains (comma or |): does it apply to the host? null = it names no host at all (generic) */
function domainsApply(list, host, sep = ',') {
  const parts = list.split(sep).map(s => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const neg = parts.filter(p => p[0] === '~').map(p => p.slice(1)), pos = parts.filter(p => p[0] !== '~');
  if (neg.some(e => hostMatches(e, host))) return false;
  return pos.length ? pos.some(e => hostMatches(e, host)) : true;
}

/* ── a scriptlet's arguments, as uBlock reads them: comma-separated, `\,` is a comma, quotes ('', "", ``) keep text as it is ── */
function scriptletArgs(s) {
  const out = []; let i = 0;
  while (i <= s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    let v = '';
    const q = s[i];
    if (q === "'" || q === '"' || q === '`') {
      let j = i + 1; while (j < s.length && !(s[j] === q && s[j - 1] !== '\\')) j++;
      v = s.slice(i + 1, j).split('\\' + q).join(q); i = j + 1;
      while (i < s.length && s[i] !== ',') i++;
    } else {
      let j = i; while (j < s.length && !(s[j] === ',' && s[j - 1] !== '\\')) j++;
      v = s.slice(i, j).trim().replace(/\\,/g, ','); i = j;
    }
    out.push(v); i++;
    if (i > s.length) break;
  }
  return out;
}

/* ── reading the lists: only what concerns the pages this player opens ── */
const PROCEDURAL = /:(has-text|-abp-|upward|xpath|remove|style|matches-|min-text-length|watch-attr|others|if|if-not|nth-ancestor|remove-attr|remove-class|spath|shadow)\b|^[\^+]/;
const UNSUPPORTED_OPT = /^(removeparam|csp|replace|permissions|header|uritransform|urlskip|denyallow|to|method|ipaddress|redirect-rule|empty|mp4|popup|popunder|genericblock|generichide|ghide|ehide|elemhide|specifichide|shide|cname|inline-script|inline-font|strict1p|strict3p|all|webrtc|object|object-subrequest)$/;
const TYPES = { script: 'script', image: 'image', stylesheet: 'stylesheet', css: 'stylesheet', xmlhttprequest: 'xhr', xhr: 'xhr', media: 'media', font: 'font',
  subdocument: 'subdocument', frame: 'subdocument', websocket: 'websocket', ping: 'ping', beacon: 'ping', other: 'other', document: 'document', doc: 'document', fetch: 'xhr' };

function extract(text, acc) {
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line[0] === '!' || line[0] === '[') continue;
    /* cosmetic and scriptlets: domains##…, domains#@#… */
    const cm = line.match(/^([^#\s]*?)(#@?#)(.+)$/);
    if (cm) {
      const [, doms, sep, body] = cm, exc = sep === '#@#';
      const applies = doms ? HOSTS.some(h => domainsApply(doms, h)) : null;
      if (body.startsWith('+js(') && body.endsWith(')')) {
        if (applies === false || (!exc && !applies)) continue;   // a scriptlet needs a host of ours (uBlock ignores generic ones)
        const inner = body.slice(4, -1), args = scriptletArgs(inner), name = args.shift() || '';
        (exc ? acc.jsExc : acc.js).push({ name, args, raw: inner, doms });
      } else if (!body.startsWith('+') && doms && applies && !PROCEDURAL.test(body)) {
        (exc ? acc.cssExc : acc.css).add(body);
      }
      continue;
    }
    if (/^[^#]*#[$?%@]/.test(line) && !line.includes('$')) continue;   // AdGuard and procedural syntaxes we do not run
    acc.net.push(line);
  }
}

/* ── network rules → matchers, indexed by a token so a URL only tests the few rules that could match it ── */
function compileNet(lines) {
  const bad = new Set(), rules = [];
  for (const l of lines) if (/[$,]badfilter\b/.test(l)) bad.add(l.replace(/,badfilter\b|\$badfilter\b/, '').replace(/\$$/, ''));
  for (let line of lines) {
    if (bad.has(line) || /badfilter/.test(line)) continue;
    const exc = line.startsWith('@@'); if (exc) line = line.slice(2);
    let pat = line, opts = '';
    const di = line.lastIndexOf('$');
    if (di > 0 && !/^\/.*\/$/.test(line) && !(line.startsWith('/') && line.lastIndexOf('/') > di)) { pat = line.slice(0, di); opts = line.slice(di + 1); }
    const r = { exc, important: false, third: 0, types: null, notTypes: null, redirect: '', matchCase: false };
    let ok = true;
    for (const o0 of opts ? opts.split(',') : []) {
      const o = o0.trim(), neg = o[0] === '~', k = (neg ? o.slice(1) : o).split('=')[0].toLowerCase(), v = o.includes('=') ? o.slice(o.indexOf('=') + 1) : '';
      if (k === 'domain' || k === 'from') { const a = domainsApply(v, PAGE_HOST, '|'); if (a === false) { ok = false; break; } r.domains = v; }
      else if (k === 'third-party' || k === '3p') r.third = neg ? -1 : 1;
      else if (k === 'first-party' || k === '1p') r.third = neg ? 1 : -1;
      else if (k === 'important') r.important = true;
      else if (k === 'match-case') r.matchCase = true;
      else if (k === 'redirect') r.redirect = v.split(':')[0];
      else if (TYPES[k]) { const t = TYPES[k]; if (neg) (r.notTypes = r.notTypes || new Set()).add(t); else (r.types = r.types || new Set()).add(t); }
      else if (UNSUPPORTED_OPT.test(k) || k) { ok = false; break; }   // an option this engine does not run: the rule is left out, never half-applied
    }
    if (!ok || !pat || pat === '*' || pat === '|' || pat === '||') continue;
    let re, token = '';
    try {
      if (pat.length > 2 && pat.startsWith('/') && pat.endsWith('/')) re = new RegExp(pat.slice(1, -1), r.matchCase ? '' : 'i');
      else {
        let s = pat, pre = '', post = '';
        if (s.startsWith('||')) { pre = '^[a-z][a-z0-9+.-]*:\\/+(?:[^/?#]*\\.)?'; s = s.slice(2); }
        else if (s.startsWith('|')) { pre = '^'; s = s.slice(1); }
        if (s.endsWith('|')) { post = '$'; s = s.slice(0, -1); }
        re = new RegExp(pre + s.replace(/[.+?${}()[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\^/g, '(?:[^\\w.%-]|$)') + post, r.matchCase ? '' : 'i');
        /* its token: the longest run of letters/digits that is not next to a * or a loose edge (so it is a whole token of the URL) */
        const t = pat.toLowerCase();
        for (const m of t.matchAll(/[a-z0-9%]{2,}/g)) { const a = m.index, b = a + m[0].length, L = t[a - 1], R = t[b];
          const leftOk = L !== undefined && L !== '*', rightOk = (R !== undefined && R !== '*') || (R === undefined && t.endsWith('|'));
          if (leftOk && rightOk && m[0].length > token.length) token = m[0]; }
      }
    } catch (e) { continue; }
    r.re = re; r.token = token; rules.push(r);
  }
  const idx = new Map();
  for (const r of rules) { const k = r.token; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(r); }
  return { idx, n: rules.length };
}
const site = h => { const p = String(h || '').split('.'); return p.slice(-(p.length > 2 && /^(co|com|org|net|gov|edu|ac)$/.test(p[p.length - 2]) ? 3 : 2)).join('.'); };
const CDP_TYPE = { Document: 'document', Stylesheet: 'stylesheet', Image: 'image', Media: 'media', Font: 'font', Script: 'script', XHR: 'xhr', Fetch: 'xhr',
  Ping: 'ping', WebSocket: 'websocket', CSPViolationReport: 'other', Manifest: 'other', Other: 'other', Prefetch: 'other', EventSource: 'xhr', SignedExchange: 'other' };
/* block · redirect · allow, for one request of a YouTube page */
function decide(NET, url, type) {
  const u = url.toLowerCase(), tokens = new Set(['', ...(u.match(/[a-z0-9%]{2,}/g) || [])]);
  let host = ''; try { host = new URL(url).hostname; } catch (e) { return null; }
  const third = site(host) !== site(PAGE_HOST);
  const fits = r => (!r.types || r.types.has(type)) && !(r.notTypes && r.notTypes.has(type)) && !(r.third === 1 && !third) && !(r.third === -1 && third)
    && (!r.domains || domainsApply(r.domains, PAGE_HOST, '|') !== false) && r.re.test(url);
  let block = null, allow = null;
  for (const t of tokens) for (const r of NET.idx.get(t) || []) {
    if (!fits(r)) continue;
    if (r.exc) { if (!allow || r.important) allow = r; } else if (!block || (r.important && !block.important) || (r.redirect && !block.redirect)) block = r;
  }
  if (!block) return null;
  if (allow && !(block.important && !allow.important)) return null;
  return block;
}

/* ── the scriptlet bundle for the page, as adblock-rust assembles it ── */
function bundle(rules, excs, RES) {
  const byName = new Map(); for (const r of RES) { byName.set(r.name, r); for (const a of r.aliases || []) byName.set(a, r); }
  const find = n => byName.get(n) || byName.get(n + '.js') || null;
  if (excs.some(e => !e.name)) return { code: '', n: 0, missing: [] };   // #@#+js() turns them all off
  const off = new Set(excs.map(e => e.raw.replace(/\s+/g, ' ')));
  const seen = new Set(), deps = [], calls = [], missing = new Set(), done = new Set();
  const addDeps = r => { for (const d of r.dependencies || []) { if (seen.has(d)) continue; seen.add(d); const x = byName.get(d); if (!x) { missing.add(d); continue; } addDeps(x); deps.push(x.src); } };
  for (const rule of rules) {
    const key = rule.raw.replace(/\s+/g, ' '); if (off.has(key) || done.has(key)) continue; done.add(key);
    const r = find(rule.name); if (!r) { missing.add(rule.name); continue; }
    addDeps(r);
    const fm = r.src.replace(/^(\s*\/\/[^\n]*\n|\s*\/\*[\s\S]*?\*\/)*/, '').match(/^\s*function\s+([\w$]+)\s*\(/);
    if (fm) { if (!seen.has(r.name)) { seen.add(r.name); deps.push(r.src); } calls.push(`try { ${fm[1]}(${rule.args.map(a => JSON.stringify(a)).join(', ')}); } catch (e) {}`); }
    else { let s = r.src; rule.args.forEach((a, i) => { s = s.split(`{{${i + 1}}}`).join(a.replace(/[\\'"]/g, '\\$&')); }); calls.push(`try { ${s}\n} catch (e) {}`); }
  }
  const code = calls.length ? `(function () { if (!/(^|\\.)(youtube\\.com|youtube-nocookie\\.com)$/.test(location.hostname)) return; var scriptletGlobals = {};\n${deps.join('\n')}\n${calls.join('\n')}\n})();` : '';
  return { code, n: calls.length, missing: [...missing] };
}

module.exports = function shields({ dataDir, mode = 'auto', log = () => {} }) {   // mode: auto (Brave on this PC, else public) · local · public · off
  const DIR = path.join(dataDir, 'shields'), CACHE = path.join(DIR, `youtube-${mode}.json`);
  if (mode !== 'off') try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) {}
  let ST = null, NET = null, loading = null, blocked = 0, redirected = 0;
  let scriptId = '';

  const get = async (url, as = 'text') => { const r = await request(url, { headers: { 'User-Agent': 'mini-dj' } }); if (r.status !== 200) throw new Error(url + ' → HTTP ' + r.status); return as === 'json' ? JSON.parse(r.text) : r.text; };
  const resOf = list => list.map(x => ({ name: x.name, aliases: x.aliases || [], dependencies: x.dependencies || [], mime: (x.kind && x.kind.mime) || x.mime || 'application/javascript',
    content: x.content || '', src: x.src || ((x.kind && x.kind.mime || 'application/javascript') === 'application/javascript' ? Buffer.from(x.content || '', 'base64').toString('utf8') : '') }));

  /* a. Brave on this PC */
  function fromLocalBrave() {
    const ud = braveUserData(), rf = componentFile(ud, RES_COMPONENT, 'resources.json'), cf = componentFile(ud, CATALOG_COMPONENT, 'list_catalog.json');
    if (!rf || !cf) return null;
    const cat = JSON.parse(fs.readFileSync(cf, 'utf8')), texts = [];
    for (const l of cat) { if (!l.default_enabled || (l.platforms && !l.platforms.some(p => /WINDOWS|MAC|LINUX|DESKTOP/i.test(p)))) continue;
      const id = l.list_text_component && l.list_text_component.component_id, f = id && componentFile(ud, id, 'list.txt'); if (f) texts.push(fs.readFileSync(f, 'utf8')); }
    if (!texts.length) return null;
    return { source: 'brave-local', texts, res: resOf(JSON.parse(fs.readFileSync(rf, 'utf8'))) };
  }
  /* b. the public sources Brave builds them from */
  async function fromPublic() {
    const cat = await get(CATALOG_URL, 'json'), urls = [];
    for (const l of cat) { if (!l.default_enabled || (l.platforms && !l.platforms.some(p => /WINDOWS|MAC|LINUX|DESKTOP/i.test(p)))) continue; for (const s of l.sources || []) if (s.url && !urls.includes(s.url)) urls.push(s.url); }
    const texts = (await Promise.all(urls.map(u => get(u).catch(e => { log('lista no descargada: ' + u); return ''; })))).filter(Boolean);
    const braveRes = resOf(await get(BRAVE_RES_URL, 'json'));
    const ubo = await uboScriptlets();
    const have = new Set(braveRes.map(r => r.name));
    return { source: 'public', texts, res: [...braveRes, ...ubo.filter(r => !have.has(r.name))] };
  }
  /* uBlock Origin's scriptlets, turned into text by a child process that may only read their folder */
  async function uboScriptlets() {
    const dir = path.join(DIR, 'ubo'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    /* src/js/resources/*.js, and whatever they import from src/js (saved as up--<name>.js), as far as the imports go */
    const files = (await get(UBO_API, 'json')).filter(f => f.type === 'file' && /^[\w-]+\.js$/.test(f.name)).map(f => 'resources/' + f.name);
    const local = r => (r.startsWith('resources/') ? r.slice(10) : 'up--' + r.replace(/\//g, '--'));
    const done = new Set(), queue = [...files];
    while (queue.length) {
      const batch = queue.splice(0).filter(r => !done.has(r)); batch.forEach(r => done.add(r));
      await Promise.all(batch.map(async r => { const text = await get(UBO_RAW.replace(/resources\/$/, '') + r); fs.writeFileSync(path.join(dir, local(r)), text);
        for (const m of text.matchAll(/\b(?:import|from)\s+['"](\.\.?\/[\w./-]+\.js)['"]/g)) { const to = path.posix.normalize(path.posix.join(path.posix.dirname(r), m[1])); if (!to.startsWith('..') && !done.has(to)) queue.push(to); } }));
      if (done.size > 80) throw new Error('uBlock: demasiados archivos');
    }
    const major = Number(process.versions.node.split('.')[0]), perm = major >= 23 ? '--permission' : '--experimental-permission';
    const out = await new Promise((ok, no) => execFile(process.execPath, [perm, '--allow-fs-read=' + dir + path.sep + '*', '--allow-fs-read=' + path.join(__dirname, 'shields-ubo.cjs'), path.join(__dirname, 'shields-ubo.cjs'), dir],
      { timeout: 60000, maxBuffer: 64 * 1024 * 1024, env: process.versions.electron ? { ELECTRON_RUN_AS_NODE: '1' } : {} }   /* in the desktop app the child is Electron running as Node (Node 24: --permission works there too) */, (e, so, se) => e ? no(new Error('uBlock: ' + (se || e.message).slice(0, 300))) : ok(so)));
    return JSON.parse(out).map(x => ({ name: x.name, aliases: x.aliases || [], dependencies: x.dependencies || [], mime: 'application/javascript', content: '', src: x.src }));
  }

  /* the part for YouTube, kept on disk */
  function build(src) {
    const acc = { js: [], jsExc: [], css: new Set(), cssExc: new Set(), net: [] };
    for (const t of src.texts) extract(t, acc);
    const b = bundle(acc.js, acc.jsExc, src.res);
    const css = [...acc.css].filter(s => !acc.cssExc.has(s));
    const redirects = {}; for (const r of src.res) if (r.mime !== 'application/javascript' || /^noop|google|amazon|doubleclick|prebid|popads|scorecard|chartbeat|outbrain|optimizely|nobab|fingerprint/.test(r.name)) { redirects[r.name] = { mime: r.mime, content: r.content || Buffer.from(r.src || '').toString('base64') }; for (const a of r.aliases) redirects[a] = redirects[r.name]; }
    return { at: Date.now(), source: src.source, script: b.code, scriptlets: b.n, missing: b.missing, css: css.length ? `(function(){ if (!/(^|\\.)youtube\\.com$/.test(location.hostname)) return; const s = document.createElement('style'); s.textContent = ${JSON.stringify(css.map(c => c + '{display:none!important}').join('\n'))}; (document.head || document.documentElement).appendChild(s); })();` : '',
      cssRules: css.length, net: acc.net, redirects };
  }

  async function load(force) {
    if (mode === 'off') return null;
    if (loading) return loading;
    loading = (async () => {
      if (!ST) { try { const c = JSON.parse(fs.readFileSync(CACHE, 'utf8')); if (c && c.script != null) { ST = c; NET = compileNet(c.net); } } catch (e) {} }
      if (!force && ST && Date.now() - ST.at < DAY) return ST;
      let src = null;
      if (mode !== 'public') { try { src = fromLocalBrave(); } catch (e) { log('Brave local: ' + e.message); } }
      if (!src && mode !== 'local') { try { src = await fromPublic(); } catch (e) { log('fuentes públicas: ' + e.message); } }
      if (!src) return ST;
      const next = build(src); NET = compileNet(next.net); ST = next;
      try { fs.writeFileSync(CACHE + '.tmp', JSON.stringify(ST)); fs.renameSync(CACHE + '.tmp', CACHE); } catch (e) {}
      log(`escudos listos (${ST.source}): ${ST.scriptlets} scriptlets, ${ST.cssRules} reglas CSS, ${NET.n} reglas de red`);
      return ST;
    })().finally(() => { loading = null; });
    return loading;
  }
  if (mode !== 'off') setInterval(() => load(true).catch(() => {}), DAY).unref();

  /* into a DevTools session of a tab: the bundle before YouTube's scripts, and the network judged */
  async function attach(send) {
    if (mode === 'off') return false;
    await load().catch(() => {});
    if (!ST) return false;
    if (scriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId }).catch(() => {});
    const r = await send('Page.addScriptToEvaluateOnNewDocument', { source: ST.script + '\n' + ST.css }).catch(() => null);
    scriptId = r && r.identifier || '';
    await send('Fetch.enable', { patterns: FETCH_PATTERNS }).catch(() => {});
    return true;
  }
  /* one paused request: blocked, answered with a neutral resource, or let through — always answered, or the page would hang */
  function paused(p, send) {
    let d = null; try { d = NET && decide(NET, p.request.url, CDP_TYPE[p.resourceType] || 'other'); } catch (e) {}
    if (!d) { send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {}); return; }
    const res = d.redirect && ST.redirects[d.redirect];
    if (res) { redirected++; send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: res.mime }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: res.content }).catch(() => {}); return; }
    blocked++; send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
  }
  const status = () => ({ on: !!ST, source: ST ? ST.source : '', scriptlets: ST ? ST.scriptlets : 0, css: ST ? ST.cssRules : 0, rules: NET ? NET.n : 0, blocked, redirected, updated: ST ? ST.at : 0 });
  return { load, attach, paused, status };
};
module.exports._test = { scriptletArgs, domainsApply, compileNet, decide, extract, bundle };
