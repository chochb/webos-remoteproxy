# Rozwiązywanie problemów

[English](Troubleshooting.md) · [Deutsch](Troubleshooting.de.md) · [Français](Troubleshooting.fr.md) · [Español](Troubleshooting.es.md) · [Italiano](Troubleshooting.it.md) · [Nederlands](Troubleshooting.nl.md) · Polski

Znajdź swój problem poniżej. U góry aplikacji widać, czy pilot jest połączony, a dziennik w sekcji „Diagnostyka” pokazuje, co się stało.

<details>
<summary>Nie działa żaden pilot, nawet Magic Remote</summary>

Odłącz telewizor od prądu i podłącz go ponownie. Jeśli to nie pomoże, [wyłącz filtr](Updating-and-Uninstalling.pl.md#wyłączenie-samego-filtra) przez SSH.

</details>

<details>
<summary>Pierwsze naciśnięcie nic nie robi</summary>

Pilot był uśpiony. Naciśnij przycisk i poczekaj około 5 sekund.

</details>

<details>
<summary>Po czuwaniu pilot jest połączony z Apple TV zamiast z LG</summary>

Apple TV nadal go zna. Wybierz tam „Zapomnij tego pilota”, a potem [sparuj go ponownie](Pairing.pl.md).

</details>

<details>
<summary>Parowanie niczego nie znajduje</summary>

Odłącz Apple TV od prądu, uśpienie nie wystarczy. Przytrzymaj TV i Ciszej przez 5 sekund, aby zresetować pilota, poczekaj 10 sekund i spróbuj ponownie.

</details>

<details>
<summary>Po ponownym uruchomieniu pilot nie wraca</summary>

Zabrakło ostatniego kroku parowania. Rozparuj pilota, sparuj go ponownie i na końcu naciśnij kilka razy Głośniej.

</details>

<details>
<summary>Pilot nie włącza telewizora</summary>

- Sprawdź „Włącz za pomocą Bluetooth” lub „Always-on” w konfiguracji.
- C5: między 1 a około 6 rano wyłącza się całkowicie. Włącz opcję włączania w nocy.
- CX: około 2 minuty po wyłączeniu nie reaguje przez jakieś 25 sekund. To normalne.

</details>

<details>
<summary>Przy wyłączaniu telewizora pojawia się galeria LG</summary>

Ustaw „Always Ready” na LG bez obrazu w tle. Zostaw włączone „Always-on”, inaczej po kilku godzinach pilot nie włączy telewizora.

</details>

<details>
<summary>Apple TV nie reaguje</summary>

Włącz CEC na Apple TV i SIMPLINK na LG oraz sprawdź parowanie w sekcji „Apple TV” w aplikacji.

</details>

<details>
<summary>Przesuwanie na Apple TV się zacina</summary>

Podłącz LG i Apple TV kablem.

</details>

<details>
<summary>Głośność HomePodów się nie zmienia</summary>

W sekcji „Apple TV” ustaw „Steruj głośnością i wyciszeniem” na Apple TV. Wymaga to parowania przez sieć.

</details>

<details>
<summary>Urządzenie HDMI nie reaguje</summary>

Włącz CEC na urządzeniu i „Steruj pilotem Siri Remote” dla jego portu, zobacz [Urządzenia HDMI](HDMI-Devices.pl.md).

</details>

<details>
<summary>Siri nie odpowiada</summary>

Na ekranie musi być Apple TV, a Siri musi być skonfigurowane w aplikacji Dom, zobacz [Głos](Voice.pl.md). Po ponownym uruchomieniu Apple TV może to potrwać kilka minut.

</details>

<details>
<summary>Home Assistant niczego nie rozumie</summary>

Sprawdź połączenie w aplikacji w sekcji „Home Assistant” i wybierz „Połącz ponownie”.

</details>

<details>
<summary>Dyktowanie lub wideodomofon zgłasza błąd</summary>

W Home Assistant zezwól urządzeniu na wykonywanie akcji w opcjach jego wpisu ESPHome.

</details>

<details>
<summary>Przycisk mikrofonu na klawiaturze LG nic nie robi</summary>

Zamiast tego przytrzymaj przycisk Siri i mów.

</details>

<details>
<summary>Brak dźwięku wideodomofonu lub głosu, gdy na ekranie jest urządzenie HDMI</summary>

Cyfrowe wyjście dźwięku jest ustawione na „Pass Through”. Włącz „Przełącz wyjście dźwięku na PCM”.

</details>

<details>
<summary>Przeglądarka jest odrzucana</summary>

Zezwolenie wygasło albo żądanie odrzucono. Po odrzuceniu poczekaj 10 minut lub użyj kodu PIN.

</details>

<details>
<summary>Na liście brakuje nowo zainstalowanej aplikacji LG</summary>

Naprawione w wersji 1.4.1, zaktualizuj.

</details>

<details>
<summary>Są dwie aplikacje RemoteProxy</summary>

Przejście z wersji 1.0.1 lub starszej nie zostało dokończone. Otwórz nową aplikację i wybierz „Aktualizuj”. Jeśli stara pozostanie, odinstaluj ją w Homebrew Channel.

</details>

<details>
<summary>Po odinstalowaniu aplikacji piloty przestały działać</summary>

Tak ma być, zobacz [Usuwanie](Updating-and-Uninstalling.pl.md#usuwanie).

</details>

Nic nie pasuje? Zobacz [Zgłaszanie problemów](Reporting-Issues.pl.md).
