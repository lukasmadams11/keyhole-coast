// node tools/anim-probe.js <html> [group ...]     env: W=360  H=640  JSON=out/file.json     groups: load, loadfresh, card, pause, hud, banner, takeoff (all when none is named)
// (the look reviewer's own probe) THE CENSUS OF EVERYTHING THAT MOVES ON THE PAGE. For each act (a panel arriving, a
// readout reacting ...) the page's clock is held by ui4.js and stepped a frame (1/60 s) at a time; at every frame
// document.getAnimations() is read. For every animation born after the act it prints: its name (T:<property> for a
// transition), its target, delay, duration, iterations, fill, when it was last seen running, how far the target's box
// got OUTSIDE the resting box of the readout it belongs to (rule 6), how far its corners moved from where they rest, and
// its opacity at the first frame. For an arriving panel: the panel's opacity (product up the tree) at each frame, the
// lowest opacity of a button below the panel (a button fading by itself), and every ghost's life, opacity and size.
// At the end of each act (3.2 s on): what is STILL in document.getAnimations() (a loop, or a forwards/both fill), and
// which nodes carry a transform or will-change at rest.
const fs = require('fs');
const { ui } = require(__dirname + '/ui4.js');
const [file, ...asked] = process.argv.slice(2);
const W = +(process.env.W || 360), H = +(process.env.H || 640);
const FLY = `U.takeoff(11); U.sim(200);`;
const OVER = `U.rich(); S.levels.interest = 2; S.fx = k.effects(); ${FLY} S.foam = 137; S.caught = 3; S.beakfuls = 1; S.clean = 2; S.dist = 1310; S.threaded = 33; k.setFoam(false); U.crash('skein');`;
const HUD = `U.rich(); for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); ${FLY}`;
// group: [name, setup, [ [act name, code, frames, panel selector or ''], ... ]]
const GROUPS = {
  load: ['what plays when the page gets its p4 class (as at page load), at the title', `U.rich();`, [
    ['p4 switched on at the title', `k.hooks.plain4 = true; k.ui4Sync(true); void document.body.offsetWidth; await U.advance(50); k.hooks.plain4 = false; k.ui4Sync(true);`, 40, '#panel-start']]],
  loadfresh: ['the same on a save with nothing', `U.fresh();`, [
    ['p4 switched on at the title (fresh save)', `k.hooks.plain4 = true; k.ui4Sync(true); void document.body.offsetWidth; await U.advance(50); k.hooks.plain4 = false; k.ui4Sync(true);`, 40, '#panel-start']]],
  card: ['the flight-over card and the drawers', `${OVER} await U.advance(600);`, [
    ['the card arrives (a flight just ended)', `U.toOver();`, 100, '#panel-over'],
    ['shop opens from the card', `k.openShop(null);`, 40, '#panel-shop'],
    ['a tab is turned', `k.shopTab(k.TABS[1].id);`, 40, '#panel-shop'],
    ['something is bought', `k.shopTab(k.TABS[0].id); await U.advance(3200); const w = k.nextBuy(); k.buy(w.u.id);`, 70, '#panel-shop'],
    ['shop closes back to the card', `k.closeShop();`, 40, '#panel-over'],
    ['missions open from the card', `k.openMissions(null);`, 40, '#panel-mis'],
    ['missions close back to the card', `k.closeMissions();`, 40, '#panel-over'],
    ['best flights open from the card', `k.scoreOpen(null);`, 40, '#panel-scores'],
    ['best flights close back to the card', `k.scoreClose();`, 40, '#panel-over'],
    ['Home: the card leaves, the title arrives', `k.homeGo(false);`, 40, '#panel-start'],
    ['shop opens from the title', `k.openShop(null);`, 40, '#panel-shop'],
    ['shop closes back to the title', `k.closeShop();`, 40, '#panel-start'],
    ['missions open from the title', `k.openMissions(null);`, 40, '#panel-mis'],
    ['missions close back to the title', `k.closeMissions();`, 40, '#panel-start'],
    ['take-off from the title', `k.act();`, 40, ''],
  ]],
  pause: ['the pause card, and Fly again', `U.rich(); ${FLY}`, [
    ['paused', `k.setPaused(true);`, 30, '#panel-pause'],
    ['resumed', `k.setPaused(false);`, 30, ''],
    ['the card arrives after a crash', `U.crash('skein'); U.toOver();`, 100, '#panel-over'],
    ['Fly again from the card', `S.overAge = 2; k.act();`, 40, ''],
  ]],
  hud: ['the readouts in flight', HUD, [
    ['a fish is caught', `S.foam++; k.setFoam(true);`, 40, ''],
    ['an eel (one dot)', `S.load = 1; k.setCatch();`, 40, ''],
    ['two more eels', `S.load = 3; k.setCatch();`, 40, ''],
    ['a beakful', `S.load = 0; k.setCatch(true);`, 80, ''],
    ['a wind spent', `S.windLeft = Math.max(0, S.windLeft - 1); k.setWinds();`, 50, ''],
    ['a drop spent', `S.oil = Math.max(0, S.oil - 1); k.setWinds();`, 50, ''],
    ['streak 40%', `S.streak = 0.4; k.paintHeat();`, 40, ''],
    ['gale lit', `S.streak = 1; S.gale = 6; k.paintHeat();`, 60, ''],
    ['streak lost', `S.streak = 0; S.gale = 0; k.paintHeat();`, 40, ''],
    ['squall on', `S.squallOn = true; k.paintHeat();`, 40, ''],
    ['squall off', `S.squallOn = false; k.paintHeat();`, 40, ''],
    ['a ride comes', `k.ride('kite'); k.setRide();`, 40, ''],
    ['the ride runs low', `S.ride.t = 2; k.setRide();`, 60, ''],
    ['the ride ends', `k.rideOver(false); S.aboard.length = 0; k.setRide();`, 40, ''],
    ['score bump', `k.setScore(true);`, 40, ''],
    ['250 m mark', `k.setScore(true, true);`, 40, ''],
    ['new best', `k.bestFx();`, 40, ''],
    ['a hit (thud)', `document.getElementById('score').classList.remove('thud'); void document.getElementById('score').offsetWidth; document.getElementById('score').classList.add('thud');`, 40, ''],
  ]],
  banner: ['the notice on the water', `U.rich();`, [
    ['the notice shows', `k.showBanner('Flight ended', '1,243 m flown, 37 fish banked');`, 190, ''],
  ]],
  takeoff: ['the readouts arriving as a flight begins (every upgrade)', `U.rich(); for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); k.syncUI();`, [
    ['take-off', `k.act();`, 40, ''],
  ]],
};
const INSTALL = `(() => {
  if (window.P) return 1;
  const ids = new Map(); let n = 0, t0 = 0, pre = new Set(), els = new Map(), frames = [];
  const desc = (e) => { if (!e || e.nodeType !== 1) return '?'; const cls = (x) => { const c = typeof x.className === 'string' ? x.className : (x.className && x.className.baseVal) || ''; return c.trim() ? '.' + c.trim().split(/\\s+/).join('.') : ''; };
    let s = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + cls(e); if (!e.id && e.parentNode && e.parentNode.nodeType === 1) { const p = e.parentNode; s = (p.id ? '#' + p.id : p.tagName.toLowerCase() + cls(p)) + ' > ' + s + ':nth(' + (Array.prototype.indexOf.call(p.children, e) + 1) + ')'; }
    const g = e.closest('.p4-ghost'); if (g) s = '[GHOST of ' + (g.getAttribute('data-ghost') || '?') + (g.getAttribute('data-p4-pan-out') ? ' ' + g.getAttribute('data-p4-pan-out') : '') + '] ' + s; return s; };
  const rect = (e) => { if (!e.isConnected || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const op = (e, stop) => { let o = 1; for (; e && e.nodeType === 1 && e !== stop; e = e.parentNode) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const home = (e) => e.closest('.p4-ghost') || e.closest('.mid > *') || e.closest('.ride, .banner, .tool, .card, .masthead, .launch') || e;
  const P = window.P = {};
  P.begin = () => { ids.clear(); els.clear(); frames = []; n = 0; t0 = U.now(); pre = new Set(document.getAnimations()); };
  P.sample = (panelSel) => {
    const t = U.now() - t0, f = { t, a: [], g: [], p: null };
    for (const a of document.getAnimations()) { if (pre.has(a)) continue; const e = a.effect && a.effect.target; if (!e) continue;
      if (!ids.has(a)) { const c = a.effect.getComputedTiming(); ids.set(a, { id: n++, name: a.animationName || ('T:' + a.transitionProperty), target: desc(e), pseudo: a.effect.pseudoElement || '', delay: c.delay, dur: c.duration, iter: c.iterations, fill: c.fill, born: t, last: t, e, home: home(e), first: rect(e), firstHome: rect(home(e)), op0: +getComputedStyle(e).opacity, out: 0, moved: [], rects: [] }); }
      const r = ids.get(a); if (a.playState !== 'finished') r.last = t; r.rects.push([t, rect(e)]); }
    for (const g of document.querySelectorAll('.p4-ghost')) f.g.push({ of: g.getAttribute('data-ghost') + (g.getAttribute('data-p4-pan-out') ? ':' + g.getAttribute('data-p4-pan-out') : ''), o: +getComputedStyle(g).opacity, r: rect(g) });
    if (panelSel) { const p = document.querySelector(panelSel); if (p && !p.hidden) { let low = 1, who = ''; for (const b of p.querySelectorAll('button')) { if (!b.getClientRects().length) continue; const o = op(b, p); if (o < low) { low = o; who = b.id || b.className; } } f.p = { o: op(p, null), low, who, r: rect(p) }; } }
    frames.push(f); return 0; };
  P.end = () => {   // at rest: resting boxes, what is still running, what holds a transform or will-change
    const out = { anims: [], frames: frames.map((f) => ({ t: f.t, g: f.g, p: f.p })), still: [], held: [] };
    for (const r of ids.values()) { const rest = rect(r.e) || r.first, restHome = rect(r.home) || r.firstHome; let outside = 0, moved = 0, grow = 1;
      for (const [t, q] of r.rects) { if (!q || !rest) continue; if (restHome) outside = Math.max(outside, restHome[0] - q[0], q[2] - restHome[2], restHome[1] - q[1], q[3] - restHome[3]);
        moved = Math.max(moved, Math.hypot(q[0] - rest[0], q[1] - rest[1]), Math.hypot(q[2] - rest[2], q[1] - rest[1]), Math.hypot(q[0] - rest[0], q[3] - rest[3]), Math.hypot(q[2] - rest[2], q[3] - rest[3]));
        if (r.first) grow = Math.max(grow, (q[2] - q[0]) / Math.max(1e-6, r.first[2] - r.first[0]), (q[3] - q[1]) / Math.max(1e-6, r.first[3] - r.first[1])); }
      out.anims.push({ name: r.name, target: r.target, pseudo: r.pseudo, delay: r.delay, dur: r.dur, iter: r.iter, fill: r.fill, born: r.born, last: r.last, op0: r.op0, outside, moved, grow, gone: !r.e.isConnected }); }
    for (const a of document.getAnimations()) { const e = a.effect && a.effect.target, c = a.effect ? a.effect.getComputedTiming() : {}; out.still.push({ name: a.animationName || ('T:' + a.transitionProperty), target: desc(e), iter: c.iterations, fill: c.fill, state: a.playState, old: pre.has(a) }); }
    for (const e of document.querySelectorAll('#stage *')) { if (!e.getClientRects().length) continue; const c = getComputedStyle(e); if (c.willChange && c.willChange !== 'auto') out.held.push('will-change ' + c.willChange + ' on ' + desc(e)); }
    return JSON.stringify(out); };
  return 1; })()`;
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1), ms = (x) => (typeof x === 'number' ? Math.round(x) : String(x));
(async () => {
  const names = asked.length ? asked : Object.keys(GROUPS), all = {};
  for (const gname of names) {
    const [about, setup, acts] = GROUPS[gname];
    const page = await ui(file, { width: W, height: H, scale: 1, dark: process.env.DARK === '1' });
    try {
      console.log(`\n=== ${gname}: ${about}   (${file}, ${W}x${H})`);
      await page.eval(INSTALL);
      await page.eval(`(async () => { ${setup}; U.paint(); await U.advance(3200); return 0; })()`);
      for (const [act, code, nframes, panel] of acts) {
        await page.eval(`(async () => { P.begin(); ${code}; U.paint(); return 0; })()`);
        for (let i = 0; i < nframes; i++) { await page.eval(`U.advance(${i ? 1000 / 60 : 0}).then(() => P.sample(${JSON.stringify(panel)}))`); }
        await page.eval('U.advance(3200).then(() => 0)');
        const r = JSON.parse(await page.eval('P.end()')); all[gname + ' / ' + act] = r;
        console.log(`\n--- ${act}`);
        const rows = r.anims.sort((a, b) => a.born + a.delay - (b.born + b.delay));
        for (const a of rows) { const end = a.born + a.delay + (a.iter === Infinity ? Infinity : a.dur * a.iter);
          console.log(`  ${String(a.name).padEnd(20)} ${a.target.slice(0, 78).padEnd(78)} born ${ms(a.born)} delay ${ms(a.delay)} dur ${ms(a.dur)}${a.iter !== 1 ? ' x' + a.iter : ''} fill ${a.fill} ends ${ms(end)}  outside ${f1(a.outside)} moved ${f1(a.moved)}${a.grow > 1.001 ? ' grows x' + a.grow.toFixed(3) : ''}${a.op0 < 1 ? ' opacity0 ' + a.op0.toFixed(2) : ''}`); }
        if (!rows.length) console.log('  (no animation was born)');
        const pf = r.frames.filter((f) => f.p);
        if (pf.length) { const from70 = pf.filter((f) => f.t >= 69.9), lowBtn = pf.reduce((m, f) => (f.p.low < m.low ? { low: f.p.low, who: f.p.who, t: f.t } : m), { low: 1, who: '', t: 0 });
          const lastAnim = Math.max(0, ...rows.filter((a) => !a.target.startsWith('[GHOST')).map((a) => a.last));
          console.log(`  PANEL ${panel}: opacity ${pf.slice(0, 6).map((f) => Math.round(f.t) + 'ms ' + f.p.o.toFixed(2)).join(', ')}; lowest from 70 ms ${Math.min(...from70.map((f) => f.p.o)).toFixed(2)}; a button's own lowest opacity ${lowBtn.low.toFixed(2)}${lowBtn.low < 1 ? ' (' + lowBtn.who + ' at ' + Math.round(lowBtn.t) + ' ms)' : ''}; last animation seen running at ${Math.round(lastAnim)} ms`); }
        const gh = new Map();
        for (const f of r.frames) for (const g of f.g) { if (!gh.has(g.of)) gh.set(g.of, []); gh.get(g.of).push([f.t, g.o, g.r]); }
        for (const [of, list] of gh) { const r0 = list[0][2], w0 = r0 ? r0[2] - r0[0] : 0; let grow = 1; for (const [, , q] of list) if (q && w0) grow = Math.max(grow, (q[2] - q[0]) / w0);
          console.log(`  GHOST ${of}: on the page until ${Math.round(list[list.length - 1][0])} ms; opacity ${list.map((l) => Math.round(l[0]) + ':' + l[1].toFixed(2)).join(' ')}${grow > 1.001 ? '  GROWS x' + grow.toFixed(3) : ''}`); }
        const still = r.still.filter((s) => !s.old);
        if (still.length) console.log('  STILL RUNNING 3.2 s on (new since the act): ' + still.map((s) => `${s.name} on ${s.target} x${s.iter} fill ${s.fill} ${s.state}`).join('; '));
        if (r.held.length) console.log('  HELD AT REST: ' + r.held.slice(0, 6).join('; '));
      }
      const fin = JSON.parse(await page.eval(`JSON.stringify(document.getAnimations().map((a) => ({ name: a.animationName || ('T:' + a.transitionProperty), iter: a.effect.getComputedTiming().iterations, fill: a.effect.getComputedTiming().fill })))`));
      console.log(`\n  at the end of the group, document.getAnimations(): ${fin.length ? fin.map((a) => a.name + ' x' + a.iter + ' ' + a.fill).join('; ') : 'none'}`);
      const bad = page.logs.filter((l) => String(l).startsWith('EXCEPTION')); if (bad.length) console.log('  THE PAGE THREW: ' + bad.slice(0, 3).join(' | '));
    } catch (e) { console.log('  PROBE FAILED: ' + String(e.message || e).slice(0, 400)); }
    finally { await page.close(); }
  }
  if (process.env.JSON) { fs.mkdirSync(require('path').dirname(require('path').resolve(process.env.JSON)), { recursive: true }); fs.writeFileSync(process.env.JSON, JSON.stringify(all)); }
})();
