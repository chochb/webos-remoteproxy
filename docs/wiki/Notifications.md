# Notifications

English · [Deutsch](Notifications.de.md) · [Français](Notifications.fr.md) · [Español](Notifications.es.md) · [Italiano](Notifications.it.md) · [Nederlands](Notifications.nl.md) · [Polski](Notifications.pl.md)

Home Assistant shows a message on top of the picture, with up to four actions to choose from.

![Notification with actions](../images/en/notification.webp)

1. The TV has to be [connected to Home Assistant](Home-Assistant.md).
2. A small notification appears. The remote keeps controlling the movie.
3. The Siri button opens the actions, the arrows and OK choose one, Back closes.

> [!TIP]
> “Show an example on the TV” in the app under “Notifications” works without an automation.

## Send a notification

`<device>` is the name of the ESPHome device with underscores. Every field of an action has to be given.

| Action | Fields |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | also `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Field | Meaning |
|---|---|
| `titel` | title |
| `text` | message |
| `aktionen` | up to four actions, each as `ID\|Text` or just `Text` |
| `kennung` | ID; a new notification with the same ID replaces the old one |
| `sekunden` | 5 to 300 seconds, `0` uses the duration set in the app |
| `symbol` | `glocke` (bell), `garage`, `licht` (light), `kamera` (camera), `wetter` (weather), `timer`, `info`, `schloss` (lock), `musik`, `film`, `haus` (house), `akku` (battery) and more; unknown names show a bell |

```yaml
alias: Garage still open
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: The garage is still open
      text: For 20 minutes
      aktionen: ["CLOSE|Close the garage", "Ignore"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## React to the answer

The answer comes back as the event `esphome.siri_remote_mitteilung`:

```yaml
alias: Close the garage from the TV
triggers:
  - trigger: event
    event_type: esphome.siri_remote_mitteilung
    event_data:
      kennung: garage
      aktion: CLOSE
actions:
  - action: cover.close_cover
    target:
      entity_id: cover.garage
```

The event contains `kennung`, `titel`, `aktion` (ID of the chosen action) and `ergebnis`:

| `ergebnis` | Meaning |
|---|---|
| `aktion` | an action was chosen |
| `geschlossen` | closed |
| `abgelaufen` | expired |
| `ersetzt` | replaced by a new one with the same ID |
| `entfernt` | removed by Home Assistant |
| `nicht_gezeigt` | not shown, for example because the TV is off or notifications are turned off |

## Look

In the app under “Notifications”: design (Siri Remote, Home Assistant or LG standard), size (small, medium or large, not for LG standard) and how long a notification stays.

Up to 10 notifications wait in line, for 10 minutes at most. The video doorbell goes first.
