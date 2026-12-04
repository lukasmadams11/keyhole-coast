// node ui4-rest.js <old.html> <new.html> [state ...]     env: QUICK=1 (two window sizes, light only)  JOBS=2  OUT=<dir>  SIZES=360x640,900x640  PLAIN=1 (the new build with Pass 4 switched off)  LIST=1
// AT REST THE PAGE IS THE PAGE IT WAS. Both builds are taken to the same screen (the title, a flight's readouts, the pause
// card, the flight-over card, each shop tab, missions, best flights, a notice ...), every animation is run to its end
// (ui4.js: the page's own clock is moved on four seconds; an animation that never ends is put at the same moment in both),
// the pointer is nowhere, and the two pages are photographed whole. The pictures must be the same to the pixel, at six
// window sizes, light and dark. A build that has changed a layout, a colour, a size or a resting pose anywhere fails here.
// A page is photographed only once it has stopped changing (two pictures in a row the same), and a pair that differs is
// taken again, twice at most: a real difference is there every time, the machine's own are not. (On a busy machine a pair
// can differ on all three takes: before a FAIL that names one screen is believed, take that screen again by its name.)
// PASS: 'UI4 REST PASS: N pictures identical'. Otherwise each differing screen is named with how many pixels differ, by
// how much at most, and the box they lie in (CSS pixels); with OUT set, both pictures are saved there.
// The old build must export the page's own writers (syncUI, setCatch, paintHeat ...) on its test hooks. The commit before
// Pass 4 in this repository is such a build: Pass 3's own build with those names added to its test hooks and nothing else.
// The scene canvas is in the picture too (painted once, from the same seed, in both), with the floating calls taken away:
// they are motion, and Pass 4 redraws them on purpose.
// What it does not see: anything in motion (ui4-look.js), behaviour (ui4-input.js), other fonts than the machine's.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { ui } = require(__dirname + '/ui4.js');
const { pool } = require(__dirname + '/kc-world.js');
const args = process.argv.slice(2), [oldF, newF, ...asked] = args;
const FLY = `U.takeoff(11); U.sim(240);`, FULL = `for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); k.syncUI();`;
const OVER = (rich) => `${rich ? 'U.rich(); S.levels.interest = 2; S.fx = k.effects();' : 'U.fresh();'} ${FLY} S.foam = ${rich ? 137 : 37}; S.caught = 3; S.beakfuls = ${rich ? 1 : 0}; S.clean = ${rich ? 2 : 0}; ${rich ? 'S.dist = 1310; S.threaded = 33;' : ''} k.setFoam(false); U.crash('skein'); U.toOver();`;
const STATES = {
  'title-fresh': `U.fresh();`,
  'title-rich': `U.rich();`,
  'flight': `U.rich(); ${FLY}`,
  'flight-full': `U.rich(); ${FULL} ${FLY} S.load = 2; k.setCatch(); S.squallOn = true; S.streak = 0.6; k.paintHeat(); if (!S.ride) k.ride('kite'); k.setRide(); S.windLeft = Math.max(0, S.windLeft - 1); k.setWinds();`,
  'flight-gale': `U.rich(); ${FULL} ${FLY} S.streak = 1; S.gale = 6; k.paintHeat(); if (S.ride) { S.ride.t = 2; k.setRide(); }`,
  'flight-best': `U.rich(); ${FLY} S.dist = 12850; k.setScore(true); k.bestFx();`,
  'paused': `U.rich(); ${FLY} k.setPaused(true);`,
  'over-plain': OVER(false),
  'over-rich': OVER(true),
  'over-shop': `${OVER(true)} k.openShop(null);`,
  'shop-1': `U.rich(); k.openShop(null); k.shopTab(k.TABS[1].id);`,
  'shop-2': `U.rich(); k.openShop(null); k.shopTab(k.TABS[2 % k.TABS.length].id);`,
  'shop-last': `U.rich(); k.openShop(null); k.shopTab(k.TABS[k.TABS.length - 1].id);`,
  'shop-bought': `U.rich(); k.openShop(null); { const w = k.nextBuy(); k.buy(w.u.id); }`,
  'shop-closed': `${OVER(true)} k.openShop(null); k.closeShop();`,
  'missions': `${OVER(true)} k.openMissions(null);`,
  'missions-title': `U.rich(); k.openMissions(null);`,
  'scores': `${OVER(true)} k.scoreOpen(null);`,
  'scores-empty': `U.fresh(); k.scoreOpen(null);`,
  'home': `${OVER(true)} k.homeGo(false);`,
  'ended': `U.rich(); ${FLY} k.setPaused(true); k.homeEnd(false);`,
  'banner': `U.rich(); k.showBanner('From your stores', 'A flare and a jar of oil');`,
  'again': `${OVER(false)} S.overAge = 2; k.act(); U.sim(120);`,
  // SCREENS COME BACK TO: a screen that was left and is shown again is the old screen too. (Pass 4 draws a copy of each
  // panel as it leaves, and as the shop leaves it takes off what a purchase left on its rows; none of it may be seen at rest.)
  'shop-again': `U.rich(); k.openShop(null); U.touch(); await U.advance(3000); k.closeShop(); U.touch(); await U.advance(3000); k.openShop(null);`,
  'shop-bought-again': `U.rich(); k.openShop(null); U.touch(); await U.advance(3000); { const w = k.nextBuy(); k.buy(w.u.id); } U.touch(); await U.advance(3000); k.closeShop(); U.touch(); await U.advance(3000); k.openShop(null);`,
  'title-after-buying': `U.rich(); k.openShop(null); U.touch(); await U.advance(3000); { const w = k.nextBuy(); k.buy(w.u.id); } U.touch(); await U.advance(200); k.closeShop();`,
};
if (process.env.LIST === '1' || !oldF || !newF) { console.log(Object.keys(STATES).join('\n')); if (!oldF || !newF) console.log('usage: node ui4-rest.js <old.html> <new.html> [state ...]'); process.exit(oldF && newF ? 0 : 2); }
const QUICK = process.env.QUICK === '1', JOBS = +process.env.JOBS || 2, OUT = process.env.OUT || '', PLAIN = process.env.PLAIN === '1';
const SIZES = (process.env.SIZES ? process.env.SIZES.split(',') : QUICK ? ['360x640', '900x640'] : ['360x640', '390x844', '900x640', '1400x900', '740x360', '600x520']).map((s) => s.split('x').map(Number));
const THEMES = QUICK ? [false] : [false, true];
const names = asked.length ? asked : Object.keys(STATES);
for (const n of names) if (!STATES[n]) { console.error('no such state: ' + n); process.exit(2); }
// a PNG's pixels (8 bits a channel, RGB or RGBA, not interlaced: what Chromium writes)
function png(buf) {
  let p = 8, W = 0, H = 0, type = 6; const parts = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), kind = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); type = data[9]; if (data[8] !== 8 || (type !== 6 && type !== 2) || data[12]) throw new Error('png: a kind this tool does not read'); }
    else if (kind === 'IDAT') parts.push(data); p += 12 + len; }
  const n = type === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(parts)), row = W * n, px = Buffer.alloc(row * H);
  for (let y = 0; y < H; y++) { const f = raw[y * (row + 1)], src = y * (row + 1) + 1, dst = y * row;
    for (let x = 0; x < row; x++) { const a = x >= n ? px[dst + x - n] : 0, b = y ? px[dst + x - row] : 0, c = x >= n && y ? px[dst + x - row - n] : 0; let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + x] = v & 255; } }
  return { W, H, n, px };
}
function differ(a, b, scale) {
  if (a.equals(b)) return null;
  const A = png(a), B = png(b);
  if (A.W !== B.W || A.H !== B.H || A.n !== B.n) return { count: -1, why: `sizes differ: ${A.W}x${A.H} and ${B.W}x${B.H}` };
  let count = 0, most = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0, p = 0; p < A.px.length; i++, p += A.n) { let d = 0; for (let c = 0; c < A.n; c++) d = Math.max(d, Math.abs(A.px[p + c] - B.px[p + c])); if (!d) continue; count++; most = Math.max(most, d); const x = i % A.W, y = (i / A.W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!count) return null;
  return { count, most, box: [Math.floor(x0 / scale), Math.floor(y0 / scale), Math.ceil((x1 + 1) / scale), Math.ceil((y1 + 1) / scale)] };
}
async function take(file, code, W, H, dark, plain, tmp) {
  const page = await ui(file, { width: W, height: H, scale: 2, dark, plain });
  try {
    await page.eval(`(async () => { ${code}; return 0; })()`);
    await page.mouse('move', 1, H - 1);
    await page.eval(`U.advance(${/showBanner/.test(code) ? 1400 : 4000}).then(() => 0)`);
    await page.eval('S.pops.length = 0; U.paint(); U.touch(); 0');   // the floating calls are motion on the canvas, not the page at rest: none is in the picture
    const said = await page.eval('JSON.stringify(Object.assign(U.said(), { says: undefined, timers: U.timers() }))');
    // THE PICTURE IS TAKEN WHEN THE PAGE HAS STOPPED CHANGING. An animation that has just ended leaves its layer to be
    // painted again at its resting place and size, and the browser does that in its own time, a frame or several later
    // (later still on a busy machine): a picture taken in between differs from the settled one by the soft edges of
    // every letter on that panel, and two builds photographed at the same moment could differ by nothing else. So:
    // two pictures in a row, until two are the same to the byte (ten tries; `settled` says how many it took).
    let buf = null, settled = 0;
    for (let i = 0; i < 10 && !settled; i++) {
      await page.shot(tmp); const now = fs.readFileSync(tmp);
      if (buf && buf.equals(now)) settled = i; else { buf = now; await page.eval('new Promise((r) => window.__real.raf(() => window.__real.raf(() => r(0))))'); }
    }
    const threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION'));
    return { buf, said, threw, fonts: page.fonts, faces: page.fontFaces, list: page.fontList, settled };
  } finally { await page.close(); }
}
(async () => {
  const t0 = Date.now(), tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ui4rest-')), jobs = [];
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  for (const name of names) for (const [W, H] of SIZES) for (const dark of THEMES) jobs.push(async () => {
    const tag = `${name} ${W}x${H}${dark ? ' dark' : ''}`, f = path.join(tmp, tag.replace(/\W+/g, '-'));
    try {
      // two pictures are compared only when the same font faces arrived in both pages (ui4.js): otherwise the pair is taken again
      // ... and a pair that differs is TAKEN AGAIN, twice at most. A real difference is there every time. What comes and
      // goes is the machine: on some minutes (three agents met it together on 3 December, and so did a run of this tool
      // alone an hour later) one page in twenty comes out with the soft edges of a panel's letters a little different,
      // the same build against itself included, all fonts loaded, the page settled. `again` counts the pairs it took.
      let a, b, tries = 0, d = null, again = 0;
      for (;;) {
        do { [a, b] = await Promise.all([take(oldF, STATES[name], W, H, dark, false, f + '-old.png'), take(newF, STATES[name], W, H, dark, PLAIN, f + '-new.png')]); } while (a.list !== b.list && ++tries < 3);
        if (a.list !== b.list) return { tag, error: 'the two pages did not get the same font faces in three tries (' + a.faces + ' and ' + b.faces + '): no verdict on this screen' };
        if (!a.settled || !b.settled) return { tag, error: 'a page never stopped changing (ten pictures in a row, no two the same): no verdict on this screen' };
        d = differ(a.buf, b.buf, 2);
        if (!d || again >= 2) break;
        again++;
      }
      const same = a.said === b.said;
      if (OUT && (d || !same)) { fs.copyFileSync(f + '-old.png', path.join(OUT, path.basename(f) + '-old.png')); fs.copyFileSync(f + '-new.png', path.join(OUT, path.basename(f) + '-new.png')); }
      return { tag, d, same, a: a.said, b: b.said, threw: a.threw.concat(b.threw), fonts: a.fonts && b.fonts, faces: a.faces + ' and ' + b.faces, slow: Math.max(a.settled, b.settled), again };
    } catch (e) { return { tag, error: String(e.message || e).slice(0, 300) }; }
  });
  const res = await pool(jobs, JOBS); fs.rmSync(tmp, { recursive: true, force: true });
  let bad = 0, nofont = 0;
  for (const r of res) {
    if (r.error) { bad++; console.log(`FAIL  ${r.tag}: ${r.error}`); continue; }
    if (!r.fonts) nofont++;
    if (r.threw.length) { bad++; console.log(`FAIL  ${r.tag}: a page threw: ${String(r.threw[0]).slice(0, 200)}`); continue; }
    if (!r.same) { bad++; console.log(`FAIL  ${r.tag}: the pages do not say the same\n      old ${r.a}\n      new ${r.b}`); continue; }
    if (r.d) { bad++; console.log(`FAIL  ${r.tag}: ` + (r.d.count < 0 ? r.d.why : `${r.d.count} pixels differ, by ${r.d.most} of 255 at most, inside x ${r.d.box[0]} to ${r.d.box[2]}, y ${r.d.box[1]} to ${r.d.box[3]} (CSS pixels)`) + `   [font faces loaded: ${r.faces}]`); continue; }
    if (process.env.VERBOSE === '1') console.log(`ok    ${r.tag}   ${r.a}`);
  }
  const slow = res.filter((r) => r.slow > 1).length; if (slow) console.log(`note: ${slow} of ${res.length} pages took more than two pictures to stop changing (the most: ${Math.max(...res.map((r) => r.slow || 0))})`);
  const redone = res.filter((r) => r.again && !r.d).length; if (redone) console.log(`note: ${redone} of ${res.length} pairs differed the first time and were identical when taken again (the machine, not the builds: a real difference is there every time)`);
  if (nofont) console.log(`note: the display font had not loaded in ${nofont} of ${res.length} pairs (both builds were photographed in the fallback font)`);
  console.log(bad ? `UI4 REST FAIL: ${bad} of ${res.length} screens differ${OUT ? ' (pictures in ' + OUT + ')' : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} s` : `UI4 REST PASS: ${res.length} pictures identical (${names.length} screens, ${SIZES.length} window sizes, ${THEMES.length > 1 ? 'light and dark' : 'light'}${PLAIN ? ', Pass 4 switched off in the new build' : ''}), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
