# Aktualisieren und entfernen

[English](Updating-and-Uninstalling.md) · Deutsch · [Français](Updating-and-Uninstalling.fr.md) · [Español](Updating-and-Uninstalling.es.md) · [Italiano](Updating-and-Uninstalling.it.md) · [Nederlands](Updating-and-Uninstalling.nl.md) · [Polski](Updating-and-Uninstalling.pl.md)

Updates erhalten Kopplungen und Einstellungen. Entfernen löscht sie.

## Aktualisieren

Die neue Version über die alte installieren, auf demselben Weg wie unter [Installation](Installation.de.md). Danach die App öffnen und „Aktualisieren“ wählen.

Startet die neue Version nicht, kommt die vorherige zurück.

### Über Home Assistant

Ab Version 1.2.0 und mit [verbundenem Home Assistant](Home-Assistant.de.md) erscheint das Update dort als Entität „RemoteProxy“. „Installieren“ erneuert alles samt App.

- Der Fernseher muss an sein. Die Fernbedienungen können kurz ausfallen.
- Der Fernseher sieht zweimal am Tag auf GitHub nach, vergleicht die SHA-256-Prüfsumme und installiert nie eine ältere Version.
- Die Firmware des LG ist nie betroffen.

### Von 1.0.1 oder älter

Die App hatte damals eine andere Kennung. Die neue App neben der alten installieren, öffnen und „Aktualisieren“ wählen. Die alte App wird dabei entfernt. Nicht vorher selbst löschen.

## Entfernen

Die Magic Remote bereithalten. Alle Siri Remotes werden entkoppelt.

1. In der App „Einrichtung und System“ öffnen und „Von diesem Fernseher entfernen“ wählen.
2. Die Mitteilung am Fernseher abwarten, bis zu zwei Minuten.
3. Ist die App noch da, im Homebrew Channel deinstallieren.

Startet die App nicht mehr, per SSH am Fernseher:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Nur die App deinstalliert?** Nach drei Minuten entfernt der Daemon sich selbst, den Filter und alle Kopplungen. Nach etwa fünf Minuten ist alles weg. Ist der Fernseher aus, passiert es nach dem nächsten Einschalten.

Von der Einrichtung geänderte Werte des Fernsehers gehen auf den alten Stand zurück, außer den automatischen Updates: Sie bleiben aus.

## Nur den Filter abschalten

Per SSH, die Magic Remote geht dann wie ab Werk:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Wieder einschalten: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
