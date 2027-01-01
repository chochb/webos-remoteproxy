# Wiki de RemoteProxy

[English](Home.md) · [Deutsch](Home.de.md) · [Français](Home.fr.md) · Español · [Italiano](Home.it.md) · [Nederlands](Home.nl.md) · [Polski](Home.pl.md)

Usa tus Apple Siri Remotes directamente en tu televisor LG con root, sin hardware adicional. Esta wiki describe la versión 1.5.0.

![Varios Siri Remotes controlan el LG, un Apple TV y dispositivos HDMI-CEC](../images/en/overview.webp)

| Quiero … | Página |
|---|---|
| instalar RemoteProxy | [Instalación](Installation.es.md) |
| enlazar un Siri Remote o devolverlo al Apple TV | [Enlazar mandos](Pairing.es.md) |
| cambiar lo que hace un botón o un toque | [Botones y panel táctil](Buttons-and-Touchpad.es.md) |
| abrir rápido apps y entradas | [Atajos y favoritos](Shortcuts-and-Favorites.es.md) |
| deslizar con fluidez en el Apple TV o controlar el volumen de los HomePod | [Apple TV](Apple-TV.es.md) |
| controlar una consola, un receptor o un reproductor | [Dispositivos HDMI](HDMI-Devices.es.md) |
| hablar con Siri o Home Assistant, o dictar texto | [Voz](Voice.es.md) |
| conectar el televisor con Home Assistant | [Home Assistant](Home-Assistant.es.md) |
| mostrar mensajes con acciones en el televisor | [Notificaciones](Notifications.es.md) |
| ver la puerta y contestar (experimental) | [Videoportero](Video-Doorbell.es.md) |
| buscar un ajuste y su valor predeterminado | [Todos los ajustes](Settings.es.md) |
| actualizar o eliminar RemoteProxy | [Actualizar y desinstalar](Updating-and-Uninstalling.es.md) |
| resolver un problema | [Solución de problemas](Troubleshooting.es.md) |
| informar de un problema | [Informar de un problema](Reporting-Issues.es.md) |

> [!WARNING]
> RemoteProxy necesita root y coloca un filtro en el servicio Bluetooth del televisor. Un fallo ahí también deja sin función el Magic Remote. Activa SSH antes de la instalación y ten claro el [camino de vuelta](Updating-and-Uninstalling.es.md#desinstalar).

<details>
<summary>Dispositivos probados</summary>

| | LG OLED CX (OLED55CX9LA) | LG OLED C5 (65") |
|---|---|---|
| webOS | 5.6.0 | 10.3.1 |
| Siri Remote de 1.ª generación, negro (con y sin anillo blanco) | ✅ | ✅ |
| Siri Remote de 2.ª generación, plateado, Lightning | ✅ | ✅ |
| Siri Remote de 3.ª generación, plateado, USB-C | ✅ | ✅ |

Otros modelos pueden funcionar, pero no se han probado. Hace falta un chip Bluetooth de MediaTek y un servicio Bluetooth ARM de 32 bits con soft float. «Comprobar» en la app lo detecta y no cambia nada.

</details>

<details>
<summary>Cómo funciona</summary>

- Un **filtro** en el servicio Bluetooth permite que los Siri Remotes se conecten al televisor.
- Un **servicio** en el televisor transmite los botones: al LG, al Apple TV por la red o a otros dispositivos por HDMI-CEC.
- La **app** contiene la instalación y todos los ajustes. También se abren en un navegador de tu red local.
- Más información en el [README](https://github.com/chochb/webos-remoteproxy/blob/main/README.md) (en inglés).

</details>

No es un producto de Apple ni de LG.
