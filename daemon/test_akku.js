'use strict';
var assert = require('assert'), fs = require('fs'), K = require('./akku'), R = require('./remote'), S = require('./settings');
var F = '/tmp/siriremote-test-akku-' + process.pid + '.json', A = '02:00:00:12:34:56', G = '02:00:01:00:00:0a', X = '48:a9:1c:00:00:01', an = true, ok = true, grenze = 20, toasts = [];
function neu() { return new K.Akku({ file: F, log: function () {}, luna: function (u, p, cb) { assert(/createToast$/.test(u)); if (ok) toasts.push(p.message); cb({ returnValue: ok }); }, grenze: function () { return grenze; }, an: function () { return an; }, warte: 5 }); }
function take() { return toasts.splice(0); }
var g1 = {}; g1[G] = true; g1[X] = true;
assert.strictEqual(K.name(A, [A, G], g1), 'Siri Remote Alu'); assert.strictEqual(K.name(G, [A, G], g1), 'Siri Remote schwarz'); assert.strictEqual(K.name(G, [G, X], g1), 'Siri Remote schwarz (00:0A)');
// Zeile vom Filter bis zur Meldung, je Remote; Unsinn wird verworfen
var ev = [], h = new R.Hub(function (t, d, a) { if (t === 'battery') ev.push([a, d.pct]); });
h.setSocket(true); ['C 200 ' + A, 'C 201 ' + G + ' 1', 'B 200 82', 'B 201 15', 'B 200 255', 'B 200 x', 'B 299 5', 'B 200 0'].forEach(function (l) { h.line(l); });
assert.deepStrictEqual(ev, [[A, 82], [G, 15], [A, 0]]);
var k = neu(); k.bereit = true; function m(p) { k.meld(A, p, 'Alu'); return take().length; }
assert.deepStrictEqual(k.liste([A], {}), [{ address: A, name: 'Siri Remote Alu', pct: null, laedt: false, t: null }]);
assert.strictEqual(m(80), 0); assert.strictEqual(m(21), 0); k.meld(A, 20, 'Alu'); assert.deepStrictEqual(take(), ['Alu: Akku 20 %, bitte laden']);
assert.strictEqual(m(20), 0); assert.strictEqual(m(12), 0); assert.strictEqual(m(10), 1); assert.strictEqual(m(5), 0);
k = neu(); k.bereit = true; assert.strictEqual(m(4), 0); assert.strictEqual(k.liste([A], {})[0].pct, 4); // Neustart: kein zweiter Hinweis
assert.strictEqual(m(25), 0); assert.strictEqual(m(19), 0); assert.strictEqual(m(30), 0); assert.strictEqual(m(19), 1); // erst nach dem Laden wieder
m(90); grenze = 0; assert.strictEqual(m(3), 0); grenze = 20; m(90);
ok = false; assert.strictEqual(m(15), 0); ok = true; assert.strictEqual(m(15), 1); // fehlgeschlagen: nachholen
m(90); an = false; assert.strictEqual(m(15), 0); k.zeigeBald(); an = true; k.zeigeBald(); k.zeigeBald(); assert.strictEqual(take().length, 0);
var y = function () { return true; }; assert.strictEqual(S.check({}, y).akku, 20); assert.strictEqual(S.check({ akku: 0 }, y).akku, 0); [51, -1, '20', 1.5].forEach(function (v) { assert.throws(function () { S.check({ akku: v }, y); }); });
assert.strictEqual(S.check({}, y).akkuAn, true); assert.strictEqual(S.check({ akkuAn: false }, y).akkuAn, false); assert.throws(function () { S.check({ akkuAn: 1 }, y); });
function warte() { return new Promise(function (r) { setTimeout(r, 40); }); }
(async function () {
  await warte(); assert.strictEqual(take().length, 1); fs.unlinkSync(F);
  // Nach jedem Einschalten: jede = Einstellung, kalt = LG frisch gestartet, zu = gesperrte Remote
  var jede = true, kalt = false, zu = null;
  function neu2() { var n = neu(); n.o.jedesmal = function () { return jede; }; n.o.kalt = function () { return kalt; }; n.o.gesperrt = function (a) { return a === zu; }; return n; }
  async function ein(n) { an = false; n.zeigeBald(); an = true; n.zeigeBald(); await warte(); return take(); }
  an = true; k = neu2(); k.zeigeBald(); await warte(); k.meld(A, 15, 'Alu'); assert.strictEqual(take().length, 1);
  k.zeigeBald(); await warte(); assert.strictEqual(take().length, 0, 'laeuft weiter');
  assert.deepStrictEqual(await ein(k), ['Alu: Akku 15 %, bitte laden']); assert.strictEqual((await ein(k)).length, 1, 'jedes Mal');
  k.meld(A, 14, 'Alu'); assert.strictEqual(take().length, 0, 'nur einmal je Einschalten');
  jede = false; assert.strictEqual((await ein(k)).length, 0, 'abgeschaltet'); jede = true;
  grenze = 0; assert.strictEqual((await ein(k)).length, 0, 'Grenze aus'); grenze = 10; assert.strictEqual((await ein(k)).length, 0, 'ueber der Grenze'); grenze = 20;
  zu = A; assert.strictEqual((await ein(k)).length, 0, 'gesperrt'); zu = null;
  // Neuer Stand kommt vor dem Bild der Startquelle: warten, dann der neue Wert
  an = false; k.zeigeBald(); an = true; k.zeigeBald(); k.meld(A, 13, 'Alu'); assert.strictEqual(take().length, 0, 'nicht vor der Wartezeit'); await warte(); assert.deepStrictEqual(take(), ['Alu: Akku 13 %, bitte laden']);
  an = false; k.zeigeBald(); an = true; k.zeigeBald(); k.meld(A, 90, 'Alu'); await warte(); assert.strictEqual(take().length, 0, 'inzwischen geladen');
  // Alter Stand: erst wenn die Remote sich meldet
  k.meld(A, 15, 'Alu'); take(); k.d[A].t -= 13 * 3600 * 1000; assert.strictEqual((await ein(k)).length, 0, 'alter Stand'); k.meld(A, 15, 'Alu'); assert.strictEqual(take().length, 1);
  // Gleich wieder aus: nichts
  an = false; k.zeigeBald(); an = true; k.zeigeBald(); an = false; k.zeigeBald(); await warte(); assert.strictEqual(take().length, 0);
  // Fehlgeschlagen: beim naechsten Stand nachholen
  ok = false; await ein(k); ok = true; k.meld(A, 15, 'Alu'); assert.strictEqual(take().length, 1);
  // Zwei Remotes in einer Mitteilung
  k.meld(G, 9, 'Schwarz'); take(); assert.deepStrictEqual(await ein(k), ['Alu: Akku 15 %, Schwarz: Akku 9 %, bitte laden']);
  // Neustart nur des Daemons: nichts. Kaltstart des LG, Daemon kommt nach dem Bild: Hinweis
  k = neu2(); k.zeigeBald(); await warte(); assert.strictEqual(take().length, 0); kalt = true; k = neu2(); k.zeigeBald(); await warte(); assert.strictEqual(take().length, 1);
  // Laden: Zeile vom Filter, beide Schreibweisen fuer "am Kabel"
  var kv = [], h2 = new R.Hub(function (t, d, a) { if (t === 'kabel') kv.push([a, d.an]); }); h2.setSocket(true); ['C 200 ' + A, 'L 200 ab', 'L 200 bb', 'L 200 af', 'L 200 fb', 'L 200 00', 'L 200 x', 'L 299 ab'].forEach(function (l) { h2.line(l); });
  assert.deepStrictEqual(kv, [[A, true], [A, true], [A, false], [A, true]]);
  assert.strictEqual(S.check({}, y).akkuLaden, true); assert.throws(function () { S.check({ akkuLaden: 1 }, y); });
  kalt = false; fs.unlinkSync(F); var lad = true; function neu3() { var n = neu2(); n.o.laden = function () { return lad; }; n.o.ruhe = 5; n.bereit = true; n.war = true; return n; }
  async function kab(n, an2) { n.kabel(A, an2, 0xab, 'Alu'); await warte(); return take(); }
  k = neu3(); k.meld(A, 12, 'Alu'); take(); assert.deepStrictEqual(await kab(k, false), [], 'erste Meldung ohne Kabel'); assert.deepStrictEqual(await kab(k, true), ['Alu l\u00e4dt, 12 %']); assert.strictEqual(k.liste([A], {})[0].laedt, true);
  assert.deepStrictEqual(await kab(k, true), [], 'nur einmal'); assert.strictEqual((await ein(k)).length, 0, 'am Kabel kein "bitte laden"');
  k.meld(A, 64, 'Alu'); assert.deepStrictEqual(await kab(k, false), ['Alu vom Kabel getrennt bei 64 %, noch nicht voll']); assert.strictEqual(k.liste([A], {})[0].laedt, false);
  k.kabel(A, true, 0xab, 'Alu'); assert.deepStrictEqual(await kab(k, false), [], 'Wackelkontakt'); await kab(k, true);
  k.meld(A, 100, 'Alu'); await warte(); assert.deepStrictEqual(take(), ['Alu ist voll geladen']); k.meld(A, 100, 'Alu'); await warte(); assert.strictEqual(take().length, 0, 'voll nur einmal'); assert.deepStrictEqual(await kab(k, false), [], 'nach voll abgesteckt');
  assert.deepStrictEqual(await kab(k, true), ['Alu ist voll geladen'], 'voll angesteckt'); await kab(k, false);
  // Neustart des Daemons am Kabel: kein neuer Hinweis. Verbindung weg: kein Blitz
  k.meld(A, 50, 'Alu'); await kab(k, true); k = neu3(); assert.deepStrictEqual(await kab(k, true), []); assert.strictEqual(k.liste([A], {})[0].laedt, true); assert.strictEqual(k.verbunden(A, false), true); assert.strictEqual(k.liste([A], {})[0].laedt, false);
  // LG aus: nur der letzte Hinweis, erst nach dem Einschalten; abgeschaltet; gesperrt; zu alt
  an = false; k.zeigeBald(); assert.deepStrictEqual(await kab(k, false), []); assert.deepStrictEqual(await kab(k, true), []); k.meld(A, 70, 'Alu'); an = true; k.zeigeBald(); await warte(); assert.deepStrictEqual(take(), ['Alu l\u00e4dt, 70 %']);
  lad = false; assert.deepStrictEqual(await kab(k, false), []); lad = true; assert.strictEqual((await ein(k)).length, 0, 'nicht nachgeholt'); zu = A; assert.deepStrictEqual(await kab(k, true), []); zu = null;
  an = false; k.zeigeBald(); await kab(k, false); k.d[A].hinweis.t -= 13 * 3600 * 1000; assert.strictEqual((await ein(k)).length, 0, 'zu alt');
  // Unter der Grenze abgesteckt: ein Hinweis, nicht zwei. Kabel vor dem ersten Akkustand
  k.meld(A, 90, 'Alu'); k.meld(A, 15, 'Alu'); take(); await kab(k, true); k.d[A].stufe = 0; assert.strictEqual((await kab(k, false)).length, 1); await warte(); assert.strictEqual(take().length, 0);
  fs.unlinkSync(F); k = neu3(); assert.deepStrictEqual(await kab(k, true), []); assert.strictEqual(k.liste([A], {})[0].pct, null); k.vergiss(A);
  fs.unlinkSync(F); console.log('test_akku OK');
})().catch(function (e) { console.error(e); process.exit(1); });
