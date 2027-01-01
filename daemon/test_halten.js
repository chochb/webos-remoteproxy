'use strict';
// OK halten: LG (Eingabegeraet) und Apple TV (Hilfsprogramm). Aufruf: node daemon/test_halten.js
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), L = require('./lgkeys'), A = require('./atvkeys');
var got = [], ok = true;
function mk(map) { return new L.Mapper({ map: map, press: function (k, d) { got.push(k + (d ? '+' : '-')); return ok; }, send: function (k) { got.push(k); return true; }, onSent: function () {} }); }
[L.DEFAULT_MAP, A.MAP].forEach(function (map) {
  var m = mk(map); ok = true; got = [];
  m.button({ name: 'Select', down: true }); m.button({ name: 'Select', down: false }); m.button({ name: 'Select', down: false }); assert.deepStrictEqual(got, ['ENTER+', 'ENTER-']);
  got = []; m.button({ name: 'Select', down: true }); m.button({ name: 'Select', down: false, lost: true }); assert.deepStrictEqual(got, ['ENTER+', 'ENTER-'], 'Verbindungsabbruch laesst los');
  got = []; ok = false; m.button({ name: 'Select', down: true }); m.button({ name: 'Select', down: false }); assert.deepStrictEqual(got, ['ENTER+', 'ENTER'], 'Rueckfall auf einfachen Druck');
});
assert.strictEqual(L.findDevice('N: Name="LGE RCU"\nH: Handlers=kbd event1 \n\nN: Name="LGE Network Input"\nH: Handlers=kbd mouse6 event10 \nB: EV=f\n\n'), '/dev/input/event10');
assert.strictEqual(L.findDevice('N: Name="LGE RCU"\nH: Handlers=kbd event1 \n'), null);
assert.strictEqual(L.inputEvent(28, 1, 'arm').toString('hex'), '000000000000000001001c0001000000' + '00000000000000000000000000000000');
assert.strictEqual(L.inputEvent(28, 1, 'arm64').toString('hex'), '0000000000000000' + '000000000000000001001c0001000000' + '000000000000000000000000000000000000000000000000'); // 64-Bit-Node: 24 Byte je Ereignis
process.env.CEC0 = '/dev/null'; // mit dem Ordner webos4 prueft Helper, ob es CEC gibt
var h = new L.Holder(function () {}, '/gibtsnicht'); assert.strictEqual(h.set('ENTER', true), false);
h.fd = 99; assert.strictEqual(h.set('POWER', true), false); assert.strictEqual(h.set('constructor', true), false);
// Wiederholung wie bei der Magic Remote, endet beim Loslassen
var tf = path.join(os.tmpdir(), 'halten-ev-' + process.pid), h2 = new L.Holder(function () {}, '/gibtsnicht'); h2.fd = fs.openSync(tf, 'w');
h2.set('ENTER', true); h2.set('ENTER', false); h2.set('ENTER', true);
setTimeout(function () { h2.set('ENTER', false); }, 720);
function werte() { var b = fs.readFileSync(tf), w = []; for (var n = L.inputEvent(28, 1).length, i = 0; i < b.length; i += n) w.push(b.readInt32LE(i + n / 2 - 4)); return w; }
// Sender: Reihenfolge, Rueckfall
var ev = [], fail = null, luna = [], help = { ready: true, run: function (c, cb) { ev.push(c); setTimeout(cb, 5, fail); } };
var s = new A.Sender(function (u, p, cb) { ev.push(p.key); luna.push(cb); }, function () {}, help);
s.send('LEFT'); assert(s.press('ENTER', true, 2)); assert(s.press('ENTER', false, 2)); assert.strictEqual(s.press('ENTER', false, 2), false);
assert.deepStrictEqual(ev, [0x01000012], 'wartet auf die Taste davor'); luna.shift()({ returnValue: true });
assert.strictEqual(s.press('HOME', true, 2), false); assert.strictEqual(s.press('ENTER', true, 0), false);
setTimeout(function () {
  assert.deepStrictEqual(ev, [0x01000012, 'p 2', 'r']); ev = []; fail = 'err kein Geraet'; s.press('ENTER', true, 2); s.press('ENTER', false, 2);
  setTimeout(function () {
    assert.deepStrictEqual(ev, ['p 2', 0x01000004]); luna.shift()({ returnValue: true });
    // echter Unterprozess
    var f = path.join(os.tmpdir(), 'cechalten-test-' + process.pid); fs.writeFileSync(f, '#!/bin/sh\nwhile read a; do [ "$a" = r ] && echo ok || echo "err x"; done\n', { mode: 493 });
    var p = new A.Helper(f, function () {});
    p.run('p 2', function (e) { assert.strictEqual(e, 'err x'); p.run('r', function (e2) { assert.strictEqual(e2, null); fs.unlinkSync(f); p.p.kill(); setTimeout(function () {
      var w = werte(), n = w.length; fs.unlinkSync(tf); assert.deepStrictEqual(w.slice(0, 3), [1, 0, 1]); assert.strictEqual(w[n - 1], 0); assert(n >= 6 && n <= 9, String(w)); assert(w.slice(3, -1).every(function (v) { return v === 2; }));
      console.log('OK halten'); process.exit(0); }, 800); }); });
  }, 40);
}, 60);
