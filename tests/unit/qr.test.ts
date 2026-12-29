import test from 'node:test';
import assert from 'node:assert/strict';
import { qr } from '../../src/ui/qr.ts';
/** Data and check bytes in one block, and blocks, by size of the picture; from the standard (ISO/IEC 18004), level M. */
const BLOCKS: Record<number, [number, number, number]> = { 21: [16, 10, 1], 25: [28, 16, 1], 29: [44, 26, 1], 33: [32, 18, 2], 37: [43, 24, 2], 41: [27, 16, 4] };
/** Reads a picture the way a phone does, without a line of the code that draws it. */
function scan(rows: boolean[][]): string {
  const size = rows.length, [data, check, count] = BLOCKS[size]!, finder = (x: number, y: number) => [0, 1, 2, 3, 4, 5, 6].map(r => [0, 1, 2, 3, 4, 5, 6].map(c => rows[y + r]![x + c] ? '#' : '.').join('')).join('/'), eye = '#######/#.....#/#.###.#/#.###.#/#.###.#/#.....#/#######'; assert.deepEqual([finder(0, 0), finder(size - 7, 0), finder(0, size - 7)], [eye, eye, eye]);
  const format = [0, 1, 2, 3, 4, 5, 7, 8].map(x => rows[8]![x]).concat([7, 5, 4, 3, 2, 1, 0].map(y => rows[y]![8])).map(Number).join(''); assert.equal(format, '101010000010010'); assert.equal([1, 2, 3, 4, 5, 6, 7].map(i => rows[size - i]![8]).concat([8, 7, 6, 5, 4, 3, 2, 1].map(i => rows[8]![size - i])).map(Number).join(''), format); assert.equal(rows[size - 8]![8], true);
  const fixed = (x: number, y: number) => x === 6 || y === 6 || x < 9 && y < 9 || x < 9 && y >= size - 8 || x >= size - 8 && y < 9 || size > 21 && Math.abs(x - size + 7) < 3 && Math.abs(y - size + 7) < 3, bits: number[] = [];
  for (let right = size - 1, up = true; right > 0; right -= right === 8 ? 3 : 2, up = !up) for (let n = 0; n < size; n++) for (const x of [right, right - 1]) { const y = up ? size - 1 - n : n; if (!fixed(x, y)) bits.push(Number(rows[y]![x]) ^ Number((x + y) % 2 === 0)); }
  const all = Array.from({ length: (data + check) * count }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2)), words: number[] = [], times = (a: number, b: number) => { let out = 0; for (; b; b >>= 1, a = a << 1 ^ (a & 128 ? 0x11d : 0)) if (b & 1) out ^= a; return out; };
  for (let b = 0; b < count; b++) { const block = all.filter((_, i) => i % count === b); assert.equal(block.length, data + check); for (let k = 0, root = 1; k < check; k++, root = times(root, 2)) assert.equal(block.reduce((sum, word) => times(sum, root) ^ word, 0), 0, `block ${b}`); words.push(...block.slice(0, data)); }
  const text = words.map(w => w.toString(2).padStart(8, '0')).join(''), length = parseInt(text.slice(4, 12), 2); assert.equal(text.slice(0, 4), '0100'); return Buffer.from(Array.from({ length }, (_, i) => parseInt(text.slice(12 + i * 8, 20 + i * 8), 2))).toString();
}
test('a phone reads every address back, in every size', () => {
  for (const [length, size] of [[1, 21], [14, 21], [15, 25], [26, 25], [27, 29], [42, 29], [43, 33], [62, 33], [63, 37], [84, 37], [85, 41], [106, 41]] as const) { const text = 'https://unlock.example/restore?code=K7QM4TXD&'.repeat(3).slice(0, length), rows = qr(text); assert.equal(rows.length, size); assert.equal(scan(rows), text); }
  assert.throws(() => qr('x'.repeat(107)));
});
