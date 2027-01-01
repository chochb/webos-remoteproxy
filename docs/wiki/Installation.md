# Installation

English · [Deutsch](Installation.de.md) · [Français](Installation.fr.md) · [Español](Installation.es.md) · [Italiano](Installation.it.md) · [Nederlands](Installation.nl.md) · [Polski](Installation.pl.md)

Install the app in one of three ways, then continue on the TV.

## Requirements

- LG TV with webOS, root and the [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- The SSH server in the Homebrew Channel settings turned on, as a way back
- Automatic updates of the TV turned off: a firmware update can close the root access
- The Magic Remote at hand

## 1. Install the app

| Way | Good for |
|---|---|
| [Homebrew Channel](#homebrew-channel) | directly on the TV, no computer needed |
| [Dev Manager](#dev-manager) | a computer with a graphical interface |
| [Script](#script) | a terminal on macOS, Linux or Windows with WSL |

### Homebrew Channel

Open the settings of the Homebrew Channel, choose “Add repository”, enter this address and install RemoteProxy from the list:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Download `io.github.chochb.remoteproxy_<version>_all.ipk` from the [latest release](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Install [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) and add the TV. Connection mode: “Use SSH Server by Homebrew Channel (Requires rooted TV)”.
3. Under “Apps” click “Install” and pick the file.

> [!WARNING]
> Do not install LG's “Developer Mode” app on a rooted TV, it [may break the system](https://www.webosbrew.org/pages/sdk-configuration). You do not need it.

### Script

Replace `<TV-IP>` with the address of your TV:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- The script downloads the latest release, compares the checksum and only installs the app.
- Without an SSH key on the TV, SSH asks for the root password.
- Use a package you already have: `sh install.sh <TV-IP> <package.ipk>`
- Different SSH port: put `RP_PORT=<port>` in front, the default is 22.

## 2. Set up on the TV

1. Open the “RemoteProxy” app with the Magic Remote.
2. Choose “Check”. It changes nothing.
3. Choose “Set up”. If something fails, the previous state is restored.
4. [Pair the Siri Remote](Pairing.md).

The guided setup then helps with the TV settings, the [Apple TV](Apple-TV.md) and [voice](Voice.md). Each part can be opened again later.

## TV settings

The setup shows the current values and only changes them when you press the button.

| Setting | Value | For |
|---|---|---|
| SIMPLINK (HDMI-CEC) | on | HDMI devices and the Apple TV |
| Auto power on/off via SIMPLINK | on | HDMI devices turn on and off with the TV |
| Turn on via Bluetooth | on | turning on the TV with the remote, offered on TVs such as the CX |
| Always-on | on | the same, offered on TVs such as the C5 |
| Auto Update | off | keeps root and RemoteProxy |
| Can be turned on at night | optional | the C5 otherwise switches off completely between 1 and about 6 a.m.; uses more power |

## Settings on your phone or computer

Open `http://<TV-IP>:8765` and allow the request on the TV, once or always. The code has to be the same on both screens. If the question does not appear, choose “Use PIN instead”.

> [!WARNING]
> Port 8765 is not encrypted. Never expose it to the internet.
