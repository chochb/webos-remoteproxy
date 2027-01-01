# Instalacja

[English](Installation.md) · [Deutsch](Installation.de.md) · [Français](Installation.fr.md) · [Español](Installation.es.md) · [Italiano](Installation.it.md) · [Nederlands](Installation.nl.md) · Polski

Zainstaluj aplikację jednym z trzech sposobów, a potem kontynuuj na telewizorze.

## Wymagania

- Telewizor LG z webOS, dostępem root i [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- Serwer SSH włączony w ustawieniach Homebrew Channel, jako droga powrotna
- Automatyczne aktualizacje telewizora wyłączone: aktualizacja oprogramowania może zamknąć dostęp root
- Magic Remote pod ręką

## 1. Instalacja aplikacji

| Sposób | Dla kogo |
|---|---|
| [Homebrew Channel](#homebrew-channel) | bezpośrednio na telewizorze, bez komputera |
| [Dev Manager](#dev-manager) | komputer z interfejsem graficznym |
| [Skrypt](#skrypt) | terminal w macOS, Linuksie lub Windows z WSL |

### Homebrew Channel

Otwórz ustawienia Homebrew Channel, wybierz „Add repository”, wpisz ten adres i zainstaluj RemoteProxy z listy:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Pobierz `io.github.chochb.remoteproxy_<version>_all.ipk` z [najnowszego wydania](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Zainstaluj [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) i dodaj telewizor. Tryb połączenia: „Use SSH Server by Homebrew Channel (Requires rooted TV)”.
3. W sekcji „Apps” kliknij „Install” i wybierz plik.

> [!WARNING]
> Nie instaluj aplikacji LG „Developer Mode” na telewizorze z dostępem root, [może uszkodzić system](https://www.webosbrew.org/pages/sdk-configuration). Nie jest potrzebna.

### Skrypt

Zastąp `<TV-IP>` adresem swojego telewizora:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- Skrypt pobiera najnowsze wydanie, porównuje sumę kontrolną i instaluje tylko aplikację.
- Bez klucza SSH na telewizorze SSH pyta o hasło użytkownika root.
- Użycie pobranego już pakietu: `sh install.sh <TV-IP> <package.ipk>`
- Inny port SSH: dodaj na początku `RP_PORT=<port>`, domyślny to 22.

## 2. Konfiguracja na telewizorze

1. Otwórz aplikację RemoteProxy za pomocą Magic Remote.
2. Wybierz „Sprawdź”. Niczego to nie zmienia.
3. Wybierz „Zainstaluj”. Jeśli coś się nie uda, zostanie przywrócony poprzedni stan.
4. [Sparuj Siri Remote](Pairing.pl.md).

Konfiguracja krok po kroku pomaga potem z ustawieniami telewizora, [Apple TV](Apple-TV.pl.md) i [głosem](Voice.pl.md). Każdą część można później otworzyć ponownie.

## Ustawienia telewizora

Konfiguracja pokazuje bieżące wartości i zmienia je dopiero po naciśnięciu przycisku.

| Ustawienie | Wartość | Do czego |
|---|---|---|
| SIMPLINK (HDMI-CEC) | wł. | urządzenia HDMI i Apple TV |
| Automatyczne włączanie/wyłączanie przez SIMPLINK | wł. | urządzenia HDMI włączają się i wyłączają z telewizorem |
| Włącz za pomocą Bluetooth | wł. | włączanie telewizora pilotem, dostępne na przykład w CX |
| Always-on | wł. | to samo, dostępne na przykład w C5 |
| Automatyczna aktualizacja | wył. | zachowuje root i RemoteProxy |
| Można włączyć w nocy | opcjonalnie | w przeciwnym razie C5 wyłącza się całkowicie między 1 a około 6 rano; zużywa więcej prądu |

## Ustawienia na telefonie lub komputerze

Otwórz `http://<TV-IP>:8765` i zezwól na żądanie na telewizorze, raz lub zawsze. Kod musi być taki sam na obu ekranach. Jeśli pytanie się nie pojawi, wybierz „Użyj kodu PIN”.

> [!WARNING]
> Port 8765 nie jest szyfrowany. Nigdy nie udostępniaj go w internecie.
