// node shot-selftest.js <html> [browsers=6] [rounds=3]          (about 15 s)
// Is shot.js safe to use a dozen at a time, and does it ever leave anything behind? Four steps, each of which can FAIL:
//   1. rounds     each round opens <browsers> pinned pages on the build AT ONCE, flies the same short flight in each, hashes
//                 the canvas, saves a small crop (os.tmpdir(), removed) and closes them. Every page must open, answer and
//                 give the SAME hash.
//   2. leftovers  after the rounds nothing of THIS process may remain: no profile folder it made, and no live process that
//                 names one (browser, helper or watchdog). Counted by shot.js's leftovers(), so other people's browsers
//                 running at the same time are not counted and cannot excuse or cause a FAIL.
//   3. kill -9    a child node process opens three browsers (one of them stuck in an endless script) and is killed with
//                 SIGKILL, so it can tidy nothing itself. Within 5 s no browser or helper process of it may be alive and
//                 no profile folder may remain (the watchdogs' work), and within 10 s the watchdogs must be gone too.
//                 The step also fails if the browsers and watchdogs were not seen alive BEFORE the kill.
//   4. stale      a profile folder of the tool's naming dated seven hours ago is removed by the next process's first
//                 open(); one just as old that a live process names, and a fresh one, are left alone.
// PASS (exit 0): the last line is 'SHOT SELFTEST PASS'. Any step failing: 'SHOT SELFTEST FAIL' (exit 1) and the step says why.
// (node shot-selftest.js --hold <html>  and  --once <html>  are the children steps 3 and 4 start; not for use by hand.)
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execFileSync } = require('child_process');
const { world } = require(__dirname + '/kc-world.js');
const { open, leftovers } = require(__dirname + '/shot.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const naming = (name) => { try { return execFileSync('pgrep', ['-fl', name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean); } catch (e) { return []; } };
if (process.argv[2] === '--hold') {                       // step 3's child: three browsers, say which, then wait to be killed
  (async () => { const pages = []; for (let i = 0; i < 3; i++) pages.push(await open(process.argv[3], { width: 360, height: 640, pin: true }));
    pages[2].eval('for (;;) {}', 3600000).catch(() => {});   // the third is stuck in an endless script, as when a tool's timeout kills a long run
    await new Promise((r) => setTimeout(r, 300));
    console.log('HOLD ' + JSON.stringify({ pid: process.pid, browsers: pages.map((p) => ({ pid: p.pid, profile: p.profile })) })); setInterval(() => {}, 1000); })().catch((e) => { console.error(e); process.exit(1); });
  return;
}
if (process.argv[2] === '--once') {                       // step 4's child: one page opened and closed
  (async () => { const p = await open(process.argv[3], { width: 360, height: 640 }); await p.close(); const l = leftovers(); process.exit(l.folders.length || l.processes.length ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
  return;
}
const file = process.argv[2], N = +process.argv[3] || 6, ROUNDS = +process.argv[4] || 3;
if (!file) { console.error('usage: node shot-selftest.js <html> [browsers=6] [rounds=3]'); process.exit(2); }
async function rounds() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-selftest-')), hashes = new Set(); let bad = 0; const t0 = Date.now();
  try {
    for (let r = 0; r < ROUNDS; r++) {
      const t1 = Date.now();
      const got = await Promise.all(Array.from({ length: N }, async (_, i) => {
        const page = await world(file, { width: 360, height: 640, scale: 2, reduce: i % 2 === 0 });
        try { const h = await page.eval(`(() => { k.hooks.calm = true; begin(222); steerN('', 150); k.ride('kite'); steerN('kite', 40); return hashAll(); })()`);
          const png = path.join(tmp, `r${r}-${i}.png`); await page.saveCanvas(png, '#scene', { x: 0, y: 400, width: 400, height: 400 });
          return { h, bytes: fs.statSync(png).size, logs: page.logs.length }; } finally { await page.close(); }
      }));
      for (const g of got) { hashes.add(g.h); if (!g.h || g.bytes < 200) bad++; }
      console.log(`  round ${r + 1}: ${N} browsers at once, ${Date.now() - t1} ms, hashes ${new Set(got.map((g) => g.h)).size === 1 ? 'all the same' : 'DIFFER'}`);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const ok = !bad && hashes.size === 1;
  console.log(`1 rounds: ${ok ? 'ok' : 'FAIL'}   ${N * ROUNDS} pages in ${Date.now() - t0} ms; distinct hashes ${hashes.size}; pages that gave no hash or no picture ${bad}`);
  return ok;
}
async function nothingLeft() {
  let l = leftovers(); for (let i = 0; i < 10 && (l.folders.length || l.processes.length); i++) { await sleep(100); l = leftovers(); }   // close() has already waited for each watchdog: this second is only grace
  const ok = !l.folders.length && !l.processes.length;
  console.log(`2 leftovers: ${ok ? 'ok' : 'FAIL'}   of this process's ${N * ROUNDS} browsers: profile folders left ${l.folders.length}, processes still naming one ${l.processes.length}`);
  for (const f of l.folders) console.log('    folder  ' + f); for (const p of l.processes) console.log('    process ' + p);
  return ok;
}
async function killNine() {
  const child = spawn(process.execPath, [__filename, '--hold', file], { stdio: ['ignore', 'pipe', 'inherit'] });
  let info;
  try { info = await new Promise((res, rej) => { let buf = ''; const t = setTimeout(() => rej(new Error('no three browsers in 60 s')), 60000);
    child.stdout.on('data', (d) => { buf += d; const m = /HOLD (\{.*\})\n/.exec(buf); if (m) { clearTimeout(t); res(JSON.parse(m[1])); } }); child.on('exit', (c) => { clearTimeout(t); rej(new Error('the child went (' + c + ') before it had three browsers')); }); }); }
  catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} console.log('3 kill -9: FAIL   ' + e.message); return false; }
  const names = info.browsers.map((b) => path.basename(b.profile)), all = () => names.flatMap(naming);
  const kidsOf = (pid) => { try { return execFileSync('pgrep', ['-P', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean).map(Number); } catch (e) { return []; } };
  const isShell = (pid) => { try { return /chrome-headless-shell/.test(execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { return false; } };
  const helpers = info.browsers.flatMap((b) => kidsOf(b.pid));   // gpu, network and renderer processes: they do not name the folder, so they are followed by pid
  const before = all(), browsersBefore = info.browsers.filter((b) => before.some((l) => l.startsWith(b.pid + ' '))).length, dogsBefore = before.filter((l) => l.includes('shot-watchdog')).length;
  const t0 = Date.now(); process.kill(info.pid, 'SIGKILL');
  let procs, folders, ms, clear = -1;                     // clear: when the last browser, helper and folder had gone (the watchdogs may take a moment longer)
  do { await sleep(50); procs = all().concat(helpers.filter(isShell).map((p) => p + ' (a helper process of one of the browsers)')); folders = info.browsers.filter((b) => fs.existsSync(b.profile)); ms = Date.now() - t0;
    if (clear < 0 && !folders.length && procs.every((l) => l.includes('shot-watchdog'))) clear = ms; } while ((procs.length || folders.length) && ms < 10000);
  const seen = browsersBefore === 3 && dogsBefore === 3 && helpers.length >= 3, ok = seen && !procs.length && !folders.length && clear >= 0 && clear <= 5000;
  console.log(`3 kill -9: ${ok ? 'ok' : 'FAIL'}   child ${info.pid} had browsers ${info.browsers.map((b) => b.pid).join(', ')}: before the kill ${before.length} processes named its folders (${browsersBefore} of 3 browsers, ${dogsBefore} of 3 watchdogs) and the browsers had ${helpers.length} helper processes, one of them spinning in an endless script; ` +
    `after SIGKILL ${clear >= 0 ? 'no browser or helper was alive and no folder remained after ' + clear + ' ms (limit 5000)' : 'browsers, helpers or folders were STILL THERE'}; ${procs.length || folders.length ? 'the wait ended at' : 'the watchdogs had gone too after'} ${ms} ms${ok ? '' : '   STILL THERE: processes ' + procs.length + ', folders ' + folders.length + (seen ? '' : ' (and the browsers or watchdogs were not seen alive before the kill)')}`);
  for (const p of procs) { console.log('    process ' + p.slice(0, 140)); const pid = +p.split(' ')[0]; if (info.browsers.some((b) => b.pid === pid) || helpers.includes(pid) || p.includes('shot-watchdog')) { try { process.kill(pid, 'SIGKILL'); } catch (e) {} } }   // never leave the test's own mess
  if (folders.length) await sleep(500);                   // the browsers just killed are still letting go of their folders
  for (const b of folders) { console.log('    folder  ' + b.profile); try { fs.rmSync(b.profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } catch (e) {} if (fs.existsSync(b.profile)) console.log('    COULD NOT REMOVE ' + b.profile); }
  return ok;
}
async function stale() {
  const mk = (tag, hoursOld) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-prof-')); fs.writeFileSync(path.join(d, 'selftest-' + tag), ''); const t = new Date(Date.now() - hoursOld * 3600e3); fs.utimesSync(path.join(d, 'selftest-' + tag), t, t); fs.utimesSync(d, t, t); return d; };
  const old = mk('old', 7), oldNamed = mk('old-named', 7), fresh = mk('fresh', 1);
  const holder = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)', 'selftest-holder', oldNamed], { stdio: 'ignore' });   // a live process that names the second folder
  let code = -1;
  try { await sleep(150); code = await new Promise((r) => spawn(process.execPath, [__filename, '--once', file], { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', r)); }
  finally { try { holder.kill('SIGKILL'); } catch (e) {} }
  const got = [fs.existsSync(old), fs.existsSync(oldNamed), fs.existsSync(fresh)], ok = code === 0 && !got[0] && got[1] && got[2];
  for (const d of [old, oldNamed, fresh]) fs.rmSync(d, { recursive: true, force: true });
  console.log(`4 stale: ${ok ? 'ok' : 'FAIL'}   after another process's first open(): the 7-hour-old folder ${got[0] ? 'IS STILL THERE' : 'was removed'}; the 7-hour-old folder a live process names ${got[1] ? 'was kept' : 'WAS REMOVED'}; the 1-hour-old folder ${got[2] ? 'was kept' : 'WAS REMOVED'}; that process left ${code === 0 ? 'nothing' : 'SOMETHING (or failed: exit ' + code + ')'}`);
  return ok;
}
(async () => {
  const a = await rounds(), b = await nothingLeft(), c = await killNine(), d = await stale(), ok = a && b && c && d;
  console.log(ok ? 'SHOT SELFTEST PASS' : 'SHOT SELFTEST FAIL'); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); console.log('SHOT SELFTEST FAIL'); process.exit(1); });
