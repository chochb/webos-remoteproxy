#!/bin/sh
# Node 16 fuer webOS 4 (dessen eigenes 0.12 ist zu alt). Der Kern ist dort 64 Bit, die Bibliotheken nicht, darum liegen die von Ubuntu daneben.
# Ergebnis: dist/c9-node.tar.gz, auf dem TV nach /media/developer entpacken. Braucht python3; patchelf und zstandard kommen per pip in .venv-node4
set -e
cd "$(dirname "$0")/.."; Z=/media/developer/c9-node; U=http://archive.ubuntu.com/ubuntu/pool/main
[ -x .venv-node4/bin/patchelf ] || { python3 -m venv .venv-node4; .venv-node4/bin/pip install -q patchelf==0.19.3.0 zstandard==0.23.0; }
T=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-node.XXXXXX"); trap 'rm -rf "${T:?}"' EXIT; mkdir -p "$T/c9-node/lib" dist
.venv-node4/bin/python - "$T/c9-node" <<P
import hashlib, io, os, sys, tarfile, urllib.request, zstandard
ziel = sys.argv[1]
def lade(url, sha):
    d = urllib.request.urlopen(url).read()
    if hashlib.sha512(d).hexdigest() != sha: sys.exit('Pruefsumme falsch: ' + url)
    return d
def schreibe(name, d):
    p = os.path.join(ziel, name); open(p, 'wb').write(d); os.chmod(p, 0o755)
def daten(deb):  # data.tar.zst aus dem ar-Archiv
    i = 8
    while i < len(deb):
        n = int(deb[i + 48:i + 58])
        if deb[i:i + 16].startswith(b'data.tar.zst'): return tarfile.open(fileobj=io.BytesIO(zstandard.ZstdDecompressor().stream_reader(deb[i + 60:i + 60 + n]).read()))
        i += 60 + n + n % 2
    sys.exit('data.tar.zst fehlt')
t = tarfile.open(fileobj=io.BytesIO(lade('https://registry.npmjs.org/node-linux-arm64/-/node-linux-arm64-16.20.2.tgz', '3325d82f0479e642fc7e1e3e4ffa672c596d8b2b3f690d1062d4f93d9ba2890064b164423f6f0b59100266114718f1be8e54b1cd90cac111408dd358dc3681d1')))
schreibe('node', t.extractfile('package/bin/node').read()); schreibe('LICENSE', t.extractfile('package/LICENSE').read())
LIBS = {'ld-linux-aarch64.so.1', 'libc.so.6', 'libm.so.6', 'libdl.so.2', 'libpthread.so.0', 'librt.so.1', 'libresolv.so.2', 'libnss_files.so.2', 'libnss_dns.so.2', 'libgcc_s.so.1', 'libstdc++.so.6'}
for url, sha in [
    ('$U/c/cross-toolchain-base/libc6-arm64-cross_2.39-0ubuntu8cross1_all.deb', '24822ae6ec843854350f67e8f9c9536b2e003f03f5dc5e7e0064a44a4c9ca556bb8c7875ab73c44475afb34a943e9fdc0c9a67938cd9f49f0d2d3bd6a120f8b4'),
    ('$U/g/gcc-14-cross/libgcc-s1-arm64-cross_14.2.0-4ubuntu2~24.04.2cross1_all.deb', '142417d71e1964f0d8c3d86e4465f3ed3550ffb2aee0b56bb312b034194be1d8c8ce4a09cf8e69dac98004144f4306cfdbffded89a3b05664e9a015bbebafaca'),
    ('$U/g/gcc-14-cross/libstdc++6-arm64-cross_14.2.0-4ubuntu2~24.04.2cross1_all.deb', '3971855a6ce368f5fed74526971f1210995ea7cac61971142d0b48eb393f59edf2f9f90e71eeec4bd90e16b9d122f5e0bc63dcf5c8d8a951e883ee6dd9dac6c0')]:
    t = daten(lade(url, sha))
    for m in t.getmembers():
        n = os.path.basename(m.name)
        if n in LIBS and '/lib/' in m.name: schreibe('lib/' + n, t.extractfile(m).read()); LIBS.discard(n)
if LIBS: sys.exit('fehlt: ' + ' '.join(LIBS))
P
.venv-node4/bin/patchelf --set-interpreter $Z/lib/ld-linux-aarch64.so.1 --set-rpath $Z/lib "$T/c9-node/node"
tar -czf dist/c9-node.tar.gz -C "$T" c9-node; ls -la dist/c9-node.tar.gz
