// node ui4-look.js <html> <outdir> [scene ...]      env: WIDTHS=360,900   PLAIN=1 (Pass 4 switched off: file names end -plain)   DARK=1   CALM=1 (reduced motion)   LIST=1
// Contact sheets of the PAGE round the canvas, to judge the interface's motion by eye: panels arriving and leaving, the
// flight-over card being written, buttons under a real pointer, the readouts reacting. One sheet per scene and width:
// <outdir>/<scene>-<width>[-plain][-dark][-calm].png. Every tile is a real picture of the page at a named moment of the page's
// own clock (ui4.js holds every animation and puts it where that clock says: read its header), so the same build gives the
// same sheet every time and two builds can be laid side by side moment for moment. A tile's label says what was done and
// how many ms on it is; '[...]' after it is what the page says (mode, panels on show, ghosts).
// Scenes (LIST=1 prints them with what each shows). Panels: home, takeoff, over, over-rich, shop, shop-buy, shop-close,
// missions, scores, title-shop, pause, resume, again.  Buttons (a real pointer: rest, hover, press, drag off and let go):
// btn-go, btn-side, btn-tool, btn-buy, btn-tab, btn-reset.  Readouts: hud-in, hud-fish, hud-beak, hud-winds, hud-streak,
// hud-squall, hud-ride, hud-score, banner.  And the builders' own (LIST=1 says what each shows): over-live, over-foot,
// pause-foot, shop-tabs, btn-wear, and real clicks: click-tool, click-tab, click-nope, click-buy, click-reset.
// What it does not show: sound, the real frame rate, touch (the pointer is a mouse), and anything a build draws on the
// canvas (the floating calls: look.js's calls-* scenes and calls4-probe.js). A page that throws is named in the sheet's line and the run exits 1.
const fs = require('fs'), os = require('os'), path = require('path');
const { open } = require(__dirname + '/shot.js');
const { ui } = require(__dirname + '/ui4.js');
const [file, out, ...asked] = process.argv.slice(2);
const PLAIN = process.env.PLAIN === '1', DARK = process.env.DARK === '1', CALM = process.env.CALM === '1';
const pad = (b, p, W, H) => { const x = Math.max(0, Math.floor(b.x - p)), y = Math.max(0, Math.floor(b.y - p)); return { x, y, width: Math.min(W, Math.ceil(b.x + b.width + p)) - x, height: Math.min(H, Math.ceil(b.y + b.height + p)) - y }; };
const IN = [0, 33, 67, 100, 133, 167, 200, 250, 300, 380, 480, 600];
const OUT = [0, 33, 67, 100, 133, 167, 200, 250, 320];
const FLY = `U.takeoff(11); U.sim(200);`;
const OVER = (rich) => `${rich ? 'U.rich(); S.levels.interest = 2; S.fx = k.effects();' : 'U.fresh();'} ${FLY} S.foam = ${rich ? 137 : 37}; S.caught = 3; S.beakfuls = ${rich ? 1 : 0}; S.clean = ${rich ? 2 : 0}; ${rich ? 'S.dist = 1310; S.threaded = 33;' : ''} k.setFoam(false); U.crash('skein'); U.live(() => U.toOver()); U.paint();`;
// a button under a real pointer: rest, hover, press, drag off and let go (no click is made, so the screen stays)
const button = (about, setup, sel, zoom) => ({ about, widths: [360], cols: 8, run: async (u) => {
  await u.js(setup); await u.rest();
  const b = await u.box(sel); if (!b) throw new Error('no such button on show: ' + sel);
  const clip = pad(b, 16, u.W, u.H), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  await u.snap('at rest', clip, zoom);
  await u.page.mouse('move', cx, cy); u.zero(); for (const t of [0, 33, 67, 100, 150, 220, 320]) await u.at(t, 'pointer on +' + t, clip, zoom);
  await u.page.mouse('down', cx, cy); u.zero(); for (const t of [0, 17, 33, 50, 83, 133]) await u.at(t, 'pressed +' + t, clip, zoom);
  await u.page.mouse('move', cx, cy + b.height + 60); await u.page.mouse('up', cx, cy + b.height + 60); u.zero(); for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 320, 420]) await u.at(t, 'let go +' + t, clip, zoom);
} });
const hud = (about, setup, steps, sel) => ({ about, widths: [360], cols: 8, run: async (u) => {
  await u.js(`U.rich(); for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); ${FLY} ${setup || ''} U.paint();`); await u.rest();
  const b = await u.box(sel || '#hud-left'), clip = pad(b || { x: 0, y: 0, width: 240, height: 200 }, 14, u.W, u.H);
  await u.snap('before', clip, 2);
  for (const [what, code, times] of steps) { await u.js(code + '; U.paint();'); u.zero(); for (const t of times || [0, 33, 67, 100, 150, 200, 280, 380]) await u.at(t, what + ' +' + t, clip, 2); }
} });
// (controls builder) a real CLICK: the pointer comes on, goes down, and is let go where it is, so the press does what it does
const click = (about, setup, sel, zoom, padBy) => ({ about, widths: [360], cols: 8, run: async (u) => {
  await u.js(setup); await u.rest();
  const b = await u.box(sel); if (!b) throw new Error('no such button on show: ' + sel);
  const clip = pad(b, padBy || 16, u.W, u.H), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  await u.snap('at rest', clip, zoom);
  await u.page.mouse('move', cx, cy); await u.rest(); await u.snap('pointer on, settled', clip, zoom);
  await u.page.mouse('down', cx, cy); u.zero(); for (const t of [0, 17, 33, 50, 83]) await u.at(t, 'pressed +' + t, clip, zoom);
  await u.page.mouse('up', cx, cy); u.zero(); for (const t of [0, 17, 33, 50, 67, 83, 100, 117, 133, 167, 200, 250, 320, 420]) await u.at(t, 'clicked +' + t, clip, zoom);
  await u.page.mouse('move', 1, u.H - 1); u.zero(); for (const t of [0, 33, 67, 100, 150, 220, 320]) await u.at(t, 'pointer off +' + t, clip, zoom);
} });
const SCENES = {
  'home': { about: 'from the flight-over card back to the title: the card leaves, the title arrives', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js(OVER(true)); await u.rest(); await u.snap('the card, at rest'); await u.js('k.homeGo(false); U.paint();'); u.zero(); for (const t of IN) await u.at(t, 'home +' + t); } },
  'takeoff': { about: 'from the title into a flight: the title leaves, the readouts arrive (the flight runs on under it)', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js('U.rich(); U.paint();'); await u.rest(); await u.snap('the title, at rest'); await u.js('k.act(); U.paint();'); u.zero();
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 400, 500]) { await u.fly(t); await u.snap('take-off +' + t); } } },
  'over': { about: 'a flight has ended: the card arrives and is written (a plain flight, nothing special on it)', widths: [360, 900], cols: 8, run: async (u) => {
    await u.js(OVER(false)); u.zero(); const clip = pad(await u.box('#panel-over'), 30, u.W, u.H);
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 360, 430, 500, 600, 700, 850, 1000, 1200, 1500, 1900, 2400]) await u.at(t, 'card +' + t, clip); } },
  'over-rich': { about: 'the card with everything on it: a new best, shoals cleared, a beakful, missions paid, interest', widths: [360], cols: 8, run: async (u) => {
    await u.js(OVER(true)); u.zero(); const clip = pad(await u.box('#panel-over'), 30, u.W, u.H);
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 360, 430, 500, 600, 700, 850, 1000, 1200, 1500, 1900, 2400]) await u.at(t, 'card +' + t, clip); } },
  'shop': { about: 'from the card into the shop: the card leaves, the shop arrives', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js(OVER(true)); await u.rest(); await u.snap('the card, at rest'); await u.js('k.openShop(null); U.paint();'); u.zero(); for (const t of IN) await u.at(t, 'shop +' + t); } },
  'shop-buy': { about: 'in the shop: a tab is turned, then something is bought (the row flashes, its pip lands, the price answers, the bank counts down)', widths: [360], cols: 8, run: async (u) => {
    await u.js(`U.rich(); k.openShop(null); U.paint();`); await u.rest(); await u.snap('the shop, at rest');
    await u.js(`k.shopTab(k.TABS[1].id); U.paint();`); u.zero(); for (const t of [0, 33, 67, 100, 150, 220, 320]) await u.at(t, 'tab turned +' + t);
    await u.js(`k.shopTab(k.TABS[0].id); U.paint();`); await u.rest();
    await u.js(`U.live(() => { const w = k.nextBuy(); k.buy(w.u.id); }); U.paint();`); u.zero(); for (const t of [0, 33, 67, 100, 150, 220, 320, 450, 650, 900]) await u.at(t, 'bought +' + t); } },
  'shop-close': { about: 'Done in the shop: the shop leaves and the card comes back WHOLE (it is not written again)', widths: [360], cols: 6, run: async (u) => {
    await u.js(OVER(true)); await u.rest(); await u.js('k.openShop(null); U.paint();'); await u.rest(); await u.snap('the shop, at rest'); await u.js('k.closeShop(); U.paint();'); u.zero(); for (const t of IN) await u.at(t, 'done +' + t); } },
  'missions': { about: 'from the card to the missions and back', widths: [360], cols: 6, run: async (u) => {
    await u.js(OVER(true)); await u.rest(); await u.js('k.openMissions(null); U.paint();'); u.zero(); for (const t of IN) await u.at(t, 'missions +' + t);
    await u.rest(); await u.js('k.closeMissions(); U.paint();'); u.zero(); for (const t of OUT) await u.at(t, 'done +' + t); } },
  'scores': { about: 'from the card to the best flights and back', widths: [360], cols: 6, run: async (u) => {
    await u.js(OVER(true)); await u.rest(); await u.js('k.scoreOpen(null); U.paint();'); u.zero(); for (const t of IN) await u.at(t, 'scores +' + t);
    await u.rest(); await u.js('k.scoreClose(); U.paint();'); u.zero(); for (const t of OUT) await u.at(t, 'done +' + t); } },
  'title-shop': { about: 'from the title into the shop and back', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js('U.rich(); U.paint();'); await u.rest(); await u.js('k.openShop(null); U.paint();'); u.zero(); for (const t of [0, 33, 67, 100, 150, 200, 280, 400]) await u.at(t, 'shop +' + t);
    await u.rest(); await u.js('k.closeShop(); U.paint();'); u.zero(); for (const t of [0, 33, 67, 100, 150, 200, 280, 400, 600]) await u.at(t, 'done +' + t); } },
  'pause': { about: 'a flight is paused: the card arrives', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js(`U.rich(); ${FLY} U.paint();`); await u.rest(); await u.snap('flying'); await u.js('k.setPaused(true); U.paint();'); u.zero(); for (const t of [0, 17, 33, 50, 67, 100, 133, 167, 200, 250, 320]) await u.at(t, 'paused +' + t); } },
  'resume': { about: 'the flight goes on: NOTHING of the pause card may be left over the play, from the first frame', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js(`U.rich(); ${FLY} k.setPaused(true); U.paint();`); await u.rest(); await u.snap('paused, at rest'); await u.js('k.setPaused(false); U.paint();'); u.zero();
    for (const t of [0, 17, 33, 67, 100, 200]) { await u.fly(t); await u.snap('resumed +' + t); } } },
  'again': { about: 'Fly again from the card: the card leaves as the flight begins', widths: [360, 900], cols: 6, run: async (u) => {
    await u.js(OVER(false)); await u.rest(); await u.snap('the card, at rest'); await u.js('S.overAge = 2; k.act(); U.paint();'); u.zero();
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 400]) { await u.fly(t); await u.snap('fly again +' + t); } } },
  'btn-go': button('the big button (Take off), three times its size', 'U.rich(); U.paint();', '#btn-start', 3),
  'btn-side': button('a small button (Upgrades, with its bank count)', 'U.rich(); U.paint();', '#btn-shop', 3),
  'btn-tool': button('a round button (Sound)', 'U.rich(); U.paint();', '#btn-sound', 4),
  'btn-buy': button('a price button in the shop (one that can be afforded)', 'U.rich(); k.openShop(null); U.paint();', '.buy[data-state="can"]', 4),
  'btn-tab': button('a tab in the shop (one not chosen)', 'U.rich(); k.openShop(null); U.paint();', '.tab[aria-selected="false"]', 3),
  'btn-reset': button('the reset chip on the title', 'U.rich(); U.paint();', '#btn-reset', 3),
  'hud-in': { about: 'the readouts arriving as a flight begins, close up', widths: [360], cols: 8, run: async (u) => {
    await u.js('U.rich(); for (const x of k.UPGRADES) S.levels[x.id] = x.prices.length; S.fx = k.effects(); k.syncUI(); U.paint();'); await u.rest(); await u.js('k.act(); U.paint();'); u.zero();
    const clip = { x: 0, y: 0, width: 360, height: 210 };
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 400, 550]) { await u.fly(t); await u.snap('take-off +' + t, clip, 2); } } },
  'hud-fish': hud('a fish is caught, then three in a row', '', [['fish', 'S.foam++; k.setFoam(true)'], ['fish 2', 'S.foam++; k.setFoam(true)', [0, 50]], ['fish 3', 'S.foam++; k.setFoam(true)', [0, 50]], ['fish 4', 'S.foam++; k.setFoam(true)', [0, 50, 100, 200, 300]]]),
  'hud-beak': hud('sand eels fill the beak, then a beakful', 'S.load = 0; k.setCatch();', [['an eel', 'S.load = 1; k.setCatch()', [0, 33, 67, 100, 150, 220]], ['two more', 'S.load = 3; k.setCatch()', [0, 33, 67, 100, 150, 220]], ['a beakful', 'S.load = 0; k.setCatch(true)', [0, 33, 67, 100, 150, 200, 300, 500, 800, 1000]]]),
  'hud-winds': hud('a second wind is spent, then an oilskin drop', '', [['a wind spent', 'S.windLeft = Math.max(0, S.windLeft - 1); k.setWinds()', [0, 33, 67, 100, 150, 220, 300, 450, 620]], ['a drop spent', 'S.oil = Math.max(0, S.oil - 1); k.setWinds()', [0, 33, 67, 100, 150, 220, 300, 450, 620]]], '#hud-left'),
  'hud-streak': hud('the streak meter fills, a gale streak lights, and it is lost', 'S.streak = 0; S.gale = 0; k.paintHeat();', [['streak 40%', 'S.streak = 0.4; k.paintHeat()', [0, 33, 67, 100, 150, 220]], ['streak 80%', 'S.streak = 0.8; k.paintHeat()', [0, 33, 67, 100, 150, 220]], ['gale lit', 'S.streak = 1; S.gale = 6; k.paintHeat()', [0, 33, 67, 100, 150, 220, 340, 510, 680]], ['streak lost', 'S.streak = 0; S.gale = 0; k.paintHeat()', [0, 33, 67, 100, 150, 220, 320]]]),
  'hud-squall': hud('the squall marker comes and goes', 'S.squallOn = false; k.paintHeat();', [['squall on', 'S.squallOn = true; k.paintHeat()', [0, 33, 67, 100, 150, 200, 280, 380]], ['squall off', 'S.squallOn = false; k.paintHeat()', [0, 33, 67, 100, 150, 200, 280]]]),
  'hud-ride': hud('the chip for a ride comes, runs low and goes', 'if (S.ride) k.rideOver(false); S.aboard.length = 0; k.setRide();', [['a ride', `k.ride('kite'); k.setRide()`, [0, 33, 67, 100, 150, 200, 280, 380]], ['running low', 'S.ride.t = 2; k.setRide()', [0, 75, 150, 225, 300, 375]], ['the ride ends', 'k.rideOver(false); S.aboard.length = 0; k.setRide()', [0, 33, 67, 100, 150, 200, 280]]], '.hud'),
  'hud-score': hud('the distance: a bump, a 250 m mark, a new best, a hit', '', [['bump', 'k.setScore(true)', [0, 33, 67, 100, 150, 220]], ['mark', 'k.setScore(true, true)', [0, 33, 67, 100, 150, 220, 300, 420]], ['new best', 'k.bestFx()', [0, 33, 67, 100, 150, 220, 300, 420]], ['hit', `document.getElementById('score').classList.remove('thud'); void document.getElementById('score').offsetWidth; document.getElementById('score').classList.add('thud')`, [0, 33, 67, 100, 150, 220, 320]]]),
  'banner': { about: 'the notice that rides low on the water (Flight ended ...)', widths: [360, 900], cols: 7, run: async (u) => {
    await u.js(`U.rich(); U.paint(); k.showBanner('Flight ended', '1,243 m flown, 37 fish banked');`); u.zero(); const b = await u.box('#banner'), clip = pad(b || { x: 0, y: u.H - 140, width: u.W, height: 140 }, 40, u.W, u.H);
    for (const t of [0, 33, 67, 100, 133, 167, 200, 260, 340, 450, 1400, 2400, 2500, 2600, 2700, 2790, 2850]) await u.at(t, 'notice +' + t, clip, 2); } },
  'over-live': { about: '(panels builder) the card with everything on it, with the page\'s counts LIVE (hooks.manual off), so the bank\'s delayed count shows', widths: [360], cols: 8, run: async (u) => {
    await u.js(OVER(true) + ' k.hooks.manual = false;'); u.zero(); const clip = pad(await u.box('#panel-over'), 30, u.W, u.H);
    for (const t of [0, 33, 67, 100, 133, 167, 200, 250, 300, 360, 430, 500, 560, 620, 700, 780, 860, 950, 1050, 1150, 1250, 1400, 1900, 2400]) await u.at(t, 'card +' + t, clip); } },
  'over-foot': { about: '(second pass) the card being set down, close on its lower left corner, frame by frame', widths: [360], cols: 7, run: async (u) => {
    await u.js(OVER(true)); u.zero(); const b = await u.box('#panel-over');
    const clip = { x: Math.max(0, Math.floor(b.x - 14)), y: Math.floor(b.y + b.height - 150), width: 190, height: 184 };
    for (const t of [0, 17, 33, 50, 67, 83, 100, 117, 133, 150, 167, 200, 250, 400]) await u.at(t, 'card +' + t, clip, 2); } },
  'pause-foot': { about: '(second pass) the pause card brought down, close on its lower left corner, frame by frame', widths: [360], cols: 7, run: async (u) => {
    await u.js(`U.rich(); ${FLY} U.paint();`); await u.rest(); await u.js('k.setPaused(true); U.paint();'); u.zero(); const b = await u.box('#panel-pause');
    const clip = { x: Math.max(0, Math.floor(b.x - 14)), y: Math.floor(b.y + b.height - 150), width: 190, height: 184 };
    for (const t of [0, 17, 33, 50, 67, 83, 100, 117, 133, 150, 200]) await u.at(t, 'paused +' + t, clip, 2); } },
  'shop-tabs': { about: '(second pass) which way a tab turns: to the third tab (its rows come from the right), then back to the first (from the left)', widths: [360], cols: 7, run: async (u) => {
    await u.js(`U.rich(); k.openShop(null); U.paint();`); await u.rest(); const b = await u.box('#shop-list'); const clip = { x: Math.floor(b.x - 8), y: Math.floor(b.y - 50), width: Math.ceil(b.width + 16), height: Math.min(260, Math.ceil(b.height + 60)) };
    await u.snap('the shop, at rest', clip, 1.5);
    await u.js(`k.shopTab(k.TABS[2].id); U.paint();`); u.zero(); for (const t of [0, 33, 67, 100, 150, 220]) await u.at(t, 'to tab 3 +' + t, clip, 1.5);
    await u.rest();
    await u.js(`k.shopTab(k.TABS[0].id); U.paint();`); u.zero(); for (const t of [0, 33, 67, 100, 150, 220, 400]) await u.at(t, 'back to tab 1 +' + t, clip, 1.5); } },
  'btn-wear': button('a price button that is a switch (Wear: owned, not worn; a cream key)', 'U.rich(); const w0 = k.WARDROBE[0]; S.owned[w0.id] = 1; if (S.worn[w0.slot] === w0.id) delete S.worn[w0.slot]; k.openShop(null); k.shopTab("wardrobe"); U.paint();', '.buy[data-state="wear"]', 4),
  'click-tool': click('the sound button, clicked (its mark changes; the key comes back up under the pointer)', 'U.rich(); U.paint();', '#btn-sound', 4),
  'click-tab': click('a tab in the shop, clicked (it is chosen: its shadow springs out)', 'U.rich(); k.openShop(null); U.paint();', '.tab[aria-selected="false"]', 3, 40),
  'click-nope': click('a price out of reach, clicked (it must not go down: it rattles)', 'U.rich(); S.earned = 0; k.openShop(null); U.paint();', '.buy[data-state="short"]', 4),
  'click-buy': click('a price paid by a real click', 'U.rich(); k.openShop(null); U.paint();', '.buy[data-state="can"]', 4),
  'click-reset': click('the reset chip, clicked once (it arms)', 'U.rich(); U.paint();', '#btn-reset', 3, 60),
};
if (process.env.LIST === '1' || !file || !out) { for (const n of Object.keys(SCENES)) console.log(n.padEnd(12) + SCENES[n].about + '   (' + SCENES[n].widths.join(', ') + ' wide)'); if (!file || !out) console.log('usage: node ui4-look.js <html> <outdir> [scene ...]'); process.exit(file && out ? 0 : 2); }
const names = asked.length ? asked : Object.keys(SCENES);
for (const n of names) if (!SCENES[n]) { console.error('no such scene: ' + n + ' (LIST=1 lists them)'); process.exit(2); }
const widths = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : null;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
async function sheet(name, W, tmp) {
  const sc = SCENES[name], H = 640, tiles = [], dir = path.join(tmp, name + '-' + W); fs.mkdirSync(dir, { recursive: true });
  const page = await ui(file, { width: W, height: H, scale: 2, dark: DARK, reduce: CALM, plain: PLAIN });
  let t0 = 0, threw = 0, logs = [];
  const u = { page, W, H,
    js: (code) => page.eval(`(async () => { ${code}; U.touch(); return 0; })()`),   // (U.touch: whatever the act has set moving is held at its first moment at once, so the '+0' tile is its first frame and not some real milliseconds in)
    box: (sel) => page.eval(`U.box(${JSON.stringify(sel)})`),
    rest: async () => { await page.eval('U.advance(3200).then(() => 0)'); await page.eval('U.paint(); 0'); },
    zero: () => { t0 = -1; },
    async at(ms, label, clip, zoom) { if (t0 < 0) t0 = (await page.eval('U.now()')) - 0; const now = await page.eval('U.now()'); await page.eval(`U.advance(${Math.max(0, t0 + ms - now)}).then(() => 0)`); await page.eval('U.paint(); 0'); await u.snap(label, clip, zoom); },
    async fly(ms) { if (t0 < 0) t0 = (await page.eval('U.now()')) - 0; const now = await page.eval('U.now()'); await page.eval(`U.run(${Math.max(0, t0 + ms - now)}).then(() => 0)`); await page.eval('U.paint(); 0'); },
    async snap(label, clip, zoom) { const f = path.join(dir, tiles.length + '.png'), c = clip || { x: 0, y: 0, width: W, height: H }, z = zoom || (clip ? 1 : W > 500 ? 0.5 : 0.75);
      const said = JSON.parse(await page.eval(`JSON.stringify(U.said())`));
      await page.tile(f, c, z); tiles.push({ f, w: Math.round(c.width * z), h: Math.round(c.height * z), label: label + '  [' + said.stage + (said.paused ? ' paused' : '') + (said.ghosts ? ' ghosts ' + said.ghosts : '') + ']' }); } };
  try { await sc.run(u); threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION')).length; logs = page.logs.slice(0, 4); }
  finally { await page.close(); }
  const cols = sc.cols || 6, tw = Math.max(...tiles.map((t) => t.w)), th = Math.max(...tiles.map((t) => t.h)), width = Math.max(420, cols * (tw + 4) + 8), rows = Math.ceil(tiles.length / cols), height = 24 + rows * (th + 20) + 4;
  let html = '';
  tiles.forEach((t, i) => { const x = 4 + (i % cols) * (tw + 4), y = 24 + Math.floor(i / cols) * (th + 20); html += `<img src="${path.basename(t.f)}" width="${t.w}" height="${t.h}" style="position:absolute;left:${x}px;top:${y}px"><div style="position:absolute;left:${x}px;top:${y + th + 2}px;width:${tw}px;height:14px;overflow:hidden;white-space:nowrap">${esc(t.label)}</div>`; });
  const tag = (PLAIN ? '-plain' : '') + (DARK ? '-dark' : '') + (CALM ? '-calm' : ''), png = path.join(out, `${name}-${W}${tag}.png`), f = path.join(dir, 'sheet.html');
  fs.writeFileSync(f, `<body style="margin:0;background:#222;font:11px/14px monospace;color:#fff"><div style="padding:4px 6px;white-space:nowrap">${esc(`${name}, ${W} wide${PLAIN ? ', Pass 4 OFF' : ''}${DARK ? ', dark' : ''}${CALM ? ', reduced motion' : ''}: ${path.basename(file)}   ${sc.about}`)}</div>${html}</body>`);
  const p = await open(f, { width, height, scale: 1 });
  try { await p.shot(png); } finally { await p.close(); }
  return { name, W, png, n: tiles.length, threw, logs, labels: tiles.map((t) => t.label) };
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ui4-')), t0 = Date.now(); let bad = 0, made = 0;
  try {
    for (const name of names) for (const W of (widths || SCENES[name].widths)) {
      let s; try { s = await sheet(name, W, tmp); } catch (e) { console.log(`sheet ${name}-${W}   FAILED: ${String(e.message || e).slice(0, 300)}`); bad++; continue; }
      made++; console.log(`sheet ${s.png}   ${s.n} tiles${s.threw ? '   THE PAGE THREW ' + s.threw : ''}`); if (s.threw) { bad++; for (const l of s.logs) console.log('    page: ' + String(l).slice(0, 240)); }
      if (process.env.LABELS === '1') for (const l of s.labels) console.log('    ' + l);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`UI4 LOOK: ${made} sheets in ${out}, ${((Date.now() - t0) / 1000).toFixed(1)} s` + (bad ? `   FAIL: ${bad} sheet(s) failed or threw` : ''));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
