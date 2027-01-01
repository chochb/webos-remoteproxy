# Videoportero (experimental)

[English](Video-Doorbell.md) · [Deutsch](Video-Doorbell.de.md) · [Français](Video-Doorbell.fr.md) · Español · [Italiano](Video-Doorbell.it.md) · [Nederlands](Video-Doorbell.nl.md) · [Polski](Video-Doorbell.pl.md)

Cuando alguien llama, la imagen de la cámara aparece sobre la película. Puedes hablar y abrir la puerta con el mando.

![Videoportero](../images/en/doorbell.webp)

> [!NOTE]
> Experimental: el aviso, una imagen de prueba, la pausa de la película y un sonido de prueba se han comprobado en un televisor, una llamada real no.

## Requisitos

- El televisor está conectado con [Home Assistant](Home-Assistant.es.md) y su entrada de ESPHome puede realizar acciones
- Un sensor de timbre en Home Assistant (`binary_sensor` o `input_boolean`) que se activa cuando alguien llama
- Una cámara con dirección RTSP sin inicio de sesión: H.264 Baseline, y PCMA (G.711 A-law) para el sonido
- Para abrir la puerta: cualquier entidad `button`
- Para hablar: la integración ABB Welcome (`abb_welcome`)

## Configurar

1. En la app abre «Videoportero» y elige «Configurar el timbre».
2. «Buscar timbre» toma de Home Assistant el sensor, el abrepuertas y, si la hay, la cámara. También puedes elegirlos tú.
3. La app comprueba cada paso sin llamar y sin abrir la puerta. Después activa el videoportero.

## Usar

| Acción | Botón |
|---|---|
| Contestar | Siri |
| Hablar | mantener Siri; la frase suena en la puerta al soltar |
| Abrir la puerta | mantener TV un segundo |
| Colgar | Atrás |

- El aviso permanece 30 segundos, la imagen en directo 2 minutos como máximo.
- La película del Apple TV se pausa y continúa al colgar (requiere el control por la red).
- La salida de sonido cambia un momento a PCM. Si no, con «Pass Through» no se oye la puerta.
