#!/bin/sh
# Einziger Weg, den Daemon zu starten/stoppen (Autostart und tools/deploy.sh).
# Aufruf: run.sh start|stop|restart|status      ("wache" ist intern)
# Autostart abschalten: leere Datei "autostart-aus" neben diesem Skript anlegen.
PATH=/usr/sbin:/usr/bin:/sbin:/bin:$PATH; export PATH
D=$(cd "$(dirname "$0")" && pwd)
[ -d "$D/../webos4" ] && PATH=$(cd "$D/../webos4" && pwd):$PATH
RUN=${RUN:-/tmp}; LOCK=$RUN/siriremote.lock; PIDF=$RUN/siriremote.pid
LOG=$D/daemon.log; MAX=${MAX:-524288}; TAKT=${TAKT:-10}   # hoechstens etwa 2 x 512 KB
NODE=${NODE:-node}

note() { echo "$(date '+%Y-%m-%d %H:%M:%S') [wache] $*" >> "$LOG"; }
# Kopieren + leeren statt umbenennen: node schreibt mit O_APPEND in dieselbe Datei weiter
kuerzen() { [ "$(wc -c < "$LOG" 2>/dev/null || echo 0)" -gt "$MAX" ] && cp "$LOG" "$LOG.1" && : > "$LOG"; }
# Sperre frei? node erbt sie: Sie bleibt belegt, solange Waechter ODER node lebt.
frei() { ( flock -x -n 9 ) 9>>"$LOCK"; }

wache() {
  exec 9>>"$LOCK"
  flock -x -n 9 || { note "laeuft schon, kein zweiter Start"; exit 0; }
  echo $$ > "$PIDF"
  # Eigene Prozessgruppe (setsid): beendet node und dessen luna-send-Kinder zusammen
  trap 'trap "" TERM; note "Stopp"; : > "$PIDF"; kill -TERM -$$; exit 0' TERM INT
  pause=2
  while :; do
    kuerzen; t0=$(date +%s)
    ( cd "$D" && exec "$NODE" server.js ) >> "$LOG" 2>&1 &
    n=$!; note "node gestartet (pid $n)"
    while kill -0 $n 2>/dev/null; do sleep "$TAKT" 9>&- & wait $!; kuerzen; done
    wait $n; rc=$?
    if [ $(( $(date +%s) - t0 )) -ge 60 ]; then pause=2; fi
    note "node beendet (Code $rc), Neustart in $pause s"
    sleep $pause 9>&- & wait $!
    pause=$((pause * 2)); [ $pause -gt 60 ] && pause=60
  done
}

start() {
  frei || { echo "laeuft schon"; return 0; }
  setsid "$D/run.sh" wache </dev/null >/dev/null 2>&1 9>&- &
  echo "gestartet"
}
stop() {
  p=$(cat "$PIDF" 2>/dev/null)
  if [ -n "$p" ] && tr '\0' ' ' < /proc/$p/cmdline 2>/dev/null | grep -q "run.sh wache"; then kill -TERM "$p"; fi
  i=0; while ! frei; do i=$((i + 1)); [ $i -gt 10 ] && { echo "FEHLER: Daemon laeuft noch"; return 1; }; sleep 1; done
  echo "gestoppt"
}
case "$1" in
  start) start ;;
  stop) stop ;;
  restart) stop && start ;;
  status) if frei; then echo "aus"; exit 1; else echo "laeuft"; fi ;;
  wache) wache ;;
  *) echo "Aufruf: $0 start|stop|restart|status"; exit 2 ;;
esac
