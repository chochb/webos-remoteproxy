# RemoteProxy Wiki

[English](Home.md) · Deutsch · [Français](Home.fr.md) · [Español](Home.es.md) · [Italiano](Home.it.md) · [Nederlands](Home.nl.md) · [Polski](Home.pl.md)

Apple Siri Remotes direkt am gerooteten LG-Fernseher nutzen, ohne Zusatzgerät. Dieses Wiki beschreibt Version 1.5.0.

![Mehrere Siri Remotes steuern den LG, einen Apple TV und HDMI-CEC-Geräte](../images/de/overview.webp)

| Ich möchte … | Seite |
|---|---|
| RemoteProxy installieren | [Installation](Installation.de.md) |
| eine Siri Remote koppeln oder dem Apple TV zurückgeben | [Remotes koppeln](Pairing.de.md) |
| ändern, was eine Taste oder ein Antippen macht | [Tasten und Touchpad](Buttons-and-Touchpad.de.md) |
| Apps und Eingänge schnell öffnen | [Shortcuts und Favoriten](Shortcuts-and-Favorites.de.md) |
| am Apple TV flüssig wischen oder HomePods regeln | [Apple TV](Apple-TV.de.md) |
| Konsole, Receiver oder Player steuern | [HDMI-Geräte](HDMI-Devices.de.md) |
| mit Siri oder Home Assistant sprechen oder Text diktieren | [Sprache](Voice.de.md) |
| den Fernseher mit Home Assistant verbinden | [Home Assistant](Home-Assistant.de.md) |
| Mitteilungen mit Aktionen am Fernseher zeigen | [Mitteilungen](Notifications.de.md) |
| die Türklingel sehen und annehmen (experimentell) | [Video-Klingel](Video-Doorbell.de.md) |
| eine Einstellung und ihre Vorgabe nachschlagen | [Alle Einstellungen](Settings.de.md) |
| RemoteProxy aktualisieren oder entfernen | [Aktualisieren und entfernen](Updating-and-Uninstalling.de.md) |
| ein Problem lösen | [Fehlersuche](Troubleshooting.de.md) |
| einen Fehler melden | [Fehler melden](Reporting-Issues.de.md) |

> [!WARNING]
> RemoteProxy braucht Root und hängt einen Filter in den Bluetooth-Dienst des Fernsehers. Ein Fehler dort legt auch die Magic Remote lahm. Vor der Einrichtung SSH einschalten und den [Rückweg](Updating-and-Uninstalling.de.md#entfernen) kennen.

<details>
<summary>Getestete Geräte</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote 1. Generation, schwarz (mit und ohne weißen Ring) | ✅ | ✅ |
| Siri Remote 2. Generation, silber, Lightning | ✅ | ✅ |
| Siri Remote 3. Generation, silber, USB-C | ✅ | ✅ |

Andere Modelle können gehen, sind aber nicht erprobt. Nötig sind ein Bluetooth-Chip von MediaTek und ein Bluetooth-Dienst in ARM 32 Bit mit Soft-Float. „Prüfen“ in der App erkennt das und ändert nichts.

</details>

<details>
<summary>Aufbau</summary>

- Ein **Filter** im Bluetooth-Dienst des Fernsehers lässt die Siri Remotes an den Fernseher.
- Ein **Daemon** auf dem Fernseher leitet die Tasten weiter: an den LG, übers Netz an den Apple TV oder per HDMI-CEC an andere Geräte.
- Die **App** enthält die Einrichtung und alle Einstellungen. Sie öffnen sich auch im Browser im Heimnetz.
- Mehr in der [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.de.md).

</details>

Kein Produkt von Apple oder LG.
