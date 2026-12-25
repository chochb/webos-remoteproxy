# RemoteProxy

**Use an Apple Siri Remote directly on your LG TV, no extra hardware.**

[Deutsch](README.de.md) · [Download](https://github.com/chochb/webos-remoteproxy/releases/latest) · [Installation](#installation) · [Warning](#warning)

![Slideshow: shortcut wheel, favorites, notifications, voice, video doorbell, settings, pairing](docs/images/gallery-en.webp)

RemoteProxy runs on rooted LG TVs with webOS and works with the Siri Remote. The TV connects to the remote over Bluetooth.
A daemon on the TV turns its buttons into LG keys or passes them on to an Apple TV over the network.

**Version 1.0.1. Tested on exactly two TVs, see [Devices](#devices).**

## Features

<table>
<tr>
<td width="50%" valign="top"><img src="docs/images/en/wheel.webp" alt="Shortcut wheel"><br><b>Shortcut wheel</b><br>Circle your finger on the ring. Up to eight entries, size and position are up to you.</td>
<td width="50%" valign="top"><img src="docs/images/en/favorites.webp" alt="Favorites"><br><b>Favorites</b><br>Up to twelve apps and inputs in a menu of its own, on top of the picture.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/images/en/voice.webp" alt="Siri button"><br><b>Siri button</b><br>Hold and speak: Siri on the Apple TV, Home Assistant, or dictation into text fields.</td>
<td width="50%" valign="top"><img src="docs/images/en/notification.webp" alt="Notifications"><br><b>Notifications</b><br>Home Assistant shows messages on the TV, with actions to choose from.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/images/en/doorbell.webp" alt="Video doorbell"><br><b>Video doorbell</b><br>Camera picture, talk and open the door while the movie keeps playing.</td>
<td width="50%" valign="top"><img src="docs/images/en/home.webp" alt="Several remotes"><br><b>Several remotes</b><br>Each with a name, battery level and, if you like, its own settings.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/images/en/buttons.webp" alt="Button mapping"><br><b>Button mapping</b><br>Short, double and long press, for almost every button.</td>
<td width="50%" valign="top"><img src="docs/images/en/touchpad.webp" alt="Touchpad"><br><b>Touchpad</b><br>Swipe like on the Apple TV, plus five areas to tap.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/images/en/hdmi.webp" alt="HDMI devices"><br><b>HDMI devices</b><br>Control a console, receiver or player over HDMI-CEC.</td>
<td width="50%" valign="top"><img src="docs/images/en/pairing.webp" alt="Illustrated setup"><br><b>Illustrated setup</b><br>Step by step, on the TV or in the browser.</td>
</tr>
</table>

<sub>Screenshots of the real interface with sample data.</sub>

### In detail
- Siri Remote buttons on the LG: arrows, OK, Back, volume, mute, power (long press), with configurable mapping
- Buttons per HDMI device: TV, Play/Pause, Mute, and long press on Back and OK can trigger CEC functions (main menu, settings, info …) or LG actions; the same functions are available as shortcuts. The app remembers what a device rejects
- Volume and mute on the Apple TV if you prefer, for example when the sound plays on HomePods
- Swiping on the touchpad, as arrow keys on the LG and as swipes on the Apple TV
- Apple TV control over the Companion protocol, including starting apps
- Long press, double press, shortcuts and favorites in a menu of its own on top of the picture
- Battery level, several remotes with their own names and settings, locking single remotes
- Siri button: Siri on the Apple TV (paired through Apple Home) or a voice satellite for Home Assistant (ESPHome protocol, encrypted), selectable per input and gesture, plus dictation into text fields
- Shortcuts as a wheel with icons, with adjustable look and position
- Video doorbell on the TV: picture, talking, opening the door (through Home Assistant and an RTSP camera)
- Notifications with actions from Home Assistant
- HDMI inputs with a symbol, your own picture or a downloaded brand icon
- Live log and error report without private data
- Illustrated setup on the TV or in the browser
- Interface in English, German, French, Dutch, Spanish, Italian, Polish and Slovak (machine translated, not checked by native speakers)

Not all of this has been tested on a real TV. Still open are mainly the video doorbell with a real ring and the first installation of this version on a TV that has never run it before.

## Warning
- Needs root and the [Homebrew Channel](https://www.webosbrew.org/).
- A filter hooks into the TV's Bluetooth service through `LD_PRELOAD`. A bug there also disables the Magic Remote.
  Turn on SSH before the setup and know the [way back](#uninstalling).
- Port 8765 is reachable in your home network, without encryption. Without permission, other devices only see version and language.
  Everything else asks on the TV: deny, allow once or always. If the question does not appear, a PIN shown on the TV works too. Never expose the port to the internet.
- Use at your own risk, without any warranty.

## Devices
| TV | webOS | Status |
|---|---|---|
| LG OLED55CX9LA | 5.6.0 | runs 0.35.0. Confirmed with 0.32.6: voice to Home Assistant with both 1st generation remotes, volume on the Apple TV |
| LG OLED C5 (65") | 10.3.1 | runs 1.0.1. Confirmed, among others: turning on with the Siri Remote, volume on the Apple TV, Siri on the Apple TV, shortcut wheel, notifications, pairing through the setup, update from the app. Between 1 and about 6 a.m. it switches off completely. With the option “Can be turned on at night” (uses more power) it could be turned on in the one night tested so far |

All other models are untested. A MediaTek Bluetooth chip and a 32-bit ARM Bluetooth service with soft float are required.
The check before the setup detects this and changes nothing.

Siri Remotes: 1st generation (black), 2nd generation (silver, Lightning) and silver ones with USB-C have all run on one of these TVs.

## Installation
1. Install the package `siriremote.proxy_<version>_all.ipk` from the [release](https://github.com/chochb/webos-remoteproxy/releases/latest) on the TV, for example with [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop).
2. Keep the Magic Remote at hand and open the “RemoteProxy” app.
3. Choose “Check”. If the TV is suitable, “Set up” follows. If something fails, the previous state is restored.
4. Then pair the Siri Remote in the app. If it was paired with an Apple TV, follow the instructions exactly, otherwise the Apple TV takes it back.

After you install a newer version, the app offers “Update” the next time you open it.

Without the Homebrew package, from a computer over SSH:
```sh
tools/anderer_tv.sh pruefen <TV-IP>        # check
tools/anderer_tv.sh installieren <TV-IP>   # install
```

## Uninstalling
In the app, open “Setup and system”, choose “Remove from this TV” and wait for the notification.
Then uninstall the app in the Homebrew Channel. If the interface no longer starts, the same works over SSH:
```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```
If you only uninstall the app, the filter and the daemon stay.

To turn off only the filter: `/home/root/siriremote/hcifilter/hcifilter_off.sh`

## Outgoing connections
For the logos of Apple TV apps the daemon asks Apple (`itunes.apple.com`, `mzstatic.com`) for the app identifiers. If you choose to download brand icons in the app, your browser fetches them once from `cdn.jsdelivr.net`. Everything else stays in your home network.

## Building and testing
Needs node, python3 and clang. zig is installed through pip into `.venv-zig`.
```sh
tools/build_filter.sh      # filter for ARM, including simulation tests
tools/build_cec.sh
tools/test_alle.sh         # all tests on the computer
tools/paket.sh             # dist/*.ipk and manifest
```

## Structure
Code comments and the documents in `docs/` are in German.

| Folder | Content |
|---|---|
| `hcifilter/` | filter for `webos-bluetooth-service`, reasoning at the top of `hcifilter.c` |
| `daemon/` | node 8.12 or newer, no npm install: decoder, mapping, Apple TV, web interface |
| `app/`, `app-menue/` | webOS apps: shell with setup, menu on top of the picture |
| `einrichtung/` | check, install, update, remove (run on the TV) |
| `tools/` | building and deploying; `tools/tv/` contains the pairing scripts |
| `research/` | command line and tests for the Companion protocol (`daemon/companion/`) |
| `docs/` | protocol of the remote, images |

## License
MIT, see [LICENSE](LICENSE). Third-party parts and sources: [LIZENZEN.md](LIZENZEN.md) (German).

Not a product of Apple or LG. “Siri”, “Siri Remote” and “Apple TV” are trademarks of Apple Inc. Brand logos are not included.
