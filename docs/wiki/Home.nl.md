# RemoteProxy-wiki

[English](Home.md) · [Deutsch](Home.de.md) · [Français](Home.fr.md) · [Español](Home.es.md) · [Italiano](Home.it.md) · Nederlands · [Polski](Home.pl.md)

Gebruik je Apple Siri Remotes rechtstreeks op je geroote LG-tv, zonder extra hardware. Deze wiki beschrijft versie 1.5.0.

![Meerdere Siri Remotes bedienen de LG, een Apple TV en HDMI-CEC-apparaten](../images/en/overview.webp)

| Ik wil … | Pagina |
|---|---|
| RemoteProxy installeren | [Installatie](Installation.nl.md) |
| een Siri Remote koppelen of teruggeven aan de Apple TV | [Afstandsbedieningen koppelen](Pairing.nl.md) |
| wijzigen wat een toets of een tik doet | [Toetsen en touchpad](Buttons-and-Touchpad.nl.md) |
| snel apps en ingangen openen | [Snelkoppelingen en favorieten](Shortcuts-and-Favorites.nl.md) |
| vloeiend vegen op de Apple TV of het volume van HomePods regelen | [Apple TV](Apple-TV.nl.md) |
| een console, receiver of speler bedienen | [HDMI-apparaten](HDMI-Devices.nl.md) |
| met Siri of Home Assistant praten of tekst dicteren | [Spraak](Voice.nl.md) |
| de tv met Home Assistant verbinden | [Home Assistant](Home-Assistant.nl.md) |
| meldingen met acties op de tv tonen | [Meldingen](Notifications.nl.md) |
| zien wie er aanbelt en opnemen (experimenteel) | [Videodeurbel](Video-Doorbell.nl.md) |
| een instelling en de standaardwaarde opzoeken | [Alle instellingen](Settings.nl.md) |
| RemoteProxy bijwerken of verwijderen | [Bijwerken en verwijderen](Updating-and-Uninstalling.nl.md) |
| een probleem oplossen | [Problemen oplossen](Troubleshooting.nl.md) |
| een probleem melden | [Een probleem melden](Reporting-Issues.nl.md) |

> [!WARNING]
> RemoteProxy heeft root nodig en plaatst een filter in de Bluetooth-dienst van de tv. Een fout daarin schakelt ook de Magic Remote uit. Zet SSH aan vóór de installatie en zorg dat je de [weg terug](Updating-and-Uninstalling.nl.md#verwijderen) kent.

<details>
<summary>Geteste apparaten</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote 1e generatie, zwart (met en zonder witte ring) | ✅ | ✅ |
| Siri Remote 2e generatie, zilver, Lightning | ✅ | ✅ |
| Siri Remote 3e generatie, zilver, USB-C | ✅ | ✅ |

Andere modellen kunnen werken, maar zijn niet geprobeerd. Nodig zijn een Bluetooth-chip van MediaTek en een 32-bits ARM-Bluetooth-dienst met soft float. “Controleren” in de app herkent dit en verandert niets.

</details>

<details>
<summary>Hoe het werkt</summary>

- Een **filter** in de Bluetooth-dienst laat de Siri Remotes met de tv verbinden.
- Een **dienst** op de tv geeft de toetsen door: aan de LG, via het netwerk aan de Apple TV of via HDMI-CEC aan andere apparaten.
- De **app** bevat de installatie en alle instellingen. Die openen ook in een browser in je thuisnetwerk.
- Meer in de [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md) (Engels).

</details>

Geen product van Apple of LG.
