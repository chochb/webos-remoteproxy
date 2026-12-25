#!/bin/sh
# Baut daemon/speex/speex.wasm aus libspeex 1.2.1 (BSD, downloads.xiph.org/releases/speex/speex-1.2.1.tar.gz,
# sha256 4b44d4f2b38a370a2d98a78329fefc56a0cf93d1c1be70029217baae6628feea). Aufruf: tools/speex/bauen.sh <entpackter Ordner speex-1.2.1>
# mvp: node 8.12 auf webOS 5 kennt nur den ersten Stand von WebAssembly.
set -e
Q=$1; cd "$(dirname "$0")/../.."
grep -q VERSION_ "$Q/libspeex/speex.c" 2>/dev/null; T=$(mktemp -d); mkdir -p "$T/speex"; cp "$Q"/include/speex/*.h "$T/speex/"
printf '#include <stdint.h>\ntypedef int16_t spx_int16_t; typedef uint16_t spx_uint16_t; typedef int32_t spx_int32_t; typedef uint32_t spx_uint32_t;\n' > "$T/speex/speex_config_types.h"
C=""; for f in "$Q"/libspeex/*.c; do case $f in */testenc*) ;; *) C="$C $f";; esac; done
.venv-zig/bin/python -m ziglang cc -target wasm32-wasi -mcpu=mvp -mexec-model=reactor -O2 -s -DFLOATING_POINT -DUSE_SMALLFT -DEXPORT= -DDISABLE_WARNINGS -DDISABLE_NOTIFICATIONS -DVAR_ARRAYS -Wno-everything \
  -I"$T" -I"$Q/include" -I"$Q/libspeex" -o daemon/speex/speex.wasm tools/speex/dek.c $C -lm
cp "$Q/COPYING" daemon/speex/COPYING; rm -rf "$T"; ls -l daemon/speex/speex.wasm
