'use strict';
// Beide Rechenwege muessen dasselbe liefern
var assert = require('assert'), crypto = require('crypto'), bn = require('./companion/bignum'), N = require('./companion/srp').N_BUF;
for (var i = 0; i < 4; i++) { var g = i ? crypto.randomBytes(i === 2 ? 383 : 64) : Buffer.from([5]), e = crypto.randomBytes(i === 3 ? 84 : 32); assert(bn.modPow(g, e, N).equals(bn.modPowDh(g, e, N))); }
// 0, 1 und N-1: Beide Wege lehnen ab
['00', '01', bn.toBE(bn.sub(bn.fromBE(N), [1]), 384).toString('hex')].forEach(function (h) { [bn.modPow, bn.modPowDh].forEach(function (f) { assert.throws(function () { f(Buffer.from(h, 'hex'), Buffer.alloc(32, 7), N); }); }); });
console.log('OK bignum (node ' + process.version + ')');
