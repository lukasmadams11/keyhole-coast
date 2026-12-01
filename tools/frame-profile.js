// node frame-profile.js <html> [W H]                      the cost of a frame, split by painter (a report, exit 0)
// node frame-profile.js <before.html> <after.html> [W H]  is 'after' dearer a frame than 'before'? PASS, FAIL or NO VERDICT
//      env: LIMIT=5 (percent), CAP=240 (seconds a comparison may spend before it gives up on steadiness), CHUNK=30 (frames),
//           CHUNKS=12 (chunks a browser, before any extra), STAT=low|mean|q25, VERBOSE=1 (every STAT side by side), SEED=222,
//           START=45 (first leg), MAXCHUNKS=160; alone only: WINDOWS=4, FRAMES=600, HEAP=1
// RUN IT WITH THE MACHINE TO ITSELF. It measures milliseconds; anything else that is busy is in the measurement. It no longer
// FAILS because of that (see NO VERDICT), but it can only say PASS or FAIL when the machine lets it.
// Time, on the 18-core machine it was proved on: a comparison at both sizes took 80 to 100 s with nothing else of ours running
// and 87 to 128 s beside other heavy work. A size that cannot tell keeps taking chunks until its share of CAP is spent, so the
// longest run is about CAP seconds plus the first chunks of the sizes still to come. Alone, one build at both sizes: 97 s.
//
// What is measured. Canvas calls are recorded and rasterised later, so the only true measure is a timed copy of the build
// (made in os.tmpdir(), removed afterwards, never shipped) whose render() reads one pixel back after every painter. A frame
// here is two 120 Hz steps, render, and those forced flushes, in a busy flight (every upgrade, from leg 45, a new flight after
// each crash) in a world with no frame loop of the page's own and seeded random (shot.js pin, real clock). Sizes: 360x640 and
// 1400x640 at device scale 2 (or the one size given), lively and under reduced motion (hooks.calm).
// Software rasteriser in headless Chromium: it ranks painters and catches regressions; it is not phone milliseconds.
// A painter is any call in render() at four spaces' indent whose name has paint, Paint, draw, Draw, fx or Fx in it, or starts
// with feel, sleet, skid or npc: name a new painter that way and it gets its own row.
//
// Alone (one build): prints the tables, a last line 'PROFILE <file> | ...' to keep, and the seconds it took; exits 0.
//
// Comparing (two builds). FOUR browsers for each size: two of 'before' (A1, A2) and two of 'after' (B1, B2), all flying the
// same seeded flight, so chunk c is the same frames in all four. They are timed a CHUNK of frames at a time, in turn, and the
// turn order rotates (A1 B1 B2 A2, B1 A1 A2 B2, A2 B2 B1 A1, B2 A2 A1 B1) so no build is always first or always last.
//   The figure for a chunk in a browser is the mean of the CHEAPER HALF of its frame times (STAT=low): load only ever adds
//   time, so the cheap half is what the build costs and the dear half is where the machine's other work lands.
//   change = the middle (median over chunks) of the pair ratio (B1 + B2) / (A1 + A2): each chunk is judged against the same
//            frames of the other build, timed within the same second or two.
//   noise  = the largest of three things the run measures about ITSELF, none of which can come from the builds differing:
//            A2 against A1 and B2 against B1 (the same build, the same frames, the same seconds: median over chunks), and
//            twice the standard error of the change, taken from the spread over chunks of the two mixed pairings
//            (A2 + B1) / (A1 + B2) and (A2 + B2) / (A1 + B1), in which any real difference between the builds cancels.
//   A size is TOO DEAR when change - noise > LIMIT and noise <= LIMIT / 2; it is ok when change + noise <= LIMIT; otherwise
//   it CANNOT TELL, and more chunks are taken (four at a time, the flight goes on) until it can or its share of CAP is spent.
//   UNLESS A SIZE JUDGED EARLIER IN THE RUN IS ALREADY TOO DEAR (the sizes are judged in the order printed): the run is then a
//   FAIL whatever this size would have said, so no more chunks are taken for it and it is printed as it stands after its
//   first CHUNKS chunks. (Extra chunks also stop at MAXCHUNKS chunks, and when a page throws.) On the last line a size that
//   cannot tell is marked UNSTEADY when its noise is more than half the limit, and CANNOT TELL when the noise is small
//   enough but the change sits within the noise of the limit.
// The last line, and the exit code:
//   PROFILE: PASS ...        exit 0   every size is ok: 'after' is at most LIMIT percent dearer, noise included.
//   PROFILE: FAIL ...        exit 1   at least one size is TOO DEAR: dearer than LIMIT by more than the noise, on a steady
//                                     machine (noise at most half the limit). Believe it: the same build against itself, in
//                                     the same seconds, agreed to within the noise printed.
//   PROFILE: NO VERDICT ...  exit 2   no size is too dear and at least one cannot tell: the machine was too unsteady (its
//                                     noise is printed), or the change sits within the noise of the limit. Nothing is known
//                                     about the build: run it again with the machine quiet. NOT a pass.
//   PROFILE: ERROR ...       exit 3   the tool could not run (bad arguments, no render(), a browser died), OR A PAGE THREW:
//                                     'PROFILE: ERROR the page threw N errors (first: ...)'. Every uncaught error a page throws
//                                     while it is timed (a timer, an event: the 'EXCEPTION ...' lines shot.js keeps) is
//                                     counted, alone and comparing alike; the size it happened at is printed as far as it got,
//                                     the sizes after it are not run, and no PASS, FAIL or 'PROFILE <file> |' line is given:
//                                     milliseconds of a page that throws are not a profile of the game. An error the page
//                                     catches itself, or only prints with console.error, is not counted.
// What it does not judge: single painters, p95 and p99 are printed, never failed (a painter that is dear only now and then
// moves the dear half of a chunk, which the judged figure leaves out on purpose; read the 'mean' row and the p99 row for it).
// A change smaller than the noise of a quiet machine (0.3 to 1.3 percent here) cannot be seen at all, and a real change between
// LIMIT and LIMIT + noise gets NO VERDICT, not FAIL (slow.html at 1400 wide, +5 to +6 percent, is such a case).
// The verdict rests on the first CHUNKS x CHUNK frames of the flight (360 frames, six seconds of flying, unless a size had to
// take more): a painter that is idle in those seconds is not in the verdict. CHUNKS=40 looks further and takes three times as long.
// Four browsers are open at once for each size (the old tool opened two).
const fs = require('fs'), os = require('os'), path = require('path');
const { world } = require(__dirname + '/kc-world.js');
const args = process.argv.slice(2), files = args.filter((a) => /\.html?$/i.test(a)), nums = args.filter((a) => /^\d+$/.test(a)).map(Number);
if (!files.length || files.length > 2) { console.error('usage: node frame-profile.js <html> [W H]   or   node frame-profile.js <before.html> <after.html> [W H]'); console.log('PROFILE: ERROR bad arguments'); process.exit(3); }
const env = (n, d) => (+process.env[n] > 0 ? +process.env[n] : d);
const COMPARE = files.length === 2, sizes = nums.length ? [[nums[0], nums[1] || 640]] : [[360, 640], [1400, 640]];
const WINDOWS = env('WINDOWS', 4), FRAMES = env('FRAMES', 600), SEED = env('SEED', 222), START = env('START', 45), LIMIT = env('LIMIT', 5);
const CHUNK = env('CHUNK', 30), BASE = env('CHUNKS', 12), MORE = 4, MAXCHUNKS = env('MAXCHUNKS', 160), CAP = env('CAP', 240), STAT = process.env.STAT || 'low';
const PAINTER = /^    (\w*(?:[pP]aint|[dD]raw|[fF]x)\w*|feel\w+|sleet\w+|skid\w+|npc\w+)\((.*?)\);(.*)$/;
const made = [];
// every uncaught error a page threw while it was timed, with where; any at all makes the run an ERROR (exit 3)
const threw = [], isThrow = (l) => String(l).startsWith('EXCEPTION');
const noteThrows = (page, where) => { for (const l of page.logs.filter(isThrow)) threw.push(String(l).split('\n')[0] + ', in ' + where); };
const THREW = () => `PROFILE: ERROR the page threw ${threw.length} error${threw.length === 1 ? '' : 's'} (first: ${threw[0]}). Nothing above is a verdict: a page that throws is not measured`;
function timedCopy(htmlPath, dir, tag) {                  // wrap each painter call in render() with a clock and a flush
  const src = fs.readFileSync(htmlPath, 'utf8').split('\n');
  const a = src.findIndex((l) => l.startsWith('  function render(mix) {')); let b = a;
  if (a < 0) throw new Error('no "  function render(mix) {" in ' + htmlPath);
  while (!src[b].startsWith('  }')) b++;
  let n = 0; const names = [];
  for (let i = a; i < b; i++) {
    const m = src[i].match(PAINTER);
    if (!m) continue;
    let key = m[1] + (m[1] === 'paintSwell' || m[1] === 'npcPaint' ? m[2].replace(/[^0-9]/g, '').slice(-1) : m[1] === 'paintBits' ? (m[2].includes('true') ? 'Water' : 'Air') : '');
    while (names.includes(key)) key += '_';
    names.push(key); src[i] = `    __t = performance.now(); ${m[1]}(${m[2]}); g.getImageData(0, 0, 1, 1); __P.t[${n}] += performance.now() - __t;`; n++;
  }
  if (!n) throw new Error('no painters found in render() of ' + htmlPath);
  const first = src.findIndex((l, i) => i > a && l.includes('__P.t[0]'));
  src[first] = '    __P.head += performance.now() - __t0; ' + src[first].trim();
  src[a] += ' const __t0 = performance.now(); let __t;';
  let last = b; while (!src[last].includes('__P.t[' + (n - 1) + ']')) last--;
  src[last] += ' const __t1 = performance.now();';
  src[b] = '    g.getImageData(0, 0, 1, 1); __P.tail += performance.now() - __t1; __P.total += performance.now() - __t0; __P.frames++;\n  }';
  const iife = src.findIndex((l) => l.startsWith('(() => {'));
  if (iife < 0) throw new Error('no "(() => {" to hang the counters on in ' + htmlPath);
  src.splice(iife + 1, 0, `  const __P = window.__P = { names: ${JSON.stringify(names)}, t: new Float64Array(${n}), head: 0, tail: 0, total: 0, frames: 0, reset() { this.t.fill(0); this.head = this.tail = this.total = 0; this.frames = 0; } };`);
  const out = path.join(dir, 'timed-' + tag + '.html');
  fs.writeFileSync(out, src.join('\n')); made.push(out);
  return { out, names };
}
const PAGE = `(() => {
  window.restart = (seed) => begin(seed, { levels: 'all', startAt: window.startAt });
  window.oneWindow = (frames, each) => {
    const P = window.__P, now = () => performance.now(); P.reset(); let stepMs = 0, crashes = 0, fog = 0, squall = 0; const ft = new Float64Array(frames);
    for (let f = 0; f < frames; f++) {
      if (S.mode !== 'playing') { crashes++; restart(window.seed = window.seed + 1); }
      const a = now(); pilot(); pilot(); const b = now(); k.render(); ft[f] = now() - a; stepMs += b - a;
      fog += S.fog > 0.05 ? 1 : 0; squall += S.squall > 0.05 ? 1 : 0;
    }
    const s = Array.from(ft).sort((x, y) => x - y), painters = {}; P.names.forEach((n, i) => { painters[n] = P.t[i] / frames; });
    return JSON.stringify({ frame: s.reduce((u, v) => u + v, 0) / frames, p50: s[frames >> 1], p95: s[Math.floor(frames * 0.95)], p99: s[Math.floor(frames * 0.99)], max: s[frames - 1], step2: stepMs / frames, render: P.total / frames, head: P.head / frames, tail: P.tail / frames, painters, crashes, fog: fog / frames, squall: squall / frames, legs: S.threaded, at: S.t.toFixed(3) + '/' + S.camX.toFixed(1) + '/' + window.seed, ft: each ? Array.from(ft, (v) => Math.round(v * 1000) / 1000) : undefined });
  };
  window.heap = () => { if (typeof gc !== 'function' || !performance.memory) return 'no gc'; const m = () => performance.memory.usedJSHeapSize; const md = (fn) => { const d = []; for (let i = 0; i < 21; i++) { gc(); const a = m(); fn(); const b = m(); if (b >= a) d.push((b - a) / 20); } d.sort((x, y) => x - y); return Math.round(d[d.length >> 1]); };
    return JSON.stringify({ step2: md(() => { for (let i = 0; i < 20; i++) { pilot(); pilot(); } }), render: md(() => { for (let i = 0; i < 20; i++) k.render(); }), mode: S.mode }); };
  return 'ok';
})()`;
async function start(copy, W, H, calm) {
  const page = await world(copy, { width: W, height: H, scale: 2, pin: { clock: false } });   // a real clock; everything else pinned
  try { await page.eval(PAGE); await page.eval(`k.hooks.calm = ${!!calm}; window.seed = ${SEED}; window.startAt = ${START}; restart(${SEED}); for (let i = 0; i < 240; i++) { pilot(); if (i % 2) k.render(); } 'ok'`); } catch (e) { await page.close(); throw e; }
  return page;
}
const f2 = (v) => (v === undefined || Number.isNaN(v) ? '-' : v.toFixed(2)), mean = (rows, f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
const median = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return !n ? NaN : n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
async function alone(file, dir) {
  const { out, names } = timedCopy(file, dir, 'a'), summary = [], t0 = Date.now();
  console.log('frame-profile ' + path.resolve(file) + '   (' + WINDOWS + ' windows of ' + FRAMES + ' frames, seed ' + SEED + ', from leg ' + START + ')');
  for (const [W, H] of sizes) for (const calm of [0, 1]) {
    if (threw.length) break;                              // a page threw at the size before: stop, the last line says so
    const page = await start(out, W, H, calm);
    try {
      const rows = []; for (let w = 0; w < WINDOWS; w++) rows.push(JSON.parse(await page.eval(`oneWindow(${FRAMES})`, 300000)));
      const busiest = rows.reduce((a, b) => (b.frame > a.frame ? b : a)), label = `${W}x${H}@2 ${calm ? 'calm  ' : 'lively'}`;
      console.log(`\n${label}  ${page.info.replace(/^world ready: /, '').split(', mode')[0]}   fog ${f2(mean(rows, (r) => r.fog))} squall ${f2(mean(rows, (r) => r.squall))} of frames, crashes ${rows.reduce((s, r) => s + r.crashes, 0)}`);
      console.log(`  frame ms: mean ${f2(mean(rows, (r) => r.frame))}  p50 ${f2(mean(rows, (r) => r.p50))}  p95 ${f2(mean(rows, (r) => r.p95))}  p99 ${f2(mean(rows, (r) => r.p99))}  max ${f2(Math.max(...rows.map((r) => r.max)))}   two steps ${f2(mean(rows, (r) => r.step2))}  render+raster ${f2(mean(rows, (r) => r.render))}   busiest window: mean ${f2(busiest.frame)} p99 ${f2(busiest.p99)}`);
      const per = names.map((n) => [n, mean(rows, (r) => r.painters[n]), busiest.painters[n]]).concat([['(head: palette, beat, camera)', mean(rows, (r) => r.head), busiest.head], ['(tail: rain, streaks, pops, mist)', mean(rows, (r) => r.tail), busiest.tail]]).sort((a, b) => b[1] - a[1]);
      console.log('  painter                              mean ms   busiest');
      for (const [n, m, b] of per) console.log('  ' + n.padEnd(34) + f2(m).padStart(8) + f2(b).padStart(10));
      const pick = (n) => { const p = per.find((x) => x[0] === n); return p ? f2(p[1]) : '-'; };
      summary.push(`${W}${calm ? 'c' : 'l'} frame ${f2(mean(rows, (r) => r.frame))} p99 ${f2(mean(rows, (r) => r.p99))} sky ${pick('paintSky')} coast ${pick('paintCoast')} bird ${pick('paintBird')} fog ${pick('paintFog')}`);
      if (process.env.HEAP) console.log('  bytes allocated per frame: ' + await page.eval('heap()', 300000));
      if (page.logs.length) console.log('  page log: ' + page.logs.slice(0, 5).join(' | '));
      noteThrows(page, `${path.basename(file)} at ${label.trim()}`);
    } finally { await page.close(); }
  }
  if (threw.length) { console.log('\n' + THREW()); return 3; }
  console.log('\nPROFILE ' + path.basename(file) + ' | ' + summary.join(' | ') + ' | ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  return 0;
}
// the figure for one chunk of frame times
const STATS = {
  low: (ft) => { const s = ft.slice().sort((x, y) => x - y), n = Math.max(1, s.length >> 1); let t = 0; for (let i = 0; i < n; i++) t += s[i]; return t / n; },
  mean: (ft) => ft.reduce((u, v) => u + v, 0) / ft.length,
  q25: (ft) => ft.slice().sort((x, y) => x - y)[Math.floor(ft.length * 0.25)],
};
// rows[browser][chunk], browsers in the order A1 A2 B1 B2: the change, the run's own noise, and what can be said
function judge(rows, stat) {
  const n = rows[0].length, x = rows.map((r) => r.map((w) => STATS[stat](w.ft)));
  const lr = (f) => { const o = []; for (let c = 0; c < n; c++) o.push(Math.log(f(x[0][c], x[1][c], x[2][c], x[3][c]))); return o; };
  const pc = (v) => (Math.exp(v) - 1) * 100, mad = (a) => { const m = median(a); return median(a.map((v) => Math.abs(v - m))); };
  const change = pc(median(lr((a1, a2, b1, b2) => (b1 + b2) / (a1 + a2))));
  const selfA = Math.abs(pc(median(lr((a1, a2) => a2 / a1)))), selfB = Math.abs(pc(median(lr((a1, a2, b1, b2) => b2 / b1))));
  const spread = Math.max(mad(lr((a1, a2, b1, b2) => (a2 + b1) / (a1 + b2))), mad(lr((a1, a2, b1, b2) => (a2 + b2) / (a1 + b1))));
  const se2 = 2 * 1.2533 * 1.4826 * spread / Math.sqrt(n) * 100;          // twice the standard error of a median of n such ratios, percent
  const noise = Math.max(selfA, selfB, se2), steady = noise <= LIMIT / 2;
  const verdict = change - noise > LIMIT && steady ? 'dear' : change + noise <= LIMIT ? 'ok' : '?';
  return { n, change, selfA, selfB, se2, noise, steady, verdict, before: median(x[0].map((v, c) => (v + x[1][c]) / 2)), after: median(x[2].map((v, c) => (v + x[3][c]) / 2)) };
}
async function compare(fa, fb, dir) {
  const A = timedCopy(fa, dir, 'before'), B = timedCopy(fb, dir, 'after'), said = [], t0 = Date.now(); let dear = 0, unsure = 0;
  const configs = []; for (const [W, H] of sizes) for (const calm of [0, 1]) configs.push([W, H, calm]);
  console.log(`frame-profile  before ${path.resolve(fa)}\n               after  ${path.resolve(fb)}\nfour browsers a size (two of each build), ${BASE} chunks of ${CHUNK} frames each to begin with, taken in turn; seed ${SEED}, from leg ${START}; ms a frame; limit +${LIMIT}%, cap ${CAP} s`);
  const ORDER = [[0, 2, 3, 1], [2, 0, 1, 3], [1, 3, 2, 0], [3, 1, 0, 2]], sign = (v) => (Number.isNaN(v) ? '' : (v >= 0 ? '+' : '') + v.toFixed(1) + '%');
  for (let ci = 0; ci < configs.length; ci++) {
    if (threw.length) break;                              // a page threw at the size before: stop, the last line says so
    const [W, H, calm] = configs[ci], left = CAP * 1000 - (Date.now() - t0), share = W / configs.slice(ci).reduce((s, c) => s + c[0], 0), until = Date.now() + Math.max(0, left) * share;
    const opened = await Promise.allSettled([A.out, A.out, B.out, B.out].map((f) => start(f, W, H, calm))), pages = opened.filter((o) => o.status === 'fulfilled').map((o) => o.value);
    try {
      const bad = opened.find((o) => o.status === 'rejected'); if (bad) throw bad.reason;
      const rows = [[], [], [], []];
      const take = async (k) => { for (let i = 0; i < k; i++) { const c = rows[0].length; for (const b of ORDER[c % 4]) rows[b].push(JSON.parse(await pages[b].eval(`oneWindow(${CHUNK}, true)`, 300000))); } };
      await take(BASE);
      let j = judge(rows, STAT);
      while (j.verdict === '?' && !dear && Date.now() < until && rows[0].length < MAXCHUNKS && !pages.some((P) => P.logs.some(isThrow))) { await take(MORE); j = judge(rows, STAT); }   // once a size is TOO DEAR the run is a FAIL: no more time is spent on a size that cannot tell
      const n = j.n, apart = rows[0].filter((r, c) => r.at !== rows[2][c].at).length, loose = rows[0].filter((r, c) => r.at !== rows[1][c].at).length + rows[2].filter((r, c) => r.at !== rows[3][c].at).length;
      const m = (i, f) => median(rows[i].map((r, c) => (f(r) + f(rows[i + 1][c])) / 2)), pct = (a, b) => (a > 0 && b !== undefined && !Number.isNaN(b) ? ((b - a) / a * 100) : NaN);
      const label = `${W}x${H}@2 ${calm ? 'calm' : 'lively'}`, word = j.verdict === 'dear' ? 'TOO DEAR' : j.verdict === 'ok' ? 'ok' : j.steady ? 'CANNOT TELL (the change is within the noise of the limit)' : 'CANNOT TELL (unsteady: the noise is more than half the limit)';
      console.log(`\n${label}   ${n} chunks a browser${n > BASE ? ' (' + (n - BASE) + ' extra)' : ''}${apart ? '   (the two builds\' flights were at different places after ' + apart + ' chunks: the GAME differs, the comparison is loose)' : ''}${loose ? '   (the SAME build flew two different flights in ' + loose + ' chunks: the pairing is loose)' : ''}`);
      console.log('  ' + ''.padEnd(34) + 'before'.padStart(8) + 'after'.padStart(8) + 'change'.padStart(9));
      const line = (name, a, b, ch) => console.log('  ' + name.padEnd(34) + f2(a).padStart(8) + f2(b).padStart(8) + (ch === undefined && !(Math.max(a, b) >= 0.05) ? '' : sign(ch === undefined ? pct(a, b) : ch)).padStart(9));   // no percentage on a painter under 0.05 ms: the clock ticks in tenths of a millisecond
      line('WHOLE FRAME (' + (STAT === 'low' ? 'cheaper half' : STAT) + ')', j.before, j.after, j.change);
      console.log(`    change is the middle of ${n} pair ratios; noise ±${j.noise.toFixed(1)}% (before against itself ${j.selfA.toFixed(1)}%, after against itself ${j.selfB.toFixed(1)}%, twice the standard error ${j.se2.toFixed(1)}%): ${word}`);
      if (process.env.VERBOSE) for (const s of Object.keys(STATS)) { const q = judge(rows, s); console.log(`    [${s.padEnd(4)}] ${f2(q.before)} > ${f2(q.after)}  change ${sign(q.change)}  noise ${q.noise.toFixed(1)} (self ${q.selfA.toFixed(1)} ${q.selfB.toFixed(1)}, 2se ${q.se2.toFixed(1)})  ${q.verdict}`); }
      const all = (i) => rows[i].concat(rows[i + 1]).reduce((o, r) => o.concat(r.ft), []).sort((p, q) => p - q), fa2 = all(0), fb2 = all(2), at = (s, q) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
      line('whole frame (mean)', m(0, (r) => r.frame), m(2, (r) => r.frame)); line('frame p50, all frames', at(fa2, 0.5), at(fb2, 0.5)); line('frame p95, all frames', at(fa2, 0.95), at(fb2, 0.95)); line('frame p99, all frames', at(fa2, 0.99), at(fb2, 0.99));
      line('two steps', m(0, (r) => r.step2), m(2, (r) => r.step2)); line('render and raster', m(0, (r) => r.render), m(2, (r) => r.render));
      const names = Array.from(new Set(A.names.concat(B.names)));
      const per = names.map((nm) => [nm, A.names.includes(nm) ? m(0, (r) => r.painters[nm]) : NaN, B.names.includes(nm) ? m(2, (r) => r.painters[nm]) : NaN]).concat([['(head: palette, beat, camera)', m(0, (r) => r.head), m(2, (r) => r.head)], ['(tail: rain, streaks, pops, mist)', m(0, (r) => r.tail), m(2, (r) => r.tail)]]).sort((p, q) => (q[2] || q[1] || 0) - (p[2] || p[1] || 0));
      for (const [nm, a, b] of per) line(nm, a, b);
      if (j.verdict === 'dear') dear++; else if (j.verdict === '?') unsure++;
      said.push(`${W}${calm ? ' calm' : ' lively'} ${f2(j.before)}>${f2(j.after)} ${sign(j.change)} ±${j.noise.toFixed(1)}${j.verdict === 'dear' ? ' TOO DEAR' : j.verdict === '?' ? (j.steady ? ' CANNOT TELL' : ' UNSTEADY') : ''}`);
      for (const P of pages) if (P.logs.length) console.log('  page log: ' + P.logs.slice(0, 3).join(' | '));
      pages.forEach((P, i) => noteThrows(P, `'${i < 2 ? 'before' : 'after'}' (${path.basename(i < 2 ? fa : fb)}) at ${label}`));
    } finally { for (const P of pages) await P.close(); }
  }
  if (threw.length) { console.log('\n' + THREW()); return 3; }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  console.log(`\nPROFILE: ${dear ? 'FAIL' : unsure ? 'NO VERDICT' : 'PASS'} whole frame ms, before>after, change ±noise | ${said.join(' | ')} | limit +${LIMIT}% | ${secs} s${!dear && unsure ? ' | the machine was too unsteady to tell, or the change is within the noise of the limit: run it again with the machine quiet' : ''}`);
  return dear ? 1 : unsure ? 2 : 0;
}
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-profile-')); let code = 3;
  try { code = COMPARE ? await compare(files[0], files[1], dir) : await alone(files[0], dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  process.exit(code);
})().catch((e) => { console.error(e); console.log('PROFILE: ERROR the tool could not run (' + e.message + ')'); process.exit(3); });
