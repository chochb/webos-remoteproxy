'use strict';
process.env.SCHLAF_TEST = '1';
var assert = require('assert'), H = require('./schlaf/service').Halter;
function mk(ms) { var x = { a: [], aus: 0, bis: ms ? Date.now() + ms : 0 };
  x.h = new H({ log: function () {}, rest: function () { return Math.max(0, x.bis - Date.now()); }, antwort: function (t, ack) { x.a.push(ack); }, aus: function () { x.aus++; } }); return x; }
var R = { state: 'Active', timestamp: '1' }, S = { state: 'Active Standby', timestamp: '2' };
// Normal: halten, HomeKit fragt erneut, nach Ablauf genau einmal ausschalten, dann nicht mehr halten
var a = mk(700); a.h.zustand('Active', 'Request Active Standby'); a.h.anfrage(R); a.h.zustand('Active', 'Prepare Active Standby'); a.h.zustand('Active Standby');
setTimeout(function () { a.h.zustand('Active Standby', 'Request Active Standby'); a.h.anfrage(S); a.h.zustand('Active Standby'); assert.deepStrictEqual(a.a, [true, true]); assert.strictEqual(a.aus, 0); }, 300);
setTimeout(function () { assert.strictEqual(a.aus, 1); a.h.anfrage(S); assert.deepStrictEqual(a.a, [true, true, false]); }, 1300);
// Ohne Haltezeit: ablehnen, nie selbst ausschalten
var b = mk(0); b.h.anfrage(R); setTimeout(function () { assert.deepStrictEqual(b.a, [false]); assert.strictEqual(b.aus, 0); }, 1300);
// Haltezeit kommt etwas spaeter
var c = mk(0); c.h.anfrage(R); setTimeout(function () { c.bis = Date.now() + 5000; }, 200); setTimeout(function () { assert.deepStrictEqual(c.a, [true]); c.h.zustand('Active'); }, 400);
// Waehrenddessen wieder eingeschaltet: nicht ausschalten, auch wenn die Meldung fehlt
var d = mk(500); d.h.anfrage(R); d.h.zustand('Active Standby'); d.h.zustand('Active'); var e = mk(300); e.h.anfrage(R); e.h.state = 'Active';
// Start im Standby: halten und danach einmal ausschalten; ohne Haltezeit nichts tun
var f = mk(0); f.h.zustand('Active Standby'); setTimeout(function () { f.bis = Date.now() + 400; }, 200);
var g = mk(0); g.h.zustand('Active Standby'); setTimeout(function () { g.h.zustand('Active'); g.bis = Date.now() + 200; }, 150);
setTimeout(function () { assert.strictEqual(f.aus, 1); assert.strictEqual(g.aus, 0); }, 1300);
setTimeout(function () { assert.strictEqual(d.aus + e.aus, 0); console.log('test_schlaf OK'); }, 1500);
