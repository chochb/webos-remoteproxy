# Video doorbell (experimental)

English · [Deutsch](Video-Doorbell.de.md) · [Français](Video-Doorbell.fr.md) · [Español](Video-Doorbell.es.md) · [Italiano](Video-Doorbell.it.md) · [Nederlands](Video-Doorbell.nl.md) · [Polski](Video-Doorbell.pl.md)

When someone rings, the camera picture appears on top of the movie. You can talk and open the door with the remote.

![Video doorbell](../images/en/doorbell.webp)

> [!NOTE]
> Experimental: the notice, a test picture, pausing the film and a test sound were checked on a TV, a real ring was not.

## Requirements

- The TV is connected to [Home Assistant](Home-Assistant.md), and its ESPHome entry may perform actions
- A doorbell sensor in Home Assistant (`binary_sensor` or `input_boolean`) that turns on when someone rings
- A camera with an RTSP address without a login: H.264 Baseline, and PCMA (G.711 A-law) for sound
- To open the door: any `button` entity
- To talk: the ABB Welcome integration (`abb_welcome`)

## Set it up

1. In the app open “Video doorbell” and choose “Set up doorbell”.
2. “Find doorbell” takes the sensor, the door opener and, if there is one, the camera from Home Assistant. You can also choose them yourself.
3. The app checks each step without ringing and without opening the door. Then turn the doorbell on.

## Use it

| Action | Button |
|---|---|
| Answer | Siri |
| Talk | hold Siri; your sentence plays at the door after you let go |
| Open the door | hold TV for one second |
| Hang up | Back |

- The notice stays for 30 seconds, the live picture for 2 minutes at most.
- The film on the Apple TV pauses and resumes after you hang up (needs network control).
- The sound output switches to PCM for a moment. Otherwise the door cannot be heard with “Pass Through”.
