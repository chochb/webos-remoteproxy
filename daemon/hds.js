'use strict';
// HomeKit Data Stream: verschluesselte Verbindung, die der Apple TV zu uns aufbaut. Darueber laeuft die Sprache an Siri.
// Rahmen: 01, Laenge (3 Byte BE), Chiffrat, 16 Byte Pruefwert; Inhalt: Laenge des Kopfs (1 Byte), Kopf, Nachricht. Format nach HAP-NodeJS (Apache-2.0).
var net = require('net'), crypto = require('crypto'), aead = require('./companion/chacha20poly1305'), hkdf = require('./companion/hkdf').hkdfSha512;
var LEER = Buffer.alloc(0), MAX = 0xfffff, HALLO_MS = 10000, ANTWORT_MS = 10000;

// Zahlen mit fester Groesse: I64 fuer Kennungen, F32 fuer den Pegel
function I64(v) { this.v = v; } function F32(v) { this.v = v; }
function u8(n) { return Buffer.from([n]); }
// Ganzzahlen haben bei Apple ein Vorzeichen
function packe(x) {
  var b, l;
  if (x === null) return u8(4); if (x === true) return u8(1); if (x === false) return u8(2);
  if (x instanceof F32) { b = Buffer.alloc(5); b[0] = 0x35; b.writeFloatLE(x.v, 1); return b; }
  if (x instanceof I64) { b = Buffer.alloc(9); b[0] = 0x33; l = Math.floor(x.v / 4294967296); b.writeUInt32LE(x.v - l * 4294967296, 1); b.writeInt32LE(l, 5); return b; }
  if (typeof x === 'number') {
    if (x % 1) { b = Buffer.alloc(9); b[0] = 0x36; b.writeDoubleLE(x, 1); return b; }
    if (x === -1) return u8(7); if (x >= 0 && x <= 39) return u8(8 + x);
    if (x >= -128 && x < 128) { b = Buffer.alloc(2); b[0] = 0x30; b.writeInt8(x, 1); return b; }
    if (x >= -32768 && x < 32768) { b = Buffer.alloc(3); b[0] = 0x31; b.writeInt16LE(x, 1); return b; }
    if (x >= -2147483648 && x < 2147483648) { b = Buffer.alloc(5); b[0] = 0x32; b.writeInt32LE(x, 1); return b; }
    return packe(new I64(x));
  }
  if (typeof x === 'string' || Buffer.isBuffer(x)) {
    var a = typeof x === 'string' ? 0x40 : 0x70; b = Buffer.from(x); l = b.length;
    if (l <= 32) return Buffer.concat([u8(a + l), b]); if (l < 256) return Buffer.concat([Buffer.from([a + 33, l]), b]);
    if (l < 65536) return Buffer.concat([Buffer.from([a + 34, l & 255, l >> 8]), b]); throw new Error('HDS: zu lang');
  }
  var teile = Array.isArray(x) ? x.map(packe) : Object.keys(x).map(function (k) { return Buffer.concat([packe(k), packe(x[k])]); }), g = Array.isArray(x) ? 0xd0 : 0xe0, kurz = teile.length <= (g === 0xd0 ? 12 : 14);
  return Buffer.concat([u8(kurz ? g + teile.length : g + 15)].concat(teile, kurz ? [] : [u8(3)]));
}
var ENDE = {};
// Liest einen Wert. 0xa0 bis 0xcf verweist auf einen frueheren Wert desselben Teils
function lies(b) {
  var i = 0, alt = [];
  function n(l) { if (l < 0 || i + l > b.length) throw new Error('HDS: abgeschnitten'); i += l; return i - l; }
  function merk(v) { alt.push(v); return v; }
  function laenge(t) { return t === 1 ? b[n(1)] : t === 2 ? b.readUInt16LE(n(2)) : t === 3 ? b.readUInt32LE(n(4)) : b.readUInt32LE(n(8)) + b.readUInt32LE(i - 4) * 4294967296; }
  function bis(z) { var s = i; while (i < b.length && b[i] !== z) i++; if (i >= b.length) throw new Error('HDS: ohne Ende'); return b.slice(s, i++); }
  function wert(tief) {
    if (tief > 20) throw new Error('HDS: zu tief'); var t = b[n(1)], p, l, o, k, v;
    if (t === 1) return true; if (t === 2) return false; if (t === 3) return ENDE; if (t === 4) return null;
    if (t === 5) { p = n(16); return merk(b.toString('hex', p, p + 16)); } if (t === 6 || t === 0x36) return merk(b.readDoubleLE(n(8)));
    if (t === 7) return -1; if (t >= 8 && t <= 0x2f) return t - 8;
    if (t === 0x30) return merk(b.readInt8(n(1))); if (t === 0x31) return merk(b.readInt16LE(n(2))); if (t === 0x32) return merk(b.readInt32LE(n(4)));
    if (t === 0x33) { p = n(8); return merk(b.readInt32LE(p + 4) * 4294967296 + b.readUInt32LE(p)); } if (t === 0x35) return merk(b.readFloatLE(n(4)));
    if (t >= 0x40 && t <= 0x64) { l = t <= 0x60 ? t - 0x40 : laenge(t - 0x60); if (t === 0x40) return ''; p = n(l); return merk(b.toString('utf8', p, p + l)); } if (t === 0x6f) return merk(bis(0).toString());
    if (t >= 0x70 && t <= 0x94) { l = t <= 0x90 ? t - 0x70 : laenge(t - 0x90); if (t === 0x70) return LEER; p = n(l); return merk(b.slice(p, p + l)); } if (t === 0x9f) return merk(bis(3));
    if (t >= 0xa0 && t <= 0xcf) { if (t - 0xa0 >= alt.length) throw new Error('HDS: Verweis'); return alt[t - 0xa0]; }
    if (t >= 0xd0 && t <= 0xdf) { o = []; l = t === 0xdf ? Infinity : t - 0xd0; while (o.length < l) { v = wert(tief + 1); if (v === ENDE) { if (l === Infinity) break; throw new Error('HDS: Ende'); } o.push(v); } return o; }
    if (t >= 0xe0 && t <= 0xef) { o = Object.create(null); l = t === 0xef ? Infinity : t - 0xe0; while (l-- > 0) { k = wert(tief + 1); if (k === ENDE) { if (l === Infinity) break; throw new Error('HDS: Ende'); } v = wert(tief + 1); if (v === ENDE) throw new Error('HDS: Ende'); o[String(k)] = v; } return o; }
    throw new Error('HDS: Kennung ' + t);
  }
  var w = wert(0); if (w === ENDE) throw new Error('HDS: Ende'); return w;
}
function nonce(n) { var b = Buffer.alloc(12); b.writeUInt32LE(n % 4294967296, 4); b.writeUInt32LE(Math.floor(n / 4294967296), 8); return b; }
function rahmen(key, n, kopf, m) {
  kopf = packe(kopf); m = Buffer.concat([u8(kopf.length), kopf, packe(m)]); if (m.length > MAX) throw new Error('HDS: zu gross');
  var h = Buffer.from([1, m.length >> 16, m.length >> 8 & 255, m.length & 255]); return Buffer.concat([h, aead.seal(key, nonce(n), m, h)]);
}
function oeffne(key, n, h, d) { var m = aead.open(key, nonce(n), d, h), l = m[0] + 1; return { kopf: lies(m.slice(1, l)), text: lies(m.slice(l)) }; }

// o: log, port (Test), ereignis(verbindung, protokoll, name, nachricht), zu(verbindung)
function Server(o) { this.o = o; this.wartet = []; this.alle = []; this.s = null; }
Server.prototype.start = function (cb) {
  var self = this, s; if (this.s) return this.s.listening ? cb(null, this.s.address().port) : this.s.once('listening', function () { cb(null, s.address().port); }); s = this.s = net.createServer(function (x) { self.neu(x); });
  s.on('error', function (e) { self.o.log('[hds]', e.message); if (self.s === s && !s.listening) { self.s = null; if (cb) cb(e); cb = null; } });
  s.listen(this.o.port || 0, '0.0.0.0', function () { if (cb) cb(null, s.address().port); cb = null; });
};
// Der Apple TV kuendigt sich ueber HomeKit an: Schluessel bereitlegen. hap: die HomeKit-Verbindung, mit ihr endet auch diese
Server.prototype.bereite = function (hap, geheim, salz, cb) {
  var self = this, meins = crypto.randomBytes(32), s = Buffer.concat([salz, meins]);
  this.start(function (e, port) {
    if (e) return cb(e);
    var w = { hap: hap, raus: hkdf(geheim, s, 'HDS-Read-Encryption-Key', 32), rein: hkdf(geheim, s, 'HDS-Write-Encryption-Key', 32) }; self.wartet.push(w);
    w.t = setTimeout(function () { self.weg(w); }, HALLO_MS); cb(null, port, meins);
  });
};
Server.prototype.weg = function (w) { clearTimeout(w.t); this.wartet = this.wartet.filter(function (x) { return x !== w; }); };
Server.prototype.neu = function (s) {
  var self = this; s.on('error', function () {}); if (!this.wartet.length) return s.destroy();
  var k = new Verbindung(this, s); this.alle.push(k);
  s.on('close', function () { self.alle = self.alle.filter(function (x) { return x !== k; }); clearTimeout(k.t); k.zu = true; var f = k.offen; k.offen = {}; Object.keys(f).forEach(function (i) { clearTimeout(f[i].t); f[i].cb(new Error('getrennt')); }); self.o.zu(k); });
};
Server.prototype.hapZu = function (hap) { var self = this; this.wartet.slice().forEach(function (w) { if (w.hap === hap) self.weg(w); }); this.alle.forEach(function (k) { if (k.hap === hap) k.s.destroy(); }); };
Server.prototype.aus = function () { var self = this; this.wartet.slice().forEach(function (w) { self.weg(w); }); this.alle.forEach(function (k) { k.s.destroy(); }); if (this.s) this.s.close(); this.s = null; };

function Verbindung(server, s) {
  var k = this; this.server = server; this.s = s; this.b = LEER; this.hap = null; this.bereit = false; this.zu = false; this.nRaus = 0; this.nRein = 0; this.offen = {}; this.nr = 1; this.ip = String(s.remoteAddress || '').replace(/^::ffff:/, '');
  s.setNoDelay(true); s.setKeepAlive(true, 30000); this.t = setTimeout(function () { s.destroy(); }, HALLO_MS);
  s.on('data', function (d) { if (k.zu) return; try { k.daten(d); } catch (e) { server.o.log('[hds] Verbindung beendet:', e.message); k.zu = true; s.destroy(); } });
}
Verbindung.prototype.daten = function (d) {
  this.b = this.b.length ? Buffer.concat([this.b, d]) : d;
  while (this.b.length >= 4 && !this.zu) {
    var l = this.b[1] << 16 | this.b[2] << 8 | this.b[3]; if (this.b[0] !== 1 || l > MAX || !l) throw new Error('Rahmen'); if (this.b.length < 20 + l) return;
    var h = this.b.slice(0, 4), c = this.b.slice(4, 20 + l), m = null; this.b = this.b.slice(20 + l);
    // Wer da kommt, zeigt sich daran, welcher bereitgelegte Schluessel passt
    if (!this.hap) {
      for (var i = 0; i < this.server.wartet.length && !m; i++) { var w = this.server.wartet[i]; try { m = oeffne(w.rein, 0, h, c); } catch (e) { continue; } this.server.weg(w); this.hap = w.hap; this.rein = w.rein; this.raus = w.raus; }
      if (!m) throw new Error('unbekannt'); this.nRein = 1;
    } else m = oeffne(this.rein, this.nRein++, h, c);
    this.von(m.kopf, m.text);
  }
};
Verbindung.prototype.von = function (k, m) {
  if (!this.bereit) {
    if (k.protocol !== 'control' || k.request !== 'hello') throw new Error('kein hello'); clearTimeout(this.t); this.bereit = true;
    return this.schreib({ protocol: 'control', response: 'hello', id: new I64(k.id), status: new I64(0) }, {});
  }
  if (k.event !== undefined) return this.server.o.ereignis(this, k.protocol, k.event, m || {});
  if (k.request !== undefined) return this.schreib({ protocol: k.protocol, response: k.request, id: new I64(k.id), status: new I64(5) }, {}); // 5: kenne ich nicht
  var f = this.offen[k.id]; if (f) { delete this.offen[k.id]; clearTimeout(f.t); f.cb(k.status ? new Error('Status ' + k.status + (m && m.status !== undefined ? '/' + m.status : '')) : null, m || {}); }
};
Verbindung.prototype.schreib = function (kopf, m) { if (this.zu || this.s.destroyed) return false; this.s.write(rahmen(this.raus, this.nRaus++, kopf, m)); return true; };
Verbindung.prototype.sende = function (protokoll, name, m) { return this.schreib({ protocol: protokoll, event: name }, m); };
Verbindung.prototype.frage = function (protokoll, name, m, cb) {
  var self = this, id = this.nr++; if (this.zu) return cb(new Error('getrennt'));
  this.offen[id] = { cb: cb, t: setTimeout(function () { delete self.offen[id]; cb(new Error('keine Antwort')); self.s.destroy(); }, ANTWORT_MS) };
  this.schreib({ protocol: protokoll, request: name, id: new I64(id) }, m);
};
module.exports = { nonce: nonce, Server: Server, packe: packe, lies: lies, I64: I64, F32: F32, rahmen: rahmen, oeffne: oeffne };
