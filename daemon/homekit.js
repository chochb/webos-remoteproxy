'use strict';
// HomeKit-Geraet (HAP ueber IP): Kopplung mit achtstelligem Code, verschluesselte Verbindung, Dienste lesen und schreiben, Meldungen.
// Was das Geraet kann, steht in applesiri.js. Ablauf nach HAP-NodeJS (Apache-2.0), nachgebaut ohne Zusatzpakete, weil node 8 (webOS 5) laufen muss.
// Der Port ist nur offen, wenn gekoppelt wurde oder das Fenster zum Koppeln offen ist. homekit.json (0600) enthaelt Schluessel, nie ausgeben.
// Code und Kennung im QR-Code bleiben je Fernseher gleich (homekit-code.json, 0600), auch nach dem Loesen. Angenommen wird der Code nur im offenen Fenster und solange nichts gekoppelt ist.
var qr = require('./qr'), net = require('net'), crypto = require('crypto'), fs = require('fs'), path = require('path'), mdns = require('./mdns'), nonce = require('./hds').nonce;
var aead = require('./companion/chacha20poly1305'), x = require('./companion/curve25519'), hkdf = require('./companion/hkdf').hkdfSha512, tlv = require('./companion/tlv8'), srp = require('./companion/srp'), bn = require('./companion/bignum');
var PORT = 51826, FENSTER_MS = 10 * 60000, VERSUCHE = 10, MAX_VERB = 40, MAX_TEXT = 65536, FREMD_MS = 60000, LEER = Buffer.alloc(0), N = bn.fromBE(srp.N_BUF), T = tlv.T, RECHT = 0x0b;
var TLV8 = 'application/pairing+tlv8', JSON_ = 'application/hap+json';

// Gegenseite zu SrpClient in companion/srp.js. code: "123-45-678"
function SrpServer(code, b) {
  this.salz = crypto.randomBytes(16); this.b = b || crypto.randomBytes(32);
  var v = this.v = bn.fromBE(bn.modPow(Buffer.from([5]), srp.H(this.salz, srp.H(Buffer.from('Pair-Setup:' + code))), srp.N_BUF));
  this.B = bn.toBE(bn.mod(bn.add(bn.mul(srp.K_MULT, v), bn.fromBE(bn.modPow(Buffer.from([5]), this.b, srp.N_BUF))), N), 384);
}
// -> M2 oder null, wenn der Code nicht stimmt
SrpServer.prototype.pruefe = function (A, M1) {
  if (A.length > 384 || M1.length !== 64 || !bn.mod(bn.fromBE(A), N).length) return null; A = srp.pad(A);
  var u = srp.H(A, this.B), basis = bn.mod(bn.mul(bn.fromBE(A), bn.fromBE(bn.modPow(bn.toBE(this.v, 384), u, srp.N_BUF))), N);
  var K = srp.H(bn.modPow(bn.toBE(basis, 384), this.b, srp.N_BUF)), n = srp.H(srp.N_BUF), g = srp.H(Buffer.from([5])), i; for (i = 0; i < 64; i++) n[i] ^= g[i];
  if (!crypto.timingSafeEqual(srp.H(n, srp.H(Buffer.from('Pair-Setup')), this.salz, A, this.B, K), M1)) return null;
  this.K = K; return srp.H(A, M1, K);
};
// Leicht zu erratende Codes sind bei HomeKit verboten
function neuerCode() { var s; do { s = ''; while (s.length < 8) { var z = crypto.randomBytes(1)[0]; if (z < 250) s += z % 10; } } while (/^(\d)\1{7}$/.test(s) || s === '12345678' || s === '87654321'); return s.slice(0, 3) + '-' + s.slice(3, 5) + '-' + s.slice(5); }
function iv(t) { return Buffer.concat([Buffer.alloc(4), Buffer.from(t)]); }

// o: log, datei, ip(), name, version, modell, port, zustand(); geraet: { dienste(), lies(k, iid), schreib(k, iid, wert, cb(status, wert)), hapZu(k), vergiss() }, siehe applesiri.js
function HomeKit(o) {
  this.o = o; this.s = null; this.port = 0; this.kunden = []; this.code = null; this.versuche = 0; this.tCode = null; this.srp = null; this.d = null; var self = this;
  try { var d = JSON.parse(fs.readFileSync(o.datei, 'utf8')); if (d.id && d.seed && d.paare && Object.keys(d.paare).length) this.d = d; } catch (e) { if (e.code !== 'ENOENT') o.log('[homekit] Zugangsdaten nicht lesbar'); }
  this.fest = null; this.bild = null; this.codeDatei = path.join(path.dirname(o.datei), 'homekit-code.json');
  this.meldung = new mdns.Meldung({ log: o.log, ip: o.ip, daten: function () { return self.mdns(); } });
}
HomeKit.prototype.gekoppelt = function () { return !!this.d && Object.keys(this.d.paare).length > 0; };
// Der feste Code dieses Fernsehers: { code, kurz }. Ist schon gekoppelt, behaelt das Geraet seine vier Zeichen
HomeKit.prototype.festerCode = function () {
  if (this.fest) return this.fest; var f = this.codeDatei, c;
  try { c = JSON.parse(fs.readFileSync(f, 'utf8')); if (/^\d{3}-\d\d-\d{3}$/.test(c.code) && /^[0-9A-F]{4}$/.test(c.kurz) && (!this.d || c.kurz === this.kurz())) return this.fest = { code: c.code, kurz: c.kurz }; } catch (e) { if (e.code !== 'ENOENT') this.o.log('[homekit] fester Code nicht lesbar, neuer'); }
  c = this.fest = { code: neuerCode(), kurz: this.d ? this.kurz() : crypto.randomBytes(2).toString('hex').toUpperCase() };
  try { fs.writeFileSync(f + '.neu', JSON.stringify(c), { mode: 384 }); fs.renameSync(f + '.neu', f); } catch (e) { this.o.log('[homekit] Code nicht gespeichert:', e.message); }
  return c;
};
HomeKit.prototype.neu = function () { var id = (crypto.randomBytes(4).toString('hex').toUpperCase() + this.festerCode().kurz).match(/../g).join(':'); this.d = { id: id, seed: crypto.randomBytes(32).toString('hex'), cn: 1, paare: {} }; this.schluessel = null; };
HomeKit.prototype.pk = function () { if (!this.schluessel) this.schluessel = x.ed25519Public(Buffer.from(this.d.seed, 'hex')); return Buffer.from(this.schluessel); };
HomeKit.prototype.sichern = function () {
  if (!this.gekoppelt()) return; var f = this.o.datei; // erst mit der ersten Kopplung entsteht die Datei
  try { fs.writeFileSync(f + '.neu', JSON.stringify(this.d), { mode: 384 }); fs.renameSync(f + '.neu', f); } catch (e) { this.o.log('[homekit] nicht gespeichert:', e.message); }
};
// Vier Zeichen am Ende des Namens, im QR-Code sagen sie Apple Home, welches Geraet gemeint ist
HomeKit.prototype.kurz = function () { return this.d.id.replace(/:/g, '').slice(-4); };
// Inhalt des QR-Codes: Kategorie 32, erreichbar im Netz, Code; zur Basis 36, neun Stellen
HomeKit.prototype.uri = function () { var c = this.festerCode(); return 'X-HM://' + ('000000000' + (32 * 0x80000000 + 0x10000000 + +c.code.replace(/-/g, '')).toString(36).toUpperCase()).slice(-9) + c.kurz; };
// Was die Seite immer zeigt
HomeKit.prototype.anzeige = function () { var c = this.festerCode(); return this.bild || (this.bild = { code: c.code, name: this.o.name + ' ' + c.kurz, qr: { n: qr.GROESSE, pfad: qr.pfad(this.uri()) } }); };
// Restzeit, solange das Fenster offen ist
HomeKit.prototype.fenster = function () { return this.code ? { rest: Math.max(0, Math.round((this.bis - Date.now()) / 1000)) } : null; };
HomeKit.prototype.mdns = function () {
  if (!this.d) return this.zuletzt; // Abmelden laeuft noch
  var id = this.d.id, kurz = this.kurz(), sh = crypto.createHash('sha512').update(kurz + id).digest().slice(0, 4).toString('base64');
  return this.zuletzt = { dienst: '_hap._tcp', name: this.o.name + ' ' + kurz, host: 'siriremote-' + kurz.toLowerCase(), port: this.port, txt: { 'c#': this.d.cn, ff: 0, id: id, md: this.o.modell, pv: '1.1', 's#': 1, sf: this.gekoppelt() ? 0 : 1, ci: 32, sh: sh } };
};
// Dienste haben sich geaendert: die Zahl c# sagt Apple Home, dass es neu lesen soll
HomeKit.prototype.geaendert = function () { this.d.cn = this.d.cn % 65535 + 1; this.sichern(); if (this.s) this.meldung.an(); };
HomeKit.prototype.start = function () {
  var self = this, s; if (this.s || !this.d || !this.gekoppelt() && !this.code) return;
  s = this.s = net.createServer(function (k) { self.verbunden(k); });
  s.on('error', function (e) { if (self.s !== s || s.listening) return; if (e.code === 'EADDRINUSE' && self.o.port === undefined && !s.zufall) { s.zufall = true; return s.listen(0, '0.0.0.0'); } self.o.log('[homekit]', e.message); self.s = null; });
  s.on('listening', function () { if (self.s !== s) return; self.port = s.address().port; self.meldung.an(); self.o.zustand(); });
  s.listen(this.o.port === undefined ? PORT : this.o.port, '0.0.0.0');
};
HomeKit.prototype.stopp = function () { var s = this.s; this.s = null; this.meldung.aus(); this.kunden.slice().forEach(function (k) { k.s.destroy(); }); if (s) s.close(); };
// Koppeln: Code zeigen, zehn Minuten offen. Schon offen: derselbe Code, wieder zehn Minuten
HomeKit.prototype.oeffne = function () {
  var self = this; if (this.gekoppelt()) return; if (!this.d) this.neu(); if (!this.code) { this.code = this.festerCode().code; this.versuche = 0; } this.bis = Date.now() + FENSTER_MS; clearTimeout(this.tCode); this.tCode = setTimeout(function () { self.schliesse(); }, FENSTER_MS); this.start(); this.o.zustand();
};
HomeKit.prototype.schliesse = function () { clearTimeout(this.tCode); this.code = null; this.srp = null; if (!this.gekoppelt()) this.stopp(); this.o.zustand(); };
// Alles vergessen. Danach ein neues Geraet mit neuer Kennung, sonst haelt Apple Home es fuer das alte
HomeKit.prototype.loese = function () {
  clearTimeout(this.tCode); this.code = null; this.srp = null; this.stopp(); this.d = null; try { fs.unlinkSync(this.o.datei); } catch (e) { if (e.code !== 'ENOENT') this.o.log('[homekit]', e.message); }
  this.geraet.vergiss(); this.o.log('[homekit] Kopplung geloest'); this.o.zustand();
};
HomeKit.prototype.zu = function () { clearTimeout(this.tCode); this.stopp(); };
HomeKit.prototype.verbunden = function (s) {
  var self = this; s.on('error', function () {}); if (this.kunden.length >= MAX_VERB) return s.destroy();
  var k = new Kunde(this, s); this.kunden.push(k);
  s.on('close', function () { k.weg = true; clearTimeout(k.t); self.kunden = self.kunden.filter(function (y) { return y !== k; }); if (self.srp && self.srp.k === k) self.srp = null; self.geraet.hapZu(k); });
};
// Neuer Wert an alle, die ihn abonniert haben
HomeKit.prototype.melde = function (iid, wert, ausser) { this.kunden.forEach(function (k) { if (k !== ausser && k.abo[iid]) k.melde(iid, wert); }); };

function Kunde(h, s) {
  var k = this; this.h = h; this.s = s; this.roh = LEER; this.b = LEER; this.wer = null; this.abo = {}; this.fragen = []; this.arbeitet = false; this.warten = {}; this.weg = false; this.nRein = 0; this.nRaus = 0; this.ip = String(s.remoteAddress || '').replace(/^::ffff:/, '');
  s.setNoDelay(true); s.setKeepAlive(true, 30000); this.t = setTimeout(function () { s.destroy(); }, FREMD_MS); // wer sich nicht anmeldet, fliegt
  s.on('data', function (d) { if (k.weg) return; try { k.daten(d); } catch (e) { h.o.log('[homekit] Verbindung beendet:', e.message); k.weg = true; s.destroy(); } });
}
Kunde.prototype.daten = function (d) {
  if (!this.rein) this.b = Buffer.concat([this.b, d]);
  else {
    this.roh = Buffer.concat([this.roh, d]);
    while (this.roh.length >= 2) {
      var l = this.roh.readUInt16LE(0); if (l > 1024 || !l) throw new Error('Rahmen'); if (this.roh.length < l + 18) break;
      this.b = Buffer.concat([this.b, aead.open(this.rein, nonce(this.nRein++), this.roh.slice(2, 18 + l), this.roh.slice(0, 2))]); this.roh = this.roh.slice(18 + l);
    }
  }
  if (this.b.length > MAX_TEXT + 8192) throw new Error('zu gross');
  for (;;) {
    var e = this.b.indexOf('\r\n\r\n'); if (e < 0) { if (this.b.length > 8192) throw new Error('Kopf'); break; }
    var kopf = this.b.toString('latin1', 0, e), m = /^([A-Z]+) (\S+) HTTP\/1\.1(\r\n|$)/.exec(kopf), c = /\r\ncontent-length: *(\d+)/i.exec(kopf), n = c ? +c[1] : 0;
    if (!m || /\r\ntransfer-encoding:/i.test(kopf) || n > MAX_TEXT) throw new Error('Anfrage'); if (this.b.length < e + 4 + n) break;
    this.fragen.push({ art: m[1], url: m[2], text: this.b.slice(e + 4, e + 4 + n) }); this.b = this.b.slice(e + 4 + n); if (this.fragen.length > 20) throw new Error('zu viele Anfragen');
  }
  this.weiter();
};
Kunde.prototype.weiter = function () { var f; if (this.arbeitet || this.weg || !(f = this.fragen.shift())) return; this.arbeitet = true; this.frage(f); };
Kunde.prototype.schreib = function (b) {
  if (this.weg || this.s.destroyed) return; if (!this.raus) return this.s.write(b);
  for (var o = [], i = 0; i < b.length; i += 1024) { var t = b.slice(i, i + 1024), l = Buffer.from([t.length & 255, t.length >> 8]); o.push(l, aead.seal(this.raus, nonce(this.nRaus++), t, l)); }
  this.s.write(Buffer.concat(o));
};
var WORT = { 200: 'OK', 204: 'No Content', 207: 'Multi-Status', 400: 'Bad Request', 404: 'Not Found', 470: 'Connection Authorization Required' };
Kunde.prototype.antwort = function (code, art, text) {
  text = Buffer.isBuffer(text) ? text : Buffer.from(text === undefined ? '' : JSON.stringify(text));
  this.schreib(Buffer.concat([Buffer.from('HTTP/1.1 ' + code + ' ' + WORT[code] + '\r\n' + (code === 204 ? '' : 'Content-Type: ' + art + '\r\nContent-Length: ' + text.length + '\r\n') + '\r\n'), text])); this.arbeitet = false; this.leere(); this.weiter();
};
Kunde.prototype.tlv = function (l) { this.antwort(200, TLV8, tlv.encode(l.map(function (y) { return [y[0], typeof y[1] === 'number' ? Buffer.from([y[1]]) : y[1]]; }))); };
// Meldungen nie mitten in eine Antwort
Kunde.prototype.melde = function (iid, wert) { this.warten[iid] = wert; if (!this.arbeitet) this.leere(); };
Kunde.prototype.leere = function () {
  var w = this.warten, l = Object.keys(w).map(function (i) { return { aid: 1, iid: +i, value: w[i] }; }); if (!l.length) return; this.warten = {}; var t = Buffer.from(JSON.stringify({ characteristics: l }));
  this.schreib(Buffer.concat([Buffer.from('EVENT/1.0 200 OK\r\nContent-Type: ' + JSON_ + '\r\nContent-Length: ' + t.length + '\r\n\r\n'), t]));
};
Kunde.prototype.frage = function (f) {
  var h = this.h, i = f.url.indexOf('?'), pfad = i < 0 ? f.url : f.url.slice(0, i), art = f.art + ' ' + pfad;
  if (art === 'POST /pair-setup') return this.koppeln(tlv.decode(f.text)); if (art === 'POST /pair-verify') return this.anmelden(tlv.decode(f.text));
  if (art === 'POST /identify') return h.gekoppelt() ? this.antwort(400, JSON_, { status: -70401 }) : this.antwort(204);
  if (!this.wer) return this.antwort(470, JSON_, { status: -70401 });
  if (art === 'POST /pairings') return this.paare(tlv.decode(f.text)); if (art === 'GET /accessories') return this.antwort(200, JSON_, { accessories: [{ aid: 1, services: this.dienste() }] });
  if (art === 'GET /characteristics') return this.lies(f.url.slice(i + 1)); if (art === 'PUT /characteristics') return this.setze(JSON.parse(f.text.toString()));
  if (art === 'PUT /prepare') return this.antwort(200, JSON_, { status: 0 }); this.antwort(404, JSON_, { status: -70409 });
};
Kunde.prototype.dienste = function () {
  var k = this; return this.h.geraet.dienste().map(function (d) {
    var o = { type: d.typ, iid: d.iid, characteristics: d.c.map(function (c) { var r = { type: c.typ, iid: c.iid, perms: c.darf, format: c.format }; if (c.darf.indexOf('pr') >= 0) r.value = k.h.geraet.lies(k, c.iid); if (c.min !== undefined) { r.minValue = c.min; r.maxValue = c.max; r.minStep = 1; } return r; }) };
    if (d.haupt) o.primary = true; if (d.mit) o.linked = d.mit; return o;
  });
};
Kunde.prototype.merkmal = function (aid, iid) { var r = null; if (+aid === 1) this.h.geraet.dienste().forEach(function (d) { d.c.forEach(function (c) { if (c.iid === +iid) r = c; }); }); return r; };
Kunde.prototype.lies = function (q) {
  var k = this, m = /(?:^|&)id=([\d.,]+)/.exec(q.replace(/%2C/gi, ',')), mit = {}; if (!m) return this.antwort(400, JSON_, { status: -70410 });
  ['meta', 'perms', 'type', 'ev'].forEach(function (n) { mit[n] = new RegExp('(^|&)' + n + '=(1|true)').test(q); });
  var l = m[1].split(',').slice(0, 100).map(function (p) {
    p = p.split('.'); var c = k.merkmal(p[0], p[1]), r = { aid: +p[0], iid: +p[1] };
    if (!c) r.status = -70409; else if (c.darf.indexOf('pr') < 0) r.status = -70405; else r.value = k.h.geraet.lies(k, c.iid);
    if (c && mit.meta) { r.format = c.format; if (c.min !== undefined) { r.minValue = c.min; r.maxValue = c.max; } } if (c && mit.perms) r.perms = c.darf; if (c && mit.type) r.type = c.typ; if (c && mit.ev) r.ev = !!k.abo[c.iid]; return r;
  }), schlecht = l.some(function (r) { return r.status; });
  if (schlecht) l.forEach(function (r) { r.status = r.status || 0; }); this.antwort(schlecht ? 207 : 200, JSON_, { characteristics: l });
};
Kunde.prototype.setze = function (o) {
  var k = this, l = (Array.isArray(o.characteristics) ? o.characteristics : []).slice(0, 100), aus = [], mehr = false;
  (function weiter(i) {
    if (k.weg) return; if (i === l.length) return mehr ? k.antwort(207, JSON_, { characteristics: aus }) : k.antwort(204);
    var w = l[i] || {}, c = k.merkmal(w.aid, w.iid), r = { aid: w.aid, iid: w.iid, status: 0 }; aus.push(r);
    function fertig(status, wert) { r.status = status; if (status) mehr = true; else if (w.r && wert !== undefined) { r.value = wert; mehr = true; } weiter(i + 1); }
    if (!c) return fertig(-70409);
    if (w.ev !== undefined && w.ev !== null) { if (c.darf.indexOf('ev') < 0) return fertig(-70406); if (w.ev) k.abo[c.iid] = true; else delete k.abo[c.iid]; }
    if (w.value === undefined || w.value === null) return fertig(0); if (c.darf.indexOf('pw') < 0) return fertig(-70404);
    var einmal = false; function einmalig(s, v) { if (einmal) return; einmal = true; fertig(s, v); }
    try { k.h.geraet.schreib(k, c.iid, w.value, einmalig); } catch (e) { k.h.o.log('[homekit] Wert nicht lesbar:', e.message); einmalig(-70410); }
  })(0);
};
// Kopplung in drei Schritten: Salz und B, Beweis des Codes, Austausch der Dauerschluessel
Kunde.prototype.koppeln = function (t) {
  var h = this.h, k = this, nr = t[T.SeqNo] && t[T.SeqNo][0], z = h.srp, m;
  function nein(f) { if (nr > 1 && z && z.k === k) h.srp = null; k.tlv([[T.SeqNo, (nr || 1) + 1], [T.Error, f]]); }
  if (h.gekoppelt() || !h.code) return nein(6); if (h.versuche >= VERSUCHE) return nein(5);
  if (nr === 1) { if (z && z.k !== k && !z.k.weg && Date.now() - z.seit < 30000) return nein(7); z = h.srp = { k: k, seit: Date.now(), s: new SrpServer(h.code) }; return this.tlv([[T.SeqNo, 2], [T.Salt, z.s.salz], [T.PublicKey, z.s.B]]); }
  if (!z || z.k !== k) return nein(1);
  if (nr === 3 && !z.s.K) {
    m = t[T.PublicKey] && t[T.Proof] && z.s.pruefe(t[T.PublicKey], t[T.Proof]); if (!m) { h.versuche++; h.o.log('[homekit] Code stimmt nicht'); if (h.versuche >= VERSUCHE) setTimeout(function () { h.schliesse(); }, 500); return nein(2); }
    return this.tlv([[T.SeqNo, 4], [T.Proof, m]]);
  }
  if (nr !== 5 || !z.s.K) return nein(1);
  var K = z.s.K, key = hkdf(K, 'Pair-Setup-Encrypt-Salt', 'Pair-Setup-Encrypt-Info', 32), d, seed = Buffer.from(h.d.seed, 'hex'), id = Buffer.from(h.d.id);
  try { d = tlv.decode(aead.open(key, iv('PS-Msg05'), t[T.EncryptedData])); } catch (e) { return nein(2); }
  var wer = d[T.Identifier], pk = d[T.PublicKey], sig = d[T.Signature];
  if (!wer || !pk || pk.length !== 32 || !sig || !x.ed25519Verify(pk, Buffer.concat([hkdf(K, 'Pair-Setup-Controller-Sign-Salt', 'Pair-Setup-Controller-Sign-Info', 32), wer, pk]), sig)) return nein(2);
  var mein = Buffer.from(x.ed25519Sign(seed, Buffer.concat([hkdf(K, 'Pair-Setup-Accessory-Sign-Salt', 'Pair-Setup-Accessory-Sign-Info', 32), id, h.pk()])));
  m = aead.seal(key, iv('PS-Msg06'), tlv.encode([[T.Identifier, id], [T.PublicKey, h.pk()], [T.Signature, mein]]));
  h.d.paare[wer.toString()] = { pk: pk.toString('hex'), admin: true }; h.sichern(); clearTimeout(h.tCode); h.code = null; h.srp = null; h.o.log('[homekit] in Apple Home gekoppelt');
  this.tlv([[T.SeqNo, 6], [T.EncryptedData, m]]); h.meldung.an(); h.o.zustand();
};
// Anmelden eines gekoppelten Geraets, danach ist die Verbindung verschluesselt
Kunde.prototype.anmelden = function (t) {
  var h = this.h, nr = t[T.SeqNo] && t[T.SeqNo][0], v = this.v, d, k = this;
  function nein(f) { k.v = null; k.tlv([[T.SeqNo, (nr || 1) + 1], [T.Error, f]]); }
  if (this.wer || !h.d) return nein(1);
  if (nr === 1) {
    var ihr = t[T.PublicKey]; if (!ihr || ihr.length !== 32) return nein(1);
    var priv = crypto.randomBytes(32), pub = Buffer.from(x.x25519Public(priv)), g = Buffer.from(x.x25519Shared(priv, ihr)), id = Buffer.from(h.d.id), sig = Buffer.from(x.ed25519Sign(Buffer.from(h.d.seed, 'hex'), Buffer.concat([pub, id, ihr])));
    v = this.v = { ihr: Buffer.from(ihr), pub: pub, g: g, key: hkdf(g, 'Pair-Verify-Encrypt-Salt', 'Pair-Verify-Encrypt-Info', 32) };
    return this.tlv([[T.SeqNo, 2], [T.EncryptedData, aead.seal(v.key, iv('PV-Msg02'), tlv.encode([[T.Identifier, id], [T.Signature, sig]]))], [T.PublicKey, pub]]);
  }
  if (nr !== 3 || !v) return nein(1);
  try { d = tlv.decode(aead.open(v.key, iv('PV-Msg03'), t[T.EncryptedData])); } catch (e) { return nein(2); }
  var name = d[T.Identifier] ? d[T.Identifier].toString() : '', p = Object.prototype.hasOwnProperty.call(h.d.paare, name) && h.d.paare[name];
  if (!p || !d[T.Signature] || !x.ed25519Verify(Buffer.from(p.pk, 'hex'), Buffer.concat([v.ihr, d[T.Identifier], v.pub]), d[T.Signature])) return nein(2);
  this.v = null; this.wer = name; this.geheim = v.g; clearTimeout(this.t); this.tlv([[T.SeqNo, 4]]); // diese Antwort noch offen
  this.raus = hkdf(v.g, 'Control-Salt', 'Control-Read-Encryption-Key', 32); this.rein = hkdf(v.g, 'Control-Salt', 'Control-Write-Encryption-Key', 32);
  if (this.b.length) { var rest = this.b; this.b = LEER; this.daten(rest); }
};
// Weitere Geraete im Haus (Apple TV, HomePod, Familie) verwaltet die Home-App
Kunde.prototype.paare = function (t) {
  var h = this.h, art = t[T.Method] && t[T.Method][0], id = t[T.Identifier] && t[T.Identifier].toString(), P = h.d.paare, k = this; function nein(f) { k.tlv([[T.SeqNo, 2], [T.Error, f]]); }
  function hat(n) { return Object.prototype.hasOwnProperty.call(P, n); }
  if (!hat(this.wer) || !P[this.wer].admin) return nein(2);
  if (art === 5) { var l = [[T.SeqNo, 2]]; Object.keys(P).forEach(function (n, i) { if (i) l.push([255, LEER]); l.push([T.Identifier, Buffer.from(n)], [T.PublicKey, Buffer.from(P[n].pk, 'hex')], [RECHT, P[n].admin ? 1 : 0]); }); return this.tlv(l); }
  if (!id || id === '__proto__') return nein(1);
  if (art === 3) {
    var pk = t[T.PublicKey], r = t[RECHT]; if (!pk || pk.length !== 32 || !r || r.length !== 1 || r[0] > 1) return nein(1); if (hat(id) && P[id].pk !== pk.toString('hex')) return nein(1); if (!hat(id) && Object.keys(P).length >= 64) return nein(4);
    P[id] = { pk: pk.toString('hex'), admin: r[0] === 1 }; h.sichern(); return this.tlv([[T.SeqNo, 2]]);
  }
  if (art !== 4) return nein(1); delete P[id]; var letzter = !Object.keys(P).some(function (n) { return P[n].admin; }); if (!letzter) h.sichern();
  this.tlv([[T.SeqNo, 2]]); setTimeout(function () { if (letzter) return h.loese(); h.kunden.slice().forEach(function (y) { if (y.wer === id) y.s.destroy(); }); }, 200);
};
module.exports = { HomeKit: HomeKit, SrpServer: SrpServer, neuerCode: neuerCode };
