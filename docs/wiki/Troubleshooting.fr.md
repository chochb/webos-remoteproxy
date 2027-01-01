# Dépannage

[English](Troubleshooting.md) · [Deutsch](Troubleshooting.de.md) · Français · [Español](Troubleshooting.es.md) · [Italiano](Troubleshooting.it.md) · [Nederlands](Troubleshooting.nl.md) · [Polski](Troubleshooting.pl.md)

Cherchez votre problème ci-dessous. Le haut de l’app indique si la télécommande est connectée, et le journal sous « Diagnostic » montre ce qui s’est passé.

<details>
<summary>Aucune télécommande ne fonctionne, même pas la Magic Remote</summary>

Débranchez le téléviseur et rebranchez-le. Si cela ne change rien, [désactivez le filtre](Updating-and-Uninstalling.fr.md#désactiver-seulement-le-filtre) par SSH.

</details>

<details>
<summary>Le premier appui ne fait rien</summary>

La télécommande était en veille. Appuyez sur une touche et attendez environ 5 secondes.

</details>

<details>
<summary>Après la veille, la télécommande est sur l’Apple TV au lieu du LG</summary>

L’Apple TV la connaît encore. Choisissez-y « Oublier cette télécommande », puis [jumelez-la de nouveau](Pairing.fr.md).

</details>

<details>
<summary>Le jumelage ne trouve rien</summary>

Débranchez l’Apple TV, la veille ne suffit pas. Maintenez TV et Volume − pendant 5 secondes pour réinitialiser la télécommande, attendez 10 secondes et réessayez.

</details>

<details>
<summary>Après un redémarrage, la télécommande ne revient pas</summary>

Il manquait la dernière étape du jumelage. Dissociez la télécommande, jumelez-la de nouveau et appuyez plusieurs fois sur Volume + à la fin.

</details>

<details>
<summary>La télécommande n’allume pas le téléviseur</summary>

- Vérifiez « Activer via Bluetooth » ou « Always-on » dans l’assistant.
- C5 : entre 1 h et environ 6 h, il s’éteint complètement. Activez l’allumage possible la nuit.
- CX : environ 2 minutes après l’extinction, il ne réagit pas pendant 25 secondes environ. C’est normal.

</details>

<details>
<summary>La galerie LG apparaît quand on éteint le téléviseur</summary>

Réglez « Always Ready » sur le LG sans image de fond. Laissez « Always-on » activé, sinon la télécommande ne peut plus allumer le téléviseur après quelques heures.

</details>

<details>
<summary>L’Apple TV ne réagit pas</summary>

Activez CEC sur l’Apple TV et SIMPLINK sur le LG, et vérifiez le jumelage sous « Apple TV » dans l’app.

</details>

<details>
<summary>Le balayage sur l’Apple TV saccade</summary>

Reliez le LG et l’Apple TV par câble.

</details>

<details>
<summary>Le volume ne change pas sur les HomePods</summary>

Sous « Apple TV », réglez « Commander le volume et le muet » sur Apple TV. Il faut pour cela le jumelage par le réseau.

</details>

<details>
<summary>Un appareil HDMI ne réagit pas</summary>

Activez CEC sur l’appareil et « Contrôler avec la Siri Remote » pour son port, voir [Appareils HDMI](HDMI-Devices.fr.md).

</details>

<details>
<summary>Siri ne répond pas</summary>

L’Apple TV doit être à l’écran et Siri configuré dans l’app Maison, voir [Voix](Voice.fr.md). Après un redémarrage de l’Apple TV, cela peut prendre quelques minutes.

</details>

<details>
<summary>Home Assistant ne comprend rien</summary>

Vérifiez la connexion dans l’app sous « Home Assistant » et choisissez « Reconnecter ».

</details>

<details>
<summary>La dictée ou la sonnette signale une erreur</summary>

Dans Home Assistant, autorisez l’appareil à effectuer des actions dans les options de son entrée ESPHome.

</details>

<details>
<summary>La touche micro du clavier LG ne fait rien</summary>

Maintenez plutôt la touche Siri et parlez.

</details>

<details>
<summary>Pas de son de la sonnette ou de la voix quand un appareil HDMI est à l’écran</summary>

La sortie audio numérique est sur « Pass Through ». Activez « Passer la sortie audio en PCM ».

</details>

<details>
<summary>Le navigateur est refusé</summary>

L’autorisation a expiré ou la demande a été refusée. Après un refus, attendez 10 minutes ou utilisez le code PIN.

</details>

<details>
<summary>Une app LG installée récemment manque dans la liste</summary>

Corrigé dans la version 1.4.1, mettez à jour.

</details>

<details>
<summary>Il y a deux apps RemoteProxy</summary>

Le passage depuis la version 1.0.1 ou antérieure n’est pas terminé. Ouvrez la nouvelle app et choisissez « Mettre à jour ». Si l’ancienne reste, désinstallez-la dans le Homebrew Channel.

</details>

<details>
<summary>Les télécommandes ne fonctionnent plus après la désinstallation de l’app</summary>

C’est voulu, voir [Désinstaller](Updating-and-Uninstalling.fr.md#désinstaller).

</details>

Rien ne correspond ? Voir [Signaler un problème](Reporting-Issues.fr.md).
