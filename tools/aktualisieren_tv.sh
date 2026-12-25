#!/bin/sh
# Geaenderte Daemon-Dateien auf einen LG bringen, auf dem der Proxy schon laeuft (C5). Sichert vorher den ganzen Daemon-Ordner.
# Tauscht auch die Seite des eigenen Menues (siriremote.menu), wenn es installiert ist.
# Tauscht auch service.js des Schlafdienstes; der Daemon startet ihn neu.
# Fasst Filter, Kopplungen, weckfilter-aus und die uebrigen App-Pakete nicht an. Laeuft der neue Daemon nicht, kommt der alte zurueck.
# Aufruf: tools/aktualisieren_tv.sh <TV-IP>
set -e
echo "$1" | grep -Eq '^[0-9]+(\.[0-9]+){3}$' || { echo "Bitte die IP des TV angeben"; exit 2; }
TV=$1; SSH="ssh -o BatchMode=yes -o ConnectTimeout=8 root@$TV"; cd "$(dirname "$0")/.."
NEU=$(sed -n "s/^var VERSION = '\(.*\)';/\1/p" daemon/server.js); D=/home/root/siriremote/daemon; S=/home/root/siriremote-sicherung/daemon-vor-$NEU
M=/media/developer/apps/usr/palm/applications/siriremote.menu/index.html; MS=/home/root/siriremote-sicherung/menue-vor-$NEU.html
P=/media/developer/apps/usr/palm/services/siriremote.proxy.service/service.js; PS=/home/root/siriremote-sicherung/schlafdienst-vor-$NEU.js
$SSH "test -f $D/server.js && test ! -e $S" || { echo "Abbruch: keine Installation oder Sicherung $S gibt es schon"; exit 1; }
$SSH "rm -rf /tmp/sr-neu; mkdir -p /tmp/sr-neu/companion /tmp/sr-neu/i18n /tmp/sr-neu/public /tmp/sr-neu/opus /tmp/sr-neu/schlaf /tmp/sr-neu/speex /tmp/sr-neu/h264"
scp -q -O $(ls daemon/*.js | grep -v /test_) root@$TV:/tmp/sr-neu/
scp -q -O daemon/companion/*.js daemon/companion/ziffern.json root@$TV:/tmp/sr-neu/companion/
scp -q -O -r daemon/opus/* root@$TV:/tmp/sr-neu/opus/
scp -q -O daemon/speex/* root@$TV:/tmp/sr-neu/speex/
scp -q -O daemon/h264/* root@$TV:/tmp/sr-neu/h264/
scp -q -O daemon/i18n/*.json root@$TV:/tmp/sr-neu/i18n/
scp -q -O daemon/public/*.html daemon/public/*.js daemon/public/icon.png root@$TV:/tmp/sr-neu/public/
scp -q -O daemon/schlaf/service.js root@$TV:/tmp/sr-neu/schlaf/
scp -q -O app-menue/index.html root@$TV:/tmp/sr-menue.html
# "Von diesem Fernseher entfernen" in der App nutzt dieses Skript; ohne die Sicherung von installieren.sh gibt es dort nichts zu entfernen
$SSH "test -f /home/root/siriremote-sicherung/entfernen.sh" && scp -q -O einrichtung/entfernen.sh root@$TV:/home/root/siriremote-sicherung/entfernen.sh || echo "Hinweis: entfernen.sh nicht erneuert"
$SSH "cp -a $D $S && cd $D && ./run.sh stop; test -f $P && cp -p $P $PS && cat /tmp/sr-neu/schlaf/service.js > $P; cp -R /tmp/sr-neu/. $D/ && rm -rf /tmp/sr-neu; test -f $M && cp -p $M $MS && cat /tmp/sr-menue.html > $M; rm -f /tmp/sr-menue.html; ./run.sh start; sleep 6
  if ./run.sh status && grep -q \"RemoteProxy $NEU lauscht\" daemon.log; then echo 'neu laeuft'; tail -25 daemon.log
  else echo 'FEHLER, zurueck auf den alten Stand'; tail -30 daemon.log; ./run.sh stop; mv $D $D.kaputt; cp -a $S $D; test -f $MS && cat $MS > $M; test -f $PS && cat $PS > $P; cd $D; ./run.sh start; exit 1; fi"
