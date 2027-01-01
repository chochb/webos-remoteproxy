#!/bin/sh
# Autostart auf webOS 4: Upstart kennt die Env-Datei nicht, darum nach jedem Systemstart den Dienst einmal mit Filter neu starten.
# hcifilter_on.sh nimmt den Filter selbst wieder heraus, wenn Bluetooth danach nicht antwortet.
# Der Daemon zuerst: Startet der LG im Standby neu, schlaeft er nach rund 35 s wieder ein. Nur der Daemon haelt ihn so lange wach, bis der Weckfilter
# sitzt, sonst weckt ihn die Remote bis zum naechsten Einschalten nicht (gemessen 29.12.2026, 02:14).
# Sicherer Modus: Lief der Filter nach drei Starten in Folge nicht mindestens eine Minute, bleibt er aus und Bluetooth wie ab Werk (Magic Remote).
# Der Daemon laeuft trotzdem, fuer Weboberflaeche und Protokoll. Zurueck: Datei webos4/fehlstarts loeschen, TV neu starten.
Z=${Z:-/home/root/siriremote}; J=webos-bluetooth-service; F=$Z/webos4/fehlstarts; PROC=${PROC:-/proc}
PATH=$Z/webos4:/usr/sbin:/usr/bin:/sbin:/bin:$PATH; export PATH
geladen() { p=$(pidof $J | cut -d' ' -f1); [ -n "$p" ] && grep -q hcifilter "$PROC/$p/maps" 2>/dev/null; }
sagt() { echo "$(date '+%Y-%m-%d %H:%M:%S') [start] $*" >> "$Z/daemon/daemon.log"; }
haupt() { # als Funktion: Ein Update darf diese Datei tauschen, waehrend sie laeuft
  sagt "TV gestartet, Laufzeit $(cut -d" " -f1 /proc/uptime) s"
  "$Z/daemon/run.sh" start
  i=0; while ! pidof $J >/dev/null && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done
  n=$(cat "$F" 2>/dev/null); case "$n" in ''|*[!0-9]*) n=0 ;; esac
  if geladen; then an=1
  elif [ $n -ge 3 ]; then an=; sagt "Sicherer Modus: Der Bluetooth-Filter bleibt nach $n Fehlstarten aus, Siri Remotes gehen nicht"
  else
    echo $((n+1)) > "$F"; sync; an=1   # vorher zaehlen: Haengt oder startet der TV dabei neu, zaehlt es auch
    sh "$Z/hcifilter/hcifilter_on.sh" > "$Z/webos4/start.log" 2>&1; geladen || { an=; sagt "Der Bluetooth-Filter laeuft nicht (Fehlstart $((n+1)) von 3), siehe webos4/start.log"; }
  fi
  [ -n "$an" ] || return 0
  sleep 60; i=0; until geladen; do i=$((i+1)); [ $i -ge 10 ] && { sagt "Der Bluetooth-Filter lief keine Minute"; return 0; }; sleep 5; done
  rm -f "$F"
}
haupt; exit 0
