#!/bin/sh
# Richtet RemoteProxy ein. Liegt mit allen Dateien in einem Ordner auf dem TV (tools/anderer_tv.sh installieren <TV-IP>).
# Erst pruefen.sh, dann Sicherung; geht danach etwas schief, stellt entfernen.sh den alten Zustand her. Siri Remotes koppelt erst die App.
# Aufruf: installieren.sh [--ungeprueft] [--aus-app]   (--ungeprueft: auch bei Ergebnis UNGEPRUEFT)
# --aus-app: aus der schon installierten App heraus (Homebrew Channel), die App selbst bleibt dann unberuehrt, auch beim Entfernen
UNGEPRUEFT=; AUSAPP=; for o; do case $o in --ungeprueft) UNGEPRUEFT=1 ;; --aus-app) AUSAPP=1 ;; esac; done
W=${W:-}; PATH=$PATH:/usr/sbin:/sbin; export PATH
Q=$(cd "$(dirname "$0")/.." && pwd); Z=$W/home/root/siriremote; B=$W/home/root/siriremote-sicherung
ENV=$W/var/systemd/system/env/webos-bluetooth-service.env; N=siriremote.proxy.service
S=$W/media/developer/apps/usr/palm/services; L=$W/var/luna-service2-dev; I=$W/var/lib/webosbrew/init.d
A=$W/media/developer/apps/usr/palm/applications/io.github.chochb.remoteproxy/appinfo.json; AM=$W/media/developer/apps/usr/palm/applications/siriremote.menu/appinfo.json
URL=${URL:-http://127.0.0.1:8765/api/status}
nichts() { echo "Abbruch: $*. Nichts veraendert"; echo "ENDE 1"; exit 1; }
[ -e "$Z" ] || [ -e "$B" ] && nichts "Es gibt schon eine Installation oder Sicherung, erst entfernen"
ALT=$W/media/developer/apps/usr/palm/applications/siriremote.proxy   # Kennung bis 1.0.1
[ -e "$ALT" ] && nichts "Die alte App RemoteProxy ist noch da, erst im Homebrew Channel deinstallieren"
[ -n "$AUSAPP" ] && [ ! -e "$A" ] && nichts "Die App fehlt"
{ [ -z "$AUSAPP" ] && [ -e "$A" ]; } || [ -e "$AM" ] || [ -e "$S/$N" ] && nichts "App oder Schlafdienst ist schon da, aber nicht von diesem Skript"
sh "$Q/einrichtung/pruefen.sh"; c=$?
[ $c = 0 ] || { [ $c = 1 ] && [ -n "$UNGEPRUEFT" ]; } || nichts "Das Geraet passt nicht oder ist ungeprueft"
# Laesst sich der Filter hier ueberhaupt laden? An einem harmlosen Programm versuchen
m=$(LD_PRELOAD=$Q/hcifilter/hcifilter.so ${PROBE:-/bin/true} 2>&1) && [ -z "$m" ] || nichts "Der Filter laesst sich nicht laden: $m"
WEBOS4=; grep -q "release 4\." $W/etc/starfish-release 2>/dev/null && [ -d "$Q/webos4" ] && WEBOS4=1
[ -n "$WEBOS4" ] && PATH=$Q/webos4:$PATH
mkdir -p "$B" && cp "$Q/einrichtung/entfernen.sh" "$B/" || nichts "Sicherung nicht moeglich"
if [ -e "$ENV" ]; then cp "$ENV" "$B/env" || nichts "Sicherung nicht moeglich"; else : > "$B/env.fehlte"; fi
[ -d "$I" ] || : > "$B/initd.fehlte"
[ -z "$AUSAPP" ] || : > "$B/aus-app"

zurueck() { trap '' INT TERM HUP; echo "FEHLER: $*"; echo "Alter Zustand wird wiederhergestellt"; sh "$B/entfernen.sh" | sed 's/^ENDE.*//'; echo "ENDE 1"; exit 1; }
trap 'zurueck abgebrochen' INT TERM; trap '' HUP

echo "Dateien"
mkdir -p "$Z" && cp -R "$Q/daemon" "$Q/hcifilter" "$Q/pairing" "$Z/" || zurueck "Kopieren"
if [ -n "$WEBOS4" ]; then cp -R "$Q/webos4" "$Z/" && chmod 755 "$Z"/webos4/* || zurueck "Kopieren"; PATH=$Z/webos4:$PATH; fi
chmod 755 "$Z/daemon/run.sh" "$Z/daemon/cechalten" "$Z"/hcifilter/*.sh
# Weg wie am C5: Wecken per Siri Remote ist dort ungeprueft und bleibt vorerst aus. Einschalten: diese Datei loeschen
[ -e "$W/dev/stpbt" ] || : > "$Z/daemon/weckfilter-aus"
: > "$Z/hcifilter/peers"   # noch keine Siri Remote; ohne die Datei gaelte eine Vorgabe im Filter

echo "Bluetooth-Filter (alle Fernbedienungen sind kurz weg)"
ENV=$ENV D=$Z/hcifilter sh "$Z/hcifilter/hcifilter_on.sh" > "$B/filter.log" 2>&1
grep -q '^OK' "$B/filter.log" || zurueck "Bluetooth startet mit dem Filter nicht"
p=$(pidof webos-bluetooth-service | cut -d' ' -f1)
grep -q hcifilter "$W/proc/$p/maps" 2>/dev/null || zurueck "Der Bluetooth-Dienst laedt den Filter nicht"
grep -q -e '-> Proxy' "$Z/hcifilter/hcifilter.log" 2>/dev/null || zurueck "Der Filter greift nicht, der Dienst oeffnet Bluetooth anders"

echo "Schlafdienst"
mkdir -p "$S/$N" && cp "$Q/daemon/schlaf/service.js" "$Q/daemon/schlaf/package.json" "$Q/daemon/schlaf/services.json" "$S/$N/" || zurueck "Schlafdienst"
cp "$Q/daemon/schlaf/$N.service" "$L/services.d/$N.service" && cp "$Q/daemon/schlaf/$N.role.json" "$L/roles.d/$N.json" \
  && cp "$Q/daemon/schlaf/$N.client.json" "$L/client-permissions.d/$N.json" && cp "$Q/daemon/schlaf/$N.manifest.json" "$L/manifests.d/$N.json" || zurueck "Schlafdienst anmelden"
ls-control scan-services >/dev/null 2>&1 || zurueck "Schlafdienst anmelden"

echo "Daemon"
"$Z/daemon/run.sh" start
i=0; until node -e 'require("http").get(process.argv[1],function(r){r.resume();process.exit(r.statusCode===200?0:1)}).on("error",function(){process.exit(1)})' "$URL"; do
  i=$((i+1)); [ $i -ge "${WARTE:-20}" ] && zurueck "Der Daemon antwortet nicht: $(tail -3 "$Z/daemon/daemon.log" 2>/dev/null)"; sleep 1
done

echo "App"
app() { # ID, Paket, appinfo.json
  luna-send -i luna://com.webos.appInstallService/dev/install "{\"id\":\"$1\",\"ipkUrl\":\"$2\",\"subscribe\":true}" > "$B/app.log" 2>&1 & P=$!
  i=0; while [ $i -lt "${WARTE:-30}" ]; do sleep 1; i=$((i+1)); [ -e "$3" ] && grep -q '"installed"' "$B/app.log" && break; grep -qE 'failed|errorCode' "$B/app.log" && break; done
  kill -9 $P 2>/dev/null; [ -e "$3" ]
}
[ -n "$WEBOS4" ] || app siriremote.menu "$Q/menue.ipk" "$AM" || echo "Hinweis: Das eigene Shortcuts-Menue fehlt, es gilt der Dialog des LG"
[ -n "$AUSAPP" ] || app io.github.chochb.remoteproxy "$Q/app.ipk" "$A"
[ -e "$A" ] || zurueck "App nicht installiert: $(tail -c 300 "$B/app.log")"
[ -f "$S/$N/service.js" ] && [ -f "$L/services.d/$N.service" ] || zurueck "Der Schlafdienst hat die App-Installation nicht ueberstanden"

echo "Autostart"   # zuletzt: Bis hierher startet nach einem Stromausfall kein Daemon
mkdir -p "$I" && cp "$Q/init.d/siriremote" "$I/siriremote" && chmod 755 "$I/siriremote" || zurueck "Autostart"
trap - INT TERM
echo "Fertig. Jetzt Magic Remote pruefen, dann in der App RemoteProxy die Remote koppeln."
echo "ENDE 0"
