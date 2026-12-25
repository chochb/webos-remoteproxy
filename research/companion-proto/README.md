# companion-proto

Prototyp: Apple TV per Companion-Protokoll steuern, reines JavaScript ohne npm-Pakete,
Zielplattform node 8.12 (webOS 5.6). Hintergrund und Bewertung: [../companion.md](../companion.md).

## Aufbau

Die Bibliothek liegt nur noch in `daemon/companion/`; Werkzeug und Tests hier benutzen sie von dort.

| Datei | Inhalt |
|---|---|
| `daemon/companion/bignum.js` | Ganzzahlarithmetik ohne BigInt; `modPow` nativ über `crypto.createDiffieHellman` |
| `daemon/companion/chacha20poly1305.js` | AEAD nach RFC 8439 (JS, nutzt nativ falls vorhanden; `COMPANION_PURE_JS=1` erzwingt JS) |
| `daemon/companion/curve25519.js` | X25519 und Ed25519 (Feldarithmetik nach TweetNaCl-Muster) |
| `daemon/companion/hkdf.js` | HKDF-SHA512 |
| `daemon/companion/srp.js` | SRP-6a-Client (3072 Bit, SHA-512, HAP-Variante) |
| `daemon/companion/tlv8.js`, `daemon/companion/opack.js` | Kodierungen für Pairing-Daten bzw. Nachrichten |
| `daemon/companion/mdns.js` | mDNS-Suche nach `_companion-link._tcp` |
| `daemon/companion/companion.js` | Frames, Verschlüsselung, Pair-Setup, Pair-Verify, Sitzung, HID-Tasten |
| `bin/atv.js` | CLI: `scan`, `pair`, `verify`, `press <Taste> [single\|double\|hold]` |
| `test/*` | Tests (siehe unten) |

## Benutzung (vom Mac aus)

```bash
node bin/atv.js scan
```

```bash
node bin/atv.js pair --name Wohnzimmer
```

Der Apple TV zeigt eine PIN, die im Terminal eingegeben wird. Die Zugangsdaten landen in
`creds/credentials.json` (Modus 0600, durch `.gitignore` ausgeschlossen) und werden nicht ausgegeben.

```bash
node bin/atv.js press Menu
```

`--debug` zeigt Frames und Nachrichten (ohne Schlüsselmaterial; Bytefelder nur als Länge).

## Tests

```bash
node test/test-crypto.js
```
Vergleicht bignum, ChaCha20-Poly1305, X25519, Ed25519, HKDF mit dem nativen crypto (braucht node ≥ 16).

```bash
COMPANION_PURE_JS=1 node test/test-vectors.js
```
Feste Vektoren (RFC 8439, RFC 7748, RFC 8032, HAP-SRP-Vektor aus der HAP-Spezifikation 5.5.2), OPACK, TLV8. Sollte unter node 8 laufen.

```bash
COMPANION_PURE_JS=1 node test/test-e2e.js
```
Pairing, Verify, Sitzung und Menu-Taste gegen einen simulierten Apple TV (nur Selbstkonsistenz).

```bash
node --expose-internals test/check-es2017.js
```
Syntaxprüfung auf ECMAScript 2017 plus Suche nach APIs, die node 8 fehlen.
