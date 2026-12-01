// The screen build's own checks: node logic.js <html>      Prints what it measured and ends with one PASS or FAIL line.
// The readout, the bank, the card's words, every mission slot, old saves, the title's run and the take-off.
// Brought up to date for the tumble: a flight is settled when the puffin comes to REST, not at the hit, so every
// reading of the bank, the furthest flight and the missions steps to the rest first (land), and the metres are read there.
const fs = require('fs');
const { load } = require(__dirname + '/harness');
const file = process.argv[2];
if (!file) { console.log('usage: node logic.js <html>'); process.exit(2); }
const html = fs.readFileSync(file, 'utf8');
let fails = 0;
const ok = (cond, what, got) => { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + what + (got === undefined ? '' : '  ' + (typeof got === 'string' ? got : JSON.stringify(got)))); };
const section = (name, fn) => { try { fn(); } catch (e) { fails++; console.log('FAIL ' + name + ' threw\n' + String(e.stack).split('\n').slice(0, 6).join('\n')); } };
const fresh = (opt) => { const k = load(file, Object.assign({ W: 900, H: 640 }, opt || {})); k.S.mode = 'over'; k.S.overShown = true; return k; };
const clearAir = (k) => { const S = k.S; S.stacks.length = 0; S.eels.length = 0; S.skuas.length = 0; S.gusts.length = 0; S.bubbles.length = 0; S.pickup = null; };
// open air: every hazard is cleared before each step, so only the sea and the ceiling are met
const go = (k, n, hold, each) => { if (hold) k.down('t'); else k.up('t'); for (let i = 0; i < n && k.S.mode === 'playing'; i++) { clearAir(k); k.step(1); if (each) each(i); } };
const land = (k) => { const S = k.S; k.up('t'); k.crash('skua', null); for (let i = 0; i < 4000 && !(S.mode === 'over' && S.overShown); i++) k.step(1); };
const take = (k, seed) => { k.up('t'); k.S.mode = 'over'; k.S.overShown = true; k.startFlight(seed); k.up('t'); clearAir(k); };
const pilot = (k, held) => {                          // the hold-pilot of check.js: steer at the leg's line if it has one
  const S = k.S, b = S.bird; let ahead = null;
  for (const st of S.stacks) if (!st.threaded) { ahead = st; break; }
  const target = ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : k.V.seaY * 0.46;
  const want = b.y + b.vy * 0.1 > target;
  if (want !== held.v) { if (want) k.down('pilot'); else k.up('pilot'); held.v = want; }
};
const OLD = /keyhole|thread|flutter|\bflap|\btap\b|bubble|\bstack|\bhail|\bpoints?\b|\bforce\b|skim/i;   // words of the game this was

section('the title and the take-off', () => {
  for (const [W, H, calm] of [[900, 640, false], [360, 640, false], [390, 844, true]]) {
    const k = load(file, { W, H }), S = k.S, V = k.V, floor = () => V.seaY - k.TUNE.floor;
    if (calm) k.hooks.calm = true;
    let off = 0, bits = 0;
    for (let i = 0; i < 360; i++) { k.step(1); off = Math.max(off, Math.abs(S.bird.y - floor())); bits = Math.max(bits, S.bits.length); }
    ok(S.mode === 'ready' && S.bird.skim === true && off <= (calm ? 0 : 1.5) && (calm ? bits === 0 : bits > 0 && bits < 40),
      `${W}x${H}${calm ? ' calm' : ''}: the title puffin runs on the water` + (calm ? ', still, with no spray' : ', with a little spray'), { birdX: V.birdX, y: +S.bird.y.toFixed(1), floor: floor(), furthestOff: +off.toFixed(2), sprayBits: bits });
    k.act();                                          // the press that starts the flight (the hold itself comes after it, as on the page)
    const y0 = S.bird.y, vy0 = S.bird.vy; let high = 0;
    for (let i = 0; i < 90; i++) { k.step(1); high = Math.max(high, floor() - S.bird.y); }
    ok(S.mode === 'playing' && y0 === floor() && vy0 === 0 && high < 0.01 && S.bird.skim, 'a flight starts as a run on the water: no hop', { y0, vy0, highestInFirst90Steps: +high.toFixed(3), skim: S.bird.skim });
    k.down('t'); let lifted = -1;
    for (let i = 0; i < 120 && lifted < 0; i++) { clearAir(k); k.step(1); if (floor() - S.bird.y > 30) lifted = i + 1; }
    ok(lifted > 0 && lifted < 60, 'and the first hold lifts it: 30 units up in under half a second', { steps: lifted });
    k.up('t'); let back = -1;
    for (let i = 0; i < 400 && back < 0; i++) { clearAir(k); k.step(1); if (S.bird.skim) back = i + 1; }
    ok(back > 0 && S.mode === 'playing', 'let go and it drops back to the run, still flying', { steps: back, mode: S.mode });
  }
});

section('the readout', () => {
  const k = fresh(), S = k.S; let n = 0, wrong = 0, writes = 0, last = null; const held = { v: false };
  ok(k.hudRead().bestHidden === true || (k.startFlight(1), k.hudRead().bestHidden === true), 'with no furthest flight, no best is shown', k.hudRead());
  S.mode = 'over'; S.overShown = true; S.far = 1243;
  k.startFlight(4242);
  ok(k.hudRead().best === '1,243' && k.hudRead().bestHidden === false, 'the best under the distance reads the furthest flight', k.hudRead());
  while (S.mode === 'playing' && n < 36000) {
    pilot(k, held); k.step(1); n++;
    const shown = k.hudRead().dist, want = k.distFmt(Math.floor(S.dist));
    if (S.mode === 'playing' && shown !== want) wrong++;
    if (shown !== last) { writes++; last = shown; }
    if (n === 400) { S.foam = 137; k.setFoam(true); }
  }
  k.up('pilot');
  const metres = Math.floor(S.dist);
  ok(metres > 50 && wrong === 0 && writes <= metres + 2, 'the headline reads whole metres, matches S.dist on every step, and is written only when it changes', { steps: n, metres, shown: k.hudRead().dist, mismatches: wrong, writes });
  ok(k.hudRead().fish === String(S.foam) && S.foam >= 137, 'the fish counter reads S.foam', { fish: k.hudRead().fish, foam: S.foam });
  const fc = (html.match(/function setForecast\(announce\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(fc.length > 40 && !/el\.|showBanner|textContent/.test(fc) && /Sound\.rise\(\)/.test(fc), 'a stage change writes nothing the player reads: setForecast touches no element and shows no banner, only the wind rising', fc.length + ' characters');
  ok(k.distFmt(12345) === '12,345' && /id="foam"[^>]*aria-label="Fish caught: 0"/.test(html) && /id="hud-best"[^>]*hidden/.test(html) && /id="forecast"[^>]*hidden/.test(html),
    'in the page: the counter is labelled fish, the best starts hidden, the forecast chip is hidden');
});

section('the bank and the card', () => {
  const k = fresh(), S = k.S; k.hooks.bare = true;
  const flight = (steps, seed, levels) => {
    Object.assign(S.levels, levels || {});
    take(k, seed); go(k, 40, true);
    let hit = 0; go(k, steps, false, () => { if (S.bestHit) hit++; });
    S.score = 999; S.foam = 5; S.caught = 2; S.clean = 1;     // points, if anything still adds them, must not reach the bank or the card
    const before = S.earned, bestHit = S.bestHit; land(k);
    const dist = S.dist;                               // the flight's distance is the distance at rest: the skid counts
    const pay = k.Missions.view().paid, base = (5 + pay) * k.TEST_PAY, interest = Math.floor(base * S.fx.interest / 100);
    return { metres: Math.floor(dist), far: S.far, newBest: S.newBest, bestHit, pay, banked: S.banked, expect: base + interest, interest, gained: S.earned - before, says: k.paintOver() };
  };
  const a = flight(900, 1), b = flight(400, 2), c = flight(1500, 3, { interest: 2 });
  ok(a.newBest && a.far === a.metres && !a.bestHit, 'a first flight sets the furthest flight, with no fanfare in the air', { metres: a.metres, far: a.far });
  ok(!b.newBest && b.far === a.far, 'a shorter flight does not', { metres: b.metres, far: b.far });
  ok(c.newBest && c.far === c.metres && c.far > a.far && c.bestHit, 'a longer one does, and New best fired in the air', { metres: c.metres, far: c.far });
  for (const f of [a, b, c]) ok(f.banked === f.expect && f.gained === f.expect, 'the bank takes (fish + mission pay) x TEST_PAY plus interest, and nothing else', { TEST_PAY: k.TEST_PAY, fish: 5, pay: f.pay, interest: f.interest, banked: f.banked, expect: f.expect });
  ok(/5 fish caught, 1 whole shoal cleared\. 2 sand eels caught\./.test(c.says) && !OLD.test(c.says) && !/999/.test(c.says), 'the screen-reader summary speaks of fish, shoals and eels, and of no points', c.says);
  const card = (html.match(/<section class="card" id="panel-over"[\s\S]*?<\/section>/) || [''])[0];
  const rows = (card.match(/<dt>([^<]*)<\/dt>/g) || []).map((s) => s.replace(/<\/?dt>/g, ''));
  ok(rows.join('|') === 'Furthest flight|Fish caught|Sand eels caught|Missions|In the bank' && !/over-points/.test(card), 'the card\'s rows', rows);
  let rank150 = '', rankTop = 0; for (const r of k.RANKS) { if (150 >= r[0]) rank150 = r[1]; rankTop = r[0]; }
  ok(rank150 !== k.RANKS[0][1] && rankTop >= 3000 && rankTop <= 4000 && !k.RANKS.some((r) => OLD.test(r[1])), 'ranks stay in metres: 150 m earns a step, the top is near 3,500 m', k.RANKS.map((r) => r.join(' ')));
});

section('the words', () => {
  const k = fresh(), bad = [];
  for (const u of k.UPGRADES) { if (OLD.test(u.name)) bad.push(u.name); for (let n = 1; n <= u.prices.length; n++) { const s = u.says(n); if (!s || OLD.test(s)) bad.push(u.id + n + ': ' + s); } }
  for (const w of k.storeWares) if (OLD.test(w.says()) || OLD.test(w.name)) bad.push(w.id + ': ' + w.says());
  for (const id of Object.keys(k.RIDES)) if (id !== 'bubble' && OLD.test(k.RIDES[id].how)) bad.push(id + ': ' + k.RIDES[id].how);
  ok(bad.length === 0, 'no upgrade, store or ride line speaks of the old game', bad.length ? bad : k.UPGRADES.length + ' upgrades, ' + k.storeWares.length + ' stores, ' + Object.keys(k.RIDES).length + ' rides');
  const markup = html.slice(html.indexOf('<main'), html.indexOf('<script>\n(() =>')).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, (t) => (t.match(/aria-label="[^"]*"/) || [''])[0] + ' ');
  const hits = (markup.match(new RegExp(OLD.source, 'gi')) || []).filter((w) => !/^(keyhole|tap)$/i.test(w));       // the game is still called Keyhole Coast, and a paused flight is still resumed with a tap
  ok(hits.length === 0, 'nor does any text or label in the page', hits.length ? hits : 'clean');
  console.log('     the stone upgrade is now: ' + k.UPGRADES.find((u) => u.id === 'stone').name + ' / ' + [1, 2, 3].map((n) => k.UPGRADES.find((u) => u.id === 'stone').says(n)).join(' / '));
});

section('missions', () => {
  const k = fresh(), S = k.S, M = k.Missions; k.hooks.bare = true;
  // how each slot is met at its first level: [track, slot, what to do in flight]
  const meet = [
    [0, 0, (need) => { S.dist = need; }],
    [0, 1, (need) => { let n = 0; while ((S.tally.dry || 0) < need + 1 && n < 12000 && S.mode === 'playing') { go(k, 1, true); n++; } return 'held clear of the sea for ' + S.tally.dry.toFixed(1) + ' m in ' + n + ' steps'; }],   // really fly it
    [0, 2, (need) => { S.threaded = need; }],
    [0, 3, (need) => { S.dist = need; }],
    [0, 4, (need) => { for (let i = 1; i < need; i++) { land(k); take(k, 50 + i); } }],
    [1, 0, (need) => { S.foam = need; }],
    [1, 1, (need) => { S.caught = need; }],
    [1, 2, (need) => { S.clean = need; }],
    [1, 3, (need) => { S.foam = need; }],
    [1, 4, (need) => { S.foam = Math.ceil(need / k.TEST_PAY); }],
    [2, 0, (need) => { go(k, Math.ceil((need + 1.6) * 120), false); return 'ran for ' + S.tally.skim.toFixed(2) + ' s'; }],     // really run: let go and patter along the sea
    [2, 1, (need) => { for (let i = 0; i < need; i++) { k.ride('kite'); k.rideOver(false); } }],
    [2, 2, (need) => { k.ride('kite'); const d0 = S.dist; go(k, 2400, true, () => {}); return 'rode ' + S.tally.rideM.toFixed(1) + ' m of ' + (S.dist - d0).toFixed(1) + ' flown'; }],   // really ride
    [2, 3, (need) => { S.tally.broken = need; }],
    [2, 4, (need) => { S.tally.slipped = need; }],
  ];
  const texts = [];
  for (const [i, j, act] of meet) {
    const n = [0, 0, 0]; n[i] = j; k.setMissions(n, [0, 0, 0]);
    Object.assign(S.levels, { sturdy: j === 2 && i === 2 ? 3 : 0 });
    take(k, 30 + i * 5 + j); go(k, 30, true);
    const slot = M.view().slots[i], bank0 = S.earned;
    const note = act(slot.need) || '';
    go(k, 2, false);
    const met = M.view().slots[i].met; land(k);
    const v = M.view(), closed = v.closed.find((c) => c.text === slot.text);
    texts.push(slot.text);
    ok(met && !!closed && closed.reward === slot.reward && S.mis.n[i] === j + 1 && S.earned - bank0 >= slot.reward * k.TEST_PAY, `${slot.track} ${j}: "${slot.text}" is met and pays ${slot.reward}`, note || undefined);
  }
  const all = []; for (const t of M.TRACKS) for (const m of t.list) for (const a of m.at) all.push(m.say(a));
  const stale = all.filter((t) => OLD.test(t));
  ok(stale.length === 0 && all.length === 75 && M.TRACKS.every((t) => t.list.length === 5), 'three tracks of five slots, and no mission speaks of the old game at any of its five levels', stale.length ? stale : all.length + ' texts');
  console.log('     first level: ' + texts.join(' | '));
  console.log('     fifth level: ' + M.TRACKS.map((t) => t.list.map((m) => m.say(m.at[4])).join(' | ')).join(' | '));
  // the stretch clear of the sea is the longest one, and touching the sea ends it
  take(k, 97); go(k, 400, true); const first = S.tally.dry; go(k, 400, false); const onSea = S.bird.skim, kept = S.tally.dry; go(k, 150, true);
  ok(first > 20 && onSea && kept >= first && S.tally.dry === kept && k.feel.dry < first, 'the stretch clear of the sea: the longest is kept, and touching the sea starts a new one', { first: +first.toFixed(1), afterLanding: +kept.toFixed(1), newStretch: +k.feel.dry.toFixed(1) });
  take(k, 99); k.ride('launch'); go(k, 240, false);
  ok(S.tally.rideM === 0, 'metres on the tailwind launch are not metres on a ride', S.tally.rideM);
  take(k, 98); go(k, 600, true);
  ok(S.tally.skim === 0, 'no running is counted in the air', S.tally.skim);
  // an old save: positions well round the tracks, and one from before missions (and before distance) existed
  const o = fresh(); o.absorb({ v: 1, best: 44, earned: 5000, levels: { eye: 2, stone: 1, foam: 3 }, missions: { n: [7, 3, 11], have: [30, 60, 2] } });
  const ov = o.Missions.view(), saved = o.progress();
  ok(o.S.mis.n.join() === '7,3,11' && o.S.mis.have.join() === '30,60,2' && ov.slots.length === 3 && ov.done === 21 && o.S.far === 0 && o.levelOf('stone') === 0 && o.levelOf('foam') === 0 && o.bank() === 0 && o.S.earned === 0,
    'a save from the testing phase still loads: mission positions kept, and nothing bought or banked comes through', { slots: ov.slots.map((s) => s.text), bank: o.bank(), earned: o.S.earned, keys: Object.keys(saved) });
  ok(Object.keys(saved).join() === 'v,era,gen,best,far,earned,levels,owned,missions,storesSpent,scores' && saved.era === 3 && saved.gen === 0, 'and the save keeps its shape, with the era it was written in and its reset count', Object.keys(saved));
  { // a save written since then keeps what it has, under the ids the upgrades have always had
    const n = fresh(); n.absorb({ v: 1, era: 3, earned: 5000, levels: { eye: 2, stone: 1, foam: 3 } });
    ok(n.bank() === 5000 - 25 - 120 - 80 - 50 - 250 - 1000 && n.levelOf('stone') === 1 && n.levelOf('foam') === 3, 'a save written after the testing phase keeps its bank and its levels', { bank: n.bank() });
  }
  const z = fresh(); z.absorb({ best: 9, earned: 10 });
  ok(z.S.mis.n.join() === '0,0,0' && z.Missions.view().slots.length === 3, 'a save from before missions starts every track at its first', z.Missions.view().slots.map((s) => s.text));
});

section('a ride picked up can be steered away at once', () => {
  const out = {};
  for (const kind of ['kite', 'float', 'cloud']) {
    const k = fresh(), S = k.S; k.hooks.bare = true;
    take(k, 9); go(k, 200, true); go(k, 40, false); k.ride(kind);
    go(k, 60, false);                                 // half a second with nothing held
    out[kind] = Math.round(S.bird.vy);
  }
  ok(out.kite > 100 && out.float < -150 && out.cloud > 120, 'half a second after mounting, a ride let go is already well on its way (kite and cloud down, float up)', out);
});

section('the tumble', () => {
  const hitAt = (k, speed, yFrac, seed) => {          // a flight in open air, set to a pace and a height, then knocked down
    const S = k.S, V = k.V;
    take(k, seed || 7); go(k, 30, true);
    S.speed = speed; S.bird.y = k.TUNE.ceiling + (V.seaY - k.TUNE.floor - k.TUNE.ceiling) * yFrac; S.bird.vy = 0;
    k.up('t'); k.crash('skua', null);
  };
  const toRest = (k, each) => { let n = 0; while (k.S.mode === 'dying' && n < 2000) { k.step(1); n++; if (each) each(n); } return n; };
  // 1. the skid's length and time, over paces and heights
  const rows = {};
  for (const [name, speed, y] of [['slow low', 222, 1], ['slow high', 222, 0], ['full low', 390, 1], ['full mid', 390, 0.5], ['full high', 390, 0], ['squall high', 468, 0]]) {
    const k = fresh(), S = k.S; k.hooks.bare = true;
    hitAt(k, speed, y);
    const d0 = S.dist; let back = 0, last = S.dist, wrongHud = 0, peaks = [], lastVy = S.bird.vy;
    const n = toRest(k, () => { if (S.dist < last) back++; last = S.dist; if (S.mode === 'dying' && k.hudRead().dist !== k.distFmt(Math.floor(S.dist))) wrongHud++;
      if (S.tumble.phase === 0 && S.tumble.skips && lastVy < 0 && S.bird.vy >= 0) peaks.push(+(k.V.seaY - 9 - S.bird.y).toFixed(1)); lastVy = S.bird.vy; });
    rows[name] = { skid: +(S.dist - d0).toFixed(1), secs: +(n / 120 + 0.07).toFixed(2), skips: S.tumble.skips, peaks, back, wrongHud, mode: S.mode };
  }
  const full = ['full low', 'full mid', 'full high'].map((n) => rows[n]), all = Object.keys(rows).map((n) => rows[n]);
  ok(full.every((r) => r.skid >= 15 && r.skid <= 60), 'at full pace the skid adds 15 to 60 m', full.map((r) => r.skid));
  ok(rows['slow low'].skid < rows['full low'].skid && rows['slow high'].skid < rows['full high'].skid && rows['slow low'].skid > 4, 'and less when slow', [rows['slow low'].skid, rows['slow high'].skid]);
  ok(all.every((r) => r.secs >= 1.4 && r.secs <= 2.7 && r.mode === 'over'), 'hit to rest takes about 1.6 to 2.6 s (the 0.07 s hang counted)', all.map((r) => r.secs));
  ok(all.every((r) => r.skips >= 2 && r.skips <= 4 && r.peaks.every((p, i) => i === 0 || p < r.peaks[i - 1])), 'two to four skips, each lower than the last', all.map((r) => r.skips + ': ' + r.peaks.join(' ')));
  ok(all.every((r) => r.back === 0 && r.wrongHud === 0), 'S.dist never goes back, and the headline reads it on every step of the tumble');

  // 2. the same seed and the same hands come to rest in the same place, whatever the cosmetic rolls say
  const real = Math.random, runs = [];
  for (let pass = 0; pass < 2; pass++) {
    if (pass) { let z = 12345; Math.random = () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); }
    const k = fresh(), S = k.S, held = { v: false }; let n = 0;
    k.startFlight(4242);
    while (S.mode === 'playing' && n < 36000) { pilot(k, held); k.step(1); n++; }
    k.up('pilot');
    const hit = S.dist, cause = S.cause, t = toRest(k);
    runs.push({ steps: n, cause, hit: +hit.toFixed(4), rest: S.dist, camX: S.camX, y: S.bird.y, tumbleSteps: t, skips: S.tumble.skips, foam: S.foam });
  }
  Math.random = real;
  ok(runs[0].steps > 300 && runs[0].rest === runs[1].rest && runs[0].camX === runs[1].camX && runs[0].y === runs[1].y && runs[0].tumbleSteps === runs[1].tumbleSteps && runs[0].rest > runs[0].hit,
    'two flights of seed 4242 with the same hands (and different cosmetic rolls) rest at the same S.dist, camera and height', runs[0]);

  // 3. settled once, at the rest, with the final distance; a press in the tumble does nothing
  {
    const k = fresh(), S = k.S; k.hooks.bare = true;
    k.setMissions([0, 0, 0], [0, 0, 0]);              // Flying 0: fly 300 m in one flight
    take(k, 11); go(k, 30, true); S.foam = 9;
    const need = k.Missions.view().slots[0].need, flights0 = S.flights, earned0 = S.earned;
    S.far = need - 2; S.dist = need - 6; S.speed = 390; S.bird.y = 200; S.bird.vy = 0;
    k.up('t'); k.crash('skua', null);
    const atHit = { mode: S.mode, dist: S.dist, far: S.far, newBest: S.newBest, banked: S.banked, earned: S.earned - earned0, flights: S.flights - flights0, met: k.Missions.view().slots[0].met, live: S.tally.live };
    ok(atHit.mode === 'dying' && atHit.far === need - 2 && !atHit.newBest && atHit.banked === 0 && atHit.earned === 0 && atHit.flights === 0 && !atHit.met && atHit.live, 'at the hit nothing is settled: no bank, no furthest, no mission, the flight still counts', atHit);
    let pressed = 0; toRest(k, (n) => { if (n % 20 === 0) { k.act(); k.down('t'); k.up('t'); if (S.mode !== 'dying' && S.mode !== 'over') pressed++; } });
    const v = k.Missions.view(), pay = v.paid, base = (S.foam + pay) * k.TEST_PAY, expect = base + Math.floor(base * S.fx.interest / 100), final = Math.floor(S.dist);
    const atRest = { mode: S.mode, overAge: S.overAge, shown: S.overShown, dist: +S.dist.toFixed(2), far: S.far, newBest: S.newBest, closed: v.closed.map((c) => c.text), pay, banked: S.banked, expect, earned: S.earned - earned0, flights: S.flights - flights0 };
    ok(pressed === 0 && S.mode === 'over' && S.overAge === 0 && !S.overShown, 'a press during the tumble does nothing, and the rest begins the over state with S.overAge at 0', { mode: S.mode, overAge: S.overAge });
    ok(final > need && S.far === final && S.newBest, 'the skid carried the flight past its best: furthest is the distance at rest, marked New', atRest);
    ok(v.closed.length === 1 && pay > 0 && /300 m in one flight/.test(v.closed[0].text), 'a distance mission short at the hit was met in the skid, and paid');
    ok(S.banked === expect && S.earned - earned0 === expect && S.flights - flights0 === 1, 'the bank takes (fish + mission pay) x TEST_PAY plus interest, once');
    const dist1 = S.dist, cam1 = S.camX; let shownAt = -1, early = false;
    for (let i = 0; i < 126; i++) { k.step(1); if (S.overShown && shownAt < 0) shownAt = S.overAge; if (i === 100) { k.act(); early = S.mode !== 'over'; } }
    ok(S.dist === dist1 && S.camX === cam1 && S.earned - earned0 === expect && S.flights - flights0 === 1 && S.far === final && shownAt > 0.69 && shownAt < 0.72 && !early && S.mode === 'over',
      'after the rest nothing moves or is paid again; the card shows 0.7 s on; a press before 1.05 s does not restart', { shownAt: +shownAt.toFixed(3), overAge: +S.overAge.toFixed(3) });
    const read = k.overRead();
    ok(read.dist === k.distFmt(final) && read.far === k.distFmt(final) + ' m' && read.isNew === true, 'the card reads the distance at rest, as the furthest, marked New', read);
    for (let i = 0; i < 6; i++) k.step(1); k.act();
    ok(S.mode === 'playing' && S.dist === 0, 'and a press after 1.05 s starts the next flight', { mode: S.mode });
  }

  // 4. a knock at the very start of a flight
  {
    const k = fresh(), S = k.S; k.hooks.bare = true;
    take(k, 3); const sp = S.speed; k.crash('skua', null);
    const n = toRest(k);
    ok(S.mode === 'over' && n <= 240 && S.dist < 3 && Number.isFinite(S.bird.y), 'a crash on the first step of a flight still ends cleanly inside 2 s', { speedAtHit: +sp.toFixed(1), secs: +(n / 120).toFixed(2), dist: +S.dist.toFixed(2), skips: S.tumble.skips });
  }

  // 5. a second wind's ghost
  {
    const k = fresh(), S = k.S;
    S.levels.wind = 1; take(k, 5); go(k, 60, true);
    const winds = S.windLeft; S.ride = null; S.aboard.length = 0;
    k.crash('skua', null); const g1 = S.ghost, left = S.windLeft;
    let ended = 0; for (let i = 0; i < 20; i++) { k.crash('skein', null); k.crash('skua', null); if (S.mode !== 'playing') ended++; }
    ok(winds >= 1 && g1 > 0 && left === winds - 1 && ended === 0 && S.windLeft === left && S.mode === 'playing', 'while a second wind\'s ghost holds, crash() can neither end the flight nor spend another wind', { winds, ghost: g1, left: S.windLeft, mode: S.mode });
  }

  // 6. hazards in the way of the tumble do not touch it; a fish in its way is caught
  {
    const k = fresh(), S = k.S; k.hooks.bare = true;
    hitAt(k, 390, 0.5, 21);
    const wx = S.camX + k.V.birdX, row = { n: 999, got: 0, big: false };
    for (let x = wx + 20; x < wx + 700; x += 14) S.bubbles.push({ x, y: k.V.seaY - 14, str: row, gold: false, ph: 0, done: false });
    S.skuas.push({ up: true, done: false, away: false, x: wx + 60, y: S.bird.y, state: 3, my: S.bird.y });
    const foam0 = S.foam, earned0 = S.earned; toRest(k);
    ok(S.mode === 'over' && S.foam > foam0 && S.banked === S.foam * k.TEST_PAY && S.earned - earned0 === S.banked, 'fish the tumbling puffin rolls through are caught and banked; a skua in its way changes nothing', { caught: S.foam - foam0, banked: S.banked });
  }

  // 7. less motion: no spin, no shake, few particles, lower skips
  {
    const peak = (calm) => {
      const k = fresh(), S = k.S; k.hooks.bare = true; k.hooks.calm = calm;
      hitAt(k, 390, 0.5); S.bits.length = 0;
      let turn = 0, shake = S.shake, bits = 0, top = 0, kickV = 0;
      toRest(k, () => { turn = Math.max(turn, Math.abs(S.bird.angle)); shake = Math.max(shake, S.shake); bits = Math.max(bits, S.bits.length); kickV = Math.max(kickV, Math.abs(k.J.kvy), Math.abs(k.J.kvx)); if (S.tumble.skips) top = Math.max(top, k.V.seaY - 9 - S.bird.y); });
      return { turn: +turn.toFixed(2), shake, bits, kickV, top: +top.toFixed(1), skips: S.tumble.skips, mode: S.mode };
    };
    const calm = peak(true), lively = peak(false);
    ok(calm.mode === 'over' && calm.turn < 0.6 && calm.shake === 0 && calm.kickV === 0 && calm.bits <= 30 && calm.bits < lively.bits && calm.skips >= 2 && calm.top < lively.top && lively.turn > 6,
      'less motion: one pose (no spin), no shake or camera shove, few particles, and the skips still happen, lower', { calm, lively });
  }
});

console.log(fails ? `FAIL (${fails})` : 'PASS');
process.exit(fails ? 1 : 0);
