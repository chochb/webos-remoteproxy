#!/bin/sh
# Spielt install.sh gegen einen nachgestellten LG durch: ssh und luna-send sind Attrappen, geladen wird aus einem Ordner.
cd "$(dirname "$0")/.." || exit 1
RPT=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-inst.XXXXXX"); trap 'rm -rf "${RPT:?}"' EXIT
X=$RPT/bin; Q=$RPT/quelle; mkdir -p "$X" "$Q"; export RPT
N=io.github.chochb.remoteproxy_9.9.9_all.ipk; printf 'paket\n' > "$Q/$N"
if command -v sha256sum >/dev/null; then S=$(sha256sum "$Q/$N" | cut -d' ' -f1); else S=$(shasum -a 256 "$Q/$N" | cut -d' ' -f1); fi
manifest() { printf '{\n  "ipkUrl": "%s",\n  "ipkHash": {\n    "sha256": "%s"\n  }\n}' "$1" "$2" > "$Q/io.github.chochb.remoteproxy.manifest.json"; }
cat > "$X/ssh" <<'S'
#!/bin/sh
# Optionen und Ziel ueberspringen, den Rest wie sshd an eine Shell geben
echo "$*" >> "$RPT/ssh.log"
[ -z "${SSH_TOT:-}" ] || exit 255
while [ $# -gt 0 ]; do case "$1" in -p|-o) shift 2 ;; -O) exit 0 ;; root@*) shift; break ;; *) exit 99 ;; esac; done
case "$*" in 'id -u;'*) echo "${UID_TV:-0}"; [ -n "${OHNE_HBC:-}" ] || echo /media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service; exit 0 ;; esac
if [ -n "${KAPUTT:-}" ]; then case "$*" in 'cat > '*app.ipk) f=${*#cat > }; cat >/dev/null; echo anders > "$f"; exit 0 ;; esac; fi
exec sh -c "$*"
S
cat > "$X/luna-send" <<'S'
#!/bin/sh
echo "$*" >> "$RPT/luna.log"
f=$(echo "$*" | sed 's/.*"ipkUrl":"\([^"]*\)".*/\1/'); cp "$f" "$RPT/angekommen"; dirname "$f" > "$RPT/ordner"
echo '{ "returnValue": true, "subscribed": true }'
if [ -n "${LUNA_FEHLER:-}" ]; then echo '{ "details": { "errorCode": -5, "state": "install failed" } }'; else echo '{ "details": { "state": "installing" } }'; sleep 1; echo '{ "details": { "state": "installed" } }'; fi
exec sleep 100
S
chmod +x "$X"/*
f=0
lauf() { # Name, erwarteter Code, erwarteter Text, dann Umgebung
  name=$1; soll=$2; text=$3; shift 3; rm -f "$RPT/luna.log" "$RPT/angekommen" "$RPT/ordner"
  o=$(env PATH="$X:$PATH" LANG=en_US.UTF-8 LC_ALL= LC_MESSAGES= RP_QUELLE="file://$Q" "$@" 2>&1 </dev/null); c=$?
  if [ $c = "$soll" ] && echo "$o" | grep -q -- "$text"; then echo "ok $name"; else echo "FEHLER $name (Code $c): $o"; f=1; fi
  if [ -s "$RPT/ordner" ] && [ -e "$(cat "$RPT/ordner")" ]; then echo "FEHLER $name: Ordner auf dem TV bleibt liegen"; f=1; fi
}
nichts() { [ ! -e "$RPT/luna.log" ] || { echo "FEHLER $1: trotzdem installiert"; f=1; }; }
manifest "$N" "$S"
for s in sh dash bash; do command -v $s >/dev/null || continue
  lauf "Installation mit $s" 0 'Installed' $s install.sh 192.0.2.1; cmp -s "$Q/$N" "$RPT/angekommen" || { echo "FEHLER Paket kam verändert an"; f=1; }; done
lauf "deutsche Meldungen" 0 'Installiert\.' LANG=de_DE.UTF-8 sh install.sh 192.0.2.1
lauf "eigenes Paket" 0 'Installed' RP_QUELLE=file:///gibtsnicht sh install.sh 192.0.2.1 "$Q/$N"
lauf "Installation schlägt fehl" 1 'did not confirm' LUNA_FEHLER=1 sh install.sh 192.0.2.1
lauf "ohne Adresse" 2 'Usage' sh install.sh; nichts "ohne Adresse"
lauf "Option statt Adresse" 1 'not an address' sh install.sh -oProxyCommand=x; nichts "Option"
lauf "keine Verbindung" 1 'no SSH connection' SSH_TOT=1 sh install.sh 192.0.2.1; nichts "keine Verbindung"
lauf "kein Root" 1 'no root' UID_TV=5000 sh install.sh 192.0.2.1; nichts "kein Root"
lauf "ohne Homebrew Channel" 1 'Homebrew Channel is missing' OHNE_HBC=1 sh install.sh 192.0.2.1; nichts "ohne Homebrew Channel"
lauf "beim Kopieren beschädigt" 1 'did not confirm' KAPUTT=1 sh install.sh 192.0.2.1; nichts "beschädigt"
manifest "$N" 0000; lauf "falsche Prüfsumme" 1 'checksum' sh install.sh 192.0.2.1; nichts "falsche Prüfsumme"
manifest '../x_all.ipk' "$S"; lauf "fremder Name im Manifest" 1 'unexpected manifest' sh install.sh 192.0.2.1; nichts "fremder Name"
exit $f
