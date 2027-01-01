# Problemen oplossen

[English](Troubleshooting.md) · [Deutsch](Troubleshooting.de.md) · [Français](Troubleshooting.fr.md) · [Español](Troubleshooting.es.md) · [Italiano](Troubleshooting.it.md) · Nederlands · [Polski](Troubleshooting.pl.md)

Zoek hieronder je probleem. Bovenaan in de app zie je of de afstandsbediening verbonden is, en het logboek onder “Diagnose” toont wat er is gebeurd.

<details>
<summary>Geen enkele afstandsbediening werkt, ook de Magic Remote niet</summary>

Haal de tv van de stroom en sluit hem weer aan. Blijft het zo, [schakel dan het filter uit](Updating-and-Uninstalling.nl.md#alleen-het-filter-uitschakelen) via SSH.

</details>

<details>
<summary>De eerste druk doet niets</summary>

De afstandsbediening sliep. Druk op een toets en wacht ongeveer 5 seconden.

</details>

<details>
<summary>Na stand-by zit de afstandsbediening op de Apple TV in plaats van de LG</summary>

De Apple TV kent hem nog. Kies daar “Vergeet deze afstandsbediening” en [koppel hem opnieuw](Pairing.nl.md).

</details>

<details>
<summary>Bij het koppelen wordt niets gevonden</summary>

Haal de Apple TV van de stroom, sluimerstand is niet genoeg. Houd TV en Zachter 5 seconden ingedrukt om de afstandsbediening te resetten, wacht 10 seconden en probeer het opnieuw.

</details>

<details>
<summary>Na een herstart komt de afstandsbediening niet terug</summary>

De laatste stap van het koppelen ontbrak. Ontkoppel de afstandsbediening, koppel hem opnieuw en druk aan het eind meerdere keren op Harder.

</details>

<details>
<summary>De afstandsbediening schakelt de tv niet in</summary>

- Controleer “Inschakelen via Bluetooth” of “Always-on” in de installatie.
- C5: tussen 1 en ongeveer 6 uur gaat hij helemaal uit. Zet het inschakelen ’s nachts aan.
- CX: ongeveer 2 minuten na het uitschakelen reageert hij zo’n 25 seconden niet. Dat is normaal.

</details>

<details>
<summary>Bij het uitschakelen verschijnt de LG-galerij</summary>

Stel “Always Ready” op de LG in zonder achtergrondafbeelding. Laat “Always-on” aan, anders kan de afstandsbediening de tv na een paar uur niet meer inschakelen.

</details>

<details>
<summary>De Apple TV reageert niet</summary>

Zet CEC aan op de Apple TV en SIMPLINK op de LG, en controleer de koppeling onder “Apple TV” in de app.

</details>

<details>
<summary>Vegen op de Apple TV hapert</summary>

Sluit de LG en de Apple TV met een kabel aan.

</details>

<details>
<summary>Het volume van de HomePods verandert niet</summary>

Zet onder “Apple TV” “Volume en dempen bedienen” op Apple TV. Hiervoor is de koppeling via het netwerk nodig.

</details>

<details>
<summary>Een HDMI-apparaat reageert niet</summary>

Zet CEC aan op het apparaat en “Bedienen met de Siri Remote” voor de poort, zie [HDMI-apparaten](HDMI-Devices.nl.md).

</details>

<details>
<summary>Siri antwoordt niet</summary>

De Apple TV moet in beeld zijn en Siri ingesteld in de app Woning, zie [Spraak](Voice.nl.md). Na een herstart van de Apple TV kan het enkele minuten duren.

</details>

<details>
<summary>Home Assistant verstaat niets</summary>

Controleer de verbinding in de app onder “Home Assistant” en kies “Opnieuw verbinden”.

</details>

<details>
<summary>Dicteren of de deurbel meldt een fout</summary>

Sta in Home Assistant in de opties van het ESPHome-item toe dat het apparaat acties uitvoert.

</details>

<details>
<summary>De microfoonknop op het LG-toetsenbord doet niets</summary>

Houd in plaats daarvan de Siri-knop ingedrukt en spreek.

</details>

<details>
<summary>Geen geluid van de deurbel of spraak als een HDMI-apparaat in beeld is</summary>

De digitale geluidsuitgang staat op “Pass Through”. Zet “Geluidsuitgang op PCM zetten” aan.

</details>

<details>
<summary>De browser wordt geweigerd</summary>

De toestemming is verlopen of het verzoek is afgewezen. Wacht na een afwijzing 10 minuten of gebruik de pincode.

</details>

<details>
<summary>Een pas geïnstalleerde LG-app ontbreekt in de lijst</summary>

Opgelost in 1.4.1, werk bij.

</details>

<details>
<summary>Er zijn twee RemoteProxy-apps</summary>

De overstap vanaf 1.0.1 of ouder is niet afgerond. Open de nieuwe app en kies “Bijwerken”. Blijft de oude staan, verwijder die dan in het Homebrew Channel.

</details>

<details>
<summary>De afstandsbedieningen werken niet meer nadat ik de app heb verwijderd</summary>

Dat is de bedoeling, zie [Verwijderen](Updating-and-Uninstalling.nl.md#verwijderen).

</details>

Niets gevonden? Zie [Een probleem melden](Reporting-Issues.nl.md).
