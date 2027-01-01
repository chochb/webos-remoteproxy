# Aktualizacja i usuwanie

[English](Updating-and-Uninstalling.md) · [Deutsch](Updating-and-Uninstalling.de.md) · [Français](Updating-and-Uninstalling.fr.md) · [Español](Updating-and-Uninstalling.es.md) · [Italiano](Updating-and-Uninstalling.it.md) · [Nederlands](Updating-and-Uninstalling.nl.md) · Polski

Aktualizacje zachowują parowania i ustawienia. Usunięcie je kasuje.

## Aktualizacja

Zainstaluj nową wersję na starej, tak samo jak na stronie [Instalacja](Installation.pl.md). Potem otwórz aplikację i wybierz „Aktualizuj”.

Jeśli nowa wersja się nie uruchomi, wróci poprzednia.

### Z Home Assistant

Od wersji 1.2.0 i z [połączonym Home Assistant](Home-Assistant.pl.md) aktualizacja pojawia się tam jako encja „RemoteProxy”. Przycisk instalacji aktualizuje wszystko razem z aplikacją.

- Telewizor musi być włączony. Piloty mogą na chwilę przestać działać.
- Telewizor sprawdza GitHub dwa razy dziennie, porównuje sumę SHA-256 i nigdy nie instaluje starszej wersji.
- Oprogramowanie LG nigdy nie jest zmieniane.

### Z wersji 1.0.1 lub starszej

Aplikacja miała wtedy inny identyfikator. Zainstaluj nową aplikację obok starej, otwórz ją i wybierz „Aktualizuj”. Stara zostanie usunięta. Nie usuwaj jej wcześniej samodzielnie.

## Usuwanie

Miej pod ręką Magic Remote. Wszystkie piloty Siri Remote zostaną rozparowane.

1. W aplikacji otwórz „Konfiguracja i system” i wybierz „Usuń z tego telewizora”.
2. Poczekaj na powiadomienie na telewizorze, do dwóch minut.
3. Odinstaluj aplikację w Homebrew Channel, jeśli nadal tam jest.

Jeśli aplikacja już się nie uruchamia, przez SSH na telewizorze:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Odinstalowano tylko aplikację?** Po trzech minutach usługa usuwa siebie, filtr i wszystkie parowania. Po około pięciu minutach nic nie zostaje. Jeśli telewizor jest wyłączony, stanie się to po jego włączeniu.

Ustawienia telewizora zmienione przez konfigurację wracają do starych wartości, z wyjątkiem automatycznych aktualizacji: pozostają wyłączone.

## Wyłączenie samego filtra

Przez SSH; Magic Remote działa wtedy jak fabrycznie:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Ponowne włączenie: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
