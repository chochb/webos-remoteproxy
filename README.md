# RemoteProxy

*funktioniert mit der Siri Remote*

Eine Apple Siri Remote direkt an einem gerooteten LG-TV mit webOS nutzen, ohne zusätzliche Hardware.
Der Fernseher verbindet sich per Bluetooth mit der Remote. Ein Daemon auf dem TV setzt die Tasten in LG-Tasten um
oder reicht sie über das Netz an einen Apple TV weiter.

**Version 1.0.1. Erprobt auf genau zwei Fernsehern, siehe [Geräte](#geräte).**

## Warnung
- Braucht Root und den [Homebrew Channel](https://www.webosbrew.org/).
- Ein Filter hängt sich per `LD_PRELOAD` in den Bluetooth-Dienst des TV. Ein Fehler dort legt auch die Magic Remote lahm.
  Vor der Einrichtung SSH einschalten und den [Rückweg](#entfernen) kennen.
- Port 8765 ist im Heimnetz erreichbar, ohne Verschlüsselung. Andere Geräte sehen ohne Freigabe nur Version und Sprache. Alles Weitere
  fragt am Fernseher nach: ablehnen, einmal oder dauerhaft erlauben. Erscheint die Frage nicht, geht auch eine PIN vom Fernseher. Den Port nie ins Internet freigeben.
- Benutzung auf eigene Gefahr, ohne Gewähr.

## Was es kann
- Tasten der Siri Remote am LG: Pfeile, OK, Zurück, Lautstärke, Stumm, Ein/Aus (lang drücken), Belegung einstellbar
- Tasten je HDMI-Gerät: TV, Play/Pause, Stumm sowie Zurück und OK lang mit CEC-Funktionen (Hauptmenü, Einstellungen, Info …) oder LG-Aktionen belegbar; dieselben Funktionen auch als Shortcut. Was ein Gerät ablehnt, merkt sich die App
- Lautstärke und Stumm wahlweise am Apple TV, etwa wenn der Ton über HomePods läuft
- Wischen auf dem Touchpad, als Pfeiltasten am LG und als Wischen am Apple TV
- Apple TV über das Companion-Protokoll steuern, Apps starten
- Langer Druck, Doppelklick, Shortcuts und Favoriten in einem eigenen Menü über dem Bild
- Akkustand, mehrere Remotes mit eigenen Namen und Einstellungen, einzelne Remotes sperren
- Siri-Taste: Siri auf dem Apple TV (über Apple Home gekoppelt) oder Sprachsatellit für Home Assistant (ESPHome-Protokoll, verschlüsselt), je Eingang und Geste wählbar, dazu Diktat in Textfelder
- Shortcuts als Rad mit Symbolen, Aussehen und Position einstellbar
- Video-Klingel am Fernseher: Bild, Sprechen, Tür öffnen (über Home Assistant und eine RTSP-Kamera)
- Mitteilungen mit Aktionen aus Home Assistant
- HDMI-Anschlüsse mit Symbol, eigenem Bild oder nachgeladenem Hersteller-Icon
- Live-Protokoll und Fehlerbericht ohne private Daten
- Bebilderte Einrichtung am TV oder im Browser
- Oberfläche in Deutsch, Englisch, Französisch, Niederländisch, Spanisch, Italienisch, Polnisch und Slowakisch (maschinell übersetzt, nicht von Muttersprachlern geprüft)

Nicht alles davon ist am Gerät durchgetestet. Offen sind vor allem die Video-Klingel mit echtem Klingeln und die erste Installation dieser Version auf einem Fernseher, auf dem sie noch nie lief.

## Geräte
| Fernseher | webOS | Stand |
|---|---|---|
| LG OLED55CX9LA | 5.6.0 | läuft mit 0.35.0. Mit 0.32.6 bestätigt: Sprache an Home Assistant mit beiden Remotes der 1. Generation, Lautstärke am Apple TV |
| LG OLED C5 (65") | 10.3.1 | läuft mit 1.0.1. Bestätigt unter anderem: Einschalten per Siri Remote, Lautstärke am Apple TV, Siri auf dem Apple TV, Shortcuts-Rad, Mitteilungen, Koppeln über die Einrichtung, Update aus der App. Zwischen 1 und etwa 6 Uhr schaltet er sich ganz ab. Mit der Option „Nachts einschaltbar“ (mehr Stromverbrauch) ließ er sich in der bisher geprüften Nacht einschalten |

Alle anderen Modelle sind ungeprüft. Nötig sind ein MediaTek-Bluetooth-Chip und ein Bluetooth-Dienst in ARM 32 Bit mit Soft-Float.
Die Prüfung vor der Einrichtung erkennt das und verändert dabei nichts.

Siri Remotes: 1. Generation (schwarz), 2. Generation (silber, Lightning) und silberne mit USB-C liefen schon an einem dieser Fernseher.

## Einrichten
1. Das Paket `siriremote.proxy_<Version>_all.ipk` über den Homebrew Channel installieren.
2. Magic Remote bereithalten und die App „RemoteProxy“ öffnen.
3. „Prüfen“ wählen. Passt der Fernseher, folgt „Einrichten“. Schlägt etwas fehl, wird der alte Zustand wiederhergestellt.
4. Danach in der App die Siri Remote koppeln. War sie an einem Apple TV gekoppelt, den Hinweisen genau folgen, sonst holt er sie zurück.

Nach einem Update über den Homebrew Channel bietet die App beim nächsten Öffnen „Aktualisieren“ an.

Ohne Homebrew-Paket, vom Rechner aus per SSH:
```sh
tools/anderer_tv.sh pruefen <TV-IP>
tools/anderer_tv.sh installieren <TV-IP>
```

## Entfernen
In der App unter „Einrichtung und System“ „Von diesem Fernseher entfernen“ wählen und die Mitteilung abwarten.
Danach die App im Homebrew Channel deinstallieren. Startet die Oberfläche nicht mehr, geht dasselbe per SSH:
```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```
Wer nur die App deinstalliert, behält Filter und Daemon.

Nur den Filter abschalten: `/home/root/siriremote/hcifilter/hcifilter_off.sh`

## Verbindungen nach außen
Für Logos von Apple-TV-Apps fragt der Daemon Apple (`itunes.apple.com`, `mzstatic.com`) nach den App-Kennungen. Wer in der App „Hersteller-Icons laden“ wählt, dessen Browser holt sie einmalig von `cdn.jsdelivr.net`. Sonst bleibt alles im Heimnetz.

## Bauen und testen
Braucht node, python3 und clang. zig wird per pip in `.venv-zig` geladen.
```sh
tools/build_filter.sh      # Filter für ARM, samt Simulationstests
tools/build_cec.sh
tools/test_alle.sh         # alle Tests am Rechner
tools/paket.sh             # dist/*.ipk und Manifest
```

## Aufbau
| Ordner | Inhalt |
|---|---|
| `hcifilter/` | Filter für `webos-bluetooth-service`, Begründung im Kopf von `hcifilter.c` |
| `daemon/` | node ab 8.12, ohne npm-Installation: Dekoder, Belegung, Apple TV, Weboberfläche |
| `app/`, `app-menue/` | webOS-Apps: Hülle mit Einrichtung, Menü über dem Bild |
| `einrichtung/` | prüfen, installieren, aktualisieren, entfernen (laufen auf dem TV) |
| `tools/` | Bauen und Einspielen; `tools/tv/` enthält die Koppelskripte |
| `research/` | Kommandozeile und Tests zum Companion-Protokoll (`daemon/companion/`) |
| `docs/` | Protokoll der Remote |

## Lizenz
MIT, siehe [LICENSE](LICENSE). Fremde Bestandteile und Quellen: [LIZENZEN.md](LIZENZEN.md).

Kein Produkt von Apple oder LG. „Siri“, „Siri Remote“ und „Apple TV“ sind Marken von Apple Inc. Logos von Herstellern liegen nicht bei.
