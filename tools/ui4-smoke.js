// node ui4-smoke.js <html> [width]      A real session under the game's OWN loop and the real clock (nothing pinned, nothing held):
// real clicks take off, the flight is ended, the card comes up, the shop is opened, a tab turned, something bought, Done,
// missions, scores, home, take off again, pause and resume with the keyboard. After each act it waits in real time and
// says what the page is, how many ghosts are still about, and whether the page threw. PASS: nothing threw, no ghost
// outlives half a second, and every act did what it says. (The other interface tools hold the page's clock; this one
// is the check that nothing depends on their doing so.)
const { open } = require(__dirname + '/shot.js');
const [file, w] = process.argv.slice(2), W = +w || 360, H = 640;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const page = await open(file, { width: W, height: H, scale: 1 });
  const out = []; let bad = 0;
  const said = () => page.eval(`(() => { const k = window.__kc, S = k.S, show = (id) => !document.getElementById(id).hidden; return JSON.stringify({ mode: S.mode, paused: !!S.paused, shop: !!S.shopOpen, mis: !!S.missionsOpen, scores: !!S.scoresOpen, card: show('panel-over'), title: show('panel-start'), ghosts: document.querySelectorAll('.p4-ghost').length, p4: document.getElementById('stage').classList.contains('p4'), bank: k.bank() }); })()`);
  const box = (sel) => page.eval(`(() => { for (const e of document.querySelectorAll(${JSON.stringify(sel)})) { const r = e.getBoundingClientRect(); if (!(r.width && r.top >= 0 && r.bottom <= innerHeight)) continue; const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (top && (top === e || e.contains(top))) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; })()`);   // the first one that is on show
  const click = async (sel) => { const b = await box(sel); if (!b) throw new Error('not on show: ' + sel); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) { await page.send('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 }); if (type === 'mousePressed') await sleep(60); } };
  const key = async (key, code) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: key === 'Escape' ? 27 : key === ' ' ? 32 : 80 }); await sleep(50); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: key === 'Escape' ? 27 : key === ' ' ? 32 : 80 }); };
  const step = async (name, fn, want, wait) => { await fn(); await sleep(60); const early = JSON.parse(await said()); await sleep(wait || 700); const s = JSON.parse(await said()); const ok = want(s) && s.ghosts === 0; if (!ok) bad++; out.push(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(s)}${early.ghosts ? '   (a ghost was about 60 ms after: ' + early.ghosts + ')' : ''}`); };
  try {
    await page.eval(`(() => { const k = window.__kc; k.wipeAll(); k.S.earned = 5000; k.S.fx = k.effects(); k.syncUI(); return 0; })()`);
    await sleep(600);
    await step('the title', async () => {}, (s) => s.mode === 'ready' && s.title && s.p4);
    await step('Take off (a click)', () => click('#btn-start'), (s) => s.mode === 'playing' && !s.title);
    await step('the flight is ended (forced), and the card comes up by itself', () => page.eval(`(() => { const k = window.__kc; k.S.windLeft = 0; k.S.aboard.length = 0; if (k.S.ride) k.rideOver(true); k.S.ghost = 0; k.crash('skein', null); return 0; })()`), (s) => s.mode === 'over' && s.card, 5000);
    await step('Shop (a click on the card)', () => click('#btn-shop-2'), (s) => s.shop && !s.card);
    await step('a tab turned', () => click('.tab[aria-selected="false"]'), (s) => s.shop);
    const b0 = JSON.parse(await said()).bank;
    await step('something bought', () => click('.buy[data-state="can"]'), (s) => s.shop && s.bank < b0, 1200);
    await step('Done', () => click('#btn-shop-done'), (s) => !s.shop && s.card);
    await step('Missions, then Done', async () => { await click('#btn-mis-2'); await sleep(500); await click('#btn-mis-done'); }, (s) => !s.mis && s.card);
    await step('Scores, then Escape', async () => { await click('#btn-scores-2'); await sleep(500); await key('Escape', 'Escape'); }, (s) => !s.scores && s.card);
    await step('Home', () => click('#btn-home'), (s) => s.mode === 'ready' && s.title);
    await step('Take off again', () => click('#btn-start'), (s) => s.mode === 'playing');
    await step('P pauses', () => key('p', 'KeyP'), (s) => s.paused, 400);
    await step('Carry on (a click)', () => click('#btn-resume'), (s) => !s.paused && s.mode === 'playing', 400);
    await step('P, then Space flies on', async () => { await key('p', 'KeyP'); await sleep(300); await key(' ', 'Space'); }, (s) => !s.paused, 400);
    await step('ended again, Fly again when the card allows it', async () => { await page.eval(`(() => { const k = window.__kc; k.S.windLeft = 0; k.S.aboard.length = 0; if (k.S.ride) k.rideOver(true); k.S.ghost = 0; k.crash('sea', null); return 0; })()`); for (let i = 0; i < 60; i++) { await sleep(150); if (JSON.parse(await said()).card) break; } await sleep(700); await click('#btn-again'); }, (s) => s.mode === 'playing' && !s.card, 900);
  } catch (e) { bad++; out.push('FAIL  ' + String(e.message || e).slice(0, 200)); }
  const threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION'));
  await page.close();
  for (const l of out) console.log(l);
  if (threw.length) { bad++; console.log('THE PAGE THREW: ' + threw.slice(0, 3).join(' | ').slice(0, 400)); }
  console.log(bad ? `UI4 SMOKE FAIL: ${bad}` : `UI4 SMOKE PASS: ${out.length} acts under the game's own loop, nothing thrown, no ghost left behind`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
