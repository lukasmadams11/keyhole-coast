// node ab3.js <html> [width ...]        What does Pass 3 cost a frame? hooks.plain3 off against on, on frozen frames.
// One headless page a width (360 and 1400 when none is given; height 640, device scale 2), with the real clock. A real flight
// is flown to a flock, then six moods are SET in turn (day calm, dusk calm, night calm, day storm, squall, squall with
// lightning) and for each the same frozen frame is painted again and again: k.render() and a one-pixel read-back (the
// read-back makes the rasteriser do its work inside the timing), in alternating blocks WITH Pass 3 and WITHOUT (order ABBA),
// BLOCKS=10 double blocks of N=40 paints each way. So load on the machine lands on both alike; never run two of these at once.
// For each mood it prints: ms a paint with, without, the difference, the noise (twice the standard error of the differences)
// and the difference as a share of the frame. THE BUDGET for the whole pass is 5 percent of a frame; do not trust a
// difference smaller than its noise. Software rasteriser in headless Chromium: it ranks costs, it is not phone milliseconds.
const { world } = require(__dirname + '/kc-world.js');
const [file, ...ws] = process.argv.slice(2);
if (!file) { console.error('usage: node ab3.js <html> [width ...]'); process.exit(2); }
const WIDTHS = ws.length ? ws.map(Number) : [360, 1400], BLOCKS = +process.env.BLOCKS || 10, N = +process.env.N || 40;
const MOODS = [['day, calm', 1, 0, 0, 0], ['dusk, calm', 2, 0, 0, 0], ['night, calm', 3.2, 0, 0, 0], ['day, storm', 1, 0.9, 0, 0], ['day, squall', 1, 0.9, 1, 0], ['day, squall, lightning', 1, 0.9, 1, 0.8]];
const PAGE = `(() => {
  const at = arrive('any', 222, 45, 120);
  if (!at.found) throw new Error('ab3: the flight never came to a flock');
  const now = () => window.__real && window.__real.now ? window.__real.now() : performance.now();
  const run = (plain) => { k.hooks.plain3 = plain; const t0 = now(); for (let i = 0; i < ${N}; i++) { reseed(i); k.render(); cx.getImageData(0, 0, 1, 1); } return (now() - t0) / ${N}; };
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const out = [];
  for (const [name, tod, storm, squall, bolt] of ${JSON.stringify(MOODS)}) {
    S.tod = tod; S.storm = storm; S.squall = squall;
    if (bolt) { reseed(7); if (k.skyStrike) k.skyStrike(); S.bolt = bolt; } else S.bolt = 0;
    run(false); run(true);
    const on = [], off = [], d = [];
    for (let b = 0; b < ${BLOCKS}; b++) {
      const a1 = b % 2 ? run(true) : run(false), b1 = b % 2 ? run(false) : run(true), b2 = b % 2 ? run(false) : run(true), a2 = b % 2 ? run(true) : run(false);
      const w = b % 2 ? (b1 + b2) / 2 : (a1 + a2) / 2, wo = b % 2 ? (a1 + a2) / 2 : (b1 + b2) / 2;
      on.push(w); off.push(wo); d.push(w - wo);
    }
    const mean = d.reduce((x, y) => x + y, 0) / d.length, sd = Math.sqrt(d.reduce((x, y) => x + (y - mean) * (y - mean), 0) / Math.max(1, d.length - 1));
    out.push({ name, on: med(on), off: med(off), diff: med(d), noise: 2 * sd / Math.sqrt(d.length) });
  }
  k.hooks.plain3 = false;
  return JSON.stringify(out);
})()`;
(async () => {
  let worst = 0;
  for (const W of WIDTHS) {
    const page = await world(file, { width: W, height: 640, scale: 2, pin: { clock: false } });
    try {
      const rows = JSON.parse(await page.eval(PAGE, 600000));
      console.log(W + ' wide, ms a paint: with Pass 3, without, difference +-noise, share of the frame');
      for (const r of rows) { const share = 100 * r.diff / r.off; worst = Math.max(worst, share); console.log('  ' + r.name.padEnd(24) + r.on.toFixed(3).padStart(8) + r.off.toFixed(3).padStart(8) + ((r.diff >= 0 ? '+' : '') + r.diff.toFixed(3)).padStart(9) + ' +-' + r.noise.toFixed(3) + (((share >= 0 ? '+' : '') + share.toFixed(1) + '%').padStart(9)) + (Math.abs(r.diff) < r.noise ? '   (inside the noise)' : '')); }
      const bad = page.logs.filter((l) => /^EXCEPTION/.test(l)); if (bad.length) { console.log('  THE PAGE THREW: ' + bad[0].slice(0, 200)); process.exitCode = 1; }
    } finally { await page.close(); }
  }
  console.log('AB3: the dearest frame costs ' + (worst >= 0 ? '+' : '') + worst.toFixed(1) + ' percent with Pass 3 (the budget for the whole pass is 5)');
})().catch((e) => { console.error(e); console.log('AB3: FAIL (' + e.message + ')'); process.exit(1); });
