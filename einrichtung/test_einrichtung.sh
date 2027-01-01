#!/bin/sh
# Spielt installieren.sh und entfernen.sh am Mac gegen einen nachgestellten LG durch (Ordner als Wurzel, Attrappen fuer TV-Befehle).
# Prueft vor allem: Nach Fehlern und nach dem Entfernen ist der Baum genau wie vorher.
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-test.XXXXXX"); trap 'rm -rf "${T:?}"' EXIT
P=$T/paket; X=$T/bin; mkdir -p "$X"; sh tools/anderer_tv.sh packen "$P" || exit 1
NODE_ECHT=$(command -v node); export NODE_ECHT T
printf '#!/bin/sh\necho "$1" >> $T/run.log\n' > "$P/daemon/run.sh"
att() { cat > "$X/$1"; chmod +x "$X/$1"; }
att id <<'S'
#!/bin/sh
echo ${UID_TV:-0}
S
att uname <<'S'
#!/bin/sh
echo armv7l
S
att node <<'S'
#!/bin/sh
[ "$1" = -v ] && { echo ${NODEV:-v8.12.0}; exit; }
case "$*" in *require*http*) [ -z "$DAEMON_TOT" ]; exit ;; *unpair.js*) [ -z "$UNPAIR_FEHLER" ]; exit ;; esac
exec "$NODE_ECHT" "$@"
S
att pidof <<'S'
#!/bin/sh
[ -e $T/bt-tot ] || echo 77
S
att systemctl <<'S'
#!/bin/sh
E=$W/var/systemd/system/env/webos-bluetooth-service.env
[ "$1" = cat ] && { echo "EnvironmentFile=-/var/systemd/system/env/%p.env"; exit; }
[ "$1" = restart ] || exit 0
echo libc > $W/proc/77/maps; rm -f $T/bt-aus
if grep -q hcifilter.so $E 2>/dev/null; then
  [ "$FILTER" = ungeladen ] || echo hcifilter.so >> $W/proc/77/maps
  [ "$FILTER" = daneben ] || echo "open(/dev/stpbt) -> Proxy fd 9" >> $W/home/root/siriremote/hcifilter/hcifilter.log
  [ "$FILTER" = kaputt ] && : > $T/bt-aus
fi
exit 0
S
att luna-send <<'S'
#!/bin/sh
A=$W/media/developer/apps/usr/palm/applications/io.github.chochb.remoteproxy; case "$*" in *siriremote.menu*) A=${A%/*}/siriremote.menu ;; *siriremote.proxy*) A=${A%/*}/siriremote.proxy ;; esac
case "$*" in
  *getSystemInfo*) echo '{"modelName":"TEST","sdkVersion":"5.6.0","firmwareVersion":"1","boardType":"X"}' ;;
  *getStatus*) [ -e $T/bt-aus ] && echo '{"powered":false}' || echo '{"powered":true}' ;;
  *dev/install*) [ -n "$APP_FEHLER" ] && { echo '{"errorCode":-1,"state":"failed"}'; exit; }; case "$A$MENUE_FEHLER" in *menu1) echo '{"errorCode":-1}'; exit ;; esac; mkdir -p $A; echo '{}' > $A/appinfo.json; echo '{"state":"installed"}' ;;
  *dev/remove*) rm -f $A/appinfo.json; rmdir $A; [ -z "$DIENST_MIT" ] || rm -r $W/media/developer/apps/usr/palm/services/siriremote.proxy.service $W/var/luna-service2-dev/*/siriremote.proxy.service* ;;
  *com.webos.applicationManager/closeByAppId*siriremote.menu*) echo zu >> $T/menue.log ;;
  *setSystemSettings*) echo "$*" >> $T/lg.log; echo '{"returnValue": true}' ;;
esac
S
for b in ls-control flock setsid run-parts; do printf '#!/bin/sh\nexit 0\n' | att $b; done
printf '#!/bin/sh\nexec /bin/sleep 0.3\n' | att sleep
PATH=$X:$PATH; export PATH WARTE=3 PAUSE=0 PROBE=/usr/bin/true
neu() { # frischer TV
  n=$((${n:-0}+1)); W=$T/tv$n; export W; rm -f "$T"/bt-* "$T"/*.log
  mkdir -p "$W/etc" "$W/dev" "$W/proc/77" "$W/lib/firmware" "$W/sys/module/btmtk_usb" "$W/tmp" "$W/home/root" "$W/var/systemd/system" "$W/var/lib/webosbrew" \
    "$W/media/developer/apps/usr/palm/applications" "$W/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service"
  for d in services.d roles.d client-permissions.d manifests.d; do mkdir -p "$W/var/luna-service2-dev/$d"; done
  echo "Rockhopper release 5.6.0-1 (test)" > "$W/etc/starfish-release"; : > "$W/dev/stpbt"; : > "$W/lib/firmware/woble_setting_7668.bin"; echo libc > "$W/proc/77/maps"; mkdir -p "$W/mnt/lg/cmn_data/btsvc/bluedroid-mtk/rec/bluedroid"; : > "$W/mnt/lg/cmn_data/btsvc/bluedroid-mtk/rec/bluedroid/bt_config.conf"
  : > "$W/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/run-js-service"
  "$NODE_ECHT" -e 'var b=Buffer.alloc(52);b[4]=1;b.writeUInt16LE(40,18);b.writeUInt32LE(0x5000200,36);require("fs").writeFileSync(process.argv[1],b)' "$W/proc/77/exe"
}
baum() { (cd "$W" && find . ! -path './var/systemd/system/env' | sort; find . -type f -exec cksum {} + | sort); }
inst() { sh "$P/einrichtung/installieren.sh" "$@" > "$T/aus.txt" 2>&1; }
weg() { sh "$W/home/root/siriremote-sicherung/entfernen.sh" > "$T/aus.txt" 2>&1; }
f=0; soll() { if eval "$2"; then echo "ok  $1"; else echo "NEIN $1"; sed 's/^/      /' "$T/aus.txt"; f=1; fi; }
gleich() { [ "$(baum)" = "$v" ]; }

neu; v=$(baum); sh "$P/einrichtung/pruefen.sh" > "$T/aus.txt" 2>&1; c=$?; soll "Pruefung: PASST, veraendert nichts" '[ $c = 0 ] && gleich'
inst; soll "Installation" 'grep -q "^ENDE 0" $T/aus.txt && [ -x $W/var/lib/webosbrew/init.d/siriremote ] && [ -e $W/home/root/siriremote/hcifilter/peers ] && [ ! -s $W/home/root/siriremote/hcifilter/peers ] && grep -q "^start" $T/run.log'
soll "Filter ohne fremde Remote-Adresse" 'grep -q "^HCIFILTER_PEERS=$" $W/var/systemd/system/env/webos-bluetooth-service.env'
soll "Beide Apps installiert" '[ -e $W/media/developer/apps/usr/palm/applications/siriremote.menu/appinfo.json ] && [ -e $W/media/developer/apps/usr/palm/applications/io.github.chochb.remoteproxy/appinfo.json ]'
i1=$(baum); inst; soll "Zweite Installation wird abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt && [ "$(baum)" = "$i1" ]'
echo '[{"key":"simplinkEnable","value":"off"},{"key":"bleAdvertisingOnOff","value":"off"}]' > "$W/home/root/siriremote/daemon/lg-werte-vorher.json"
echo "02:00:00:00:00:01/1" > "$W/home/root/siriremote/hcifilter/peers"
weg; soll "Entfernen: Baum wie vorher, Remote entkoppelt, LG-Werte zurueck" 'grep -q "^ENDE 0" $T/aus.txt && grep -q entkoppelt $T/aus.txt && [ $(grep -c . $T/lg.log) = 2 ] && gleich'

neu; mkdir -p "$W/var/systemd/system/env" "$W/var/lib/webosbrew/init.d"; echo "FOO=1" > "$W/var/systemd/system/env/webos-bluetooth-service.env"; echo x > "$W/var/lib/webosbrew/init.d/andere"; v=$(baum)
inst; soll "Vorhandene Env-Zeile bleibt" 'grep -q "^FOO=1" $W/var/systemd/system/env/webos-bluetooth-service.env'; weg; soll "Entfernen laesst Fremdes stehen" 'grep -q "^ENDE 0" $T/aus.txt && gleich'
inst; echo "02:00:00:00:00:01" > "$W/home/root/siriremote/hcifilter/peers"; UNPAIR_FEHLER=1 weg; soll "Entkoppeln misslingt: wird gemeldet" 'grep -q "^ENDE 1" $T/aus.txt && grep -q "^REST: Eine Siri" $T/aus.txt'

for k in FILTER=kaputt FILTER=ungeladen FILTER=daneben DAEMON_TOT=1 APP_FEHLER=1; do neu; v=$(baum); (export "$k"; inst); soll "Rueckbau bei $k" 'grep -q "^FEHLER" $T/aus.txt && grep -q "^ENDE 1" $T/aus.txt && gleich'; done
neu; rm "$W/dev/stpbt"; mkdir -p "$W/sys/class/bluetooth/hci0"; v=$(baum); inst; soll "HCI-Weg mit fremdem Treiber: abgelehnt" 'grep -q UNGEPRUEFT $T/aus.txt && gleich'
inst --ungeprueft; soll "C5-Weg: installiert, Wecken aus" 'grep -q "^ENDE 0" $T/aus.txt && [ -e $W/home/root/siriremote/daemon/weckfilter-aus ]'; weg; soll "C5-Weg: entfernt" 'grep -q "^ENDE 0" $T/aus.txt && gleich'
neu; rm "$W/dev/stpbt"; mkdir -p "$W/sys/class/bluetooth/hci0"; mv "$W/sys/module/btmtk_usb" "$W/sys/module/btmt7921_usb"; echo "Rockhopper release 10.3.1-3006 (test)" > "$W/etc/starfish-release"; v=$(baum); sh "$P/einrichtung/pruefen.sh" > "$T/aus.txt" 2>&1; c=$?; soll "OLED C5: PASST ohne Warnung" '[ $c = 0 ] && gleich'
neu; rm "$W/dev/stpbt"; v=$(baum); inst --ungeprueft; soll "Kein MediaTek: abgelehnt, nichts veraendert" 'grep -q "PASST NICHT" $T/aus.txt && gleich'
neu; echo "Rockhopper release 6.3.0-1 (test)" > "$W/etc/starfish-release"; v=$(baum); inst; soll "Andere webOS-Version: abgelehnt" 'grep -q UNGEPRUEFT $T/aus.txt && gleich'; inst --ungeprueft; soll "Andere webOS-Version mit --ungeprueft" 'grep -q "^ENDE 0" $T/aus.txt'
neu; v=$(baum); MENUE_FEHLER=1; export MENUE_FEHLER; inst; unset MENUE_FEHLER; soll "Ohne eigenes Menue: Installation laeuft durch" 'grep -q "^Hinweis" $T/aus.txt && grep -q "^ENDE 0" $T/aus.txt'; weg; soll "Ohne eigenes Menue: entfernt" 'grep -q "^ENDE 0" $T/aus.txt && gleich'
neu; v=$(baum); UID_TV=5 inst --ungeprueft; soll "Ohne Root: abgelehnt" 'grep -q "PASST NICHT" $T/aus.txt && gleich'

unset UID_TV
# Aus der App heraus (Homebrew Channel): Die App ist schon da und bleibt
APPD=media/developer/apps/usr/palm/applications/io.github.chochb.remoteproxy
neu; mkdir -p "$W/$APPD"; echo '{}' > "$W/$APPD/appinfo.json"; v=$(baum); inst; soll "App schon da, ohne --aus-app: abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt && gleich'
inst --aus-app; soll "Aus der App: installiert, Autostart da" 'grep -q "^ENDE 0" $T/aus.txt && [ -x $W/var/lib/webosbrew/init.d/siriremote ]'
weg; soll "Aus der App: entfernt, App bleibt" 'grep -q "^ENDE 0" $T/aus.txt && [ -e $W/$APPD/appinfo.json ] && gleich'
FILTER=kaputt; export FILTER; inst --aus-app; unset FILTER; soll "Aus der App: Rueckbau laesst die App stehen" 'grep -q "^FEHLER" $T/aus.txt && gleich'
neu; v=$(baum); inst --aus-app; soll "--aus-app ohne App: abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt && gleich'

# Aktualisieren
akt() { sh "$P/einrichtung/aktualisieren.sh" > "$T/aus.txt" 2>&1; }
neu; v=$(baum); akt; soll "Aktualisieren ohne Installation: abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt && gleich'
inst; Z=$W/home/root/siriremote; echo '{"a":1}' > "$Z/daemon/einstellungen.json"; echo "02:00:00:00:00:01" > "$Z/hcifilter/peers"; : > "$T/bt.log"
echo "// alt" >> "$Z/daemon/server.js"; akt; soll "Aktualisieren: neuer Daemon, Einstellungen und Remotes bleiben, Bluetooth unberuehrt" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/daemon/server.js $Z/daemon/server.js && [ -s $Z/daemon/einstellungen.json ] && [ -s $Z/hcifilter/peers ] && ! grep -q "^Bluetooth-Filter" $T/aus.txt'
echo alt > "$Z/hcifilter/hcifilter.so"; akt; soll "Aktualisieren: geaenderter Filter wird getauscht" 'grep -q "^ENDE 0" $T/aus.txt && grep -q "^Bluetooth-Filter" $T/aus.txt && cmp -s $P/hcifilter/hcifilter.so $Z/hcifilter/hcifilter.so'
echo alt > "$Z/hcifilter/hcifilter.so"; echo "// alt" >> "$Z/daemon/server.js"; FILTER=kaputt; export FILTER; akt; unset FILTER; soll "Neuer Filter laeuft nicht: alter Stand zurueck" 'grep -q "^FEHLER" $T/aus.txt && grep -q "^ENDE 1" $T/aus.txt && [ "$(cat $Z/hcifilter/hcifilter.so)" = alt ] && tail -1 $Z/daemon/server.js | grep -q alt && [ -s $Z/daemon/einstellungen.json ]'
DAEMON_TOT=1; export DAEMON_TOT; akt; unset DAEMON_TOT; soll "Neuer Daemon antwortet nicht: alter Stand zurueck" 'grep -q "^FEHLER" $T/aus.txt && tail -1 $Z/daemon/server.js | grep -q alt'
rm -f "$T/menue.log"; akt; soll "Aktualisieren: alte Menueseite wird geschlossen" 'grep -q "^ENDE 0" $T/aus.txt && [ -s $T/menue.log ]'
# Schreibschutz wie bei einem Programm, das noch laeuft
echo alt > "$Z/daemon/cechalten"; chmod 555 "$Z/daemon/cechalten"; akt; soll "Aktualisieren: laufendes cechalten wird ersetzt" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/daemon/cechalten $Z/daemon/cechalten && [ -x $Z/daemon/cechalten ]'
rm -f "$Z/daemon/cechalten"; echo alt > "$Z/daemon/cechalten"; chmod 555 "$Z/daemon/cechalten"; DAEMON_TOT=1; export DAEMON_TOT; akt; unset DAEMON_TOT; soll "Rueckweg: altes cechalten zurueck" 'grep -q "^FEHLER" $T/aus.txt && [ "$(cat $Z/daemon/cechalten)" = alt ] && [ -x $Z/daemon/cechalten ]'
SD=$W/media/developer/apps/usr/palm/services/siriremote.proxy.service/service.js
echo "// alt" >> "$SD"; akt; soll "Aktualisieren: Schlafdienst neu" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/daemon/schlaf/service.js $SD' 
echo "// alt" >> "$SD"; DAEMON_TOT=1; export DAEMON_TOT; akt; unset DAEMON_TOT; soll "Rueckweg: alter Schlafdienst zurueck" 'grep -q "^FEHLER" $T/aus.txt && tail -1 $SD | grep -q alt' 

# Aus Home Assistant (--app): auch die App; faellt sie dabei weg, darf der Daemon nicht alles entfernen
aktapp() { sh "$P/einrichtung/aktualisieren.sh" --app "$P/app.ipk" > "$T/aus.txt" 2>&1; }
AW=$W/media/developer/apps/usr/palm/applications/io.github.chochb.remoteproxy; BS=$W/home/root/siriremote-sicherung; : > "$BS/aus-app"; rm "$AW/appinfo.json"
aktapp; soll "Mit --app: App erneuert, Marke bleibt" 'grep -q "^ENDE 0" $T/aus.txt && [ -e $AW/appinfo.json ] && [ -e $BS/aus-app ] && [ ! -e $BS/aus-app.wartet ] && [ ! -e $BS/unterbrochen ]'
APP_FEHLER=1; export APP_FEHLER; aktapp; unset APP_FEHLER; soll "Mit --app: Tausch der App misslingt, Daemon neu, nichts wird entfernt" 'grep -q "^Hinweis: Die App" $T/aus.txt && grep -q "^ENDE 0" $T/aus.txt && [ ! -e $BS/aus-app ] && [ -e $BS/aus-app.wartet ]'
rm "$BS/aus-app.wartet"
printf '#!/bin/sh\nexit 1\n' | att flock; u=$(baum); akt; soll "Zweites Update zugleich: abgelehnt" 'grep -q "^Abbruch: Es laeuft schon" $T/aus.txt && [ "$(baum)" = "$u" ]'; printf '#!/bin/sh\nexit 0\n' | att flock
# Strom weg mitten im Update: Autostart holt das Alte zurueck
akt; echo '{"b":2}' > "$BS/vorher/daemon/einstellungen.json"; echo "// alt" >> "$BS/vorher/daemon/server.js"; echo altfilter > "$BS/vorher/hcifilter/hcifilter.so"; : > "$BS/unterbrochen"; rm "$Z/daemon/run.sh" "$Z/daemon/remote.js"
akt; soll "Nach Abbruch ohne Neustart: abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt'
sh "$W/var/lib/webosbrew/init.d/siriremote"; /bin/sleep 1.5; soll "Strom weg im Update: Autostart stellt den alten Stand her" '[ ! -e $BS/unterbrochen ] && [ -x $Z/daemon/run.sh ] && [ -e $Z/daemon/remote.js ] && tail -1 $Z/daemon/server.js | grep -q alt && [ "$(cat $Z/hcifilter/hcifilter.so)" = altfilter ] && grep -q b $Z/daemon/einstellungen.json && tail -1 $T/run.log | grep -q start'
akt; soll "Danach laesst es sich wieder aktualisieren" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/daemon/server.js $Z/daemon/server.js'

# Der Autostart gehoert zur Sicherung
IS=$W/var/lib/webosbrew/init.d/siriremote; rm -rf "$BS/vorher"; echo "# alt" >> "$IS"; DAEMON_TOT=1; export DAEMON_TOT; akt; unset DAEMON_TOT
soll "Rueckweg holt auch den Autostart zurueck" 'grep -q "^FEHLER" $T/aus.txt && tail -1 $IS | grep -q alt && [ -x $IS ] && [ ! -e $BS/unterbrochen ]'
akt; soll "Danach wieder der neue Autostart" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/init.d/siriremote $IS'

# webOS 4: Ordner webos4 und Autostart gehoeren zur Sicherung
NODE4=$X/node; export NODE4; mkdir "$Z/webos4"; cp "$P"/webos4/* "$Z/webos4/"; chmod 755 "$Z"/webos4/*; IS=$W/var/lib/webosbrew/init.d/siriremote; rm -rf "$BS/vorher"
altvier() { echo "# alt" >> "$Z/webos4/systemctl"; echo "# alt" >> "$Z/webos4/start.sh"; echo "# alt" >> "$IS"; }
altvier; akt; soll "webOS 4: Aktualisieren erneuert webos4 und Autostart" 'grep -q "^ENDE 0" $T/aus.txt && cmp -s $P/webos4/start.sh $Z/webos4/start.sh && [ -x $Z/webos4/systemctl ] && cmp -s $P/init.d/siriremote $IS'
altvier; DAEMON_TOT=1; export DAEMON_TOT; akt; unset DAEMON_TOT; soll "webOS 4: Rueckweg holt webos4 und Autostart zurueck" 'grep -q "^FEHLER" $T/aus.txt && tail -1 $Z/webos4/systemctl | grep -q alt && tail -1 $Z/webos4/start.sh | grep -q alt && [ -x $Z/webos4/start.sh ] && tail -1 $IS | grep -q alt && [ -x $IS ] && [ ! -e $BS/unterbrochen ]'
akt; printf '#!/bin/sh\necho vier >> $T/vier.log\n' > "$BS/vorher/webos4/start.sh"; chmod 755 "$BS/vorher/webos4/start.sh"; : > "$BS/unterbrochen"; rm "$Z/webos4/node"; printf '#!/bin/sh\nexec "$@"\n' | att setsid
sh "$IS"; /bin/sleep 1.5; soll "webOS 4: Strom weg im Update, Autostart holt auch webos4 zurueck und startet damit" '[ ! -e $BS/unterbrochen ] && [ -x $Z/webos4/node ] && [ -s $T/vier.log ]'
printf '#!/bin/sh\nexit 0\n' | att setsid; unset NODE4

unset UNPAIR_FEHLER   # "VAR=1 funktion" bleibt in sh sonst gesetzt
# Umzug von der alten App-Kennung (bis 1.0.1): neue App ist daneben installiert und aktualisiert
AP=media/developer/apps/usr/palm/applications; NEU=$AP/io.github.chochb.remoteproxy; ALT=$AP/siriremote.proxy; DS=media/developer/apps/usr/palm/services/siriremote.proxy.service
umzug() { neu; v0=$(baum); mkdir -p "$W/$NEU"; echo '{}' > "$W/$NEU/appinfo.json"; inst --aus-app; mkdir -p "$W/$ALT"; echo '{}' > "$W/$ALT/appinfo.json"; Z=$W/home/root/siriremote; echo '{"a":1}' > "$Z/daemon/einstellungen.json"; echo "02:00:00:00:00:01" > "$Z/hcifilter/peers"; cp -R "$P" "$W/$NEU/paket"; }
aktneu() { sh "$W/$NEU/paket/einrichtung/aktualisieren.sh" > "$T/aus.txt" 2>&1; }
umzug; rm "$W/home/root/siriremote-sicherung/aus-app"; aktneu; soll "Umzug: alte App weg, Kopplungen und Einstellungen bleiben, Dienst da" 'grep -q "^ENDE 0" $T/aus.txt && [ ! -e $W/$ALT ] && [ -e $W/$NEU/appinfo.json ] && [ -s $Z/hcifilter/peers ] && [ -s $Z/daemon/einstellungen.json ] && [ -e $W/$DS/service.js ] && [ -e $W/home/root/siriremote-sicherung/aus-app ]'
umzug; DIENST_MIT=1; export DIENST_MIT; aktneu; unset DIENST_MIT; soll "Umzug: mitgeloeschter Schlafdienst kommt wieder" 'grep -q "^ENDE 0" $T/aus.txt && [ -e $W/$DS/service.js ] && [ $(ls $W/var/luna-service2-dev/*/siriremote.proxy.service* | wc -l) = 4 ] && tail -1 $T/run.log | grep -q restart'
umzug; DAEMON_TOT=1; export DAEMON_TOT; aktneu; unset DAEMON_TOT; soll "Umzug misslingt: alte App bleibt" 'grep -q "^FEHLER" $T/aus.txt && [ -e $W/$ALT/appinfo.json ]'
umzug; rm -r "$W/$ALT" "$W/$NEU"; weg; soll "App im Homebrew Channel geloescht: Entfernen raeumt alles weg" 'grep -q "^ENDE 0" $T/aus.txt && [ "$(baum)" = "$v0" ]'
neu; mkdir -p "$W/$ALT" "$W/$NEU"; echo '{}' > "$W/$ALT/appinfo.json"; echo '{}' > "$W/$NEU/appinfo.json"; v=$(baum); inst --aus-app; soll "Neu einrichten neben der alten App: abgelehnt" 'grep -q "^ENDE 1" $T/aus.txt && gleich'

[ $f = 0 ] && echo "ALLE OK"; exit $f
