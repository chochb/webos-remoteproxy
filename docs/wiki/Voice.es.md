# Siri, Home Assistant y dictado

[English](Voice.md) · [Deutsch](Voice.de.md) · [Français](Voice.fr.md) · Español · [Italiano](Voice.it.md) · [Nederlands](Voice.nl.md) · [Polski](Voice.pl.md)

Mantén pulsado el botón Siri, habla y suelta. Tú eliges quién escucha.

![Botón Siri](../images/en/voice.webp)

## Quién escucha

Se configura en la app en «Asistentes de voz»:

| En pantalla | Predeterminado |
|---|---|
| Apple TV | Siri |
| Otro dispositivo HDMI, LG | Home Assistant |

«Doble clic y mantener» se puede asignar al otro asistente, así puedes usar los dos. Mientras Siri no esté configurado, al mantener pulsado responde Home Assistant.

## Siri en el Apple TV

1. En la app abre «Siri» e inicia la configuración.
2. Escanea el código QR con la app Casa en un iPhone o iPad. El aviso de que el accesorio no está certificado es normal.
3. Cambia al Apple TV, mantén pulsado el botón Siri, habla y suelta.

No compartas el código QR.

## Home Assistant

Conecta el televisor como se describe en [Home Assistant](Home-Assistant.es.md). La respuesta aparece como texto en el televisor.

- **Leer las respuestas** (desactivado al principio): la respuesta también se lee en voz alta.
- Con respuestas habladas de 5 segundos o más, la película del Apple TV se pausa y después continúa. Requiere el [Apple TV enlazado por la red](Apple-TV.es.md) y se puede desactivar.

## Dictado

Si hay un campo de texto abierto, lo que dices se escribe ahí y no activa nada.

- **Teclado del LG:** requiere Home Assistant con un asistente de voz.
- **Teclado del Apple TV:** dictado de Apple con Siri, o Home Assistant.
- Las apps con teclado propio no funcionan, y los campos de contraseña se excluyen a propósito.
- El botón de micrófono del teclado del LG pertenece a la entrada de voz de LG. Mantén pulsado el botón Siri en su lugar.
