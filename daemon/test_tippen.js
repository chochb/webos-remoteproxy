'use strict';
var assert = require('assert'), P = require('./tippen'), T = P.Tippen, S = require('./settings'), L = require('./lgkeys');
var echt = Date.now, z = 1e6, X = -340, Y = -400; Date.now = function () { return z; };
function neu(auf) { z += 1e4; return new T(auf); }
function m(x, y, n) { var f = []; for (var i = 0; i < (n === undefined ? 1 : n); i++) f.push({ x: X + x, y: Y + y, pressure: 10 }); return { fingers: f }; }
// Beruehrung ueber ms, dabei weg nach rechts, ab (x, y); liefert alle Treffer, z. B. "Mitte" oder "Mitte lang"
function b(t, ms, weg, n, x, y) {
  var r = [], h; function add(e) { if (e) r.push(e.feld + (e.lang ? ' lang' : '')); }
  for (var i = 0; i <= ms; i += 10) { add(t.touch('a', m((x || 0) + (weg || 0) * i / ms, y || 0, n))); z += 10; } z -= 10; add(t.touch('a', m(0, 0, 0))); return r.join();
}
assert.strictEqual(b(neu(), 80), 'Mitte'); assert.strictEqual(b(neu(), 250, 60), 'Mitte'); assert.strictEqual(b(neu(), 80, 140), '', 'Wisch'); assert.strictEqual(b(neu(), 380, 110), 'Mitte', 'traege und gerutscht'); assert.strictEqual(b(neu(), 500), '', 'weder noch'); assert.strictEqual(b(neu(), 10), '', 'Zucken'); assert.strictEqual(b(neu(), 80, 0, 2), '', 'zwei Finger');
assert.strictEqual(b(neu(), 3000), 'Mitte lang', 'nur einmal'); assert.strictEqual(b(neu(), 700, 60), '', 'nicht still'); assert.strictEqual(b(neu(), 700, 0, 2), '');
[[-450, 0, 'Links'], [450, 100, 'Rechts'], [50, 450, 'Oben'], [0, -450, 'Unten'], [200, 200, 'Mitte'], [-660, 0, 'Links'], [300, -290, 'Rechts']].forEach(function (f) { assert.strictEqual(b(neu(), 80, 0, 1, f[0], f[1]), f[2]); assert.strictEqual(b(neu(), 700, 0, 1, f[0], f[1]), f[2] + ' lang'); });
var t = neu(); assert.strictEqual(b(t, 80), 'Mitte'); z += 150; assert.strictEqual(b(t, 80), 'Mitte', 'doppelt'); z += 150; assert.strictEqual(b(t, 500), ''); z += 100; assert.strictEqual(b(t, 80), '', 'gleich nach dem Auflegen'); z += 200; assert.strictEqual(b(t, 80), 'Mitte', 'schneller neuer Versuch'); z += 500; assert.strictEqual(b(t, 80), 'Mitte');
t = neu(); assert.strictEqual(b(t, 80, 0, 1, 320, 0), 'Rechts'); z += 150; assert.strictEqual(b(t, 80, 0, 1, 250, 0), 'Rechts', 'zweites knapp daneben'); z += 600; assert.strictEqual(b(t, 80, 0, 1, 250, 0), 'Mitte'); z += 150; assert.strictEqual(b(t, 80, 0, 1, -450, 0), 'Links', 'weit weg ist ein eigenes');
t = neu(); t.touch('a', m(0, 0)); t.button('a', { name: 'Select', down: true }); z += 80; t.button('a', { name: 'Select', down: false }); assert(!t.touch('a', m(0, 0, 0)), 'Klick'); z += 20; assert.strictEqual(b(t, 80), '', 'Nachfedern'); z += 500; assert.strictEqual(b(t, 80), 'Mitte');
t = neu(); t.button('a', { name: 'VolUp', down: true }); z += 2000; assert.strictEqual(b(t, 80), '', 'andere Taste gehalten'); z += 2000; assert.strictEqual(b(t, 800), '');
t = neu(); t.touch('a', m(0, 0)); z += 100; t.nein('a'); assert(!t.touch('a', m(0, 0, 0))); t = neu(); t.touch('a', m(0, 0)); z += 400; assert(!t.touch('a', m(0, 0, 0)), 'Abriss'); t = neu(); assert(!t.touch('a', m(0, 0, 0)));
// Halten: Beim Aufsetzen gibt die Fingerkuppe nach, danach liegt sie still. Unten zaehlt das nicht
function setzt(y, danach) { var t = neu(), r = ''; for (var i = 0; i <= 800; i += 10) { var e = t.touch('a', m(Math.min(i, 150) / 150 * 60 + (i > 200 ? danach * (i - 200) / 400 : 0), y)); if (e) r += e.feld + (e.lang ? ' lang' : ''); z += 10; } t.touch('a', m(0, 0, 0)); return r; }
assert.strictEqual(setzt(450, 10), 'Oben lang'); assert.strictEqual(setzt(450, 50), '', 'rutscht weiter'); assert.strictEqual(setzt(-450, 5), '', 'Daumen ruht unten');
// Schwarze Remote (A1513): echte Tipper vom C5, 25.12.2026, links, oben, rechts, unten. Mit den Massen der Alu-Remote waere rechts die Mitte
[[-1704, -357, 'Links'], [-749, 451, 'Oben'], [-216, -331, 'Rechts'], [-1042, -1033, 'Unten'], [-955, -265, 'Mitte']].forEach(function (q) {
  assert.strictEqual(P.feld(q[0], q[1], true), q[2]); var t = new T(null, function (a) { return a === 'b'; }), e; z += 5000;
  for (var i = 0; i < 18; i++) { t.touch('b', { fingers: [{ x: q[0], y: q[1], pressure: 10 }] }); z += 10; } e = t.touch('b', m(0, 0, 0)); assert.strictEqual(e && e.feld, q[2]);
});
assert.strictEqual(P.feld(-216, -331), 'Mitte');
(function () {
  var weg = [], t = neu(); t.verworfen = function (a, x) { weg.push(x); }; b(t, 500); z += 500; b(t, 80, 140); z += 500; b(t, 80); t.touch('a', m(0, 0)); t.nein('a', 'Wisch am Apple TV'); z += 100; t.touch('a', m(0, 0, 0)); z += 500; b(t, 2000); z += 500; t.touch('a', m(0, 0)); t.button('a', { name: 'Select', down: true }); z += 80; t.button('a', { name: 'Select', down: false }); t.touch('a', m(0, 0, 0));
  assert.strictEqual(weg.length, 3, weg.join()); assert(/^TippenMitte zaehlt nicht, zu lang: 500 ms, Weg 0, Ruhe davor 9999 ms$/.test(weg[0]), weg[0]); assert(/zu weit/.test(weg[1])); assert(/Wisch am Apple TV/.test(weg[2]));
})();
var auf = []; t = neu(function (a, f) { auf.push(a + ' ' + f); }); t.touch('b', m(0, 0)); assert.strictEqual(b(t, 80), 'Mitte', 'andere Remote stoert nicht'); assert.deepStrictEqual(auf, ['b Mitte', 'a Mitte']); Date.now = echt;
// Belegung: Vorgabe aus, alte Datei, je Feld
var y = function () { return true; }, k = function (o) { return S.keyMap(L.DEFAULT_MAP, S.check({ keys: o }, y)); };
P.FELDER.forEach(function (f) { ['short', 'double', 'long'].forEach(function (g) { assert.strictEqual(S.DEFAULTS.keys['Tippen' + f + '.' + g], 'NONE'); }); assert.strictEqual(k({})['Tippen' + f], undefined); });
assert.deepStrictEqual(k({ 'TippenOben.short': 'MENU' }).TippenOben, { short: 'MENU' }); assert.deepStrictEqual(k({ 'TippenOben.long': 'MENU' }).TippenOben, { long: 'MENU' });
var N = 'TippenLinks', out = [], map = k({ 'TippenLinks.short': 'MENU', 'TippenLinks.double': 'FAV' }), M = new L.Mapper({ mapFor: function () { return map; }, action: function (a) { out.push(a); }, send: function () {}, onSent: function () {} });
function tipp() { M.button({ name: N, down: true, address: 'a' }); M.button({ name: N, down: false, address: 'a' }); }
tipp(); assert.deepStrictEqual(out, []); tipp(); assert.deepStrictEqual(out.splice(0), ['FAV']); tipp();
setTimeout(function () {
  assert.deepStrictEqual(out.splice(0), ['MENU']); map = k({ 'TippenLinks.double': 'FAV' }); tipp();
  setTimeout(function () { assert.deepStrictEqual(out, []); langsam(); }, 350);
}, 350);
// Zweites Antippen setzt nach 250 ms auf und hebt nach 450 ms ab
function langsam() {
  map = k({ 'TippenLinks.short': 'MENU', 'TippenLinks.double': 'FAV' }); tipp(); setTimeout(function () { M.warte(N, 'b', 1); M.warte('TippenOben', 'a', 1); M.warte(N, 'a', 350); }, 250);
  setTimeout(function () { assert.deepStrictEqual(out, []); tipp(); assert.deepStrictEqual(out.splice(0), ['FAV']); console.log('OK Tippen'); }, 450);
}
