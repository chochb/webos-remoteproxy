# Fehlersuche

[English](Troubleshooting.md) · Deutsch · [Français](Troubleshooting.fr.md) · [Español](Troubleshooting.es.md) · [Italiano](Troubleshooting.it.md) · [Nederlands](Troubleshooting.nl.md) · [Polski](Troubleshooting.pl.md)

Dein Problem unten suchen. Oben in der App steht, ob die Remote verbunden ist, das Protokoll unter „Diagnose“ zeigt, was passiert ist.

<details>
<summary>Keine Fernbedienung wirkt, auch die Magic Remote nicht</summary>

Den Fernseher vom Strom trennen und wieder einstecken. Bleibt es dabei, per SSH den [Filter abschalten](Updating-and-Uninstalling.de.md#nur-den-filter-abschalten).

</details>

<details>
<summary>Der erste Druck wirkt nicht</summary>

Die Remote schläft. Eine Taste drücken und etwa 5 Sekunden warten.

</details>

<details>
<summary>Nach dem Standby ist die Remote am Apple TV statt am LG</summary>

Der Apple TV kennt sie noch. Dort „Diese Fernbedienung ignorieren“ wählen, danach [neu koppeln](Pairing.de.md).

</details>

<details>
<summary>Das Koppeln findet nichts</summary>

Den Apple TV vom Strom trennen, Ruhezustand reicht nicht. TV und Leiser 5 Sekunden halten, um die Remote zurückzusetzen, 10 Sekunden warten und erneut versuchen.

</details>

<details>
<summary>Nach einem Neustart kommt die Remote nicht zurück</summary>

Beim Koppeln fehlte der letzte Schritt. Die Remote entkoppeln, neu koppeln und am Ende mehrmals Lauter drücken.

</details>

<details>
<summary>Die Remote schaltet den Fernseher nicht ein</summary>

- In der Einrichtung „Einschalten über Bluetooth“ oder „Always-on“ prüfen.
- C5: Zwischen 1 und etwa 6 Uhr schaltet er ganz ab. „Nachts einschaltbar“ einschalten.
- CX: Etwa 2 Minuten nach dem Ausschalten reagiert er rund 25 Sekunden lang nicht. Das ist normal.

</details>

<details>
<summary>Beim Ausschalten erscheint die LG-Galerie</summary>

„Always Ready“ am LG auf „ohne Hintergrundbild“ stellen. „Always-on“ an lassen, sonst schaltet die Remote den Fernseher nach einigen Stunden nicht mehr ein.

</details>

<details>
<summary>Der Apple TV reagiert nicht</summary>

CEC am Apple TV und SIMPLINK am LG einschalten und in der App unter „Apple TV“ die Kopplung prüfen.

</details>

<details>
<summary>Wischen am Apple TV hakt</summary>

LG und Apple TV per Kabel anschließen.

</details>

<details>
<summary>Die Lautstärke ändert sich nicht an den HomePods</summary>

Unter „Apple TV“ „Lautstärke und Stumm steuern“ auf Apple TV stellen. Das braucht die Kopplung übers Netz.

</details>

<details>
<summary>Ein HDMI-Gerät reagiert nicht</summary>

CEC am Gerät und „Mit der Siri Remote steuern“ für seinen Anschluss einschalten, siehe [HDMI-Geräte](HDMI-Devices.de.md).

</details>

<details>
<summary>Siri antwortet nicht</summary>

Der Apple TV muss im Bild und Siri in der App „Home“ eingerichtet sein, siehe [Sprache](Voice.de.md). Nach einem Neustart des Apple TV kann es einige Minuten dauern.

</details>

<details>
<summary>Home Assistant versteht nichts</summary>

Die Verbindung in der App unter „Home Assistant“ prüfen und „Neu verbinden“ wählen.

</details>

<details>
<summary>Diktat oder Klingel melden einen Fehler</summary>

In Home Assistant in den Optionen des ESPHome-Eintrags erlauben, dass das Gerät Aktionen ausführt.

</details>

<details>
<summary>Der Mikrofon-Button der LG-Tastatur tut nichts</summary>

Stattdessen die Siri-Taste halten und sprechen.

</details>

<details>
<summary>Kein Ton von Klingel oder Sprache, wenn ein HDMI-Gerät im Bild ist</summary>

Der digitale Tonausgang steht auf „Pass Through“. „Tonausgang auf PCM stellen“ einschalten.

</details>

<details>
<summary>Der Browser wird abgewiesen</summary>

Die Freigabe ist abgelaufen oder wurde abgelehnt. Nach einer Ablehnung 10 Minuten warten oder die PIN nehmen.

</details>

<details>
<summary>Eine neu installierte LG-App fehlt in der Auswahl</summary>

In 1.4.1 behoben, bitte aktualisieren.

</details>

<details>
<summary>Es gibt zwei Apps RemoteProxy</summary>

Der Umzug von 1.0.1 oder älter ist nicht fertig. Die neue App öffnen und „Aktualisieren“ wählen. Bleibt die alte stehen, im Homebrew Channel deinstallieren.

</details>

<details>
<summary>Nach dem Deinstallieren der App wirken die Remotes nicht mehr</summary>

Das ist gewollt, siehe [Entfernen](Updating-and-Uninstalling.de.md#entfernen).

</details>

Nichts davon passt? Siehe [Fehler melden](Reporting-Issues.de.md).
