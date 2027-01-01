# Home Assistant

[English](Home-Assistant.md) · [Deutsch](Home-Assistant.de.md) · [Français](Home-Assistant.fr.md) · [Español](Home-Assistant.es.md) · [Italiano](Home-Assistant.it.md) · [Nederlands](Home-Assistant.nl.md) · Polski

Telewizor pojawia się w Home Assistant jako urządzenie ESPHome, z głosem, powiadomieniami, aktualizacjami i wideodomofonem.

## Łączenie

1. W aplikacji na telewizorze otwórz „Home Assistant” i wybierz „Połącz z Home Assistant”. Telewizor czeka wtedy 5 minut.
2. W Home Assistant otwórz „Ustawienia” › „Urządzenia oraz usługi”. Wśród wykrytych urządzeń dodaj wpis „Siri Remote”.
3. Nie ma go tam? Dodaj ręcznie integrację ESPHome, podając adres telewizora i port 6053.
4. Na potrzeby dyktowania i wideodomofonu zezwól urządzeniu na wykonywanie akcji w opcjach jego wpisu ESPHome.

- Home Assistant sam tworzy klucz szyfrowania. Od tej chwili telewizor akceptuje tylko ten Home Assistant.
- Jeśli Home Assistant ma nowy adres, wybierz „Połącz ponownie” w aplikacji.

## Co to daje

| Funkcja | Strona |
|---|---|
| Rozmowa z Assist i dyktowanie | [Głos](Voice.pl.md) |
| Powiadomienia z akcjami | [Powiadomienia](Notifications.pl.md) |
| Podgląd i otwieranie drzwi (eksperymentalne) | [Wideodomofon](Video-Doorbell.pl.md) |
| Instalowanie aktualizacji | [Aktualizacja](Updating-and-Uninstalling.pl.md#z-home-assistant) |
| Komunikaty | `assist_satellite.announce` pokazuje informację na telewizorze |
