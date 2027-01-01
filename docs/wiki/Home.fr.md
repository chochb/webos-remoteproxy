# Wiki RemoteProxy

[English](Home.md) · [Deutsch](Home.de.md) · Français · [Español](Home.es.md) · [Italiano](Home.it.md) · [Nederlands](Home.nl.md) · [Polski](Home.pl.md)

Utilisez vos Apple Siri Remotes directement sur votre téléviseur LG rooté, sans matériel supplémentaire. Ce wiki décrit la version 1.5.0.

![Plusieurs Siri Remotes commandent le LG, un Apple TV et des appareils HDMI-CEC](../images/en/overview.webp)

| Je veux … | Page |
|---|---|
| installer RemoteProxy | [Installation](Installation.fr.md) |
| jumeler une Siri Remote ou la rendre à l’Apple TV | [Jumeler des télécommandes](Pairing.fr.md) |
| changer l’action d’une touche ou d’un toucher | [Touches et pavé tactile](Buttons-and-Touchpad.fr.md) |
| ouvrir vite des apps et des entrées | [Raccourcis et favoris](Shortcuts-and-Favorites.fr.md) |
| balayer de façon fluide sur l’Apple TV ou régler le volume des HomePods | [Apple TV](Apple-TV.fr.md) |
| commander une console, un ampli ou un lecteur | [Appareils HDMI](HDMI-Devices.fr.md) |
| parler à Siri ou à Home Assistant, ou dicter du texte | [Voix](Voice.fr.md) |
| connecter le téléviseur à Home Assistant | [Home Assistant](Home-Assistant.fr.md) |
| afficher des messages avec actions sur le téléviseur | [Notifications](Notifications.fr.md) |
| voir la porte et répondre (expérimental) | [Sonnette vidéo](Video-Doorbell.fr.md) |
| chercher un réglage et sa valeur par défaut | [Tous les réglages](Settings.fr.md) |
| mettre à jour ou supprimer RemoteProxy | [Mise à jour et désinstallation](Updating-and-Uninstalling.fr.md) |
| résoudre un problème | [Dépannage](Troubleshooting.fr.md) |
| signaler un problème | [Signaler un problème](Reporting-Issues.fr.md) |

> [!WARNING]
> RemoteProxy a besoin du root et place un filtre dans le service Bluetooth du téléviseur. Une erreur à cet endroit bloque aussi la Magic Remote. Activez SSH avant l’installation et sachez comment [revenir en arrière](Updating-and-Uninstalling.fr.md#désinstaller).

<details>
<summary>Appareils testés</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote 1re génération, noire (avec ou sans anneau blanc) | ✅ | ✅ |
| Siri Remote 2e génération, argent, Lightning | ✅ | ✅ |
| Siri Remote 3e génération, argent, USB-C | ✅ | ✅ |

D’autres modèles peuvent fonctionner, mais n’ont pas été essayés. Il faut une puce Bluetooth MediaTek et un service Bluetooth ARM 32 bits en soft float. « Vérifier » dans l’app le détecte et ne modifie rien.

</details>

<details>
<summary>Fonctionnement</summary>

- Un **filtre** dans le service Bluetooth permet aux Siri Remotes de se connecter au téléviseur.
- Un **service** sur le téléviseur transmet les touches : au LG, à l’Apple TV par le réseau, ou à d’autres appareils par HDMI-CEC.
- L’**app** contient l’installation et tous les réglages. Ils s’ouvrent aussi dans un navigateur de votre réseau local.
- Plus d’informations dans le [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md) (en anglais).

</details>

Ce n’est pas un produit d’Apple ou de LG.
