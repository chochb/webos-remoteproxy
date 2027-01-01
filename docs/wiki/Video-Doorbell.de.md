# Video-Klingel (experimentell)

[English](Video-Doorbell.md) · Deutsch · [Français](Video-Doorbell.fr.md) · [Español](Video-Doorbell.es.md) · [Italiano](Video-Doorbell.it.md) · [Nederlands](Video-Doorbell.nl.md) · [Polski](Video-Doorbell.pl.md)

Klingelt es, erscheint das Kamerabild über dem Film. Mit der Remote kannst du sprechen und die Tür öffnen.

![Video-Klingel](../images/de/doorbell.webp)

> [!NOTE]
> Experimentell: Hinweis, Testbild, Film anhalten und Testton sind am Fernseher geprüft, ein echtes Klingeln nicht.

## Voraussetzungen

- Der Fernseher ist mit [Home Assistant](Home-Assistant.de.md) verbunden, sein ESPHome-Eintrag darf Aktionen ausführen
- Ein Klingelsensor in Home Assistant (`binary_sensor` oder `input_boolean`), der beim Klingeln angeht
- Eine Kamera mit RTSP-Adresse ohne Anmeldung: H.264 Baseline, für Ton PCMA (G.711 A-law)
- Zum Öffnen der Tür: eine beliebige `button`-Entität
- Zum Sprechen: die Integration ABB Welcome (`abb_welcome`)

## Einrichten

1. In der App „Video-Klingel“ öffnen und „Klingel einrichten“ wählen.
2. „Klingel suchen“ übernimmt Sensor, Türöffner und, falls vorhanden, die Kamera aus Home Assistant. Du kannst sie auch selbst wählen.
3. Die App prüft jeden Schritt, ohne zu klingeln und ohne die Tür zu öffnen. Danach die Klingel einschalten.

## Bedienen

| Aktion | Taste |
|---|---|
| Rangehen | Siri |
| Sprechen | Siri halten, der Satz kommt nach dem Loslassen an der Tür an |
| Tür öffnen | TV eine Sekunde halten |
| Auflegen | Zurück |

- Der Hinweis bleibt 30 Sekunden, das Livebild höchstens 2 Minuten.
- Der Film auf dem Apple TV pausiert und läuft nach dem Auflegen weiter (braucht die Steuerung übers Netz).
- Der Tonausgang geht kurz auf PCM. Sonst ist die Tür bei „Pass Through“ nicht zu hören.
