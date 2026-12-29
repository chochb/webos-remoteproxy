#!/bin/sh
# Weitere Siri Remote koppeln: Dienst mit Filter ohne Adressaufloesung, koppeln, dann mit Aufloesung neu starten.
# Schon bekannte Remotes (Datei peers) bleiben gekoppelt und werden beim Suchen uebergangen.
# Nur mit jemandem am TV: Der Bluetooth-Dienst startet zweimal neu, alle Fernbedienungen sind kurz weg.
D=${D:-/home/root/siriremote/hcifilter}
ENV=${ENV:-/var/systemd/system/env/webos-bluetooth-service.env}
NEU=${NEU:-/tmp/siriremote-neu}; MAX=3   # MAX wie in woble.js und hcifilter.c
# Waechter: Ohne Adressaufloesung (HCIFILTER_NORPA=1) verbindet sich die Alu nicht. Ein eigener Prozess sorgt darum dafuer, dass
# der Normalzustand immer zurueckkommt: Suche hoechstens KOPPELZEIT s, alles zusammen hoechstens GESAMTZEIT s, auch wenn etwas haengt
# oder dieses Skript hart beendet wird. Nach einem Stromausfall holt der Daemon das beim Start nach: pair_flow.sh aufraeumen
MARKE=${MARKE:-/tmp/siriremote-kopplung}; KOPPELZEIT=${KOPPELZEIT:-140}; GESAMTZEIT=${GESAMTZEIT:-320}
uhr() { if [ -r /proc/uptime ]; then cut -d. -f1 /proc/uptime; else date +%s; fi; }
lebt() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null; }
kinder() {
  if [ -r /proc/self/stat ]; then sed 's/(.*)/x/' /proc/[0-9]*/stat 2>/dev/null | awk -v p="$1" '$4 == p { print $1 }'
  else ps -axo pid=,ppid= | awk -v p="$1" '$2 == p { print $1 }'; fi
}
hart() { for k in $(kinder "$1"); do [ "$k" = "$(cat $MARKE.waechter 2>/dev/null)" ] || hart "$k"; done; kill -9 "$1" 2>/dev/null; } # samt allem, was der Prozess gestartet hat, nur nicht den Waechter
normal() { grep -v "^HCIFILTER_NORPA" $ENV > $MARKE.env; cp $MARKE.env $ENV; systemctl restart webos-bluetooth-service; sleep 10; rm -f $MARKE $MARKE.env; }
offen() { [ -e $MARKE ] || grep -q "^HCIFILTER_NORPA" $ENV 2>/dev/null; }
waechter() {
  trap '' INT TERM HUP; t0=$(uhr)
  while lebt $1; do
    sleep 1; t=$(($(uhr)-t0)); n=$(cat $MARKE.node 2>/dev/null)
    [ $t -ge $KOPPELZEIT ] && lebt "$n" && { echo "Zeitlimit: Suche beendet"; hart $n; rm -f $MARKE.node; }
    [ $t -ge $GESAMTZEIT ] && { echo "Zeitlimit: Kopplung beendet"; hart $1; sleep 1; break; }
  done
  n=$(cat $MARKE.node 2>/dev/null); lebt "$n" && hart $n
  offen && { echo "Normalzustand wird wiederhergestellt"; normal; }
  rm -f $MARKE.node $MARKE.pid $MARKE.waechter
}
# Ein anderer Lauf raeumt vielleicht gerade noch auf
i=0; while lebt "$(cat $MARKE.waechter 2>/dev/null)" && [ $i -lt 20 ]; do sleep 1; i=$((i+1)); done
if [ "$1" = aufraeumen ]; then
  lebt "$(cat $MARKE.waechter 2>/dev/null)" && exit 0
  offen || exit 0
  echo $$ > $MARKE.waechter; normal; rm -f $MARKE.node $MARKE.pid $MARKE.waechter; echo "Normalzustand wiederhergestellt"; exit 0
fi
lebt "$(cat $MARKE.waechter 2>/dev/null)" && { echo "Es laeuft schon eine Kopplung"; exit 1; }
# Beim ersten Mal: die bisherige Remote uebernehmen. Leere Datei: bewusst keine (unpair_flow.sh)
[ -e $D/peers ] || cp $D/../daemon/remote-adresse $D/peers 2>/dev/null
[ -e $D/peers ] || : > $D/peers
n=$(grep -c : $D/peers); [ "$n" -ge $MAX ] && { echo "Schon $n Remotes eingetragen ($D/peers), mehr als $MAX gehen nicht"; exit 1; }
rm -f $NEU $NEU.lg
env_ohne() { grep -v "^HCIFILTER_NORPA" $ENV > $MARKE.env; }
rm -f $MARKE.node; echo $$ > $MARKE.pid; : > $MARKE
waechter $$ & echo $! > $MARKE.waechter
trap 'trap "" INT TERM; N=$(cat $MARKE.node 2>/dev/null); lebt "$N" && { sleep 1; hart $N; }; normal; exit 1' INT TERM # nie ohne Aufloesung zuruecklassen
v4=1; [ -d "$D/../webos4" ] && v4=2
env_ohne; echo "HCIFILTER_NORPA=$v4" >> $MARKE.env; cp $MARKE.env $ENV
systemctl restart webos-bluetooth-service; sleep 10
echo "Dienst ohne Aufloesung neu gestartet $(date +%T)"
# Hoechstens 60 s suchen: Eine laengere Suche hat den Bluetooth-Dienst am 22.12.2026 nach rund 90 s blockiert
cd $D/../pairing && BEKANNT=$(sed 's,/.*,,' $D/peers | tr '\n' ',') AUSGABE=$NEU; export BEKANNT AUSGABE
# Im Hintergrund, damit ein Abbruch sofort wirkt. Nur ein sauberes Ende zaehlt, nicht das Zeitlimit des Waechters
node pair_gatt.js - 60 5 none & N=$!; echo $N > $MARKE.node; wait $N; c=$?; rm -f $MARKE.node
echo "Suche beendet"
if [ $c = 0 ] && [ -s $NEU ]; then
  read adr modell ring < $NEU
  [ -n "$(tail -c 1 $D/peers)" ] && echo >> $D/peers
  # Mit weissem Ring um MENU: nur fuer die Bilder der Einrichtung (daemon/einrichten.js)
  grep -v "^$adr" $D/ring > $MARKE.ring 2>/dev/null; [ "$ring" = ring ] && echo "$adr" >> $MARKE.ring; cp $MARKE.ring $D/ring; rm -f $MARKE.ring
  # 1. Gen (schwarz) bekommt die Endung /1: andere Handles im Filter
  if [ "$modell" = g1 ]; then echo "$adr/1" >> $D/peers; else echo "$adr" >> $D/peers; fi
  [ "$modell" = 20 ] || [ "$modell" = g1 ] || echo "ACHTUNG: Modell $modell ist nicht die 2. Gen, Wecken und Tasten sind dafuer ungeprueft"
  trap - INT TERM; env_ohne; cp $MARKE.env $ENV; $D/hcifilter_on.sh; rm -f $MARKE   # traegt beide Adressen ein, startet neu
  # 1. Gen: Erst hid/connect legt den HID-Eintrag an, mit dem der LG sie nach jedem Start selbst zulaesst. Das Ende des Aufrufs
  # trennt sie und nimmt sie aus der Filterliste, darum danach noch ein Neustart (gemessen 22.12.2026).
  # webOS 4 (Ordner webos4) ebenso, gemessen 28.12.2026.
  # C5 (kein /dev/stpbt): dort fehlt der HID-Eintrag auch der 2. Gen (gemessen 22.12.2026), der LG kennt sie unter der Adresse aus der Suche.
  lg=$adr; hid=; [ "$modell" = g1 ] && hid=1
  if [ -z "$hid" ] && { [ ! -e ${STPBT:-/dev/stpbt} ] || [ -d "$D/../webos4" ]; }; then hid=1; [ -s $NEU.lg ] && lg=$(cat $NEU.lg); fi
  if [ -n "$hid" ]; then
    echo "Jetzt an der Remote mehrmals Lauter druecken"
    luna-send -i luna://com.webos.service.bluetooth2/hid/connect "{\"address\":\"$lg\",\"subscribe\":true}" > $MARKE.hid 2>&1 & P=$!
    rev=$(echo $lg | awk -F: '{print $6":"$5":"$4":"$3":"$2":"$1}') # LG meldet die Adresse rueckwaerts
    ab=0; trap 'ab=1' INT TERM   # Abbrechen: nur das Warten endet, die Remote bleibt gekoppelt
    i=0; ok=0; while [ $ab = 0 ] && [ $i -lt ${HIDWARTE:-60} ]; do
      sleep 1; i=$((i+1)); [ -n "$(ls /sys/class/hidraw 2>/dev/null)" ] && grep -qiE "HID_UNIQ=($rev|$lg)" /sys/class/hidraw/*/device/uevent 2>/dev/null && { ok=1; break; }
      kill -0 $P 2>/dev/null && ! grep -q '"returnValue":false' $MARKE.hid && continue
      kill -9 $P 2>/dev/null; luna-send -i luna://com.webos.service.bluetooth2/hid/connect "{\"address\":\"$lg\",\"subscribe\":true}" > $MARKE.hid 2>&1 & P=$!
    done
    trap - INT TERM; echo "Warten beendet"; [ $ok = 1 ] && sleep 4; kill -9 $P 2>/dev/null; sleep 2; rm -f $MARKE.hid; $D/hcifilter_on.sh
    [ $ok = 1 ] || echo "ACHTUNG: HID-Eintrag fehlt, die Remote meldet sich nicht von selbst zurueck"
  fi
  echo "Gekoppelt: $adr"
else
  trap - INT TERM; normal; echo "Keine neue Remote gekoppelt, alles wie vorher"; tail -3 $D/hcifilter.log; exit 1
fi
