// Syntax plus a headless smoke test: hold-to-fly flights with every upgrade at 0 and at max (normal and calm), then the shop.
// node check.js <html>     Ends with CHECK PASS or CHECK FAIL. A stub DOM and canvas stand in for the browser.
const fs = require('fs'), vm = require('vm');
const { load } = require(__dirname + '/harness');
const file = process.argv[2];
const m = fs.readFileSync(file, 'utf8').match(/<script>\n([\s\S]*?)<\/script>/);
let fails = 0;
const attempt = (name, fn) => {
  try { const r = fn(); console.log('ok   ' + name + (r === undefined ? '' : '  ' + JSON.stringify(r))); }
  catch (e) { fails++; console.log('FAIL ' + name + '\n' + String(e.stack).split('\n').slice(0, 7).join('\n')); }
};
attempt('syntax', () => { new vm.Script(m[1], { filename: 'game.js' }); });
// Two functions with one name do not fail to parse: the later one silently replaces the earlier. A line merge of
// two people's work can produce exactly that (it once left a ride calling the weather's lightning every step).
attempt('no name declared twice at the top level of the script', () => {
  const seen = new Set(), twice = [];
  for (const line of m[1].split('\n')) {
    const x = line.match(/^  (?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/);
    if (!x) continue;
    if (seen.has(x[1])) twice.push(x[1]); else seen.add(x[1]);
  }
  if (twice.length) throw new Error('declared twice: ' + twice.join(', '));
});
if (!fails) {
  for (const calm of [false, true]) for (const max of [false, true]) {
    attempt(`flights calm=${calm} upgrades=${max ? 'max' : 'none'}`, () => {
      const k = load(file, { W: calm ? 390 : 900, H: calm ? 760 : 640 }), S = k.S, V = k.V;
      if (calm) k.hooks.calm = true;
      for (const u of k.UPGRADES) S.levels[u.id] = max ? u.prices.length : 0;
      S.mode = 'over'; S.overShown = true;
      let steps = 0, keyholes = 0, outlasted = 0, metres = 0;
      for (const seed of [5, 77, 4242, 90001]) {
        k.startFlight(seed);
        let n = 0, held = false;
        while (S.mode === 'playing' && n < 36000) {
          const b = S.bird; let ahead = null;
          for (const st of S.stacks) if (!st.threaded) { ahead = st; break; }
          const target = ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : V.seaY * 0.46;
          const want = b.y + b.vy * 0.1 > target;       // hold while the puffin is, or is about to be, under its line
          if (want !== held) { if (want) k.down('pilot'); else k.up('pilot'); held = want; }
          k.step(1); n++; if (n % 2 === 0) k.render();
          if (!Number.isFinite(b.y) || !Number.isFinite(S.camX)) throw new Error('the simulation produced a NaN at step ' + n);
        }
        k.up('pilot');
        // A pilot good enough to outlast the cap is knocked down by hand. The check is that a flight can END cleanly
        // from wherever it has got to; the course must never be made deadlier just to end this pilot's flight.
        if (S.mode === 'playing') { outlasted++; for (let i = 0; i < 4000 && S.mode === 'playing'; i++) { k.crash('skua', null); k.step(1); } }
        for (let i = 0; i < 500; i++) { k.step(1); if (i % 2 === 0) k.render(); }
        steps += n; keyholes += S.threaded; metres += Math.round(S.dist || 0);
        if (S.mode !== 'over') throw new Error('the flight never reached the game-over state (mode ' + S.mode + ')');
      }
      return { steps, legs: keyholes, metres, outlasted };
    });
  }
  attempt('shop: open, buy everything, close', () => {
    const k = load(file, { W: 900, H: 640 }), S = k.S;
    S.earned = 1e6; k.openShop(null);
    let bought = 0;
    for (const u of k.UPGRADES) for (let i = 0; i < u.prices.length; i++) if (k.buy(u.id)) bought++;
    k.render(); k.closeShop();
    return { bought, bank: k.bank(), saved: Object.keys(k.progress()) };
  });
}
console.log(fails ? `CHECK FAIL (${fails})` : 'CHECK PASS');
process.exit(fails ? 1 : 0);
