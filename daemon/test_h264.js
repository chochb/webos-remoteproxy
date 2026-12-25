'use strict';
// Decoder der Klingelansicht: Zusammenbau wie fuer den Browser, dann das Probebild dekodieren und die Farben vergleichen
var assert = require('assert'), vm = require('vm'), K = require('./klingel');
var aus = [], self_ = { location: { href: 'blob:x' } };
var c = { self: self_, postMessage: function (m) { aus.push(m); }, WebAssembly: WebAssembly, atob: function (s) { return Buffer.from(s, 'base64').toString('latin1'); }, console: console, setTimeout: setTimeout, performance: { now: Date.now } };
var js = K.dekoder(); assert(!/^export/m.test(js)); assert(/^[\x00-\x7e]*$/.test(js)); vm.runInNewContext(js, c);
var l = K.probeBilder(); assert.strictEqual(l.length, 75);
(async function () {
  function ab(b) { return new Uint8Array(b).buffer; }
  self_.onmessage({ data: ab(l[0]) }); for (var i = 0; i < 100 && !aus.length; i++) await new Promise(function (r) { setTimeout(r, 50); });
  async function warte(n) { for (var i = 0; i < 200 && (aus.length < n || !aus.length); i++) await new Promise(function (r) { setTimeout(r, 25); }); }
  assert(aus.length, 'kein Bild'); assert(!aus[0].fehler, aus[0].fehler); assert(aus[0].b === 640 && aus[0].h === 360 && aus[0].bild.byteLength === 640 * 360 * 4, 'halbe Groesse');
  // Einzeln und in Ruhe: jedes Bild kommt an
  var t = Date.now(); for (i = 1; i < 25; i++) { self_.onmessage({ data: ab(l[i]) }); await warte(i + 1); } t = Date.now() - t; assert.strictEqual(aus.length, 25);
  // Stau: nur das neueste wird gezeigt, ohne Schluesselbild in der Mitte geht nichts verloren
  var n = aus.length; for (i = 25; i < 45; i++) self_.onmessage({ data: ab(l[i]) }); await new Promise(function (r) { setTimeout(r, 900); });
  assert(aus.length > n && aus.length - n < 10, 'Stau: ' + (aus.length - n)); assert.strictEqual(aus[aus.length - 1].rest, 0); assert(!aus.some(function (x) { return x.fehler; }));
  // Nach langem Stau weiter ab dem Schluesselbild: gleiches Bild wie das allererste
  n = aus.length; for (i = 45; i < 75; i++) self_.onmessage({ data: ab(l[i]) }); self_.onmessage({ data: ab(l[0]) }); await warte(n + 1); await new Promise(function (r) { setTimeout(r, 300); });
  assert.strictEqual(aus.length, n + 1); assert(Buffer.from(aus[n].bild).equals(Buffer.from(aus[0].bild)), 'ab Schluesselbild');
  var p = new Uint8ClampedArray(aus[0].bild), q = (50 * 640 + 550) * 4; console.log('OK h264, ' + Math.round(t / 24) + ' ms je Bild aus 1280x720; Punkt', [p[q], p[q + 1], p[q + 2]].join());
})().catch(function (e) { console.error(e); process.exit(1); });
