#!/bin/sh
# Laedt das aktuelle RemoteProxy-Paket von GitHub und installiert es per SSH auf einem gerooteten LG.
# Fuer macOS, Linux und WSL. Installiert nur die App, Pruefen und Einrichten folgen dort mit der Fernbedienung.
# Aufruf: sh install.sh <TV-IP> [Paket.ipk]      Mit Paket.ipk wird nichts geladen.
# Anderer Port: RP_PORT=22 (Vorgabe). Quelle fuer Tests: RP_QUELLE.
set -eu
TV=${1:-}; DATEI=${2:-}; PORT=${RP_PORT:-22}
QUELLE=${RP_QUELLE:-https://github.com/chochb/webos-remoteproxy/releases/latest/download}
APP=io.github.chochb.remoteproxy
case "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}" in de*) DE=1 ;; *) DE= ;; esac
sag() { if [ -n "$DE" ]; then echo "$2"; else echo "$1"; fi; }
ende() { sag "Error: $1" "Fehler: $2" >&2; exit 1; }

[ -n "$TV" ] || { sag "Usage: sh install.sh <TV-IP> [package.ipk]" "Aufruf: sh install.sh <TV-IP> [Paket.ipk]"; exit 2; }
case "$TV" in -*|*[!A-Za-z0-9.-]*) ende "'$TV' is not an address" "'$TV' ist keine Adresse" ;; esac
case "$PORT" in ''|*[!0-9]*) ende "RP_PORT is not a number" "RP_PORT ist keine Zahl" ;; esac
command -v ssh >/dev/null || ende "ssh is missing" "ssh fehlt"
if command -v sha256sum >/dev/null; then summe() { sha256sum "$1" | cut -d' ' -f1; }
else summe() { shasum -a 256 "$1" | cut -d' ' -f1; }; fi

# Kurzer Pfad, weil der SSH-Socket darin liegt und hoechstens rund 100 Zeichen haben darf
T=$(mktemp -d /tmp/remoteproxy.XXXXXX)
tv() { ssh -p "$PORT" -o ConnectTimeout=10 -o ControlMaster=auto -o ControlPersist=60 -o ControlPath="$T/s" "root@$TV" "$@"; }
weg() { [ ! -S "$T/s" ] || ssh -o ControlPath="$T/s" -O exit "root@$TV" 2>/dev/null || :; rm -rf "${T:?}"; }
trap weg EXIT; trap 'exit 130' INT TERM

if [ -n "$DATEI" ]; then
  [ -f "$DATEI" ] || ende "$DATEI not found" "$DATEI nicht gefunden"
  cp "$DATEI" "$T/app.ipk"; SOLL=$(summe "$T/app.ipk")
else
  command -v curl >/dev/null || ende "curl is missing" "curl fehlt"
  sag "Downloading the latest release" "Lade die aktuelle Version"
  curl -fsSL "$QUELLE/$APP.manifest.json" -o "$T/manifest" || ende "download failed" "Laden fehlgeschlagen"
  feld() { sed -n "s/.*\"$1\" *: *\"\([^\"]*\)\".*/\1/p" "$T/manifest" | head -1; }
  NAME=$(feld ipkUrl); SOLL=$(feld sha256)
  case "$NAME" in "$APP"_*_all.ipk) ;; *) NAME= ;; esac
  case "$NAME" in ''|*[!A-Za-z0-9._-]*) ende "unexpected manifest" "unerwartetes Manifest" ;; esac
  curl -fsSL "$QUELLE/$NAME" -o "$T/app.ipk" || ende "download failed" "Laden fehlgeschlagen"
  [ "$(summe "$T/app.ipk")" = "$SOLL" ] || ende "checksum does not match, nothing was installed" "Prüfsumme stimmt nicht, nichts installiert"
  echo "$NAME"
fi

sag "Connecting to $TV as root" "Verbinde mit $TV als root"
A=$(tv 'id -u; ls -d /media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service 2>/dev/null; :') ||
  ende "no SSH connection. Turn on the TV and enable the SSH server in the Homebrew Channel settings" "keine SSH-Verbindung. Fernseher einschalten und in den Einstellungen des Homebrew Channel den SSH-Server einschalten"
case "$A" in 0|0[!0-9]*) ;; *) ende "no root access" "kein Root-Zugang" ;; esac
case "$A" in *hbchannel*) ;; *) ende "the Homebrew Channel is missing on the TV" "auf dem Fernseher fehlt der Homebrew Channel" ;; esac

# Eigener Ordner auf dem TV, wird in jedem Fall wieder geloescht. luna-send bleibt sonst offen stehen, deshalb im Hintergrund.
cat > "$T/tv.sh" <<'TV'
D=$1; SOLL=$2
trap 'rm -rf "${D:?}"' EXIT
if command -v sha256sum >/dev/null 2>&1; then IST=$(sha256sum "$D/app.ipk" | cut -d' ' -f1); else IST=$(openssl dgst -sha256 "$D/app.ipk" | sed 's/.*= *//'); fi
[ "$IST" = "$SOLL" ] || { echo "RP: SUMME"; exit 1; }
luna-send -w 120000 -i -f luna://com.webos.appInstallService/dev/install "{\"id\":\"com.ares.defaultName\",\"ipkUrl\":\"$D/app.ipk\",\"subscribe\":true}" </dev/null >"$D/aus" 2>&1 &
P=$!; n=0; r=ZEIT
while [ $n -lt 120 ]; do
  if grep -q '"state": *"installed"' "$D/aus"; then r=OK; break; fi
  if grep -qiE '"state": *"[a-z ]*fail|"returnValue": *false|"errorCode": *-?[1-9]' "$D/aus"; then r=FEHLER; break; fi
  sleep 1; n=$((n+1))
done
kill $P 2>/dev/null
[ $r = OK ] || tail -20 "$D/aus"
echo "RP: $r"
TV
D=$(tv 'mktemp -d /tmp/remoteproxy.XXXXXX') || ende "cannot write to the TV" "auf dem Fernseher lässt sich nichts ablegen"
case "$D" in /tmp/remoteproxy.*[!A-Za-z0-9./]*) ende "unexpected answer from the TV" "unerwartete Antwort vom Fernseher" ;; /tmp/remoteproxy.*) ;; *) ende "unexpected answer from the TV" "unerwartete Antwort vom Fernseher" ;; esac
{ tv "cat > $D/tv.sh" < "$T/tv.sh" && tv "cat > $D/app.ipk" < "$T/app.ipk"; } || { tv "rm -rf $D" || :; ende "copying failed" "Kopieren fehlgeschlagen"; }
sag "Installing" "Installiere"
tv "sh $D/tv.sh $D $SOLL" </dev/null > "$T/aus" || :
grep -q '^RP: OK$' "$T/aus" || { cat "$T/aus" >&2; ende "the TV did not confirm the installation" "der Fernseher hat die Installation nicht bestätigt"; }
sag "Installed. Keep the Magic Remote at hand, open RemoteProxy on the TV and choose “Check”, or “Update” if it was already set up." \
    "Installiert. Magic Remote bereithalten, RemoteProxy am Fernseher öffnen und „Prüfen“ wählen, oder „Aktualisieren“, falls es schon eingerichtet war."
