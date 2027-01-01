# Home Assistant

English · [Deutsch](Home-Assistant.de.md) · [Français](Home-Assistant.fr.md) · [Español](Home-Assistant.es.md) · [Italiano](Home-Assistant.it.md) · [Nederlands](Home-Assistant.nl.md) · [Polski](Home-Assistant.pl.md)

The TV appears in Home Assistant as an ESPHome device, with voice, notifications, updates and the video doorbell.

## Connect

1. In the app on the TV open “Home Assistant” and choose “Connect to Home Assistant”. The TV then waits for 5 minutes.
2. In Home Assistant open “Settings” › “Devices & services”. Under “Discovered”, add the entry “Siri Remote”.
3. Not listed? Add the ESPHome integration by hand, with the address of the TV and port 6053.
4. For dictation and the video doorbell, allow the device to perform actions in the options of its ESPHome entry.

- Home Assistant creates the encryption key itself. After that, the TV only accepts this Home Assistant.
- If Home Assistant has a new address, choose “Reconnect” in the app.

## What you can do

| Function | Page |
|---|---|
| Talk to Assist and dictate | [Voice](Voice.md) |
| Show messages with actions | [Notifications](Notifications.md) |
| See the door and open it (experimental) | [Video doorbell](Video-Doorbell.md) |
| Install updates | [Updating](Updating-and-Uninstalling.md#from-home-assistant) |
| Announcements | `assist_satellite.announce` shows a notice on the TV |
