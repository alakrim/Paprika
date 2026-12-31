// Screenshot one or more previews in parallel pages of a single browser.
//   node tools/shot.mjs "<query>" out.png [WxH[@scale]]  [ "<query2>" out2.png ... ]
// e.g. node tools/shot.mjs "preview=saltmere&dist=120&pitch=0.6&hour=18" shots/saltmere.png "preview=saltmere&dist=40&hour=22" shots/salt-night.png
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const args = process.argv.slice(2), jobs = [];
while (args.length) { const q = args.shift(), out = args.shift() ?? 'shots/shot.png'; let size = '900x700'; if (/^\d+x\d+(@[\d.]+)?$/.test(args[0] ?? '')) size = args.shift(); jobs.push({ q, out, size }); }
const { createServer } = await import('vite');
const srv = await createServer({ logLevel: 'error', server: { port: 5200 + Math.floor(Math.random() * 700), strictPort: false, hmr: false, watch: null, host: '127.0.0.1', fs: { strict: false } }, cacheDir: join(tmpdir(), 'paprika-vite-' + process.cwd().replace(/\W/g, '_')) });
await srv.listen(); const PORT = srv.config.server.port ?? srv.httpServer.address().port, port = srv.httpServer.address().port; void PORT;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(jobs.map(async ({ q, out, size }) => {
  const [wh, dsf] = size.split('@'), [w, h] = wh.split('x').map(Number); mkdirSync(dirname(out), { recursive: true });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(dsf ?? 1) });
  const seen = new Set();
  p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver Message|useProgram|too many errors/.test(t) && !seen.has(t) && seen.size < 12) { seen.add(t); console.log(`${out} [${m.type()}]`, t.slice(0, 900)); } });
  p.on('pageerror', (e) => console.log(out, '[pageerror]', e.stack?.slice(0, 900)));
  await p.goto(`http://127.0.0.1:${port}/?${q}`);
  try { await p.waitForFunction(() => window.__ready, null, { timeout: 110000 }); } catch { console.log(out, 'timed out'); }
  await p.screenshot({ path: out });
  console.log(out, JSON.stringify(await p.evaluate(() => window.__stats?.())));
  await p.close();
}));
await b.close(); await srv.close(); process.exit(0);
