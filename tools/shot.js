// Drive a headless Chromium over the DevTools protocol: load a page, run a script, save pictures.
//
//   const { open } = require(__dirname + '/shot.js');
//   const page = await open(file, { width, height, scale, reduce, dark, pin, timeout });
//   await page.eval('js'[, ms])        run a string in the page; rejects with a clear message after ms (default 60 s) instead of hanging.
//                                      An answer of some megabytes is too big for one message: the socket closes, the eval rejects
//                                      saying so, and the page is finished. Use page.pull or page.saveCanvas for anything big.
//   await page.shot(png[, clip])       the page as the browser composites it (clip: { x, y, width, height } in CSS pixels)
//                                      (page.shot and page.saveCanvas make the folder of `png` first if it is not there)
//   await page.saveCanvas(png[, selector or index[, rect]])   one canvas's OWN pixels (rect in canvas pixels), pulled in chunks: no megabyte evals
//   await page.pull('js')              a long string from the page, in chunks
//   await page.send(method, params)    any DevTools command;   page.logs   console lines and exceptions;   await page.close()
//   page.pid, page.profile             the browser's process id and its profile folder
//   require('shot.js').leftovers()     { folders, processes }: profile folders of THIS process's browsers that still exist, and
//                                      live processes that name one (browser, helper or watchdog). Both empty once every page is closed.
//   node shot.js <html file> <js file exporting async (page, args) => {...}>      (the script may export .opts)
//
// NOTHING OUTLIVES THE PROCESS THAT OPENED IT:
//   - close() kills the browser and removes its profile folder; so do exit, SIGINT, SIGTERM and SIGHUP.
//   - a process that is killed outright (kill -9, a tool's timeout, a crash) cannot tidy up, so every browser has a WATCHDOG:
//     a small detached shell, started BEFORE the browser, asleep in `read` on a pipe that only this process holds. The pipe
//     closes the instant this process is gone, however it went. The watchdog then kills every process whose command line
//     names the profile folder as its --user-data-dir (the browser: the folder's random name is the identity, so a
//     recycled pid is never hit) together with that process's children (its gpu, network and renderer helpers, which
//     in fact die by themselves within 0.2 s of it), removes the folder (retrying for up to 10 s) and exits. It uses no CPU while it waits, and close()
//     dismisses it. `pgrep -fl shot-watchdog` lists the ones alive. (POSIX only: it needs /bin/sh, pkill and rm.)
//   - open() also removes, once per process, folders of this tool's own naming (os.tmpdir()/shot-prof-*) that are more than
//     six hours old and that no live process names: what an older shot.js, or a watchdog that was itself killed, left.
//   What it cannot cover: someone killing the watchdog itself and then this process with kill -9; that folder waits six hours.
//
// What changed from the first shot.js (the API did not):
//   - Chromium picks its own debugging port (--remote-debugging-port=0, read back from DevToolsActivePort): no collisions,
//     however many browsers run at once. An explicit { port } is still honoured.
//   - after navigating it waits for the load event, then document.readyState 'complete' and, when the file defines it,
//     window.__kc. No fixed sleep: the page is ready when open() returns, or open() throws saying what never arrived.
//   - the profile folder lives in os.tmpdir(), and browsers and folders are swept even if the script dies.
//   - pin: true installs, BEFORE the page's own script runs, a fixed world:
//       requestAnimationFrame never calls back (the page's own frame loop never paints or moves painter-owned state);
//       Math.random is seeded (window.__seed(n) reseeds it; window.__flat(0.5) makes every call answer 0.5 until the next
//       __seed, for pictures that must not depend on HOW MANY random numbers an earlier painter drew);
//       performance.now and Date.now stand still;
//       storage writes are swallowed.  The real ones stay at window.__real = { now, raf, random }.
//     pin: { raf, random, clock, storage, seed } switches parts off (the profiler needs a real clock: pin: { clock: false }).
//   - flags the profiler needs: --enable-precise-memory-info, --js-flags=--expose-gc.
// The browser: CHROME_BIN if set, else the Playwright headless shell this project has always used.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const BIN = process.env.CHROME_BIN || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PREFIX = 'shot-prof-', STALE = 6 * 3600 * 1000;
const live = new Set();                                   // every browser open now, so none outlives this process
const made = [];                                          // every profile folder this process ever made (leftovers() looks for them)
let swept = false, tidied = false;
// at exit or on a signal: kill, remove, and leave the rest to each watchdog, which wakes as this process ends and
// removes whatever a browser that was still dying kept in its folder
function sweep() { for (const b of live) { try { b.proc.kill('SIGKILL'); } catch (e) {} try { fs.rmSync(b.dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 40 }); } catch (e) {} } live.clear(); }
// The watchdog (see the header). $1 the profile folder, $2 the same with regex characters escaped. 'done' on its pipe
// means close() has already reaped the browser: one look and it goes. End of file with no 'done' means the process
// died: it kills and removes until three looks in a row (0.3 s) find nothing, so a browser that was only just forked
// and had not yet taken its command line is caught too.
const WATCHDOG = 'dir="$1"; pat="user-data-dir=$2"; case "$dir" in */' + PREFIX + '*) ;; *) exit 0 ;; esac; need=3; if read -r word && [ "$word" = done ]; then need=1; fi; clean=0; i=0; ' +
  'while [ "$clean" -lt "$need" ] && [ "$i" -lt 100 ]; do i=$((i+1)); busy=0; mains=$(pgrep -f "$pat"); if [ -n "$mains" ]; then busy=1; kids=""; for p in $mains; do kids="$kids $(pgrep -P "$p")"; done; kill -KILL $mains $kids 2>/dev/null; fi; rm -rf "$dir" 2>/dev/null; [ -e "$dir" ] && busy=1; ' +
  'if [ "$busy" = 1 ]; then clean=0; else clean=$((clean+1)); fi; [ "$clean" -lt "$need" ] && sleep 0.1; done; exit 0';
function watch(b) {
  b.wdGone = true;
  try {
    const wd = spawn('/bin/sh', ['-c', WATCHDOG, 'shot-watchdog', b.dir, b.dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')], { detached: true, stdio: ['pipe', 'ignore', 'ignore'] });
    wd.on('error', () => { b.wdGone = true; }); wd.on('exit', () => { b.wdGone = true; }); wd.stdin.on('error', () => {});
    if (wd.pid) { b.wd = wd; b.wdGone = false; wd.unref(); if (wd.stdin.unref) wd.stdin.unref(); }
  } catch (e) { /* no shell: the browser is still killed by close() and at exit */ }
}
async function dismiss(b) {                               // close() has dealt with the browser: tell its watchdog and see it go
  const wd = b.wd; if (!wd || b.wdGone) return;
  const gone = new Promise((r) => wd.once('exit', r));
  try { wd.stdin.end('done\n'); } catch (e) {}
  await Promise.race([gone, sleep(3000)]);
  if (!b.wdGone) { try { wd.kill('SIGKILL'); } catch (e) {} }
}
// is a folder name on any live process's command line? pgrep answers 0 (yes) or 1 (no); anything else: unknown, so say yes
function named(name) { try { execFileSync('pgrep', ['-f', name], { stdio: 'ignore' }); return true; } catch (e) { return e.status !== 1; } }
function tidy() {
  if (tidied) return; tidied = true;
  let names = []; try { names = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith(PREFIX)); } catch (e) { return; }
  for (const f of names) {
    const full = path.join(os.tmpdir(), f);
    try {
      const st = fs.lstatSync(full); if (!st.isDirectory()) continue;
      let newest = st.mtimeMs; for (const e of fs.readdirSync(full)) { try { newest = Math.max(newest, fs.lstatSync(path.join(full, e)).mtimeMs); } catch (e2) {} }
      if (Date.now() - newest < STALE || named(f)) continue;
      fs.rmSync(full, { recursive: true, force: true, maxRetries: 3, retryDelay: 40 });
    } catch (e) { /* not ours to worry about */ }
  }
}
function leftovers() {
  const folders = [], processes = [];
  for (const b of made) {
    if (fs.existsSync(b.dir)) folders.push(b.dir);
    try { for (const l of execFileSync('pgrep', ['-fl', path.basename(b.dir)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')) if (l.trim()) processes.push(l.trim().replace(/\s+/g, ' ').slice(0, 140)); } catch (e) {}
  }
  return { folders, processes };
}
function guard() {
  if (swept) return; swept = true;
  process.on('exit', sweep);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { sweep(); process.exit(130); });
}
function pinSource(pin) {
  const p = Object.assign({ raf: true, random: true, clock: true, storage: true, seed: 7 }, pin === true ? {} : pin);
  return `(() => { if (window.__real) return;
  window.__real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), random: Math.random };
  ${p.raf ? 'window.requestAnimationFrame = () => 0; window.cancelAnimationFrame = () => {};' : ''}
  ${p.random ? `{ let s = ${p.seed >>> 0}, flat = -1; Math.random = () => { if (flat >= 0) return flat; s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; window.__seed = (n) => { s = n >>> 0; flat = -1; }; window.__flat = (v) => { flat = v; }; }` : 'window.__seed = window.__flat = () => {};'}
  ${p.clock ? 'performance.now = () => 5000; Date.now = () => 1700000000000;' : ''}
  ${p.storage ? 'try { Storage.prototype.setItem = function () {}; Storage.prototype.removeItem = function () {}; Storage.prototype.clear = function () {}; } catch (e) {}' : ''}
  window.__pinned = ${JSON.stringify(p)}; })();`;
}
async function launch(width, height, port) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), PREFIX));
  const b = { proc: null, dir, dead: false, wd: null, wdGone: true }; made.push(b);
  watch(b);                                               // before the browser exists: no browser of ours is ever unwatched
  const proc = spawn(BIN, [`--remote-debugging-port=${port || 0}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  b.proc = proc; live.add(b);
  proc.on('exit', () => { b.dead = true; }); proc.on('error', (e) => { b.dead = true; b.error = e; });
  const portFile = path.join(dir, 'DevToolsActivePort'), until = Date.now() + 20000;
  let wsUrl = null;
  while (!wsUrl && Date.now() < until && !b.dead) {
    await sleep(40);
    let p = port;
    if (!p) { try { p = +fs.readFileSync(portFile, 'utf8').split('\n')[0]; } catch (e) { continue; } if (!p) continue; }
    try { const list = await (await fetch(`http://127.0.0.1:${p}/json`)).json(); const pg = list.find((t) => t.type === 'page'); if (pg) wsUrl = pg.webSocketDebuggerUrl; } catch (e) { /* not listening yet */ }
  }
  if (!wsUrl) { const why = b.error ? String(b.error.message) : b.dead ? 'the browser exited' : 'no DevTools port after 20 s'; await kill(b); throw new Error('shot.js: could not start Chromium (' + why + '): ' + BIN); }
  b.wsUrl = wsUrl; return b;
}
async function kill(b) {
  if (!b.dead) { const gone = new Promise((r) => b.proc.once('exit', r)); try { b.proc.kill(); } catch (e) {} await Promise.race([gone, sleep(2000)]); if (!b.dead) { try { b.proc.kill('SIGKILL'); } catch (e) {} await Promise.race([gone, sleep(1000)]); } }
  for (let i = 0; i < 5; i++) { try { fs.rmSync(b.dir, { recursive: true, force: true }); break; } catch (e) { await sleep(100); } }
  live.delete(b);
  await dismiss(b);
}
async function open(file, { width = 390, height = 760, scale = 2, port = 0, reduce = false, dark = false, pin = false, timeout = 60000 } = {}) {
  guard(); tidy();
  let b; try { b = await launch(width, height, port); } catch (e) { b = await launch(width, height, port); }   // one more try: a machine busy with a dozen browsers can be slow to start one
  const ws = new WebSocket(b.wsUrl);
  try { await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('shot.js: could not connect to the DevTools socket')); }); } catch (e) { await kill(b); throw e; }
  let id = 0, closed = false; const waits = new Map(), logs = [], events = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waits.has(d.id)) { const w = waits.get(d.id); waits.delete(d.id); clearTimeout(w.timer); d.error ? w.j(new Error('shot.js: ' + w.what + ': ' + JSON.stringify(d.error))) : w.r(d.result); }
    else if (d.method === 'Runtime.consoleAPICalled') logs.push(d.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '));
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
    else if (d.method && events.has(d.method)) { const fns = events.get(d.method); events.delete(d.method); for (const f of fns) f(d.params); }
  };
  // the socket closed under a question: the browser died, or the answer was too big for one message (some megabytes).
  // A moment's wait tells which: a browser that died has exited by then. Either way this page is finished.
  ws.onclose = () => { closed = true; const left = Array.from(waits.values()); waits.clear(); for (const w of left) clearTimeout(w.timer);
    if (left.length) setTimeout(() => { for (const w of left) w.j(new Error('shot.js: the DevTools socket closed while waiting for ' + w.what + ': ' + (b.dead ? 'the browser has exited (it crashed or was killed)' : 'the browser is still running, so the answer was most likely too big for one message: for a big result use page.pull or page.saveCanvas') + '. This page is closed; open another')); }, 150); };
  const send = (method, params = {}, ms = timeout) => new Promise((r, j) => {
    if (closed) return j(new Error('shot.js: the page is closed (' + method + ')'));
    const n = ++id, what = method === 'Runtime.evaluate' ? 'eval `' + String(params.expression).replace(/\s+/g, ' ').slice(0, 100) + '`' : method;
    const timer = setTimeout(() => { waits.delete(n); j(new Error('shot.js: no answer in ' + ms + ' ms to ' + what + ' (the page is stuck in a long script, or the answer was too big: use page.pull or page.saveCanvas for big results)')); }, ms);
    waits.set(n, { r, j, timer, what }); ws.send(JSON.stringify({ id: n, method, params }));
  });
  // an event to wait for. The caller may leave before it comes (a navigation that failed): the promise is marked as
  // handled, so its timeout can never become an unhandled rejection that kills the process, and cancel() drops the timer
  const once = (method, ms) => { let t; const p = new Promise((r, j) => { t = setTimeout(() => j(new Error('shot.js: ' + method + ' never came (' + ms + ' ms)')), ms); const fn = (q) => { clearTimeout(t); r(q); }; events.set(method, (events.get(method) || []).concat(fn)); }); p.catch(() => {}); p.cancel = () => clearTimeout(t); return p; };
  const evaluate = async (expr, ms) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, ms || timeout); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  const CHUNK = 400000;
  const pull = async (expr) => { const len = await evaluate(`(async () => { window.__shotBig = String(await (${expr})); return window.__shotBig.length; })()`); let s = ''; for (let i = 0; i < len; i += CHUNK) s += await evaluate(`window.__shotBig.slice(${i}, ${i + CHUNK})`); await evaluate('window.__shotBig = ""; 0'); return s; };
  const page = {
    send, logs, pull, file: path.resolve(file), pid: b.proc.pid, profile: b.dir,
    eval: evaluate,
    async shot(out, clip) { const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(r.data, 'base64')); return out; },
    async saveCanvas(out, which, rect) {
      const pick = typeof which === 'number' ? `document.querySelectorAll('canvas')[${which}]` : `document.querySelector(${JSON.stringify(which || 'canvas')})`;
      const url = await pull(`(() => { const cv = ${pick}; if (!cv) throw new Error('saveCanvas: no such canvas'); const r = ${JSON.stringify(rect || null)}; if (!r) return cv.toDataURL('image/png');
        const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(r.width)); t.height = Math.max(1, Math.round(r.height)); t.getContext('2d').drawImage(cv, Math.round(r.x), Math.round(r.y), t.width, t.height, 0, 0, t.width, t.height); return t.toDataURL('image/png'); })()`);
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); return out;
    },
    async close() { if (closed && !live.has(b)) return; try { ws.close(); } catch (e) {} await kill(b); },
  };
  try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 700 });
    const media = []; if (reduce) media.push({ name: 'prefers-reduced-motion', value: 'reduce' }); if (dark) media.push({ name: 'prefers-color-scheme', value: 'dark' });
    if (media.length) await send('Emulation.setEmulatedMedia', { features: media });
    if (pin) await send('Page.addScriptToEvaluateOnNewDocument', { source: pinSource(pin) });
    const full = path.resolve(file);
    if (!fs.existsSync(full)) throw new Error('shot.js: no such file: ' + full);
    let wantKc = false; try { wantKc = /window\.__kc\s*=/.test(fs.readFileSync(full, 'utf8')); } catch (e) {}
    const loaded = once('Page.loadEventFired', 30000);
    try {
      const nav = await send('Page.navigate', { url: 'file://' + full });
      if (nav.errorText) throw new Error('shot.js: could not load ' + full + ': ' + nav.errorText);
      await loaded;
    } finally { loaded.cancel(); }
    const ready = `document.readyState === 'complete'${wantKc ? ' && !!window.__kc' : ''}${pin ? ' && !!window.__real' : ''}`, until = Date.now() + 30000;
    let ok = false; while (!ok && Date.now() < until) { try { ok = await evaluate(ready, 5000); } catch (e) { ok = false; } if (!ok) await sleep(25); }
    if (!ok) throw new Error('shot.js: ' + full + ' loaded but never became ready (' + ready + ')' + (logs.length ? '; page said: ' + logs.slice(0, 3).join(' | ') : ''));
  } catch (e) { await page.close(); throw e; }
  return page;
}
module.exports = { open, BIN, leftovers };
if (require.main === module) {
  (async () => {
    const [file, script, ...rest] = process.argv.slice(2);
    if (!script) { console.error('usage: node shot.js <html file> <js file exporting async (page, args) => {...}>'); process.exit(2); }
    const fn = require(path.resolve(script));
    const opts = fn.opts || {};
    const page = await open(file, opts);
    try { await fn(page, rest); } finally { if (page.logs.length) console.log('page log:\n' + page.logs.join('\n')); await page.close(); }
  })().catch((e) => { console.error(e); process.exit(1); });
}
