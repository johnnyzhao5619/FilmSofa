import { chromium } from '@playwright/test';
import { readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
// Draws the store pictures in docs/store from the icon and from pictures of the built app.
const run = spawnSync('npx', ['playwright', 'test', 'shots'], { env: { ...process.env, SHOTS: '1' }, stdio: 'inherit' }); if (run.status) process.exit(run.status);
const svg = await readFile('design/icon.svg', 'utf8'), out = 'docs/store', sofa = svg.replace(/<path fill="url\(#[gl]\)"[^>]*\/>/g, ''), size = (source, height) => source.replace('<svg ', `<svg height="${height}" `);
const browser = await chromium.launch(), page = await browser.newPage(), night = 'background:linear-gradient(160deg,#22324f,#0c1524)';
const draw = async (name, width, height, style, body, type = 'png') => { await page.setViewportSize({ width, height }); await page.setContent(`<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;font:700 200px Helvetica,Arial,sans-serif;color:#f6efe2;${style}">${body}</body>`); await page.screenshot({ path: `${out}/${name}`, type, omitBackground: !style, ...(type === 'jpeg' ? { quality: 88 } : {}) }); };
await draw('icon-512x423.png', 512, 423, night, size(sofa, 400)); await draw('logo-1920x1080.png', 1920, 1080, '', `${size(sofa, 420)}<span style="margin-left:60px">FilmSofa</span>`); await draw('background-1920x1080.png', 1920, 1080, night, '');
for (const [from, to] of [['1-home', '1-home'], ['3-player', '2-player'], ['2-usb', '3-folder'], ['5-covers', '4-covers']]) {
  const name = `screenshot-${to}.jpg`; await draw(name, 1920, 1080, 'background:#000', `<img width="1920" height="1080" src="data:image/png;base64,${(await readFile(`dist/shots/en-US-${from}.png`)).toString('base64')}">`, 'jpeg'); if ((await stat(`${out}/${name}`)).size > 500000) throw new Error(`${name} is over 500 kB`);
}
await browser.close();
