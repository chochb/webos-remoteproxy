# Notifiche

[English](Notifications.md) · [Deutsch](Notifications.de.md) · [Français](Notifications.fr.md) · [Español](Notifications.es.md) · Italiano · [Nederlands](Notifications.nl.md) · [Polski](Notifications.pl.md)

Home Assistant mostra un messaggio sopra l’immagine, con fino a quattro azioni tra cui scegliere.

![Notifica con azioni](../images/en/notification.webp)

1. Il televisore deve essere [collegato a Home Assistant](Home-Assistant.it.md).
2. Appare una piccola notifica. Il telecomando continua a controllare il film.
3. Il tasto Siri apre le azioni, le frecce e OK ne scelgono una, Indietro chiude.

> [!TIP]
> “Mostra un esempio sul televisore” nell’app in “Notifiche” funziona senza automazione.

## Inviare una notifica

`<device>` è il nome del dispositivo ESPHome con i trattini bassi. Vanno indicati tutti i campi di un’azione. I loro nomi sono in tedesco.

| Azione | Campi |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | in più `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Campo | Significato |
|---|---|
| `titel` | titolo |
| `text` | messaggio |
| `aktionen` | fino a quattro azioni, ciascuna `ID\|Testo` o solo `Testo` |
| `kennung` | identificativo; una nuova notifica con lo stesso identificativo sostituisce la precedente |
| `sekunden` | da 5 a 300 secondi, `0` usa la durata impostata nell’app |
| `symbol` | `glocke` (campana), `garage`, `licht` (luce), `kamera` (telecamera), `wetter` (meteo), `timer`, `info`, `schloss` (serratura), `musik`, `film`, `haus` (casa), `akku` (batteria) e altri; un nome sconosciuto mostra una campana |

```yaml
alias: Garage ancora aperto
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: Il garage è ancora aperto
      text: Da 20 minuti
      aktionen: ["CLOSE|Chiudi il garage", "Ignora"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Reagire alla risposta

La risposta arriva come evento `esphome.siri_remote_mitteilung`:

```yaml
alias: Chiudere il garage dal televisore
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

L’evento contiene `kennung`, `titel`, `aktion` (identificativo dell’azione scelta) ed `ergebnis`:

| `ergebnis` | Significato |
|---|---|
| `aktion` | è stata scelta un’azione |
| `geschlossen` | chiusa |
| `abgelaufen` | scaduta |
| `ersetzt` | sostituita da una nuova con lo stesso identificativo |
| `entfernt` | rimossa da Home Assistant |
| `nicht_gezeigt` | non mostrata, per esempio perché il televisore è spento o le notifiche sono disattivate |

## Aspetto

Nell’app in “Notifiche”: design (Siri Remote, Home Assistant o standard LG), dimensione (piccola, media o grande, non per lo standard LG) e durata dell’avviso.

Fino a 10 notifiche restano in attesa, per 10 minuti al massimo. Il videocitofono ha la precedenza.
