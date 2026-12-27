import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { audioModules } from './audio-modules.mjs';
// Tizen 6.0 (2021 TVs) runs Chrome 76. esbuild rewrites newer syntax; src/ui/old-tv.ts brings the missing functions.
const out = 'dist/app', target = 'chrome76', { version } = JSON.parse(await readFile('package.json', 'utf8'));
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const config = await readFile('app/config.xml', 'utf8'); if (/<widget[^>]*\sversion="([0-9.]+)"/.exec(config)?.[1] !== version) throw new Error('app/config.xml and package.json have different versions');
const bundle = (entry, name) => build({ entryPoints: [entry], outfile: `${out}/${name}`, bundle: true, minifySyntax: true, plugins: [audioModules], platform: 'browser', format: 'iife', target, charset: 'utf8', legalComments: 'none', define: { VERSION: JSON.stringify(version) } });
await Promise.all([
  bundle('src/app/main.ts', 'app.js'), bundle('src/platform/nas-share-worker.ts', 'nas-share-worker.js'), bundle('src/platform/nas-sound-worker.ts', 'nas-sound-worker.js'),
  build({ entryPoints: ['app/style.css'], outfile: `${out}/style.css`, target }),
  ...[['app/index.html', 'index.html'], ['app/config.xml', 'config.xml'], ['design/icon.png', 'icon.png'], ['LICENSE', 'LICENSE'], ['THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.md']].map(([from, to]) => cp(from, `${out}/${to}`)),
]);
const lock = JSON.parse(await readFile('tools/audio-modules.lock.json', 'utf8')), sources = { 'mediabunny-MPL-2.0.txt': 'LICENSE', 'FFmpeg-LGPL-2.1.txt': 'licenses/ffmpeg/COPYING.LGPLv2.1', 'FFmpeg-LICENSE.md': 'licenses/ffmpeg/LICENSE.md' };
await mkdir(`${out}/licenses`); for (const [name, hash] of Object.entries(lock.licenses)) {
  const text = await readFile(`node_modules/@mediabunny/ac3/${sources[name]}`); if (createHash('sha256').update(text).digest('hex') !== hash) throw new Error(`${name} changed`); await writeFile(`${out}/licenses/${name}`, text);
}
console.log(`FilmSofa ${version} → ${out}`);
