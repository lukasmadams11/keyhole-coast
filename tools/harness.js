// Headless harness: loads the game's script into a vm with a stub DOM and returns window.__kc.
// Usage: const { load } = require('./harness'); const k = load(htmlPath, { W: 900, H: 640, patch: (src) => src });
const fs = require('fs');
const vm = require('vm');

function stub(name) {
  const store = {};
  const fn = function () { return proxy; };
  const proxy = new Proxy(fn, {
    get(t, p) {
      if (p in store) return store[p];
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'length') return 0;
      if (p === Symbol.iterator) return function* () {};
      if (p === 'then') return undefined;
      return proxy;
    },
    set(t, p, v) { store[p] = v; return true; },
    apply() { return proxy; },
  });
  return proxy;
}

function load(htmlPath, opt = {}) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const m = html.match(/<script>\n([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no script');
  let src = m[1];
  if (opt.patch) src = opt.patch(src);
  const els = {};
  const getEl = (id) => {
    if (!els[id]) {
      const e = stub(id);
      if (id === 'stage') { e.clientWidth = opt.W || 900; e.clientHeight = opt.H || 640; e.dataset = {}; }
      els[id] = e;
    }
    return els[id];
  };
  const document = {
    getElementById: getEl,
    createElement: () => stub('new'),
    documentElement: { getAttribute: () => null },
    addEventListener() {}, hidden: false, hasFocus: () => false, activeElement: null,
  };
  let now = 0;
  const window = {
    addEventListener() {}, devicePixelRatio: 1,
  };
  const ctx = {
    window, document, console,
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => now },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0, clearTimeout() {},
    Math, Date,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'game.js' });
  const k = window.__kc;
  if (!k) throw new Error('no __kc');
  k.hooks.manual = true;
  return k;
}
module.exports = { load };
