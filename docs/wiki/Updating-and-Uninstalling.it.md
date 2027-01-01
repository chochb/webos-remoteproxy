# Aggiornare e disinstallare

[English](Updating-and-Uninstalling.md) · [Deutsch](Updating-and-Uninstalling.de.md) · [Français](Updating-and-Uninstalling.fr.md) · [Español](Updating-and-Uninstalling.es.md) · Italiano · [Nederlands](Updating-and-Uninstalling.nl.md) · [Polski](Updating-and-Uninstalling.pl.md)

Gli aggiornamenti conservano abbinamenti e impostazioni. La disinstallazione li elimina.

## Aggiornare

Installa la nuova versione sopra la precedente, come in [Installazione](Installation.it.md). Poi apri l’app e scegli “Aggiorna”.

Se la nuova versione non parte, torna quella precedente.

### Da Home Assistant

Dalla versione 1.2.0 e con [Home Assistant collegato](Home-Assistant.it.md), l’aggiornamento appare lì come entità “RemoteProxy”. Il pulsante di installazione aggiorna tutto, app compresa.

- Il televisore deve essere acceso. I telecomandi possono interrompersi per un momento.
- Il televisore controlla GitHub due volte al giorno, confronta il checksum SHA-256 e non installa mai una versione più vecchia.
- Il firmware di LG non viene mai toccato.

### Dalla versione 1.0.1 o precedente

Allora l’app aveva un altro identificativo. Installa la nuova app accanto alla vecchia, aprila e scegli “Aggiorna”. La vecchia viene rimossa. Non eliminarla tu prima.

## Disinstallare

Tieni a portata di mano il Magic Remote. Tutti i Siri Remote vengono disabbinati.

1. Nell’app apri “Configurazione e sistema” e scegli “Rimuovi da questa TV”.
2. Aspetta la notifica sul televisore, fino a due minuti.
3. Disinstalla l’app in Homebrew Channel se c’è ancora.

Se l’app non parte più, via SSH sul televisore:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Hai disinstallato solo l’app?** Dopo tre minuti il servizio rimuove sé stesso, il filtro e tutti gli abbinamenti. Dopo circa cinque minuti non resta nulla. Se il televisore è spento, succede alla prossima accensione.

Le impostazioni del televisore cambiate dall’installazione tornano ai vecchi valori, tranne gli aggiornamenti automatici: restano disattivati.

## Disattivare solo il filtro

Via SSH; il Magic Remote funziona allora come in origine:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Per riattivarlo: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
