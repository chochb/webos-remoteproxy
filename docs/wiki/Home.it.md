# Wiki di RemoteProxy

[English](Home.md) · [Deutsch](Home.de.md) · [Français](Home.fr.md) · [Español](Home.es.md) · Italiano · [Nederlands](Home.nl.md) · [Polski](Home.pl.md)

Usa i tuoi Apple Siri Remote direttamente sul televisore LG con root, senza hardware aggiuntivo. Questo wiki descrive la versione 1.5.0.

![Più Siri Remote controllano il LG, un’Apple TV e dispositivi HDMI-CEC](../images/en/overview.webp)

| Voglio … | Pagina |
|---|---|
| installare RemoteProxy | [Installazione](Installation.it.md) |
| abbinare un Siri Remote o restituirlo all’Apple TV | [Abbinare i telecomandi](Pairing.it.md) |
| cambiare la funzione di un tasto o di un tocco | [Tasti e touchpad](Buttons-and-Touchpad.it.md) |
| aprire rapidamente app e ingressi | [Scorciatoie e preferiti](Shortcuts-and-Favorites.it.md) |
| scorrere in modo fluido sull’Apple TV o regolare gli HomePod | [Apple TV](Apple-TV.it.md) |
| controllare una console, un ricevitore o un lettore | [Dispositivi HDMI](HDMI-Devices.it.md) |
| parlare con Siri o Home Assistant, o dettare testo | [Voce](Voice.it.md) |
| collegare il televisore a Home Assistant | [Home Assistant](Home-Assistant.it.md) |
| mostrare messaggi con azioni sul televisore | [Notifiche](Notifications.it.md) |
| vedere la porta e rispondere (sperimentale) | [Videocitofono](Video-Doorbell.it.md) |
| cercare un’impostazione e il suo valore predefinito | [Tutte le impostazioni](Settings.it.md) |
| aggiornare o rimuovere RemoteProxy | [Aggiornare e disinstallare](Updating-and-Uninstalling.it.md) |
| risolvere un problema | [Risoluzione dei problemi](Troubleshooting.it.md) |
| segnalare un problema | [Segnalare un problema](Reporting-Issues.it.md) |

> [!WARNING]
> RemoteProxy richiede il root e inserisce un filtro nel servizio Bluetooth del televisore. Un errore lì blocca anche il Magic Remote. Attiva SSH prima dell’installazione e impara come [tornare indietro](Updating-and-Uninstalling.it.md#disinstallare).

<details>
<summary>Dispositivi provati</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote di 1ª generazione, nero (con e senza anello bianco) | ✅ | ✅ |
| Siri Remote di 2ª generazione, argento, Lightning | ✅ | ✅ |
| Siri Remote di 3ª generazione, argento, USB-C | ✅ | ✅ |

Altri modelli possono funzionare, ma non sono stati provati. Servono un chip Bluetooth MediaTek e un servizio Bluetooth ARM a 32 bit con soft float. “Verifica” nell’app lo rileva e non cambia nulla.

</details>

<details>
<summary>Come funziona</summary>

- Un **filtro** nel servizio Bluetooth permette ai Siri Remote di collegarsi al televisore.
- Un **servizio** sul televisore inoltra i tasti: al LG, all’Apple TV via rete o ad altri dispositivi via HDMI-CEC.
- L’**app** contiene l’installazione e tutte le impostazioni. Si aprono anche in un browser nella rete di casa.
- Altre informazioni nel [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md) (in inglese).

</details>

Non è un prodotto di Apple o LG.
