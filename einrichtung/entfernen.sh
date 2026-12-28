#!/bin/sh
# Vollstaendiger Rueckweg: Siri Remotes entkoppeln, Einstellungen, Filter, Dienste, Autostart, App und Dateien weg.
# Laeuft auch nach einer halben Installation. Liegt auf dem TV in /home/root/siriremote-sicherung.
# W: Wurzel fuer Tests, auf dem TV leer. Geloescht werden nur die hier ausgeschriebenen Pfade.
set -u
W=${W:-}; PATH=$PATH:/usr/sbin:/sbin; export PATH
Z=$W/home/root/siriremote; [ -d "$Z/webos4" ] && PATH=$Z/webos4:$PATH; B=$W/home/root/siriremote-sicherung
ENV=$W/var/systemd/system/env/webos-bluetooth-service.env
L=$W/var/luna-service2-dev; I=$W/var/lib/webosbrew/init.d
DIENST=$W/media/developer/apps/usr/palm/services/siriremote.proxy.service
APPS=$W/media/developer/apps/usr/palm/applications
[ -d "$B" ] || { echo "Abbruch: keine Sicherung, diese Installation stammt nicht von installieren.sh"; echo "ENDE 1"; exit 1; }
trap '' INT TERM HUP; rest=0
bt() { pidof webos-bluetooth-service | cut -d' ' -f1; }
rm -f "$I/siriremote"   # zuerst: nach einem Stromausfall startet nichts mehr
[ -x "$Z/daemon/run.sh" ] && "$Z/daemon/run.sh" stop
# LG-Einstellungen, die die App umgestellt hat
if [ -s "$Z/daemon/lg-werte-vorher.json" ]; then
  node -e 'var c={simplinkEnable:"other",simplinkAutoPowerOn:"other",bleAdvertisingOnOff:"network",alwaysOn:"general"};JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).forEach(function(s){if(c[s.key]&&/^\w+$/.test(s.value)){var o={category:c[s.key],settings:{}};o.settings[s.key]=s.value;console.log(JSON.stringify(o))}})' "$Z/daemon/lg-werte-vorher.json" > "$B/lg.txt"
  while read -r o; do
    if luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "$o" </dev/null | grep -q '"returnValue" *: *true'; then echo "LG-Einstellung zurueck: $o"
    else echo "REST: LG-Einstellung nicht zurueckgesetzt: $o"; rest=1; fi
  done < "$B/lg.txt"
fi
# Gekoppelte Siri Remotes am LG vergessen lassen (Bluetooth startet dabei mehrmals neu)
for a in $(sed 's,/.*,,' "$Z/hcifilter/peers" 2>/dev/null); do
  if D=$Z/hcifilter ENV=$ENV sh "$Z/hcifilter/unpair_flow.sh" "$a" > "$B/entkoppeln.log" 2>&1; then echo "Siri Remote entkoppelt"
  else echo "REST: Eine Siri Remote ist am LG noch gekoppelt, dort unter Bluetooth entfernen"; rest=1; fi
done
# Filter: Env-Datei genau wie vorher
if [ -e "$B/env" ]; then cp "$B/env" "$ENV"; elif [ -e "$B/env.fehlte" ]; then rm -f "$ENV"; fi
p=$(bt)
if [ -z "$p" ] || grep -q hcifilter "$W/proc/$p/maps" 2>/dev/null || [ -e "$Z/hcifilter/hcifilter.log" ]; then systemctl restart webos-bluetooth-service; sleep "${PAUSE:-10}"; fi
p=$(bt)
if [ -z "$p" ]; then echo "REST: Der Bluetooth-Dienst laeuft nicht, TV neu starten"; rest=1
elif grep -q hcifilter "$W/proc/$p/maps" 2>/dev/null; then echo "REST: Der Filter ist noch geladen, TV neu starten"; rest=1; fi
# Schlafdienst
rm -f "$DIENST/service.js" "$DIENST/package.json" "$DIENST/services.json"; [ -d "$DIENST" ] && rmdir "$DIENST"
rm -f "$L/services.d/siriremote.proxy.service.service" "$L/roles.d/siriremote.proxy.service.json" "$L/client-permissions.d/siriremote.proxy.service.json" "$L/manifests.d/siriremote.proxy.service.json"
ls-control scan-services >/dev/null 2>&1
# App
for a in siriremote.menu siriremote.proxy io.github.chochb.remoteproxy; do   # siriremote.proxy: Kennung bis 1.0.1
  A=$APPS/$a; [ -e "$A" ] || continue
  [ $a != siriremote.menu ] && [ -e "$B/aus-app" ] && { echo "Die App selbst jetzt im Homebrew Channel deinstallieren"; continue; }
  luna-send -i luna://com.webos.appInstallService/dev/remove "{\"id\":\"$a\",\"subscribe\":true}" > "$B/app-weg.log" 2>&1 & P=$!
  i=0; while [ -e "$A" ] && [ $i -lt "${WARTE:-20}" ]; do sleep 1; i=$((i+1)); done; sleep 1; kill -9 $P 2>/dev/null
  [ -e "$A" ] && { echo "REST: Die App $a ist noch da, im Homebrew Channel deinstallieren"; rest=1; }
done
[ -e "$B/initd.fehlte" ] && rmdir "$I" 2>/dev/null
rm -rf "${W}/home/root/siriremote"
rm -f "$W/tmp/siriremote.lock" "$W/tmp/siriremote.pid" "$W/tmp/siriremote-halten" "$W/tmp/hcifilter.sock"
for f in "$Z" "$DIENST" "$L/services.d/siriremote.proxy.service.service" "$I/siriremote"; do [ -e "$f" ] && { echo "REST: $f"; rest=1; }; done
if [ $rest = 0 ]; then rm -rf "${W}/home/root/siriremote-sicherung"; echo "Entfernt, alles wie vorher"; echo "ENDE 0"
else echo "Entfernt bis auf die Reste oben, die Sicherung bleibt"; echo "ENDE 1"; exit 1; fi
