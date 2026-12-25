'use strict';
// ChaCha20-Poly1305 AEAD nach RFC 8439, reines JS (node 8 / OpenSSL 1.0.2 hat es nicht).
// Nutzt die native Implementierung, wenn vorhanden, ausser COMPANION_PURE_JS=1.

var crypto = require('crypto');
var bn = require('./bignum');

var TAG_LEN = 16;

function rotl(v, c) {
  return (v << c) | (v >>> (32 - c));
}

function quarter(x, a, b, c, d) {
  x[a] = (x[a] + x[b]) | 0; x[d] = rotl(x[d] ^ x[a], 16);
  x[c] = (x[c] + x[d]) | 0; x[b] = rotl(x[b] ^ x[c], 12);
  x[a] = (x[a] + x[b]) | 0; x[d] = rotl(x[d] ^ x[a], 8);
  x[c] = (x[c] + x[d]) | 0; x[b] = rotl(x[b] ^ x[c], 7);
}

// Ein 64-Byte-Block Schluesselstrom
function block(key, counter, nonce) {
  var s = new Int32Array(16);
  s[0] = 0x61707865; s[1] = 0x3320646e; s[2] = 0x79622d32; s[3] = 0x6b206574;
  for (var i = 0; i < 8; i++) s[4 + i] = key.readInt32LE(i * 4);
  s[12] = counter | 0;
  s[13] = nonce.readInt32LE(0);
  s[14] = nonce.readInt32LE(4);
  s[15] = nonce.readInt32LE(8);
  var x = new Int32Array(s);
  for (var r = 0; r < 10; r++) {
    quarter(x, 0, 4, 8, 12); quarter(x, 1, 5, 9, 13);
    quarter(x, 2, 6, 10, 14); quarter(x, 3, 7, 11, 15);
    quarter(x, 0, 5, 10, 15); quarter(x, 1, 6, 11, 12);
    quarter(x, 2, 7, 8, 13); quarter(x, 3, 4, 9, 14);
  }
  var out = Buffer.alloc(64);
  for (var j = 0; j < 16; j++) out.writeInt32LE((x[j] + s[j]) | 0, j * 4);
  return out;
}

function chacha20(key, counter, nonce, data) {
  var out = Buffer.alloc(data.length);
  for (var off = 0; off < data.length; off += 64) {
    var ks = block(key, counter++, nonce);
    var n = Math.min(64, data.length - off);
    for (var i = 0; i < n; i++) out[off + i] = data[off + i] ^ ks[i];
  }
  return out;
}

var P1305 = bn.sub(bn.fromBE(Buffer.concat([Buffer.from([3]), Buffer.alloc(16, 0xff)])), bn.fromInt(4)); // 2^130-5

function reduce1305(h) {
  // h mod 2^130-5 ueber hi*2^130 + lo = lo + 5*hi
  while (bn.bitLength(h) > 130) {
    var hi = bn.shr(h, 130);
    var lo = bn.lowBits(h, 130);
    h = bn.add(lo, bn.mul(hi, [5]));
  }
  return h;
}

function poly1305(key, msg) {
  var rBytes = Buffer.from(key.slice(0, 16));
  rBytes[3] &= 15; rBytes[7] &= 15; rBytes[11] &= 15; rBytes[15] &= 15;
  rBytes[4] &= 252; rBytes[8] &= 252; rBytes[12] &= 252;
  var r = bn.fromLE(rBytes);
  var s = bn.fromLE(key.slice(16, 32));
  var h = [];
  for (var off = 0; off < msg.length; off += 16) {
    var chunk = msg.slice(off, Math.min(off + 16, msg.length));
    var m = Buffer.concat([chunk, Buffer.from([1])]);
    h = reduce1305(bn.mul(bn.add(h, bn.fromLE(m)), r));
  }
  if (bn.cmp(h, P1305) >= 0) h = bn.sub(h, P1305);
  var tag = bn.lowBits(bn.add(h, s), 128);
  return bn.toLE(tag, 16);
}

function pad16(n) {
  return Buffer.alloc((16 - (n % 16)) % 16);
}

function le64(n) {
  var b = Buffer.alloc(8);
  b.writeUInt32LE(n >>> 0, 0);
  b.writeUInt32LE(Math.floor(n / 4294967296), 4);
  return b;
}

function macData(aad, ct) {
  return Buffer.concat([aad, pad16(aad.length), ct, pad16(ct.length), le64(aad.length), le64(ct.length)]);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function jsSeal(key, nonce, plaintext, aad) {
  var polyKey = block(key, 0, nonce).slice(0, 32);
  var ct = chacha20(key, 1, nonce, plaintext);
  return Buffer.concat([ct, poly1305(polyKey, macData(aad, ct))]);
}

function jsOpen(key, nonce, sealed, aad) {
  if (sealed.length < TAG_LEN) throw new Error('chacha20poly1305: zu kurz');
  var ct = sealed.slice(0, sealed.length - TAG_LEN);
  var tag = sealed.slice(sealed.length - TAG_LEN);
  var polyKey = block(key, 0, nonce).slice(0, 32);
  if (!timingSafeEqual(poly1305(polyKey, macData(aad, ct)), tag)) {
    throw new Error('chacha20poly1305: Authentifizierung fehlgeschlagen');
  }
  return chacha20(key, 1, nonce, ct);
}

function hasNative() {
  if (process.env.COMPANION_PURE_JS === '1') return false;
  return crypto.getCiphers().indexOf('chacha20-poly1305') !== -1;
}

function nativeSeal(key, nonce, plaintext, aad) {
  var c = crypto.createCipheriv('chacha20-poly1305', key, nonce, { authTagLength: TAG_LEN });
  c.setAAD(aad, { plaintextLength: plaintext.length });
  var ct = Buffer.concat([c.update(plaintext), c.final()]);
  return Buffer.concat([ct, c.getAuthTag()]);
}

function nativeOpen(key, nonce, sealed, aad) {
  var ct = sealed.slice(0, sealed.length - TAG_LEN);
  var d = crypto.createDecipheriv('chacha20-poly1305', key, nonce, { authTagLength: TAG_LEN });
  d.setAAD(aad, { plaintextLength: ct.length });
  d.setAuthTag(sealed.slice(sealed.length - TAG_LEN));
  return Buffer.concat([d.update(ct), d.final()]);
}

// key: 32 Byte, nonce: 12 Byte, aad optional. Rueckgabe: Chiffrat || Tag
function seal(key, nonce, plaintext, aad) {
  aad = aad || Buffer.alloc(0);
  return hasNative() ? nativeSeal(key, nonce, plaintext, aad) : jsSeal(key, nonce, plaintext, aad);
}

function open(key, nonce, sealed, aad) {
  aad = aad || Buffer.alloc(0);
  return hasNative() ? nativeOpen(key, nonce, sealed, aad) : jsOpen(key, nonce, sealed, aad);
}

module.exports = {
  seal: seal,
  open: open,
  jsSeal: jsSeal,
  jsOpen: jsOpen,
  nativeSeal: nativeSeal,
  nativeOpen: nativeOpen,
  hasNative: hasNative,
  TAG_LEN: TAG_LEN
};
