#!/bin/sh
# Bringt eine vorhandene Installation auf den Stand dieses Ordners. Kopplungen und Einstellungen bleiben.
# Der Bluetooth-Filter wird nur getauscht, wenn er sich geaendert hat (Fernbedienungen dann kurz weg). Laeuft das Neue nicht, kommt das Alte zurueck.
# Faellt mittendrin der Strom aus, holt der Autostart (init.d/siriremote) das Alte zurueck: Marke "unterbrochen" in der Sicherung.
# Aufruf: aktualisieren.sh [--app <app.ipk>]   (--app: am Ende auch die App selbst tauschen, so ruft es daemon/update.js auf)
IPK=; [ "${1:-}" = --app ] && IPK=$2
W=${W:-}; PATH=$PATH:/usr/sbin:/sbin; export PATH
Q=$(cd "$(dirname "$0")/.." && pwd); Z=$W/home/root/siriremote; B=$W/home/root/siriremote-sicherung; V=$B/vorher
ENV=$W/var/systemd/system/env/webos-bluetooth-service.env; N=siriremote.proxy.service
S=$W/media/developer/apps/usr/palm/services; I=$W/var/lib/webosbrew/init.d
URL=${URL:-http://127.0.0.1:8765/api/status}
[ -d "$Z/webos4" ] && PATH=$Z/webos4:$PATH
nichts() { echo "Abbruch: $*. Nichts veraendert"; echo "ENDE 1"; exit 1; }
version() { sed -n "s/^var VERSION = '\(.*\)';/\1/p" "$1/daemon/server.js" 2>/dev/null; }
[ -x "$Z/daemon/run.sh" ] && [ -d "$B" ] || nichts "Keine Installation gefunden"
[ -s "$Q/daemon/server.js" ] && [ -s "$Q/hcifilter/hcifilter.so" ] || nichts "Das Paket ist unvollstaendig"
# Nie zwei zugleich, etwa aus der App und aus Home Assistant
exec 8>>"$B/sperre"; flock -x -n 8 || nichts "Es laeuft schon ein Update"
m=$(LD_PRELOAD=$Q/hcifilter/hcifilter.so ${PROBE:-/bin/true} 2>&1) && [ -z "$m" ] || nichts "Der Filter laesst sich nicht laden: $m"
[ -e "$B/unterbrochen" ] && nichts "Das letzte Update wurde unterbrochen, TV neu starten"
rm -rf "${B:?}/vorher"; mkdir -p "$V" && cp -a "$Z/daemon" "$Z/hcifilter" "$Z/pairing" "$V/" || nichts "Sicherung nicht moeglich"
if [ -d "$Z/webos4" ]; then cp -a "$Z/webos4" "$V/" || nichts "Sicherung nicht moeglich"; fi
if [ -d "$S/$N" ]; then cp -a "$S/$N" "$V/dienst" || nichts "Sicherung nicht moeglich"; fi
if [ -e "$I/siriremote" ]; then cp -p "$I/siriremote" "$V/autostart" || nichts "Sicherung nicht moeglich"; cp "$Q/init.d/siriremote" "$I/siriremote.neu" && chmod 755 "$I/siriremote.neu" && mv "$I/siriremote.neu" "$I/siriremote" || nichts "Autostart"; fi
echo "Von $(version "$Z") auf $(version "$Q")"

antwortet() { # $1 = erwartete Version
  i=0; until node -e 'require("http").get(process.argv[1],function(r){var t="";r.on("data",function(d){t+=d}).on("end",function(){var v;try{v=JSON.parse(t).version}catch(e){}process.exit(v===process.argv[2]?0:1)})}).on("error",function(){process.exit(1)})' "$URL" "$1"; do
    i=$((i+1)); [ $i -ge "${WARTE:-20}" ] && return 1; sleep 1; done
}
filter_an() { # laedt den Filter, der jetzt in $Z liegt
  ENV=$ENV D=$Z/hcifilter sh "$Z/hcifilter/hcifilter_on.sh" > "$B/filter.log" 2>&1; grep -q '^OK' "$B/filter.log" || return 1
  p=$(pidof webos-bluetooth-service | cut -d' ' -f1); grep -q hcifilter "$W/proc/$p/maps" 2>/dev/null
}
# Umbenennen statt ueberschreiben: Der laufende Bluetooth-Dienst behaelt die alte Datei
tausch() { cp -p "$1" "$2.neu" && mv "$2.neu" "$2"; }
filter=
# Der neue Daemon darf die Sperre nicht erben
starte() { "$Z/daemon/run.sh" start 8>&-; }
zurueck() {
  trap '' INT TERM HUP; echo "FEHLER: $*"; echo "Alter Stand wird wiederhergestellt"; r=0
  "$Z/daemon/run.sh" stop; rm -rf "${Z:?}/daemon" "${Z:?}/pairing"; cp -a "$V/daemon" "$V/pairing" "$Z/" || r=1
  for f in "$V"/hcifilter/*.sh; do cp -p "$f" "$Z/hcifilter/"; done
  if [ -d "$V/webos4" ]; then for f in "$V"/webos4/*; do tausch "$f" "$Z/webos4/${f##*/}" || r=1; done; fi
  if [ -d "$V/dienst" ]; then cp -p "$V"/dienst/* "$S/$N/" || r=1; fi
  if [ -n "$filter" ]; then tausch "$V/hcifilter/hcifilter.so" "$Z/hcifilter/hcifilter.so" || r=1; fi
  sync; [ $r = 0 ] && rm -f "$B/unterbrochen"   # alle Dateien wieder alt
  # Zuletzt der Autostart: Solange die Marke liegt, muss der neue bleiben, er heilt auch webos4
  if [ $r = 0 ] && [ -e "$V/autostart" ]; then tausch "$V/autostart" "$I/siriremote" || r=1; fi
  if [ -n "$filter" ]; then filter_an || { echo "REST: Der alte Filter laeuft nicht, TV neu starten"; r=1; }; fi
  starte; antwortet "$(version "$V")" || { echo "REST: Der alte Daemon antwortet nicht, TV neu starten"; r=1; }
  [ $r = 0 ] && echo "Der alte Stand laeuft wieder"; echo "ENDE 1"; exit 1
}
trap 'zurueck abgebrochen' INT TERM; trap '' HUP

sync; : > "$B/unterbrochen"; sync   # ab hier ist der Stand gemischt, die Sicherung ist vollstaendig
echo "Daemon"
"$Z/daemon/run.sh" stop || zurueck "Der Daemon laesst sich nicht beenden"
rm -f "$Z/daemon/cechalten"   # laeuft es noch einen Moment, liesse es sich nicht ueberschreiben (Text file busy)
cp -R "$Q/daemon" "$Q/pairing" "$Z/" || zurueck "Kopieren"
if [ -d "$Z/webos4" ]; then for f in "$Q"/webos4/*; do tausch "$f" "$Z/webos4/${f##*/}" && chmod 755 "$Z/webos4/${f##*/}" || zurueck "Kopieren"; done; fi
for f in "$Q"/hcifilter/*.sh; do cp "$f" "$Z/hcifilter/" || zurueck "Kopieren"; done
chmod 755 "$Z/daemon/run.sh" "$Z/daemon/cechalten" "$Z"/hcifilter/*.sh
if ! cmp -s "$Q/hcifilter/hcifilter.so" "$Z/hcifilter/hcifilter.so"; then
  echo "Bluetooth-Filter (alle Fernbedienungen sind kurz weg)"; filter=1
  tausch "$Q/hcifilter/hcifilter.so" "$Z/hcifilter/hcifilter.so" || zurueck "Kopieren"
  filter_an || zurueck "Bluetooth startet mit dem neuen Filter nicht"
  rm -f "$Z/webos4/fehlstarts"   # sicherer Modus (webos4/start.sh) galt dem alten Filter
fi
# Vor dem Start: Der Daemon startet den Schlafdienst neu, sonst liefe dessen alter Stand weiter
if [ -d "$S/$N" ]; then cp "$Q/daemon/schlaf/service.js" "$Q/daemon/schlaf/package.json" "$Q/daemon/schlaf/services.json" "$S/$N/" || zurueck "Schlafdienst"; fi
starte; antwortet "$(version "$Q")" || zurueck "Der neue Daemon antwortet nicht"
sync; rm -f "$B/unterbrochen"; trap '' INT TERM   # das Neue laeuft, kein Rueckweg mehr

echo "Menue"   # ab hier laeuft das Neue; was jetzt misslingt, wird nur gemeldet
M=$W/media/developer/apps/usr/palm/applications/siriremote.menu
if [ -e "$M/appinfo.json" ]; then
  : > "$B/app.log"; luna-send -i luna://com.webos.appInstallService/dev/install "{\"id\":\"siriremote.menu\",\"ipkUrl\":\"$Q/menue.ipk\",\"subscribe\":true}" > "$B/app.log" 2>&1 & P=$!
  i=0; while [ $i -lt "${WARTE:-30}" ]; do sleep 1; i=$((i+1)); grep -qE '"installed"|failed|errorCode' "$B/app.log" && break; done; kill -9 $P 2>/dev/null
  grep -q '"installed"' "$B/app.log" || echo "Hinweis: Das Shortcuts-Menue ist noch auf dem alten Stand"
  # Der Daemon hat die Seite schon vorgeladen, vielleicht noch die alte: schliessen, das naechste Oeffnen laedt die neue
  luna-send -n 1 luna://com.webos.applicationManager/closeByAppId '{"id":"siriremote.menu"}' > /dev/null 2>&1
fi
cp "$Q/einrichtung/entfernen.sh" "$B/entfernen.sh"
# Umzug: Bis 1.0.1 hiess die App siriremote.proxy. Laeuft das Neue aus der neuen App, geht die alte. Der Schlafdienst heisst weiter so
# und koennte beim Loeschen der App mitgehen, darum danach nachsehen.
APPS=$W/media/developer/apps/usr/palm/applications; L=$W/var/luna-service2-dev
case $Q in */applications/io.github.chochb.remoteproxy/*)
  : > "$B/aus-app"; ALT=$APPS/siriremote.proxy
  if [ -e "$ALT" ]; then
    luna-send -i luna://com.webos.appInstallService/dev/remove '{"id":"siriremote.proxy","subscribe":true}' > "$B/app-weg.log" 2>&1 & P=$!
    i=0; while [ -e "$ALT" ] && [ $i -lt "${WARTE:-20}" ]; do sleep 1; i=$((i+1)); done; sleep 1; kill -9 $P 2>/dev/null
    [ -e "$ALT" ] && echo "Hinweis: Die alte App ist noch da, im Homebrew Channel deinstallieren"
    if [ ! -f "$S/$N/service.js" ] || [ ! -f "$L/services.d/$N.service" ] || [ ! -f "$L/roles.d/$N.json" ] || [ ! -f "$L/client-permissions.d/$N.json" ] || [ ! -f "$L/manifests.d/$N.json" ]; then
      echo "Schlafdienst"; s=$Q/daemon/schlaf
      mkdir -p "$S/$N" && cp "$s/service.js" "$s/package.json" "$s/services.json" "$S/$N/" && cp "$s/$N.service" "$L/services.d/$N.service" && cp "$s/$N.role.json" "$L/roles.d/$N.json" \
        && cp "$s/$N.client.json" "$L/client-permissions.d/$N.json" && cp "$s/$N.manifest.json" "$L/manifests.d/$N.json" && ls-control scan-services >/dev/null 2>&1 || echo "Hinweis: Der Schlafdienst fehlt, Einschalten aus dem Tiefschlaf geht nicht"
      "$Z/daemon/run.sh" restart 8>&-
    fi
  fi ;;
esac
if [ -n "$IPK" ]; then
  echo "App"; A=$APPS/io.github.chochb.remoteproxy/appinfo.json
  # Fehlt die App laenger, entfernt der Daemon alles (appweg.js). Das darf ein misslungener Tausch nicht ausloesen: Marke solange weg
  [ -e "$B/aus-app" ] && : > "$B/aus-app.wartet" && rm -f "$B/aus-app"
  : > "$B/app.log"; luna-send -i luna://com.webos.appInstallService/dev/install "{\"id\":\"io.github.chochb.remoteproxy\",\"ipkUrl\":\"$IPK\",\"subscribe\":true}" > "$B/app.log" 2>&1 & P=$!
  i=0; while [ $i -lt "${WARTE:-60}" ]; do sleep 1; i=$((i+1)); grep -qE '"installed"|failed|errorCode' "$B/app.log" && break; done; kill -9 $P 2>/dev/null
  if grep -q '"installed"' "$B/app.log" && [ -e "$A" ]; then [ -e "$B/aus-app.wartet" ] && mv "$B/aus-app.wartet" "$B/aus-app"
  else echo "Hinweis: Die App ist nicht erneuert, im Homebrew Channel nachholen"; fi
fi
echo "Fertig. Der vorige Stand liegt in siriremote-sicherung/vorher."
echo "ENDE 0"
