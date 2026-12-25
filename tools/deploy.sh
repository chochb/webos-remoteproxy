#!/bin/sh
# Deploy auf den TV: Daemon kopieren + (neu)starten, App-Paket bei neuer Version installieren.
# Aufruf: tools/deploy.sh <TV-IP> [--ipk]
set -e
TV=${1:?Aufruf: tools/deploy.sh <TV-IP> [--ipk]}; SSH="ssh -o BatchMode=yes -o ConnectTimeout=8 root@$TV"
cd "$(dirname "$0")/.."
# Ohne den Schlafdienst unter dem neuen Namen geht Ein/Aus aus dem Tiefschlaf nicht: vorher tools/dienst_tv.sh neu
$SSH 'test -f /media/developer/apps/usr/palm/services/siriremote.proxy.service/service.js' || { echo "Abbruch: Schlafdienst siriremote.proxy.service fehlt auf dem TV, erst tools/dienst_tv.sh neu"; exit 1; }
$SSH 'mkdir -p /home/root/siriremote/daemon/public /home/root/siriremote/daemon/companion /home/root/siriremote/daemon/i18n /home/root/siriremote/daemon/opus /home/root/siriremote/daemon/speex /home/root/siriremote/daemon/h264
  cd /home/root/siriremote/daemon
  if [ -x run.sh ]; then ./run.sh stop; fi
  # Uebergang: Daemon aus der Zeit vor run.sh
  if [ -f daemon.pid ]; then P=$(cat daemon.pid); grep -q server.js /proc/$P/cmdline 2>/dev/null && kill $P; rm -f daemon.pid; sleep 1; fi'
scp -q -O $(ls daemon/*.js | grep -v /test_) daemon/cechalten daemon/run.sh root@$TV:/home/root/siriremote/daemon/
scp -q -O daemon/companion/*.js daemon/companion/ziffern.json root@$TV:/home/root/siriremote/daemon/companion/
scp -q -O -r daemon/opus/* root@$TV:/home/root/siriremote/daemon/opus/
scp -q -O daemon/speex/* root@$TV:/home/root/siriremote/daemon/speex/
scp -q -O daemon/h264/* root@$TV:/home/root/siriremote/daemon/h264/
scp -q -O daemon/i18n/*.json root@$TV:/home/root/siriremote/daemon/i18n/
scp -q -O daemon/public/*.html daemon/public/*.js daemon/public/icon.png root@$TV:/home/root/siriremote/daemon/public/
# Schlafdienst: der Daemon startet ihn neu
scp -q -O daemon/schlaf/service.js root@$TV:/media/developer/apps/usr/palm/services/siriremote.proxy.service/service.js
# Koppelskripte fuer die Einrichtung; hcifilter.so bleibt aussen vor (Bluetooth-Dienst, nur mit jemandem am TV)
scp -q -O hcifilter/pair_flow.sh hcifilter/unpair_flow.sh hcifilter/hcifilter_on.sh root@$TV:/home/root/siriremote/hcifilter/
scp -q -O tools/tv/pair_gatt.js tools/tv/unpair.js tools/tv/suchsignal.js root@$TV:/home/root/siriremote/pairing/
$SSH 'cd /home/root/siriremote/daemon
  chmod 755 run.sh cechalten ../hcifilter/*.sh; ./run.sh start; sleep 4; ./run.sh status; tail -8 daemon.log'
# Autostart (Homebrew init.d), Name ohne Endung wegen run-parts
scp -q -O tools/init.d/siriremote root@$TV:/var/lib/webosbrew/init.d/siriremote
$SSH 'chmod 755 /var/lib/webosbrew/init.d/siriremote; run-parts --test /var/lib/webosbrew/init.d'
# App-Pakete: gleiche Version wie der Daemon, damit der Dev Manager sie richtig zeigt. Nur bei neuer Version oder mit --ipk
paket() { # ID, Ordner
  IPK=$(python3 tools/mkipk.py dist "$2"); VER=$(basename "$IPK" _all.ipk); VER=${VER#*_}
  APP=/media/developer/apps/usr/palm/applications/$1/appinfo.json
  IST=$($SSH "sed -n 's/.*\"version\": *\"\([^\"]*\)\".*/\1/p' $APP 2>/dev/null" || true)
  if [ "$3" != "--ipk" ] && [ "$IST" = "$VER" ]; then echo "App-Paket $1: $VER ist schon installiert"; return; fi
  echo "App-Paket $1: ${IST:-keins} -> $VER"
  scp -q -O "$IPK" root@$TV:/tmp/siriremote.ipk
  $SSH "luna-send -i luna://com.webos.appInstallService/dev/install '{\"id\":\"$1\",\"ipkUrl\":\"/tmp/siriremote.ipk\",\"subscribe\":true}' > /tmp/siriremote-install.log 2>&1 & P=\$!
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do sleep 1; grep -qE '\"installed\"|failed|errorCode' /tmp/siriremote-install.log && break; done
    kill \$P 2>/dev/null; true"
  IST=$($SSH "sed -n 's/.*\"version\": *\"\([^\"]*\)\".*/\1/p' $APP 2>/dev/null" || true)
  [ "$IST" = "$VER" ] || { echo "FEHLER: App-Paket $1 steht auf ${IST:-keins} statt $VER"; $SSH 'tail -c 600 /tmp/siriremote-install.log'; exit 1; }
  # Der Schlafdienst liegt neben dem Paket und muss die Installation ueberstehen
  $SSH 'N=siriremote.proxy.service; test -f /media/developer/apps/usr/palm/services/$N/service.js && test -f /var/luna-service2-dev/services.d/$N.service' || { echo "FEHLER: Schlafdienst fehlt nach der Installation, tools/dienst_tv.sh neu"; exit 1; }
}
paket siriremote.menu app-menue "$2"
paket io.github.chochb.remoteproxy app "$2"
