// node ui4-envelope.js <old.html> <new.html>      env: WIDTHS=360,900  VERBOSE=1 (every failing button)  ONLY=<text in a case's name>
// THE OLD PATH (rule 5b, signed). While a panel arrives, at every moment: (COVER) each button covers every point of its
// own resting box that the same button covered in the old build at that moment, and (REACH) no edge of it is further
// from where it rests than the old build had it (0.75 px allowed on each). So a button is never further from its place
// than it was before the pass and never on the other side of it: a click on a button's resting place that landed in the
// old build lands in the new one, at every moment of the arrival. (The first form of
// this rule measured distance only; a card set down from ABOVE passed it, and for a tenth of a second the bottom 3 px
// of its buttons took no click where the old card, coming up from below, did.)
// Both builds are taken to the same change of panel (ui4.js holds the page's clock), and at every 1/60 s for half a
// second every button on show in the arriving panel is measured: its four edges against where they rest (where they are
// a second and a half on, in that build). The old cards slid up from 10 px below over 0.22 s; the old title's buttons
// never moved; the old shop's rows also slid in 10 px from the right when it opened or a tab turned, and a price that
// had just been paid played its pop again as the shop opened: each is that button's own allowance and nobody else's.
// It prints, for each way in and width, the furthest any new button gets from rest, when, and how far down the old
// slide was then; 'FAIL' lines name each button with an edge off the old path, the worst moment and for how long.
// PASS: 'UI4 ENVELOPE PASS'. What it does not see: anything but buttons; hover and press (ui4-box.js, ui4-input.js).
const { ui } = require(__dirname + '/ui4.js');
const [oldF, newF] = process.argv.slice(2);
if (!oldF || !newF) { console.error('usage: node ui4-envelope.js <old.html> <new.html>'); process.exit(2); }
const WIDTHS = (process.env.WIDTHS || '360,900').split(',').map(Number), TOL = 0.75, ONLY = process.env.ONLY || '', VERBOSE = process.env.VERBOSE === '1';
const FLY = `U.takeoff(11); U.sim(200);`;
const OVER = `U.rich(); S.levels.interest = 2; S.fx = k.effects(); ${FLY} S.foam = 137; S.caught = 3; S.beakfuls = 1; S.clean = 2; S.dist = 1310; S.threaded = 33; k.setFoam(false); U.crash('skein');`;
const CARD = `${OVER} U.toOver(); await U.advance(3000);`, TITLE = `U.rich(); await U.advance(3000);`;
const CASES = [
  ['the title, on Home', `${CARD} k.homeGo(false);`, '#panel-start'],
  ['the title, a flight ended from the pause card', `U.rich(); ${FLY} k.setPaused(true); await U.advance(3000); k.homeEnd(false);`, '#panel-start'],
  ['the title, back from the shop', `${TITLE} k.openShop(null); await U.advance(3000); k.closeShop();`, '#panel-start'],
  ['the title, back from missions', `${TITLE} k.openMissions(null); await U.advance(3000); k.closeMissions();`, '#panel-start'],
  ['the title, back from best flights', `${TITLE} k.scoreOpen(null); await U.advance(3000); k.scoreClose();`, '#panel-start'],
  ['the card, a flight just ended', `${OVER} await U.advance(600); U.toOver();`, '#panel-over'],
  ['the card, back from the shop', `${CARD} k.openShop(null); await U.advance(3000); k.closeShop();`, '#panel-over'],
  ['the card, back from missions', `${CARD} k.openMissions(null); await U.advance(3000); k.closeMissions();`, '#panel-over'],
  ['the card, back from best flights', `${CARD} k.scoreOpen(null); await U.advance(3000); k.scoreClose();`, '#panel-over'],
  ['the shop, from the card', `${CARD} k.openShop(null);`, '#panel-shop'],
  ['the shop, from the title', `${TITLE} k.openShop(null);`, '#panel-shop'],
  ['the shop, a tab turned', `${TITLE} k.openShop(null); await U.advance(3000); k.shopTab(k.TABS[1].id);`, '#panel-shop'],
  ['the shop, opened again after a purchase', `${TITLE} k.openShop(null); await U.advance(3000); { const w = k.nextBuy(); k.buy(w.u.id); } await U.advance(3000); k.closeShop(); await U.advance(3000); k.openShop(null);`, '#panel-shop'],   // the game leaves the purchase's classes on the row, so it is played again as the shop opens (an old wart): the price key must not move more than the old one did
  ['missions, from the card', `${CARD} k.openMissions(null);`, '#panel-mis'],
  ['missions, from the title', `${TITLE} k.openMissions(null);`, '#panel-mis'],
  ['best flights, from the card', `${CARD} k.scoreOpen(null);`, '#panel-scores'],
  ['best flights, from the title', `${TITLE} k.scoreOpen(null);`, '#panel-scores'],
  ['the pause card', `U.rich(); ${FLY} await U.advance(3000); k.setPaused(true);`, '#panel-pause'],
].filter((c) => !ONLY || c[0].includes(ONLY));
const SAMPLE = (sel) => `(() => { const p = document.querySelector(${JSON.stringify(sel)}), out = [];
  for (const b of p.querySelectorAll('button')) { if (b.hidden || !b.getClientRects().length) continue; const r = b.getBoundingClientRect(); out.push({ id: b.id || (b.className + ':' + b.textContent.trim().slice(0, 14)), list: !!b.closest('ul, ol'), l: r.left, t: r.top, r: r.right, b: r.bottom }); }
  return JSON.stringify(out); })()`;
const STEP = 1000 / 60, FRAMES = 31;
async function trace(file, W, setup, sel) {
  const page = await ui(file, { width: W, height: 640, scale: 1 });
  try {
    await page.eval(`(async () => { ${setup}; U.paint(); U.touch(); return 0; })()`);
    const frames = [];
    for (let i = 0; i < FRAMES; i++) { await page.eval(`U.advance(${i ? STEP : 0}).then(() => 0)`); frames.push(JSON.parse(await page.eval(SAMPLE(sel)))); }
    await page.eval('U.advance(1500).then(() => 0)');
    const rest = JSON.parse(await page.eval(SAMPLE(sel))), at = new Map(rest.map((b) => [b.id, b]));
    // each button at each frame: how far each of its four edges is from where that edge rests (left, top, right, bottom; + is right or down)
    return frames.map((f) => f.filter((b) => at.has(b.id)).map((b) => { const r = at.get(b.id); return { id: b.id, list: b.list, e: [b.l - r.l, b.t - r.t, b.r - r.r, b.b - r.b] }; }));
  } finally { await page.close(); }
}
(async () => {
  let bad = 0, seen = 0; const EDGE = ['left', 'top', 'right', 'bottom'];
  for (const W of WIDTHS) for (const [name, setup, sel] of CASES) {
    const [o, n] = [await trace(oldF, W, setup, sel), await trace(newF, W, setup, sel)];
    // the old build's way in: for its buttons that are not in a list, how far down the old slide had them at each frame (the furthest edge)
    const slide = o.map((f) => Math.max(0, ...f.filter((b) => !b.list).map((b) => Math.max(b.e[1], b.e[3]))));
    const same = o.map((f) => new Map(f.map((b) => [b.id, b.e])));
    const worst = new Map(); let top = 0, topAt = 0, topId = '';
    n.forEach((f, i) => f.forEach((b) => {
      const far = Math.max(...b.e.map(Math.abs)); if (far > top) { top = far; topAt = i; topId = b.id; }
      const own = same[i].get(b.id);
      const reach = Math.max(slide[i], ...(own ? own.map(Math.abs) : [0])) + TOL;
      for (let k = 0; k < 4; k++) {
        // COVER: the new button covers every point of its resting box that the old one covered at this moment. Its left and
        // top edges may not be further in (right, down) than the old edge or rest, whichever is further in; its right and
        // bottom edges not further in (left, up). REACH: and no edge is further from rest than the old build had any edge of
        // this button, or its slide, at this moment. (A button the old build did not have on show then is allowed the slide.)
        const old = own ? own[k] : (k === 1 || k === 3 ? slide[i] : 0), v = b.e[k];
        const cover = k < 2 ? v - (Math.max(0, old) + TOL) : (Math.min(0, old) - TOL) - v;
        const over = Math.max(0, cover, Math.abs(v) - reach);
        if (over > 0) { const w = worst.get(b.id) || { over: 0, at: 0, v: 0, k: 0, old: 0, n: 0, first: i, last: i }; w.n++; w.last = i; if (over > w.over) { w.over = over; w.at = i; w.v = v; w.k = k; w.old = old; } worst.set(b.id, w); }
      }
    }));
    seen++;
    console.log(`${String(W).padStart(4)}  ${name.padEnd(44)} furthest new button ${top.toFixed(1)} px from rest at ${(topAt * STEP).toFixed(0)} ms (${topId}); the old slide was ${slide[topAt].toFixed(1)} px down then, ${slide[0].toFixed(1)} at first` + (worst.size ? `   FAIL: ${worst.size} button${worst.size > 1 ? 's' : ''} off the old path` : ''));
    if (worst.size) { bad++; let k = 0; for (const [id, w] of worst) { if (k++ >= (VERBOSE ? 99 : 3)) { console.log(`        ... and ${worst.size - 3} more`); break; } console.log(`        ${id}: its ${EDGE[w.k]} edge is ${w.v >= 0 ? '+' : ''}${w.v.toFixed(1)} px from rest at ${(w.at * STEP).toFixed(0)} ms, where the old build's was ${w.old >= 0 ? '+' : ''}${w.old.toFixed(1)}; off the path from ${(w.first * STEP).toFixed(0)} to ${(w.last * STEP).toFixed(0)} ms`); } }
  }
  console.log(bad ? `UI4 ENVELOPE FAIL: ${bad} of ${seen} ways in` : `UI4 ENVELOPE PASS: ${seen} ways in, every edge of every button between where it rests and where the old build had it`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
