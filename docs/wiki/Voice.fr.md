# Siri, Home Assistant et dictée

[English](Voice.md) · [Deutsch](Voice.de.md) · Français · [Español](Voice.es.md) · [Italiano](Voice.it.md) · [Nederlands](Voice.nl.md) · [Polski](Voice.pl.md)

Maintenez la touche Siri, parlez et relâchez. Vous choisissez qui écoute.

![Touche Siri](../images/en/voice.webp)

## Qui écoute

À régler dans l’app sous « Assistants vocaux » :

| À l’écran | Par défaut |
|---|---|
| Apple TV | Siri |
| Autre appareil HDMI, LG | Home Assistant |

« Double-cliquer et maintenir » peut être attribué à l’autre assistant, pour utiliser les deux. Tant que Siri n’est pas configuré, le maintien s’adresse à Home Assistant.

## Siri sur l’Apple TV

1. Dans l’app, ouvrez « Siri » et lancez la configuration.
2. Scannez le code QR avec l’app Maison sur un iPhone ou un iPad. L’avis indiquant que l’accessoire n’est pas certifié est normal.
3. Passez sur l’Apple TV, maintenez la touche Siri, parlez et relâchez.

Ne partagez pas le code QR.

## Home Assistant

Connectez le téléviseur comme décrit sous [Home Assistant](Home-Assistant.fr.md). La réponse s’affiche sous forme de texte sur le téléviseur.

- **Lire les réponses** (désactivé au départ) : la réponse est aussi lue à voix haute.
- Pour les réponses parlées de 5 secondes ou plus, le film sur l’Apple TV se met en pause, puis reprend. Il faut pour cela l’[Apple TV jumelé par le réseau](Apple-TV.fr.md). Cette fonction peut être désactivée.

## Dictée

Si un champ de texte est ouvert, vos paroles y sont écrites et ne déclenchent rien.

- **Clavier du LG :** nécessite Home Assistant avec un assistant vocal.
- **Clavier de l’Apple TV :** dictée d’Apple via Siri, ou Home Assistant.
- Les apps avec leur propre clavier ne fonctionnent pas, et les champs de mot de passe sont exclus volontairement.
- La touche micro du clavier LG appartient à la saisie vocale de LG. Maintenez plutôt la touche Siri.
