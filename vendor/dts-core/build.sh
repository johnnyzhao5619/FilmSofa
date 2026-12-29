#!/bin/sh
# Builds dts-core.js: FFmpeg's DTS decoder without any code for the later extensions (core-only.patch).
# The configure and emcc options are those of @mediabunny/dts, without its encoder. Needs Docker, `npm install` and FFmpeg at the commit in tools/audio-modules.lock.json:
#   git init ffmpeg && git -C ffmpeg fetch --depth 1 https://github.com/FFmpeg/FFmpeg <commit> && git -C ffmpeg checkout FETCH_HEAD
#   vendor/dts-core/build.sh ffmpeg
set -eu
ffmpeg=$(cd "$1" && pwd) here=$(cd "$(dirname "$0")" && pwd)
docker run --rm --network none -v "$ffmpeg:/ffmpeg:ro" -v "$here:/out" -v "$here/../../node_modules/@mediabunny/dts/src/bridge.c:/bridge.c:ro" \
  emscripten/emsdk:4.0.21-arm64@sha256:58f172ec996cf8c5ef78986c3ee6957ee5b046faa5cecf08f4bb0ed34fc41344 sh -euc '
  cp -r /ffmpeg /tmp/ffmpeg && cd /tmp/ffmpeg && patch -p1 < /out/core-only.patch
  emconfigure ./configure --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-x86asm --disable-inline-asm --disable-programs --disable-doc --disable-debug \
    --disable-all --disable-everything --disable-autodetect --disable-pthreads --disable-runtime-cpudetect --enable-avcodec --enable-decoder=dca \
    --cc=emcc --cxx=em++ --ar=emar --ranlib=emranlib --extra-cflags="-DNDEBUG -Oz -flto -msimd128" --extra-ldflags="-Oz -flto"
  emmake make -j4
  awk "/^typedef struct/ && ++n == 2 { exit } { print }" /bridge.c > /tmp/bridge.c # the second half is the encoder
  emcc /tmp/bridge.c libavcodec/libavcodec.a libavutil/libavutil.a -I. -s MODULARIZE=1 -s EXPORT_ES6=1 -s SINGLE_FILE=1 -s ALLOW_MEMORY_GROWTH=1 -s ENVIRONMENT=web,worker -s FILESYSTEM=0 \
    -s MALLOC=emmalloc -s SUPPORT_LONGJMP=0 -s EXPORTED_RUNTIME_METHODS=cwrap,HEAPU8 -s EXPORTED_FUNCTIONS=_malloc,_free -msimd128 -flto -Oz -o /out/dts-core.js'
