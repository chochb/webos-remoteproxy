# Mitteilungen

[English](Notifications.md) · Deutsch · [Français](Notifications.fr.md) · [Español](Notifications.es.md) · [Italiano](Notifications.it.md) · [Nederlands](Notifications.nl.md) · [Polski](Notifications.pl.md)

Home Assistant zeigt eine Mitteilung über dem Bild, mit bis zu vier Aktionen zur Auswahl.

![Mitteilung mit Aktionen](../images/de/notification.webp)

1. Der Fernseher muss [mit Home Assistant verbunden](Home-Assistant.de.md) sein.
2. Ein kleiner Hinweis erscheint. Die Remote steuert weiter den Film.
3. Die Siri-Taste öffnet die Aktionen, Pfeile und OK wählen, Zurück schließt.

> [!TIP]
> „Beispiel am Fernseher zeigen“ in der App unter „Mitteilungen“ geht ohne Automation.

## Mitteilung senden

`<gerät>` ist der Name des ESPHome-Geräts mit Unterstrichen. Es müssen immer alle Felder einer Aktion angegeben sein.

| Aktion | Felder |
|---|---|
| `esphome.<gerät>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<gerät>_mitteilung_erweitert` | dazu `symbol`, `kennung`, `sekunden` |
| `esphome.<gerät>_mitteilung_entfernen` | `kennung` |

| Feld | Bedeutung |
|---|---|
| `titel` | Titel |
| `text` | Nachricht |
| `aktionen` | bis zu vier Aktionen, je `KENNUNG\|Text` oder nur `Text` |
| `kennung` | eine neue Mitteilung mit gleicher Kennung ersetzt die alte |
| `sekunden` | 5 bis 300 Sekunden, `0` nimmt die Dauer aus der App |
| `symbol` | `glocke`, `garage`, `licht`, `kamera`, `wetter`, `timer`, `info`, `schloss`, `musik`, `film`, `haus`, `akku` und weitere; Unbekanntes wird zur Glocke |

```yaml
alias: Garage noch offen
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<gerät>_mitteilung_erweitert
    data:
      titel: Garage ist noch offen
      text: Seit 20 Minuten
      aktionen: ["ZU|Garage schließen", "Ignorieren"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Auf die Antwort reagieren

Die Antwort kommt als Ereignis `esphome.siri_remote_mitteilung`:

```yaml
alias: Garage vom Fernseher aus schließen
triggers:
  - trigger: event
    event_type: esphome.siri_remote_mitteilung
    event_data:
      kennung: garage
      aktion: ZU
actions:
  - action: cover.close_cover
    target:
      entity_id: cover.garage
```

Das Ereignis enthält `kennung`, `titel`, `aktion` (Kennung der gewählten Aktion) und `ergebnis`:

| `ergebnis` | Bedeutung |
|---|---|
| `aktion` | eine Aktion wurde gewählt |
| `geschlossen` | geschlossen |
| `abgelaufen` | Zeit abgelaufen |
| `ersetzt` | durch eine neue mit gleicher Kennung ersetzt |
| `entfernt` | von Home Assistant entfernt |
| `nicht_gezeigt` | nicht gezeigt, etwa weil der Fernseher aus ist oder Mitteilungen abgeschaltet sind |

## Aussehen

In der App unter „Mitteilungen“: Design (Siri Remote, Home Assistant oder LG-Standard), Größe (Klein, Mittel oder Groß, nicht bei LG-Standard) und wie lange ein Hinweis bleibt.

Bis zu 10 Mitteilungen warten, höchstens 10 Minuten. Die Video-Klingel geht vor.
