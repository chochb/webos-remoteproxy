'use strict';
// Protokoll: normal ohne Tasten und Apps, Fehler bleiben, ausfuehrlich endet von selbst
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), P = require('./protokoll'), n = P.normal;
['[remote] 34:56 Up gedrueckt', '[remote] 34:56 Siri losgelassen (Klingel)', '[touch] Left', '[touch] echt', '[lg] UP gesendet', '[atv] ENTER direkt', '[atv] App-Umschalter offen', '[fg] netflix', '[ziel] LG netflix', '[atv-apps] com.x.y gestartet', '[menue] gewaehlt Fehler-App', '[menue] offen nach 20 ms',
  '[start] APP:netflix geoeffnet | vorher x', '[klingel] es klingelt', '[klingel] Tuer geoeffnet', '[siri] Apple TV hoert zu', '[sprache] 12 Pakete, 0 L\u00fccken, 0 Fehler', '[bildton] sdr 0 80', '[cec] HDMI 2 CEC:SETUP gesendet'].forEach(function (z) { assert.strictEqual(n(z), null, z); });
[['[lg] UP NICHT gesendet', '[lg] Taste NICHT gesendet'], ['[atv] MUTE verworfen, keine Verbindung', '[atv] Taste verworfen, keine Verbindung'], ['[companion] ENTER: Timeout: _hidC', '[companion] Taste: Timeout: _hidC'], ['[atv-apps] com.x.y keine Verbindung zum Apple TV', '[atv-apps] App keine Verbindung zum Apple TV'],
  ['[start] ATV:com.x.y Fehler: weg | vorher netflix', '[start] ATV Fehler: weg ']].forEach(function (x) { assert.strictEqual(n(x[0]), x[1]); });
['[sprache] 12 Pakete, 0 L\u00fccken, 10 Fehler', 'RemoteProxy 1 lauscht auf 8765', 'uncaught Error: x', '[remote] {"socket":true}', '[companion] verbunden nach 20 ms', '[menue] eigenes Menue geht nicht (keine Meldung), LG-Dialog', '[menue] vom LG beendet: x', '[klingel] Kamera: weg', '[klingel] Tuer nicht geoeffnet: x', '[sprache] Home Assistant verbunden', '[akku] A 5 %',
  '[lg] Tasten-Socket verbunden', '[protokoll] ausfuehrlich aus', '[neu] etwas'].forEach(function (z) { assert.strictEqual(n(z), z); });
var f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'proto-')), 'p.json'), t = 1e12, o = { datei: f, jetzt: function () { return t; } }, p = new P.Protokoll(o);
assert(!p.ausfuehrlich() && !p.abgelaufen() && p.zeile('[fg] a') === null); p.setze(true); assert(p.zeile('[fg] a') === '[fg] a' && p.stand().bis === t + P.DAUER);
p = new P.Protokoll(o); assert(p.ausfuehrlich(), 'uebersteht den Neustart'); t += P.DAUER; assert(!p.ausfuehrlich()); assert.strictEqual(p.abgelaufen(), true); assert.strictEqual(p.abgelaufen(), false); assert(!fs.existsSync(f)); p.setze(false);
fs.writeFileSync(f, '{"bis":"x"}'); assert(!new P.Protokoll(o).ausfuehrlich()); fs.unlinkSync(f); fs.rmdirSync(path.dirname(f)); console.log('OK protokoll');
