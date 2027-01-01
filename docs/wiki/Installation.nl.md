# Installatie

[English](Installation.md) · [Deutsch](Installation.de.md) · [Français](Installation.fr.md) · [Español](Installation.es.md) · [Italiano](Installation.it.md) · Nederlands · [Polski](Installation.pl.md)

Installeer de app op een van de drie manieren en ga daarna verder op de tv.

## Vereisten

- LG-tv met webOS, root en het [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- SSH-server ingeschakeld in de instellingen van het Homebrew Channel, als weg terug
- Automatische updates van de tv uit: een firmware-update kan de roottoegang sluiten
- De Magic Remote bij de hand

## 1. App installeren

| Manier | Geschikt voor |
|---|---|
| [Homebrew Channel](#homebrew-channel) | rechtstreeks op de tv, zonder computer |
| [Dev Manager](#dev-manager) | een computer met grafische interface |
| [Script](#script) | een terminal op macOS, Linux of Windows met WSL |

### Homebrew Channel

Open de instellingen van het Homebrew Channel, kies “Add repository”, voer dit adres in en installeer RemoteProxy uit de lijst:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Download `io.github.chochb.remoteproxy_<version>_all.ipk` van de [nieuwste release](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Installeer [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) en voeg de tv toe. Verbindingsmodus: “Use SSH Server by Homebrew Channel (Requires rooted TV)”.
3. Klik onder “Apps” op “Install” en kies het bestand.

> [!WARNING]
> Installeer LG’s app “Developer Mode” niet op een geroote tv, die [kan het systeem beschadigen](https://www.webosbrew.org/pages/sdk-configuration). Je hebt hem niet nodig.

### Script

Vervang `<TV-IP>` door het adres van je tv:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- Het script downloadt de nieuwste release, vergelijkt de controlesom en installeert alleen de app.
- Zonder SSH-sleutel op de tv vraagt SSH om het rootwachtwoord.
- Een al gedownload pakket gebruiken: `sh install.sh <TV-IP> <package.ipk>`
- Andere SSH-poort: zet `RP_PORT=<port>` ervoor, standaard is 22.

## 2. Instellen op de tv

1. Open de app RemoteProxy met de Magic Remote.
2. Kies “Controleren”. Dit verandert niets.
3. Kies “Installeren”. Als iets mislukt, wordt de vorige toestand hersteld.
4. [Koppel de Siri Remote](Pairing.nl.md).

De begeleide installatie helpt daarna met de tv-instellingen, de [Apple TV](Apple-TV.nl.md) en [spraak](Voice.nl.md). Elk deel kun je later opnieuw openen.

## Tv-instellingen

De installatie toont de huidige waarden en wijzigt ze alleen als je op de knop drukt.

| Instelling | Waarde | Voor |
|---|---|---|
| SIMPLINK (HDMI-CEC) | aan | HDMI-apparaten en de Apple TV |
| Automatisch aan/uit via SIMPLINK | aan | HDMI-apparaten gaan met de tv aan en uit |
| Inschakelen via Bluetooth | aan | de tv inschakelen met de afstandsbediening, aangeboden op bijvoorbeeld de CX |
| Always-on | aan | hetzelfde, aangeboden op bijvoorbeeld de C5 |
| Automatische update | uit | behoudt root en RemoteProxy |
| ’s Nachts inschakelbaar | optioneel | anders gaat de C5 tussen 1 en ongeveer 6 uur helemaal uit; verbruikt meer stroom |

## Instellingen op telefoon of computer

Open `http://<TV-IP>:8765` en sta het verzoek op de tv toe, eenmalig of altijd. De code moet op beide schermen gelijk zijn. Verschijnt de vraag niet, kies dan “Pincode gebruiken”.

> [!WARNING]
> Poort 8765 is niet versleuteld. Stel hem nooit bloot aan internet.
