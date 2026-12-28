#!/bin/sh
# Baut daemon/cechalten (ARM, wie tools/build_filter.sh). Einspielen: tools/deploy.sh
set -e
cd "$(dirname "$0")/.."
[ -x .venv-zig/bin/python ] || { python3 -m venv .venv-zig; .venv-zig/bin/pip install -q ziglang==0.17.1; }
.venv-zig/bin/python -m ziglang cc -target arm-linux-gnueabi.2.24 -mcpu=cortex_a9 -O2 -s -Wall -o daemon/cechalten daemon/cechalten.c
ls -la daemon/cechalten
