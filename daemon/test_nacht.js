'use strict';
// Nachts einschaltbar: Pausenfenster, Antwort des Schlafdienstes, Datei fuer ihn
process.env.SCHLAF_TEST = '1';
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), S = require('./schlaf/service'), N = require('./nacht'), E = require('./settings');
function um(h, m, s) { return new Date(2026, 11, 24, h, m, s || 0); }
function p(t, h, m, s) { return S.inPause(t, um(h, m, s)); }
// LG schaltet 60 s vor der Zeit um, letzte Nacht kam die Anfrage um 01:00:00
assert(!p('60 360', 0, 58, 59)); assert(p('60 360', 0, 59)); assert(p('60 360', 1, 0)); assert(p('60 360', 5, 59, 59)); assert(!p('60 360', 6, 0)); assert(!p('60 360', 9, 34));
assert(p('1380 240', 23, 0) && p('1380 240', 0, 0) && p('1380 240', 3, 59) && !p('1380 240', 4, 0) && !p('1380 240', 22, 58)); // ueber Mitternacht
assert(p('0 300', 23, 59) && p('0 300', 0, 0) && !p('0 300', 5, 0)); assert(p('60 60', 12, 0)); // gleich: LG pausiert immer
['', null, 'x', '60', '60 9999', '60 360 1'].forEach(function (t) { assert.strictEqual(p(t, 2, 0), false); });
// Antwort sofort (LG wartet nicht lange), nie selbst ausschalten; ohne Option wie bisher ablehnen
function mk(nacht, rest) { var x = { a: [], aus: 0 }; x.h = new S.Halter({ log: function () {}, rest: function () { return rest || 0; }, nacht: function () { return nacht; }, antwort: function (t, ack) { x.a.push(ack); }, aus: function () { x.aus++; } }); return x; }
var a = mk(true); a.h.zustand('Active Standby'); a.h.anfrage({ state: 'Active', reason: 'remoteKey', timestamp: '1' }); a.h.anfrage({ state: 'Active Standby', reason: 'alwaysOn', timestamp: '2' }); assert.deepStrictEqual(a.a, [true, true]);
var b = mk(false); b.h.anfrage({ state: 'Active Standby', reason: 'alwaysOn', timestamp: '1' }); assert.deepStrictEqual(b.a, [false]);
// Datei: nur mit Option, Always-on und passendem Geraet
var f = path.join(os.tmpdir(), 'nacht-' + process.pid), an = true, passt = true, n = new N.Nacht({ log: function () {}, an: function () { return an; }, passt: function () { return passt; }, datei: f });
function da() { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } }
n.setze(); assert.strictEqual(da(), null); assert.strictEqual(n.stand(), null);
var C5 = { alwaysOnDisableStartHour: '1', alwaysOnDisableEndMinute: '0', alwaysOnDisableEndHour: '6', alwaysOn: 'on', alwaysOnDisableStartMinute: '0' }; // gelesen 23.12.2026
n.lg(C5); assert.strictEqual(da(), '60 360'); assert.deepStrictEqual(n.stand(), { von: 60, bis: 360 });
n.lg({ alwaysOnDisableStartHour: '24' }); assert.strictEqual(da(), '0 360'); n.lg(C5);
n.lg({ alwaysOn: 'off' }); assert.strictEqual(da(), null); assert.strictEqual(n.stand(), null); n.lg({ alwaysOn: 'on' }); assert.strictEqual(da(), '60 360');
an = false; n.setze(); assert.strictEqual(da(), null); assert(n.stand()); an = true; passt = false; n.setze(); assert.strictEqual(da(), null); assert.strictEqual(n.stand(), null);
n.lg(undefined);
assert.strictEqual(E.check({}, function () { return true; }).nacht, false); assert.strictEqual(E.check({ nacht: true }, function () { return true; }).nacht, true); assert.throws(function () { E.check({ nacht: 1 }, function () { return true; }); });
setTimeout(function () { assert.strictEqual(a.aus + b.aus, 0); console.log('test_nacht OK'); process.exit(0); }, 700);
