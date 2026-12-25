'use strict';
// Fehlerbericht: Nichts Privates kommt durch, das Wichtige bleibt lesbar
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), B = require('./bericht');
var A = '02:00:00:12:34:56', m = new B.Maske({ remotes: [A], namen: ['Olafs AirPods', 'Rad', 'Apple TV', 'Wohnzimmer', null] }), Z = '2026-12-24T08:00:00.000Z ';
function z(t, tasten) { var r = m.zeile(Z + t, tasten); return r === null ? null : r.slice(Z.length); }
[['[remote] 34:56 Up gedrueckt', null], ['[touch] Left', null], ['[lg] UP gesendet', null], ['[atv] ENTER direkt', null], ['[lg] UP NICHT gesendet', '[lg] Taste NICHT gesendet'], ['[companion] ENTER: Timeout: _hidC', '[companion] Taste: Timeout: _hidC'],
  ['[remote] {"connected":true,"address":"02:00:00:12:34:56"}', '[remote] {"connected":true,"address":"REMOTE-1"}'], ['[sperren] 34:56 gesperrt', '[sperren] REMOTE-1 gesperrt'],
  ['[companion] connect ECONNREFUSED 192.0.2.45:49153', '[companion] connect ECONNREFUSED IP-1:49153'], ['[esphome] abgewiesen: ::ffff:192.0.2.45', '[esphome] abgewiesen: ::ffff:IP-1'], ['[companion] verbunden fe80::1c2:3d4%eth0', '[companion] verbunden IP-2%eth0'], ['[lg] an 127.0.0.1', '[lg] an 127.0.0.1'],
  ['[fg] netflix', '[fg] APP-1'], ['[fg] com.webos.app.hdmi2', '[fg] com.webos.app.hdmi2'], ['[ziel] LG netflix + siriremote.menu', '[ziel] LG APP-1 + siriremote.menu'], ['[atv-apps] de.sender.app gestartet', '[atv-apps] APP-2 gestartet'], ['[start] ATV:de.sender.app geoeffnet | vorher netflix', '[start] ATV:APP-2 geoeffnet | vorher APP-1'],
  ['[menue] gewaehlt Mein Sender', '[menue] gewaehlt'], ['[menue] eigenes Menue geht nicht (keine Meldung), LG-Dialog', '[menue] eigenes Menue geht nicht (keine Meldung), LG-Dialog'], ['[akku] Omas Remote 18 %', '[akku] 18 %'], ['[akku] Hinweis Omas Remote: Akku 16 %', '[akku] : Akku 16 %'],
  ['[hidraw] neu hidraw33 C00TESTSER00 0005:0000004C:00000315 02:00:03:00:00:0C', '[hidraw] neu hidraw33 0005:0000004C:00000315'], ['[namen] 34:56 Oma', '[namen] (ausgelassen)'], ['[neu] Geheimes', '[neu] (ausgelassen)'],
  ['[luna:devices] parse Unexpected {"name":"Nachbar"}', '[luna:devices] parse'], ['[luna:adapter] Fehler com.webos.service.bluetooth2 is not running.', '[luna:adapter] Fehler com.webos.service.bluetooth2 is not running.'],
  ['[klingel] binary_sensor.haus_tuer fehlt, rtsp://cam.lan:554/x', '[klingel] binary_sensor.ENTITAET fehlt, rtsp://...'], ['[koppeln] suche \u201eStube\u201c', '[koppeln] suche \u201e...\u201c'], ['[bild] an olafs airpods, Wohnzimmer, Radio, Rad', '[bild] an NAME-1, NAME-2, Radio, NAME-3'],
  ['[siri] Apple TV hoert zu', '[siri] Apple TV hoert zu'], ['[siri] 123-45-678 a@b.de 0123456789abcdef0123', '[siri] CODE MAIL KENNUNG']
].forEach(function (x) { assert.strictEqual(z(x[0]), x[1], x[0]); });
assert.strictEqual(z('[remote] 34:56 Up gedrueckt', true), '[remote] REMOTE-1 Up gedrueckt'); assert.strictEqual(m.zeile('08:52:13 [wache] Stopp'), '08:52:13 [wache] Stopp'); assert.strictEqual(m.zeile('    at Object.<anonymous> (/home/root/x.js:1:2)'), '    at Object.<anonymous> (/home/root/x.js:1:2)');
assert.strictEqual(m.text('08:52:13.609 CCCD 0x003b, 5c:11:22:33:44:55'), '08:52:13.609 CCCD 0x003b, GERAET-1');
// Jeder Bereich, den der Code schreibt, ist bekannt
var frei = ['namen', 'luna', 'plugin'], alle = {}; ['.', 'companion'].forEach(function (d) { fs.readdirSync(path.join(__dirname, d)).forEach(function (f) { if (!/\.js$/.test(f) || /^test_/.test(f)) return; var s = fs.readFileSync(path.join(__dirname, d, f), 'utf8'), r = /log\('\[([\w-]+)/g, x; while ((x = r.exec(s))) alle[x[1]] = f; }); });
Object.keys(alle).forEach(function (b) { assert(frei.indexOf(b) >= 0 || !/ausgelassen/.test(m.zeile(Z + '[' + b + '] x')), b + ' (' + alle[b] + ') fehlt in BEREICHE'); });
// Einstellungen: nur Abweichungen, Text nur als "(gesetzt)"
var S = require('./settings'), c = JSON.parse(JSON.stringify(S.DEFAULTS)); c.fav = ['ATV:com.sender', 'APP:com.webos.app.hdmi1']; c.klingel.kamera = 'rtsp://cam/x'; c.klingel.an = true; c.start = 'APP:netflix'; c.keys['TV.short'] = 'SET:Timer'; c.remotes[A] = { touch: { on: false } };
var w = m.wert(B.abweichend(c, S.DEFAULTS)); assert.deepStrictEqual(w, { fav: ['ATV:' + m.app('com.sender'), 'APP:com.webos.app.hdmi1'], klingel: { kamera: '(gesetzt)', an: true }, start: 'APP:APP-1', keys: { 'TV.short': 'SET:Timer' }, remotes: { 'REMOTE-1': { touch: { on: false } } } });
// Ganzer Bericht, mit voriger Datei
var d = fs.mkdtempSync(path.join(os.tmpdir(), 'bericht-')); fs.writeFileSync(d + '/a.log.1', Z + '[lg] UP NICHT gesendet\n' + Z + '[lg] DOWN NICHT gesendet\n'); fs.writeFileSync(d + '/a.log', Z + '[touch] Up\n' + Z + '[klingel] Kamera: 10.0.0.9 weg\n');
B.ende(d + '/a.log', 2, function (l) { assert.strictEqual(l.length, 2); B.ende(d + '/a.log', 3, function (l3) { assert(l3.length === 3 && /DOWN/.test(l3[0]));
  B.bericht({ bekannt: { remotes: [], namen: ['Stube'] }, tasten: false, kopf: { Version: '1, Stube' }, conf: c, vorgaben: S.DEFAULTS, dateien: { daemon: d + '/a.log', schlaf: d + '/x', filter: d + '/x' } }, function (t) {
    assert(/Version: 1, NAME-1\n/.test(t)); assert(/2x, zuletzt \S+: \[lg\] Taste NICHT gesendet/.test(t)); assert(/\(1 Zeilen zu Tasten/.test(t)); assert(/== Bluetooth-Filter ==\n\(leer\)/.test(t)); assert(!/Stube|10\.0\.0|netflix|sender|rtsp/.test(t), t);
    fs.readdirSync(d).forEach(function (f) { fs.unlinkSync(d + '/' + f); }); fs.rmdirSync(d); console.log('OK bericht');
  }); }); });
