'use strict';
// Freigabe am TV: Ablauf, Frist, Grenzen, fremde und alte Marken
var assert = require('assert'), F = require('./freigabe'), i18n = require('./i18n'), echt = Date.now, jetzt = echt(), rufe, n = 0, geht = true, log;
Date.now = function () { return jetzt; };
function neu() { rufe = []; log = []; geht = true; return new F.Freigabe({ log: function () { log.push([].join.call(arguments, ' ')); }, luna: function (u, p, cb) { var w = u.split('/').pop(); rufe.push([w, p]); cb(w === 'createAlert' ? geht ? { returnValue: true, alertId: 'a' + (++n) } : { returnValue: false } : { returnValue: true }); } }); }
function frag(f, ip, name) { var r; f.frage(ip || '10.0.0.5', name === undefined ? 'iPhone' : name, function (x) { r = x; }); return r; }
function dialog() { return rufe.filter(function (r) { return r[0] === 'createAlert'; }).pop()[1]; }
function druck(f, i, d) { f.onAlert({ alertInfo: { message: (d || dialog()).buttons[i].params.message, alertId: 'm' + (++n) } }); }
var f = neu(), r = frag(f), d = dialog();
assert(/^[0-9a-f]{64}$/.test(r.s) && /^\d{4}$/.test(r.code) && r.rest === 60); assert(d.message.indexOf('<b>' + r.code + '</b>') > 0 && /iPhone \(10\.0\.0\.5\)/.test(d.message));
assert.deepStrictEqual(d.buttons.map(function (b) { return b.label; }), ['Ablehnen', 'Einmal erlauben', 'Dauerhaft erlauben'], 'Ablehnen zuerst');
assert(JSON.stringify(d).indexOf(r.s) < 0, 'Schluessel nicht im Dialog'); assert.deepStrictEqual(frag(f, '10.0.0.6'), { besetzt: true });
assert.strictEqual(f.hole(r.s).stand, 'offen'); assert.deepStrictEqual(f.hole('00'), { stand: 'keine' }); assert.deepStrictEqual(f.hole(null), { stand: 'keine' });
jetzt += 2000; f.onAlert({ alertInfo: { message: 'Siri Remote 0000000000000000', alertId: 'x' } }); f.onAlert({ alertInfo: { message: '__proto__', alertId: 'x' } }); f.onAlert({}); assert(f.offen, 'fremde Marke zaehlt nicht');
druck(f, 2); assert.deepStrictEqual(f.hole(r.s), { stand: 'ja', ja: 'dauer', name: 'iPhone', ip: '10.0.0.5' }); assert.deepStrictEqual(f.hole(r.s), { stand: 'keine' }, 'nur einmal abholen');
assert(rufe.filter(function (x) { return x[0] === 'closeAlert'; }).length >= 1); assert(log.join().indexOf(r.code) < 0 && log.join().indexOf(r.s) < 0, 'nichts Geheimes im Log');
// Marke des ersten Dialogs gilt fuer die naechste Anfrage nicht
r = frag(f, '10.0.0.6'); jetzt += 2000; druck(f, 2, d); assert.strictEqual(f.hole(r.s).stand, 'offen'); druck(f, 1); assert.strictEqual(f.hole(r.s).ja, 'einmal');
// Ja verfaellt, wenn es niemand abholt
r = frag(f); jetzt += 2000; druck(f, 1); jetzt += 61000; assert.strictEqual(f.hole(r.s).stand, 'keine');
// Ablehnen: Pause nur fuer diese Adresse, verdoppelt; ein Ja oder der TV hebt sie auf
f = neu(); r = frag(f); jetzt += 2000; druck(f, 0); assert.strictEqual(f.hole(r.s).stand, 'nein'); assert.strictEqual(frag(f).warten, 600); assert(f.gesperrt('10.0.0.5') && !f.gesperrt('10.0.0.6'));
r = frag(f, '10.0.0.6'); assert(r.s); f.abbrechen(); jetzt += 601000; r = frag(f); jetzt += 2000; druck(f, 0); assert.strictEqual(frag(f).warten, 1200); f.entsperren(); assert(frag(f).s); f.abbrechen();
// Druck in der ersten Sekunde: Dialog kommt noch einmal, hoechstens dreimal, ohne Pause
f = neu(); r = frag(f); jetzt += 300; druck(f, 0); assert.strictEqual(f.hole(r.s).stand, 'offen'); assert.strictEqual(rufe.filter(function (x) { return x[0] === 'createAlert'; }).length, 2); assert.strictEqual(f.hole(r.s).code, r.code);
druck(f, 2); druck(f, 2); assert.strictEqual(f.hole(r.s).stand, 'zu'); assert(!f.offen && !f.gesperrt('10.0.0.5'));
// Zurueck schliesst ohne Pause, OK nicht; hoechstens 6 Dialoge in 10 min, auch ueber Adressen hinweg
f = neu(); for (var i = 0; i < 6; i++) { r = frag(f, '10.0.0.' + i); f.onKey('ENTER'); assert(f.offen); f.onKey('BACK'); assert.strictEqual(f.hole(r.s).stand, 'zu'); } assert(frag(f, '10.0.0.9').warten > 0); jetzt += 601000; assert(frag(f, '10.0.0.9').s);
// LG zeigt nichts
f = neu(); geht = false; assert.deepStrictEqual(frag(f), { fehler: true }); assert(!f.offen); geht = true; assert(frag(f).s); f.abbrechen();
for (i = 0; i < 80; i++) f.pause('10.1.0.' + i); assert(Object.keys(f.sperre).length <= 51);
// Namen nur aus der Liste
assert.strictEqual(F.geraet('Mozilla/5.0 (iPhone; <img src=x>'), 'iPhone'); assert.strictEqual(F.geraet('<b>boese</b>'), ''); assert.strictEqual(F.geraet('Mozilla (Macintosh; x)', true), 'iPad'); assert.strictEqual(F.geraet(undefined), ''); assert.strictEqual(F.geraet('X11; Linux; Android 14'), 'Android');
assert(/Ein Ger/.test((frag(f, '10.0.0.7', ''), dialog().message)));  f.abbrechen();
// Sprachen: Platz fuer Code und Adresse in jeder
i18n.LISTE.forEach(function (l) { i18n.setze(l[0]); f = neu(); r = frag(f); var x = dialog(); assert(x.message.indexOf(r.code) > 0 && x.message.indexOf('10.0.0.5') > 0 && x.buttons.length === 3); f.abbrechen(); }); i18n.setze('de');
// Frist, mit echter Uhr
f = neu(); r = frag(f); f.offen.bis = jetzt + 20; clearTimeout(f.offen.timer); f.zeige(f.offen, function () {});
setTimeout(function () { assert.strictEqual(f.hole(r.s).stand, 'frist'); assert.strictEqual(rufe.pop()[0], 'closeAlert'); console.log('OK freigabe'); process.exit(0); }, 60);
