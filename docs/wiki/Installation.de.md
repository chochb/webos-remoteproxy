# Installation

[English](Installation.md) · Deutsch · [Français](Installation.fr.md) · [Español](Installation.es.md) · [Italiano](Installation.it.md) · [Nederlands](Installation.nl.md) · [Polski](Installation.pl.md)

Die App auf einem von drei Wegen installieren, danach geht es am Fernseher weiter.

## Voraussetzungen

- LG-Fernseher mit webOS, Root und [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- SSH-Server in den Einstellungen des Homebrew Channel eingeschaltet, als Rückweg
- Automatische Updates des Fernsehers aus: Ein Firmware-Update kann den Root-Zugang schließen
- Magic Remote griffbereit

## 1. App installieren

| Weg | Geeignet für |
|---|---|
| [Homebrew Channel](#homebrew-channel) | direkt am Fernseher, ohne Rechner |
| [Dev Manager](#dev-manager) | Rechner mit grafischer Oberfläche |
| [Skript](#skript) | Terminal unter macOS, Linux oder Windows mit WSL |

### Homebrew Channel

Im Homebrew Channel die Einstellungen öffnen, „Add repository“ wählen, diese Adresse eintragen und RemoteProxy aus der Liste installieren:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. `io.github.chochb.remoteproxy_<Version>_all.ipk` aus dem [neuesten Release](https://github.com/chochb/webos-remoteproxy/releases/latest) laden.
2. [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) installieren und den Fernseher hinzufügen. Verbindung: „Use SSH Server by Homebrew Channel (Requires rooted TV)“.
3. Unter „Apps“ auf „Install“ klicken und die Datei wählen.

> [!WARNING]
> LGs App „Developer Mode“ gehört nicht auf einen gerooteten Fernseher, sie [kann das System beschädigen](https://www.webosbrew.org/pages/sdk-configuration). Du brauchst sie nicht.

### Skript

`<TV-IP>` durch die Adresse deines Fernsehers ersetzen:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- Das Skript lädt das neueste Release, vergleicht die Prüfsumme und installiert nur die App.
- Ohne SSH-Schlüssel auf dem Fernseher fragt SSH nach dem Passwort von root.
- Vorhandenes Paket verwenden: `sh install.sh <TV-IP> <Paket.ipk>`
- Anderer SSH-Port: `RP_PORT=<Port>` davorsetzen, Vorgabe ist 22.

## 2. Am Fernseher einrichten

1. Die App „RemoteProxy“ mit der Magic Remote öffnen.
2. „Prüfen“ wählen. Das ändert nichts.
3. „Einrichten“ wählen. Schlägt etwas fehl, wird der vorige Zustand wiederhergestellt.
4. [Siri Remote koppeln](Pairing.de.md).

Die geführte Einrichtung hilft danach bei den Einstellungen des Fernsehers, beim [Apple TV](Apple-TV.de.md) und bei der [Sprache](Voice.de.md). Jeder Teil lässt sich später wieder öffnen.

## Einstellungen des Fernsehers

Die Einrichtung zeigt die aktuellen Werte und ändert sie nur auf Knopfdruck.

| Einstellung | Wert | Wofür |
|---|---|---|
| SIMPLINK (HDMI-CEC) | an | HDMI-Geräte und Apple TV |
| Automatisch ein/aus per SIMPLINK | an | HDMI-Geräte gehen mit dem Fernseher an und aus |
| Einschalten über Bluetooth | an | Einschalten mit der Remote, angeboten etwa am CX |
| Always-on | an | dasselbe, angeboten etwa am C5 |
| Automatische Updates | aus | erhält Root und RemoteProxy |
| Nachts einschaltbar | freiwillig | der C5 schaltet sonst zwischen 1 und etwa 6 Uhr ganz ab; braucht mehr Strom |

## Einstellungen am Handy oder Rechner

`http://<TV-IP>:8765` öffnen und die Anfrage am Fernseher erlauben, einmal oder dauerhaft. Der Code muss auf beiden Bildschirmen gleich sein. Erscheint die Frage nicht, „Stattdessen PIN verwenden“ wählen.

> [!WARNING]
> Port 8765 ist unverschlüsselt. Nie ins Internet freigeben.
