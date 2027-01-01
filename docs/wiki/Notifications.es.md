# Notificaciones

[English](Notifications.md) · [Deutsch](Notifications.de.md) · [Français](Notifications.fr.md) · Español · [Italiano](Notifications.it.md) · [Nederlands](Notifications.nl.md) · [Polski](Notifications.pl.md)

Home Assistant muestra un mensaje sobre la imagen, con hasta cuatro acciones para elegir.

![Notificación con acciones](../images/en/notification.webp)

1. El televisor debe estar [conectado con Home Assistant](Home-Assistant.es.md).
2. Aparece una notificación pequeña. El mando sigue controlando la película.
3. El botón Siri abre las acciones, las flechas y OK eligen una, Atrás cierra.

> [!TIP]
> «Mostrar un ejemplo en el televisor» en la app, en «Notificaciones», funciona sin una automatización.

## Enviar una notificación

`<device>` es el nombre del dispositivo ESPHome con guiones bajos. Hay que indicar todos los campos de una acción. Sus nombres están en alemán.

| Acción | Campos |
|---|---|
| `esphome.<device>_mitteilung` | `titel`, `text`, `aktionen` |
| `esphome.<device>_mitteilung_erweitert` | además `symbol`, `kennung`, `sekunden` |
| `esphome.<device>_mitteilung_entfernen` | `kennung` |

| Campo | Significado |
|---|---|
| `titel` | título |
| `text` | mensaje |
| `aktionen` | hasta cuatro acciones, cada una `ID\|Texto` o solo `Texto` |
| `kennung` | identificador; una notificación nueva con el mismo identificador sustituye a la anterior |
| `sekunden` | de 5 a 300 segundos, `0` usa la duración elegida en la app |
| `symbol` | `glocke` (campana), `garage`, `licht` (luz), `kamera` (cámara), `wetter` (tiempo), `timer`, `info`, `schloss` (cerradura), `musik`, `film`, `haus` (casa), `akku` (batería) y más; un nombre desconocido muestra una campana |

```yaml
alias: Garaje aún abierto
triggers:
  - trigger: state
    entity_id: cover.garage
    to: "open"
    for: "00:20:00"
actions:
  - action: esphome.<device>_mitteilung_erweitert
    data:
      titel: El garaje sigue abierto
      text: Desde hace 20 minutos
      aktionen: ["CLOSE|Cerrar el garaje", "Ignorar"]
      symbol: garage
      kennung: garage
      sekunden: 0
```

## Reaccionar a la respuesta

La respuesta llega como evento `esphome.siri_remote_mitteilung`:

```yaml
alias: Cerrar el garaje desde el televisor
triggers:
  - trigger: event
    event_type: esphome.siri_remote_mitteilung
    event_data:
      kennung: garage
      aktion: CLOSE
actions:
  - action: cover.close_cover
    target:
      entity_id: cover.garage
```

El evento contiene `kennung`, `titel`, `aktion` (identificador de la acción elegida) y `ergebnis`:

| `ergebnis` | Significado |
|---|---|
| `aktion` | se eligió una acción |
| `geschlossen` | cerrada |
| `abgelaufen` | caducada |
| `ersetzt` | sustituida por una nueva con el mismo identificador |
| `entfernt` | eliminada por Home Assistant |
| `nicht_gezeigt` | no mostrada, por ejemplo porque el televisor está apagado o las notificaciones desactivadas |

## Aspecto

En la app, en «Notificaciones»: diseño (Siri Remote, Home Assistant o estándar de LG), tamaño (pequeño, mediano o grande, no con el estándar de LG) y duración del aviso.

Hasta 10 notificaciones esperan su turno, 10 minutos como máximo. El videoportero tiene prioridad.
