// The reset button's logic and the era-3 wipe.   node logic.js <html>
const { load } = require(__dirname + '/harness');
const file = process.argv[2];
let bad = 0;
const ok = (cond, name, info) => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (info === undefined ? '' : '  ' + JSON.stringify(info))); };
const fresh = () => load(file, { W: 900, H: 640 });
const bought = (k) => ({ kit: k.UPGRADES.reduce((n, u) => n + k.levelOf(u.id), 0), worn: Object.values(k.S.worn).filter(Boolean).length, owned: k.WARDROBE.filter((w) => k.owns(w.id)).length, stock: k.storeWares.reduce((n, w) => n + k.storeHeld(w.id), 0) });
const OLD = { v: 1, best: 44, far: 1900, earned: 250000, storesSpent: 700, levels: { eye: 3, wind: 2, foam: 3, launch: 1 }, owned: { patch: 1, bobble: 1 }, missions: { n: [7, 3, 11], have: [30, 60, 2] } };

{ // 1. a save from the testing phase: nothing bought, nothing banked; flights and missions kept
  const k = fresh(); k.absorb(OLD);
  const b = bought(k);
  ok(k.bank() === 0 && k.S.earned === 0 && b.kit === 0 && b.owned === 0 && k.S.storesSpent === 0 && k.S.far === 1900 && k.S.mis.n.join() === '7,3,11' && k.S.mis.have.join() === '30,60,2',
    'a save from before era 3 comes in with an empty bank and nothing bought; its furthest flight and missions are kept', { bank: k.bank(), earned: k.S.earned, ...b, far: k.S.far, mis: k.S.mis.n });
  const again = fresh(); again.absorb(k.progress()); again.absorb(OLD);
  ok(again.bank() === 0 && bought(again).kit === 0 && again.S.far === 1900, 'and loading it again, or the old copy after the new, changes nothing', { bank: again.bank(), ...bought(again) });
}
{ // 2. a save written in era 3 keeps what it has
  const k = fresh(); k.absorb(Object.assign({}, OLD, { era: 3, earned: 6000 }));
  const b = bought(k);
  ok(b.kit === 9 && b.owned === 2 && k.S.storesSpent === 700 && k.bank() > 0 && k.bank() < 6000, 'a save written since keeps its upgrades, wardrobe and bank', { bank: k.bank(), ...b });
}
{ // 3. the reset
  const k = fresh(), S = k.S;
  k.absorb(Object.assign({}, OLD, { era: 3, earned: 60000 }));
  S.worn.eyes = 'patch'; S.stock.flare = 2; S.stock.spare = 1;
  const before = k.progress(), had = bought(k);
  ok(had.kit === 9 && had.owned === 2 && had.worn === 1 && had.stock === 3 && k.bank() > 0 && before.gen === 0, 'before a reset: things are owned', { bank: k.bank(), ...had, gen: before.gen });
  S.mode = 'playing';
  ok(k.resetGame() === false && bought(k).kit === 9, 'no reset in the middle of a flight', bought(k));
  S.mode = 'ready';
  const did = k.resetGame(), after = k.progress(), b = bought(k);
  ok(did === true && k.bank() === 0 && S.earned === 0 && S.far === 0 && S.best === 0 && b.kit === 0 && b.owned === 0 && b.worn === 0 && b.stock === 0 && S.storesSpent === 0 && S.mis.n.join() === '0,0,0' && S.mis.have.join() === '0,0,0' && after.gen === 1 && after.era === 3,
    'a reset wipes the bank, upgrades, wardrobe, stores, missions and the furthest flight, and counts itself', { bank: k.bank(), far: S.far, ...b, mis: S.mis.n, gen: after.gen });
  ok(S.fx.winds === 0 && S.fx.reach === 44 && S.fx.pullR === 0, 'and the upgrades really stop working at once', { winds: S.fx.winds, reach: S.fx.reach, pull: S.fx.pullR });
  const grew = k.absorb(before);
  ok(grew === false && k.bank() === 0 && bought(k).kit === 0 && S.far === 0, 'a copy from before the reset brings nothing back', { grew, bank: k.bank(), ...bought(k) });
  ok(k.behind(before) === true, 'and the account copy from before the reset counts as behind, so the reset is written over it', k.behind(before));
  // another device that has NOT heard of the reset meets the reset copy
  const other = fresh(); other.absorb(before);
  ok(bought(other).kit === 9 && other.behind(after) === false, 'another device still holding the old copy is not "ahead" of the reset one', { kit: bought(other).kit, behind: other.behind(after) });
  other.S.stock.flare = 3; other.S.worn.eyes = 'patch';
  const took = other.absorb(after);
  ok(took === true && other.bank() === 0 && bought(other).kit === 0 && bought(other).owned === 0 && bought(other).stock === 0 && other.S.far === 0 && other.progress().gen === 1,
    'and when it reads the reset copy it is reset too', { took, ...bought(other), far: other.S.far, gen: other.progress().gen });
  // life goes on after a reset: progress grows and merges again
  S.earned = 40; S.far = 120;
  const later = k.progress(); other.absorb(later);
  ok(other.S.earned === 40 && other.S.far === 120, 'after a reset, progress grows and merges as before', { earned: other.S.earned, far: other.S.far });
}
{ // 4. a brand-new game: nothing to reset, and a reset of nothing is harmless
  const k = fresh();
  ok(k.bank() === 0 && k.progress().gen === 0 && k.progress().era === 3, 'a new game starts in era 3 with no resets', k.progress().gen);
  k.resetGame();
  ok(k.progress().gen === 1 && k.bank() === 0, 'and resetting it is harmless', k.progress().gen);
}
console.log(bad ? 'FAIL (' + bad + ')' : 'PASS');
process.exit(bad ? 1 : 0);
