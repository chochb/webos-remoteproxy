# Installazione

[English](Installation.md) · [Deutsch](Installation.de.md) · [Français](Installation.fr.md) · [Español](Installation.es.md) · Italiano · [Nederlands](Installation.nl.md) · [Polski](Installation.pl.md)

Installa l’app in uno dei tre modi, poi continua sul televisore.

## Requisiti

- Televisore LG con webOS, root e [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- Server SSH attivato nelle impostazioni di Homebrew Channel, per poter tornare indietro
- Aggiornamenti automatici del televisore disattivati: un aggiornamento del firmware può chiudere l’accesso root
- Il Magic Remote a portata di mano

## 1. Installare l’app

| Modo | Adatto a |
|---|---|
| [Homebrew Channel](#homebrew-channel) | direttamente sul televisore, senza computer |
| [Dev Manager](#dev-manager) | un computer con interfaccia grafica |
| [Script](#script) | un terminale su macOS, Linux o Windows con WSL |

### Homebrew Channel

Apri le impostazioni di Homebrew Channel, scegli “Add repository”, inserisci questo indirizzo e installa RemoteProxy dall’elenco:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Scarica `io.github.chochb.remoteproxy_<version>_all.ipk` dall’[ultima versione](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Installa [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) e aggiungi il televisore. Modalità di connessione: “Use SSH Server by Homebrew Channel (Requires rooted TV)”.
3. In “Apps” fai clic su “Install” e scegli il file.

> [!WARNING]
> Non installare l’app “Developer Mode” di LG su un televisore con root, [può danneggiare il sistema](https://www.webosbrew.org/pages/sdk-configuration). Non ti serve.

### Script

Sostituisci `<TV-IP>` con l’indirizzo del tuo televisore:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- Lo script scarica l’ultima versione, confronta il checksum e installa solo l’app.
- Senza una chiave SSH sul televisore, SSH chiede la password di root.
- Usare un pacchetto già scaricato: `sh install.sh <TV-IP> <package.ipk>`
- Altra porta SSH: metti `RP_PORT=<port>` davanti, quella predefinita è 22.

## 2. Configurare sul televisore

1. Apri l’app RemoteProxy con il Magic Remote.
2. Scegli “Verifica”. Non cambia nulla.
3. Scegli “Installa”. Se qualcosa non riesce, viene ripristinato lo stato precedente.
4. [Abbina il Siri Remote](Pairing.it.md).

La configurazione guidata aiuta poi con le impostazioni del televisore, l’[Apple TV](Apple-TV.it.md) e la [voce](Voice.it.md). Ogni parte si può riaprire in seguito.

## Impostazioni del televisore

La configurazione mostra i valori attuali e li cambia solo quando premi il pulsante.

| Impostazione | Valore | Per |
|---|---|---|
| SIMPLINK (HDMI-CEC) | attivo | dispositivi HDMI e Apple TV |
| Accensione/spegnimento automatico tramite SIMPLINK | attivo | i dispositivi HDMI si accendono e si spengono con il televisore |
| Accendi tramite Bluetooth | attivo | accendere il televisore con il telecomando, disponibile per esempio sul CX |
| Always-on | attivo | lo stesso, disponibile per esempio sul C5 |
| Aggiornamento automatico | disattivato | conserva il root e RemoteProxy |
| Accensione possibile di notte | facoltativo | altrimenti il C5 si spegne del tutto tra l’1 e le 6 circa; consuma di più |

## Impostazioni su telefono o computer

Apri `http://<TV-IP>:8765` e consenti la richiesta sul televisore, una volta o sempre. Il codice deve essere uguale su entrambi gli schermi. Se la domanda non appare, scegli “Usa invece il PIN”.

> [!WARNING]
> La porta 8765 non è cifrata. Non esporla mai a Internet.
