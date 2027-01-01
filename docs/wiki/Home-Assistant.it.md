# Home Assistant

[English](Home-Assistant.md) · [Deutsch](Home-Assistant.de.md) · [Français](Home-Assistant.fr.md) · [Español](Home-Assistant.es.md) · Italiano · [Nederlands](Home-Assistant.nl.md) · [Polski](Home-Assistant.pl.md)

Il televisore appare in Home Assistant come dispositivo ESPHome, con voce, notifiche, aggiornamenti e videocitofono.

## Collegare

1. Nell’app sul televisore apri “Home Assistant” e scegli “Connetti a Home Assistant”. Il televisore aspetta poi 5 minuti.
2. In Home Assistant apri “Impostazioni” › “Dispositivi e servizi”. Tra i dispositivi rilevati aggiungi la voce “Siri Remote”.
3. Non c’è? Aggiungi a mano l’integrazione ESPHome, con l’indirizzo del televisore e la porta 6053.
4. Per la dettatura e il videocitofono, consenti al dispositivo di eseguire azioni nelle opzioni della sua voce ESPHome.

- Home Assistant crea da sé la chiave di cifratura. Da quel momento il televisore accetta solo quel Home Assistant.
- Se Home Assistant ha un nuovo indirizzo, scegli “Riconnetti” nell’app.

## Che cosa si può fare

| Funzione | Pagina |
|---|---|
| Parlare con Assist e dettare | [Voce](Voice.it.md) |
| Mostrare messaggi con azioni | [Notifiche](Notifications.it.md) |
| Vedere la porta e aprirla (sperimentale) | [Videocitofono](Video-Doorbell.it.md) |
| Installare aggiornamenti | [Aggiornare](Updating-and-Uninstalling.it.md#da-home-assistant) |
| Annunci | `assist_satellite.announce` mostra un avviso sul televisore |
