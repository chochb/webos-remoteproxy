# Instalación

[English](Installation.md) · [Deutsch](Installation.de.md) · [Français](Installation.fr.md) · Español · [Italiano](Installation.it.md) · [Nederlands](Installation.nl.md) · [Polski](Installation.pl.md)

Instala la app de una de estas tres formas y continúa en el televisor.

## Requisitos

- Televisor LG con webOS, root y [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)
- Servidor SSH activado en los ajustes de Homebrew Channel, como camino de vuelta
- Actualizaciones automáticas del televisor desactivadas: una actualización del firmware puede cerrar el acceso root
- El Magic Remote a mano

## 1. Instalar la app

| Forma | Para |
|---|---|
| [Homebrew Channel](#homebrew-channel) | directamente en el televisor, sin ordenador |
| [Dev Manager](#dev-manager) | un ordenador con interfaz gráfica |
| [Script](#script) | un terminal en macOS, Linux o Windows con WSL |

### Homebrew Channel

Abre los ajustes de Homebrew Channel, elige «Add repository», introduce esta dirección e instala RemoteProxy desde la lista:

```
https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/homebrew.json
```

### Dev Manager

1. Descarga `io.github.chochb.remoteproxy_<version>_all.ipk` de la [última versión](https://github.com/chochb/webos-remoteproxy/releases/latest).
2. Instala [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest) y añade el televisor. Modo de conexión: «Use SSH Server by Homebrew Channel (Requires rooted TV)».
3. En «Apps» pulsa «Install» y elige el archivo.

> [!WARNING]
> No instales la app «Developer Mode» de LG en un televisor con root, [puede dañar el sistema](https://www.webosbrew.org/pages/sdk-configuration). No la necesitas.

### Script

Sustituye `<TV-IP>` por la dirección de tu televisor:

```sh
curl -fsSLO https://raw.githubusercontent.com/chochb/webos-remoteproxy/main/install.sh
sh install.sh <TV-IP>
```

- El script descarga la última versión, compara la suma de comprobación y solo instala la app.
- Sin una clave SSH en el televisor, SSH pide la contraseña de root.
- Usar un paquete ya descargado: `sh install.sh <TV-IP> <package.ipk>`
- Otro puerto SSH: pon `RP_PORT=<port>` delante, el predeterminado es 22.

## 2. Configurar en el televisor

1. Abre la app RemoteProxy con el Magic Remote.
2. Elige «Comprobar». No cambia nada.
3. Elige «Configurar». Si algo falla, se restablece el estado anterior.
4. [Enlaza el Siri Remote](Pairing.es.md).

Después, el asistente ayuda con los ajustes del televisor, el [Apple TV](Apple-TV.es.md) y la [voz](Voice.es.md). Cada parte se puede volver a abrir más tarde.

## Ajustes del televisor

El asistente muestra los valores actuales y solo los cambia cuando pulsas el botón.

| Ajuste | Valor | Para |
|---|---|---|
| SIMPLINK (HDMI-CEC) | activado | dispositivos HDMI y Apple TV |
| Encendido/apagado automático por SIMPLINK | activado | los dispositivos HDMI se encienden y apagan con el televisor |
| Encender mediante Bluetooth | activado | encender el televisor con el mando, disponible por ejemplo en el CX |
| Always-on | activado | lo mismo, disponible por ejemplo en el C5 |
| Actualización Automática | desactivado | conserva el root y RemoteProxy |
| Se puede encender de noche | opcional | si no, el C5 se apaga del todo entre la 1 y las 6 aproximadamente; gasta más energía |

## Ajustes en el móvil o el ordenador

Abre `http://<TV-IP>:8765` y permite la solicitud en el televisor, una vez o siempre. El código debe ser el mismo en ambas pantallas. Si no aparece la pregunta, elige «Usar el PIN en su lugar».

> [!WARNING]
> El puerto 8765 no está cifrado. No lo expongas nunca a Internet.
