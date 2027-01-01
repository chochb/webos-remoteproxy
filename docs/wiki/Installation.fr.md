# Installation

[English](Installation.md) · [Deutsch](Installation.de.md) · Français · [Español](Installation.es.md) · [Italiano](Installation.it.md) · [Nederlands](Installation.nl.md) · [Polski](Installation.pl.md)

Installez l’app de l’une des trois façons, puis continuez sur le téléviseur.

## Conditions

- Téléviseur LG avec webOS, root et [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- Serveur SSH activé dans les réglages du Homebrew Channel, pour pouvoir revenir en arrière
- Mises à jour automatiques du téléviseur désactivées : une mise à jour du firmware peut fermer l’accès root
- Magic Remote à portée de main

## 1. Installer l’app

| Méthode | Pour |
|---|---|
| [Homebrew Channel](#homebrew-channel) | directement sur le téléviseur, sans ordinateur |
| [Dev Manager](#dev-manager) | un ordinateur avec interface graphique |
| [Script](#script) | un terminal sous macOS, Linux ou Windows avec WSL |

### Homebrew Channel

Ouvrez les réglages du Homebrew Channel, choisissez « Add repository », saisissez cette adresse et installez RemoteProxy depuis la liste :

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Téléchargez `io.github.chochb.remoteproxy_<version>_all.ipk` depuis la [dernière version](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Installez [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) et ajoutez le téléviseur. Mode de connexion : « Use SSH Server by Homebrew Channel (Requires rooted TV) ».
3. Sous « Apps », cliquez sur « Install » et choisissez le fichier.

> [!WARNING]
> N’installez pas l’app « Developer Mode » de LG sur un téléviseur rooté, elle [peut endommager le système](https://www.webosbrew.org/pages/sdk-configuration). Vous n’en avez pas besoin.

### Script

Remplacez `<TV-IP>` par l’adresse de votre téléviseur :

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- Le script télécharge la dernière version, compare la somme de contrôle et n’installe que l’app.
- Sans clé SSH sur le téléviseur, SSH demande le mot de passe root.
- Utiliser un paquet déjà téléchargé : `sh install.sh <TV-IP> <package.ipk>`
- Autre port SSH : ajoutez `RP_PORT=<port>` devant, 22 par défaut.

## 2. Configurer sur le téléviseur

1. Ouvrez l’app RemoteProxy avec la Magic Remote.
2. Choisissez « Vérifier ». Rien n’est modifié.
3. Choisissez « Installer ». En cas d’échec, l’état précédent est rétabli.
4. [Jumelez la Siri Remote](Pairing.fr.md).

L’assistant aide ensuite pour les réglages du téléviseur, l’[Apple TV](Apple-TV.fr.md) et la [voix](Voice.fr.md). Chaque partie peut être rouverte plus tard.

## Réglages du téléviseur

L’assistant affiche les valeurs actuelles et ne les modifie que si vous appuyez sur le bouton.

| Réglage | Valeur | Pour |
|---|---|---|
| SIMPLINK (HDMI-CEC) | activé | les appareils HDMI et l’Apple TV |
| Marche/arrêt automatique via SIMPLINK | activé | les appareils HDMI s’allument et s’éteignent avec le téléviseur |
| Activer via Bluetooth | activé | allumer le téléviseur avec la télécommande, proposé par exemple sur le CX |
| Always-on | activé | la même chose, proposé par exemple sur le C5 |
| Mise à jour automatique | désactivé | conserve le root et RemoteProxy |
| Allumage possible la nuit | facultatif | sinon le C5 s’éteint complètement entre 1 h et environ 6 h ; consomme plus |

## Réglages sur téléphone ou ordinateur

Ouvrez `http://<TV-IP>:8765` et autorisez la demande sur le téléviseur, une fois ou toujours. Le code doit être le même sur les deux écrans. Si la question n’apparaît pas, choisissez « Utiliser plutôt le code PIN ».

> [!WARNING]
> Le port 8765 n’est pas chiffré. Ne l’exposez jamais à Internet.
