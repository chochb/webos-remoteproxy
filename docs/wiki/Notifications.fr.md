# Notifications

[English](Notifications.md) · [Deutsch](Notifications.de.md) · Français · [Español](Notifications.es.md) · [Italiano](Notifications.it.md) · [Nederlands](Notifications.nl.md) · [Polski](Notifications.pl.md)

Home Assistant affiche un message par-dessus l’image, avec jusqu’à quatre actions au choix.

![Notification avec actions](../images/en/notification.webp)

1. Le téléviseur doit être [connecté à Home Assistant](Home-Assistant.fr.md).
2. Une petite notification apparaît. La télécommande continue de commander le film.
3. La touche Siri ouvre les actions, les flèches et OK en choisissent une, Retour ferme.

> [!TIP]
> « Afficher un exemple sur le téléviseur » dans l’app sous « Notifications » fonctionne sans automatisation.

## Envoyer une notification

`<device>` est le nom de l’appareil ESPHome avec des tirets bas. Tous les champs d’une action doivent être indiqués. Leurs noms sont en allemand.

| Action | Champs |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | en plus `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Champ | Signification |
|---|---|
| `titel` | titre |
| `text` | message |
| `aktionen` | jusqu’à quatre actions, chacune `ID\|Texte` ou seulement `Texte` |
| `kennung` | identifiant ; une nouvelle notification avec le même identifiant remplace l’ancienne |
| `sekunden` | 5 à 300 secondes, `0` utilise la durée réglée dans l’app |
| `symbol` | `glocke` (cloche), `garage`, `licht` (lumière), `kamera` (caméra), `wetter` (météo), `timer`, `info`, `schloss` (serrure), `musik`, `film`, `haus` (maison), `akku` (batterie) et d’autres ; un nom inconnu affiche une cloche |

```yaml
alias: Garage encore ouvert
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: Le garage est encore ouvert
      text: Depuis 20 minutes
      aktionen: ["CLOSE|Fermer le garage", "Ignorer"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Réagir à la réponse

La réponse arrive sous forme d’événement `esphome.siri_remote_mitteilung` :

```yaml
alias: Fermer le garage depuis le téléviseur
triggers:
  - trigger: event
    event_type: esphome.siri_remote_mitteilung
    event_data:
      kennung: garage
      aktion: CLOSE
actions:
  - action: cover.close_cover
    target:
      entity_id: cover.garage
```

L’événement contient `kennung`, `titel`, `aktion` (identifiant de l’action choisie) et `ergebnis` :

| `ergebnis` | Signification |
|---|---|
| `aktion` | une action a été choisie |
| `geschlossen` | fermée |
| `abgelaufen` | expirée |
| `ersetzt` | remplacée par une nouvelle avec le même identifiant |
| `entfernt` | supprimée par Home Assistant |
| `nicht_gezeigt` | non affichée, par exemple parce que le téléviseur est éteint ou les notifications désactivées |

## Apparence

Dans l’app sous « Notifications » : design (Siri Remote, Home Assistant ou standard LG), taille (petite, moyenne ou grande, sauf pour le standard LG) et durée d’affichage.

Jusqu’à 10 notifications attendent leur tour, 10 minutes au maximum. La sonnette vidéo est prioritaire.
