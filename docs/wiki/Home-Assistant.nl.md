# Home Assistant

[English](Home-Assistant.md) · [Deutsch](Home-Assistant.de.md) · [Français](Home-Assistant.fr.md) · [Español](Home-Assistant.es.md) · [Italiano](Home-Assistant.it.md) · Nederlands · [Polski](Home-Assistant.pl.md)

De tv verschijnt in Home Assistant als ESPHome-apparaat, met spraak, meldingen, updates en videodeurbel.

## Verbinden

1. Open in de app op de tv “Home Assistant” en kies “Verbinden met Home Assistant”. De tv wacht dan 5 minuten.
2. Open in Home Assistant “Instellingen” › “Apparaten & diensten”. Voeg bij de ontdekte apparaten “Siri Remote” toe.
3. Staat het er niet bij? Voeg de ESPHome-integratie met de hand toe, met het adres van de tv en poort 6053.
4. Sta voor dicteren en de videodeurbel in de opties van het ESPHome-item toe dat het apparaat acties uitvoert.

- Home Assistant maakt de versleutelingssleutel zelf. Daarna accepteert de tv alleen nog deze Home Assistant.
- Heeft Home Assistant een nieuw adres, kies dan “Opnieuw verbinden” in de app.

## Wat je ermee kunt

| Functie | Pagina |
|---|---|
| Met Assist praten en dicteren | [Spraak](Voice.nl.md) |
| Meldingen met acties tonen | [Meldingen](Notifications.nl.md) |
| De deur zien en openen (experimenteel) | [Videodeurbel](Video-Doorbell.nl.md) |
| Updates installeren | [Bijwerken](Updating-and-Uninstalling.nl.md#vanuit-home-assistant) |
| Aankondigingen | `assist_satellite.announce` toont een bericht op de tv |
