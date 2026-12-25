'use strict';
// X25519 (RFC 7748) und Ed25519 (RFC 8032), reines JS.
// Feldarithmetik nach dem Muster von TweetNaCl (Public Domain): 16 Limbs a 16 Bit
// in Float64Array. Konstanten (d, sqrt(-1), Basispunkt) werden beim Laden berechnet
// statt abgeschrieben. Skalare mod L ueber ./bignum. SHA-512 nativ (node 8: ja).
// Nicht seitenkanalfrei im strengen Sinn (bignum.mod), fuer den Prototyp ausreichend.

var crypto = require('crypto');
var bn = require('./bignum');

function gf(init) {
  var r = new Float64Array(16);
  if (init) for (var i = 0; i < init.length; i++) r[i] = init[i];
  return r;
}

var gf0 = gf();
var gf1 = gf([1]);
var _121665 = gf([0xdb41, 1]);

function set25519(r, a) {
  for (var i = 0; i < 16; i++) r[i] = a[i] | 0;
}

function car25519(o) {
  var c = 1;
  for (var i = 0; i < 16; i++) {
    var v = o[i] + c + 65535;
    c = Math.floor(v / 65536);
    o[i] = v - c * 65536;
  }
  o[0] += c - 1 + 37 * (c - 1);
}

function sel25519(p, q, b) {
  var c = ~(b - 1);
  for (var i = 0; i < 16; i++) {
    var t = c & (p[i] ^ q[i]);
    p[i] ^= t;
    q[i] ^= t;
  }
}

function pack25519(o, n) {
  var i, j, b;
  var m = gf(), t = gf();
  for (i = 0; i < 16; i++) t[i] = n[i];
  car25519(t); car25519(t); car25519(t);
  for (j = 0; j < 2; j++) {
    m[0] = t[0] - 0xffed;
    for (i = 1; i < 15; i++) {
      m[i] = t[i] - 0xffff - ((m[i - 1] >> 16) & 1);
      m[i - 1] &= 0xffff;
    }
    m[15] = t[15] - 0x7fff - ((m[14] >> 16) & 1);
    b = (m[15] >> 16) & 1;
    m[14] &= 0xffff;
    sel25519(t, m, 1 - b);
  }
  for (i = 0; i < 16; i++) {
    o[2 * i] = t[i] & 0xff;
    o[2 * i + 1] = t[i] >> 8;
  }
}

function unpack25519(o, n) {
  for (var i = 0; i < 16; i++) o[i] = n[2 * i] + (n[2 * i + 1] << 8);
  o[15] &= 0x7fff;
}

function bytesEqual(a, b) {
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function neq25519(a, b) {
  var c = new Uint8Array(32), d = new Uint8Array(32);
  pack25519(c, a);
  pack25519(d, b);
  return !bytesEqual(c, d);
}

function par25519(a) {
  var d = new Uint8Array(32);
  pack25519(d, a);
  return d[0] & 1;
}

function A(o, a, b) { for (var i = 0; i < 16; i++) o[i] = a[i] + b[i]; }
function Z(o, a, b) { for (var i = 0; i < 16; i++) o[i] = a[i] - b[i]; }

function M(o, a, b) {
  var i, j;
  var t = new Float64Array(31);
  for (i = 0; i < 16; i++) {
    for (j = 0; j < 16; j++) t[i + j] += a[i] * b[j];
  }
  for (i = 0; i < 15; i++) t[i] += 38 * t[i + 16];
  for (i = 0; i < 16; i++) o[i] = t[i];
  car25519(o);
  car25519(o);
}

function S(o, a) { M(o, a, a); }

// o = i^e, e als little-endian Byte-Array (nicht konstantzeitig, nur fuer Konstanten)
function powLE(o, i, eBytes) {
  var r = gf([1]);
  var base = gf();
  set25519(base, i);
  for (var bit = eBytes.length * 8 - 1; bit >= 0; bit--) {
    S(r, r);
    if ((eBytes[bit >> 3] >> (bit & 7)) & 1) M(r, r, base);
  }
  set25519(o, r);
}

function inv25519(o, i) {
  var c = gf();
  var a;
  for (a = 0; a < 16; a++) c[a] = i[a];
  for (a = 253; a >= 0; a--) {
    S(c, c);
    if (a !== 2 && a !== 4) M(c, c, i);
  }
  for (a = 0; a < 16; a++) o[a] = c[a];
}

function pow2523(o, i) {
  var c = gf();
  var a;
  for (a = 0; a < 16; a++) c[a] = i[a];
  for (a = 250; a >= 0; a--) {
    S(c, c);
    if (a !== 1) M(c, c, i);
  }
  for (a = 0; a < 16; a++) o[a] = c[a];
}

// ---- Konstanten berechnen ----
// d = -121665/121666
var D = gf(), D2 = gf(), I = gf();
(function () {
  var t = gf();
  inv25519(t, gf([0xdb42, 1]));
  M(t, t, _121665);
  Z(D, gf0, t);
  car25519(D); car25519(D);
  A(D2, D, D);
  car25519(D2);
  // sqrt(-1) = 2^((p-1)/4), (p-1)/4 = 2^253 - 5
  var e = new Uint8Array(32);
  for (var k = 1; k < 31; k++) e[k] = 0xff;
  e[0] = 0xfb;
  e[31] = 0x1f;
  powLE(I, gf([2]), e);
})();

// ---- X25519 ----
function scalarmult25519(n, p) {
  var z = new Uint8Array(32);
  var x = gf();
  var a = gf(), b = gf(), c = gf(), d = gf(), e = gf(), f = gf();
  var i, r;
  for (i = 0; i < 31; i++) z[i] = n[i];
  z[31] = (n[31] & 127) | 64;
  z[0] &= 248;
  unpack25519(x, p);
  for (i = 0; i < 16; i++) {
    b[i] = x[i];
    d[i] = a[i] = c[i] = 0;
  }
  a[0] = d[0] = 1;
  for (i = 254; i >= 0; --i) {
    r = (z[i >>> 3] >>> (i & 7)) & 1;
    sel25519(a, b, r);
    sel25519(c, d, r);
    A(e, a, c);
    Z(a, a, c);
    A(c, b, d);
    Z(b, b, d);
    S(d, e);
    S(f, a);
    M(a, c, a);
    M(c, b, e);
    A(e, a, c);
    Z(a, a, c);
    S(b, a);
    Z(c, d, f);
    M(a, c, _121665);
    A(a, a, d);
    M(c, c, a);
    M(a, d, f);
    M(d, b, x);
    S(b, e);
    sel25519(a, b, r);
    sel25519(c, d, r);
  }
  inv25519(c, c);
  M(a, a, c);
  var q = new Uint8Array(32);
  pack25519(q, a);
  return Buffer.from(q);
}

var NINE = new Uint8Array(32);
NINE[0] = 9;

function x25519Public(priv) {
  return scalarmult25519(priv, NINE);
}

function x25519Shared(priv, pub) {
  var s = scalarmult25519(priv, pub);
  var zero = true;
  for (var i = 0; i < 32; i++) if (s[i] !== 0) zero = false;
  if (zero) throw new Error('x25519: unzulaessiger Punkt');
  return s;
}

// ---- Ed25519 ----
function add(p, q) {
  var a = gf(), b = gf(), c = gf(), d = gf(), e = gf(), f = gf(), g = gf(), h = gf(), t = gf();
  Z(a, p[1], p[0]); Z(t, q[1], q[0]); M(a, a, t);
  A(b, p[0], p[1]); A(t, q[0], q[1]); M(b, b, t);
  M(c, p[3], q[3]); M(c, c, D2);
  M(d, p[2], q[2]); A(d, d, d);
  Z(e, b, a); Z(f, d, c); A(g, d, c); A(h, b, a);
  M(p[0], e, f); M(p[1], h, g); M(p[2], g, f); M(p[3], e, h);
}

function cswap(p, q, b) {
  for (var i = 0; i < 4; i++) sel25519(p[i], q[i], b);
}

function packPoint(p) {
  var tx = gf(), ty = gf(), zi = gf();
  var r = new Uint8Array(32);
  inv25519(zi, p[2]);
  M(tx, p[0], zi);
  M(ty, p[1], zi);
  pack25519(r, ty);
  r[31] ^= par25519(tx) << 7;
  return Buffer.from(r);
}

// s: 32 Byte little-endian Skalar
function scalarmult(q, s) {
  var p = [gf(), gf(), gf(), gf()];
  set25519(p[0], gf0); set25519(p[1], gf1); set25519(p[2], gf1); set25519(p[3], gf0);
  for (var i = 255; i >= 0; --i) {
    var b = (s[(i / 8) | 0] >> (i & 7)) & 1;
    cswap(p, q, b);
    add(q, p);
    add(p, p);
    cswap(p, q, b);
  }
  return p;
}

function unpackneg(r, p) {
  var t = gf(), chk = gf(), num = gf(), den = gf(), den2 = gf(), den4 = gf(), den6 = gf();
  set25519(r[2], gf1);
  unpack25519(r[1], p);
  S(num, r[1]);
  M(den, num, D);
  Z(num, num, r[2]);
  A(den, r[2], den);
  S(den2, den);
  S(den4, den2);
  M(den6, den4, den2);
  M(t, den6, num);
  M(t, t, den);
  pow2523(t, t);
  M(t, t, num);
  M(t, t, den);
  M(t, t, den);
  M(r[0], t, den);
  S(chk, r[0]);
  M(chk, chk, den);
  if (neq25519(chk, num)) M(r[0], r[0], I);
  S(chk, r[0]);
  M(chk, chk, den);
  if (neq25519(chk, num)) return -1;
  if (par25519(r[0]) === (p[31] >> 7)) Z(r[0], gf0, r[0]);
  M(r[3], r[0], r[1]);
  return 0;
}

// Basispunkt: y = 4/5, x gerade
var BASE = (function () {
  var y = gf(), inv5 = gf();
  inv25519(inv5, gf([5]));
  M(y, gf([4]), inv5);
  var enc = new Uint8Array(32);
  pack25519(enc, y); // Vorzeichenbit 0 = x gerade
  var q = [gf(), gf(), gf(), gf()];
  if (unpackneg(q, enc) !== 0) throw new Error('ed25519: Basispunkt');
  Z(q[0], gf0, q[0]);
  M(q[3], q[0], q[1]);
  return q;
})();

function scalarbase(s) {
  var q = [gf(), gf(), gf(), gf()];
  for (var i = 0; i < 4; i++) set25519(q[i], BASE[i]);
  return scalarmult(q, s);
}

// L = 2^252 + 27742317777372353535851937790883648493
var L = bn.add(
  bn.fromBE(Buffer.from('1000000000000000000000000000000000000000000000000000000000000000', 'hex')),
  bn.fromBE(Buffer.from('14def9dea2f79cd65812631a5cf5d3ed', 'hex'))
);

function modL(buf) {
  return bn.toLE(bn.mod(bn.fromLE(buf), L), 32);
}

function sha512() {
  var h = crypto.createHash('sha512');
  for (var i = 0; i < arguments.length; i++) h.update(arguments[i]);
  return h.digest();
}

function expandSeed(seed) {
  var d = sha512(seed);
  d[0] &= 248;
  d[31] &= 127;
  d[31] |= 64;
  return d;
}

function ed25519Public(seed) {
  var d = expandSeed(seed);
  return packPoint(scalarbase(d.slice(0, 32)));
}

function ed25519Sign(seed, msg) {
  var d = expandSeed(seed);
  var a = d.slice(0, 32);
  var pk = packPoint(scalarbase(a));
  var r = modL(sha512(d.slice(32, 64), msg));
  var R = packPoint(scalarbase(r));
  var h = bn.fromLE(modL(sha512(R, pk, msg)));
  var s = bn.mod(bn.add(bn.fromLE(r), bn.mul(h, bn.fromLE(a))), L);
  return Buffer.concat([R, bn.toLE(s, 32)]);
}

function ed25519Verify(pub, msg, sig) {
  if (sig.length !== 64 || pub.length !== 32) return false;
  if (sig[63] & 224) return false;
  var q = [gf(), gf(), gf(), gf()];
  if (unpackneg(q, pub) !== 0) return false;
  var Sbytes = sig.slice(32, 64);
  if (bn.cmp(bn.fromLE(Sbytes), L) >= 0) return false;
  var h = modL(sha512(sig.slice(0, 32), pub, msg));
  var p = scalarmult(q, h);      // -h*A
  var sb = scalarbase(Sbytes);   // S*B
  add(p, sb);
  return bytesEqual(packPoint(p), sig.slice(0, 32));
}

module.exports = {
  x25519Public: x25519Public,
  x25519Shared: x25519Shared,
  ed25519Public: ed25519Public,
  ed25519Sign: ed25519Sign,
  ed25519Verify: ed25519Verify
};
