# Meldingen

[English](Notifications.md) · [Deutsch](Notifications.de.md) · [Français](Notifications.fr.md) · [Español](Notifications.es.md) · [Italiano](Notifications.it.md) · Nederlands · [Polski](Notifications.pl.md)

Home Assistant toont een melding over het beeld, met maximaal vier acties om uit te kiezen.

![Melding met acties](../images/en/notification.webp)

1. De tv moet [met Home Assistant verbonden](Home-Assistant.nl.md) zijn.
2. Er verschijnt een kleine melding. De afstandsbediening blijft de film bedienen.
3. De Siri-knop opent de acties, met de pijlen en OK kies je er een, Terug sluit.

> [!TIP]
> “Voorbeeld op de tv tonen” in de app onder “Meldingen” werkt zonder automatisering.

## Een melding sturen

`<device>` is de naam van het ESPHome-apparaat met underscores. Alle velden van een actie moeten zijn ingevuld. De namen zijn Duits.

| Actie | Velden |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | ook `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Veld | Betekenis |
|---|---|
| `titel` | titel |
| `text` | bericht |
| `aktionen` | maximaal vier acties, elk `ID\|Tekst` of alleen `Tekst` |
| `kennung` | ID; een nieuwe melding met dezelfde ID vervangt de oude |
| `sekunden` | 5 tot 300 seconden, `0` gebruikt de duur uit de app |
| `symbol` | `glocke` (bel), `garage`, `licht`, `kamera` (camera), `wetter` (weer), `timer`, `info`, `schloss` (slot), `musik`, `film`, `haus` (huis), `akku` (batterij) en meer; een onbekende naam toont een bel |

```yaml
alias: Garage nog open
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: De garage is nog open
      text: Al 20 minuten
      aktionen: ["CLOSE|Garage sluiten", "Negeren"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Op het antwoord reageren

Het antwoord komt terug als gebeurtenis `esphome.siri_remote_mitteilung`:

```yaml
alias: Garage vanaf de tv sluiten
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

De gebeurtenis bevat `kennung`, `titel`, `aktion` (ID van de gekozen actie) en `ergebnis`:

| `ergebnis` | Betekenis |
|---|---|
| `aktion` | er is een actie gekozen |
| `geschlossen` | gesloten |
| `abgelaufen` | verlopen |
| `ersetzt` | vervangen door een nieuwe met dezelfde ID |
| `entfernt` | verwijderd door Home Assistant |
| `nicht_gezeigt` | niet getoond, bijvoorbeeld omdat de tv uit is of meldingen uitstaan |

## Weergave

In de app onder “Meldingen”: design (Siri Remote, Home Assistant of LG-standaard), grootte (klein, middel of groot, niet bij LG-standaard) en hoelang een melding blijft staan.

Maximaal 10 meldingen wachten op hun beurt, hooguit 10 minuten. De videodeurbel gaat voor.
