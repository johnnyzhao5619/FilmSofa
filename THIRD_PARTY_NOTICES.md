# Third-party notices

FilmSofa's own code is under the [MIT License](LICENSE). The installed app also contains:

| Component | Version | License | What it does here |
| --- | --- | --- | --- |
| [@mediabunny/ac3](https://github.com/Vanilagy/mediabunny) | 1.66.8 | MPL-2.0 (`licenses/mediabunny-MPL-2.0.txt`) | Its ready-made WebAssembly build makes AC-3, which Samsung TVs can play, from the decoded DTS sound. Only the way the module is exported is changed during the build. |
| `src/bridge.c` of [@mediabunny/dts](https://github.com/Vanilagy/mediabunny), the decoder half | 1.66.8 | MPL-2.0 (the same file) | The few functions through which the app calls the DTS decoder. |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg), inside both WebAssembly components | commit `60a2818f76dcd1fee3155b1791304af104a0fc1b` | LGPL-2.1-or-later (`licenses/FFmpeg-LGPL-2.1.txt`, `licenses/FFmpeg-LICENSE.md`) | DTS decoder and AC-3 encoder. No GPL, version 3 or nonfree parts are enabled; for AC-3 this is what the upstream build states. |

The hashes of both components are pinned in `tools/audio-modules.lock.json`; the build stops if they differ.

Only the core of a DTS stream is decoded: extension data is removed before it reaches the decoder, and the decoder is built without the code for the extensions (XCH, XXCH, X96, XBR, XLL, LBR).

Source and rebuilding: the DTS decoder is FFmpeg at the commit above with [`core-only.patch`](https://github.com/johnnyzhao5619/FilmSofa/blob/main/vendor/dts-core/core-only.patch), built by [`build.sh`](https://github.com/johnnyzhao5619/FilmSofa/blob/main/vendor/dts-core/build.sh) in the same folder. For AC-3 see the README and `src/` of the npm package.

FilmSofa is not affiliated with Samsung or VideoLAN (VLC) and uses none of their code. TypeScript, esbuild and Playwright are used to build and test the app and are not part of it.
