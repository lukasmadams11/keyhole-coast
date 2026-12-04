// node ui4-probe6.js <html> [reaction ...]      RULE 6, MEASURED: for every reaction of every readout in flight,
//   reach   how far the readout (itself, any part of it, or a ghost copied from it) goes outside the readout's RESTING box, in CSS px
//           (the resting box is the readout's own box once everything has ended; for one that has left, its box before it left)
//   anims   every CSS animation / transition alive the moment the reaction starts: name@target end(ms) [xN iterations]
//   starts  how many times each animation STARTED during the reaction (animationstart events): 'plays once' means 1 each
// and, separately, what starts at PAGE LOAD (an early listener, put in before the page's own script) and at a first and a second take-off.
// Parts with opacity under 0.02 are not counted (nothing is drawn). Pseudo-elements cannot be measured this way (the old 'blown' wisp).
// OWN=1 measures each readout's OWN box only (not its parts): how far the readout itself is moved.
// The page's clock is ui4.js's: every sample is 1/60 s of the page's own clock after the one before.
const { open } = require(__dirname + '/shot.js');
const { ui } = require(__dirname + '/ui4.js');
const [file, ...asked] = process.argv.slice(2);
const IDS = ['score', 'hud-best', 'foam', 'catch', 'winds', 'streak', 'squall-chip', 'ride', 'banner'];
const FLY = `U.rich(); for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); U.takeoff(11); U.sim(200);`;
const THUD = `document.getElementById('score').classList.remove('thud'); void document.getElementById('score').offsetWidth; document.getElementById('score').classList.add('thud')`;
// [name, setup (after FLY), [[step name, code, ms to watch]...]]
const R = [
  ['fish', '', [['fish', 'S.foam++; k.setFoam(true)', 600]]],
  ['beak', 'S.load = 0; k.setCatch();', [['an eel', 'S.load = 1; k.setCatch()', 600], ['two more', 'S.load = 3; k.setCatch()', 600], ['a beakful', 'S.load = 0; k.setCatch(true)', 1200]]],
  ['winds', '', [['a wind spent', 'S.windLeft = Math.max(0, S.windLeft - 1); k.setWinds()', 800], ['a drop spent', 'S.oil = Math.max(0, S.oil - 1); k.setWinds()', 800]]],
  ['streak', 'S.streak = 0; S.gale = 0; k.paintHeat();', [['streak 40%', 'S.streak = 0.4; k.paintHeat()', 600], ['gale lit', 'S.streak = 1; S.gale = 6; k.paintHeat()', 600], ['streak lost', 'S.streak = 0; S.gale = 0; k.paintHeat()', 600]]],
  ['squall', 'S.squallOn = false; k.paintHeat();', [['squall on', 'S.squallOn = true; k.paintHeat()', 600], ['squall off', 'S.squallOn = false; k.paintHeat()', 600]]],
  ['squall-lit', 'S.squallOn = false; S.streak = 1; S.gale = 6; k.paintHeat();', [['squall on (gale lit)', 'S.squallOn = true; k.paintHeat()', 600], ['squall off (gale lit)', 'S.squallOn = false; k.paintHeat()', 600]]],
  ['ride', 'if (S.ride) k.rideOver(false); S.aboard.length = 0; k.setRide();', [['a ride', `k.ride('kite'); k.setRide()`, 600], ['running low', 'S.ride.t = 2; k.setRide()', 700], ['the ride ends', 'k.rideOver(false); S.aboard.length = 0; k.setRide()', 600]]],
  ['score', '', [['bump', 'k.setScore(true)', 600], ['mark', 'k.setScore(true, true)', 700], ['new best', 'k.bestFx()', 700], ['best + bump', 'k.setScore(true)', 600], ['best + mark', 'k.setScore(true, true)', 700], ['best + hit', THUD, 700]]],
  ['hit', '', [['hit', THUD, 700]]],
  ['banner', '', [['notice', `k.showBanner('Flight ended', '1,243 m flown, 37 fish banked')`, 3000]]],
];
const INPAGE = `(() => {
  const IDS = ${JSON.stringify(IDS)};
  const who = (t) => t ? (t.id || (t.getAttribute && t.getAttribute('class')) || t.tagName) : '?';
  const box = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? [r.left, r.top, r.right, r.bottom] : null; };
  const own = () => { const o = {}; for (const id of IDS) { const e = document.getElementById(id); o[id] = e ? box(e) : null; } return o; };
  const anims = () => document.getAnimations().map((a) => { const c = a.effect.getComputedTiming(); return (a.animationName || ('T:' + a.transitionProperty)) + '@' + who(a.effect.target) + (a.effect.pseudoElement || '') + ' ' + Math.round(c.endTime) + (c.iterations !== 1 ? ' x' + c.iterations : ''); });
  const P = window.P6 = { starts: [], runs: [] };
  document.addEventListener('animationstart', (e) => P.starts.push(e.animationName + '@' + who(e.target) + (e.pseudoElement || '')), true);
  document.addEventListener('transitionrun', (e) => P.runs.push(e.propertyName + '@' + who(e.target)), true);
  P.begin = () => { P.starts.length = 0; P.runs.length = 0; P.before = own(); P.samples = []; };
  P.take = () => { const o = {};
    for (const id of IDS) { const e = document.getElementById(id); if (!e) continue; let u = null;
      const ns = ${process.env.OWN === '1'} ? [e, ...document.querySelectorAll('.p4-ghost[data-ghost="' + id + '"]')] : [e, ...e.querySelectorAll('*'), ...document.querySelectorAll('.p4-ghost[data-ghost="' + id + '"], .p4-ghost[data-ghost="' + id + '"] *')];
      for (const n of ns) { const b = box(n); if (!b) continue; const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.02) continue;
        u = u ? [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[2], b[2]), Math.max(u[3], b[3])] : b; }
      o[id] = u; }
    P.samples.push(o); };
  P.run = async (ms) => { U.touch(); const at0 = anims(); P.take();
    for (let t = 0; t < ms; t += 1000 / 60) { await U.advance(1000 / 60); P.take(); }
    const late = anims(); await U.advance(3200); const after = own(), reach = {}, when = {};
    for (const id of IDS) { const R = after[id] || P.before[id]; if (!R) continue; let m = 0, at = 0;
      P.samples.forEach((s, i) => { const b = s[id]; if (!b) return; const d = Math.max(R[0] - b[0], R[1] - b[1], b[2] - R[2], b[3] - R[3]); if (d > m) { m = d; at = i; } });
      if (m > 0.05) { reach[id] = Math.round(m * 10) / 10; when[id] = Math.round(at * 1000 / 60); } }
    return JSON.stringify({ reach, when, at0, late, starts: P.starts.slice(), runs: P.runs.slice(), ghosts: document.querySelectorAll('.p4-ghost').length }); };
  return 'probe ready';
})()`;
const EARLY = `window.__early = []; (() => { const who = (t) => t ? (t.id || (t.getAttribute && t.getAttribute('class')) || t.tagName) : '?';
  document.addEventListener('animationstart', (e) => window.__early.push('A ' + e.animationName + '@' + who(e.target) + (e.pseudoElement || '')), true);
  document.addEventListener('transitionrun', (e) => window.__early.push('T ' + e.propertyName + '@' + who(e.target)), true); })();`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const count = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return [...m].map(([k, n]) => (n > 1 ? n + 'x ' : '') + k).join(', '); };
function say(step, j) {
  console.log(`  ${step}`);
  console.log(`    reach (px outside the resting box, at ms): ${Object.keys(j.reach).map((id) => id + ' ' + j.reach[id] + ' @' + j.when[id]).join(', ') || 'none'}`);
  console.log(`    alive at +0: ${j.at0.join(', ') || 'none'}`);
  console.log(`    started: ${count(j.starts) || 'none'}${j.runs.length ? '   transitions: ' + count(j.runs) : ''}${j.late.length ? '   STILL ALIVE at the end of the watch: ' + j.late.join(', ') : ''}`);
}
(async () => {
  const want = (n) => !asked.length || asked.includes(n);
  if (want('load')) {                                 // what starts as the page loads: an early listener, then the page is loaded afresh
    const page = await open(file, { pin: true, width: 360, height: 640, scale: 1 });
    try {
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: EARLY });
      for (const dark of [false]) {
        await page.send('Page.reload', {});
        await sleep(300); for (let i = 0; i < 100; i++) { let ok = false; try { ok = await page.eval('document.readyState === "complete" && !!window.__kc && !!window.__early'); } catch (e) {} if (ok) break; await sleep(100); }
        await sleep(1200);
        const got = JSON.parse(await page.eval('JSON.stringify({ early: window.__early, p4: document.getElementById("stage").classList.contains("p4"), alive: document.getAnimations().length })'));
        console.log(`PAGE LOAD (${file}): the stage has p4: ${got.p4}; started while loading and in the 1.2 s after: ${count(got.early) || 'NOTHING'}; alive now: ${got.alive}`);
      }
    } finally { await page.close(); }
  }
  if (want('takeoff')) {                              // what starts as a flight begins: the first of a page, and one after a flight that bumped the distance
    const page = await ui(file, { width: 360, height: 640, scale: 1 });
    try {
      await page.eval(INPAGE);
      await page.eval('(async () => { U.rich(); U.paint(); await U.advance(3200); return 0; })()');
      let j = JSON.parse(await page.eval('(async () => { P6.begin(); k.act(); U.paint(); return await P6.run(700); })()'));
      console.log(`TAKE-OFF (${file})`); say('the first take-off of a page', j);
      await page.eval(`(async () => { U.sim(200); k.setScore(true); U.paint(); await U.advance(600); U.crash('skein'); U.toOver(); U.paint(); await U.advance(3200); return 0; })()`);
      j = JSON.parse(await page.eval('(async () => { P6.begin(); S.overAge = 2; k.act(); U.paint(); return await P6.run(700); })()'));
      say('a second take-off (the last flight bumped the distance)', j);
      await page.eval(`(async () => { U.sim(200); k.setScore(true, true); U.paint(); await U.advance(600); U.crash('skein'); U.toOver(); U.paint(); await U.advance(3200); return 0; })()`);
      j = JSON.parse(await page.eval('(async () => { P6.begin(); S.overAge = 2; k.act(); U.paint(); return await P6.run(700); })()'));
      say('a third take-off (the last flight passed a 250 m mark)', j);
      const logs = page.logs.filter((l) => String(l).startsWith('EXCEPTION')); if (logs.length) console.log('  EXCEPTIONS: ' + logs.slice(0, 3).join(' | '));
    } finally { await page.close(); }
  }
  for (const [name, setup, steps] of R) {
    if (!want(name)) continue;
    const page = await ui(file, { width: 360, height: 640, scale: 1 });
    try {
      await page.eval(INPAGE);
      await page.eval(`(async () => { ${FLY} ${setup} U.paint(); await U.advance(3200); U.paint(); return 0; })()`);
      console.log(`${name.toUpperCase()} (${file})`);
      for (const [step, code, ms] of steps) {
        const j = JSON.parse(await page.eval(`(async () => { P6.begin(); ${code}; U.paint(); return await P6.run(${ms}); })()`, 120000));
        say(step, j);
      }
      const logs = page.logs.filter((l) => String(l).startsWith('EXCEPTION')); if (logs.length) console.log('  EXCEPTIONS: ' + logs.slice(0, 3).join(' | '));
    } finally { await page.close(); }
  }
})().catch((e) => { console.error('PROBE FAILED: ' + (e && e.stack || e)); process.exit(1); });
