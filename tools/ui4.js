// ui4.js: the test world for the PAGE round the canvas (panels, buttons, readouts): a library, as kc-world.js is for the scene.
//   const { ui } = require(__dirname + '/ui4.js');   const page = await ui(file, { width, height, scale, dark, reduce, plain });
// It opens the build with shot.js PINNED and kc-world's helpers installed (begin, pilot, tick, seek ...: read kc-world.js),
// then puts the page on a CLOCK OF ITS OWN, so that a moment in an animation can be asked for by name and comes out the
// same every time:
//   - performance.now, Date.now, setTimeout and requestAnimationFrame of the page run on that clock and move only when
//     the tool says so (U.advance). The game's own frame loop is not running (shot.js's pin): the tool steps and paints.
//   - every CSS animation and transition on the page is HELD and put where the clock says it is (the Web Animations
//     interface: pause, then currentTime). One that the clock has passed the end of is finished properly, so its
//     animationend / transitionend is sent and the page's own listeners run.
//   What this cannot show: anything timed by a clock the page does not own (a video, a GIF), and the compositor's own
//   smoothness. An animation is 'born' when the tool first sees it, which is at the clock's present moment.
// In the page (all under window.U, plus kc-world's globals k, S, V, begin, pilot ...):
//   await U.advance(ms)     move the clock on: timers and frame callbacks due are run in order (16.7 ms at a time), then
//                           every animation is put in its place; two real frames pass so that events are delivered
//   U.touch()               look for newborn animations now (after a mouse event, which the browser handles by itself)
//   U.paint()               reseed, paint the scene (and the wardrobe window when the shop is open)
//   U.sim(steps, hold)      fly `steps` 120 Hz steps with the careful pilot (hold: true = finger down throughout, false = up, undefined = the pilot decides)
//   await U.run(ms, hold)   the clock and the flight together: ms of both, the careful pilot (or `hold`) at the controls
//   await U.pass(ms)        time passing as it does for a player with NOBODY at the controls: the clock moves, and the game
//                           too unless it is paused; what is held stays held (for tests that press the real buttons)
//   U.rich()                a save with progress: a best flight, fish in the bank, some kit, missions under way, six flights on the list
//   U.fresh()               a save with nothing
//   U.takeoff(seed)         from the title or the card: a flight begins (as a press does)
//   U.crash(cause)          the flight is ended now (cause: 'skein', 'swarm', 'skua', 'sleet', 'sea')
//   U.toOver()              step the flight on until the flight-over card comes up (the step that shows it is the last one made)
//   (hooks.manual is OFF on this page: the game's counts count on the page's clock, as they do for a player)
//   U.box(selector)         { x, y, width, height } of a node in CSS pixels, or null when it is not on show
//   U.said()                what the page says now: mode, which panels are on show, what has the focus, the announcer's text
// On the Node side the page gains:
//   await page.mouse(type, x, y)     'move' | 'down' | 'up' at CSS pixels (a real pointer: hover, active and click happen as in a browser), then U.touch()
//   await page.key(type, key, code)  'down' | 'up'
//   await page.tile(png, clip, zoom) a picture of part of the page (clip in CSS pixels; zoom 1 = one picture pixel a CSS pixel)
// plain: true switches Pass 4 off (hooks.plain4) before anything is shown. A build from before Pass 4 has no such switch and is used as it is.
const { open } = require(__dirname + '/shot.js');
const { SETUP: WORLD } = require(__dirname + '/kc-world.js');
const SETUP = `(() => {
  if (window.U) return 'ready';
  const k = window.__kc, S = k.S, V = k.V;
  k.hooks.manual = false;                             // kc-world sets it; here the game's own loop cannot run anyway (its frame callback was never taken), and with it off the game's counts (countTo) count on this page's clock as they do for a player
  const real = { raf: window.__real.raf };
  let now = 5000, tid = 0, rafs = [];
  const timers = new Map(), born = new WeakMap();
  performance.now = () => now; Date.now = () => 1700000000000 + Math.round(now - 5000);
  window.setTimeout = (fn, ms) => { const id = ++tid; timers.set(id, { at: now + Math.max(0, +ms || 0), fn }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { rafs.push(fn); return ++tid; };
  window.cancelAnimationFrame = () => {};
  const frame = () => new Promise((r) => real.raf(() => r()));
  const settle = async () => { await frame(); await frame(); };
  function scrub() {
    let ended = 0;
    for (const a of document.getAnimations()) {
      if (!born.has(a)) born.set(a, now);
      const t = now - born.get(a), end = a.effect ? a.effect.getComputedTiming().endTime : 0;
      if (Number.isFinite(end) && t >= end - 1e-6) { if (a.playState !== 'finished') { try { a.finish(); ended++; } catch (e) {} } }
      else { try { if (a.playState !== 'paused') a.pause(); a.currentTime = t; } catch (e) {} }
    }
    return ended;
  }
  async function advance(ms) {
    const until = now + Math.max(0, ms);
    while (now < until - 1e-6) {
      now = Math.min(until, now + 1000 / 60);
      for (;;) { let id = 0, at = Infinity; for (const [i, t] of timers) if (t.at <= now + 1e-6 && t.at < at) { id = i; at = t.at; } if (!id) break; const t = timers.get(id); timers.delete(id); t.fn(); }
      const run = rafs; rafs = []; for (const fn of run) fn(now);
      if (scrub()) { await settle(); scrub(); }
    }
    scrub(); await settle(); scrub();
    return now;
  }
  const U = window.U = { advance, settle, touch: () => { scrub(); }, now: () => now, timers: () => timers.size };
  U.paint = () => { window.__seed(4242); k.render(); if (S.shopOpen) k.paintKit(); };
  U.sim = (steps, hold) => { for (let i = 0; i < steps && S.mode !== 'ready'; i++) { window.__seed(900 + i);
    if (S.mode !== 'playing') { k.step(1); continue; }
    if (hold === undefined) pilot(); else { if (hold) k.down('u4'); else k.up('u4'); k.step(1); } } };
  U.run = async (ms, hold) => { const n = Math.round(ms * 0.12); for (let i = 0; i < n; i += 2) { U.sim(Math.min(2, n - i), hold); await advance(1000 / 60); } U.paint(); };
  // time passing as it does for a player: the page's clock moves, and so does the game unless it is paused (120 steps a
  // second, as the game's own loop makes them), with NOBODY at the controls: what is held stays held, nothing is pressed
  U.pass = async (ms) => { const n = Math.round(ms * 0.12), ticks = Math.max(1, Math.round(ms / (1000 / 60))); let done = 0;
    for (let i = 0; i < ticks; i++) { const want = Math.round((i + 1) * n / ticks); for (; done < want; done++) { if (S.paused) continue; window.__seed(1300 + done); k.step(1); } await advance(ms / ticks); }
    U.paint(); };
  const sync = () => { S.fx = k.effects(); k.setWinds && k.setWinds(); k.setCatch && k.setCatch(); if (k.syncUI) k.syncUI(); else { k.openShop(); k.closeShop(); } };
  U.fresh = () => { k.wipeAll(); sync(); };
  U.rich = () => { k.wipeAll();
    const levels = {}; k.UPGRADES.forEach((u, i) => { levels[u.id] = Math.min(u.prices.length, i % 3); });
    k.absorb({ v: 1, era: 3, gen: S.gen, best: 40, far: 1243, earned: 30000, levels, owned: {}, storesSpent: 0, missions: { n: [1, 2, 0], have: [3, 1, 0] },
      scores: [{ m: 1243, f: 88, k: 31, c: 'skein', t: 1699990000000 }, { m: 980, f: 61, k: 24, c: 'sea', t: 1699900000000 }, { m: 771, f: 40, k: 19, c: 'skua', t: 1699800000000 }, { m: 640, f: 33, k: 15, c: 'swarm', t: 1699700000000 }, { m: 402, f: 20, k: 9, c: 'sleet', t: 1699600000000 }, { m: 150, f: 6, k: 3, c: 'sea', t: 1699500000000 }] });
    sync(); };
  U.takeoff = (seed) => { window.__seed(seed || 7); k.startFlight(seed || 222); };
  U.crash = (cause) => { S.windLeft = 0; S.oil = 0; S.aboard.length = 0; if (S.ride) k.rideOver(true); S.ghost = 0; k.crash(cause || 'skein', null); return S.mode; };
  U.live = (fn) => fn();                              // (kept for older scenes: every count on this page already counts as it does for a player)
  U.toOver = () => { let n = 0; while (!S.overShown && n < 4000) { window.__seed(700 + n); k.step(1); n++; } return n; };
  U.box = (sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return null; return { x: r.left, y: r.top, width: r.width, height: r.height }; };
  U.said = () => { const show = (id) => { const e = document.getElementById(id); return !!e && !e.hidden; }, a = document.activeElement;
    return { mode: S.mode, paused: !!S.paused, shop: !!S.shopOpen, mis: !!S.missionsOpen, scores: !!S.scoresOpen, over: !!S.overShown, stage: document.getElementById('stage').dataset.mode,
      on: ['panel-start', 'panel-over', 'panel-shop', 'panel-mis', 'panel-scores', 'panel-pause', 'btn-pause', 'banner', 'ride', 'squall-chip', 'catch', 'winds', 'hud-best'].filter(show).join(' '),
      focus: a && a !== document.body ? (a.id || a.tagName) : '', says: document.getElementById('announce').textContent, flights: S.flights, bank: k.bank(), ghosts: document.querySelectorAll('.p4-ghost').length }; };
  return 'ui world ready at ' + now;
})()`;
async function ui(file, opts) {
  const o = Object.assign({ pin: true, scale: 2, width: 360, height: 640 }, opts), plain = !!o.plain; delete o.plain;
  // The page's web fonts come from the network, a fresh fetch for every page (each headless browser has a profile of its
  // own). EVERY face is fetched before anything is shown, used yet or not: a face first needed by a panel that opens later
  // would arrive some frames after it. And a face that FAILS to arrive (a busy network: three agents saw it in the same
  // minutes) leaves that page in a fallback or a faked bold, so two identical builds photograph differently: the page is
  // then opened again, up to four times. page.fontList says what arrived ('Caprasimo 400 U+0-FF U+131: loaded; ...'); two pages may be
  // compared by pictures only when their lists are the same (the comparing tools check it).
  let page = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    page = await open(file, o);
    try {
      await page.eval(WORLD);
      page.info = await page.eval(SETUP);
      page.pass4 = await page.eval('!!(k.hooks && "plain4" in k.hooks && k.ui4Sync)');
      if (plain && page.pass4) await page.eval('k.hooks.plain4 = true; k.ui4Sync(); 0');
      page.fontList = await page.eval(`(async () => { if (!document.fonts) return 'no font list'; const all = Array.from(document.fonts); await Promise.all(all.map((f) => f.load().catch(() => 0))); try { await document.fonts.ready; } catch (e) {} return all.map((f) => f.family.replace(/"/g, '') + ' ' + f.weight + ' ' + (f.unicodeRange || '').replace(/,\s*/g, ' ').slice(0, 14) + ': ' + f.status).sort().join('; ') || 'no faces'; })()`, 30000);
      const total = page.fontList.split('; ').length, loaded = (page.fontList.match(/: loaded/g) || []).length;
      page.fontFaces = loaded + '/' + total; page.fontsWhole = loaded === total && !/^no /.test(page.fontList); page.fontTries = attempt;
      page.fonts = await page.eval('document.fonts && document.fonts.check ? document.fonts.check("20px Caprasimo") && document.fonts.check("400 13px \\"DM Mono\\"") && document.fonts.check("500 13px \\"Schibsted Grotesk\\"") : false');
    } catch (e) { await page.close(); throw e; }
    if (page.fontsWhole || attempt === 4) break;
    await page.close(); await new Promise((r) => setTimeout(r, 300 * attempt));
  }
  let down = false;
  page.mouse = async (type, x, y) => {
    const t = type === 'move' ? 'mouseMoved' : type === 'down' ? 'mousePressed' : 'mouseReleased';
    if (type === 'down') down = true;
    await page.send('Input.dispatchMouseEvent', { type: t, x, y, button: type === 'move' ? (down ? 'left' : 'none') : 'left', buttons: type === 'up' ? 0 : down ? 1 : 0, clickCount: type === 'move' ? 0 : 1, pointerType: 'mouse' });
    if (type === 'up') down = false;
    await page.eval('U.touch(); 0');
  };
  page.key = async (type, key, code) => {
    await page.send('Input.dispatchKeyEvent', Object.assign({ type: type === 'down' ? 'keyDown' : 'keyUp', key, code: code || key }, key === ' ' ? { text: type === 'down' ? ' ' : undefined, windowsVirtualKeyCode: 32 } : key === 'Enter' ? { text: type === 'down' ? '\r' : undefined, windowsVirtualKeyCode: 13 } : key === 'Escape' ? { windowsVirtualKeyCode: 27 } : key === 'Tab' ? { windowsVirtualKeyCode: 9 } : {}));
    await page.eval('U.touch(); 0');
  };
  page.tile = (png, clip, zoom) => page.shot(png, clip ? { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: (zoom || 1) / o.scale } : { x: 0, y: 0, width: o.width, height: o.height, scale: (zoom || 1) / o.scale });
  return page;
}
module.exports = { ui, SETUP };
