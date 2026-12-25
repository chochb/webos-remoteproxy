'use strict';
// Feste Testvektoren, ohne native Gegenstuecke: laeuft auch unter node 8.
// Aufruf: COMPANION_PURE_JS=1 node test/test-vectors.js
var assert = require('assert');
var crypto = require('crypto');
var bn = require('../../../daemon/companion/bignum');
var srp = require('../../../daemon/companion/srp');
var aead = require('../../../daemon/companion/chacha20poly1305');
var c25519 = require('../../../daemon/companion/curve25519');
var opack = require('../../../daemon/companion/opack');
var tlv8 = require('../../../daemon/companion/tlv8');
var hkdf = require('../../../daemon/companion/hkdf');

function hex(s) { return Buffer.from(s.replace(/\s+/g, ''), 'hex'); }

// --- SRP: HAP-Spezifikation 5.5.2 (aus HAP-NodeJS src/lib/util/srp.spec.ts) ---
var V = {
  s: hex('BEB25379 D1A8581E B5A72767 3A2441EE'),
  a: hex('60975527 035CF2AD 1989806F 0407210B C81EDC04 E2762A56 AFD529DD DA2D4393'),
  B: hex('40F57088 A482D4C7 733384FE 0D301FDD CA9080AD 7D4F6FDF 09A01006 C3CB6D56 2E41639A E8FA21DE 3B5DBA75 85B27558 9BDB2798 63C56280 7B2B9908 3CD1429C DBE89E25 BFBD7E3C AD3173B2 E3C5A0B1 74DA6D53 91E6A06E 465F037A 40062548 39A56BF7 6DA84B1C 94E0AE20 8576156F E5C140A4 BA4FFC9E 38C3B07B 88845FC6 F7DDDA93 381FE0CA 6084C4CD 2D336E54 51C464CC B6EC65E7 D16E548A 273E8262 84AF2559 B6264274 215960FF F47BDD63 D3AFF064 D6137AF7 69661C9D 4FEE4738 2603C88E AA098058 1D077584 61B777E4 356DDA58 35198B51 FEEA308D 70F75450 B71675C0 8C7D8302 FD7539DD 1FF2A11C B4258AA7 0D234436 AA42B6A0 615F3F91 5D55CC3B 966B2716 B36E4D1A 06CE5E5D 2EA3BEE5 A1270E87 51DA45B6 0B997B0F FDB0F996 2FEE4F03 BEE780BA 0A845B1D 92714217 83AE6601 A61EA2E3 42E4F2E8 BC935A40 9EAD19F2 21BD1B74 E2964DD1 9FC845F6 0EFC0933 8B60B6B2 56D8CAC8 89CCA306 CC370A0B 18C8B886 E95DA0AF 5235FEF4 393020D2 B7F30569 04759042'),
  v: hex('9B5E0617 01EA7AEB 39CF6E35 19655A85 3CF94C75 CAF2555E F1FAF759 BB79CB47 7014E04A 88D68FFC 05323891 D4C205B8 DE81C2F2 03D8FAD1 B24D2C10 9737F1BE BBD71F91 2447C4A0 3C26B9FA D8EDB3E7 80778E30 2529ED1E E138CCFC 36D4BA31 3CC48B14 EA8C22A0 186B222E 655F2DF5 603FD75D F76B3B08 FF895006 9ADD03A7 54EE4AE8 8587CCE1 BFDE3679 4DBAE459 2B7B904F 442B041C B17AEBAD 1E3AEBE3 CBE99DE6 5F4BB1FA 00B0E7AF 06863DB5 3B02254E C66E781E 3B62A821 2C86BEB0 D50B5BA6 D0B478D8 C4E9BBCE C2176532 6FBD1405 8D2BBDE2 C33045F0 3873E539 48D78B79 4F0790E4 8C36AED6 E880F557 427B2FC0 6DB5E1E2 E1D7E661 AC482D18 E528D729 5EF74372 95FF1A72 D4027717 13F16876 DD050AE5 B7AD53CC B90855C9 39566483 58ADFD96 6422F524 98732D68 D1D7FBEF 10D78034 AB8DCB6F 0FCF885C C2B2EA2C 3E6AC866 09EA058A 9DA8CC63 531DC915 414DF568 B09482DD AC1954DE C7EB714F 6FF7D44C D5B86F6B D1158109 30637C01 D0F6013B C9740FA2 C633BA89'),
  u: hex('03AE5F3C 3FA9EFF1 A50D7DBB 8D2F60A1 EA66EA71 2D50AE97 6EE34641 A1CD0E51 C4683DA3 83E8595D 6CB56A15 D5FBC754 3E07FBDD D316217E 01A391A1 8EF06DFF'),
  S: hex('F1036FEC D017C823 9C0D5AF7 E0FCF0D4 08B009E3 6411618A 60B23AAB BFC38339 72682312 14BAACDC 94CA1C53 F442FB51 C1B027C3 18AE238E 16414D60 D1881B66 486ADE10 ED02BA33 D098F6CE 9BCF1BB0 C46CA2C4 7F2F174C 59A9C61E 2560899B 83EF6113 1E6FB30B 714F4E43 B735C9FE 6080477C 1B83E409 3E4D456B 9BCA492C F9339D45 BC42E67C E6C02C24 3E49F5DA 42A869EC 855780E8 4207B8A1 EA6501C4 78AAC0DF D3D22614 F531A00D 826B7954 AE8B14A9 85A42931 5E6DD366 4CF47181 496A9432 9CDE8005 CAE63C2F 9CA4969B FE840019 24037C44 6559BDBB 9DB9D4DD 142FBCD7 5EEF2E16 2C843065 D99E8F05 762C4DB7 ABD9DB20 3D41AC85 A58C05BD 4E2DBF82 2A934523 D54E0653 D376CE8B 56DCB452 7DDDC1B9 94DC7509 463A7468 D7F02B1B EB168571 4CE1DD1E 71808A13 7F788847 B7C6B7BF A1364474 B3B7E894 78954F6A 8E68D45B 85A88E4E BFEC1336 8EC0891C 3BC86CF5 00978801 78D86135 E7287234 58538858 D715B7B2 47406222 C1019F53 603F0169 52D49710 0858824C'),
  K: hex('5CBC219D B052138E E1148C71 CD449896 3D682549 CE91CA24 F098468F 06015BEB 6AF245C2 093F98C3 651BCA83 AB8CAB2B 580BBF02 184FEFDF 26142F73 DF95AC50')
};
var x = srp.H(V.s, srp.H(Buffer.from('alice:password123')));
assert.ok(bn.modPow(Buffer.from([5]), x, srp.N_BUF).equals(V.v), 'SRP v');
var cl = new srp.SrpClient('alice', 'password123', V.a);
assert.ok(srp.H(cl.publicKey(), srp.pad(V.B)).equals(V.u), 'SRP u');
cl.process(V.s, V.B);
assert.ok(cl.S.equals(V.S), 'SRP S');
assert.ok(cl.K.equals(V.K), 'SRP K');
console.log('srp (HAP-Vektor v, u, S, K) ok');

// --- ChaCha20-Poly1305 RFC 8439 2.8.2 ---
var sealed = aead.seal(
  hex('808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f'),
  hex('070000004041424344454647'),
  Buffer.from("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it."),
  hex('50515253c0c1c2c3c4c5c6c7'));
assert.strictEqual(sealed.slice(-16).toString('hex'), '1ae10b594f09e26a7e902ecbd0600691');
console.log('chacha20-poly1305 (RFC 8439, ' + (aead.hasNative() ? 'nativ' : 'JS') + ') ok');

// --- X25519 RFC 7748 6.1 ---
var aPriv = hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a');
var bPriv = hex('5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb');
assert.strictEqual(c25519.x25519Shared(aPriv, c25519.x25519Public(bPriv)).toString('hex'),
  '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742');
console.log('x25519 (RFC 7748) ok');

// --- Ed25519 RFC 8032 Test 2 ---
var seed2 = hex('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb');
var sig2 = c25519.ed25519Sign(seed2, hex('72'));
assert.strictEqual(c25519.ed25519Public(seed2).toString('hex'), '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c');
assert.strictEqual(sig2.toString('hex'), '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00');
assert.ok(c25519.ed25519Verify(c25519.ed25519Public(seed2), hex('72'), sig2));
console.log('ed25519 (RFC 8032) ok');

// --- HKDF: Selbstkonsistenz T1 = HMAC(PRK, info|1) ---
var prk = crypto.createHmac('sha512', Buffer.from('salt')).update(Buffer.from('ikm')).digest();
var t1 = crypto.createHmac('sha512', prk).update(Buffer.concat([Buffer.from('info'), Buffer.from([1])])).digest();
assert.ok(hkdf.hkdfSha512(Buffer.from('ikm'), 'salt', 'info', 32).equals(t1.slice(0, 32)));
console.log('hkdf ok');

// --- OPACK ---
var msg = { _i: '_hidC', _t: 2, _c: { _hBtS: 1, _hidC: 5 }, _x: 40000 };
var packed = opack.pack(msg);
assert.deepStrictEqual(opack.unpack(packed), msg);
// Bytes nach pyatv-Regeln: dict(4) "_i" "_hidC" ...
assert.strictEqual(opack.pack({ _hBtS: 1 }).toString('hex'), 'e1455f6842745309');
assert.strictEqual(opack.pack(1000).toString('hex'), '31e803');
assert.strictEqual(opack.pack(opack.float(1000)).toString('hex'), '36' + '0000000000408f40');
assert.strictEqual(opack.pack(Buffer.alloc(3)).toString('hex'), '73000000');
var longList = []; for (var i = 0; i < 20; i++) longList.push(i);
assert.deepStrictEqual(opack.unpack(opack.pack(longList)), longList);
// Rueckverweis: ["abc", "abc"] wie Apple/pyatv es senden koennten: d2 43616263 a0
assert.deepStrictEqual(opack.unpack(hex('d243616263a0')), ['abc', 'abc']);
console.log('opack ok');

// --- TLV8 mit Fragmentierung ---
var big = crypto.randomBytes(600);
var t = tlv8.decode(tlv8.encode([[tlv8.T.SeqNo, Buffer.from([3])], [tlv8.T.PublicKey, big], [tlv8.T.Proof, Buffer.alloc(64, 7)]]));
assert.ok(t[tlv8.T.PublicKey].equals(big));
assert.strictEqual(t[tlv8.T.SeqNo][0], 3);
assert.strictEqual(t[tlv8.T.Proof].length, 64);
console.log('tlv8 ok');
console.log('alle Vektortests bestanden (node ' + process.version + ')');
