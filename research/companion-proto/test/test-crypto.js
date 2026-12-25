'use strict';
// Vergleicht die reinen JS-Primitive mit dem nativen crypto eines aktuellen node (>= 16).
// Laeuft NICHT unter node 8 (dort fehlen die nativen Gegenstuecke); unter node 8
// bitte test-vectors.js verwenden.
var crypto = require('crypto');
var assert = require('assert');
var bn = require('../../../daemon/companion/bignum');
var aead = require('../../../daemon/companion/chacha20poly1305');
var c25519 = require('../../../daemon/companion/curve25519');

var N = parseInt(process.argv[2] || '50', 10);

// --- bignum gegen BigInt ---
function big(buf) { return buf.length ? BigInt('0x' + buf.toString('hex')) : 0n; }
for (var i = 0; i < N; i++) {
  var a = crypto.randomBytes(1 + (i * 7) % 400);
  var b = crypto.randomBytes(1 + (i * 13) % 200);
  var A = bn.fromBE(a), B = bn.fromBE(b);
  assert.strictEqual(big(bn.toBE(bn.add(A, B))), big(a) + big(b), 'add');
  assert.strictEqual(big(bn.toBE(bn.mul(A, B))), big(a) * big(b), 'mul');
  if (big(b) > 0n) assert.strictEqual(big(bn.toBE(bn.mod(A, B))), big(a) % big(b), 'mod');
  if (big(a) >= big(b)) assert.strictEqual(big(bn.toBE(bn.sub(A, B))), big(a) - big(b), 'sub');
  assert.strictEqual(big(bn.toBE(bn.shr(A, i % 40))), big(a) >> BigInt(i % 40), 'shr');
  assert.strictEqual(big(bn.toBE(bn.lowBits(A, 130))), big(a) & ((1n << 130n) - 1n), 'lowBits');
  assert.strictEqual(big(bn.toBE(bn.fromLE(a))), big(Buffer.from(a).reverse()), 'fromLE');
}
// modPow ueber DH
var p = crypto.createDiffieHellman(512).getPrime();
for (i = 0; i < 5; i++) {
  var base = crypto.randomBytes(40), exp = crypto.randomBytes(60);
  var expect = 1n, bb = big(base) % big(p), ee = big(exp), mm = big(p);
  while (ee > 0n) { if (ee & 1n) expect = expect * bb % mm; bb = bb * bb % mm; ee >>= 1n; }
  assert.strictEqual(big(bn.modPow(base, exp, p)), expect, 'modPow');
}
console.log('bignum ok');

// --- ChaCha20-Poly1305: RFC 8439 2.8.2 ---
var key = Buffer.from('808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f', 'hex');
var nonce = Buffer.from('070000004041424344454647', 'hex');
var aad = Buffer.from('50515253c0c1c2c3c4c5c6c7', 'hex');
var pt = Buffer.from("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.");
var sealed = aead.jsSeal(key, nonce, pt, aad);
assert.strictEqual(sealed.slice(-16).toString('hex'), '1ae10b594f09e26a7e902ecbd0600691', 'RFC 8439 tag');
assert.strictEqual(sealed.slice(0, 16).toString('hex'), 'd31a8d34648e60db7b86afbc53ef7ec2', 'RFC 8439 ct');
assert.ok(aead.jsOpen(key, nonce, sealed, aad).equals(pt));
for (i = 0; i < N; i++) {
  var k = crypto.randomBytes(32), n = crypto.randomBytes(12);
  var m = crypto.randomBytes(i * 11 % 300), ad = crypto.randomBytes(i % 9);
  var s1 = aead.jsSeal(k, n, m, ad);
  assert.ok(s1.equals(aead.nativeSeal(k, n, m, ad)), 'seal == native');
  assert.ok(aead.jsOpen(k, n, s1, ad).equals(m));
  var bad = Buffer.from(s1); bad[bad.length - 1] ^= 1;
  assert.throws(function () { aead.jsOpen(k, n, bad, ad); });
}
console.log('chacha20-poly1305 ok');

// --- X25519 gegen nativ ---
function rawX25519Pub(priv) {
  var pk = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), priv]), format: 'der', type: 'pkcs8' });
  return crypto.createPublicKey(pk).export({ format: 'der', type: 'spki' }).slice(-32);
}
function nativeShared(priv, pub) {
  var pk = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), priv]), format: 'der', type: 'pkcs8' });
  var pubk = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b656e032100', 'hex'), pub]), format: 'der', type: 'spki' });
  return crypto.diffieHellman({ privateKey: pk, publicKey: pubk });
}
// RFC 7748 6.1
var alice = Buffer.from('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a', 'hex');
assert.strictEqual(c25519.x25519Public(alice).toString('hex'), '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a');
for (i = 0; i < N; i++) {
  var a1 = crypto.randomBytes(32), b1 = crypto.randomBytes(32);
  var pa = c25519.x25519Public(a1);
  assert.ok(pa.equals(rawX25519Pub(a1)), 'x25519 pub');
  var pb = rawX25519Pub(b1);
  assert.ok(c25519.x25519Shared(a1, pb).equals(nativeShared(b1, pa)), 'x25519 shared');
}
console.log('x25519 ok');

// --- Ed25519 gegen nativ ---
function edKey(seed) {
  return crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
}
function edPub(raw) {
  return crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), raw]), format: 'der', type: 'spki' });
}
// RFC 8032 Test 1
var seed1 = Buffer.from('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', 'hex');
assert.strictEqual(c25519.ed25519Public(seed1).toString('hex'), 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a');
assert.strictEqual(c25519.ed25519Sign(seed1, Buffer.alloc(0)).toString('hex'),
  'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b');
for (i = 0; i < N; i++) {
  var sd = crypto.randomBytes(32), msg = crypto.randomBytes(i * 5 % 200);
  var pub = c25519.ed25519Public(sd);
  assert.ok(pub.equals(crypto.createPublicKey(edKey(sd)).export({ format: 'der', type: 'spki' }).slice(-32)), 'ed pub');
  var sig = c25519.ed25519Sign(sd, msg);
  assert.ok(sig.equals(crypto.sign(null, msg, edKey(sd))), 'ed sig');
  assert.ok(c25519.ed25519Verify(pub, msg, sig), 'ed verify');
  var bad2 = Buffer.from(sig); bad2[i % 64] ^= 4;
  assert.ok(!c25519.ed25519Verify(pub, msg, bad2), 'ed verify bad');
  assert.strictEqual(crypto.verify(null, msg, edPub(pub), sig), true);
}
console.log('ed25519 ok');

// --- HKDF gegen nativ ---
var hkdf = require('../../../daemon/companion/hkdf');
for (i = 0; i < 10; i++) {
  var ikm = crypto.randomBytes(32);
  var salts = ['', 'Pair-Verify-Encrypt-Salt'];
  var s0 = salts[i % 2];
  var nat = Buffer.from(crypto.hkdfSync('sha512', ikm, Buffer.from(s0), Buffer.from('ClientEncrypt-main'), 32));
  assert.ok(hkdf.hkdfSha512(ikm, s0, 'ClientEncrypt-main', 32).equals(nat), 'hkdf');
}
console.log('hkdf ok');
