'use strict';
// Minimale Ganzzahl-Arithmetik ohne BigInt (node 8 hat kein BigInt).
// Darstellung: Array von 16-Bit-Limbs, little-endian, ohne fuehrende Null-Limbs.
// Nur was SRP, Ed25519 (mod L) und Poly1305 brauchen: add, sub, mul, mod, Shifts.
// Modulare Exponentiation (3072 Bit) laeuft nativ ueber crypto.createDiffieHellman,
// siehe modPow().

var crypto = require('crypto');

function norm(a) {
  var n = a.length;
  while (n > 0 && a[n - 1] === 0) n--;
  a.length = n;
  return a;
}

function fromBE(buf) {
  var r = [];
  var i = buf.length;
  while (i > 0) {
    var lo = buf[i - 1];
    var hi = i >= 2 ? buf[i - 2] : 0;
    r.push(lo | (hi << 8));
    i -= 2;
  }
  return norm(r);
}

function fromLE(buf) {
  var b = Buffer.from(buf);
  var r = Buffer.alloc(b.length);
  for (var i = 0; i < b.length; i++) r[i] = b[b.length - 1 - i];
  return fromBE(r);
}

function fromInt(n) {
  var r = [];
  while (n > 0) {
    r.push(n % 65536);
    n = Math.floor(n / 65536);
  }
  return r;
}

// len: Zielgroesse in Bytes (links mit Nullen aufgefuellt); ohne len minimal.
function toBE(a, len) {
  var nbytes = a.length * 2;
  var tmp = Buffer.alloc(nbytes);
  for (var i = 0; i < a.length; i++) {
    tmp[nbytes - 1 - 2 * i] = a[i] & 0xff;
    tmp[nbytes - 2 - 2 * i] = (a[i] >>> 8) & 0xff;
  }
  var start = 0;
  while (start < tmp.length && tmp[start] === 0) start++;
  tmp = tmp.slice(start);
  if (len === undefined) return tmp;
  if (tmp.length > len) throw new Error('bignum: Wert passt nicht in ' + len + ' Bytes');
  var out = Buffer.alloc(len);
  tmp.copy(out, len - tmp.length);
  return out;
}

function toLE(a, len) {
  var be = toBE(a, len);
  var out = Buffer.alloc(be.length);
  for (var i = 0; i < be.length; i++) out[i] = be[be.length - 1 - i];
  return out;
}

function cmp(a, b) {
  if (a.length !== b.length) return a.length < b.length ? -1 : 1;
  for (var i = a.length - 1; i >= 0; i--) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

function add(a, b) {
  var r = [];
  var carry = 0;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) {
    var s = (a[i] || 0) + (b[i] || 0) + carry;
    r.push(s & 0xffff);
    carry = s >>> 16;
  }
  if (carry) r.push(carry);
  return norm(r);
}

// a - b, Voraussetzung a >= b
function sub(a, b) {
  var r = [];
  var borrow = 0;
  for (var i = 0; i < a.length; i++) {
    var s = a[i] - (b[i] || 0) - borrow;
    if (s < 0) {
      s += 65536;
      borrow = 1;
    } else {
      borrow = 0;
    }
    r.push(s);
  }
  if (borrow) throw new Error('bignum.sub: negatives Ergebnis');
  return norm(r);
}

function mul(a, b) {
  if (a.length === 0 || b.length === 0) return [];
  var r = new Array(a.length + b.length);
  var i, j;
  for (i = 0; i < r.length; i++) r[i] = 0;
  for (i = 0; i < a.length; i++) {
    var carry = 0;
    var ai = a[i];
    for (j = 0; j < b.length; j++) {
      // ai*b[j] < 2^32, plus r < 2^16, plus carry < 2^17: bleibt < 2^53
      var t = ai * b[j] + r[i + j] + carry;
      r[i + j] = t % 65536;
      carry = Math.floor(t / 65536);
    }
    var k = i + b.length;
    while (carry) {
      var t2 = r[k] + carry;
      r[k] = t2 % 65536;
      carry = Math.floor(t2 / 65536);
      k++;
    }
  }
  return norm(r);
}

function bitLength(a) {
  if (a.length === 0) return 0;
  var top = a[a.length - 1];
  var bits = 0;
  while (top) {
    bits++;
    top >>>= 1;
  }
  return (a.length - 1) * 16 + bits;
}

function testBit(a, i) {
  var limb = a[i >>> 4];
  return limb ? (limb >>> (i & 15)) & 1 : 0;
}

// r = r*2 + bit (in place)
function shl1In(r, bit) {
  var carry = bit;
  for (var i = 0; i < r.length; i++) {
    var v = (r[i] << 1) | carry;
    r[i] = v & 0xffff;
    carry = v >>> 16;
  }
  if (carry) r.push(carry);
}

// Rest a mod m per Schulmethode bitweise (genuegt fuer wenige Aufrufe).
function mod(a, m) {
  if (m.length === 0) throw new Error('bignum.mod: Division durch 0');
  if (cmp(a, m) < 0) return a.slice();
  var r = [];
  for (var i = bitLength(a) - 1; i >= 0; i--) {
    shl1In(r, testBit(a, i));
    norm(r);
    if (cmp(r, m) >= 0) r = sub(r, m);
  }
  return r;
}

function shr(a, bits) {
  var limbs = bits >>> 4;
  var s = bits & 15;
  var r = [];
  for (var i = limbs; i < a.length; i++) {
    var lo = a[i] >>> s;
    var hi = s ? ((a[i + 1] || 0) << (16 - s)) & 0xffff : 0;
    r.push(lo | hi);
  }
  return norm(r);
}

// a mod 2^bits
function lowBits(a, bits) {
  var limbs = bits >>> 4;
  var s = bits & 15;
  var r = a.slice(0, limbs + (s ? 1 : 0));
  if (s && r.length > limbs) r[limbs] &= (1 << s) - 1;
  return norm(r);
}

// base^exp mod n. Mit BigInt (ab node 10.4) direkt gerechnet: createDiffieHellman prueft dort bei jedem Aufruf erst, ob n eine
// sichere Primzahl ist. Am OLED C9 dauerte das Koppeln dadurch 37 s, so lange wartet der Apple TV nicht.
// Ohne BigInt (node 8) ueber natives DH (OpenSSL BN_mod_exp).
// base, exp, n als Buffer (big-endian). Ergebnis als Buffer mit Laenge von n.
function modPow(baseBuf, expBuf, nBuf) {
  if (typeof BigInt === 'function') return modPowBig(baseBuf, expBuf, nBuf);
  return modPowDh(baseBuf, expBuf, nBuf);
}
function modPowBig(baseBuf, expBuf, nBuf) {
  var gross = function (b) { return BigInt('0x' + (b.toString('hex') || '0')); }, n = gross(nBuf), b = gross(baseBuf) % n, r = BigInt(1), i, k, h;
  if (b < BigInt(2) || b === n - BigInt(1)) throw new Error('modPow: Basis unzulaessig'); // wie OpenSSL: Damit stuende das Ergebnis ohne Kenntnis des Exponenten fest
  for (i = 0; i < expBuf.length; i++) for (k = 7; k >= 0; k--) { r = r * r % n; if (expBuf[i] >> k & 1) r = r * b % n; }
  h = r.toString(16); while (h.length < nBuf.length * 2) h = '0' + h;
  return Buffer.from(h, 'hex');
}
function modPowDh(baseBuf, expBuf, nBuf) {
  var dh = crypto.createDiffieHellman(nBuf, Buffer.from([2]));
  dh.setPrivateKey(expBuf);
  var out = dh.computeSecret(baseBuf);
  return toBE(fromBE(out), nBuf.length);
}

module.exports = {
  fromBE: fromBE,
  fromLE: fromLE,
  fromInt: fromInt,
  toBE: toBE,
  toLE: toLE,
  cmp: cmp,
  add: add,
  sub: sub,
  mul: mul,
  mod: mod,
  shr: shr,
  lowBits: lowBits,
  bitLength: bitLength,
  modPow: modPow,
  modPowDh: modPowDh
};
