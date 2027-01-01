# Actualizar y desinstalar

[English](Updating-and-Uninstalling.md) · [Deutsch](Updating-and-Uninstalling.de.md) · [Français](Updating-and-Uninstalling.fr.md) · Español · [Italiano](Updating-and-Uninstalling.it.md) · [Nederlands](Updating-and-Uninstalling.nl.md) · [Polski](Updating-and-Uninstalling.pl.md)

Las actualizaciones conservan los enlaces y los ajustes. La desinstalación los elimina.

## Actualizar

Instala la versión nueva sobre la anterior, igual que en [Instalación](Installation.es.md). Después abre la app y elige «Actualizar».

Si la versión nueva no arranca, vuelve la anterior.

### Desde Home Assistant

A partir de la versión 1.2.0 y con [Home Assistant conectado](Home-Assistant.es.md), la actualización aparece allí como entidad «RemoteProxy». El botón de instalar actualiza todo, incluida la app.

- El televisor debe estar encendido. Los mandos pueden dejar de funcionar un momento.
- El televisor consulta GitHub dos veces al día, compara la suma SHA-256 y nunca instala una versión más antigua.
- El firmware de LG no se toca nunca.

### Desde la versión 1.0.1 o anterior

La app tenía entonces otro identificador. Instala la app nueva junto a la antigua, ábrela y elige «Actualizar». La antigua se elimina. No la borres tú antes.

## Desinstalar

Ten a mano el Magic Remote. Se desenlazan todos los Siri Remotes.

1. En la app abre «Configuración y sistema» y elige «Eliminar de este televisor».
2. Espera la notificación en el televisor, hasta dos minutos.
3. Desinstala la app en Homebrew Channel si todavía está ahí.

Si la app ya no arranca, por SSH en el televisor:

```sh
sh /home/root/siriremote-sicherung/entfernen.sh
```

**¿Solo has desinstalado la app?** A los tres minutos, el servicio se elimina a sí mismo, junto con el filtro y todos los enlaces. A los cinco minutos aproximadamente no queda nada. Si el televisor está apagado, ocurre al volver a encenderlo.

Los ajustes del televisor que cambió la instalación vuelven a sus valores anteriores, excepto las actualizaciones automáticas: siguen desactivadas.

## Desactivar solo el filtro

Por SSH; el Magic Remote funciona entonces como de fábrica:

```sh
/home/root/siriremote/hcifilter/hcifilter_off.sh
```

Para volver a activarlo: `/home/root/siriremote/hcifilter/hcifilter_on.sh`
