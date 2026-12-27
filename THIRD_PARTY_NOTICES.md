# Third-party notices

FilmSofa's own code is under the [MIT License](LICENSE). The installed app also contains:

| Component | Version | License | What it does here |
| --- | --- | --- | --- |
| [@mediabunny/dts, @mediabunny/ac3](https://github.com/Vanilagy/mediabunny) | 1.66.8 | MPL-2.0 (`licenses/mediabunny-MPL-2.0.txt`) | Their ready-made WebAssembly builds turn DTS sound into AC-3, which Samsung TVs can play. Only the way the module is exported is changed during the build. |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg), inside the two components above | commit `60a2818f76dcd1fee3155b1791304af104a0fc1b` | LGPL-2.1-or-later (`licenses/FFmpeg-LGPL-2.1.txt`, `licenses/FFmpeg-LICENSE.md`) | DTS decoder and AC-3 encoder. The upstream build states that no GPL, version 3 or nonfree parts are enabled. How to rebuild them is described in the README and `src/` of the npm packages. |

The hashes of both components are pinned in `tools/audio-modules.lock.json`; the build stops if they differ.

Only the core of a DTS stream is decoded: extension data is removed before it reaches the decoder. The ready-made builds may still contain unused code for the extensions; before the app is offered in a store they are to be replaced by a core-only build.

FilmSofa is not affiliated with Samsung or VideoLAN (VLC) and uses none of their code. TypeScript, esbuild and Playwright are used to build and test the app and are not part of it.
