# Powiadomienia

[English](Notifications.md) · [Deutsch](Notifications.de.md) · [Français](Notifications.fr.md) · [Español](Notifications.es.md) · [Italiano](Notifications.it.md) · [Nederlands](Notifications.nl.md) · Polski

Home Assistant pokazuje na obrazie powiadomienie, z maksymalnie czterema akcjami do wyboru.

![Powiadomienie z akcjami](../images/en/notification.webp)

1. Telewizor musi być [połączony z Home Assistant](Home-Assistant.pl.md).
2. Pojawia się małe powiadomienie. Pilot nadal steruje filmem.
3. Przycisk Siri otwiera akcje, strzałki i OK wybierają jedną z nich, Wstecz zamyka.

> [!TIP]
> „Pokaż przykład na telewizorze” w aplikacji, w sekcji „Powiadomienia”, działa bez automatyzacji.

## Wysyłanie powiadomienia

`<device>` to nazwa urządzenia ESPHome z podkreśleniami. Trzeba podać wszystkie pola akcji. Ich nazwy są po niemiecku.

| Akcja | Pola |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | dodatkowo `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Pole | Znaczenie |
|---|---|
| `titel` | tytuł |
| `text` | treść |
| `aktionen` | do czterech akcji, każda jako `ID\|Tekst` lub sam `Tekst` |
| `kennung` | identyfikator; nowe powiadomienie z tym samym identyfikatorem zastępuje poprzednie |
| `sekunden` | od 5 do 300 sekund, `0` używa czasu ustawionego w aplikacji |
| `symbol` | `glocke` (dzwonek), `garage` (garaż), `licht` (światło), `kamera`, `wetter` (pogoda), `timer`, `info`, `schloss` (zamek), `musik` (muzyka), `film`, `haus` (dom), `akku` (bateria) i inne; nieznana nazwa pokazuje dzwonek |

```yaml
alias: Garaż nadal otwarty
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: Garaż jest nadal otwarty
      text: Od 20 minut
      aktionen: ["CLOSE|Zamknij garaż", "Ignoruj"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Reakcja na odpowiedź

Odpowiedź wraca jako zdarzenie `esphome.siri_remote_mitteilung`:

```yaml
alias: Zamknij garaż z telewizora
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

Zdarzenie zawiera `kennung`, `titel`, `aktion` (identyfikator wybranej akcji) i `ergebnis`:

| `ergebnis` | Znaczenie |
|---|---|
| `aktion` | wybrano akcję |
| `geschlossen` | zamknięte |
| `abgelaufen` | czas minął |
| `ersetzt` | zastąpione nowym z tym samym identyfikatorem |
| `entfernt` | usunięte przez Home Assistant |
| `nicht_gezeigt` | niepokazane, na przykład dlatego, że telewizor jest wyłączony lub powiadomienia są wyłączone |

## Wygląd

W aplikacji, w sekcji „Powiadomienia”: wygląd (Siri Remote, Home Assistant lub standard LG), rozmiar (mały, średni lub duży, nie dla standardu LG) i czas wyświetlania.

W kolejce czeka do 10 powiadomień, najwyżej 10 minut. Wideodomofon ma pierwszeństwo.
