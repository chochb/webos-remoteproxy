# Companion-Protokoll direkt vom TV: Recherche und Prototyp

Stand: 21.12.2026. Ziel: Tastendrücke der Siri Remote vom webOS-Daemon (node v8.12.0, keine
nativen Addons, kein Python) direkt an den Apple TV senden, ohne Home Assistant.

Markierungen: **[belegt]** = aus Quelltext/Spezifikation gelesen oder durch Test bestätigt,
**[Annahme]** = plausibel, aber nicht geprüft, **[offen]** = muss noch geklärt werden.

## 1. Kurzfazit

- Die direkte Variante ist technisch machbar. Alle nötigen Kryptoprimitive lassen sich in reinem
  JavaScript abdecken, das sich unter node 8 parsen lässt. Ein Prototyp mit rund 1.650 Zeilen
  Bibliothekscode plus 165 Zeilen CLI (ohne Tests) liegt unter [companion-proto/](companion-proto/).
- **Getestet:** Kryptobausteine gegen RFC-Testvektoren, den SRP-Testvektor der HAP-Spezifikation
  und das native crypto von node 18; der gesamte Ablauf (Pairing, Verify, Sitzung, Menu-Taste)
  gegen einen simulierten Apple TV; mDNS-Discovery gegen das echte LAN (Apple TV im Testnetz,
  AppleTV14,1, Port 49153, `rpFl=0x36782` → PIN-Pairing laut pyatv-Logik möglich).
- **Nicht getestet:** Pairing und Befehle gegen den echten Apple TV (dazu muss jemand die PIN vom
  Bildschirm eingeben) und die Ausführung unter node 8.12 (geprüft ist nur die ES2017-Syntax und
  das Fehlen bekannter neuerer APIs, nicht ein Lauf auf node 8).

## 2. Protokollablauf

Quelle, soweit nicht anders vermerkt: pyatv (`pyatv/protocols/companion/{connection,protocol,api,auth,__init__}.py`,
`pyatv/auth/{hap_srp,hap_tlv8,hap_pairing}.py`, `pyatv/support/{opack,chacha20}.py`), Stand master Dezember 2026. **[belegt]**

### 2.1 Discovery

- mDNS-Dienst `_companion-link._tcp.local`. Port kommt aus dem SRV-Record (beim Apple TV im LAN: 49153).
- TXT-Felder (im LAN beobachtet): `rpMd` (Modell, z. B. `AppleTV14,1`), `rpFl` (Flags, hex), `rpHN`, `rpHA`, `rpAD`, `rpHI`, `rpBA`, `rpVr`, `rpMac`.
  pyatv liest den Schlüssel als `rpfl`; im Netz heißt er `rpFl` (pyatv normalisiert vermutlich die Groß-/Kleinschreibung **[Annahme]**).
- pyatv-Logik für Pairing: `rpFl & 0x04` → Pairing deaktiviert; `rpFl & 0x4000` → PIN-Pairing möglich.
- HomePods und Macs bieten den Dienst ebenfalls an; Apple TVs erkennt man an `rpMd=AppleTV…`.
- Prototyp: eigene mDNS-Anfrage als „Legacy Unicast“ (Absenderport ≠ 5353, RFC 6762 §6.7), damit Port 5353 nicht
  gebunden werden muss. Im LAN geprüft; ein einzelner Lauf lieferte einmal nichts, die folgenden Läufe alle zehn Geräte.

### 2.2 Verbindung und Frames

- TCP zum Companion-Port. Frame = 1 Byte Typ + 3 Byte Länge (big-endian) + Nutzdaten.
- Frame-Typen: `PS_Start=3`, `PS_Next=4` (Pair-Setup), `PV_Start=5`, `PV_Next=6` (Pair-Verify),
  `U_OPACK=7`, `E_OPACK=8` (verschlüsselte Nachrichten), `P_OPACK=9`, weitere für Sessions/Family.
- Nutzdaten sind OPACK-kodiert (Apples binäres Format, ähnlich einer kompakten Plist).
- Nach erfolgreichem Pair-Verify wird jeder Frame mit Nutzdaten verschlüsselt: ChaCha20-Poly1305,
  Nonce = 12 Byte Zähler little-endian (getrennte Zähler je Richtung, Start 0), AAD = der 4-Byte-Header,
  Längenfeld enthält das 16-Byte-Tag. Schlüssel: `HKDF-SHA512(shared, salt="", info="ClientEncrypt-main")`
  zum Senden, `"ServerEncrypt-main"` zum Empfangen.

### 2.3 Pair-Setup (einmalig, PIN)

HAP-Pairing (SRP-6a, 3072-Bit-Gruppe aus RFC 5054, g = 5, SHA-512, Benutzer `Pair-Setup`, Passwort = PIN),
die TLV8-Daten stecken in OPACK-Dicts unter `_pd`:

| Schritt | Frame | Inhalt |
|---|---|---|
| M1 | PS_Start | `{_pd: TLV{Method=0, SeqNo=1}, _pwTy: 1}` → Apple TV zeigt PIN |
| M2 | PS_Next (vom ATV) | TLV{SeqNo=2, Salt, PublicKey=B} |
| M3 | PS_Next | `{_pd: TLV{SeqNo=3, PublicKey=A, Proof=M1}, _pwTy: 1}` |
| M4 | PS_Next (vom ATV) | TLV{SeqNo=4, Proof=M2} oder Error=2 bei falscher PIN |
| M5 | PS_Next | `{_pd: TLV{SeqNo=5, EncryptedData}, _pwTy: 1}`; verschlüsselt mit `HKDF(K, "Pair-Setup-Encrypt-Salt", "Pair-Setup-Encrypt-Info")`, Nonce `"\0\0\0\0PS-Msg05"`; innen TLV{Identifier=Client-UUID, PublicKey=Ed25519-ltpk, Signature, Name(0x11)=OPACK{name}}; signiert wird `HKDF(K,"Pair-Setup-Controller-Sign-Salt","…-Info") ‖ Identifier ‖ ltpk` |
| M6 | PS_Next (vom ATV) | verschlüsselt (Nonce `PS-Msg06`): TLV{Identifier=ATV-ID, PublicKey=ATV-ltpk, Signature} |

SRP-Formeln (aus HAP-NodeJS, gegen den HAP-Vektor geprüft **[belegt]**): k = H(N ‖ PAD(g)),
x = H(s ‖ H("Pair-Setup:" ‖ PIN)), u = H(PAD(A) ‖ PAD(B)), S = (B − k·gˣ)^(a+u·x) mod N, K = H(PAD(S)),
M1 = H(H(N)⊕H(g) ‖ H(I) ‖ s ‖ A ‖ B ‖ K), M2 = H(A ‖ M1 ‖ K).

Gespeichert werden (wie pyatv `HapCredentials`): ATV-ltpk, eigenes Ed25519-Seed (ltsk), ATV-ID, Client-ID.

### 2.4 Pair-Verify (bei jeder Verbindung)

| Schritt | Frame | Inhalt |
|---|---|---|
| M1 | PV_Start | `{_pd: TLV{SeqNo=1, PublicKey=X25519-pub}, _auTy: 4}` |
| M2 | PV_Next (vom ATV) | TLV{SeqNo=2, PublicKey=ATV-X25519, EncryptedData}; Schlüssel `HKDF(shared,"Pair-Verify-Encrypt-Salt","Pair-Verify-Encrypt-Info")`, Nonce `PV-Msg02`; innen ATV-ID + Signatur über `ATV-pub ‖ ATV-ID ‖ eigener pub` (prüfen mit ATV-ltpk) |
| M3 | PV_Next | `{_pd: TLV{SeqNo=3, EncryptedData}}`, Nonce `PV-Msg03`; innen Client-ID + Ed25519-Signatur über `eigener pub ‖ Client-ID ‖ ATV-pub` |
| M4 | PV_Next (vom ATV) | TLV{SeqNo=4}; danach Verschlüsselung einschalten |

### 2.5 Sitzung und Befehle

Nachrichten sind OPACK-Dicts `{_i: Name, _t: Typ, _c: Inhalt, _x: Transaktions-ID}`; `_t`: 1 = Event,
2 = Request, 3 = Response (Zuordnung über `_x`); Fehler stehen in `_em` (ggf. `_ec`).

pyatv-Reihenfolge beim Verbinden: `_systemInfo` → `_touchStart {_width:1000.0,_height:1000.0,_tFl:0}` →
`_sessionStart {_srvT:"com.apple.tvremoteservices", _sid:<zufällig 32 Bit>}` → (`TVRCSessionStart`, `_tiStart`,
`_interest` für Events; für reine Tasten vermutlich unnötig **[Annahme]**).

Tasten: Request `_hidC {_hBtS: 1 (gedrückt) | 2 (losgelassen), _hidC: Code}`. Codes: Up 1, Down 2, Left 3,
Right 4, Menu 5, Select 6, Home 7, VolumeUp 8, VolumeDown 9, Siri 10, Screensaver 11, Sleep 12, Wake 13,
PlayPause 14, ChannelIncrement 15, ChannelDecrement 16, Guide 17, PageUp 18, PageDown 19 (Kontrollzentrum öffnet pyatv mit PageDown).
pyatv: einfacher Druck = down+up ohne Pause, Halten = down, 1 s, up, Doppeldruck = 2× down+up.

Für die Siri-Remote-Weiterleitung passt das gut: Druck- und Loslass-Ereignis der echten Remote können
direkt als `_hBtS` 1/2 weitergereicht werden, Halten ergibt sich dann von selbst **[Annahme]**.

Medien: Request `_mcc {_mcc: Code, …}` (Play 1, Pause 2, Next 3, Previous 4, SkipBy 7 mit `_skpS` als float, …).
Touch/Swipe: Event `_hidT {_ns: ns seit _touchStart, _tFg: 1, _cx: 0–1000, _cy: 0–1000, _tPh: 1 Press | 3 Hold | 4 Release | 5 Click}`;
pyatv interpoliert Swipes in 16-ms-Schritten. Ein Mapping vom Touchpad der Siri Remote wäre damit möglich,
sofern deren Touch-Daten am TV überhaupt ankommen **[offen, Thema der Bluetooth-Sitzung]**.
Power: `Wake` (13) / `Sleep` (12) als HID-Taste.

## 3. Kryptoprimitive und node 8.12

node 8.12 bündelt OpenSSL 1.0.2 **[belegt für das offizielle node-Release; für den webOS-Build Annahme]**.
Das Fehlen von ChaCha20-Poly1305, X25519/Ed25519-KeyObjects, `crypto.hkdf` und BigInt ergibt sich aus den
node-Versionen, in denen diese eingeführt wurden. Der Prototyp prüft ChaCha20-Poly1305 zur Laufzeit
(`crypto.getCiphers()`), alles andere läuft immer in JS.

| Primitiv | Wofür | node 8.12 nativ | Quelle im Prototyp | Test |
|---|---|---|---|---|
| SHA-512, HMAC-SHA512 | SRP, HKDF, Ed25519 | ja (`createHash`, `createHmac`) | nativ | indirekt über alle Vektoren |
| HKDF-SHA512 | alle Schlüsselableitungen | nein (`crypto.hkdf` ab node 15) | `lib/hkdf.js` (≈20 Zeilen) | gegen `crypto.hkdfSync` (node 18) |
| ChaCha20-Poly1305 | Pairing-Daten, alle Frames | nein (braucht OpenSSL ≥ 1.1.0, in node ab 11.2) | `lib/chacha20poly1305.js` | RFC 8439 §2.8.2 + Zufallsvergleich mit nativ |
| X25519 | Pair-Verify | nein (KeyObject ab node 11.6/12) | `lib/curve25519.js` | RFC 7748 §6.1 + Vergleich mit nativ |
| Ed25519 | Signaturen Pair-Setup/-Verify | nein (ab node 12) | `lib/curve25519.js` | RFC 8032 Test 1/2 + Vergleich mit nativ |
| SRP-6a, 3072 Bit | Pair-Setup | kein BigInt (ab node 10.4) | `lib/bignum.js` + `lib/srp.js`; die 3072-Bit-Potenz läuft nativ über `crypto.createDiffieHellman(N).computeSecret()` (OpenSSL `BN_mod_exp`) | HAP-Spezifikation 5.5.2 (v, u, S, K) |
| Zufall | Schlüssel, IDs | ja (`randomBytes`) | nativ | – |

Gemessen auf dem Mac (node 18, reines JS): X25519 ≈ 1,8 ms, Ed25519 Signieren/Prüfen ≈ 7,5 ms, SRP-Client ≈ 6 ms,
ChaCha20-Poly1305 für 40 Byte ≈ 0,05 ms; Pair-Verify gegen den Simulator ≈ 45 ms. Auf dem TV (ARM, V8 aus node 8)
erwarte ich das Mehrfache, also grob 0,2–0,5 s für den Verbindungsaufbau und deutlich unter 1 ms Krypto je Taste **[Annahme]**.

Fertige reine JS-Bibliotheken (Alternative zur Eigenimplementierung, **nicht installiert und nicht geprüft**):
`tweetnacl` (X25519 und Ed25519, ES5, Public Domain; kein ChaCha20-Poly1305, nur XSalsa20-Poly1305),
`@stablelib/chacha20poly1305` u. a. (Tests/Kompilat-Ziel für node 8 wäre zu prüfen), `jsbn` für Big-Integer in ES5.
Ich habe eigenen Code geschrieben, weil das ohne Downloads auskommt und die Feldarithmetik ohnehin dem TweetNaCl-Muster
folgt. Der Code ist gegen Referenzen getestet, aber nicht auditiert und nicht streng seitenkanalfrei (`bignum.mod`);
für ein LAN-Gerät halte ich das für vertretbar **[Annahme]**.

Vorhandene JS-Ports des Companion-Protokolls (laut Websuche, **nicht geprüft**): `atv-companion` (npm, TypeScript,
node ≥ 18, nach eigener Angabe KI-generierter pyatv-Port), `node-appletv-remote`, `bare-appletv-remote`,
`@basmilius/apple-companion-link` (Monorepo `basmilius/apple-protocols`). Alle zielen auf aktuelle node-Versionen
und nutzen natives crypto; für node 8 taugen sie bestenfalls als Vergleichsquelle.

## 4. Prototyp

Siehe [companion-proto/README.md](companion-proto/README.md). Befehle (vom Mac aus):
`node bin/atv.js scan`, `node bin/atv.js pair --name "Apple TV"`, `node bin/atv.js press Menu`.
Zugangsdaten: `companion-proto/creds/credentials.json` (0600, per `.gitignore` ausgeschlossen, zusätzlich im pyatv-Format,
d. h. auch für Home Assistant/pyatv verwendbar **[Annahme]**).

Teststand am 21.12.2026:

| Test | Ergebnis |
|---|---|
| `test/test-crypto.js` (Vergleich mit nativem crypto, node 18) | bestanden |
| `test/test-vectors.js` (RFC-/HAP-Vektoren, mit `COMPANION_PURE_JS=1`) | bestanden (node 18) |
| `test/test-e2e.js` (simulierter Apple TV, auch falsche PIN) | bestanden (node 18, nativ und reines JS) |
| `test/check-es2017.js` (Syntax ES2017, Liste neuerer APIs) | bestanden |
| `bin/atv.js scan` im LAN | findet den Apple TV |
| `bin/atv.js pair` / `press Menu` gegen echten Apple TV | **nicht ausgeführt** (PIN-Eingabe nötig) |
| Lauf unter node 8.12 (Mac oder TV) | bestanden auf dem TV (v8.12.0): `test-vectors.js`, `test-e2e.js` mit `COMPANION_PURE_JS=1`; Pair-Verify 861 ms, Tastendruck 13 ms, beides gegen den Simulator |

## 5. Aufwand (Schätzung)

| Arbeitspaket | Aufwand |
|---|---|
| Pairing/Taste gegen echten Apple TV verifizieren, Abweichungen beheben | 0,5–1 Tag (mehr, falls tvOS vom pyatv-Verhalten abweicht) |
| Test unter node 8.12 (auf dem TV oder per node-8-Binary am Mac) | 0,5 Tag |
| Integration in den Daemon: dauerhafte Verbindung, Reconnect, Keepalive, Warteschlange für Tasten, Pairing-Ablauf über die HTTP-UI (PIN-Eingabe) | 2–3 Tage |
| Touchpad/Swipe-Weiterleitung (`_hidT`), falls Touchdaten verfügbar | 1–2 Tage |
| Summe bis zu einer belastbaren Tasten-Weiterleitung | ca. 3–5 Tage |

Die Variante über Home Assistant spart die Protokollarbeit, kostet aber pro Taste einen HTTP-/WebSocket-Aufruf an HA
und die Abhängigkeit vom HA-Server; Druck/Loslassen getrennt (für Halten) bietet `remote.send_command` dort nur über
`hold_secs`, nicht als echte Down/Up-Ereignisse **[Annahme, nicht geprüft]**.

## 6. Risiken

- **Abweichungen bei echtem tvOS:** Der simulierte Apple TV prüft nur Selbstkonsistenz. Details wie `_idsID` als Bytes
  (pyatv) vs. String, fehlende `_systemInfo`-Felder oder OPACK ohne Rückverweise könnten von tvOS anders behandelt werden.
- **SRP-Padding-Randfall:** Wenn A, B oder S mit einem Nullbyte beginnen (≈ 1/256), hängt das Ergebnis davon ab, ob
  gepolstert gehasht wird. Der Prototyp polstert wie HAP-NodeJS; schlägt das Pairing gelegentlich mit Error 2 fehl, ist das ein Kandidat.
- **node 8 auf webOS:** Der webOS-Build könnte gegen eine andere OpenSSL gelinkt sein (dann gäbe es evtl. sogar natives ChaCha20)
  oder `createDiffieHellman` mit 3072-Bit-Prime anders behandeln. Ungeprüft.
- **Performance auf dem TV:** Ed25519 in reinem JS ist auf schwacher ARM-CPU spürbar; betrifft nur den Verbindungsaufbau, nicht jede Taste.
- **Verbindungsverhalten:** Ob der Apple TV inaktive Verbindungen trennt, im Ruhezustand erreichbar bleibt und wie schnell ein
  Reconnect geht, ist offen. Ein Reconnect kostet ein Pair-Verify.
- **Pairing-Verwaltung:** Die Kopplung erscheint am Apple TV vermutlich unter „Fernbedienungen und Geräte“ **[Annahme]**;
  entfernt jemand sie dort, muss neu gepairt werden.
- **tvOS-Updates:** Apple kann das Protokoll ändern; pyatv ist der Maßstab, der Port muss dann nachgezogen werden.
- **Eigene Krypto:** gegen Referenzen getestet, aber nicht auditiert.

## 7. Offene Punkte

1. Pairing und `press Menu` gegen den echten Apple TV ausführen (PIN-Eingabe durch den Nutzer).
2. ~~Lauf unter node 8.12~~ erledigt am 21.12.2026, siehe Teststand.
3. Klären, welche Nachrichten wirklich nötig sind (ob `_systemInfo`/`_touchStart` für `_hidC` gebraucht werden).
4. Latenz Tastendruck → Reaktion am Apple TV messen (Ziel: wie eine normale Fernbedienung, < 100 ms).
5. Verhalten bei Ruhezustand/Aufwecken des Apple TV (Wake per `_hidC 13` oder HDMI-CEC).
6. mDNS auf dem TV: ob Legacy-Unicast-Anfragen dort funktionieren; sonst feste IP/Port aus der Konfiguration.
7. Touchpad-Ereignisse der Siri Remote: hängt vom Ergebnis der Bluetooth-Sitzung ab.
