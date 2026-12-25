# Siri Remote 2./3. Gen – Protokoll (Stand 2026-12-21)

Quellen: zanneth/siriremote (Rust, `protocol.rs`, `remote.rs`), azais-corentin/siri-remote (Rust,
`decoder.rs`, `session.rs`, `bluez/hid.rs`). Beide nur für 3. Gen (004c:0315) belegt; 2. Gen (A2540)
**nicht verifiziert**. Yanndroid/SiriRemote-Linux betrifft die Remote des Apple TV 4. Gen (1. Gen Remote)
und passt nicht zu unserem Modell.

## Eigene Beobachtungen am CX (A2540, 2. Gen)
- Advertising im Pairing-Modus: `03 19 C0 03` (Appearance 0x03C0 HID) · `03 02 12 18` (UUID 0x1812) ·
  `12 FF 4C 00 07 0D 02 14 03 02 <6 Byte Adresse> 44 48 46`
  → Apple Typ 0x07, Identitätsadresse der Remote, Suffix "DHF".
  3. Gen laut Quellen: `07 0D 02 15 03 02 <addr> 4F 50 50` ("OPP"). Byte 0x14 vs 0x15 = vermutlich Modell.
- Adresse rotiert (Resolvable Private Address), ca. alle 20 s.
- Nach Kopplung: anderes Apple-0x07-Advertising (`07 11 08 …`), webOS ordnet es der gekoppelten Adresse zu
  (IRK-Auflösung funktioniert offenbar).
- Kopplung per `adapter/pair` gelingt (~1 s, BONDED, Name = Seriennummer).
  ~1,3 s danach trennt die Remote (HCI reason 0x13, remote user terminated). `hid/connect` bleibt ohne Ergebnis.

## Protokoll laut Quellen (3. Gen)
- Pairing/Link übernimmt der BT-Stack; Daten kommen als **GATT-Notifications** der HID-Report-
  Charakteristiken (0x2A4D im Dienst 0x1812), nicht über den HID-Host. BlueZ' `hogp`-Plugin muss
  dafür **deaktiviert** werden (es blockiert sonst den Schreibzugriff).
- Report-Zuordnung über Report-Reference-Deskriptor 0x2908: Byte0 = Report-ID, Byte1 = Typ
  (1 Input, 2 Output, 3 Feature).
- **Input-Enable**: `0xAF` in jede beschreibbare Nicht-Input-Report-Charakteristik schreiben, *nachdem*
  Notifications der Input-Reports aktiviert sind. Ohne das bleibt die Remote stumm.
- Input-Reports:
  - `0xFB` Tasten, 2 Byte LE-Bitmaske:
    0x0001 TV · 0x0002 Lauter · 0x0004 Leiser · 0x0008 Select (Clickpad-Mitte) · 0x0010 Power ·
    0x0020 Siri · 0x0040 Zurück · 0x0080 Stumm · 0x0100 Play/Pause · 0x0200 Hoch · 0x0400 Rechts ·
    0x0800 Runter · 0x1000 Links
  - `0xFC` Touch, 11 Byte (1 Finger) / 18 Byte (2 Finger): [0]=0x32, [1..2] Sequenz LE, [3] Header,
    Slot = 7 Byte: packed=b0|b1<<8|b2<<16; x=sext12(packed&0xfff); y=sext12(packed>>12&0xfff);
    b3/b4 Ellipse, b5 Druck (0 = abgehoben), b6 Flags (bit1 Hover, bits5-7 Winkel).
    Testvektor: `32 20 0c 01 9f ee c0 5b 29 09 e4` → x=-353, y=-1010, Druck 0x09 (eigener Mitschnitt, 2. Gen).
  - `0xFA` Mikrofon (nur bei gehaltener Siri-Taste): Opus CELT-only WB, 20 ms, 48 kHz mono.
- Batterie 0x2A19 (Prozent), Power 0x2A1A (0xAB lädt, 0xAF entlädt, 0xBB eingesteckt).
- Keine Keepalive-Writes; Reconnect, sobald die Remote durch Tastendruck aufwacht.

## Ergebnis am CX (A2540, bestätigt 2026-12-21)
- Die Tastenbelegung oben stimmt auch für die 2. Gen. Bestätigt: alle Tasten außer Power.
- **0xAF ist nicht nötig.** Die Remote sendet, sobald die Report-CCCDs geschrieben sind.
- GATT-Handles: 0x36 Mikrofon (0xFA), 0x3a Tasten (0xFB), 0x3e Touch (0xFC); CCCD jeweils Handle + 1.
- Touchpad: Mitte etwa (-340, -400), Radius etwa 610, nicht 0/0.
- `hidraw` ist kein Weg: Die Report-Map (38 Byte) kennt 0xFB/0xFC nicht, der Kernel verwirft die Reports.
- Die bluetooth2-GATT-API ist auch keiner: LGs HID-Host hält die Verbindung.
- Lösung: HCI-Filter (`hcifilter/hcifilter.c`, Begründung im Dateikopf), Ausgabe auf `/tmp/hcifilter.sock`.
