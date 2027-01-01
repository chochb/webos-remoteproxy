# RemoteProxy Wiki

English · [Deutsch](Home.de.md) · [Français](Home.fr.md) · [Español](Home.es.md) · [Italiano](Home.it.md) · [Nederlands](Home.nl.md) · [Polski](Home.pl.md)

Use your Apple Siri Remotes directly on your rooted LG TV, without extra hardware. This wiki describes version 1.5.0.

![Several Siri Remotes control the LG TV, an Apple TV and HDMI-CEC devices](../images/en/overview.webp)

| I want to … | Page |
|---|---|
| install RemoteProxy | [Installation](Installation.md) |
| pair a Siri Remote or give it back to the Apple TV | [Pairing remotes](Pairing.md) |
| change what a button or a tap does | [Buttons and touchpad](Buttons-and-Touchpad.md) |
| open apps and inputs quickly | [Shortcuts and favorites](Shortcuts-and-Favorites.md) |
| swipe smoothly on the Apple TV or control HomePod volume | [Apple TV](Apple-TV.md) |
| control a console, receiver or player | [HDMI devices](HDMI-Devices.md) |
| talk to Siri or Home Assistant, or dictate text | [Voice](Voice.md) |
| connect the TV to Home Assistant | [Home Assistant](Home-Assistant.md) |
| show messages with actions on the TV | [Notifications](Notifications.md) |
| see and answer the doorbell (experimental) | [Video doorbell](Video-Doorbell.md) |
| look up a setting and its default | [All settings](Settings.md) |
| update or remove RemoteProxy | [Updating and uninstalling](Updating-and-Uninstalling.md) |
| fix a problem | [Troubleshooting](Troubleshooting.md) |
| report a problem | [Reporting issues](Reporting-Issues.md) |

> [!WARNING]
> RemoteProxy needs root and hooks a filter into the TV's Bluetooth service. A bug there also disables the Magic Remote. Turn on SSH before the setup and know the [way back](Updating-and-Uninstalling.md#uninstalling).

<details>
<summary>Tested devices</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote 1st generation, black (with and without the white ring) | ✅ | ✅ |
| Siri Remote 2nd generation, silver, Lightning | ✅ | ✅ |
| Siri Remote 3rd generation, silver, USB-C | ✅ | ✅ |

Other models may work but have not been tried. A MediaTek Bluetooth chip and a 32-bit ARM Bluetooth service with soft float are required. “Check” in the app detects this and changes nothing.

</details>

<details>
<summary>How it is built</summary>

- A **filter** in the TV's Bluetooth service lets the Siri Remotes connect to the TV.
- A **daemon** on the TV passes the buttons on: to the LG, over the network to the Apple TV, or over HDMI-CEC to other devices.
- The **app** contains the setup and all settings. They also open in a browser in your home network.
- More in the [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md).

</details>

Not a product of Apple or LG.
