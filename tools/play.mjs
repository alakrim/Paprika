// Boots the real game in a headless browser, runs a small script against it and saves pictures.
//   node tools/play.mjs "<query>" script.js out-prefix [WxH[@scale]]
// The script is the body of an async function (p, shot, step): p = page, shot(name), step(seconds) advances the simulation.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const [query, script, out, size = '420x860@2'] = process.argv.slice(2); const [wh, dsf] = size.split('@'), [w, h] = wh.split('x').map(Number);
const srv = await createServer({ logLevel: 'error', server: { port: 5200 + Math.floor(Math.random() * 700), hmr: false, watch: null, host: '127.0.0.1', fs: { strict: false } }, cacheDir: join(tmpdir(), 'paprika-vite-' + process.cwd().replace(/\W/g, '_')) }); await srv.listen(); const port = srv.config.server.port;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(dsf ?? 1), hasTouch: true });
const seen = new Map(); const log = (s) => { const n = (seen.get(s) ?? 0) + 1; seen.set(s, n); if (n < 3) console.log(s.slice(0, 700)); }; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || m.type() === 'log') log(`[${m.type()}] ${m.text()}`); }); p.on('pageerror', (e) => log(`[pageerror] ${e.stack ?? e}`));
try {
  const t0 = Date.now(); await p.goto(`http://127.0.0.1:${port}/?${query}`); await p.waitForFunction(() => window.__booted, null, { timeout: 80000 }); console.log('booted', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  const step = (s, dt = 1 / 30) => p.evaluate(([s, dt]) => { const t = performance.now(); let n = 0; for (let k = 0; k < s; k += dt) { game.update(dt); n++; } return +((performance.now() - t) / n).toFixed(2); }, [s, dt]);
  const shot = async (name, frames = 3) => { const ms = await p.evaluate(async (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { game.draw(1 / 30); ui.frame(1 / 30); await new Promise((r) => requestAnimationFrame(r)); } return (performance.now() - t) / n; }, frames); await p.screenshot({ path: `${out}-${name}.png` }); console.log('shot', name, Math.round(ms) + 'ms/frame'); };
  const fn = new (Object.getPrototypeOf(async function () {}).constructor)('p', 'shot', 'step', readFileSync(script, 'utf8')); const r = await fn(p, shot, step); if (r !== undefined) console.log(JSON.stringify(r, null, 0).slice(0, 3000));
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1500)); } finally { await b.close(); await srv.close(); process.exit(0); }
