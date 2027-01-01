# Wideodomofon (eksperymentalny)

[English](Video-Doorbell.md) · [Deutsch](Video-Doorbell.de.md) · [Français](Video-Doorbell.fr.md) · [Español](Video-Doorbell.es.md) · [Italiano](Video-Doorbell.it.md) · [Nederlands](Video-Doorbell.nl.md) · Polski

Gdy ktoś dzwoni, na filmie pojawia się obraz z kamery. Pilotem możesz rozmawiać i otworzyć drzwi.

![Wideodomofon](../images/en/doorbell.webp)

> [!NOTE]
> Funkcja eksperymentalna: powiadomienie, obraz testowy, wstrzymanie filmu i dźwięk testowy sprawdzono na telewizorze, prawdziwego dzwonienia nie.

## Wymagania

- Telewizor jest połączony z [Home Assistant](Home-Assistant.pl.md), a jego wpis ESPHome może wykonywać akcje
- Czujnik dzwonka w Home Assistant (`binary_sensor` lub `input_boolean`), który włącza się, gdy ktoś dzwoni
- Kamera z adresem RTSP bez logowania: H.264 Baseline, a dla dźwięku PCMA (G.711 A-law)
- Do otwierania drzwi: dowolna encja `button`
- Do rozmowy: integracja ABB Welcome (`abb_welcome`)

## Konfiguracja

1. W aplikacji otwórz „Wideodomofon” i wybierz „Skonfiguruj dzwonek”.
2. „Znajdź dzwonek” pobiera z Home Assistant czujnik, otwieranie drzwi i, jeśli jest, kamerę. Możesz też wybrać je samodzielnie.
3. Aplikacja sprawdza każdy krok bez dzwonienia i bez otwierania drzwi. Potem włącz dzwonek.

## Obsługa

| Akcja | Przycisk |
|---|---|
| Odbierz | Siri |
| Mów | przytrzymaj Siri; zdanie zabrzmi przy drzwiach po puszczeniu |
| Otwórz drzwi | przytrzymaj TV przez sekundę |
| Zakończ | Wstecz |

- Powiadomienie pozostaje 30 sekund, obraz na żywo najwyżej 2 minuty.
- Film na Apple TV zatrzymuje się i jest wznawiany po zakończeniu rozmowy (wymaga sterowania przez sieć).
- Wyjście dźwięku przełącza się na chwilę na PCM. Inaczej przy „Pass Through” nie słychać drzwi.
