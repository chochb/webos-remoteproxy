'use strict';
// Der LG legt App-Fenster ueber das Bild, ohne dessen Einstellungen anzuwenden: Bei HDR und Dolby Vision wirkt Weiss dort zu hell, bei warmem Farbton zu kuehl.
// ton() liefert die Farbe, mit der die Menueseite ihre Farben multipliziert (Deckkraft bleibt), '' = unveraendert.
var HELL = [1, 0.85, 0.72, 0.58], WARM = [0, 0.6, 1, 1.3], FOLGE = [0, 0.3, 0.45, 0.6], MIN = 0.35; // je Stufe: aus, leicht, normal, stark. FOLGE: wie stark die Bildschirmhelligkeit wirkt
// bild: { bereich: dynamicRange des LG (sdr, hdr10, dolbyHdr ...), farbton: colorTemperature -50 warm bis 50 kuehl, licht: backlight 0 bis 100 }
function ton(bild, stufe) {
  var f = parseInt(bild.farbton, 10), w = isNaN(f) ? 0 : Math.min(50, Math.max(0, -f)) / 50 * (WARM[stufe] || 0), h = /hdr|hlg|dolby/i.test(bild.bereich || '') ? HELL[stufe] || 1 : 1;
  var l = parseInt(bild.licht, 10); if (!isNaN(l) && FOLGE[stufe]) h = Math.max(MIN, h * Math.pow(Math.min(100, Math.max(0, l)) / 100, FOLGE[stufe]));
  if (h === 1 && !w) return '';
  return 'rgb(' + [h, h * (1 - 0.07 * w), h * (1 - 0.2 * w)].map(function (x) { return Math.round(255 * x); }).join(',') + ')';
}
// Antwort von settingsservice auf getSystemSettings category picture. Ohne dynamicRange (HDMI mit SDR, eigene App) gilt SDR, sonst blieben die Menues nach Dolby Vision zu dunkel. true, wenn sich etwas geaendert hat
function lies(bild, m) {
  var b = m.dimension && (m.dimension.dynamicRange || ''), f = m.settings && m.settings.colorTemperature, l = m.settings && m.settings.backlight; function text() { return [bild.bereich, bild.farbton, bild.licht].join('/'); } var alt = text();
  if (typeof b === 'string') bild.bereich = b; if (f !== undefined) bild.farbton = f; if (l !== undefined) bild.licht = l;
  return alt !== text();
}
module.exports = { ton: ton, lies: lies, ABO: { category: 'picture', keys: ['colorTemperature', 'backlight'] } };
