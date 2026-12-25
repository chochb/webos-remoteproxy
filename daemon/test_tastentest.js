'use strict';
var assert = require('assert'), T = require('./tastentest').Tastentest, an = true, t = new T({ log: function () {}, ttl: 40, lgAn: function () { return an; } });
function d(n, a) { return t.schluckt(a || 'A', { name: n, down: true }); } function u(n, a) { return t.schluckt(a || 'A', { name: n, down: false }); }
assert(!d('Back')); t.setze(true); assert(!u('Back'), 'vorher gedrueckt: Loslassen kommt an');
['Back', 'Power', 'TV', 'VolUp'].forEach(function (n) { assert(d(n)); assert(u(n)); });
assert(d('Back')); t.setze(false); assert(u('Back'), 'letzte Taste des Tests wirkt auch beim Loslassen nicht'); assert(!d('Back')); assert(!u('Back'));
t.setze(true); an = false; assert(!d('Power'), 'LG aus: Einschalten geht'); u('Power'); an = true;
assert(d('Back')); assert(!u('Back', 'B'));
setTimeout(function () { assert(u('Back')); assert(!d('Back'), 'ohne Meldung der Seite endet der Test'); console.log('test_tastentest OK'); }, 60);
