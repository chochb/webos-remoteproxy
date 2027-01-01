# Mise à jour et désinstallation

[English](Updating-and-Uninstalling.md) · [Deutsch](Updating-and-Uninstalling.de.md) · Français · [Español](Updating-and-Uninstalling.es.md) · [Italiano](Updating-and-Uninstalling.it.md) · [Nederlands](Updating-and-Uninstalling.nl.md) · [Polski](Updating-and-Uninstalling.pl.md)

Les mises à jour conservent vos jumelages et réglages. La désinstallation les supprime.

## Mettre à jour

Installez la nouvelle version par-dessus l’ancienne, comme décrit sous [Installation](Installation.fr.md). Ouvrez ensuite l’app et choisissez « Mettre à jour ».

Si la nouvelle version ne démarre pas, la précédente revient.

### Depuis Home Assistant

À partir de la version 1.2.0 et avec [Home Assistant connecté](Home-Assistant.fr.md), la mise à jour y apparaît comme entité « RemoteProxy ». Le bouton d’installation met tout à jour, app comprise.

- Le téléviseur doit être allumé. Les télécommandes peuvent être coupées un instant.
- Le téléviseur consulte GitHub deux fois par jour, compare la somme de contrôle SHA-256 et n’installe jamais une version plus ancienne.
- Le firmware de LG n’est jamais touché.

### Depuis la version 1.0.1 ou antérieure

L’app avait alors un autre identifiant. Installez la nouvelle app à côté de l’ancienne, ouvrez-la et choisissez « Mettre à jour ». L’ancienne app est supprimée. Ne la supprimez pas vous-même avant.

## Désinstaller

Gardez la Magic Remote à portée de main. Toutes les Siri Remotes sont dissociées.

1. Dans l’app, ouvrez « Installation et système » et choisissez « Supprimer de ce téléviseur ».
2. Attendez la notification sur le téléviseur, jusqu’à deux minutes.
3. Désinstallez l’app dans le Homebrew Channel si elle est encore là.

Si l’app ne démarre plus, par SSH sur le téléviseur :

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Vous avez seulement désinstallé l’app ?** Après trois minutes, le service se supprime lui-même, avec le filtre et tous les jumelages. Après environ cinq minutes, tout a disparu. Si le téléviseur est éteint, cela se fait au prochain allumage.

Les réglages du téléviseur modifiés par l’installation reviennent à leurs anciennes valeurs, sauf les mises à jour automatiques : elles restent désactivées.

## Désactiver seulement le filtre

Par SSH ; la Magic Remote fonctionne alors comme à l’origine :

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Pour le réactiver : `/home/root/siriremote/hcifilter/hcifilter_on.sh`
