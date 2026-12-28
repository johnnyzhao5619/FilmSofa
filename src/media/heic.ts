/** Takes a HEIC photo apart (ISO 14496-12 and 23008-12), so that the TV's own video decoder can draw it: the picture is one HEVC key frame, or a grid of them.
 * Reads no pixels itself. Every place in the file is checked against its end. */
export interface HeicPicture { codec: string; /** The decoder's setup record. */ setup: Uint8Array; tileWidth: number; tileHeight: number; columns: number; tiles: Uint8Array[]; width: number; height: number; /** Quarter turns clockwise, after a mirror from left to right. */ quarters: number; mirror: boolean; /** `p3`: the wider colours of phone cameras instead of a TV's. */ colour: { matrix: number; full: boolean; p3: boolean } }
export interface HeicFile { picture?: HeicPicture; /** The camera's own small copy. */ small?: HeicPicture; /** The camera's facts, from their TIFF header on. */ facts?: Uint8Array }
interface Box { type: string; at: number; end: number }
interface Item { type: string; parts: [number, number][]; inside: boolean; traits: number[] }
// shortcut: a crop ('clap') and see-through parts are not applied; add them when a camera is found that writes them.
const MAX_TILES = 1024, MAX_ITEMS = 4096;
/** Undefined: this is no HEIC file. A picture that is not HEVC, or lies behind the end of what was read, is left out. */
export function heicFile(bytes: Uint8Array): HeicFile | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), u16 = (at: number) => view.getUint16(at), u32 = (at: number) => view.getUint32(at), name = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  function boxes(at: number, end: number): Box[] {
    const all: Box[] = []; while (at + 8 <= end && all.length < MAX_ITEMS) { const size = u32(at), wide = size === 1, length = wide ? u32(at + 8) * 2 ** 32 + u32(at + 12) : size || end - at; if (length < (wide ? 16 : 8)) break; all.push({ type: name(at + 4), at: at + (wide ? 16 : 8), end: Math.min(end, at + length) }); at += length; } return all;
  }
  try {
    if (bytes.length < 32 || name(4) !== 'ftyp') return undefined;
    const meta = boxes(0, bytes.length).find(b => b.type === 'meta'); if (!meta) return undefined;
    const inner = boxes(meta.at + 4, meta.end), need = (type: string) => { const box = inner.find(b => b.type === type); if (!box) throw new RangeError(type); return box; }, items = new Map<number, Item>(), links: { type: string; from: number; to: number[] }[] = [];
    const list = need('iinf'); for (const { type, at } of boxes(list.at + (bytes[list.at] ? 8 : 6), list.end)) if (type === 'infe' && bytes[at]! >= 2) { const long = bytes[at] === 3; items.set(long ? u32(at + 4) : u16(at + 4), { type: name(at + (long ? 10 : 8)), parts: [], inside: false, traits: [] }); }
    const places = need('iloc'), version = bytes[places.at]!, sizes = u16(places.at + 4), number = (at: number, size: number) => size === 8 ? u32(at) * 2 ** 32 + u32(at + 4) : size === 4 ? u32(at) : 0; let at = places.at + (version < 2 ? 8 : 10);
    for (let left = version < 2 ? u16(places.at + 6) : u32(places.at + 6); left > 0; left--) {
      const id = version < 2 ? u16(at) : u32(at); at += version < 2 ? 2 : 4; let inside = false; if (version) { inside = (u16(at) & 15) === 1; at += 2; } at += 2; const base = number(at, sizes >> 4 & 15); at += sizes >> 4 & 15; const item = items.get(id); if (item) item.inside = inside;
      let count = u16(at); at += 2; if (count > MAX_TILES || items.size > MAX_ITEMS) throw new RangeError('too many parts');
      for (; count > 0; count--) { if (version) at += sizes & 15; const from = base + number(at, sizes >> 12); at += sizes >> 12; const length = number(at, sizes >> 8 & 15); at += sizes >> 8 & 15; item?.parts.push([from, length]); }
    }
    const refs = inner.find(b => b.type === 'iref'); if (refs) { const long = bytes[refs.at] ? 4 : 2, id = (n: number) => long === 4 ? u32(n) : u16(n); for (const { type, at } of boxes(refs.at + 4, refs.end)) links.push({ type, from: id(at), to: Array.from({ length: Math.min(MAX_TILES, u16(at + long)) }, (_, i) => id(at + long + 2 + i * long)) }); }
    const about = need('iprp'), [store, ...uses] = boxes(about.at, about.end), traits = boxes(store!.at, store!.end), drawer = inner.find(b => b.type === 'idat');
    for (const use of uses) if (use.type === 'ipma') {
      let at = use.at + 8; const long = bytes[use.at] ? 4 : 2, wide = u32(use.at) & 1;
      for (let left = u32(use.at + 4); left > 0; left--) { const item = items.get(long === 4 ? u32(at) : u16(at)); at += long; for (let count = bytes[at++]!; count > 0; count--) { item?.traits.push((wide ? u16(at) & 0x7fff : bytes[at]! & 0x7f) - 1); at += wide ? 2 : 1; } }
    }
    const trait = (item: Item, type: string) => item.traits.map(i => traits[i]).find(b => b?.type === type);
    let copied = 0;
    /** An item's bytes, put together when they lie in several places. */
    function content(item: Item): Uint8Array {
      const from = item.inside ? drawer!.at : 0, end = item.inside ? drawer!.end : bytes.length, parts = item.parts.map(([at, length]) => { if (from + at + length > end) throw new RangeError('cut off'); return bytes.subarray(from + at, from + at + length); }); if (parts.length === 1) return parts[0]!;
      const length = parts.reduce((n, p) => n + p.length, 0); if ((copied += length) > bytes.length) throw new RangeError('parts repeat');
      const all = new Uint8Array(length); let done = 0; for (const part of parts) { all.set(part, done); done += part.length; } return all;
    }
    function picture(id: number): HeicPicture | undefined {
      const item = items.get(id); if (!item) return undefined; let tiles = [item], columns = 1, width: number, height: number;
      if (item.type === 'grid') { const plan = content(item), read = new DataView(plan.buffer, plan.byteOffset, plan.length), long = plan[1]! & 1; columns = plan[3]! + 1; const count = columns * (plan[2]! + 1); [width, height] = long ? [read.getUint32(4), read.getUint32(8)] : [read.getUint16(4), read.getUint16(6)]; tiles = (links.find(l => l.type === 'dimg' && l.from === id)?.to ?? []).flatMap(i => items.get(i) ?? []); if (tiles.length !== count || count > MAX_TILES) return undefined; }
      const setup = trait(tiles[0]!, 'hvcC'), size = trait(tiles[0]!, 'ispe'); if (!setup || !size || tiles.some(tile => tile.type !== 'hvc1')) return undefined; const tileWidth = u32(size.at + 4), tileHeight = u32(size.at + 8); if (item.type !== 'grid') { width = tileWidth; height = tileHeight; }
      const record = bytes.slice(setup.at, setup.end), kind = record[1]!, limits = Array.from(record.subarray(6, 12)); while (limits.length && !limits[limits.length - 1]) limits.pop();
      let compatible = 0; for (let i = 0; i < 32; i++) if (record[2 + (i >> 3)]! >> (7 - i % 8) & 1) compatible += 2 ** i;
      const codec = ['hvc1', ['', 'A', 'B', 'C'][kind >> 6] + String(kind & 31), compatible.toString(16), (kind & 32 ? 'H' : 'L') + record[12], ...limits.map(n => n.toString(16).toUpperCase())].join('.');
      let quarters = 0, mirror = false; for (const i of item.traits) { const box = traits[i]; if (box?.type === 'irot') quarters += 4 - (bytes[box.at]! & 3); else if (box?.type === 'imir') { quarters = -quarters + (bytes[box.at]! & 1 ? 0 : 2); mirror = !mirror; } }
      // Numbers come first; a photo with only a colour profile, as phones write it, uses the format's own default for the rest.
      const colours = [item, tiles[0]!].flatMap(i => i.traits.map(n => traits[n])).filter(b => b?.type === 'colr'), numbers = colours.find(b => name(b!.at) === 'nclx'), profile = colours.find(b => name(b!.at) !== 'nclx'), p3 = profile ? /P\0?3/.test(String.fromCharCode(...bytes.subarray(profile.at, Math.min(profile.end, profile.at + 2048)))) : !!numbers && u16(numbers.at + 4) === 12;
      return { codec, setup: record, tileWidth, tileHeight, columns, tiles: tiles.map(content), width: width!, height: height!, quarters: (quarters % 4 + 4) % 4, mirror, colour: numbers ? { matrix: u16(numbers.at + 8), full: bytes[numbers.at + 10]! > 127, p3 } : { matrix: 6, full: true, p3 } };
    }
    const tried = <T>(read: () => T | undefined): T | undefined => { try { return read(); } catch { return undefined; } };
    const first = need('pitm'), main = bytes[first.at] ? u32(first.at + 4) : u16(first.at + 4), kin = (type: string) => links.find(l => l.type === type && l.to.includes(main))?.from, file: HeicFile = {};
    const whole = tried(() => picture(main)), small = tried(() => { const id = kin('thmb'); return id === undefined ? undefined : picture(id); }), facts = tried(() => { const id = kin('cdsc'), item = id === undefined ? undefined : items.get(id); if (item?.type !== 'Exif') return undefined; const all = content(item); return all.subarray(4 + new DataView(all.buffer, all.byteOffset, all.length).getUint32(0)); });
    if (whole) file.picture = whole; if (small) file.small = small; if (facts) file.facts = facts; return file;
  } catch { return undefined; }
}
