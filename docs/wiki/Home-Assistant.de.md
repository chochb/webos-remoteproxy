# Home Assistant

[English](Home-Assistant.md) · Deutsch · [Français](Home-Assistant.fr.md) · [Español](Home-Assistant.es.md) · [Italiano](Home-Assistant.it.md) · [Nederlands](Home-Assistant.nl.md) · [Polski](Home-Assistant.pl.md)

Der Fernseher erscheint in Home Assistant als ESPHome-Gerät, mit Sprache, Mitteilungen, Updates und Video-Klingel.

## Verbinden

1. In der App am Fernseher „Home Assistant“ öffnen und „Mit Home Assistant verbinden“ wählen. Der Fernseher wartet dann 5 Minuten.
2. In Home Assistant „Einstellungen“ › „Geräte & Dienste“ öffnen. Unter „Entdeckt“ den Eintrag „Siri Remote“ hinzufügen.
3. Nicht zu sehen? Die Integration ESPHome von Hand hinzufügen, mit der Adresse des Fernsehers und Port 6053.
4. Für Diktat und Video-Klingel in den Optionen des ESPHome-Eintrags erlauben, dass das Gerät Aktionen ausführt.

- Den Schlüssel vergibt Home Assistant selbst. Danach nimmt der Fernseher nur noch dieses Home Assistant an.
- Hat Home Assistant eine neue Adresse, in der App „Neu verbinden“ wählen.

## Was damit geht

| Funktion | Seite |
|---|---|
| Mit Assist sprechen und diktieren | [Sprache](Voice.de.md) |
| Mitteilungen mit Aktionen zeigen | [Mitteilungen](Notifications.de.md) |
| Die Tür sehen und öffnen (experimentell) | [Video-Klingel](Video-Doorbell.de.md) |
| Updates installieren | [Aktualisieren](Updating-and-Uninstalling.de.md#über-home-assistant) |
| Ansagen | `assist_satellite.announce` zeigt einen Hinweis am Fernseher |
