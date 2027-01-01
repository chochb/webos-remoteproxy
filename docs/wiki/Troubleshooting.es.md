# Solución de problemas

[English](Troubleshooting.md) · [Deutsch](Troubleshooting.de.md) · [Français](Troubleshooting.fr.md) · Español · [Italiano](Troubleshooting.it.md) · [Nederlands](Troubleshooting.nl.md) · [Polski](Troubleshooting.pl.md)

Busca tu problema abajo. En la parte superior de la app se ve si el mando está conectado, y el registro en «Diagnóstico» muestra qué ha pasado.

<details>
<summary>No funciona ningún mando, ni siquiera el Magic Remote</summary>

Desenchufa el televisor y vuelve a enchufarlo. Si sigue igual, [desactiva el filtro](Updating-and-Uninstalling.es.md#desactivar-solo-el-filtro) por SSH.

</details>

<details>
<summary>La primera pulsación no hace nada</summary>

El mando estaba en reposo. Pulsa un botón y espera unos 5 segundos.

</details>

<details>
<summary>Tras el reposo, el mando está en el Apple TV en lugar del LG</summary>

El Apple TV todavía lo conoce. Elige allí «Omitir este mando» y después [enlázalo de nuevo](Pairing.es.md).

</details>

<details>
<summary>Al enlazar no se encuentra nada</summary>

Desenchufa el Apple TV, el reposo no basta. Mantén TV y Bajar volumen 5 segundos para restablecer el mando, espera 10 segundos e inténtalo de nuevo.

</details>

<details>
<summary>Tras un reinicio, el mando no vuelve</summary>

Faltó el último paso al enlazar. Desenlaza el mando, enlázalo de nuevo y pulsa varias veces Subir volumen al final.

</details>

<details>
<summary>El mando no enciende el televisor</summary>

- Comprueba «Encender mediante Bluetooth» o «Always-on» en el asistente.
- C5: entre la 1 y las 6 aproximadamente se apaga del todo. Activa el encendido de noche.
- CX: unos 2 minutos después de apagarlo no reacciona durante unos 25 segundos. Es normal.

</details>

<details>
<summary>Al apagar el televisor aparece la galería de LG</summary>

Configura «Always Ready» en el LG sin imagen de fondo. Deja «Always-on» activado; si no, el mando no puede encender el televisor pasadas unas horas.

</details>

<details>
<summary>El Apple TV no reacciona</summary>

Activa CEC en el Apple TV y SIMPLINK en el LG, y comprueba el enlace en «Apple TV» en la app.

</details>

<details>
<summary>El deslizamiento en el Apple TV va a tirones</summary>

Conecta el LG y el Apple TV por cable.

</details>

<details>
<summary>El volumen no cambia en los HomePod</summary>

En «Apple TV», pon «Controlar volumen y silencio» en Apple TV. Requiere el enlace por la red.

</details>

<details>
<summary>Un dispositivo HDMI no reacciona</summary>

Activa CEC en el dispositivo y «Controlar con el Siri Remote» para su puerto, consulta [Dispositivos HDMI](HDMI-Devices.es.md).

</details>

<details>
<summary>Siri no responde</summary>

El Apple TV debe estar en pantalla y Siri configurado en la app Casa, consulta [Voz](Voice.es.md). Tras reiniciar el Apple TV puede tardar unos minutos.

</details>

<details>
<summary>Home Assistant no entiende nada</summary>

Comprueba la conexión en la app, en «Home Assistant», y elige «Conectar de nuevo».

</details>

<details>
<summary>El dictado o el videoportero dan un error</summary>

En Home Assistant, permite que el dispositivo realice acciones en las opciones de su entrada de ESPHome.

</details>

<details>
<summary>El botón de micrófono del teclado del LG no hace nada</summary>

Mantén pulsado el botón Siri y habla.

</details>

<details>
<summary>No hay sonido del videoportero o de la voz con un dispositivo HDMI en pantalla</summary>

La salida de sonido digital está en «Pass Through». Activa «Cambiar la salida de sonido a PCM».

</details>

<details>
<summary>El navegador es rechazado</summary>

El permiso ha caducado o se denegó la solicitud. Tras una denegación, espera 10 minutos o usa el PIN.

</details>

<details>
<summary>Una app de LG recién instalada no aparece en la lista</summary>

Corregido en la versión 1.4.1, actualiza.

</details>

<details>
<summary>Hay dos apps RemoteProxy</summary>

El paso desde la versión 1.0.1 o anterior no ha terminado. Abre la app nueva y elige «Actualizar». Si la antigua sigue ahí, desinstálala en Homebrew Channel.

</details>

<details>
<summary>Los mandos dejaron de funcionar tras desinstalar la app</summary>

Es intencionado, consulta [Desinstalar](Updating-and-Uninstalling.es.md#desinstalar).

</details>

¿Nada coincide? Consulta [Informar de un problema](Reporting-Issues.es.md).
