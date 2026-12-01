// Drive a headless Chromium over the DevTools protocol: load a page, run a script, save screenshots.
// Usage: node shot.js <html file> <js file exporting async (page) => {...}>
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const BIN = process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell';
async function open(file, { width = 390, height = 760, scale = 2, port = 9300 + Math.floor(Math.random() * 500), reduce = false, dark = false } = {}) {
  const dir = fs.mkdtempSync(path.join(__dirname, 'prof-'));
  const proc = spawn(BIN, [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  for (let i = 0; i < 60 && !ws; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const page = list.find((t) => t.type === 'page'); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch (e) { /* not up yet */ }
  }
  if (!ws) { proc.kill(); throw new Error('no devtools'); }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const waits = new Map(); const logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waits.has(d.id)) { const [r, j] = waits.get(d.id); waits.delete(d.id); d.error ? j(new Error(JSON.stringify(d.error))) : r(d.result); }
    else if (d.method === 'Runtime.consoleAPICalled') logs.push(d.params.args.map((a) => a.value !== undefined ? a.value : a.description).join(' '));
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
  };
  const send = (method, params = {}) => new Promise((r, j) => { const n = ++id; waits.set(n, [r, j]); ws.send(JSON.stringify({ id: n, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 700 });
  const media = []; if (reduce) media.push({ name: 'prefers-reduced-motion', value: 'reduce' }); if (dark) media.push({ name: 'prefers-color-scheme', value: 'dark' });
  if (media.length) await send('Emulation.setEmulatedMedia', { features: media });
  await send('Page.navigate', { url: 'file://' + path.resolve(file) });
  await new Promise((r) => setTimeout(r, 900));
  const page = {
    send, logs,
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; },
    async shot(out, clip) { const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); fs.writeFileSync(out, Buffer.from(r.data, 'base64')); return out; },
    async close() { try { ws.close(); } catch (e) {} proc.kill(); await new Promise((r) => setTimeout(r, 200)); fs.rmSync(dir, { recursive: true, force: true }); },
  };
  return page;
}
module.exports = { open };
if (require.main === module) {
  (async () => {
    const [file, script, ...rest] = process.argv.slice(2);
    const fn = require(path.resolve(script));
    const opts = fn.opts || {};
    const page = await open(file, opts);
    try { await fn(page, rest); } finally { if (page.logs.length) console.log('page log:\n' + page.logs.join('\n')); await page.close(); }
  })().catch((e) => { console.error(e); process.exit(1); });
}
