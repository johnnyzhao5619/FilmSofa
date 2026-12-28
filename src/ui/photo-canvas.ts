import { heicFile, type HeicPicture } from '../media/heic.ts';
import { cameraFacts, photoFacts, scaleTo, uprightBy } from '../media/photo.ts';
import { heicCanvas } from './heic-canvas.ts';
/** Browsers from Chrome 81 on turn a photo the way the camera was held; those of 2021 TVs leave it lying. */
const TURNS = CSS.supports('image-orientation', 'from-image'), MAX_PIXELS = 1e8;
/** Whether these open depends on the TV. After it failed at an intact one, the others of that kind are not read any more while the app runs, unless it has opened one. */
const DOUBTFUL = /^(HEIC|HEIF|AVIF)$/, refused = new Set<string>(); let heicOpens = false;
export const formats = { doubtful: (format: string) => DOUBTFUL.test(format), failed(format: string, bytes: Uint8Array) { if (format === 'AVIF' || DOUBTFUL.test(format) && !heicOpens && heicFile(bytes)?.picture) refused.add(format); }, refused: (format: string) => refused.has(format), get any() { return refused.size > 0; } };
interface Opened { image: HTMLImageElement | HTMLCanvasElement; width: number; height: number; quarters: number; mirror: boolean; end(): void }
/** A HEIC photo says itself how it lies; what its camera noted beside that must not turn it twice. */
async function heicOpened(picture: HeicPicture, wide: number, high: number, fill: boolean): Promise<Opened> {
  const { width, height, quarters, mirror } = picture; if (width * height > MAX_PIXELS) throw new Error('too large');
  const image = await heicCanvas(picture, quarters % 2 ? scaleTo(height, width, wide, high, fill) : scaleTo(width, height, wide, high, fill)); heicOpens = true; return { image, width: image.width, height: image.height, quarters, mirror, end: () => { image.width = 0; } };
}
async function opened(bytes: Uint8Array, turn: number): Promise<Opened> { const { image, end } = await decoded(bytes); return { image, width: image.naturalWidth, height: image.naturalHeight, ...uprightBy(turn), end }; }
async function decoded(bytes: Uint8Array): Promise<{ image: HTMLImageElement; end(): void }> {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>])), end = () => URL.revokeObjectURL(url), image = new Image();
  try {
    // The size is known before the pixels are unpacked: a huge picture never gets into the TV's memory.
    await new Promise<void>((done, failed) => { image.onload = () => done(); image.onerror = () => failed(new Error('not a picture')); image.src = url; }); if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > MAX_PIXELS) throw new Error('too large');
    await image.decode(); return { image, end };
  } catch (error) { end(); throw error; }
}
function place(canvas: HTMLCanvasElement, { image, width: w, height: h, quarters, mirror }: Opened, fill: boolean, extra = 1): void {
  const lying = quarters % 2 === 1, scale = scaleTo(lying ? h : w, lying ? w : h, canvas.width, canvas.height, fill) * extra, pen = canvas.getContext('2d')!;
  pen.save(); pen.imageSmoothingQuality = 'high'; pen.translate(canvas.width / 2, canvas.height / 2); pen.rotate(quarters * Math.PI / 2); if (mirror) pen.scale(-1, 1); pen.drawImage(image, -w * scale / 2, -h * scale / 2, w * scale, h * scale); pen.restore();
}
const sheet = (width: number, height: number) => { const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; return canvas; };
/** A photo at the size of the screen, with what is left free filled by a soft, dark copy of itself. */
export async function screenPhoto(bytes: Uint8Array, fill: boolean): Promise<{ canvas: HTMLCanvasElement; taken: Date | undefined }> {
  const heic = heicFile(bytes), facts = heic ? cameraFacts(heic.facts ?? new Uint8Array()) : photoFacts(bytes), photo = heic?.picture ? await heicOpened(heic.picture, 1920, 1080, fill) : await opened(bytes, TURNS ? 1 : facts.turn);
  try {
    const canvas = sheet(1920, 1080), pen = canvas.getContext('2d')!; pen.fillStyle = '#000'; pen.fillRect(0, 0, 1920, 1080);
    const shape = photo.width / photo.height, wide = photo.quarters % 2 ? 1 / shape : shape;
    if (!fill && Math.abs(wide - 16 / 9) > .02) { const soft = sheet(192, 108); soft.getContext('2d')!.filter = 'blur(7px)'; place(soft, photo, true, 1.2); pen.imageSmoothingQuality = 'high'; pen.globalAlpha = .45; pen.drawImage(soft, 0, 0, 1920, 1080); pen.globalAlpha = 1; }
    place(canvas, photo, fill); return { canvas, taken: facts.taken };
  } finally { photo.end(); }
}
/** A small picture for a folder's page; undefined when the file's start holds none. */
export async function smallPhoto(bytes: Uint8Array, whole: boolean): Promise<HTMLCanvasElement | undefined> {
  const heic = heicFile(bytes), picture = heic?.small ?? heic?.picture, facts = photoFacts(bytes), from = whole ? bytes : facts.small; if (!picture && (heic && !whole || !from)) return undefined;
  const photo = picture ? await heicOpened(picture, 320, 214, true) : await opened(from!, whole && TURNS ? 1 : facts.turn); try { const canvas = sheet(320, 214); place(canvas, photo, true); return canvas; } finally { photo.end(); }
}
