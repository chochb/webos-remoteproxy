#!/bin/sh
# Alle Tests am Rechner, bis zu acht zugleich. Vorher tools/build_filter.sh und tools/build_cec.sh (die Einrichtung packt deren Ergebnis).
cd "$(dirname "$0")/.." || exit 1
E=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-tests.XXXXXX"); trap 'rm -rf "${E:?}"' EXIT; export E
{
  for t in daemon/test_*.js; do case $t in */test_remote.js|*/test_touch.js) echo "node $t daemon/testdata/tasten.txt" ;; *) echo "node $t" ;; esac; done
  for t in tools/tv/test_*.js research/companion-proto/test/test-*.js; do echo "node $t"; done
  echo "node --expose-internals research/companion-proto/test/check-es2017.js $(ls daemon/*.js daemon/schlaf/*.js daemon/companion/*.js | grep -v /test_ | tr '\n' ' ')"
  echo "sh einrichtung/test_einrichtung.sh"
  echo "sh tools/test_install.sh"
  echo "sh tools/test_webos4.sh"
} | tr '\n' '\0' | xargs -0 -P 8 -n 1 sh -c 'k=$(echo "$1" | cut -c1-90); if o=$($1 2>&1); then echo "ok     $k"; else echo "FEHLER $k"; echo "$o" | tail -15; touch "$E/fehler"; fi' lauf
if [ -e "$E/fehler" ]; then exit 1; fi; echo "ALLE OK"
