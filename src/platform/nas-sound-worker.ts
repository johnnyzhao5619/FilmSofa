import dts from '../../vendor/dts-core/dts-core.js';
import ac3 from '../../node_modules/@mediabunny/ac3/dist/modules/build/ac3.js';
import { DtsSound, type Ac3Module, type DtsModule, type SoundAnswer, type SoundRequest } from '../media/dts-sound.ts';
/** turns DTS into AC-3, apart from the network Worker so that neither waits for the other. */
// A TV sometimes never answers WebAssembly.instantiate, and the film would wait for its sound for ever. Compiled in step, it always came back; nothing else waits in this Worker.
WebAssembly.instantiate = (async (bytes: BufferSource, imports?: WebAssembly.Imports) => { const module = new WebAssembly.Module(bytes); return { module, instance: new WebAssembly.Instance(module, imports) }; }) as typeof WebAssembly.instantiate;
const modules = Promise.all([dts() as Promise<DtsModule>, ac3() as Promise<Ac3Module>]); const sounds = new Map<number, DtsSound>();
self.onmessage = async (event: MessageEvent<SoundRequest>) => {
  const { id, track, frames } = event.data, reply = (answer: SoundAnswer) => (self as unknown as { postMessage(answer: SoundAnswer): void }).postMessage(answer);
  try { const [d, a] = await modules; if (!track || !frames) { reply({ id }); return; } let sound = sounds.get(track.number); if (!sound) sounds.set(track.number, sound = new DtsSound(d, a, track.channels, track.kbps)); reply({ id, sounds: sound.convert(frames) }); } catch { reply({ id, failed: true }); }
};
