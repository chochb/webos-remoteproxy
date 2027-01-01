# Troubleshooting

English · [Deutsch](Troubleshooting.de.md) · [Français](Troubleshooting.fr.md) · [Español](Troubleshooting.es.md) · [Italiano](Troubleshooting.it.md) · [Nederlands](Troubleshooting.nl.md) · [Polski](Troubleshooting.pl.md)

Find your problem below. The top of the app shows whether the remote is connected, and the log under “Diagnostics” shows what happened.

<details>
<summary>No remote works, not even the Magic Remote</summary>

Unplug the TV and plug it back in. If it stays like this, [turn off the filter](Updating-and-Uninstalling.md#turn-off-only-the-filter) over SSH.

</details>

<details>
<summary>The first press does nothing</summary>

The remote was asleep. Press a button and wait about 5 seconds.

</details>

<details>
<summary>After standby the remote is on the Apple TV instead of the LG</summary>

The Apple TV still knows it. Choose “Forget This Remote” there, then [pair it again](Pairing.md).

</details>

<details>
<summary>Pairing finds nothing</summary>

Unplug the Apple TV, sleep is not enough. Hold TV and Volume down for 5 seconds to reset the remote, wait 10 seconds and try again.

</details>

<details>
<summary>After a restart the remote does not come back</summary>

The last pairing step was missing. Unpair the remote, pair it again and press Volume up several times at the end.

</details>

<details>
<summary>The remote does not turn the TV on</summary>

- Check “Turn on via Bluetooth” or “Always-on” in the setup.
- C5: between 1 and about 6 a.m. it switches off completely. Turn on “Can be turned on at night”.
- CX: about 2 minutes after turning it off, it does not react for around 25 seconds. This is normal.

</details>

<details>
<summary>The LG Gallery appears when the TV is turned off</summary>

Set “Always Ready” on the LG to no background picture. Leave “Always-on” on, otherwise the remote cannot turn the TV on after some hours.

</details>

<details>
<summary>The Apple TV does not react</summary>

Turn on CEC on the Apple TV and SIMPLINK on the LG, and check the pairing under “Apple TV” in the app.

</details>

<details>
<summary>Swiping on the Apple TV stutters</summary>

Connect the LG and the Apple TV by cable.

</details>

<details>
<summary>The volume does not change on the HomePods</summary>

Under “Apple TV”, set “Control volume and mute” to Apple TV. This needs the pairing over the network.

</details>

<details>
<summary>An HDMI device does not react</summary>

Turn on CEC on the device and “Control with the Siri Remote” for its port, see [HDMI devices](HDMI-Devices.md).

</details>

<details>
<summary>Siri does not answer</summary>

The Apple TV has to be on screen and Siri set up in the Home app, see [Voice](Voice.md). After the Apple TV restarts, it can take a few minutes.

</details>

<details>
<summary>Home Assistant does not understand anything</summary>

Check the connection in the app under “Home Assistant” and choose “Reconnect”.

</details>

<details>
<summary>Dictation or the doorbell reports an error</summary>

Allow the device to perform actions in the options of its ESPHome entry in Home Assistant.

</details>

<details>
<summary>The microphone button of the LG keyboard does nothing</summary>

Hold the Siri button and speak instead.

</details>

<details>
<summary>No sound from the doorbell or voice while an HDMI device is on screen</summary>

The digital sound output is set to “Pass Through”. Turn on “Switch sound output to PCM”.

</details>

<details>
<summary>The browser is rejected</summary>

The permission has expired, or the request was denied. After a denial wait 10 minutes, or use the PIN.

</details>

<details>
<summary>A newly installed LG app is missing from the list</summary>

Fixed in 1.4.1, please update.

</details>

<details>
<summary>There are two RemoteProxy apps</summary>

The move from 1.0.1 or older is not finished. Open the new app and choose “Update”. If the old one stays, uninstall it in the Homebrew Channel.

</details>

<details>
<summary>The remotes stopped working after I uninstalled the app</summary>

This is intended, see [Uninstalling](Updating-and-Uninstalling.md#uninstalling).

</details>

Nothing fits? See [Reporting issues](Reporting-Issues.md).
