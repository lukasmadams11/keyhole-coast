// Example: photograph moments of a build in headless Chromium, then Read the PNGs to look at them.
//   FILE=/path/to/work.html OUT=/path/to/out node shot-example.js        (env: W, H, REDUCE=1, DARK=1)
// It writes OUT/title.png, OUT/flight.png and OUT/shop.png; OUT is made if it does not exist (with no OUT they go beside this file).
// Copy this into your own folder and change the moments. page.eval runs a string in the page; page.shot saves a PNG.
const { open } = require(__dirname + '/shot.js');
const fs = require('fs'), path = require('path');
(async () => {
  const W = +process.env.W || 900, H = +process.env.H || 640, out = process.env.OUT || __dirname;
  fs.mkdirSync(path.resolve(out), { recursive: true });         // OUT may be a folder that does not exist yet: it is made (page.shot would make it too)
  const page = await open(process.env.FILE, { width: W, height: H, scale: 1, reduce: !!process.env.REDUCE, dark: !!process.env.DARK });
  const shot = async (name, wait) => { await new Promise((r) => setTimeout(r, wait || 300)); await page.shot(`${out}/${name}.png`); console.log('saved', `${out}/${name}.png`); };
  try {
    // helpers that live in the page for the rest of the script
    console.log(await page.eval(`(() => {
      const k = window.__kc, S = k.S, V = k.V; window.k = k;
      Storage.prototype.setItem = function () {};                 // never write a save
      k.hooks.manual = true;                                      // the page stops stepping itself; we step it
      k.hooks.beat = () => ({ on: true, bpm: 140, beat: 8, bar: 2, phase: 0.05, pulse: 0.85, energy: 0.8 });   // a fixed beat, so shots are repeatable
      window.pilot = () => { let ahead = null; for (const st of S.stacks) if (!st.threaded) { ahead = st; break; } const target = ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : V.seaY * 0.46; const want = S.bird.y + S.bird.vy * 0.1 > target; if (want !== window.held) { if (want) k.down('pilot'); else k.up('pilot'); window.held = want; } k.step(1); };
      window.begin = (levels, seed, startAt) => { for (const id of Object.keys(S.levels)) delete S.levels[id]; Object.assign(S.levels, levels); S.mode = 'over'; S.overShown = true; S.shopOpen = false; k.startFlight(seed); if (startAt) { S.spawned = startAt; S.threaded = startAt; } };
      window.flyUntil = (cond, max) => { let n = 0; while (S.mode === 'playing' && !cond() && n < (max || 60000)) { pilot(); n++; if (n % 3 === 0) k.render(); } k.render(); return n; };
      return 'ready ' + S.mode;
    })()`));
    await shot('title');
    console.log(await page.eval(`(() => { begin({}, 222); const n = flyUntil(() => k.S.threaded >= 5); return JSON.stringify({ steps: n, mode: k.S.mode, score: k.S.score }); })()`));
    await shot('flight');
    console.log(await page.eval(`(() => { const S = k.S; while (S.mode !== 'over') k.step(1); for (let i = 0; i < 200; i++) k.step(1); S.earned = 5000; k.openShop(null); k.render(); return JSON.stringify({ mode: S.mode, shop: S.shopOpen, bank: k.bank() }); })()`));
    await shot('shop', 900);
  } finally { if (page.logs.length) console.log('page log:\n' + page.logs.join('\n')); await page.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
