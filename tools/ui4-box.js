// node ui4-box.js <old.html> <new.html>      env: WIDTHS=360,900  ONLY=<text in a case's name>  JOBS=3  VERBOSE=1
// THE OLD BOX (rule 5c). A key's own box moves exactly as the old key's did, at every moment: under the pointer, going
// down, held, let go, clicked, dragged off, pressed at its very edge. Both builds are taken to the same screen at rest
// (ui4.js holds the page's clock), the same real pointer does the same thing at the same sixtieths of a second, and at
// every one of 45 frames the box of the key under the pointer is measured in both (its four edges, to a hundredth of a
// CSS pixel, and whether it is on show at all). The two lists must be the same number for number (to a 32nd of a pixel),
// for as long as the key stays on show, and the key must leave the page at the same frame in both. So a press lands or is lost exactly where and when it did before the pass, whatever is drawn round the box.
// The acts, each on a fresh pair of pages:  click (on at frame 2, down at 8, up at 14);  tap (down at 8, up at 9);
// drag off (down at 8, away at 20, up at 24);  edge (1.5 px inside the top edge: down at 8, up at 11);  twice (a click,
// and a second press 4 frames after the first is let go).
// PASS: 'UI4 BOX PASS'. Otherwise each differing act with the first frame that differs and both boxes.
// What it does not see: what is drawn round the box (ui4-look.js), touch, and keys that are not on these screens.
const { ui } = require(__dirname + '/ui4.js');
const { pool } = require(__dirname + '/kc-world.js');
const [oldF, newF] = process.argv.slice(2);
if (!oldF || !newF) { console.error('usage: node ui4-box.js <old.html> <new.html>'); process.exit(2); }
const WIDTHS = (process.env.WIDTHS || '360,900').split(',').map(Number), ONLY = process.env.ONLY || '', JOBS = +process.env.JOBS || 3, VERBOSE = process.env.VERBOSE === '1';
const FLY = `U.takeoff(11); U.sim(240);`, REST = `await U.advance(4000);`;
const OVER = `U.rich(); ${FLY} S.foam = 137; S.caught = 3; k.setFoam(false); U.crash('skein'); U.toOver();`;
const SCREENS = {
  'title': [`U.rich(); ${REST}`, ['#btn-start', '#btn-shop', '#btn-mis', '#btn-scores', '#btn-reset', '#btn-sound']],
  'card': [`${OVER} S.overAge = 2; ${REST}`, ['#btn-shop-2', '#btn-mis-2', '#btn-scores-2', '#btn-home', '#btn-again']],
  'shop': [`U.fresh(); S.earned = 60; S.fx = k.effects(); k.syncUI(); k.openShop(null); ${REST}`, ['.tab[aria-selected="false"]', '.tab[aria-selected="true"]', '.buy[data-state="can"]', '.buy[data-state="short"]', '#btn-shop-done']],
  'shop, rich': [`U.rich(); k.openShop(null); ${REST}`, ['.buy[data-state="can"]']],
  'missions': [`U.rich(); k.openMissions(null); ${REST}`, ['#btn-mis-done']],
  'best flights': [`U.rich(); k.scoreOpen(null); ${REST}`, ['#btn-scores-done']],
  'pause': [`U.rich(); ${FLY} ${REST} k.setPaused(true); ${REST}`, ['#btn-resume', '#btn-end', '#btn-pause', '#btn-sound']],
  'flight': [`U.fresh(); ${FLY} ${REST}`, ['#btn-pause', '#btn-sound']],
};
// what the pointer does, frame by frame: [frame, 'move' | 'down' | 'up', where]  (where: 'mid', 'edge' = 1.5 px inside the top edge, 'off' = 80 px below)
const ACTS = {
  'click': [[2, 'move', 'mid'], [8, 'down', 'mid'], [14, 'up', 'mid']],
  'tap': [[2, 'move', 'mid'], [8, 'down', 'mid'], [9, 'up', 'mid']],
  'drag off': [[2, 'move', 'mid'], [8, 'down', 'mid'], [20, 'move', 'off'], [24, 'up', 'off']],
  'edge': [[2, 'move', 'edge'], [8, 'down', 'edge'], [11, 'up', 'edge']],
  'twice': [[2, 'move', 'mid'], [8, 'down', 'mid'], [12, 'up', 'mid'], [16, 'down', 'mid'], [19, 'up', 'mid']],
};
const FRAMES = 45, STEP = 1000 / 60;
// the key to measure: the first one of its kind that is on show with nothing over its middle (a row scrolled out of its
// list lies under whatever covers it: not that one). If none is, the first one is scrolled to the middle of its list
// (at once, the same in both builds) and taken if that brings it out. It is kept in window.__box.
const BOX = (sel) => `(() => { const ok = (e) => { const r = e.getBoundingClientRect(); if (!(r.width && r.top >= 0 && r.bottom <= innerHeight)) return false; const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && (top === e || e.contains(top)); };
    const all = [...document.querySelectorAll(${JSON.stringify(sel)})]; let e = all.find(ok);
    if (!e) { const f = all.find((x) => x.getClientRects().length); if (f) { f.scrollIntoView({ block: 'center', behavior: 'instant' }); if (ok(f)) e = f; } }
    window.__box = e || null; if (!e) return 'null';
    const r = e.getBoundingClientRect(); return JSON.stringify({ x: r.left, y: r.top, w: r.width, h: r.height, id: e.id || e.textContent.trim().slice(0, 12) }); })()`;
const READ = (id) => `(() => { const e = window.__box; if (!e || !e.isConnected || e.hidden || !e.getClientRects().length) return 'gone'; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => v.toFixed(2)).join(' '); })()`;
async function trace(file, W, ready, sel, act) {
  const page = await ui(file, { width: W, height: 640, scale: 1 });
  try {
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.eval(`(async () => { ${ready}; U.paint(); return 0; })()`);
    const b = JSON.parse(await page.eval(BOX(sel))); if (!b) return { skip: 'not on show' };
    await page.eval(`U.paint(), 0`);
    const at = { mid: [b.x + b.w / 2, b.y + b.h / 2], edge: [b.x + b.w / 2, b.y + 1.5], off: [b.x + b.w / 2, Math.min(638, b.y + b.h + 80)] }, out = [];
    for (let f = 0; f < FRAMES; f++) {
      for (const [when, what, where] of act) if (when === f) await page.mouse(what, at[where][0], at[where][1]);
      out.push(await page.eval(READ()));
      await page.eval(`U.pass(${STEP}).then(() => 0)`);
    }
    const threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION'));
    return { id: b.id, out, threw: threw.length ? String(threw[0]).slice(0, 160) : '' };
  } finally { await page.close(); }
}
(async () => {
  const t0 = Date.now(), jobs = [];
  for (const W of WIDTHS) for (const [screen, [ready, sels]] of Object.entries(SCREENS)) for (const sel of sels) for (const [name, act] of Object.entries(ACTS)) {
    const tag = `${W}  ${screen}: ${sel}, ${name}`; if (ONLY && !tag.includes(ONLY)) continue;
    jobs.push(async () => { try { const [o, n] = await Promise.all([trace(oldF, W, ready, sel, act), trace(newF, W, ready, sel, act)]); return { tag, o, n }; } catch (e) { return { tag, error: String(e.message || e).slice(0, 240) }; } });
  }
  const res = await pool(jobs, JOBS); let bad = 0, seen = 0, skipped = 0;
  for (const r of res) {
    if (r.error) { bad++; console.log('FAIL  ' + r.tag + ': ' + r.error); continue; }
    if (r.o.skip || r.n.skip) { skipped++; if (VERBOSE) console.log('skip  ' + r.tag + ' (' + (r.o.skip || r.n.skip) + ')'); continue; }
    seen++;
    if (r.o.threw || r.n.threw) { bad++; console.log('FAIL  ' + r.tag + ': a page threw: ' + (r.o.threw || r.n.threw)); continue; }
    // Compared for as long as the key stays on show: once it has gone (its panel was changed by the click) what it does
    // when it comes back is its panel ARRIVING, which rule 5b and ui4-envelope.js judge. And to a 32nd of a pixel: a
    // flex row's shares come out a 64th apart from one page load to the next, in one build as between two.
    const end = Math.min(...[r.o.out, r.n.out].map((l) => { const g = l.indexOf('gone'); return g < 0 ? l.length : g; })), goneSame = r.o.out.indexOf('gone') === r.n.out.indexOf('gone');
    const far = (a, b) => { if (a === 'gone' || b === 'gone') return a === b ? 0 : 99; const x = a.split(' ').map(Number), y = b.split(' ').map(Number); return Math.max(...x.map((v, k) => Math.abs(v - y[k]))); };
    let i = -1; for (let f = 0; f < end; f++) if (far(r.o.out[f], r.n.out[f]) > 0.032) { i = f; break; }
    if (i < 0 && !goneSame) i = end;
    if (i >= 0) { bad++; const moved = (list) => { const first = list[0]; let far = 0; for (const v of list) { if (v === 'gone' || first === 'gone') continue; const a = v.split(' ').map(Number), b = first.split(' ').map(Number); far = Math.max(far, Math.abs(a[1] - b[1]), Math.abs(a[0] - b[0])); } return far.toFixed(2); };
      console.log(`FAIL  ${r.tag} (${r.o.id}): frame ${i} (${(i * STEP).toFixed(0)} ms): old [${r.o.out[i]}]  new [${r.n.out[i]}]; ${r.o.out.slice(0, end).filter((v, k) => far(v, r.n.out[k]) > 0.032).length} of ${end} frames differ${goneSame ? '' : ' (and the key leaves the page at a different frame)'}; the box travels ${moved(r.o.out)} px in the old build and ${moved(r.n.out)} in the new`); }
    else if (VERBOSE) console.log('ok    ' + r.tag + ' (' + r.o.id + ')');
  }
  console.log(bad ? `UI4 BOX FAIL: ${bad} of ${seen} acts, ${((Date.now() - t0) / 1000).toFixed(0)} s` : `UI4 BOX PASS: ${seen} acts on ${Object.values(SCREENS).reduce((n, v) => n + v[1].length, 0)} keys at ${WIDTHS.length} widths, every key's box the same in both builds at every frame${skipped ? ' (' + skipped + ' not on show and skipped)' : ''}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
