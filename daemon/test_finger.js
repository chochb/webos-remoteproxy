'use strict';
// node test_finger.js <mitschnitt>: echtes Wischen, Weiche zwischen Pfeiltasten und Finger; Klicks im Mitschnitt bewegen nichts
var assert = require('assert'), fs = require('fs'), F = require('./companion/finger'), T = require('./touch'), R = require('./remote'), S = require('./settings');
var letzte = 0, zeiten = [], uhr = 0, echteUhr = Date.now, out = [], aktiv = true, geht = true, platz = { wer: null }; Date.now = function () { return uhr; };
function neu() { return new F.Finger({ platz: platz, aktiv: function () { return aktiv; }, sende: function (x, y, w, z) { if (!geht) return false; assert(z >= letzte && z <= uhr + 25, 'Zeit'); letzte = z; zeiten.push(z); out.push([w, x, y]); return true; } }); }
function f(x, y) { return { x: x, y: y, pressure: 20 }; }
var LEER = { fingers: [{ x: 0, y: 0, pressure: 0 }] };
function wisch(t, x0, y0, x1, y1, offen) { for (var i = 0; i <= 20; i++) { uhr += 10; t.touch({ fingers: [f(x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20)] }); } if (!offen) t.touch(LEER); }
function hol() { var o = out; out = []; return o; }
function was(o) { return o.map(function (x) { return x[0]; }).join(' ').replace(/move( move)*/, 'move'); }
var STUFEN = S.SPEEDS.map(function (v) { return F.faktor(v[1]); });
var a = neu(), o; a.faktor = 1; wisch(a, -340, -400, 60, -400); o = hol();
assert.strictEqual(was(o), 'down move up'); assert.deepStrictEqual(o[0], ['down', 534, 500], 'beginnt dort, wo der Wisch erkannt ist'); assert.deepStrictEqual(o[o.length - 1], ['up', 829, 500]); assert.deepStrictEqual(o[o.length - 2], ['move', 829, 500]); 
wisch(a, -340, -400, -340, 0); o = hol(); assert(o[o.length - 1][2] < 500, 'hoch auf dem Pad ist oben'); wisch(a, -950, -400, 2000, -400); o = hol(); assert(o[0][1] < 130); assert.strictEqual(o[o.length - 1][1], 1000);
a.faktor = 0.5; wisch(a, -940, -600, 260, -200); o = hol(); assert.deepStrictEqual(o[0], ['down', 500, 500], 'Beginn in der Mitte'); assert(o[o.length - 1][1] > 900 && o[o.length - 1][1] < 1000); a.faktor = 1;
// jede Stufe bringt mehr Weg als die vorige, auch die schnellste bewegt sich vom Rand aus sofort
var wege = STUFEN.map(function (v) { a.faktor = v; wisch(a, -800, -400, -200, -400); var q = hol(); return q[q.length - 1][1] - q[0][1]; });
wege.forEach(function (v, i) { assert(!i || v > wege[i - 1], 'Stufen ' + wege); }); assert(wege[2] > 1.35 * wege[1] && wege[2] < 1.45 * wege[1], 'Stufen ' + wege);
a.faktor = STUFEN[4]; wisch(a, -940, -400, 260, -400); o = hol(); assert(o[2][1] > o[0][1] && o[o.length - 1][1] > 950); wisch(a, 260, -400, -940, -400); o = hol(); assert(o[2][1] < o[0][1] && o[o.length - 1][1] < 50); a.faktor = 1;
// Stufe Normal: ein Wisch ueber das ganze Pad bleibt innerhalb der Flaeche, sonst stuende die Bewegung am Ende still
a.faktor = STUFEN[2]; [[-950, -400, 270, -400], [270, -400, -950, -400], [-340, 210, -340, -1010], [-340, -1010, -340, 210]].forEach(function (v) { wisch(a, v[0], v[1], v[2], v[3]); var q = hol(); assert(q.length > 10); q.forEach(function (x) { assert(x[1] > 0 && x[1] < 1000 && x[2] > 0 && x[2] < 1000, 'Rand ' + x); }); }); a.faktor = 1;
// gleiche Stufe, gleiches Verhaeltnis wie die Pfeiltasten am LG; Stufe 2 ist der halbe Fingerweg
assert.strictEqual(STUFEN[2], 0.5, 'Normal'); STUFEN.forEach(function (v, i) { assert(Math.abs(v * S.SPEEDS[i][1] - 175) < 1e-9); });
// ruhender Finger, Klick, zweiter Finger, Menue des LG, Verbindung weg: nie haengen bleiben
wisch(a, -340, -400, -300, -380); assert.deepStrictEqual(hol(), []);
wisch(a, 0, 0, 200, 0, true); a.button({ down: true }); assert.strictEqual(was(hol()), 'down move up'); wisch(a, 0, 0, 300, 0); assert.deepStrictEqual(hol(), [], 'nach Klick gesperrt bis zum Abheben'); wisch(a, 0, 0, 200, 0); assert.strictEqual(was(hol()), 'down move up');
wisch(a, 0, 0, 200, 0, true); a.touch({ fingers: [f(0, 0), f(9, 9)] }); assert.strictEqual(was(hol()), 'down move up'); a.touch(LEER);
wisch(a, 0, 0, 200, 0, true); aktiv = false; a.touch({ fingers: [f(210, 0)] }); aktiv = true; wisch(a, 210, 0, 0, 0); assert.strictEqual(was(hol()), 'down move up');
geht = false; wisch(a, 0, 0, 200, 0, true); geht = true; wisch(a, 0, 0, 200, 0); assert.deepStrictEqual(hol(), []); assert.strictEqual(platz.wer, null);
// zwei Remotes: nur die erste wischt
var b = neu(); wisch(a, 0, 0, 200, 0, true); hol(); wisch(b, 0, 0, 200, 0); assert.deepStrictEqual(hol(), []); a.touch(LEER); assert.strictEqual(was(hol()), 'up'); wisch(b, 0, 0, 200, 0); assert.strictEqual(was(hol()), 'down move up');
// Zeit der Remote: Kommen drei Meldungen auf einmal an, bleiben ihre echten Abstaende (Zaehler laeuft bei 65536 ueber)
a = neu(); zeiten = []; uhr += 1000; for (var k = 0; k < 30; k++) { if (k % 3 === 0) uhr += 30; a.touch({ seq: (65400 + Math.round(k * 19.9)) & 0xffff, fingers: [f(k * 20, 0)] }); }
a.touch(LEER); hol(); zeiten.slice(1, -1).forEach(function (z, i) { assert(Math.abs(z - zeiten[i] - 10) < 1.1, 'Abstand ' + (z - zeiten[i])); });
// Liegenlassen: Finger loslassen, Pfeil halten bis zum Abheben; Weiterwischen beginnt neu; Einstellung aus: nichts
var ta = [], h = new F.Finger({ platz: platz, aktiv: function () { return aktiv; }, sende: function (x, y, w) { out.push([w, x, y]); return true; }, taste: function (e) { ta.push((e.down ? '+' : '-') + e.name); } });
function ruh(n, x, y) { for (var i = 0; i < n; i++) { uhr += 10; h.touch({ fingers: [f(x + i % 3 * 5, y)] }); } }
hol(); wisch(h, 0, 0, 400, 0, true); ruh(30, 400, 0); assert.deepStrictEqual(ta, []); ruh(30, 400, 0); assert.deepStrictEqual(ta, ['+Right']); assert.strictEqual(was(hol()), 'down move up'); h.touch(LEER); assert.deepStrictEqual(ta, ['+Right', '-Right']);
ta = []; wisch(h, 0, 0, 0, -400, true); ruh(60, 0, -400); wisch(h, 0, -400, 0, 200); assert.deepStrictEqual(ta, ['+Down', '-Down']); assert.strictEqual(was(hol().slice(0, 1)), 'down'); assert.strictEqual(platz.wer, null);
ta = []; wisch(h, 0, 0, 400, 0, true); ruh(60, 400, 0); h.button({ down: true }); assert.deepStrictEqual(ta, ['+Right', '-Right']); h.touch(LEER); ta = []; h.hold = false; wisch(h, 0, 0, 400, 0, true); ruh(60, 400, 0); h.touch(LEER); assert.deepStrictEqual(ta, []); hol();
// Weiche: gilt fuer die ganze Beruehrung
var pf = [], echt = true, pfeil = true, w = new F.Weiche(new T.Touch(function (e) { if (e.down) pf.push(e.name); }), neu(), { echt: function () { return echt; }, pfeil: function () { return pfeil; } });
wisch(w, 0, 0, 100, 0, true); echt = false; wisch(w, 100, 0, 400, 0); assert.strictEqual(was(hol()), 'down move up'); assert.deepStrictEqual(pf, []);
wisch(w, 0, 0, 220, 0, true); echt = true; wisch(w, 220, 0, 240, 0); assert.deepStrictEqual([pf, hol()], [['Right'], []]); echt = pfeil = false; wisch(w, 0, 0, 400, 0); assert.deepStrictEqual([pf.length, hol()], [1, []]);
// Abheben verpasst: naechste Beruehrung waehlt neu
pfeil = true; pf = []; wisch(w, 0, 0, 220, 0, true); w.pfeile.end(); uhr += 1000; echt = true; wisch(w, 0, 0, 300, 0); assert.strictEqual(was(hol()), 'down move up'); w.end();
// frueher Start: leichter Finger in Fahrt; fester Druck, Rutschen beim Aufsetzen und langsames Schieben erst ab 90
var e1 = neu(); function reihe(xs, druck) { xs.forEach(function (v) { uhr += 10; e1.touch({ fingers: [{ x: v, y: 0, pressure: druck }] }); }); var o = hol(); e1.touch(LEER); hol(); return o.length; }
assert(reihe([0, 10, 27, 48], 25) > 0, 'frueh'); assert.strictEqual(reihe([0, 10, 27, 48], 35), 0, 'fester Druck'); assert.strictEqual(reihe([0, 34, 46, 47, 47], 18), 0, 'Aufsetzen'); assert.strictEqual(reihe([0, 9, 18, 27, 36, 45, 54, 63, 72, 81], 20), 0, 'langsam'); assert(reihe([0, 30, 60, 91], 40) > 0);
// Mitschnitt mit echten Klicks
var nach = 0, druck = 0, m = neu(), start = hol(), bew = 0, d = new R.Decoder(function (t, e) { if (t === 'button') { if (e.down) druck++; m.button(e); nach = out.length; } if (t === 'touch') { uhr += 10; m.touch(e); } });
fs.readFileSync(process.argv[2] || __dirname + '/testdata/tasten.txt', 'utf8').split('\n').forEach(function (l) { if (l) d.line(l.replace(/^\S+ /, '')); }); m.end();
bew = hol().filter(function (x) { return x[0] === 'down'; }).length; assert(druck > 10); console.log('Mitschnitt:', druck, 'Klicks,', bew, 'Bewegungen');
assert.strictEqual(nach, 0, 'Klicks bewegen nichts'); assert.strictEqual(bew, 1, 'nur der echte Wisch am Ende');
// Einstellung: Vorgabe aus, alte Dateien gelten weiter, auch mit der frueheren eigenen Stufe fuer den Apple TV
var y = function () { return true; }; assert.deepStrictEqual(S.check({ touch: { speed: 4, echt: true, tempo: 2 } }, y).touch, { on: true, speed: 4, hold: true, echt: true, halten: 3 }); assert.strictEqual(S.check({ touch: { on: true, speed: 2, hold: true } }, y).touch.echt, false); assert.strictEqual(S.check({ touch: { echt: true } }, y).touch.echt, true); assert.throws(function () { S.check({ touch: { echt: 1 } }, y); });
Date.now = echteUhr; console.log('OK finger'); process.exit(0);
