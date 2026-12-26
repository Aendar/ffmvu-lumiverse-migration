// Builds the snapshot fix tool into dist/snapshot-fix: one .mjs with the engine
// inside, the Windows launcher and a short note. Runs after tsc.
import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const out = 'dist/snapshot-fix';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
await mkdir(out, { recursive: true });
await build({
  entryPoints: ['tools/snapshot-fix/cli.mjs'],
  outfile: out + '/ffmvu-fix.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  define: { __FFMVU_VERSION__: JSON.stringify(version) },
  banner: { js: '// FFMVU snapshot fix ' + version + ', built from tools/snapshot-fix/cli.mjs. Do not edit.' },
  logLevel: 'warning',
});
const launcher = await readFile('tools/snapshot-fix/Починить снапшот.cmd', 'utf8');
await writeFile(out + '/Починить снапшот.cmd', launcher.replace(/\r?\n/g, '\r\n'), 'utf8');
await copyFile('tools/snapshot-fix/README.txt', out + '/README.txt');
console.log('snapshot fix built: ' + out);
