'use strict';
// Ende-zu-Ende-Test gegen einen simulierten Apple TV (Gegenstelle nach denselben
// Formeln, also nur ein Selbstkonsistenz-Test von Framing, Pairing, Verify und
// Verschluesselung, KEIN Kompatibilitaetsnachweis mit echtem tvOS).
// Laeuft unter node 8 und aktuell: COMPANION_PURE_JS=1 node test/test-e2e.js
var net = require('net');
var crypto = require('crypto');
var assert = require('assert');

var bn = require('./companion/bignum');
var srpLib = require('./companion/srp');
var opack = require('./companion/opack');
var tlv8 = require('./companion/tlv8');
var aead = require('./companion/chacha20poly1305');
var c25519 = require('./companion/curve25519');
var hkdf = require('./companion/hkdf').hkdfSha512;
var companion = require('./companion/companion');

var T = tlv8.T;
var PIN = '4711';
var H = srpLib.H;
var N_BUF = srpLib.N_BUF;
var N = bn.fromBE(N_BUF);

function FakeAtv() {
  this.seed = crypto.randomBytes(32);
  this.ltpk = c25519.ed25519Public(this.seed);
  this.id = Buffer.from('FAKE-ATV-ID');
  this.clients = {};
  this.received = [];
}

FakeAtv.prototype.listen = function () {
  var self = this;
  return new Promise(function (resolve) {
    self.server = net.createServer(function (s) { self.handle(s); });
    self.server.listen(0, '127.0.0.1', function () { resolve(self.server.address().port); });
  });
};

FakeAtv.prototype.handle = function (sock) {
  var self = this;
  var st = { buf: Buffer.alloc(0), outKey: null, inKey: null, outC: 0, inC: 0 };
  function send(type, obj) {
    var payload = opack.pack(obj);
    var len = payload.length + (st.outKey ? 16 : 0);
    var header = Buffer.from([type, (len >> 16) & 255, (len >> 8) & 255, len & 255]);
    if (st.outKey) payload = aead.seal(st.outKey, companion.counterNonce(st.outC++), payload, header);
    sock.write(Buffer.concat([header, payload]));
  }
  sock.on('data', function (d) {
    st.buf = Buffer.concat([st.buf, d]);
    while (st.buf.length >= 4) {
      var len = (st.buf[1] << 16) | (st.buf[2] << 8) | st.buf[3];
      if (st.buf.length < 4 + len) return;
      var header = st.buf.slice(0, 4), payload = st.buf.slice(4, 4 + len);
      st.buf = st.buf.slice(4 + len);
      if (st.inKey) payload = aead.open(st.inKey, companion.counterNonce(st.inC++), payload, header);
      self.frame(st, header[0], opack.unpack(payload), send);
    }
  });
};

FakeAtv.prototype.frame = function (st, type, obj, send) {
  var FT = companion.FrameType;
  var t, resp;
  if (type === FT.PS_Start || type === FT.PS_Next) {
    t = tlv8.decode(obj._pd);
    assert.strictEqual(obj._pwTy, 1);
    var seq = t[T.SeqNo][0];
    if (seq === 1) {
      st.salt = crypto.randomBytes(16);
      var x = H(st.salt, H(Buffer.from('Pair-Setup:' + PIN)));
      st.v = bn.fromBE(bn.modPow(Buffer.from([5]), x, N_BUF));
      st.b = crypto.randomBytes(32);
      var gb = bn.fromBE(bn.modPow(Buffer.from([5]), st.b, N_BUF));
      st.B = bn.toBE(bn.mod(bn.add(bn.mul(srpLib.K_MULT, st.v), gb), N), 384);
      send(FT.PS_Next, { _pd: tlv8.encode([[T.SeqNo, [2]], [T.Salt, st.salt], [T.PublicKey, st.B]]) });
    } else if (seq === 3) {
      var A = t[T.PublicKey];
      var u = bn.fromBE(H(srpLib.pad(A), st.B));
      var base = bn.mod(bn.mul(bn.fromBE(A), bn.fromBE(bn.modPow(bn.toBE(st.v, 384), bn.toBE(u), N_BUF))), N);
      var S = bn.modPow(bn.toBE(base, 384), st.b, N_BUF);
      st.K = H(S);
      var hN = H(N_BUF), hg = H(Buffer.from([5])), xx = Buffer.alloc(64);
      for (var i = 0; i < 64; i++) xx[i] = hN[i] ^ hg[i];
      var M1 = H(xx, H(Buffer.from('Pair-Setup')), st.salt, A, st.B, st.K);
      if (!M1.equals(t[T.Proof])) {
        send(FT.PS_Next, { _pd: tlv8.encode([[T.SeqNo, [4]], [T.Error, [2]]]) });
        return;
      }
      send(FT.PS_Next, { _pd: tlv8.encode([[T.SeqNo, [4]], [T.Proof, H(A, M1, st.K)]]) });
    } else if (seq === 5) {
      var encKey = hkdf(st.K, 'Pair-Setup-Encrypt-Salt', 'Pair-Setup-Encrypt-Info', 32);
      var inner = tlv8.decode(aead.open(encKey, companion.nonce8('PS-Msg05'), t[T.EncryptedData]));
      var iosX = hkdf(st.K, 'Pair-Setup-Controller-Sign-Salt', 'Pair-Setup-Controller-Sign-Info', 32);
      assert.ok(c25519.ed25519Verify(inner[T.PublicKey], Buffer.concat([iosX, inner[T.Identifier], inner[T.PublicKey]]), inner[T.Signature]), 'M5 Signatur');
      assert.strictEqual(opack.unpack(inner[T.Name]).name, 'e2e-test');
      this.clients[inner[T.Identifier].toString('hex')] = inner[T.PublicKey];
      var atvX = hkdf(st.K, 'Pair-Setup-Accessory-Sign-Salt', 'Pair-Setup-Accessory-Sign-Info', 32);
      var sig = c25519.ed25519Sign(this.seed, Buffer.concat([atvX, this.id, this.ltpk]));
      var enc = aead.seal(encKey, companion.nonce8('PS-Msg06'), tlv8.encode([[T.Identifier, this.id], [T.PublicKey, this.ltpk], [T.Signature, sig]]));
      send(FT.PS_Next, { _pd: tlv8.encode([[T.SeqNo, [6]], [T.EncryptedData, enc]]) });
    }
    return;
  }
  if (type === FT.PV_Start) {
    assert.strictEqual(obj._auTy, 4);
    t = tlv8.decode(obj._pd);
    st.cPub = t[T.PublicKey];
    var priv = crypto.randomBytes(32);
    st.pub = c25519.x25519Public(priv);
    st.shared = c25519.x25519Shared(priv, st.cPub);
    st.sk = hkdf(st.shared, 'Pair-Verify-Encrypt-Salt', 'Pair-Verify-Encrypt-Info', 32);
    var s2 = c25519.ed25519Sign(this.seed, Buffer.concat([st.pub, this.id, st.cPub]));
    var e2 = aead.seal(st.sk, companion.nonce8('PV-Msg02'), tlv8.encode([[T.Identifier, this.id], [T.Signature, s2]]));
    send(FT.PV_Next, { _pd: tlv8.encode([[T.SeqNo, [2]], [T.PublicKey, st.pub], [T.EncryptedData, e2]]) });
    return;
  }
  if (type === FT.PV_Next) {
    t = tlv8.decode(obj._pd);
    var inner3 = tlv8.decode(aead.open(st.sk, companion.nonce8('PV-Msg03'), t[T.EncryptedData]));
    var clientLtpk = this.clients[inner3[T.Identifier].toString('hex')];
    assert.ok(clientLtpk, 'Client bekannt');
    assert.ok(c25519.ed25519Verify(clientLtpk, Buffer.concat([st.cPub, inner3[T.Identifier], st.pub]), inner3[T.Signature]), 'PV M3 Signatur');
    send(FT.PV_Next, { _pd: tlv8.encode([[T.SeqNo, [4]]]) });
    // ab jetzt verschluesselt (Server: out = ServerEncrypt, in = ClientEncrypt)
    st.outKey = hkdf(st.shared, '', 'ServerEncrypt-main', 32);
    st.inKey = hkdf(st.shared, '', 'ClientEncrypt-main', 32);
    return;
  }
  if (type === FT.E_OPACK) {
    assert.ok(st.inKey, 'E_OPACK erst nach Verify');
    this.received.push(obj);
    resp = { _t: 3, _x: obj._x, _c: {} };
    if (obj._i === '_sessionStart') resp._c = { _sid: 123456 };
    if (obj._i === 'TVRCSessionStart') st.tvrc = true;
    if (obj._i === 'FetchLaunchableApplicationsEvent' && !st.tvrc) return; // wie tvOS 26
    if (obj._i === 'FetchLaunchableApplicationsEvent') resp._c = this.apps || {};
    if (obj._i === '_launchApp' && !(obj._c._bundleID in (this.apps || {}))) { resp._ec = 4; resp._rT = 8; resp._eu = { _ec: 4, _ed: 'FBSOpenApplicationErrorDomain' }; }
    if (obj._t === 2) send(FT.E_OPACK, resp);
  }
};

async function main() {
  var atv = new FakeAtv();
  var port = await atv.listen();

  var c1 = new companion.Connection('127.0.0.1', port);
  await c1.connect();
  var creds = await companion.pairSetup(c1, function () { return Promise.resolve(PIN); }, 'e2e-test');
  c1.close();
  assert.ok(creds.m6_signature_ok, 'M6 Signatur');

  // falsche PIN muss scheitern
  var c0 = new companion.Connection('127.0.0.1', port);
  await c0.connect();
  var failed = false;
  try {
    await companion.pairSetup(c0, function () { return Promise.resolve('0000'); });
  } catch (e) {
    failed = /Fehler 2/.test(e.message);
  }
  assert.ok(failed, 'falsche PIN muss mit Fehler 2 (Authentication) scheitern');
  c0.close();

  var c2 = new companion.Connection('127.0.0.1', port);
  await c2.connect();
  var t0 = Date.now();
  await companion.pairVerify(c2, creds);
  var tVerify = Date.now() - t0;
  var session = await companion.startSession(c2, creds);
  t0 = Date.now();
  await companion.pressButton(c2, 'Menu', 'single');
  var tPress = Date.now() - t0;
  await companion.stopSession(c2, session);
  c2.close();
  atv.server.close();

  var ids = atv.received.map(function (m) { return m._i; });
  assert.deepStrictEqual(ids, ['_systemInfo', '_touchStart', '_sessionStart', '_hidC', '_hidC', '_sessionStop']);
  assert.deepStrictEqual(atv.received[3]._c, { _hBtS: 1, _hidC: 5 });
  assert.deepStrictEqual(atv.received[4]._c, { _hBtS: 2, _hidC: 5 });
  console.log('e2e ok (AEAD ' + (aead.hasNative() ? 'nativ' : 'JS') + ', Pair-Verify ' + tVerify + ' ms, Menu-Druck ' + tPress + ' ms, node ' + process.version + ')');
}

if (require.main === module) main().catch(function (e) {
  console.error('e2e FEHLER:', e && e.stack || e);
  process.exit(1);
});
module.exports = { FakeAtv: FakeAtv, PIN: PIN };
