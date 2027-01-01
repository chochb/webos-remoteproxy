# Bijwerken en verwijderen

[English](Updating-and-Uninstalling.md) · [Deutsch](Updating-and-Uninstalling.de.md) · [Français](Updating-and-Uninstalling.fr.md) · [Español](Updating-and-Uninstalling.es.md) · [Italiano](Updating-and-Uninstalling.it.md) · Nederlands · [Polski](Updating-and-Uninstalling.pl.md)

Updates behouden je koppelingen en instellingen. Bij het verwijderen gaan ze weg.

## Bijwerken

Installeer de nieuwe versie over de oude, op dezelfde manier als onder [Installatie](Installation.nl.md). Open daarna de app en kies “Bijwerken”.

Start de nieuwe versie niet, dan komt de vorige terug.

### Vanuit Home Assistant

Vanaf versie 1.2.0 en met een [verbonden Home Assistant](Home-Assistant.nl.md) verschijnt de update daar als entiteit “RemoteProxy”. De installatieknop werkt alles bij, ook de app.

- De tv moet aan staan. De afstandsbedieningen kunnen even wegvallen.
- De tv kijkt twee keer per dag op GitHub, vergelijkt de SHA-256-controlesom en installeert nooit een oudere versie.
- De firmware van LG blijft altijd ongemoeid.

### Vanaf 1.0.1 of ouder

De app had toen een andere ID. Installeer de nieuwe app naast de oude, open hem en kies “Bijwerken”. De oude app wordt verwijderd. Verwijder hem niet eerst zelf.

## Verwijderen

Houd de Magic Remote bij de hand. Alle Siri Remotes worden ontkoppeld.

1. Open in de app “Installatie en systeem” en kies “Van deze tv verwijderen”.
2. Wacht op de melding op de tv, tot twee minuten.
3. Verwijder de app in het Homebrew Channel als hij er nog staat.

Start de app niet meer, gebruik dan SSH op de tv:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Alleen de app verwijderd?** Na drie minuten verwijdert de dienst zichzelf, het filter en alle koppelingen. Na ongeveer vijf minuten is alles weg. Staat de tv uit, dan gebeurt dit na het inschakelen.

Tv-instellingen die de installatie heeft gewijzigd, krijgen hun oude waarde terug, behalve automatische updates: die blijven uit.

## Alleen het filter uitschakelen

Via SSH; de Magic Remote werkt dan zoals af fabriek:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Weer inschakelen: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
