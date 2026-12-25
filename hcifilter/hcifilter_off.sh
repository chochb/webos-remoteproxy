#!/bin/sh
# Filter abschalten: nur die eigenen Zeilen aus der Env-Datei entfernen, Dienst neu starten.
ENV=${ENV:-/var/systemd/system/env/webos-bluetooth-service.env}
if [ -f "$ENV" ]; then
  grep -v -e "^LD_PRELOAD=.*hcifilter" -e "^HCIFILTER_" "$ENV" > /tmp/hf_env
  if [ -s /tmp/hf_env ]; then cp /tmp/hf_env "$ENV"; else rm -f "$ENV"; fi
fi
[ -n "$NORESTART" ] && exit 0
systemctl restart webos-bluetooth-service
sleep 6
if grep -q hcifilter /proc/$(pidof webos-bluetooth-service)/maps; then echo "FEHLER: Filter noch geladen"; exit 1; fi
echo "Filter aus, Dienst neu gestartet"
