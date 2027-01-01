# Risoluzione dei problemi

[English](Troubleshooting.md) · [Deutsch](Troubleshooting.de.md) · [Français](Troubleshooting.fr.md) · [Español](Troubleshooting.es.md) · Italiano · [Nederlands](Troubleshooting.nl.md) · [Polski](Troubleshooting.pl.md)

Cerca il tuo problema qui sotto. In alto nell’app si vede se il telecomando è collegato, e il registro in “Diagnostica” mostra che cosa è successo.

<details>
<summary>Non funziona nessun telecomando, nemmeno il Magic Remote</summary>

Stacca il televisore dalla corrente e ricollegalo. Se non cambia nulla, [disattiva il filtro](Updating-and-Uninstalling.it.md#disattivare-solo-il-filtro) via SSH.

</details>

<details>
<summary>La prima pressione non fa nulla</summary>

Il telecomando era a riposo. Premi un tasto e aspetta circa 5 secondi.

</details>

<details>
<summary>Dopo lo standby il telecomando è sull’Apple TV invece che sul LG</summary>

L’Apple TV lo conosce ancora. Scegli lì “Dissocia questo telecomando”, poi [abbinalo di nuovo](Pairing.it.md).

</details>

<details>
<summary>L’abbinamento non trova nulla</summary>

Stacca l’Apple TV dalla corrente, lo stop non basta. Tieni premuti TV e Volume giù per 5 secondi per ripristinare il telecomando, aspetta 10 secondi e riprova.

</details>

<details>
<summary>Dopo un riavvio il telecomando non torna</summary>

È mancato l’ultimo passaggio dell’abbinamento. Disabbina il telecomando, abbinalo di nuovo e alla fine premi più volte Volume su.

</details>

<details>
<summary>Il telecomando non accende il televisore</summary>

- Controlla “Accendi tramite Bluetooth” o “Always-on” nella configurazione.
- C5: tra l’1 e le 6 circa si spegne del tutto. Attiva l’accensione possibile di notte.
- CX: circa 2 minuti dopo lo spegnimento non reagisce per circa 25 secondi. È normale.

</details>

<details>
<summary>Spegnendo il televisore appare la galleria LG</summary>

Imposta “Always Ready” sul LG senza immagine di sfondo. Lascia attivo “Always-on”, altrimenti dopo qualche ora il telecomando non può più accendere il televisore.

</details>

<details>
<summary>L’Apple TV non reagisce</summary>

Attiva CEC sull’Apple TV e SIMPLINK sul LG, e controlla l’abbinamento in “Apple TV” nell’app.

</details>

<details>
<summary>Lo scorrimento sull’Apple TV va a scatti</summary>

Collega il LG e l’Apple TV via cavo.

</details>

<details>
<summary>Il volume non cambia sugli HomePod</summary>

In “Apple TV” imposta “Controlla volume e muto” su Apple TV. Serve l’abbinamento via rete.

</details>

<details>
<summary>Un dispositivo HDMI non reagisce</summary>

Attiva CEC sul dispositivo e “Controlla con Siri Remote” per la sua porta, vedi [Dispositivi HDMI](HDMI-Devices.it.md).

</details>

<details>
<summary>Siri non risponde</summary>

L’Apple TV deve essere sullo schermo e Siri configurato nell’app Casa, vedi [Voce](Voice.it.md). Dopo un riavvio dell’Apple TV possono servire alcuni minuti.

</details>

<details>
<summary>Home Assistant non capisce nulla</summary>

Controlla il collegamento nell’app in “Home Assistant” e scegli “Riconnetti”.

</details>

<details>
<summary>La dettatura o il videocitofono segnalano un errore</summary>

In Home Assistant consenti al dispositivo di eseguire azioni nelle opzioni della sua voce ESPHome.

</details>

<details>
<summary>Il tasto microfono della tastiera LG non fa nulla</summary>

Tieni premuto invece il tasto Siri e parla.

</details>

<details>
<summary>Nessun suono dal videocitofono o dalla voce con un dispositivo HDMI sullo schermo</summary>

L’uscita audio digitale è su “Pass Through”. Attiva “Imposta l'uscita audio su PCM”.

</details>

<details>
<summary>Il browser viene rifiutato</summary>

L’autorizzazione è scaduta o la richiesta è stata negata. Dopo un rifiuto aspetta 10 minuti o usa il PIN.

</details>

<details>
<summary>Un’app LG appena installata manca nell’elenco</summary>

Corretto nella versione 1.4.1, aggiorna.

</details>

<details>
<summary>Ci sono due app RemoteProxy</summary>

Il passaggio dalla versione 1.0.1 o precedente non è finito. Apri la nuova app e scegli “Aggiorna”. Se la vecchia resta, disinstallala in Homebrew Channel.

</details>

<details>
<summary>I telecomandi non funzionano più dopo la disinstallazione dell’app</summary>

È voluto, vedi [Disinstallare](Updating-and-Uninstalling.it.md#disinstallare).

</details>

Niente corrisponde? Vedi [Segnalare un problema](Reporting-Issues.it.md).
