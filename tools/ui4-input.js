// node ui4-input.js <old.html> <new.html> [part ...]     env: QUICK=1  JOBS=2  SIZES=360x640,900x640  ONLY=<text in a way's name, e.g. 'card<-'>  VERBOSE=1  LIST=1
// NOTHING CHANGES WHEN ANYTHING WORKS. Both builds are driven by the same REAL pointer and keyboard (DevTools input:
// hover, press, release, click and keys happen as in a browser) at the same named moments of the page's own clock (ui4.js),
// and after every act each page says what it is (the game's mode, which panels are on show, where the focus is, the
// screen reader's line, the bank, the flights flown, whether a hold is on, how high the puffin is and how fast it is
// climbing or falling, the metres flown). The two accounts must be the same word for word. Parts:
//   arrive   a panel has JUST come up (0, 40, 90, 160, 260, 420 ms ago): a click on each of its buttons, aimed where the
//            button RESTS (measured on the old build at rest), and a tap on the open scene. Every panel, every way in.
//   leave    a panel has JUST gone (0, 30, 70, 130, 210, 300 ms ago): a click where each of its buttons WAS must do what it
//            does on the old build (whatever is underneath answers; a ghost must take nothing).
//   keys     the keyboard: Tab order on every screen, Enter and Space on the buttons, Escape, P, M, with the focus's
//            path written down after every key.
//   press    every button pressed and released without moving, at its middle and 6 px inside each edge, and SHORT presses
//            1, 2 and 3 px inside its top edge (the strip a key leaves as it goes down): the same click, or the same miss.
//   hover    a pointer resting anywhere on a button, edges and corners included: where the old build says the pointer
//            is on the button, the new build's button is under it at once and at every moment for half a second (a
//            button that slides or shrinks from under the pointer flickers), and where it is not, never.
// PASS: 'UI4 INPUT PASS: N acts, the same account from both builds'. Otherwise each differing act is printed with both accounts.
// KNOWN, Pass 4's build against the commit before it: 7 acts of 3,242 differ (2 of 832 with QUICK=1). All are in 'leave', and
// each is a second click within 70 ms of the act that changed the panel, aimed where a button of the panel that left had been:
//   'leave card->shop 360x640: where #btn-scores-2 was' at +0, +30 and +70 ms. The old shop's rows were still sliding in
//     sideways and the click fell beside a price button; the new rows stand still and the click lands on it (it buys).
//   'leave card->shop (both sizes): where #btn-again was' at +30 ms. The shop's Done button comes up to its place sooner (its
//     top edge is 1.7 px higher at that moment), so the click catches that edge and closes the shop; at +70 ms it does in both.
//   'leave missions->card 900x640: where #btn-mis-done was' at +0 and +30 ms. The old card came up 10 px from below, and the
//     rounded end of its Missions button passed under that point and took the keyboard's focus (nothing else: the click went
//     nowhere). The new card comes up 3 px and the click lands on the open scene, as it does on the page at rest.
// Kept: in each of them the new build does what the page at rest does. (So on that pair the run's last line reads
// 'UI4 INPUT FAIL: 7 of 3242 acts differ', and exactly those seven are printed.)
// What it does not see: touch (the pointer is a mouse), real time (the clock is the tool's), sound.
const { ui } = require(__dirname + '/ui4.js');
const { pool } = require(__dirname + '/kc-world.js');
const [oldF, newF, ...asked] = process.argv.slice(2);
const PARTS = ['arrive', 'leave', 'keys', 'press', 'hover'];
if (process.env.LIST === '1' || !oldF || !newF) { console.log(PARTS.join('\n')); if (!oldF || !newF) console.log('usage: node ui4-input.js <old.html> <new.html> [part ...]'); process.exit(oldF && newF ? 0 : 2); }
const parts = asked.length ? asked : PARTS, QUICK = process.env.QUICK === '1', JOBS = +process.env.JOBS || 2, VERBOSE = process.env.VERBOSE === '1';
const SIZES = (process.env.SIZES ? process.env.SIZES.split(',') : QUICK ? ['360x640'] : ['360x640', '900x640']).map((s) => s.split('x').map(Number));
const FLY = `U.takeoff(11); U.sim(240);`;
const OVER = `U.rich(); ${FLY} S.foam = 137; S.caught = 3; k.setFoam(false); U.crash('skein'); U.toOver();`;
const REST = `await U.advance(4000);`;
// each way INTO a panel: how to get ready, the act that brings the panel up, its buttons, and whether the flight's clock runs on
const INTO = {
  'title<-card': { ready: `${OVER} ${REST}`, go: `k.homeGo(false);`, btns: ['#btn-start', '#btn-shop', '#btn-mis', '#btn-scores', '#btn-reset', '#btn-sound'] },
  'title<-shop': { ready: `U.rich(); k.openShop(null); ${REST}`, go: `k.closeShop();`, btns: ['#btn-start', '#btn-shop', '#btn-scores'] },
  'card<-flight': { ready: `U.rich(); ${FLY} S.foam = 137; k.setFoam(false); U.crash('skein'); ${REST}`, go: `U.toOver();`, btns: ['#btn-shop-2', '#btn-mis-2', '#btn-scores-2', '#btn-home', '#btn-again'] },
  'card<-shop': { ready: `${OVER} k.openShop(null); ${REST}`, go: `k.closeShop();`, btns: ['#btn-shop-2', '#btn-home', '#btn-again'] },
  'shop<-title': { ready: `U.rich(); ${REST}`, go: `k.openShop(null);`, btns: ['.tab[aria-selected="false"]', '.buy[data-state="can"]', '#btn-shop-done'] },
  'shop<-card': { ready: `${OVER} ${REST}`, go: `k.openShop(null);`, btns: ['.tab[aria-selected="false"]', '.buy[data-state="can"]', '#btn-shop-done'] },
  'missions<-card': { ready: `${OVER} ${REST}`, go: `k.openMissions(null);`, btns: ['#btn-mis-done'] },
  'missions<-title': { ready: `U.rich(); ${REST}`, go: `k.openMissions(null);`, btns: ['#btn-mis-done'] },
  'scores<-card': { ready: `${OVER} ${REST}`, go: `k.scoreOpen(null);`, btns: ['#btn-scores-done'] },
  'scores<-title': { ready: `U.rich(); ${REST}`, go: `k.scoreOpen(null);`, btns: ['#btn-scores-done'] },
  'pause<-flight': { ready: `U.fresh(); ${FLY} ${REST}`, go: `k.setPaused(true);`, btns: ['#btn-resume', '#btn-end', '#btn-pause', '#btn-sound'] },
};
// each way OUT of a panel: the panel at rest, the act that takes it away, and the buttons it had
const OUTOF = {
  'title->flight': { ready: `U.fresh(); ${REST}`, go: `k.act();`, btns: ['#btn-start', '#btn-shop', '#btn-scores'] },   // (a save with nothing: no ride carries the puffin, so a tap that lands is a flap and shows in its height)
  'card->flight': { ready: `U.fresh(); ${FLY} U.crash('skein'); U.toOver(); S.overAge = 2; ${REST}`, go: `k.act();`, btns: ['#btn-again', '#btn-home', '#btn-shop-2'] },
  'pause->flight': { ready: `U.fresh(); ${FLY} k.setPaused(true); ${REST}`, go: `k.setPaused(false);`, btns: ['#btn-resume', '#btn-end'] },
  'card->title': { ready: `${OVER} ${REST}`, go: `k.homeGo(false);`, btns: ['#btn-again', '#btn-home', '#btn-shop-2', '#btn-scores-2'] },
  'shop->title': { ready: `U.rich(); k.openShop(null); ${REST}`, go: `k.closeShop();`, btns: ['#btn-shop-done', '.tab[aria-selected="false"]', '.buy[data-state="can"]'] },
  'shop->card': { ready: `${OVER} k.openShop(null); ${REST}`, go: `k.closeShop();`, btns: ['#btn-shop-done', '.buy[data-state="can"]'] },
  'card->shop': { ready: `${OVER} ${REST}`, go: `k.openShop(null);`, btns: ['#btn-shop-2', '#btn-again', '#btn-home', '#btn-scores-2'] },   // the first of each list is the button that brings the panel up: a second click on the same spot (a double click) is the likeliest stray click there is
  'card->missions': { ready: `${OVER} ${REST}`, go: `k.openMissions(null);`, btns: ['#btn-mis-2', '#btn-again'] },
  'card->scores': { ready: `${OVER} ${REST}`, go: `k.scoreOpen(null);`, btns: ['#btn-scores-2', '#btn-again'] },
  'title->missions': { ready: `U.rich(); ${REST}`, go: `k.openMissions(null);`, btns: ['#btn-mis', '#btn-start'] },
  'title->scores': { ready: `U.rich(); ${REST}`, go: `k.scoreOpen(null);`, btns: ['#btn-scores', '#btn-start'] },
  'title->shop': { ready: `U.rich(); ${REST}`, go: `k.openShop(null);`, btns: ['#btn-shop', '#btn-start', '#btn-scores', '#btn-reset'] },
  'missions->card': { ready: `${OVER} k.openMissions(null); ${REST}`, go: `k.closeMissions();`, btns: ['#btn-mis-done'] },
  'scores->card': { ready: `${OVER} k.scoreOpen(null); ${REST}`, go: `k.scoreClose();`, btns: ['#btn-scores-done'] },
};
const ONLY = process.env.ONLY || '';
if (ONLY) { for (const o of [INTO, OUTOF]) for (const n of Object.keys(o)) if (!n.includes(ONLY)) delete o[n]; }
const T_IN = QUICK ? [0, 90, 260] : [0, 40, 90, 160, 260, 420], T_OUT = QUICK ? [0, 70, 180] : [0, 30, 70, 130, 210, 300];
const ACCOUNT = `(() => { const a = U.said(); delete a.ghosts; a.hold = !!S.hold; a.flapped = S.bird.flapAge < 2; a.y = Math.round(S.bird.y * 10) / 10; a.vy = Math.round(S.bird.vy); a.dist = Math.floor(S.dist); a.tab = (document.querySelector('.tab[aria-selected="true"]') || {}).textContent || ''; a.armed = document.getElementById('btn-reset').classList.contains('armed'); a.muted = k.Sound.muted(); return JSON.stringify(a); })()`;
const js = (page, code) => page.eval(`(async () => { ${code}; return 0; })()`);
const say = (page) => page.eval(ACCOUNT);
const centre = async (page, sel) => { const b = await page.eval(`U.box(${JSON.stringify(sel)})`); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2, b } : null; };
async function click(page, x, y, held) { await page.mouse('move', x, y); await page.mouse('down', x, y); await js(page, `await U.pass(${held || 80})`); await page.mouse('up', x, y); await js(page, 'await U.pass(17)'); }
const open = (file, W, H) => ui(file, { width: W, height: H, scale: 1 });
async function focusOn(page) { await page.send('Emulation.setFocusEmulationEnabled', { enabled: true }); }
// one act in one build: ready, (rest places), go, wait, click, and the account three times
async function act(file, W, H, plan, t, at, tail) {
  const page = await open(file, W, H);
  try {
    await focusOn(page); await js(page, plan.ready); await js(page, plan.go);
    await js(page, `await U.pass(${t})`);
    await click(page, at.x, at.y);
    const out = [await say(page)];
    for (const ms of tail || [120, 600]) { await js(page, `await U.pass(${ms})`); out.push(await say(page)); }
    const threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION'));
    return out.join('\n') + (threw.length ? '\nTHREW ' + threw[0] : '');
  } finally { await page.close(); }
}
// where a panel's buttons REST, measured on the old build: ready, go, four seconds, boxes
async function places(W, H, plan, before) {
  const page = await open(oldF, W, H);
  try { await js(page, plan.ready); if (!before) { await js(page, plan.go); await js(page, 'await U.advance(4000)'); }
    const out = {}; for (const sel of plan.btns) out[sel] = await centre(page, sel); return out;
  } finally { await page.close(); }
}
const jobs = [];
const pair = (name, fn) => jobs.push(async () => { try { const [a, b] = await Promise.all([fn(oldF), fn(newF)]); return { name, a, b }; } catch (e) { return { name, error: String(e.message || e).slice(0, 300) }; } });
(async () => {
  const t0 = Date.now();
  for (const [W, H] of SIZES) {
    if (parts.includes('arrive')) for (const [name, plan0] of Object.entries(INTO)) { const plan = Object.assign({ name }, plan0), at = await places(W, H, plan, false);
      for (const sel of plan.btns) { if (!at[sel]) { console.log(`note: ${name} ${W}x${H}: ${sel} is not on show at rest`); continue; } for (const t of T_IN) pair(`arrive ${name} ${W}x${H}: ${sel} at +${t} ms`, (f) => act(f, W, H, plan, t, at[sel])); }
      // ... and 3 px inside the BOTTOM edge of each button: the old cards came up from below, so that strip was under the button
      // from the first frame; a panel set down from above would leave it bare for a tenth of a second (the last checker's finding)
      for (const sel of plan.btns) { const c = at[sel]; if (!c) continue; for (const t of (QUICK ? [0, 90] : T_IN.slice(0, 4))) pair(`arrive ${name} ${W}x${H}: ${sel}, 3 px inside its bottom edge, at +${t} ms`, (f) => act(f, W, H, plan, t, { x: c.x, y: c.b.y + c.b.height - 3 })); }
      for (const t of T_IN) pair(`arrive ${name} ${W}x${H}: a tap on the open scene at +${t} ms`, (f) => act(f, W, H, plan, t, { x: 12, y: H - 14 })); }
    if (parts.includes('leave')) for (const [name, plan0] of Object.entries(OUTOF)) { const plan = Object.assign({ name }, plan0), at = await places(W, H, plan, true);
      for (const sel of plan.btns) { if (!at[sel]) { console.log(`note: ${name} ${W}x${H}: ${sel} is not on show at rest`); continue; } for (const t of T_OUT) pair(`leave ${name} ${W}x${H}: where ${sel} was, at +${t} ms`, (f) => act(f, W, H, plan, t, at[sel])); } }
    if (parts.includes('press')) for (const [name, plan0] of Object.entries(INTO)) { const plan = Object.assign({ name }, plan0), at = await places(W, H, plan, false);
      for (const sel of plan.btns) { const c = at[sel]; if (!c) continue; const b = c.b, pts = [['the middle', c.x, c.y, 140], ['6 px inside the top', c.x, b.y + 6, 140], ['6 px inside the bottom', c.x, b.y + b.height - 6, 140], ['6 px inside the left', b.x + 6, c.y, 140], ['6 px inside the right', b.x + b.width - 6, c.y, 140],
          // the strip a key leaves when it goes down: a short press at its very top is taken or lost by how fast the key travels (the behaviour reviewer's finding; tools/ui4-box.js measures the travel itself)
          ['1 px inside the top', c.x, b.y + 1, 17], ['2 px inside the top', c.x, b.y + 2, 34], ['3 px inside the top', c.x, b.y + 3, 60]];
        for (const [where, x, y, held] of (QUICK ? [pts[0], pts[1], pts[2], pts[6]] : pts)) pair(`press ${name} ${W}x${H}: ${sel}, ${where}, held ${held} ms`, async (f) => { const page = await open(f, W, H); try { await focusOn(page); await js(page, plan.ready); await js(page, plan.go); await js(page, 'await U.advance(4000)'); await click(page, x, y, held); const o = [await say(page)]; await js(page, 'await U.pass(400)'); o.push(await say(page)); return o.join('\n'); } finally { await page.close(); } }); } }
    if (parts.includes('keys')) {
      const keys = (name, ready, seq) => pair(`keys ${name} ${W}x${H}`, async (f) => { const page = await open(f, W, H); try { await focusOn(page); await js(page, ready); const out = [];
        for (const step of seq) { if (typeof step === 'number') { await js(page, `await U.pass(${step})`); continue; } if (step[0] === '!') { await js(page, step.slice(1)); out.push('did: ' + step.slice(1, 40)); continue; }
          const [key, code] = step === 'Tab' ? ['Tab', 'Tab'] : step === 'Space' ? [' ', 'Space'] : step === 'Enter' ? ['Enter', 'Enter'] : step === 'Escape' ? ['Escape', 'Escape'] : [step.toLowerCase(), 'Key' + step];
          await page.key('down', key, code); await js(page, 'await U.pass(50)'); await page.key('up', key, code); await js(page, 'await U.pass(17)'); out.push(step + ' -> ' + await say(page)); }
        return out.join('\n'); } finally { await page.close(); } });
      const TABS = Array(9).fill('Tab');
      keys('the title: Tab round it, Enter on what has the focus (Take off)', `U.rich(); ${REST}`, [...TABS.slice(0, 1), 'Enter', 200, 'P', 100, 'Escape', 100]);
      keys('the title: Tab to Upgrades, Enter, Tab round the shop, Escape', `U.rich(); ${REST}`, ['Tab', 'Tab', 'Enter', 60, ...TABS, 'Escape', 60, 'Tab']);
      keys('the title: Tab to Scores, Enter at once, Escape at once', `U.rich(); ${REST}`, ['Tab', 'Tab', 'Tab', 'Tab', 'Enter', 'Tab', 'Escape', 'Tab']);
      keys('the title: Tab to Missions, Space, Tab, Enter on Done', `U.rich(); ${REST}`, ['Tab', 'Tab', 'Tab', 'Space', 40, 'Tab', 'Tab', 'Enter', 40, 'Tab']);
      keys('the title: M, then Space', `U.rich(); ${REST}`, ['M', 'M', 'Space', 300]);
      keys('the card, just up: Space at once, then again later; Escape', `U.rich(); ${FLY} S.foam = 137; k.setFoam(false); U.crash('skein'); ${REST}`, ['!U.toOver();', 'Space', 150, 'Space', 250, 'Space', 400]);
      keys('the card, just up: Tab round it, Escape goes home', `U.rich(); ${FLY} U.crash('skein'); ${REST}`, ['!U.toOver();', ...TABS.slice(0, 7), 'Escape', 100, 'Tab']);
      keys('the card: Enter on Fly again 40 ms after it comes up, and 500 ms after', `U.rich(); ${FLY} U.crash('skein'); ${REST}`, ['!U.toOver();', 40, 'Enter', 460, 'Enter', 300]);
      keys('the card: Tab to Upgrades, Enter, Escape, where the focus lands', `${OVER} ${REST}`, ['Tab', 'Enter', 30, 'Tab', 'Tab', 'Escape', 30, 'Enter', 30, 'Escape']);
      keys('a flight: P, Space at once', `U.rich(); ${FLY} ${REST}`, ['P', 'Space', 200, 'P', 60, 'Escape', 200]);
      keys('a flight: Escape, Tab round the pause card, Enter on Carry on', `U.rich(); ${FLY} ${REST}`, ['Escape', 'Tab', 'Enter', 200, 'Escape', 'Tab', 'Tab', 'Enter', 300]);
      keys('a flight: P, P, P quickly', `U.rich(); ${FLY} ${REST}`, ['P', 'P', 'P', 20, 'P', 300]);
    }
  }
  const res = await pool(jobs, JOBS); let bad = 0;
  for (const r of res) { if (r.error) { bad++; console.log('FAIL  ' + r.name + ': ' + r.error); } else if (r.a !== r.b || /THREW/.test(r.a + r.b)) { bad++; console.log('FAIL  ' + r.name + '\n  old: ' + r.a.split('\n').join('\n       ') + '\n  new: ' + r.b.split('\n').join('\n       ')); } else if (VERBOSE) console.log('ok    ' + r.name + '   ' + r.a.split('\n')[0].slice(0, 150)); }
  // hover: a pointer resting on a button. Which places ARE on the button is asked of the old build (a rounded corner is
  // not); at each such place the new build's button must be under the pointer at once and at every moment for half a
  // second, and at a place that is not on it, never. (A box that moves from under the pointer loses it within a frame:
  // the browser looks again whenever the layout changes.)
  let hov = 0, hovBad = 0;
  if (parts.includes('hover')) for (const [W, H] of SIZES) for (const [name, plan0] of Object.entries(INTO)) { const plan = Object.assign({ name }, plan0), po = await open(oldF, W, H), pn = await open(newF, W, H);
    try { for (const page of [po, pn]) { await js(page, plan.ready); await js(page, plan.go); await js(page, 'await U.advance(4000)'); }
      for (const sel of plan.btns) { const b = await po.eval(`U.box(${JSON.stringify(sel)})`); if (!b) continue;
        const pts = [], on = (page) => page.eval(`document.querySelector(${JSON.stringify(sel)}).matches(':hover')`);
        for (const fx of [0.5, 4, b.width / 2, b.width - 4, b.width - 0.5]) for (const fy of [0.5, 4, b.height / 2, b.height - 4, b.height - 0.5]) pts.push([b.x + fx, b.y + fy]);
        for (const [x, y] of (QUICK ? pts.filter((q, i) => i % 2 === 0) : pts)) {
          for (const page of [po, pn]) { await page.mouse('move', 2, H - 2); await js(page, 'await U.advance(400)'); await page.mouse('move', x, y); }
          const want = await on(po); hov++; let lost = -1, at = 0;
          for (const ms of [0, 17, 17, 34, 68, 136, 228]) { if (ms) { await js(pn, `await U.advance(${ms})`); await pn.mouse('move', x, y); at += ms; } if ((await on(pn)) !== want) { lost = at; break; } }
          if (lost >= 0) { hovBad++; console.log(`FAIL  hover ${name} ${W}x${H}: ${sel}, a pointer resting ${(x - b.x).toFixed(1)}, ${(y - b.y).toFixed(1)} into its box is ${want ? 'ON it in the old build but OFF it' : 'OFF it in the old build but ON it'} in the new one after ${lost} ms`); } } }
    } catch (e) { hovBad++; console.log(`FAIL  hover ${name} ${W}x${H}: a page stopped answering (${String(e.message || e).slice(0, 120)}): a button that flickers under the pointer can do this`);
    } finally { try { await po.close(); } catch (e) {} try { await pn.close(); } catch (e) {} } }
  bad += hovBad;
  console.log(bad ? `UI4 INPUT FAIL: ${bad} of ${res.length + hov} acts differ, ${((Date.now() - t0) / 1000).toFixed(0)} s` : `UI4 INPUT PASS: ${res.length} acts, the same account from both builds${hov ? '; a pointer resting on a button stays on it (' + hov + ' places)' : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
