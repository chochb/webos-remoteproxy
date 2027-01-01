# Updating and uninstalling

English · [Deutsch](Updating-and-Uninstalling.de.md) · [Français](Updating-and-Uninstalling.fr.md) · [Español](Updating-and-Uninstalling.es.md) · [Italiano](Updating-and-Uninstalling.it.md) · [Nederlands](Updating-and-Uninstalling.nl.md) · [Polski](Updating-and-Uninstalling.pl.md)

Updates keep your pairings and settings. Uninstalling removes them.

## Updating

Install the new version over the old one, in the same way as in [Installation](Installation.md). Then open the app and choose “Update”.

If the new version does not start, the previous one comes back.

### From Home Assistant

With version 1.2.0 or later and a [connected Home Assistant](Home-Assistant.md), the update shows up there as the entity “RemoteProxy”. “Install” updates everything, app included.

- The TV has to be on. The remotes may be gone for a moment.
- The TV checks GitHub twice a day, compares the SHA-256 checksum and never installs an older version.
- This never touches LG's firmware.

### From 1.0.1 or older

The app had a different ID then. Install the new app next to the old one, open it and choose “Update”. The old app is removed. Do not delete it yourself first.

## Uninstalling

Keep the Magic Remote at hand. All Siri Remotes are unpaired.

1. In the app open “Setup and system” and choose “Remove from this TV”.
2. Wait for the notification on the TV, up to two minutes.
3. Uninstall the app in the Homebrew Channel if it is still there.

If the app no longer starts, use SSH on the TV:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**Only uninstalled the app?** After three minutes the daemon removes itself, the filter and all pairings. After about five minutes everything is gone. If the TV is off, this happens after it is turned on again.

TV settings changed by the setup go back to their old values, except automatic updates: they stay off.

## Turn off only the filter

Over SSH, the Magic Remote then works as from the factory:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

To turn it on again: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
