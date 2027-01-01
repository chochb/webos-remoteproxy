#!/bin/sh
# webos4/systemctl und webos4/start.sh gegen ein nachgestelltes Upstart. Wichtigste Zusage: Bluetooth (und damit die Magic Remote) laeuft danach
# in jedem Fall wieder, notfalls ohne Filter, und nichts wartet ohne Ende.
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-w4.XXXXXX"); trap 'rm -rf "${T:?}"' EXIT; export T
X=$T/bin; mkdir -p "$X"; att() { cat > "$X/$1"; chmod +x "$X/$1"; }
# Dienst laeuft = Datei an, Inhalt "filter" oder "ohne". STOPP=haengt|zaeh, START=nie|filter_nie|haengt
att initctl <<'S'
#!/bin/sh
J=webos-bluetooth-service
case "$1" in
  status) [ -z "$KEIN_JOB" ] ;;
  list) [ -e $T/an ] && echo "$J start/running, process 4999999"; [ -e $T/neben ] && echo "bluetooth-neben start/running, process 4999998"; exit 0 ;;
  stop) echo stop >> $T/log; [ "$STOPP" = haengt ] && exec /bin/sleep 300; rm -f $T/neben; [ "$STOPP" = zaeh ] || rm -f $T/an ;;
  start) echo "$*" >> $T/log; [ $2 = $J ] || { [ -z "$NEBEN_NIE" ] && : > $T/neben; exit; }
    case "$*" in *hcifilter*) w=filter ;; *) w=ohne ;; esac
    case "$START$w" in nie*|filter_niefilter) exit 1 ;; haengtfilter) exec /bin/sleep 300 ;; esac; echo $w > $T/an ;;
esac
S
att pidof <<'S'
#!/bin/sh
[ -e $T/an ] && echo 4999999
S
printf '#!/bin/sh\nexec /bin/sleep 0.02\n' | att sleep
mkdir -p "$T/proc/4999999"
PATH=$X:$PATH; ENV=$T/env; SPERRE=$T/sperre; PROC=$T/proc; Z=$T/z; export PATH ENV SPERRE PROC Z
f=0; soll() { if eval "$2"; then echo "ok  $1"; else echo "NEIN $1"; cat "$T/log" "$T/aus" "$Z/daemon/daemon.log" 2>/dev/null | sed 's/^/      /'; f=1; fi; }
frisch() { rm -f "$T/log" "$T/aus"; echo ohne > "$T/an"; : > "$T/neben"; printf 'FREMD=1\nLD_PRELOAD=/x/hcifilter.so\nHCIFILTER_PEERS=\n' > "$ENV"; }
neu() { sh webos4/systemctl restart webos-bluetooth-service > "$T/aus" 2>&1; }

frisch; neu; c=$?; soll "Neustart mit Env-Datei, abhaengiger Dienst wieder da" '[ $c = 0 ] && grep -q filter $T/an && grep -q "FREMD=1" $T/log && [ -e $T/neben ]'
frisch; START=filter_nie; export START; neu; c=$?; unset START; soll "Mit Filter startet er nicht: ohne Filter, Fehler gemeldet" '[ $c = 1 ] && grep -q ohne $T/an && grep -q "ohne Filter" $T/aus'
frisch; START=haengt; export START; neu; c=$?; unset START; soll "Start haengt: abgebrochen, laeuft ohne Filter" '[ $c = 1 ] && grep -q ohne $T/an'
frisch; START=nie; export START; neu; c=$?; unset START; soll "Startet gar nicht: Fehler gemeldet" '[ $c = 1 ] && grep -q "TV neu starten" $T/aus'
frisch; NEBEN_NIE=1; export NEBEN_NIE; neu; c=$?; unset NEBEN_NIE; soll "Abhaengiger Dienst startet nicht: gemeldet" 'grep -q "bluetooth-neben startet nicht" $T/aus && grep -q filter $T/an'
# Haengendes initctl stop: Der Dienst muss danach trotzdem laufen
frisch; t=$(date +%s); STOPP=haengt; export STOPP; neu; unset STOPP; soll "Stopp haengt: endet, Dienst laeuft" '[ $(($(date +%s)-t)) -lt 15 ] && [ -e $T/an ]'
frisch; ( exec 9>>"$SPERRE"; flock -x 9; /bin/sleep 1.2 ) & /bin/sleep 0.2; neu; c=$?; soll "Zweiter Neustart wartet oder gibt auf, ohne den Dienst anzufassen" '[ $c = 0 ] || [ ! -e $T/log ]'; wait
soll "cat kennt den Dienst" 'sh webos4/systemctl cat webos-bluetooth-service | grep -q /var/systemd/system/env'
KEIN_JOB=1; export KEIN_JOB; soll "cat ohne Upstart-Dienst: Fehler" '! sh webos4/systemctl cat webos-bluetooth-service >/dev/null 2>&1'; unset KEIN_JOB

# Autostart
mkdir -p "$Z/webos4" "$Z/daemon" "$Z/hcifilter"; printf '#!/bin/sh\necho "$1" >> $Z/run.log\n' > "$Z/daemon/run.sh"; chmod +x "$Z/daemon/run.sh"
printf '#!/bin/sh\necho x >> $Z/an.log; [ -s $Z/run.log ] || : > $Z/zu_frueh; [ -n "$FILTER_NIE" ] || echo hcifilter.so > $PROC/4999999/maps\n' > "$Z/hcifilter/hcifilter_on.sh"
cp "$X/pidof" "$X/sleep" "$Z/webos4/"   # start.sh sucht dort zuerst
boot() { frisch; rm -f "$Z/run.log"; echo libc > "$PROC/4999999/maps"; sh webos4/start.sh; }
an() { wc -l < "$Z/an.log" 2>/dev/null | tr -d ' '; }
boot; soll "Autostart: erst der Daemon, dann der Filter, kein Fehlstart gemerkt" '[ ! -e $Z/zu_frueh ] && [ "$(an)" = 1 ] && grep -q start $Z/run.log && [ ! -e $Z/webos4/fehlstarts ]'
rm "$Z/an.log"; FILTER_NIE=1; export FILTER_NIE; boot; boot; boot; soll "Drei Fehlstarte gezaehlt, Daemon laeuft jedes Mal" '[ "$(an)" = 3 ] && [ "$(cat $Z/webos4/fehlstarts)" = 3 ] && grep -q start $Z/run.log'
boot; soll "Sicherer Modus: Filter bleibt aus, Daemon laeuft, Meldung im Protokoll" '[ "$(an)" = 3 ] && grep -q start $Z/run.log && grep -q "Sicherer Modus" $Z/daemon/daemon.log'
unset FILTER_NIE; rm "$Z/webos4/fehlstarts"; boot; soll "Nach dem Loeschen der Datei wieder normal" '[ "$(an)" = 4 ] && [ ! -e $Z/webos4/fehlstarts ]'
echo 2 > "$Z/webos4/fehlstarts"; boot; soll "Ein guter Start setzt den Zaehler zurueck" '[ ! -e $Z/webos4/fehlstarts ]'
[ $f = 0 ] && echo "test_webos4 OK"; exit $f
