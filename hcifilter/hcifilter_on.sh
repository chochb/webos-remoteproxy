#!/bin/sh
# Schaltet hcifilter.so fuer webos-bluetooth-service ein; rollt automatisch zurueck, wenn der Dienst danach nicht antwortet.
D=${D:-/home/root/siriremote/hcifilter}
ENV=${ENV:-/var/systemd/system/env/webos-bluetooth-service.env}
mkdir -p $(dirname $ENV)
grep -v "^LD_PRELOAD=\|^HCIFILTER_" $ENV 2>/dev/null > $D/env.new
echo "LD_PRELOAD=$D/hcifilter.so" >> $D/env.new
echo "HCIFILTER_LOG=$D/hcifilter.log" >> $D/env.new
# Bekannte Siri Remotes: Datei peers, eine Adresse je Zeile (schreibt pair_flow.sh). Fehlt sie, gilt die Vorgabe im Filter;
# ist sie leer (letzte Remote entkoppelt), kennt der Filter keine.
[ -e $D/peers ] && echo "HCIFILTER_PEERS=$(grep -v '^$' $D/peers | tr '\n' ',' | sed 's/,$//')" >> $D/env.new
cp $D/env.new $ENV
echo "env gesetzt:"; cat $ENV
systemctl restart webos-bluetooth-service
sleep 8
ok=0
for i in 1 2 3 4 5 6; do
  : > $D/status.out # sonst zaehlt eine alte Antwort
  luna-send -i luna://com.webos.service.bluetooth2/adapter/getStatus '{}' >> $D/status.out 2>&1 & P=$!; sleep 2; kill -9 $P 2>/dev/null
  grep -q '"powered":true' $D/status.out && { ok=1; break; }
  sleep 3
done
if [ $ok = 1 ]; then echo "OK: Dienst laeuft mit Filter"; tail -5 $D/hcifilter.log; else echo "FEHLER: Dienst antwortet nicht -> Rollback"; $D/hcifilter_off.sh; exit 1; fi
