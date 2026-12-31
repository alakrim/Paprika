// node tools/years.mjs [seed] [days] [--log n] [--people] : bundles tools/years.ts the way the game is bundled, then runs it
import { build } from 'vite'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const outDir = join(tmpdir(), 'paprika-years-' + process.cwd().replace(/\W/g, '_')); await build({ configFile: false, logLevel: 'error', build: { ssr: 'tools/years.ts', outDir, emptyOutDir: true, minify: false, target: 'node22' }, ssr: { noExternal: true } }); await import(join(outDir, 'years.js')).catch(() => import(join(outDir, 'years.mjs')));
