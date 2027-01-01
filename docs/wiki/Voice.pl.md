# Siri, Home Assistant i dyktowanie

[English](Voice.md) · [Deutsch](Voice.de.md) · [Français](Voice.fr.md) · [Español](Voice.es.md) · [Italiano](Voice.it.md) · [Nederlands](Voice.nl.md) · Polski

Przytrzymaj przycisk Siri, mów i puść. Ty wybierasz, kto słucha.

![Przycisk Siri](../images/en/voice.webp)

## Kto słucha

Ustawisz to w aplikacji w sekcji „Asystenci głosowi”:

| Na ekranie | Domyślnie |
|---|---|
| Apple TV | Siri |
| Inne urządzenie HDMI, LG | Home Assistant |

„Kliknij dwukrotnie i przytrzymaj” można przypisać drugiemu asystentowi, aby korzystać z obu. Dopóki Siri nie jest skonfigurowane, przytrzymanie trafia do Home Assistant.

## Siri na Apple TV

1. W aplikacji otwórz „Siri” i rozpocznij konfigurację.
2. Zeskanuj kod QR aplikacją Dom na iPhonie lub iPadzie. Informacja, że akcesorium nie ma certyfikatu, jest normalna.
3. Przełącz na Apple TV, przytrzymaj przycisk Siri, mów i puść.

Nie udostępniaj kodu QR.

## Home Assistant

Połącz telewizor zgodnie z opisem na stronie [Home Assistant](Home-Assistant.pl.md). Odpowiedź pojawia się na telewizorze jako tekst.

- **Czytaj odpowiedzi** (na początku wyłączone): odpowiedź jest też odczytywana na głos.
- Przy odpowiedziach głosowych trwających co najmniej 5 sekund film na Apple TV zatrzymuje się, a potem jest wznawiany. Wymaga to [Apple TV sparowanego przez sieć](Apple-TV.pl.md). Funkcję można wyłączyć.

## Dyktowanie

Jeśli otwarte jest pole tekstowe, wypowiedź zostanie w nim zapisana i niczego nie uruchomi.

- **Klawiatura LG:** wymaga Home Assistant z asystentem głosowym.
- **Klawiatura Apple TV:** dyktowanie Apple przez Siri albo Home Assistant.
- Aplikacje z własną klawiaturą nie działają, a pola haseł są celowo pominięte.
- Przycisk mikrofonu na klawiaturze LG należy do wprowadzania głosowego LG. Zamiast tego przytrzymaj przycisk Siri.
