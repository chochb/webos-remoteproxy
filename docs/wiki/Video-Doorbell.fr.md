# Sonnette vidéo (expérimental)

[English](Video-Doorbell.md) · [Deutsch](Video-Doorbell.de.md) · Français · [Español](Video-Doorbell.es.md) · [Italiano](Video-Doorbell.it.md) · [Nederlands](Video-Doorbell.nl.md) · [Polski](Video-Doorbell.pl.md)

Quand quelqu’un sonne, l’image de la caméra apparaît par-dessus le film. Vous pouvez parler et ouvrir la porte avec la télécommande.

![Sonnette vidéo](../images/en/doorbell.webp)

> [!NOTE]
> Expérimental : l’avis, une image de test, la mise en pause du film et un son de test ont été vérifiés sur un téléviseur, un vrai coup de sonnette non.

## Conditions

- Le téléviseur est connecté à [Home Assistant](Home-Assistant.fr.md) et son entrée ESPHome peut effectuer des actions
- Un capteur de sonnette dans Home Assistant (`binary_sensor` ou `input_boolean`) qui s’active quand on sonne
- Une caméra avec une adresse RTSP sans identification : H.264 Baseline, et PCMA (G.711 A-law) pour le son
- Pour ouvrir la porte : n’importe quelle entité `button`
- Pour parler : l’intégration ABB Welcome (`abb_welcome`)

## Configurer

1. Dans l’app, ouvrez « Sonnette vidéo » et choisissez « Configurer la sonnette ».
2. « Rechercher la sonnette » reprend de Home Assistant le capteur, l’ouvre-porte et, s’il y en a une, la caméra. Vous pouvez aussi les choisir vous-même.
3. L’app vérifie chaque étape sans sonner ni ouvrir la porte. Activez ensuite la sonnette.

## Utiliser

| Action | Touche |
|---|---|
| Répondre | Siri |
| Parler | maintenir Siri ; la phrase est diffusée à la porte quand vous relâchez |
| Ouvrir la porte | maintenir TV une seconde |
| Raccrocher | Retour |

- L’avis reste 30 secondes, l’image en direct 2 minutes au maximum.
- Le film sur l’Apple TV se met en pause et reprend quand vous raccrochez (nécessite le contrôle par le réseau).
- La sortie audio passe un instant en PCM. Sinon, on n’entend pas la porte avec « Pass Through ».
