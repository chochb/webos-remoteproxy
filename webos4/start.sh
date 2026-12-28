#!/bin/sh
# Autostart auf webOS 4: Upstart kennt die Env-Datei nicht, darum nach jedem Systemstart den Dienst einmal mit Filter neu starten.
# hcifilter_on.sh nimmt den Filter selbst wieder heraus, wenn Bluetooth danach nicht antwortet. Dann erst der Daemon.
Z=${Z:-/home/root/siriremote}; J=webos-bluetooth-service
PATH=$Z/webos4:/usr/sbin:/usr/bin:/sbin:/bin:$PATH; export PATH
geladen() { p=$(pidof $J | cut -d' ' -f1); [ -n "$p" ] && grep -q hcifilter "/proc/$p/maps" 2>/dev/null; }
i=0; while ! pidof $J >/dev/null && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done
geladen || sh $Z/hcifilter/hcifilter_on.sh > $Z/webos4/start.log 2>&1
$Z/daemon/run.sh start
