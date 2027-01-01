# Wiki RemoteProxy

[English](Home.md) · [Deutsch](Home.de.md) · [Français](Home.fr.md) · [Español](Home.es.md) · [Italiano](Home.it.md) · [Nederlands](Home.nl.md) · Polski

Używaj pilotów Apple Siri Remote bezpośrednio z telewizorem LG z dostępem root, bez dodatkowego sprzętu. Ta wiki opisuje wersję 1.5.0.

![Kilka pilotów Siri Remote steruje telewizorem LG, Apple TV i urządzeniami HDMI-CEC](../images/en/overview.webp)

| Chcę … | Strona |
|---|---|
| zainstalować RemoteProxy | [Instalacja](Installation.pl.md) |
| sparować Siri Remote lub oddać go Apple TV | [Parowanie pilotów](Pairing.pl.md) |
| zmienić działanie przycisku lub dotknięcia | [Przyciski i touchpad](Buttons-and-Touchpad.pl.md) |
| szybko otwierać aplikacje i wejścia | [Skróty i ulubione](Shortcuts-and-Favorites.pl.md) |
| płynnie przesuwać na Apple TV lub regulować głośność HomePodów | [Apple TV](Apple-TV.pl.md) |
| sterować konsolą, amplitunerem lub odtwarzaczem | [Urządzenia HDMI](HDMI-Devices.pl.md) |
| rozmawiać z Siri lub Home Assistant albo dyktować tekst | [Głos](Voice.pl.md) |
| połączyć telewizor z Home Assistant | [Home Assistant](Home-Assistant.pl.md) |
| pokazywać na telewizorze powiadomienia z akcjami | [Powiadomienia](Notifications.pl.md) |
| zobaczyć drzwi i odebrać (eksperymentalne) | [Wideodomofon](Video-Doorbell.pl.md) |
| sprawdzić ustawienie i jego wartość domyślną | [Wszystkie ustawienia](Settings.pl.md) |
| zaktualizować lub usunąć RemoteProxy | [Aktualizacja i usuwanie](Updating-and-Uninstalling.pl.md) |
| rozwiązać problem | [Rozwiązywanie problemów](Troubleshooting.pl.md) |
| zgłosić problem | [Zgłaszanie problemów](Reporting-Issues.pl.md) |

> [!WARNING]
> RemoteProxy wymaga dostępu root i umieszcza filtr w usłudze Bluetooth telewizora. Błąd w tym miejscu wyłącza także Magic Remote. Przed instalacją włącz SSH i poznaj [drogę powrotną](Updating-and-Uninstalling.pl.md#usuwanie).

<details>
<summary>Sprawdzone urządzenia</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote 1. generacji, czarny (z białym pierścieniem i bez) | ✅ | ✅ |
| Siri Remote 2. generacji, srebrny, Lightning | ✅ | ✅ |
| Siri Remote 3. generacji, srebrny, USB-C | ✅ | ✅ |

Inne modele mogą działać, ale nie były sprawdzane. Potrzebny jest układ Bluetooth MediaTek i 32-bitowa usługa Bluetooth ARM z soft float. „Sprawdź” w aplikacji to wykrywa i niczego nie zmienia.

</details>

<details>
<summary>Jak to działa</summary>

- **Filtr** w usłudze Bluetooth pozwala pilotom Siri Remote połączyć się z telewizorem.
- **Usługa** na telewizorze przekazuje przyciski: do LG, przez sieć do Apple TV albo przez HDMI-CEC do innych urządzeń.
- **Aplikacja** zawiera konfigurację i wszystkie ustawienia. Otwierają się także w przeglądarce w sieci domowej.
- Więcej w [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md) (po angielsku).

</details>

To nie jest produkt Apple ani LG.
