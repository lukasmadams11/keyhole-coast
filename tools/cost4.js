// node cost4.js <html> [width ...]      env: FRAMES=600  BLOCKS=6
// What does Pass 4's INTERFACE cost a frame in flight? hooks.plain4 off against on, on a real flight at the browser's own
// frame rate. One headless page a width (360 and 1400 when none is given; height 640, device scale 2) with the real
// clock and real frames. The same flight (the careful pilot, every upgrade, the same seeds) is flown again and again,
// FRAMES frames at two steps a frame as the game runs at 60 Hz, in alternating blocks WITH the pass and WITHOUT (ABBA...),
// and for each block the browser's own counters are read before and after (DevTools Performance.getMetrics): the time
// the main thread spent in tasks, in script, recalculating style and laying out, and how many times it did the last two.
// It prints the mean a frame each way, the difference, and the difference as a share of the frame's main-thread time.
// THE BUDGET for the whole pass is 5 percent of a frame. What it sees: everything the page's script and the pass's style
// rules make the main thread do while flying (the readouts' reactions, the calls on the canvas). What it does NOT see:
// the compositor's and the rasteriser's own threads (where transform and opacity animations run, by design), a phone's
// GPU, and the panels (they move only when the flight does not). Never run two of these at once.
const { world } = require(__dirname + '/kc-world.js');
const [file, ...ws] = process.argv.slice(2);
if (!file) { console.error('usage: node cost4.js <html> [width ...]'); process.exit(2); }
const WIDTHS = ws.length ? ws.map(Number) : [360, 1400], FRAMES = +process.env.FRAMES || 600, BLOCKS = +process.env.BLOCKS || 6;
const PAGE = `(() => { window.__fly = (plain, frames) => new Promise((res) => {
  if ('plain4' in k.hooks) { k.hooks.plain4 = plain; if (k.ui4Sync) k.ui4Sync(true); }   // (true: a tool may put the pass back on at any moment; the game itself lets it come back only with a change of screen)
  let n = 0, sd = 222, flights = 1; begin(sd, { levels: 'all' });
  const f = () => { if (S.mode !== 'playing') { begin(++sd, { levels: 'all' }); flights++; } tick(false); tick(false); if (++n < frames) window.__real.raf(f); else res(JSON.stringify({ n, flights, dist: Math.floor(S.dist), fish: S.foam })); };
  window.__real.raf(f); }); return 'ready'; })()`;
const KEYS = ['TaskDuration', 'ScriptDuration', 'RecalcStyleDuration', 'LayoutDuration', 'RecalcStyleCount', 'LayoutCount'];
(async () => {
  let worst = 0;
  for (const W of WIDTHS) {
    const page = await world(file, { width: W, height: 640, scale: 2, pin: { raf: false, clock: false } });
    try {
      await page.send('Performance.enable'); await page.eval(PAGE);
      const read = async () => { const m = (await page.send('Performance.getMetrics')).metrics, o = {}; for (const x of m) o[x.name] = x.value; return o; };
      const run = async (plain) => { const a = await read(), t0 = Date.now(), said = JSON.parse(await page.eval(`window.__fly(${plain}, ${FRAMES})`, 300000)), b = await read(), o = { said, fps: FRAMES / ((Date.now() - t0) / 1000) }; for (const key of KEYS) o[key] = (b[key] - a[key]) / FRAMES; return o; };
      await run(false); await run(true);                       // warm both ways
      const on = [], off = [];
      for (let i = 0; i < BLOCKS; i++) { const first = i % 2 === 0; const r1 = await run(!first), r2 = await run(first); (first ? on : off).push(r1); (first ? off : on).push(r2); }
      const mean = (list, key) => list.reduce((s, r) => s + r[key], 0) / list.length;
      console.log(`${W} wide, a frame's main-thread time in ms (mean of ${BLOCKS} blocks of ${FRAMES} frames each way; ${on[0].said.flights} flights a block, ${on[0].said.fish} fish in the last; ${mean(on, 'fps').toFixed(0)} frames a second with, ${mean(off, 'fps').toFixed(0)} without):`);
      for (const key of KEYS) { const a = mean(on, key), b = mean(off, key), count = /Count/.test(key), k1 = count ? 1 : 1000;
        console.log('  ' + key.padEnd(22) + (a * k1).toFixed(3).padStart(9) + ' with' + (b * k1).toFixed(3).padStart(9) + ' without' + (((a - b) >= 0 ? '+' : '') + ((a - b) * k1).toFixed(3)).padStart(9) + (count ? ' a frame' : ' ms') + (key === 'TaskDuration' ? '   ' + (100 * (a - b) / b >= 0 ? '+' : '') + (100 * (a - b) / b).toFixed(1) + ' percent of the frame' : '')); }
      const task = 100 * (mean(on, 'TaskDuration') - mean(off, 'TaskDuration')) / mean(off, 'TaskDuration'); worst = Math.max(worst, task);
      const spread = Math.max(...off.map((r) => r.TaskDuration)) / Math.min(...off.map((r) => r.TaskDuration));
      console.log(`  (the blocks WITHOUT the pass differ among themselves by ${(100 * (spread - 1)).toFixed(1)} percent: do not trust a difference smaller than that)`);
      const bad = page.logs.filter((l) => /^EXCEPTION/.test(l)); if (bad.length) { console.log('  THE PAGE THREW: ' + bad[0].slice(0, 200)); process.exitCode = 1; }
    } finally { await page.close(); }
  }
  console.log('COST4: the dearer width costs ' + (worst >= 0 ? '+' : '') + worst.toFixed(1) + ' percent of a frame with Pass 4 (the budget for the whole pass is 5)');
})().catch((e) => { console.error(e); console.log('COST4: FAIL (' + e.message + ')'); process.exit(1); });
