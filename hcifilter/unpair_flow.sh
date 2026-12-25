#!/bin/sh
# Eine Siri Remote entkoppeln: Aufruf unpair_flow.sh <feste Adresse>. Die anderen in der Datei peers bleiben gekoppelt.
# Der Dienst laeuft dabei ohne Adressaufloesung, wie beim Koppeln (pair_flow.sh): mit Aufloesung stuerzte er beim Koppeln ab.
# Erst wenn der LG die Kopplung wirklich vergessen hat, verschwindet die Remote auch aus peers und remote-adresse.
# Der Bluetooth-Dienst startet zweimal neu, alle Fernbedienungen sind kurz weg.
D=${D:-/home/root/siriremote/hcifilter}
ENV=${ENV:-/var/systemd/system/env/webos-bluetooth-service.env}
A=$(echo "$1" | tr 'A-F' 'a-f')
echo "$A" | grep -Eq '^([0-9a-f]{2}:){5}[0-9a-f]{2}$' || { echo "Adresse ungueltig"; exit 1; }
[ -e $D/peers ] || cp $D/../daemon/remote-adresse $D/peers 2>/dev/null
grep -qi "^$A" $D/peers 2>/dev/null || { echo "Unbekannte Remote"; exit 1; }
env_ohne() { grep -v "^HCIFILTER_NORPA" $ENV > /tmp/uf_env; }
ende() { env_ohne; cp /tmp/uf_env $ENV; systemctl restart webos-bluetooth-service; sleep ${WARTE:-10}; }
ohne() { [ -e "$1" ] || return 0; grep -vi "^$A" "$1" > "$1.neu"; mv "$1.neu" "$1"; } # leere Datei heisst: keine Remote
trap 'trap "" INT TERM; ende; exit 1' INT TERM # nie ohne Aufloesung zuruecklassen
env_ohne; echo "HCIFILTER_NORPA=1" >> /tmp/uf_env; cp /tmp/uf_env $ENV
systemctl restart webos-bluetooth-service; sleep ${WARTE:-10}
if node $D/../pairing/unpair.js "$A"; then
  trap "" INT TERM # ab hier zu Ende bringen
  ohne $D/peers; ohne $D/../daemon/remote-adresse; [ -e $D/ring ] && ohne $D/ring
  echo "Entkoppelt: $A"
  env_ohne; cp /tmp/uf_env $ENV; $D/hcifilter_on.sh
  echo "Fertig"
else
  trap - INT TERM; ende; echo "Nicht entkoppelt, alles wie vorher"; exit 1
fi
