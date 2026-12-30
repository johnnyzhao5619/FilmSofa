import { make } from './kids-art.ts';
/** By version: data bytes and check bytes in one block, and how many blocks (level M, which reads with 15% of it unclear). */
const VERSIONS = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]] as const, QUIET = 4, /** Level M with pattern 0. shortcut: always this pattern, phones read them all; choose by the standard's penalty when one does not. */ FORMAT = 0x5412;
const times = (a: number, b: number): number => { let out = 0; for (; b; b >>= 1, a = a << 1 ^ (a & 128 ? 0x11d : 0)) if (b & 1) out ^= a; return out; };
/** Reed–Solomon: what is left after dividing by the product of (x − 2^i). */
function checks(data: readonly number[], count: number): number[] {
  let divisor = [1]; for (let i = 0, root = 1; i < count; i++, root = times(root, 2)) divisor = [...divisor, 0].map((n, k) => n ^ times(divisor[k - 1] ?? 0, root));
  let left = [...data, ...Array<number>(count).fill(0)]; for (const _ of data) { const [first, ...rest] = left; left = rest.map((n, k) => n ^ times(divisor[k + 1] ?? 0, first!)); } return left;
}
/** A QR code as rows of dark and light, for addresses of up to 106 bytes. */
export function qr(text: string): boolean[][] {
  const said = [...new TextEncoder().encode(text)], at = VERSIONS.findIndex(([data, , blocks]) => said.length + 2 <= data * blocks); if (at < 0) throw new RangeError('too long'); const [data, check, blocks] = VERSIONS[at]!, size = 21 + at * 4, room = data * blocks;
  // Four bits say "bytes", eight how many; everything after that is shifted by half a byte.
  const half = [4, said.length >> 4, said.length & 15, ...said.flatMap(n => [n >> 4, n & 15]), 0], words = Array.from({ length: half.length / 2 }, (_, i) => half[i * 2]! << 4 | half[i * 2 + 1]!); for (let pad = 0xec; words.length < room; pad ^= 0xec ^ 0x11) words.push(pad);
  const parts = Array.from({ length: blocks }, (_, b) => words.slice(b * data, (b + 1) * data)), sums = parts.map(part => checks(part, check)), mixed = [...Array.from({ length: data }, (_, i) => parts.map(part => part[i]!)), ...Array.from({ length: check }, (_, i) => sums.map(sum => sum[i]!))].reduce((all, some) => all.concat(some), []);
  const rows: (boolean | undefined)[][] = Array.from({ length: size }, () => Array<boolean | undefined>(size).fill(undefined)), set = (x: number, y: number, dark: boolean) => { if (rows[y] && x >= 0 && x < size) rows[y]![x] = dark; };
  for (let i = 0; i < size; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  /** Rings around a middle, dark except for the light ones. */
  const rings = (x: number, y: number, r: number, light: readonly number[]) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) set(x + dx, y + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy)))); };
  rings(3, 3, 4, [2, 4]); rings(size - 4, 3, 4, [2, 4]); rings(3, size - 4, 4, [2, 4]); if (at) rings(size - 7, size - 7, 2, [1]);
  for (let i = 0; i < 15; i++) { const dark = !!(FORMAT >> i & 1); set(i < 8 ? 8 : i === 8 ? 7 : 14 - i, i < 6 ? i : i < 8 ? i + 1 : 8, dark); set(i < 8 ? size - 1 - i : 8, i < 8 ? 8 : size - 15 + i, dark); } set(8, size - 8, true);
  let bit = 0; for (let right = size - 1, up = true; right > 0; right -= right === 8 ? 3 : 2, up = !up) for (let n = 0; n < size; n++) for (const x of [right, right - 1]) { const y = up ? size - 1 - n : n; if (rows[y]![x] !== undefined) continue; rows[y]![x] = !!((mixed[bit >> 3] ?? 0) >> 7 - (bit & 7) & 1) !== ((x + y) % 2 === 0); bit++; }
  return rows as boolean[][];
}
/** The same as a picture, dark on light with the empty edge a phone needs. */
export function qrPicture(text: string, name: string): SVGSVGElement {
  const rows = qr(text), side = rows.length + 2 * QUIET, svg = make('svg', { viewBox: `${-QUIET} ${-QUIET} ${side} ${side}`, class: 'qr', role: 'img', 'aria-label': name, 'shape-rendering': 'crispEdges' });
  svg.append(make('path', { fill: '#000', stroke: 'none', d: rows.map((row, y) => row.map((dark, x) => dark ? `M${x} ${y}h1v1h-1z` : '').join('')).join('') })); return svg;
}
