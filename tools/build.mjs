// Builds dist/ and release/the-shaft.zip. With --serve, runs a local dev server instead.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { context, build } from 'esbuild';
import { zipSync } from 'fflate';

const serve = process.argv.includes('--serve');
const options = {
  entryPoints: ['src/main.ts'],
  outfile: 'dist/game.js',
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: !serve,
  sourcemap: serve ? 'inline' : false,
  legalComments: 'eof',
  logLevel: 'info',
};

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('src/index.html', 'dist/index.html');

if (serve) {
  const ctx = await context(options);
  await ctx.watch();
  await ctx.serve({ servedir: 'dist', port: 5173 });
} else {
  await build(options);
  const files = {};
  for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/');
    files[path.slice('dist/'.length)] = await readFile(path);
  }
  const zip = zipSync(files, { level: 9, mtime: new Date(2027, 0, 1) });
  await mkdir('release', { recursive: true });
  await writeFile('release/the-shaft.zip', zip);
  console.log(`release/the-shaft.zip: ${(zip.length / 1024).toFixed(0)} KB, ${Object.keys(files).join(', ')}`);
}
