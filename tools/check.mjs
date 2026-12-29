import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
// What the compiler cannot see: leftovers, private data, texts outside the word list, and functions a 2021 TV (Chrome 76) does not have.
const wrong = [], files = [];
const walk = async folder => { for (const entry of await readdir(folder, { withFileTypes: true })) if (entry.isDirectory()) await walk(join(folder, entry.name)); else files.push(join(folder, entry.name)); };
for (const folder of ['src', 'app', 'tests', 'tools', 'docs']) await walk(folder); files.push('README.md', 'THIRD_PARTY_NOTICES.md', 'package.json');
const NEWER = [['.replaceAll(', 85], ['structuredClone(', 98], ['Object.hasOwn(', 93], ['Promise.any(', 85], ['AbortSignal.timeout(', 103], ['AbortSignal.any(', 116], ['.randomUUID(', 92], ['.findLast', 97], ['.toSorted(', 110], ['.toReversed(', 110], ['.requestVideoFrameCallback', 83], ['new WeakRef', 84], ['OffscreenCanvas(', 69, true], ['.throwIfAborted(', 100], ['.arrayBuffer(', 76, true], ['Array.fromAsync(', 121], ['Object.groupBy(', 117]];
const CSS = [/\baspect-ratio\s*:/, /\binset\s*:/, /:is\(/, /:where\(/, /:focus-visible/, /\bclamp\(/, /[^-]\bgap\s*:/, /\bmin\(/, /\bmax\(/, /@layer|@container/, /\bcolor-mix\(/];
for (const file of files.filter(f => /\.(ts|mjs|py|css|html|xml|md|json)$/.test(f))) {
  const text = await readFile(file, 'utf8'), say = (what, at) => wrong.push(`${file}:${text.slice(0, at).split('\n').length} ${what}`), each = (pattern, what, allowed = () => false) => { for (const m of text.matchAll(pattern)) if (!allowed(m[0])) say(`${what}: ${m[0]}`, m.index); };
  if (file === join('tools', 'check.mjs')) continue;
  if (/^(src|app)\//.test(file)) each(/bilibili|bilisofa|哔哩|danmaku|弹幕/gi, 'left over from another app');
  each(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, 'address', a => /^(192\.168\.1\.|127\.|0\.|255\.|10\.0\.0\.0$|8\.8\.|172\.(1[5-9]|2|3)|169\.254|224\.|239\.|192\.168\.0\.|192\.168\.\d+\.0$|10\.1\.|10\.255|100\.|1\.2\.3|11\.|192\.0\.2|203\.0\.113\.|10\.0\.0\.5$|2\.2\.1\.2$)/.test(a)); each(/[\w.+-]+@[\w-]+\.(?:com|net|org|me)\b/g, 'e-mail address', a => a.endsWith('@anthropic.com')); each(/\/Users\/\w+|\/home\/\w+/g, 'private path'); each(/BEGIN [A-Z ]*PRIVATE KEY|"d"\s*:\s*"[\w-]{40,}/g, 'private key');
  if (file.startsWith('src/')) {
    if (!/^src.ui.words(-\w\w)?\.ts$/.test(file)) for (const m of text.matchAll(/'[^'\n]*[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af][^'\n]*'|`[^`\n]*[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af][^`\n]*`/g)) say(`text outside src/ui/words*.ts: ${m[0].slice(0, 40)}`, m.index);
    for (const [name, since, fine] of NEWER) if (!fine && text.includes(name)) say(`needs Chrome ${since}: ${name}`, text.indexOf(name));
    if (/innerHTML|insertAdjacentHTML|\beval\(|new Function\(/.test(text)) say('outside text could become code', text.search(/innerHTML|insertAdjacentHTML|\beval\(|new Function\(/));
  }
  if (file.endsWith('.css')) { const plain = text.replace(/\/\*[\s\S]*?\*\//g, c => ' '.repeat(c.length)); for (const pattern of CSS) { const at = plain.search(pattern); if (at >= 0) say(`not in Chrome 76: ${pattern}`, at); } }
}
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); } console.log(`${files.length} files checked`);
