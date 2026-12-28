import type { HeicPicture } from '../media/heic.ts';
// shortcut: all tiles are given to the decoder at once; feed it in steps if a TV runs out of memory on huge photos.
const LIMIT_MS = 15000, MATRIX: Record<number, string> = { 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m', 9: 'bt2020-ncl' };
let turn: Promise<unknown> = Promise.resolve();
/** Draws a HEIC photo with the decoder in the TV's browser, one photo at a time: TVs have few decoders. `scale`: how much of its size is needed, so that a large photo never lies in the memory whole. */
export function heicCanvas(picture: HeicPicture, scale: number): Promise<HTMLCanvasElement> { const mine = turn.then(() => draw(picture, Math.min(1, scale))); turn = mine.catch(() => {}); return mine; }
/** Tizen 10 says yes to both, but its hardware fails at every HEVC picture given to it this way; the browser's own software opens them. Other TVs may have only the hardware. */
async function draw(picture: HeicPicture, scale: number): Promise<HTMLCanvasElement> { try { return await drawWith('prefer-software', picture, scale); } catch { return drawWith('no-preference', picture, scale); } }
async function drawWith(hardwareAcceleration: HardwareAcceleration, { codec, setup, tileWidth, tileHeight, columns, tiles, width, height, colour }: HeicPicture, scale: number): Promise<HTMLCanvasElement> {
  // Whole pixels for every tile: between halves the background would shine through.
  const wide = Math.ceil(tileWidth * scale), high = Math.ceil(tileHeight * scale), canvas = document.createElement('canvas'); canvas.width = Math.round(width * wide / tileWidth); canvas.height = Math.round(height * high / tileHeight);
  const config = { codec, description: setup, codedWidth: tileWidth, codedHeight: tileHeight, hardwareAcceleration, colorSpace: { matrix: MATRIX[colour.matrix] ?? 'smpte170m', fullRange: colour.full, primaries: colour.p3 ? 'smpte432' : 'bt709', transfer: 'iec61966-2-1' } } as unknown as VideoDecoderConfig;
  if (typeof VideoDecoder === 'undefined' || !(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('the TV cannot decode this');
  const pen = canvas.getContext('2d')!; pen.imageSmoothingQuality = 'high'; let drawn = 0, limit: ReturnType<typeof setTimeout> | undefined, failed: (error: unknown) => void = () => {}; const broken = new Promise<never>((_, no) => { failed = no; limit = setTimeout(() => no(new Error('no answer')), LIMIT_MS); });
  const decoder = new VideoDecoder({ output(frame) { const i = frame.timestamp; drawn++; try { pen.drawImage(frame, i % columns * wide, Math.floor(i / columns) * high, wide, high); } finally { frame.close(); } }, error: failed });
  try {
    decoder.configure(config); tiles.forEach((data, i) => decoder.decode(new EncodedVideoChunk({ type: 'key', timestamp: i, data }))); await Promise.race([decoder.flush(), broken]); if (drawn !== tiles.length) throw new Error('parts are missing'); return canvas;
  } finally { clearTimeout(limit); if (decoder.state !== 'closed') decoder.close(); }
}
