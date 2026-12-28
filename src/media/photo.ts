/** What the camera wrote into a JPEG: how it was held, when, and a small copy. Nothing it says is trusted: every place is checked against the end. */
export interface PhotoFacts { /** 1 to 8, as EXIF counts them; 1 is upright. */ turn: number; /** Local time where the photo was taken. */ taken?: Date; small?: Uint8Array }
export function photoFacts(bytes: Uint8Array): PhotoFacts {
  try {
    const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.length); if (file.getUint16(0) !== 0xffd8) return { turn: 1 };
    let at = 2; for (; ; at += 2 + file.getUint16(at + 2)) { const mark = file.getUint16(at); if (mark < 0xffc0 || mark === 0xffda) return { turn: 1 }; if (mark === 0xffe1 && file.getUint32(at + 4) === 0x45786966) break; }
    return cameraFacts(bytes.subarray(at + 10, at + 2 + file.getUint16(at + 2)));
  } catch { return { turn: 1 }; }
}
/** The same from the camera's own record alone, as HEIC files keep it. */
export function cameraFacts(bytes: Uint8Array): PhotoFacts {
  const facts: PhotoFacts = { turn: 1 };
  try {
    const exif = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), little = exif.getUint16(0) === 0x4949;
    const u16 = (n: number) => exif.getUint16(n, little), u32 = (n: number) => exif.getUint32(n, little);
    /** One table: what each wanted tag says, and where the next table is. */
    const table = (from: number) => { const count = u16(from), found = new Map<number, { value: number; at: number }>(); for (let i = 0; i < count; i++) { const row = from + 2 + i * 12; found.set(u16(row), { value: u16(row + 2) === 3 ? u16(row + 8) : u32(row + 8), at: row + 8 }); } return { found, next: () => u32(from + 2 + count * 12) }; };
    const time = (place: number | undefined) => {
      if (!place) return undefined; let text = ''; for (let i = 0; i < 19; i++) text += String.fromCharCode(exif.getUint8(place + i));
      const [, y, m, d, h, min, s] = (/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(text) ?? []).map(Number), date = new Date(y!, m! - 1, d, h, min, s); return y! > 1900 && !Number.isNaN(date.getTime()) ? date : undefined;
    };
    const first = table(u32(4)), turn = first.found.get(0x0112)?.value ?? 1; if (turn >= 1 && turn <= 8) facts.turn = turn;
    try { const inner = first.found.get(0x8769), taken = time(inner && table(inner.value).found.get(0x9003)?.value) ?? time(first.found.get(0x0132)?.value); if (taken) facts.taken = taken; } catch { /* no date */ }
    const second = first.next(); if (second) { const { found } = table(second), from = found.get(0x0201)?.value ?? 0, size = found.get(0x0202)?.value ?? 0; if (from && size > 100 && from + size <= bytes.length && exif.getUint16(from) === 0xffd8) facts.small = bytes.slice(from, from + size); }
  } catch { /* cut off or broken: what was read so far stands */ }
  return facts;
}
/** Quarter turns clockwise, after a mirror from left to right, that put a photo upright. */
export const uprightBy = (turn: number): { quarters: number; mirror: boolean } => ({ quarters: [0, 0, 2, 2, 3, 1, 1, 3][turn - 1] ?? 0, mirror: [2, 4, 5, 7].includes(turn) });
/** How much to enlarge a picture so that it fits into a box, or fills it. */
export const scaleTo = (width: number, height: number, wide: number, high: number, fill: boolean): number => Math[fill ? 'max' : 'min'](wide / width, high / height);
