# Videodeurbel (experimenteel)

[English](Video-Doorbell.md) · [Deutsch](Video-Doorbell.de.md) · [Français](Video-Doorbell.fr.md) · [Español](Video-Doorbell.es.md) · [Italiano](Video-Doorbell.it.md) · Nederlands · [Polski](Video-Doorbell.pl.md)

Als er iemand aanbelt, verschijnt het camerabeeld over de film. Met de afstandsbediening kun je praten en de deur openen.

![Videodeurbel](../images/en/doorbell.webp)

> [!NOTE]
> Experimenteel: de melding, een testbeeld, het pauzeren van de film en een testgeluid zijn op een tv gecontroleerd, echt aanbellen niet.

## Vereisten

- De tv is verbonden met [Home Assistant](Home-Assistant.nl.md) en het ESPHome-item mag acties uitvoeren
- Een deurbelsensor in Home Assistant (`binary_sensor` of `input_boolean`) die aangaat als er iemand aanbelt
- Een camera met een RTSP-adres zonder aanmelding: H.264 Baseline, en PCMA (G.711 A-law) voor geluid
- Om de deur te openen: een willekeurige `button`-entiteit
- Om te praten: de integratie ABB Welcome (`abb_welcome`)

## Instellen

1. Open in de app “Videodeurbel” en kies “Deurbel instellen”.
2. “Deurbel zoeken” neemt de sensor, de deuropener en, als die er is, de camera over uit Home Assistant. Je kunt ze ook zelf kiezen.
3. De app controleert elke stap zonder aan te bellen en zonder de deur te openen. Zet daarna de deurbel aan.

## Gebruiken

| Actie | Toets |
|---|---|
| Opnemen | Siri |
| Praten | Siri ingedrukt houden; je zin klinkt bij de deur nadat je loslaat |
| Deur openen | TV één seconde ingedrukt houden |
| Ophangen | Terug |

- De melding blijft 30 seconden staan, het livebeeld hooguit 2 minuten.
- De film op de Apple TV pauzeert en gaat verder als je ophangt (vereist bediening via het netwerk).
- De geluidsuitgang schakelt even naar PCM. Anders is de deur bij “Pass Through” niet te horen.
