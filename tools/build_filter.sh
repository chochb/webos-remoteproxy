#!/bin/sh
# Baut hcifilter/hcifilter.so (ARM 32 Bit, Soft-Float, glibc 2.24 (webOS 4)) mit zig und laesst die Simulation laufen.
# zig kommt per pip in .venv-zig (nur im Projekt). Einspielen auf den TV ist ein eigener Schritt.
set -e
cd "$(dirname "$0")/.."
[ -x .venv-zig/bin/python ] || { python3 -m venv .venv-zig; .venv-zig/bin/pip install -q ziglang==0.17.1; }
T=$(mktemp -d); clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_inj" hcifilter/test_inj.c
"$T/test_inj" | tail -1
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_scan" hcifilter/test_scan.c
"$T/test_scan" | tail -1
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_weck" hcifilter/test_weck.c
"$T/test_weck" | tail -1
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_hci" hcifilter/test_hci.c
"$T/test_hci" | tail -1
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_werbung" hcifilter/test_werbung.c
"$T/test_werbung" | tail -1; rm -rf "$T"
.venv-zig/bin/python -m ziglang cc -target arm-linux-gnueabi.2.24 -mcpu=cortex_a9 -shared -fPIC -O2 -s -Wall -Wno-pointer-bool-conversion \
  -o hcifilter/hcifilter.so hcifilter/hcifilter.c -ldl -lpthread
ls -la hcifilter/hcifilter.so
