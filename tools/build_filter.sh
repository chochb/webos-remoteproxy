#!/bin/sh
# Baut hcifilter/hcifilter.so (ARM 32 Bit, Soft-Float, glibc 2.24 (webOS 4)) mit zig und laesst die Simulation laufen.
# zig kommt per pip in .venv-zig (nur im Projekt). Einspielen auf den TV ist ein eigener Schritt.
set -e
cd "$(dirname "$0")/.."
[ -x .venv-zig/bin/python ] || { python3 -m venv .venv-zig; .venv-zig/bin/pip install -q ziglang==0.17.1; }
# In einer Pipe zaehlte nur der Code von tail, ein Fehler ginge unter
lauf() { "$T/$1" > "$T/aus" 2>&1 || { cat "$T/aus"; echo "FEHLER: $1"; exit 1; }; tail -1 "$T/aus"; }
T=$(mktemp -d); clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_inj" hcifilter/test_inj.c
lauf test_inj
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_scan" hcifilter/test_scan.c
lauf test_scan
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_weck" hcifilter/test_weck.c
lauf test_weck
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_hci" hcifilter/test_hci.c
lauf test_hci
clang -g -fsanitize=address,undefined -Wno-everything -o "$T/test_werbung" hcifilter/test_werbung.c
lauf test_werbung
# Lasttest, nur unter Linux: Das Schliessen darf den Bluetooth-Dienst nie beenden
if [ "$(uname)" = Linux ]; then clang -g -w -o "$T/test_schliessen" hcifilter/test_schliessen.c -lpthread -ldl; HCIFILTER_LOG=/dev/null; export HCIFILTER_LOG; lauf test_schliessen; fi
rm -rf "$T"
.venv-zig/bin/python -m ziglang cc -target arm-linux-gnueabi.2.24 -mcpu=cortex_a9 -shared -fPIC -O2 -s -Wall -Wno-pointer-bool-conversion \
  -o hcifilter/hcifilter.so hcifilter/hcifilter.c -ldl -lpthread
ls -la hcifilter/hcifilter.so
