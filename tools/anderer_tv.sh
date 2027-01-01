#!/bin/sh
# RemoteProxy von Hand auf einen weiteren LG laden. Kein vorgegebenes Ziel, die IP muss immer dabeistehen.
# Aufruf: tools/anderer_tv.sh pruefen <TV-IP>                      nur lesen, legt nichts auf dem TV ab
#         tools/anderer_tv.sh installieren <TV-IP> [--ungeprueft]
#         tools/anderer_tv.sh entfernen <TV-IP>
#         tools/anderer_tv.sh packen <Ordner>                      nur den Installationsordner am Mac bauen
set -e
cd "$(dirname "$0")/.."
packen() {
  mkdir -p "$1/daemon/companion" "$1/daemon/i18n" "$1/daemon/public" "$1/daemon/opus" "$1/daemon/speex" "$1/daemon/h264" "$1/daemon/schlaf" "$1/hcifilter" "$1/pairing" "$1/init.d" "$1/einrichtung"
  for f in daemon/*.js; do case $f in daemon/test_*|daemon/markenzeichen.js) ;; *) cp "$f" "$1/daemon/" ;; esac; done
  cp daemon/cechalten daemon/run.sh "$1/daemon/"; cp daemon/companion/*.js daemon/companion/ziffern.json "$1/daemon/companion/"
  cp daemon/i18n/*.json "$1/daemon/i18n/"; cp daemon/public/*.html daemon/public/*.js daemon/public/icon.png "$1/daemon/public/"; cp daemon/schlaf/* "$1/daemon/schlaf/"; cp -R daemon/opus/* "$1/daemon/opus/"; cp daemon/speex/* "$1/daemon/speex/"; cp daemon/h264/* "$1/daemon/h264/"
  cp hcifilter/hcifilter.so hcifilter/hcifilter_on.sh hcifilter/hcifilter_off.sh hcifilter/pair_flow.sh hcifilter/unpair_flow.sh "$1/hcifilter/"
  cp tools/tv/pair_gatt.js tools/tv/unpair.js tools/tv/suchsignal.js "$1/pairing/"; cp tools/init.d/siriremote "$1/init.d/"; cp einrichtung/*.sh "$1/einrichtung/"
  cp -R webos4 "$1/"
  cp "$(python3 tools/mkipk.py "$TMPD/ipk")" "$1/app.ipk"; cp "$(python3 tools/mkipk.py "$TMPD/ipk" app-menue)" "$1/menue.ipk"
}
[ -n "$2" ] || { sed -n 2,6p "$0"; exit 2; }
TMPD=$(mktemp -d "${TMPDIR:-/tmp}/siriremote-paket.XXXXXX"); trap 'rm -rf "${TMPD:?}"' EXIT
[ "$1" = packen ] && { packen "$2"; exit; }
echo "$2" | grep -Eq '^[0-9]+(\.[0-9]+){3}$' || { echo "Bitte die IP des TV angeben"; exit 2; }
SSH="ssh -o BatchMode=yes -o ConnectTimeout=8 root@$2"; R=/tmp/siriremote-paket; G=/tmp/siriremote-einrichtung.log; O=$TMPD/ausgabe
# Laeuft auf dem TV abgekoppelt weiter, auch wenn die Verbindung abreisst; hier nur mitlesen
lauf() {
  $SSH "rm -f $G; setsid sh $1 </dev/null >$G 2>&1 &"
  n=0; while [ $n -lt 300 ]; do sleep 3; n=$((n+3)); $SSH "cat $G" > "$O" 2>/dev/null || continue; grep -q '^ENDE ' "$O" && break; done
  cat "$O"; grep -q '^ENDE 0' "$O"
}
case "$1" in
  pruefen)
    # webOS 4 braucht dafuer auch den Ordner webos4: kurz nach /tmp (Arbeitsspeicher) und wieder weg
    if $SSH 'grep -q "release 4\." /etc/starfish-release'; then
      COPYFILE_DISABLE=1 tar -cf - webos4 einrichtung/pruefen.sh | $SSH 'd=$(mktemp -d /tmp/siriremote-pruefen.XXXXXX) && tar -C "$d" -xf - && chmod 755 "$d"/webos4/* && sh "$d/einrichtung/pruefen.sh"; c=$?; rm -rf "${d:?}"; exit $c'
    else $SSH 'sh -s' < einrichtung/pruefen.sh; fi ;;
  installieren)
    case "$3" in ''|--ungeprueft) ;; *) echo "Unbekannt: $3"; exit 2 ;; esac
    packen "$TMPD/siriremote-paket"
    $SSH 'rm -rf /tmp/siriremote-paket'; COPYFILE_DISABLE=1 tar -C "$TMPD" -cf - siriremote-paket | $SSH "tar -C /tmp -xf -"
    lauf "$R/einrichtung/installieren.sh $3" && c=0 || c=1; $SSH 'rm -rf /tmp/siriremote-paket'; exit $c ;;
  entfernen)
    $SSH "cp /home/root/siriremote-sicherung/entfernen.sh /tmp/siriremote-entfernen.sh" || { echo "Keine Installation von installieren.sh gefunden"; exit 1; }
    lauf /tmp/siriremote-entfernen.sh && c=0 || c=1; $SSH 'rm -f /tmp/siriremote-entfernen.sh'; exit $c ;;
  *) sed -n 2,6p "$0"; exit 2 ;;
esac
