# Videocitofono (sperimentale)

[English](Video-Doorbell.md) · [Deutsch](Video-Doorbell.de.md) · [Français](Video-Doorbell.fr.md) · [Español](Video-Doorbell.es.md) · Italiano · [Nederlands](Video-Doorbell.nl.md) · [Polski](Video-Doorbell.pl.md)

Quando qualcuno suona, l’immagine della telecamera appare sopra il film. Puoi parlare e aprire la porta con il telecomando.

![Videocitofono](../images/en/doorbell.webp)

> [!NOTE]
> Sperimentale: l’avviso, un’immagine di prova, la pausa del film e un suono di prova sono stati verificati su un televisore, una vera suonata no.

## Requisiti

- Il televisore è collegato a [Home Assistant](Home-Assistant.it.md) e la sua voce ESPHome può eseguire azioni
- Un sensore del campanello in Home Assistant (`binary_sensor` o `input_boolean`) che si attiva quando qualcuno suona
- Una telecamera con indirizzo RTSP senza accesso: H.264 Baseline, e PCMA (G.711 A-law) per l’audio
- Per aprire la porta: una qualsiasi entità `button`
- Per parlare: l’integrazione ABB Welcome (`abb_welcome`)

## Configurare

1. Nell’app apri “Videocitofono” e scegli “Configura il campanello”.
2. “Cerca campanello” prende da Home Assistant il sensore, l’apriporta e, se c’è, la telecamera. Puoi anche sceglierli tu.
3. L’app controlla ogni passaggio senza suonare e senza aprire la porta. Poi attiva il videocitofono.

## Usare

| Azione | Tasto |
|---|---|
| Rispondere | Siri |
| Parlare | tenere premuto Siri; la frase si sente alla porta dopo il rilascio |
| Aprire la porta | tenere premuto TV per un secondo |
| Riagganciare | Indietro |

- L’avviso resta 30 secondi, l’immagine dal vivo 2 minuti al massimo.
- Il film sull’Apple TV va in pausa e riprende quando riagganci (richiede il controllo via rete).
- L’uscita audio passa per un momento a PCM. Altrimenti con “Pass Through” la porta non si sente.
