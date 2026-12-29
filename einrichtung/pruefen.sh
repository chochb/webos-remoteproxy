#!/bin/sh
# Prueft nur lesend, ob RemoteProxy auf diesem LG laufen kann. Aendert nichts und legt nichts an.
# Aufruf vom Mac: tools/anderer_tv.sh pruefen <TV-IP>
# Ergebnis (letzte Zeile, Code): PASST 0 | UNGEPRUEFT 1 (nichts spricht dagegen, aber anders als bei OLED CX und OLED C5) | PASST NICHT 2
# W: Wurzel fuer Tests. Seriennummern und Adressen werden nicht ausgegeben.
W=${W:-}; PATH=$PATH:/usr/sbin:/sbin; WEBOS4=$(cd "$(dirname "$0")/../webos4" 2>/dev/null && pwd)
[ -n "$WEBOS4" ] && grep -q "release 4\." $W/etc/starfish-release 2>/dev/null && PATH=$WEBOS4:$PATH || WEBOS4=; export PATH
nein=0; offen=0
gut() { echo "ok       $*"; }
frag() { echo "ANDERS   $*"; offen=1; }
aus() { echo "FEHLT    $*"; nein=1; }
info() { echo "         $*"; }
hat() { command -v "$1" >/dev/null 2>&1; }
# Eine Antwort von Luna, hoechstens 4 s warten; ohne Datei auf dem TV
luna() { ( luna-send -n 1 "$1" "$2" 2>/dev/null & p=$!; ( sleep 4; kill $p ) >/dev/null 2>&1 & k=$!; wait $p; kill $k 2>/dev/null ) ; }
feld() { sed -n "s/.*\"$1\" *: *\"\([^\"]*\)\".*/\1/p" | head -1; }

[ "$(id -u)" = 0 ] && gut "Root" || aus "Root-Rechte"
rel=$(cat $W/etc/starfish-release 2>/dev/null); ver=$(echo "$rel" | cut -d' ' -f3)
s=$(luna luna://com.webos.service.tv.systemproperty/getSystemInfo '{"keys":["modelName","firmwareVersion","sdkVersion","boardType"]}')
info "Modell $(echo "$s" | feld modelName), webOS $(echo "$s" | feld sdkVersion), Firmware $(echo "$s" | feld firmwareVersion), Board $(echo "$s" | feld boardType), Kernel $(uname -m)"
case "$ver" in 4.10.*) [ -n "$WEBOS4" ] && gut "webOS $ver (OLED C9, eigene Anpassung)" || frag "webOS $ver" ;; 5.*|10.3|10.3.*) gut "webOS $ver" ;; "") frag "webOS-Version nicht lesbar" ;; *) frag "webOS $ver, belegt sind 5.6.0 (OLED CX) und 10.3 (OLED C5)" ;; esac

H=$W/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service
[ -f $H/run-js-service ] && gut "Homebrew Channel" || aus "Homebrew Channel (run-js-service)"
[ -d $W/var/lib/webosbrew ] && gut "Autostart-Ordner von Homebrew" || frag "/var/lib/webosbrew fehlt, Autostart ungewiss"
[ -d $W/var/luna-service2-dev/services.d ] && [ -d $W/var/luna-service2-dev/manifests.d ] && gut "Luna-Ordner fuer Dienste" || aus "/var/luna-service2-dev (Schlafdienst)"
for b in node luna-send systemctl ls-control flock setsid run-parts awk; do hat $b || aus "Programm $b"; done
if hat node; then v=$(node -v 2>/dev/null); case "$v" in "") aus "node laesst sich nicht starten${WEBOS4:+, erst das Node 16 fuer webOS 4 einspielen (README)}" ;; v[0-7].*) aus "node $v ist zu alt" ;; v8.*|v16.*) gut "node $v" ;; *) frag "node $v, belegt sind v8 und v16" ;; esac; fi

f=; for d in fluoride-mtk bluedroid-mtk; do [ -r $W/mnt/lg/cmn_data/btsvc/$d/rec/bluedroid/bt_config.conf ] && f=$d; done
[ -n "$f" ] && gut "Schluesseldatei des LG gefunden ($f)" || aus "Schluesseldatei des LG nicht gefunden: Koppeln koennte nicht geprueft werden"
# Bluetooth: Der Filter klinkt sich in /dev/stpbt (CX) oder in den HCI-Socket (C5) ein, beides MediaTek
if [ -e $W/dev/stpbt ]; then gut "/dev/stpbt (MediaTek-Bluetooth, Weg wie am CX)"; tr=btmtk_usb
elif [ -e $W/sys/class/bluetooth/hci0 ]; then
  tr=btmt7921_usb; gut "Bluetooth ueber den HCI-Socket (hci0, Weg wie am C5)"
else tr=; aus "Weder /dev/stpbt noch hci0: kein passender Bluetooth-Chip, der Filter haette keine Wirkung"; fi
t=$(ls $W/sys/module 2>/dev/null | grep -i '^btmt' | tr '\n' ' '); case " $t" in *" ${tr:-?} "*) gut "Treiber $t" ;; *) frag "Treiber ${t:-unbekannt}, bekannt sind btmtk_usb und btmt7921_usb" ;; esac
c=$(for d in $W/sys/bus/usb/devices/*; do [ "$(cat $d/idVendor 2>/dev/null)" = 0e8d ] && cat $d/idProduct; done | sort -u | tr '\n' ' ')
info "MediaTek am USB: ${c:-nichts gefunden}; Weck-Firmware: $(ls $W/lib/firmware 2>/dev/null | grep -i woble | tr '\n' ' ')"
[ -e $W/lib/firmware/woble_setting_7668.bin ] || [ -n "$WEBOS4" -a -e $W/lib/firmware/woble_setting.bin ] && gut "Weck-Firmware 7668 vorhanden" || frag "Weck-Firmware 7668 fehlt: Einschalten per Siri Remote ungewiss"
p=$(pidof webos-bluetooth-service | cut -d' ' -f1)
[ -n "$p" ] && gut "webos-bluetooth-service laeuft" || aus "webos-bluetooth-service laeuft nicht"
systemctl cat webos-bluetooth-service 2>/dev/null | grep -q '/var/systemd/system/env' && gut "Dienst liest /var/systemd/system/env" || frag "Dienst nennt /var/systemd/system/env nicht: Der Filter wird vielleicht nicht geladen"
E=$W/var/systemd/system/env/webos-bluetooth-service.env
if [ -e $E ]; then grep '^LD_PRELOAD=' $E | grep -qv hcifilter && aus "Fremdes LD_PRELOAD im Bluetooth-Dienst" || info "Env-Datei gibt es schon"; fi
if [ -n "$p" ] && hat node; then
  a=$(node -e 'var fs=require("fs"),b=Buffer.alloc(52),f=fs.openSync(process.argv[1],"r");fs.readSync(f,b,0,52,0);var m=b.readUInt16LE(18);console.log(b[4]===1&&m===40?(b.readUInt32LE(36)&0x400?"hart":"weich"):"Klasse"+b[4]+"-Maschine"+m)' $W/proc/$p/exe 2>/dev/null)
  case "$a" in weich) gut "Dienst ist ARM 32 Bit, Soft-Float" ;; "") frag "Bauart des Dienstes nicht lesbar" ;; *) aus "Bauart des Dienstes: $a, der Filter ist ARM 32 Bit Soft-Float" ;; esac
fi
luna luna://com.webos.service.bluetooth2/adapter/getStatus '{}' | grep -q '"powered" *: *true' && gut "Bluetooth ist an" || frag "Bluetooth meldet sich nicht als eingeschaltet"

# Platz und Vorhandenes
for d in /home/root /media/developer; do k=$(df -Pk $W$d 2>/dev/null | awk 'NR==2{print $4}'); [ "${k:-0}" -ge 5120 ] && gut "Platz in $d" || aus "Platz in $d (${k:-0} KB, noetig 5120)"; done
[ -e $W/home/root/siriremote ] && info "Es gibt schon eine Installation in /home/root/siriremote"
if [ -r $W/proc/net/tcp ] && [ ! -e $W/home/root/siriremote ]; then cat $W/proc/net/tcp $W/proc/net/tcp6 2>/dev/null | awk '$4=="0A"{print $2}' | grep -qi ':223D$' && aus "Port 8765 ist belegt" || gut "Port 8765 ist frei"; fi

[ $nein = 1 ] && { echo "ERGEBNIS: PASST NICHT"; exit 2; }
[ $offen = 1 ] && { echo "ERGEBNIS: UNGEPRUEFT"; exit 1; }
echo "ERGEBNIS: PASST"; exit 0
