'use strict';
// Shortcuts als Rad: Richtung, Springen, Kreisen, Klick, zweite Remote, Weg zur Seite
var assert = require('assert'), R = require('./rad'), E = require('./eigenmenue'), Q = require('./quickmenu'), S = require('./settings'), y = function () { return true; };
function m(x, y, d) { return { fingers: [{ x: x, y: y, pressure: d === undefined ? 20 : d }] }; }
function wisch(r, n, i, dx, dy, a) { for (var k = 0; k <= 10; k++) i = r.touch(a || 'a', m(-340 + dx * k / 10, -400 + dy * k / 10), n, i); return i; }
var r = new R.Rad(), i, n, k, w;
// Jeder Eintrag ist aus jeder Auswahl mit einem Wisch erreichbar
for (n = 1; n <= 8; n++) for (i = 0; i < n; i++) for (k = 0; k < n; k++) { w = 2 * Math.PI * k / n; assert.strictEqual(wisch(r, n, i, Math.sin(w) * 400, Math.cos(w) * 400), k, [n, i, k].join()); r.touch('a', m(0, 0, 0), n, k); }
assert.strictEqual(wisch(r, 8, 0, 80, -80), 0, 'Klickrutschen'); r.end();
// Grenze zwischen zwei Feldern: bleibt; ohne Nachbar in der Naehe gilt das naechste
assert.strictEqual(R.feld(1, 0.9, 4, 1), 1); assert.strictEqual(R.feld(0.95, 1, 4, 1), 1); assert.strictEqual(R.feld(0.95, 1, 4, 0), 0); assert.strictEqual(R.feld(0.5, 1, 4, 1), 0); assert.strictEqual(R.feld(1, 0.001, 2, 0), 0);
// Ohne Abheben umkehren und kreisen
i = wisch(r, 4, 0, 500, 0); assert.strictEqual(i, 1); for (k = 500; k >= -100; k -= 20) i = r.touch('a', m(-340 + k, -400), 4, i); assert.strictEqual(i, 3); r.end();
var folge = []; i = 0; for (k = 0; k <= 80; k++) { w = k / 80 * 2 * Math.PI; n = r.touch('a', m(-340 + 400 * Math.sin(w), -400 + 400 * Math.cos(w)), 8, i); if (n !== i) folge.push(n); i = n; } r.end();
assert(folge.length >= 6 && folge.every(function (x, j) { return !j || x === (folge[j - 1] + 1) % 8; }), 'kreisen: ' + folge);
// Klick sperrt bis zum Abheben, zweite Remote wartet, zwei Finger zaehlen nicht
r.touch('a', m(0, 0), 4, 0); r.button('a', { down: true }); assert.strictEqual(r.touch('a', m(400, 0), 4, 0), 0); r.touch('a', m(0, 0, 0), 4, 0); assert.strictEqual(wisch(r, 4, 0, 400, 0), 1);
assert.strictEqual(wisch(r, 4, 1, 0, -400, 'b'), 1); r.end(); r.touch('a', { fingers: m(0, 0).fingers.concat(m(9, 9).fingers) }, 4, 0); assert.strictEqual(r.touch('a', m(400, 0), 4, 0), 0); r.end(); r.button('a', { down: true }); assert.strictEqual(wisch(r, 4, 0, 400, 0), 1, 'Taste ohne Finger');
// Menue: nur offenes Rad nimmt den Finger, Auswahl geht an die Seite
var rufe = [], los = []; function luna(u, p, cb) { rufe.push(p); cb({ returnValue: true }); }
function neu() { rufe = []; return new E.Menue({ log: function () {}, luna: luna, dialog: new Q.QuickMenu(function () {}, luna), starte: function (p) { los.push(p.label); }, port: 1 }); }
var pu = ['A', 'B', 'C', 'D'].map(function (l) { return { label: l, pfad: 'M' + l, url: 'geheim', params: {} }; }), s = { rad: true, punkte: pu, seite: Q.build(pu) }, F = [{ appId: 'com.webos.app.hdmi3' }, { appId: 'siriremote.menu' }];
function res() { return { t: '', zu: null, writeHead: function (c) { this.c = c; }, write: function (x) { this.t += x; }, on: function (e, f) { this.zu = f; } }; }
function zieh(x, dx, dy) { for (var k = 0; k <= 10; k++) x.wisch('a', m(dx * k / 10, dy * k / 10)); x.wisch('a', m(0, 0, 0)); }
var x = neu(), a = res(), t; assert(!x.radAn(F)); x.bereit(s); assert(!x.radAn(F), 'noch unsichtbar'); x.toggle(s); assert(x.radAn([]), 'gleich nach dem Oeffnen'); t = x.offen.token;
assert.deepStrictEqual(rufe[0].params.rad, ['MA', 'MB', 'MC', 'MD']); assert(!/geheim/.test(JSON.stringify(rufe)));
zieh(x, 400, 0); assert(!x.radStrom('falsch', a)); assert(x.radStrom(t, a)); assert(/data: 1\n\n$/.test(a.t), 'Wisch vor der Verbindung'); zieh(x, 0, -400); assert(/data: 2\n\n$/.test(a.t)); k = a.t; zieh(x, 0, -400); assert.strictEqual(a.t, k, 'schon dort');
assert(x.meldung({ token: t, was: 'steht', i: 0 })); zieh(x, 0, -400); assert.notStrictEqual(a.t, k, 'nach einer Pfeiltaste wieder dorthin'); assert(x.meldung({ token: t, was: 'steht', i: 9 })); assert.strictEqual(x.offen.i, 2);
x.offen.t -= 5000; assert(x.radAn(F)); assert(!x.radAn([F[0]]), 'Fenster weg'); assert(!x.radAn(null)); a.zu(); assert(!x.radAn(F), 'Verbindung weg: Pfeiltasten');
assert(x.meldung({ token: t, was: 'wahl', i: 2 })); assert.deepStrictEqual(los, ['C']); assert(!x.radAn(F)); assert(!x.radStrom(t, a));
x = neu(); x.toggle({ punkte: pu, seite: s.seite }); assert(!x.radAn(F), 'Zeile'); assert.strictEqual(rufe[0].params.rad, undefined); assert(!x.radStrom(x.offen.token, a));
x = neu(); x.toggle({ art: 'fav', punkte: pu, seite: s.seite }); assert(!x.radAn(F), 'Favoriten');
// Loslassen startet, nur wenn eingeschaltet, sichtbar und nach einem Wisch ohne Taste
function losgelassen(an, da, tu) { var x = neu(), a = res(); x.toggle(Object.assign({ loslassen: an }, s)); x.radStrom(x.offen.token, a); if (da) x.meldung({ token: x.offen.token, was: 'da' }); tu(x); clearTimeout(x.offen.uhr); return (a.t.match(/ok -?\d/g) || []).join(); }
function rechts(x) { zieh(x, 400, 0); } function klick(x) { x.wisch('a', m(0, 0)); x.wisch('a', m(400, 0)); x.finger.button('a', { down: true }); x.wisch('a', m(0, 0, 0)); }
assert.strictEqual(losgelassen(true, true, rechts), 'ok 1'); assert.strictEqual(losgelassen(false, true, rechts), ''); assert.strictEqual(losgelassen(true, false, rechts), '', 'noch nicht zu sehen'); assert.strictEqual(losgelassen(true, true, klick), '', 'Taste');
assert.strictEqual(losgelassen(true, true, function (x) { zieh(x, 80, 0); }), 'ok -1', 'Antippen schliesst, solange nichts gewaehlt ist'); assert.strictEqual(losgelassen(false, true, function (x) { zieh(x, 0, 0); }), '');
assert.strictEqual(losgelassen(true, true, function (x) { x.wisch('a', m(0, 0)); x.finger.seit -= 800; x.wisch('a', m(0, 0, 0)); }), '', 'lange aufgelegt'); assert.strictEqual(losgelassen(true, true, function (x) { x.wisch('a', m(0, 0, 0)); }), '', 'nur Abheben');
assert.strictEqual(losgelassen(true, true, function (x) { x.wisch('a', m(0, 0)); x.finger.button('a', { down: true }); x.wisch('a', m(0, 0, 0)); }), '', 'Klick');
assert.strictEqual(losgelassen(true, false, function (x) { x.wisch('a', m(0, 0)); x.meldung({ token: x.offen.token, was: 'da' }); x.wisch('a', m(0, 0, 0)); x.wisch('a', m(0, 0)); x.wisch('a', m(0, 0, 0)); }), 'ok -1', 'lag schon vorher auf, erst das zweite Antippen zaehlt'); assert.strictEqual(losgelassen(true, true, function (x) { zieh(x, 0, 400); }), 'ok 0', 'nach oben');
assert.strictEqual(S.check({}, y).radLos, false); assert.strictEqual(S.check({ radLos: true }, y).radLos, true);
// Nur Kreisen: Winkel um die Mitte des Pads (-340, -400), 0 = oben, im Uhrzeigersinn
var RG = require('./rad').Rad; function bogen(g, von, bis, r, i, n) { var s = von < bis ? 3 : -3; for (var a = von; s > 0 ? a <= bis : a >= bis; a += s) i = g.touch('a', m(-340 + Math.sin(a * Math.PI / 180) * r, -400 + Math.cos(a * Math.PI / 180) * r), n, i, true); return i; }
function strich(g, x0, y0, x1, y1) { var i = 0; for (var k = 0; k <= 30; k++) i = g.touch('a', m(x0 + (x1 - x0) * k / 30, y0 + (y1 - y0) * k / 30), 8, i, true); return i; }
assert.strictEqual(bogen(new RG(), 0, 360, 500, 0, 8), 0, 'eine Runde'); assert.strictEqual(bogen(new RG(), 0, 180, 500, 0, 8), 4); assert.strictEqual(bogen(new RG(), 0, -90, 500, 0, 8), 6, 'gegen den Uhrzeigersinn'); assert.strictEqual(bogen(new RG(), 150, 246, 500, 0, 5), 2, 'ueber unten hinweg');
assert.strictEqual(bogen(new RG(), 0, 180, 500, 0, 6), 3); assert.strictEqual(bogen(new RG(), 0, 360, 500, 0, 6), 0);
assert.strictEqual(bogen(new RG(), 0, 20, 500, 3, 8), 3, 'ruhender Finger'); assert.strictEqual(bogen(new RG(), 0, 180, 150, 3, 8), -1, 'innen');
assert.strictEqual(strich(new RG(), -900, -400, 200, -400), 2, 'Wisch quer durch die Mitte'); assert.strictEqual(strich(new RG(), -340, -950, -340, 150), 0, 'Wisch hoch durch die Mitte'); assert.strictEqual(strich(new RG(), -700, -800, 0, 0), 1, 'Wisch schraeg durch die Mitte');
// Beim Oeffnen ist die Mitte gewaehlt (-1). Kreisen waehlt den Eintrag neben dem Finger, zurueck in der Mitte wieder -1
[[0, 45, 1], [90, 130, 3], [180, 140, 3], [350, 390, 0]].forEach(function (v) { assert.strictEqual(bogen(new RG(), v[0], v[1], 500, -1, 8), v[2], v.join()); });
assert.strictEqual(bogen(new RG(), 0, 20, 500, -1, 8), -1); assert.strictEqual(bogen(new RG(), 0, 90, 250, -1, 8), -1);
(function () {
  function p(g, x, y, i, d) { return g.touch('a', m(x, y, d), 8, i, true); }
  var g = new RG(), i = bogen(g, 0, 90, 500, -1, 8); assert.strictEqual(i, 2); p(g, 0, 0, i, 0); assert(g.los, 'Abheben nach dem Kreisen startet');
  i = bogen(g, 0, 90, 500, -1, 8); assert.strictEqual(p(g, -80, -400, i), 2, 'Totzone'); assert.strictEqual(i = p(g, -200, -400, i), -1, 'Mitte'); assert.strictEqual(p(g, -170, -400, i), -1, 'Rand der Mitte'); p(g, 0, 0, -1, 0); assert(g.los, 'Abheben in der Mitte schliesst');
  p(g, -340, 100, -1); p(g, 0, 0, -1, 0); assert(!g.los, 'Antippen auf dem Ring'); p(g, -340, 100, 3); p(g, 0, 0, 3, 0); assert(!g.los, 'Antippen auf dem Ring bei Auswahl');
  p(g, -340, -400, -1); g.button('a', { down: true }); p(g, 0, 0, -1, 0); assert(!g.los, 'Klick'); p(g, -340, -400, -1); g.alt = true; p(g, 0, 0, -1, 0); assert(!g.los, 'lag schon vor dem Oeffnen auf');
  strich(g, -900, -400, 200, -400); p(g, 0, 0, 2, 0); assert(g.los, 'Wisch quer durch die Mitte startet');
  strich(g, -300, -900, 200, -600); p(g, 0, 0, -1, 0); assert(!g.los, 'Wisch an der Mitte vorbei');
  // Echte Wische nach dem Oeffnen, C5 25.12.2026: aufgesetzt unterhalb der Mitte, zuegig hindurch nach oben. Bis 0.70.1 waehlten die ersten beiden nichts
  [[[-348,-777],[-359,-779],[-366,-752],[-372,-706],[-375,-612],[-362,-445],[-341,-236],[-326,-72],[-300,60],[-275,142],[-263,170],[-260,175],[-262,174],[-261,172],[-260,171],[-259,169]],[[-463,-1027],[-454,-1033],[-456,-1010],[-455,-877],[-451,-675],[-443,-472],[-440,-290],[-428,-129],[-403,-42],[-379,29],[-364,61],[-358,71],[-356,69],[-354,63],[-352,60],[-348,63]],[[-320,-582],[-342,-571],[-353,-561],[-366,-529],[-380,-445],[-377,-310],[-349,-138],[-311,-30],[-275,55],[-259,95],[-253,113],[-252,123],[-251,128],[-250,128],[-250,127],[-250,125]]].forEach(function (l, j) { var h = new RG(), i = -1; l.forEach(function (q) { i = p(h, q[0], q[1], i); }); assert.strictEqual(i, 0, 'echter Wisch ' + j); p(h, 0, 0, i, 0); assert(h.los); });
  // Aus der Mitte nach aussen: der Eintrag in Wischrichtung, auch wenn der Finger neben der Mitte aufsetzt oder erst dorthin zurueckkam
  function weg(g, x, y, grad, l, i) { for (var k = 0; k <= 20; k++) i = p(g, x + Math.sin(grad * Math.PI / 180) * l * k / 20, y + Math.cos(grad * Math.PI / 180) * l * k / 20, i); return i; }
  for (var k = 0; k < 8; k++) [[-340, -400], [-260, -340], [-440, -400]].forEach(function (v) { assert.strictEqual(weg(new RG(), v[0], v[1], k * 45, 450, -1), k, 'aus der Mitte ' + k + ' ' + v); });
  g = new RG(); assert.strictEqual(weg(g, -340, -400, 90, 300, -1), 2); p(g, 0, 0, 2, 0); assert(g.los, 'startet beim Abheben'); assert.strictEqual(weg(g, -340, -400, 90, 120, -1), -1, 'kurz'); p(g, 0, 0, -1, 0);
  g = new RG(); i = bogen(g, 0, 90, 500, -1, 8); i = p(g, -340, -400, i); assert.strictEqual(i, -1); assert.strictEqual(weg(g, -340, -400, 270, 350, i), 6, 'zurueck und wieder hinaus');
  // Zweiter Wisch, waehrend schon etwas gewaehlt ist, neben der Mitte aufgesetzt. Und: Finger liegt noch vom Halten oben auf, waehrend das Rad aufgeht
  g = new RG(); assert.strictEqual(weg(g, -140, -400, 270, 700, 2), 6, 'mit Auswahl aus der Mitte');
  g = new RG(); i = p(g, -340, 50, -1); g.alt = true; i = weg(g, -340, 50, 180, 450, i); assert.strictEqual(i, -1); assert.strictEqual(weg(g, -340, -400, 90, 450, i), 2, 'vom Halten durch die Mitte'); p(g, 0, 0, 2, 0); assert(g.los);
  // Nach dem Hinauswischen folgt die Auswahl dem Finger direkt: weiterkreisen, zurueck, zuegig quer durch die Mitte auf die andere Seite
  g = new RG(); i = weg(g, -340, -400, 0, 450, -1); assert.strictEqual(i, 0); i = bogen(g, 0, 90, 450, i, 8); assert.strictEqual(i, 2, 'folgt sofort'); i = bogen(g, 90, 0, 450, i, 8); assert.strictEqual(i, 0, 'folgt zurueck');
  i = weg(g, -340, 50, 180, 900, i); assert.strictEqual(i, 4, 'durch die Mitte'); i = p(g, -340, -400, i); assert.strictEqual(i, -1); p(g, 0, 0, i, 0); assert(g.los, 'Mitte schliesst');
  assert.strictEqual(bogen(new RG(), 0, 45, 290, -1, 8), -1, 'innen am Rand gekreist'); assert.strictEqual(bogen(new RG(), 0, 60, 310, -1, 8), 1);
})();
x = neu(); (function () { var r = res(); x.toggle(s); x.radStrom(x.offen.token, r); x.klick(); assert(!/ok/.test(r.t), 'noch nicht zu sehen'); x.meldung({ token: x.offen.token, was: 'da' }); x.klick(); assert(!/ok/.test(r.t), 'nichts gewaehlt'); x.meldung({ token: x.offen.token, was: 'steht', i: 0 }); x.klick(); assert(/ok 0/.test(r.t)); clearTimeout(x.offen.uhr); })();
assert.strictEqual(S.check({}, y).radRing, true); assert.strictEqual(S.check({ radRing: false, radKlick: false }, y).radKlick, false);
// Schalter, Groesse und Platz
assert.strictEqual(S.check({}, y).radPlatz, 5); assert.strictEqual(S.check({ radPlatz: 9 }, y).radPlatz, 9); [0, 10, '5'].forEach(function (g) { assert.throws(function () { S.check({ radPlatz: g }, y); }); });
x = neu(); x.toggle(Object.assign({ platz: 3 }, s)); assert.strictEqual(rufe[0].params.platz, 3); clearTimeout(x.offen.uhr);
assert.strictEqual(S.check({}, y).radGroesse, 2); assert.strictEqual(S.check({ radGroesse: 4 }, y).radGroesse, 4); [0, 5, '2'].forEach(function (g) { assert.throws(function () { S.check({ radGroesse: g }, y); }); });
assert.strictEqual(S.check({}, y).rad, true); assert.strictEqual(S.check({ rad: false }, y).rad, false); assert.throws(function () { S.check({ rad: 1 }, y); });
console.log('OK Rad'); process.exit();
