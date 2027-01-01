# Home Assistant

[English](Home-Assistant.md) · [Deutsch](Home-Assistant.de.md) · [Français](Home-Assistant.fr.md) · Español · [Italiano](Home-Assistant.it.md) · [Nederlands](Home-Assistant.nl.md) · [Polski](Home-Assistant.pl.md)

El televisor aparece en Home Assistant como dispositivo ESPHome, con voz, notificaciones, actualizaciones y videoportero.

## Conectar

1. En la app del televisor abre «Home Assistant» y elige «Conectar con Home Assistant». El televisor espera entonces 5 minutos.
2. En Home Assistant abre «Ajustes» › «Dispositivos y servicios». Entre los dispositivos descubiertos, añade la entrada «Siri Remote».
3. ¿No aparece? Añade la integración ESPHome a mano, con la dirección del televisor y el puerto 6053.
4. Para el dictado y el videoportero, permite que el dispositivo realice acciones en las opciones de su entrada de ESPHome.

- Home Assistant crea él mismo la clave de cifrado. Después, el televisor solo acepta ese Home Assistant.
- Si Home Assistant tiene una dirección nueva, elige «Conectar de nuevo» en la app.

## Qué puedes hacer

| Función | Página |
|---|---|
| Hablar con Assist y dictar | [Voz](Voice.es.md) |
| Mostrar mensajes con acciones | [Notificaciones](Notifications.es.md) |
| Ver la puerta y abrirla (experimental) | [Videoportero](Video-Doorbell.es.md) |
| Instalar actualizaciones | [Actualizar](Updating-and-Uninstalling.es.md#desde-home-assistant) |
| Anuncios | `assist_satellite.announce` muestra un aviso en el televisor |
