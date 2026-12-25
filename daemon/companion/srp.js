'use strict';
// SRP-6a Client wie bei HAP: RFC-5054-Gruppe 3072 Bit, g = 5, SHA-512, Benutzer "Pair-Setup".
// Formeln wie in HAP-NodeJS/fast-srp-hap (siehe ../../companion.md):
//   k = H(PAD(N) | PAD(g)), x = H(s | H(I ":" p)), u = H(PAD(A) | PAD(B)),
//   S = (B - k*g^x)^(a + u*x) mod N, K = H(PAD(S)),
//   M1 = H(H(N) xor H(g) | H(I) | s | A | B | K), M2 = H(A | M1 | K)

var crypto = require('crypto');
var bn = require('./bignum');

var N_HEX =
  'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DD' +
  'EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED' +
  'EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F' +
  '83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B' +
  'E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA0510' +
  '15728E5A8AAAC42DAD33170D04507A33A85521ABDF1CBA64ECFB850458DBEF0A8AEA71575D060C7DB3970F85A6E1E4C7' +
  'ABF5AE8CDB0933D71E8C94E04A25619DCEE3D2261AD2EE6BF12FFA06D98A0864D87602733EC86A64521F2B18177B200C' +
  'BBE117577A615D6C770988C0BAD946E208E24FA074E5AB3143DB5BFCE0FD108E4B82D120A93AD2CAFFFFFFFFFFFFFFFF';
var N_BUF = Buffer.from(N_HEX, 'hex');
var N = bn.fromBE(N_BUF);
var LEN = N_BUF.length; // 384
var G_BUF = Buffer.from([5]);

function H() {
  var h = crypto.createHash('sha512');
  for (var i = 0; i < arguments.length; i++) h.update(arguments[i]);
  return h.digest();
}

function pad(buf) {
  return bn.toBE(bn.fromBE(buf), LEN);
}

var K_MULT = bn.fromBE(H(N_BUF, pad(G_BUF)));

// Client-Sitzung. a: optional 32 Byte geheimer Wert (fuer Tests).
function SrpClient(username, password, a) {
  this.I = Buffer.from(username, 'utf8');
  this.p = Buffer.from(password, 'utf8');
  this.a = a || crypto.randomBytes(32);
  this.A = bn.modPow(G_BUF, this.a, N_BUF); // 384 Byte, gepolstert
}

SrpClient.prototype.publicKey = function () {
  return this.A;
};

// salt, B als Buffer vom Apple TV. Liefert M1 (Proof).
SrpClient.prototype.process = function (salt, Bbuf) {
  var B = bn.fromBE(Bbuf);
  if (bn.cmp(bn.mod(B, N), []) === 0) throw new Error('SRP: B mod N == 0');
  var x = H(salt, H(this.I, Buffer.from(':'), this.p));
  var u = H(this.A, pad(Bbuf));
  var v = bn.fromBE(bn.modPow(G_BUF, x, N_BUF));
  var kv = bn.mod(bn.mul(K_MULT, v), N);
  var base = bn.mod(bn.sub(bn.add(bn.mod(B, N), N), kv), N);
  var exp = bn.add(bn.fromBE(this.a), bn.mul(bn.fromBE(u), bn.fromBE(x)));
  this.S = bn.modPow(bn.toBE(base, LEN), bn.toBE(exp), N_BUF);
  this.K = H(this.S);
  var hN = H(N_BUF), hg = H(G_BUF);
  var x1 = Buffer.alloc(hN.length);
  for (var i = 0; i < hN.length; i++) x1[i] = hN[i] ^ hg[i];
  this.M1 = H(x1, H(this.I), salt, this.A, pad(Bbuf), this.K);
  return this.M1;
};

SrpClient.prototype.verifyServer = function (M2) {
  var expect = H(this.A, this.M1, this.K);
  return Buffer.compare(expect, M2) === 0;
};

module.exports = { SrpClient: SrpClient, N_BUF: N_BUF, pad: pad, H: H, K_MULT: K_MULT };
