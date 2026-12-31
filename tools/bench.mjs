// The in-game benchmark, headless, for catching changes that make the game heavier.
//   node tools/bench.mjs            run it and compare with bench/baseline.json
//   node tools/bench.mjs --save     run it and make this the baseline
//   add --war for the war benchmark, which has its own baseline in bench/war.json
//   add --shots to keep a picture of every scene in shots/
// This machine draws in software, so its frame cost says nothing about a phone. What carries over is the work asked for:
// draw calls, triangles, strokes, people, and the processor time of the simulation. Phone numbers come from the title screen.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const save = process.argv.includes('--save'), WAR = process.argv.includes('--war'), FILE = WAR ? 'bench/war.json' : 'bench/baseline.json';
const html = readFileSync('dist/index.html'); const srv = createServer((_q, r) => { r.setHeader('content-type', 'text/html'); r.end(html); }).listen(0); const T0 = Date.now(), at = () => `${((Date.now() - T0) / 1000).toFixed(0)}s`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 0.75, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const seen = new Set(); let bad = 0;
const log = (s) => { if (!seen.has(s) && !/GPU stall/.test(s)) { seen.add(s); bad++; console.log(s.slice(0, 500)); } }; p.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'info') log(`[${m.type()}] ${m.text()}`); }); p.on('pageerror', (e) => log('[pageerror] ' + (e.stack ?? e))); p.on('crash', () => log('PAGE CRASHED ' + at()));
let code = 0;
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.__booted, null, { timeout: 60000 }); await p.evaluate(() => localStorage.setItem('paprika.save.1', 'a life that must not be touched')); console.log('booted', at());
  let last = ''; const watch = setInterval(async () => { const s = await p.evaluate(() => document.querySelector('#bench .now b')?.textContent ?? '').catch(() => ''); if (s && s !== last) { console.log(at(), (last = s)); const n = parseInt(s); if (process.argv.includes('--shots') && n) setTimeout(() => p.screenshot({ path: `shots/${WAR ? 'war' : 'bench'}-${n}.png` }).catch(() => {}), 3200); } }, 700);
  const r = await p.evaluate((k) => window.__bench(true, k), WAR ? 'war' : 'tour'); clearInterval(watch); await p.screenshot({ path: `shots/${WAR ? 'war' : 'bench'}.png` }); console.log('\n' + (await p.evaluate(() => document.querySelector('#bench textarea').value)) + '\n');
  const kept = await p.evaluate(() => localStorage.getItem('paprika.save.1')); if (kept !== 'a life that must not be touched') { console.log('SAVE WAS OVERWRITTEN'); code = 1; }
  const WANT = WAR ? 5 : 10; if (r.rows.length !== WANT) { console.log(`expected ${WANT} scenes, got`, r.rows.length); code = 1; }
  if (save) { mkdirSync('bench', { recursive: true }); writeFileSync(FILE, JSON.stringify({ v: r.v, level: r.level, rows: r.rows.map(({ id, calls, tris, strokes, people, sim }) => ({ id, calls, tris, strokes, people, sim })) }, null, 1) + '\n'); console.log('baseline saved'); }
  else if (existsSync(FILE)) { const old = JSON.parse(readFileSync(FILE, 'utf8')); if (old.v !== r.v || old.level !== r.level) console.log('baseline is for another version or level'); else { let n = 0; for (const q of r.rows) { const o = old.rows.find((x) => x.id === q.id); if (!o) continue; for (const [k, tol, floor] of [['calls', 0.12, 25], ['tris', 0.12, 60000], ['strokes', 0.15, 8000], ['sim', 0.6, 2]]) { const d = q[k] - o[k]; if (Math.abs(d) > floor && Math.abs(d) > o[k] * tol) { n++; console.log(`${d > 0 ? 'HEAVIER' : 'lighter'}  ${q.id.padEnd(8)} ${k.padEnd(8)} ${o[k]} -> ${q[k]}  (${d > 0 ? '+' : ''}${Math.round((d / Math.max(1, o[k])) * 100)}%)`); if (d > 0) code = 1; } } } if (!n) console.log('same weight as the baseline'); } }
  if (bad) code = 1;
} catch (e) { console.log('FAILED', at(), String(e).slice(0, 800)); code = 1; } finally { await b.close(); srv.close(); process.exit(code); }
