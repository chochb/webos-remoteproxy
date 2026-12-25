'use strict';
// Companion-Link-Client (Apple TV, Port aus mDNS _companion-link._tcp).
// Ablauf und Konstanten nach pyatv (protocols/companion/*, auth/hap_srp.py).
// Node-8-kompatibel: kein BigInt, keine npm-Pakete, async/await (ES2017) erlaubt.

var net = require('net');
var crypto = require('crypto');
var EventEmitter = require('events').EventEmitter;
var util = require('util');

var opack = require('./opack');
var tlv8 = require('./tlv8');
var aead = require('./chacha20poly1305');
var c25519 = require('./curve25519');
var hkdf = require('./hkdf').hkdfSha512;
var SrpClient = require('./srp').SrpClient;

var FrameType = {
  Unknown: 0, NoOp: 1, PS_Start: 3, PS_Next: 4, PV_Start: 5, PV_Next: 6,
  U_OPACK: 7, E_OPACK: 8, P_OPACK: 9, PA_Req: 10, PA_Rsp: 11,
  SessionStartRequest: 16, SessionStartResponse: 17, SessionData: 18,
  FamilyIdentityRequest: 32, FamilyIdentityResponse: 33, FamilyIdentityUpdate: 34
};
var AUTH_FRAMES = [FrameType.PS_Start, FrameType.PS_Next, FrameType.PV_Start, FrameType.PV_Next];

var HidCommand = {
  Up: 1, Down: 2, Left: 3, Right: 4, Menu: 5, Select: 6, Home: 7, VolumeUp: 8, VolumeDown: 9,
  Siri: 10, Screensaver: 11, Sleep: 12, Wake: 13, PlayPause: 14, ChannelIncrement: 15,
  ChannelDecrement: 16, Guide: 17, PageUp: 18, PageDown: 19
};

var MediaControlCommand = {
  Play: 1, Pause: 2, NextTrack: 3, PreviousTrack: 4, GetVolume: 5, SetVolume: 6, SkipBy: 7,
  FastForwardBegin: 8, FastForwardEnd: 9, RewindBegin: 10, RewindEnd: 11
};

// Move: so meldet ein heutiges iPhone die Bewegung (atvr4samsung, docs/lld.md). Hold (3, so auch pyatv) heisst wohl: Finger liegt still
var TouchAction = { Press: 1, Move: 2, Hold: 3, Release: 4, Click: 5 };

var DEFAULT_TIMEOUT = 5000;

function nonce8(label) {
  // HAP-Stil: 4 Nullbytes + 8 Byte ASCII ("PS-Msg05")
  return Buffer.concat([Buffer.alloc(4), Buffer.from(label, 'ascii')]);
}

function counterNonce(n) {
  // Companion-Frames: 12 Byte, Zaehler little-endian (pyatv nonce_length=12)
  var b = Buffer.alloc(12);
  b.writeUInt32LE(n % 4294967296, 0);
  b.writeUInt32LE(Math.floor(n / 4294967296), 4);
  return b;
}

function delay(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

function withTimeout(promise, ms, what) {
  var t;
  return Promise.race([
    promise,
    new Promise(function (_, rej) {
      t = setTimeout(function () { rej(new Error('Timeout: ' + what)); }, ms);
    })
  ]).then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
}

// ------------------------------------------------------------------
// Verbindung: Framing + optionale Verschluesselung
// ------------------------------------------------------------------
function Connection(host, port, opts) {
  EventEmitter.call(this);
  this.host = host;
  this.port = port;
  this.debug = !!(opts && opts.debug);
  this.sock = null;
  this.buf = Buffer.alloc(0);
  this.outKey = null;
  this.inKey = null;
  this.outCounter = 0;
  this.inCounter = 0;
  this.authWaiters = [];
  this.xidWaiters = {};
  this.xid = Math.floor(Math.random() * 65536);
}
util.inherits(Connection, EventEmitter);

Connection.prototype.log = function () {
  if (this.debug) console.error.apply(console, ['[companion]'].concat(Array.prototype.slice.call(arguments)));
};

Connection.prototype.connect = function () {
  var self = this;
  return new Promise(function (resolve, reject) {
    var s = net.connect({ host: self.host, port: self.port });
    s.setNoDelay(true);
    s.once('connect', function () { self.log('verbunden', self.host + ':' + self.port); resolve(); });
    s.once('error', function (e) { reject(e); self.failAll(e); });
    s.on('data', function (d) { self.onData(d); });
    s.on('close', function () {
      self.log('Verbindung geschlossen');
      self.failAll(new Error('Verbindung geschlossen'));
      self.emit('close');
    });
    self.sock = s;
  });
};

Connection.prototype.close = function () {
  if (this.sock) this.sock.end();
};

Connection.prototype.failAll = function (err) {
  this.authWaiters.splice(0).forEach(function (w) { w.reject(err); });
  var x = this.xidWaiters;
  this.xidWaiters = {};
  Object.keys(x).forEach(function (k) { x[k].reject(err); });
};

Connection.prototype.enableEncryption = function (outKey, inKey) {
  this.outKey = outKey;
  this.inKey = inKey;
  this.outCounter = 0;
  this.inCounter = 0;
};

Connection.prototype.sendFrame = function (type, payload) {
  var len = payload.length;
  var encrypted = this.outKey && len > 0;
  if (encrypted) len += aead.TAG_LEN;
  var header = Buffer.from([type, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff]);
  var body = payload;
  if (encrypted) {
    body = aead.seal(this.outKey, counterNonce(this.outCounter), payload, header);
    this.outCounter++;
  }
  this.log('-> Frame', type, 'Laenge', len);
  this.sock.write(Buffer.concat([header, body]));
};

Connection.prototype.onData = function (d) {
  this.buf = Buffer.concat([this.buf, d]);
  while (this.buf.length >= 4) {
    var len = (this.buf[1] << 16) | (this.buf[2] << 8) | this.buf[3];
    if (this.buf.length < 4 + len) return;
    var header = this.buf.slice(0, 4);
    var payload = this.buf.slice(4, 4 + len);
    this.buf = this.buf.slice(4 + len);
    var type = header[0];
    try {
      if (this.inKey && len > 0) {
        payload = aead.open(this.inKey, counterNonce(this.inCounter), payload, header);
        this.inCounter++;
      }
      this.onFrame(type, payload);
    } catch (e) {
      this.log('Fehler beim Verarbeiten eines Frames:', e.message);
      this.emit('error', e);
      this.failAll(e);
    }
  }
};

Connection.prototype.onFrame = function (type, payload) {
  this.log('<- Frame', type, 'Laenge', payload.length);
  if (payload.length === 0) return;
  var obj = opack.unpack(payload);
  if (AUTH_FRAMES.indexOf(type) !== -1) {
    var w = this.authWaiters.shift();
    if (w) w.resolve(obj);
    else this.log('unerwarteter Auth-Frame');
    return;
  }
  if (type === FrameType.E_OPACK || type === FrameType.U_OPACK || type === FrameType.P_OPACK) {
    this.log('<- OPACK', JSON.stringify(obj, replacer));
    if (obj._t === 3 && this.xidWaiters[obj._x]) {
      var waiter = this.xidWaiters[obj._x];
      delete this.xidWaiters[obj._x];
      waiter.resolve(obj);
    } else if (obj._t === 1) {
      this.emit('event', obj._i, obj._c);
    } else {
      this.emit('message', obj);
    }
    return;
  }
  this.log('Frame-Typ ignoriert:', type);
};

function replacer(k, v) {
  if (v && v.type === 'Buffer' && Array.isArray(v.data)) return '<' + v.data.length + ' Bytes>';
  return v;
}

// Auth-Austausch: sendet Frame, wartet auf naechsten PS_/PV_-Frame
Connection.prototype.exchangeAuth = function (type, obj) {
  var self = this;
  var p = new Promise(function (resolve, reject) {
    self.authWaiters.push({ resolve: resolve, reject: reject });
  });
  this.sendFrame(type, opack.pack(obj));
  return withTimeout(p, 30000, 'Auth-Antwort');
};

Connection.prototype.request = function (identifier, content, timeout) {
  var self = this;
  var xid = this.xid++;
  var msg = { _i: identifier, _t: 2, _c: content || {}, _x: xid };
  var p = new Promise(function (resolve, reject) {
    self.xidWaiters[xid] = { resolve: resolve, reject: reject };
  });
  this.log('-> Request', identifier, JSON.stringify(content || {}, replacer));
  this.sendFrame(FrameType.E_OPACK, opack.pack(msg));
  return withTimeout(p, timeout || DEFAULT_TIMEOUT, identifier).then(function (resp) {
    if (resp._em !== undefined) throw new Error('Befehl ' + identifier + ' fehlgeschlagen: ' + resp._em + (resp._ec !== undefined ? ' (_ec=' + resp._ec + ')' : ''));
    return resp;
  });
};

Connection.prototype.event = function (identifier, content) {
  var msg = { _i: identifier, _t: 1, _c: content || {}, _x: this.xid++ };
  this.log('-> Event', identifier);
  this.sendFrame(FrameType.E_OPACK, opack.pack(msg));
};

function checkTlvError(t, step) {
  if (t[tlv8.T.Error]) {
    var code = t[tlv8.T.Error][0];
    var extra = t[tlv8.T.BackOff] ? ' (BackOff ' + t[tlv8.T.BackOff].readUIntLE(0, t[tlv8.T.BackOff].length) + ' s)' : '';
    throw new Error(step + ': Apple TV meldet Fehler ' + code + ' ' + (tlv8.ERRORS[code] || '') + extra);
  }
}

function pd(obj, step) {
  if (!obj || !Buffer.isBuffer(obj._pd)) throw new Error(step + ': Antwort ohne _pd: ' + JSON.stringify(obj, replacer));
  var t = tlv8.decode(obj._pd);
  checkTlvError(t, step);
  return t;
}

// ------------------------------------------------------------------
// Pair-Setup (einmalig, PIN wird am Apple TV angezeigt)
// askPin: function() -> Promise<string>
// ------------------------------------------------------------------
async function pairSetup(conn, askPin, displayName) {
  var T = tlv8.T;
  // M1
  var r2 = await conn.exchangeAuth(FrameType.PS_Start, {
    _pd: tlv8.encode([[T.Method, Buffer.from([0])], [T.SeqNo, Buffer.from([1])]]),
    _pwTy: 1
  });
  var t2 = pd(r2, 'Pair-Setup M2');
  var salt = t2[T.Salt], B = t2[T.PublicKey];
  if (!salt || !B) throw new Error('Pair-Setup M2: Salt/PublicKey fehlt');

  var pin = String(await askPin()).trim();
  var seed = crypto.randomBytes(32);               // Ed25519 Langzeitschluessel (ltsk)
  var ltpk = c25519.ed25519Public(seed);
  var srp = new SrpClient('Pair-Setup', pin);
  var M1 = srp.process(salt, B);

  // M3
  var r4 = await conn.exchangeAuth(FrameType.PS_Next, {
    _pd: tlv8.encode([[T.SeqNo, Buffer.from([3])], [T.PublicKey, srp.publicKey()], [T.Proof, M1]]),
    _pwTy: 1
  });
  var t4 = pd(r4, 'Pair-Setup M4 (falsche PIN?)');
  if (!t4[T.Proof] || !srp.verifyServer(t4[T.Proof])) throw new Error('Pair-Setup M4: Server-Proof ungueltig');

  // M5
  var K = srp.K;
  var pairingId = Buffer.from(uuid4(), 'utf8');
  var iosX = hkdf(K, 'Pair-Setup-Controller-Sign-Salt', 'Pair-Setup-Controller-Sign-Info', 32);
  var sig = c25519.ed25519Sign(seed, Buffer.concat([iosX, pairingId, ltpk]));
  var inner = tlv8.encode([
    [T.Identifier, pairingId], [T.PublicKey, ltpk], [T.Signature, sig],
    [T.Name, opack.pack({ name: displayName || 'webOS SiriRemote' })]
  ]);
  var encKey = hkdf(K, 'Pair-Setup-Encrypt-Salt', 'Pair-Setup-Encrypt-Info', 32);
  var r6 = await conn.exchangeAuth(FrameType.PS_Next, {
    _pd: tlv8.encode([[T.SeqNo, Buffer.from([5])], [T.EncryptedData, aead.seal(encKey, nonce8('PS-Msg05'), inner)]]),
    _pwTy: 1
  });
  var t6 = pd(r6, 'Pair-Setup M6');
  var dec = tlv8.decode(aead.open(encKey, nonce8('PS-Msg06'), t6[T.EncryptedData]));
  var atvId = dec[T.Identifier], atvLtpk = dec[T.PublicKey], atvSig = dec[T.Signature];
  if (!atvId || !atvLtpk) throw new Error('Pair-Setup M6: Identifier/PublicKey fehlt');
  // pyatv prueft diese Signatur nicht; wir pruefen und warnen nur.
  var atvX = hkdf(K, 'Pair-Setup-Accessory-Sign-Salt', 'Pair-Setup-Accessory-Sign-Info', 32);
  var sigOk = atvSig ? c25519.ed25519Verify(atvLtpk, Buffer.concat([atvX, atvId, atvLtpk]), atvSig) : false;
  return {
    ltpk: atvLtpk.toString('hex'),
    ltsk: seed.toString('hex'),
    atv_id: atvId.toString('hex'),
    client_id: pairingId.toString('hex'),
    m6_signature_ok: sigOk
  };
}

function uuid4() {
  var b = crypto.randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  var h = b.toString('hex').toUpperCase();
  return h.substr(0, 8) + '-' + h.substr(8, 4) + '-' + h.substr(12, 4) + '-' + h.substr(16, 4) + '-' + h.substr(20);
}

// ------------------------------------------------------------------
// Pair-Verify (bei jeder Verbindung) + Aktivieren der Verschluesselung
// creds: { ltpk, ltsk, atv_id, client_id } als Hex
// ------------------------------------------------------------------
async function pairVerify(conn, creds) {
  var T = tlv8.T;
  var ltpk = Buffer.from(creds.ltpk, 'hex');
  var ltsk = Buffer.from(creds.ltsk, 'hex');
  var atvId = Buffer.from(creds.atv_id, 'hex');
  var clientId = Buffer.from(creds.client_id, 'hex');

  var priv = crypto.randomBytes(32);
  var pub = c25519.x25519Public(priv);
  var r2 = await conn.exchangeAuth(FrameType.PV_Start, {
    _pd: tlv8.encode([[T.SeqNo, Buffer.from([1])], [T.PublicKey, pub]]),
    _auTy: 4
  });
  var t2 = pd(r2, 'Pair-Verify M2');
  var atvPub = t2[T.PublicKey];
  var shared = c25519.x25519Shared(priv, atvPub);
  var sessKey = hkdf(shared, 'Pair-Verify-Encrypt-Salt', 'Pair-Verify-Encrypt-Info', 32);
  var inner = tlv8.decode(aead.open(sessKey, nonce8('PV-Msg02'), t2[T.EncryptedData]));
  var id = inner[T.Identifier], sig = inner[T.Signature];
  if (!id || !id.equals(atvId)) throw new Error('Pair-Verify M2: Identifier passt nicht zu den gespeicherten Zugangsdaten');
  if (!c25519.ed25519Verify(ltpk, Buffer.concat([atvPub, id, pub]), sig)) throw new Error('Pair-Verify M2: Signatur des Apple TV ungueltig');

  var mySig = c25519.ed25519Sign(ltsk, Buffer.concat([pub, clientId, atvPub]));
  var enc = aead.seal(sessKey, nonce8('PV-Msg03'), tlv8.encode([[T.Identifier, clientId], [T.Signature, mySig]]));
  var r4 = await conn.exchangeAuth(FrameType.PV_Next, {
    _pd: tlv8.encode([[T.SeqNo, Buffer.from([3])], [T.EncryptedData, enc]])
  });
  pd(r4, 'Pair-Verify M4');

  conn.enableEncryption(hkdf(shared, '', 'ClientEncrypt-main', 32), hkdf(shared, '', 'ServerEncrypt-main', 32));
}

// ------------------------------------------------------------------
// Sitzung + Befehle (wie pyatv api.py)
// ------------------------------------------------------------------
async function startSession(conn, creds, info) {
  info = info || {};
  try {
    await conn.request('_systemInfo', {
      _bf: 0, _cf: 512, _clFl: 128,
      _i: info.rpId || creds.rp_id || 'a1b2c3d4e5f6',
      _idsID: Buffer.from(creds.client_id, 'hex'),
      _pubID: info.deviceId || creds.pub_id || 'AA:BB:CC:DD:EE:FF',
      _sf: 256, _sv: '170.18',
      model: info.model || 'iPhone14,3',
      name: info.name || 'webOS SiriRemote'
    });
  } catch (e) {
    conn.log('_systemInfo:', e.message, '(wird ignoriert)');
  }
  try {
    await conn.request('_touchStart', { _height: opack.float(1000), _tFl: 0, _width: opack.float(1000) });
  } catch (e2) {
    conn.log('_touchStart:', e2.message, '(wird ignoriert)');
  }
  var localSid = Math.floor(Math.random() * 4294967295);
  var resp = await conn.request('_sessionStart', { _srvT: 'com.apple.tvremoteservices', _sid: localSid });
  var remoteSid = resp._c && resp._c._sid;
  return { localSid: localSid, remoteSid: remoteSid };
}

async function hid(conn, command, down) {
  return conn.request('_hidC', { _hBtS: down ? 1 : 2, _hidC: command });
}

// action: 'single' | 'double' | 'hold'
async function pressButton(conn, name, action) {
  var cmd = HidCommand[name];
  if (!cmd) throw new Error('Unbekannte Taste: ' + name + ' (bekannt: ' + Object.keys(HidCommand).join(', ') + ')');
  action = action || 'single';
  if (action === 'hold') {
    await hid(conn, cmd, true);
    await delay(1000);
    await hid(conn, cmd, false);
    return;
  }
  var n = action === 'double' ? 2 : 1;
  for (var i = 0; i < n; i++) {
    await hid(conn, cmd, true);
    await hid(conn, cmd, false);
  }
}

async function stopSession(conn, session) {
  try {
    if (session && session.remoteSid !== undefined) {
      // pyatv: _sid = (remote << 32) | local, als 64-Bit-Ganzzahl
      await conn.request('_sessionStop', { _srvT: 'com.apple.tvremoteservices', _sid: opack.u64(session.remoteSid, session.localSid) }, 2000);
    }
  } catch (e) {
    conn.log('_sessionStop:', e.message);
  }
}

module.exports = {
  Connection: Connection,
  FrameType: FrameType,
  HidCommand: HidCommand,
  MediaControlCommand: MediaControlCommand,
  TouchAction: TouchAction,
  pairSetup: pairSetup,
  pairVerify: pairVerify,
  startSession: startSession,
  stopSession: stopSession,
  pressButton: pressButton,
  hid: hid,
  counterNonce: counterNonce,
  nonce8: nonce8
};
