# Home Assistant

[English](Home-Assistant.md) · [Deutsch](Home-Assistant.de.md) · Français · [Español](Home-Assistant.es.md) · [Italiano](Home-Assistant.it.md) · [Nederlands](Home-Assistant.nl.md) · [Polski](Home-Assistant.pl.md)

Le téléviseur apparaît dans Home Assistant comme appareil ESPHome, avec voix, notifications, mises à jour et sonnette vidéo.

## Connecter

1. Dans l’app sur le téléviseur, ouvrez « Home Assistant » et choisissez « Connecter à Home Assistant ». Le téléviseur attend alors 5 minutes.
2. Dans Home Assistant, ouvrez « Paramètres » › « Appareils et services ». Parmi les appareils découverts, ajoutez l’entrée « Siri Remote ».
3. Elle n’y est pas ? Ajoutez l’intégration ESPHome à la main, avec l’adresse du téléviseur et le port 6053.
4. Pour la dictée et la sonnette vidéo, autorisez l’appareil à effectuer des actions dans les options de son entrée ESPHome.

- Home Assistant crée lui-même la clé de chiffrement. Ensuite, le téléviseur n’accepte plus que ce Home Assistant.
- Si Home Assistant a une nouvelle adresse, choisissez « Reconnecter » dans l’app.

## Ce que cela permet

| Fonction | Page |
|---|---|
| Parler à Assist et dicter | [Voix](Voice.fr.md) |
| Afficher des messages avec actions | [Notifications](Notifications.fr.md) |
| Voir la porte et l’ouvrir (expérimental) | [Sonnette vidéo](Video-Doorbell.fr.md) |
| Installer des mises à jour | [Mise à jour](Updating-and-Uninstalling.fr.md#depuis-home-assistant) |
| Annonces | `assist_satellite.announce` affiche un avis sur le téléviseur |
