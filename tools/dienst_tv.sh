#!/bin/sh
# Schlafdienst auf dem TV anlegen oder den eines frueheren Namens entfernen. Der Daemon startet ihn, hier wird nichts gestartet.
# Aufruf: tools/dienst_tv.sh neu <TV-IP>  |  tools/dienst_tv.sh weg <alter Dienstname> <TV-IP>
set -e
cd "$(dirname "$0")/../daemon/schlaf"
N=siriremote.proxy.service; S=/media/developer/apps/usr/palm/services; L=/var/luna-service2-dev
case "$1" in
  neu)
    TV=${2:?TV-IP fehlt}; SSH="ssh -o BatchMode=yes -o ConnectTimeout=8 root@$TV"
    $SSH "mkdir -p $S/$N"
    scp -q -O service.js package.json services.json root@$TV:$S/$N/
    scp -q -O $N.service root@$TV:$L/services.d/$N.service
    scp -q -O $N.role.json root@$TV:$L/roles.d/$N.json
    scp -q -O $N.client.json root@$TV:$L/client-permissions.d/$N.json
    scp -q -O $N.manifest.json root@$TV:$L/manifests.d/$N.json
    $SSH "ls-control scan-services; ls $S/$N $L/*/$N*" ;;
  weg)
    case "$2" in *.siriremote.service) ;; *) echo "Nur ein frueherer Siri-Remote-Dienst"; exit 2 ;; esac
    [ "$2" != "$N" ] || { echo "Das ist der aktuelle Dienst"; exit 2; }
    ssh -o BatchMode=yes -o ConnectTimeout=8 root@${3:?TV-IP fehlt} "rm -rf $S/$2; rm -f $L/services.d/$2.service $L/roles.d/$2.json $L/client-permissions.d/$2.json $L/manifests.d/$2.json; ls-control scan-services; ls $S" ;;
  *) echo "Aufruf: $0 neu <TV-IP> | weg <alter Dienstname> <TV-IP>"; exit 2 ;;
esac
