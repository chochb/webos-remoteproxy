#!/bin/sh
# Baut das Paket fuer den Homebrew Channel: dist/io.github.chochb.remoteproxy_<Version>_all.ipk und dist/io.github.chochb.remoteproxy.manifest.json
# Das Paket enthaelt alles; die App richtet Daemon, Filter und Dienste nach Rueckfrage selbst ein (einrichtung/).
# Vorher: tools/build_filter.sh und tools/build_cec.sh. Aufruf: tools/paket.sh [Repo-Adresse]
set -e
cd "$(dirname "$0")/.."; REPO=${1:-https://github.com/chochb/webos-remoteproxy}
for f in hcifilter/hcifilter.so daemon/cechalten; do [ -s $f ] || { echo "$f fehlt, erst tools/build_filter.sh und tools/build_cec.sh"; exit 1; }; done
[ hcifilter/hcifilter.so -nt hcifilter/hcifilter.c ] && [ daemon/cechalten -nt daemon/cechalten.c ] || { echo "Filter oder cechalten ist aelter als die Quelle, neu bauen"; exit 1; }
T=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-ipk.XXXXXX"); trap 'rm -rf "${T:?}"' EXIT
cp -R app "$T/app"; sh tools/anderer_tv.sh packen "$T/app/paket"; rm "$T/app/paket/app.ipk"
cp LICENSE LIZENZEN.md "$T/app/"
V=$(sed -n "s/^var VERSION = '\(.*\)';/\1/p" daemon/server.js); echo "var PAKET = '$V';" > "$T/app/paket/version.js"
mkdir -p dist; IPK=$(python3 tools/mkipk.py dist "$T/app")
python3 - "$IPK" "$V" "$REPO" <<'P'
import hashlib, json, os, sys
ipk, v, repo = sys.argv[1:]; info = json.load(open('app/appinfo.json', encoding='utf8')); d = open(ipk, 'rb').read()
raw = repo.replace('https://github.com/', 'https://raw.githubusercontent.com/') + '/main/app/icon130.png'
m = {'id': info['id'], 'version': v, 'type': 'web', 'title': info['title'], 'appDescription': info['appDescription'], 'iconUri': raw, 'sourceUrl': repo,
     'rootRequired': True, 'ipkUrl': os.path.basename(ipk), 'ipkHash': {'sha256': hashlib.sha256(d).hexdigest()}, 'ipkSize': len(d)}
json.dump(m, open('dist/%s.manifest.json' % info['id'], 'w', encoding='utf8'), indent=2, ensure_ascii=False)
P
echo "$IPK"
