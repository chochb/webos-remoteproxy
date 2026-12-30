'use strict';
// ESPHome-Geraet fuer Home Assistant (native API, Geraeteseite), nur was ein Sprachsatellit braucht. Port 6053.
// Aufbau nach aioesphomeapi 46 (Nachrichten, Rahmen). Verschluesselung: Noise_NNpsk0_25519_ChaChaPoly_SHA256.
// Schluessel: Home Assistant erzeugt ihn beim Einrichten und schickt ihn ueber eine Verbindung mit dem Nullschluessel. Ab dann geht nur
// noch dieser Schluessel, offene Verbindungen werden getrennt. Entfernt Home Assistant das Geraet, loescht es ihn wieder.
var net = require('net'), crypto = require('crypto'), fs = require('fs'), mdns = require('./mdns');
// Eigene Umsetzung statt crypto: node 8 (CX, webOS 5) kann weder X25519 noch ChaCha20-Poly1305. Wo es geht, nimmt aead selbst crypto
var aead = require('./companion/chacha20poly1305'), x = require('./companion/curve25519');
var PORT = 6053, NULL = Buffer.alloc(32), LEER = Buffer.alloc(0), RUHE_MS = 150000, MAX = 65535;
var T = { hello: 1, helloR: 2, auth: 3, authR: 4, ende: 5, endeR: 6, ping: 7, pong: 8, info: 9, infoR: 10, liste: 11, listeSchalter: 17, listeUpdate: 116, update: 117, aktualisiere: 118, listeR: 19, staende: 20, schalter: 26, schalte: 33, listeKnopf: 61, druecke: 62, listeAktion: 41, fuehre: 42, dienste: 34, dienst: 35, zustaende: 38, zustandAbo: 39, zustand: 40, dienstR: 130, abo: 89, start: 90, startR: 91, ereignis: 92, ton: 106, ansage: 119, fertig: 120, konfig: 121, konfigR: 122, schluessel: 124, schluesselR: 125 };
var KANN = 1 | 4 | 16 | 32; // Sprache, Ton ueber die API, Ansagen, Gespraech beginnen

// Protobuf: [[Feld, Wert]], Zahl/Bool -> varint, { fix: n } -> fixed32, Text/Buffer -> Laenge + Daten; Vorgabewerte fallen weg
function zahl(n) { var a = []; do { var b = n % 128; n = Math.floor(n / 128); a.push(n ? b | 128 : b); } while (n); return Buffer.from(a); }
function pb(felder) {
  var o = [];
  felder.forEach(function (f) {
    var v = f[1], x; if (v === true) v = 1; if (!v || v.length === 0) return; if (v.fix !== undefined) { x = Buffer.alloc(4); x.writeUInt32LE(v.fix, 0); return o.push(zahl(f[0] * 8 + 5), x); }
    if (typeof v === 'number') o.push(zahl(f[0] * 8), zahl(v)); else { v = Buffer.from(v); o.push(zahl(f[0] * 8 + 2), zahl(v.length), v); }
  });
  return Buffer.concat(o);
}
// -> { Feld: [Werte] }; wirft bei Unsinn
function lies(b) {
  var o = {}, i = 0;
  function vi() { var n = 0, m = 1, c; do { if (i >= b.length || m > 1e19) throw new Error('Protobuf'); c = b[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); return n; }
  while (i < b.length) {
    var k = vi(), f = Math.floor(k / 8), w = k & 7, v;
    if (w === 0) v = vi(); else { var n = w === 1 ? 8 : w === 5 ? 4 : w === 2 ? vi() : -1; if (n < 0 || i + n > b.length) throw new Error('Protobuf'); v = b.slice(i, i += n); }
    (o[f] = o[f] || []).push(v);
  }
  return o;
}
function text(o, f) { return o[f] ? String(o[f][0]) : ''; }
// Felder eigener Aktionen: Nummern der Arten (ServiceArgType) und ihre Werte. Zahl: Feld 5 als sint32
var ART = { zahl: 1, text: 3, liste: 7 };
function werte(felder, l) {
  var o = {}; felder.forEach(function (f, i) {
    var m = l[i] ? lies(l[i]) : {}, z = m[5] ? m[5][0] : 0; o[f[0]] = f[1] === 'liste' ? (m[9] || []).map(String) : f[1] === 'zahl' ? (z % 2 ? -(z + 1) / 2 : z / 2) : text(m, 4);
  }); return o;
}

function sha() { var h = crypto.createHash('sha256'); [].forEach.call(arguments, function (b) { h.update(b); }); return h.digest(); }
function hkdf(ck, ikm, n) {
  function mac(k, d) { return crypto.createHmac('sha256', k).update(d).digest(); }
  var t = mac(ck, ikm), o = [], v = LEER; for (var i = 1; i <= n; i++) o.push(v = mac(t, Buffer.concat([v, Buffer.from([i])]))); return o;
}
function Chiffre(k) { this.k = k; this.n = 0; }
Chiffre.prototype.iv = function () { var b = Buffer.alloc(12); b.writeUInt32LE(this.n % 4294967296, 4); b.writeUInt32LE(Math.floor(this.n / 4294967296), 8); this.n++; return b; };
Chiffre.prototype.zu = function (d, ad) { return aead.seal(this.k, this.iv(), d, ad || LEER); };
Chiffre.prototype.auf = function (d, ad) {
  if (d.length < 16) throw new Error('zu kurz');
  return aead.open(this.k, this.iv(), d, ad || LEER);
};
// Antwort auf die erste Handshake-Nachricht -> { antwort, rein, raus }; wirft bei falschem Schluessel
function handschlag(psk, m) {
  if (m.length !== 48) throw new Error('Handshake');
  var h = sha('Noise_NNpsk0_25519_ChaChaPoly_SHA256'), ck = h, c, t, priv = crypto.randomBytes(32);
  function mische(d) { h = sha(h, d); } function key(d) { t = hkdf(ck, d, 2); ck = t[0]; c = new Chiffre(t[1]); }
  mische('NoiseAPIInit\0\0');
  t = hkdf(ck, psk, 3); ck = t[0]; mische(t[1]); c = new Chiffre(t[2]);
  var re = m.slice(0, 32); mische(re); key(re);
  c.auf(m.slice(32), h); mische(m.slice(32));
  var pub = x.x25519Public(priv); mische(pub); key(pub);
  key(x.x25519Shared(priv, re));
  var tag = c.zu(LEER, h); t = hkdf(ck, LEER, 2);
  return { antwort: Buffer.concat([pub, tag]), rein: new Chiffre(t[0]), raus: new Chiffre(t[1]) };
}
function rahmen(b) { return Buffer.concat([Buffer.from([1, b.length >> 8, b.length & 255]), b]); }

// Wer sich verbinden darf: Home Assistant aus der Datei "konf" ({"ha": IP, "name": ...}), sonst niemand. Im Fenster nach oeffne() jede Adresse
// im Heimnetz; wer dort als Erster einen Schluessel setzt oder mit dem richtigen kommt, ist ab dann Home Assistant. Ohne beides kein Port.
// Zum Sprecher (kunde) wird nur eine verschluesselte Verbindung.
// o: log, port, name, anzeige, mac, version, datei (Schluessel), konf, ip(), ereignis(art, daten), fensterMs
// abos() -> Entitaeten, deren Zustand Home Assistant melden soll
// ereignis: 'wert' (Entitaet, Zustand), 'verbunden', 'getrennt', 'zustand', 'lauf' (nr, { name: wert }), 'ansage' (text, weiter, Adresse des Tons), 'staende' (Home Assistant hoert auf die eigenen Entitaeten)
var FENSTER_MS = 5 * 60000;
function privat(ip) { return /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip); }
function schreibe(datei, o) { fs.writeFileSync(datei + '.neu', JSON.stringify(o), { mode: 384 }); fs.renameSync(datei + '.neu', datei); }
function loesche(datei) { try { fs.unlinkSync(datei); } catch (e) { if (e.code !== 'ENOENT') throw e; } }
function Geraet(o) {
  var self = this; this.o = o; this.alle = []; this.kunde = null; this.psk = null; this.ha = null; this.bis = 0; this.server = null; this.rufe = {}; this.rufNr = 0; this.name = o.name + '-' + o.mac.replace(/:/g, '').slice(-6).toLowerCase();
  try { var c = JSON.parse(fs.readFileSync(o.konf, 'utf8')); if (!net.isIPv4(c.ha)) throw new Error('ha ist keine IPv4-Adresse'); this.ha = c.ha; this.name = c.name || o.name; } // ohne Namen: vor 0.28.0 eingerichtet
  catch (e) { if (e.code !== 'ENOENT') o.log('[esphome] Einstellung unlesbar:', e.message); }
  try { var p = Buffer.from(JSON.parse(fs.readFileSync(o.datei, 'utf8')).schluessel, 'base64'); if (p.length !== 32) throw new Error('Laenge'); this.psk = p; }
  catch (e) { if (e.code !== 'ENOENT') { o.log('[esphome] Schluesseldatei unlesbar, kein Zugang:', e.code || 'Inhalt'); this.psk = crypto.randomBytes(32); } } // nie offen weitermachen
  this.mdns = new mdns.Meldung({ log: o.log, ip: o.ip, daten: function () { return self.meldung(); } });
  this.pruefe();
}
Geraet.prototype.meldung = function () {
  var t = { friendly_name: this.o.anzeige, version: '2026.12.0', mac: this.o.mac.replace(/:/g, '').toLowerCase(), platform: 'webOS', network: 'ethernet' };
  t[this.psk ? 'api_encryption' : 'api_encryption_supported'] = 'Noise_NNpsk0_25519_ChaChaPoly_SHA256';
  return { dienst: '_esphomelib._tcp', name: this.name, port: this.port(), txt: t };
};
Geraet.prototype.port = function () { var a = this.server && this.server.address(); return a ? a.port : this.o.port === undefined ? PORT : this.o.port; };
Geraet.prototype.offen = function () { return Date.now() < this.bis; };
Geraet.prototype.zustand = function () { return { ha: !!this.ha, schluessel: !!this.psk, verbunden: !!this.kunde, offen: this.offen(), ip: this.o.ip(), port: this.port() }; };
// Port und Meldung im Netz passend zum Stand; wer nicht mehr darf, fliegt
Geraet.prototype.pruefe = function () {
  var self = this, s = this.server;
  this.alle.slice().forEach(function (k) { if (!self.darf(k.von)) { k.s.destroy(); self.trenne(k); } });
  if (!this.ha && !this.offen()) { if (s) { this.mdns.aus(); this.server = null; s.close(); } return; }
  if (s) return this.mdns.an();
  s = this.server = net.createServer(function (x) { self.neu(x); });
  s.on('error', function (e) { self.o.log('[esphome]', e.message); });
  s.listen(this.o.port === undefined ? PORT : this.o.port, function () { if (self.server !== s) return; self.o.log('[esphome] wartet auf Home Assistant', self.ha || '(Einrichtung)', self.psk ? '(Schluessel vorhanden)' : '(noch ohne Schluessel)'); self.mdns.an(); });
};
Geraet.prototype.darf = function (ip) { return ip === this.ha || this.offen() && privat(ip); };
// Einrichtungsfenster
Geraet.prototype.oeffne = function () { var self = this, ms = this.o.fensterMs || FENSTER_MS; clearTimeout(this.t); this.bis = Date.now() + ms; this.t = setTimeout(function () { self.o.log('[esphome] Einrichtung abgelaufen'); self.schliesse(); }, ms); this.pruefe(); this.o.ereignis('zustand'); };
Geraet.prototype.schliesse = function () { clearTimeout(this.t); if (!this.bis) return; this.bis = 0; this.pruefe(); this.o.ereignis('zustand'); };
Geraet.prototype.merke = function (ip) { schreibe(this.o.konf, { ha: ip, name: this.name }); this.ha = ip; };
Geraet.prototype.loese = function () {
  loesche(this.o.datei); loesche(this.o.konf); this.psk = null; this.ha = null; this.bis = 0; clearTimeout(this.t); this.pruefe();
  this.name = this.o.name + '-' + this.o.mac.replace(/:/g, '').slice(-6).toLowerCase(); this.o.log('[esphome] Verbindung zu Home Assistant geloescht'); this.o.ereignis('zustand');
};
Geraet.prototype.neu = function (s) {
  var self = this, von = String(s.remoteAddress || '').replace(/^::ffff:/, ''), k = { s: s, von: von, b: LEER, stand: 0, null_: false };
  s.on('error', function () {});
  if (!this.darf(von)) { this.o.log('[esphome] abgewiesen:', von); return s.destroy(); }
  this.alle.push(k); s.setNoDelay(true); s.setKeepAlive(true, 30000); s.setTimeout(RUHE_MS, function () { s.destroy(); }); // Home Assistant pingt alle 20 s
  s.on('data', function (c) { try { self.daten(k, c); } catch (e) { self.o.log('[esphome] Verbindung beendet:', e.message); s.destroy(); } });
  s.on('close', function () { self.alle = self.alle.filter(function (x) { return x !== k; }); self.trenne(k); });
};
Geraet.prototype.trenne = function (k) { if (this.kunde !== k) return; this.kunde = null; this.o.ereignis('getrennt'); this.o.ereignis('zustand'); };
// stand: 0 neu, 1 Noise Hello kam, 2 verschluesselt, 3 offen
Geraet.prototype.daten = function (k, c) {
  k.b = k.b.length ? Buffer.concat([k.b, c]) : c;
  while (k.b.length && !k.s.destroyed && !k.zu) {
    if (k.stand === 0 && k.b[0] === 0) { if (this.psk) { k.zu = true; k.s.end(rahmen(LEER)); return; } k.stand = 3; } // 01: "Verschluesselung noetig"
    if (k.stand === 3) {
      var i = 1, z = [], n, m; if (k.b[0] !== 0) throw new Error('Rahmen');
      while (z.length < 2) { n = 0; m = 1; do { if (i >= k.b.length) return; if (m > 3e6) throw new Error('Rahmen'); n += (k.b[i] & 127) * m; m *= 128; } while (k.b[i++] & 128); z.push(n); }
      if (z[0] > MAX) throw new Error('Rahmen'); if (k.b.length < i + z[0]) return;
      var d = k.b.slice(i, i + z[0]); k.b = k.b.slice(i + z[0]); this.von(k, z[1], d); continue;
    }
    if (k.b[0] !== 1) throw new Error('Rahmen');
    if (k.b.length < 3) return; var l = k.b[1] << 8 | k.b[2]; if (k.b.length < 3 + l) return;
    var r = k.b.slice(3, 3 + l); k.b = k.b.slice(3 + l);
    if (k.stand === 0) { k.stand = 1; k.s.write(rahmen(Buffer.from('\x01' + this.name + '\0' + this.o.mac.replace(/:/g, '') + '\0'))); }
    else if (k.stand === 1) {
      try { var hs = handschlag(this.psk || NULL, r.slice(1)); } catch (e) { k.zu = true; k.s.end(rahmen(Buffer.from('\x01Handshake MAC failure'))); return; }
      k.null_ = !this.psk; k.rein = hs.rein; k.raus = hs.raus; k.stand = 2; k.s.write(rahmen(Buffer.concat([Buffer.from([0]), hs.antwort])));
    } else { var p = k.rein.auf(r); if (p.length < 4) throw new Error('Rahmen'); this.von(k, p[0] << 8 | p[1], p.slice(4)); }
  }
};
Geraet.prototype.an = function (k, typ, felder) {
  var d = felder ? pb(felder) : LEER; if (k.s.destroyed || k.zu) return;
  if (k.raus) k.s.write(rahmen(k.raus.zu(Buffer.concat([Buffer.from([typ >> 8, typ & 255, d.length >> 8, d.length & 255]), d])))); else k.s.write(Buffer.concat([Buffer.from([0]), zahl(d.length), zahl(typ), d]));
};
Geraet.prototype.sende = function (typ, felder) { if (this.kunde) this.an(this.kunde, typ, felder); };
Geraet.prototype.von = function (k, t, b) {
  var self = this, o = this.o, m;
  if (t === T.hello) this.an(k, T.helloR, [[1, 1], [2, 12], [3, 'RemoteProxy ' + o.version], [4, this.name]]);
  else if (t === T.auth) this.an(k, T.authR);
  else if (t === T.ping) this.an(k, T.pong);
  else if (t === T.ende) { this.an(k, T.endeR); k.zu = true; k.s.end(); }
  else if (t === T.info) this.an(k, T.infoR, [[2, this.name], [3, o.mac], [4, '2026.12.0'], [6, 'Siri Remote am LG'], [8, 'siriremote.proxy'], [9, o.version], [10, o.web || 0], [12, 'RemoteProxy'], [13, o.anzeige], [17, KANN], [19, true], [26, !this.psk]]);
  else if (t === T.liste) { this.eigene().forEach(function (e, i) { if (e.weg) return; var s = !!e.an; self.an(k, e.stand ? T.listeUpdate : s ? T.listeSchalter : T.listeKnopf, [[1, e.id], [2, { fix: i + 1 }], [3, e.name], [5, e.icon], [s ? 8 : 7, e.art || 0], [8, e.stand ? 'firmware' : 0]]); }); this.aktionen().forEach(function (a, i) { self.an(k, T.listeAktion, [[1, a.name], [2, { fix: 1001 + i }]].concat(a.felder.map(function (f) { return [3, pb([[1, f[0]], [2, ART[f[1]]]])]; }))); }); this.an(k, T.listeR); }
  else if (t === T.fuehre) { if (k.stand !== 2 || k.null_) return; m = lies(b); var a = this.aktionen()[(m[1] ? m[1][0].readUInt32LE(0) : 0) - 1001]; if (a) a.tu(werte(a.felder, m[2] || [])); }
  else if (t === T.staende) { if (k.stand !== 2 || k.null_) return; k.staende = {}; this.zeige(); o.ereignis('staende'); }
  else if (t === T.aktualisiere) { if (k.stand !== 2 || k.null_) return; m = lies(b); var u = this.eigene()[(m[1] ? m[1][0].readUInt32LE(0) : 0) - 1], w = m[2] ? m[2][0] : 0; if (u && u.stand && (w === 1 || w === 2)) u.tu(w === 1); } // 1 = installieren, 2 = nachsehen
  else if (t === T.schalte || t === T.druecke) { if (k.stand !== 2 || k.null_) return; m = lies(b); var e = this.eigene()[(m[1] ? m[1][0].readUInt32LE(0) : 0) - 1]; if (!e || e.stand || !!e.an !== (t === T.schalte)) return; e.tu(!!(m[2] && m[2][0])); k.staende = k.staende && {}; this.zeige(); }
  else if (t === T.konfig) this.an(k, T.konfigR);
  else if (t === T.zustaende || t === T.dienste) { if (k.stand !== 2 || k.null_) return; if (t === T.dienste) k.dienste = true; else { k.zustaende = {}; this.abonniere(); } }
  else if (t === T.zustand) { if (!k.zustaende) return; m = lies(b); if (!m[3]) o.ereignis('wert', text(m, 1), text(m, 2)); }
  else if (t === T.dienstR) { if (!k.dienste) return; m = lies(b); var r = this.rufe[m[1] ? m[1][0] : 0]; if (r) r(!!m[2], text(m, 3), m[4] ? m[4][0] : null); }
  else if (t === T.schluessel) this.neuerSchluessel(k, Buffer.from(text(lies(b), 1), 'base64'));
  else if (t === T.abo) { if (!lies(b)[1]) return this.trenne(k); if (k.stand !== 2 || k.null_) { o.log('[esphome] noch ohne Schluessel, wird nicht uebernommen'); return; }
    if (k.von !== this.ha) this.merke(k.von); this.kunde = k; this.schliesse(); o.ereignis('verbunden'); o.ereignis('zustand'); }
  else if (k !== this.kunde) return;
  else if (t === T.startR) { if (lies(b)[2]) o.ereignis('lauf', 0, { code: 'start', message: 'Start abgelehnt' }); }
  else if (t === T.ereignis) {
    m = lies(b); var d = {}; (m[2] || []).forEach(function (x) { x = lies(x); d[text(x, 1)] = text(x, 2); });
    o.ereignis('lauf', m[1] ? m[1][0] : 0, d);
  } else if (t === T.ansage) { m = lies(b); this.sende(T.fertig, [[1, true]]); o.ereignis('ansage', text(m, 2), !!m[4], text(m, 1)); }
};
// Eigene Aktionen in Home Assistant, dort esphome.<Name des Geraets>_<name>: o.aktionen() -> [{ name, felder: [[Name, 'text' | 'zahl' | 'liste']], tu({ Name: Wert }) }].
// Home Assistant verlangt immer alle Felder. Reihenfolge nicht aendern
Geraet.prototype.aktionen = function () { return this.o.aktionen ? this.o.aktionen() : []; };
// Ereignis in Home Assistant ausloesen, der Name beginnt mit 'esphome.'. Braucht dort keine Erlaubnis. false = keine Verbindung
Geraet.prototype.melde = function (name, daten) {
  var k = this.alle.filter(function (x) { return x.dienste && !x.s.destroyed && !x.zu; }).pop(); if (!k) return false;
  this.an(k, T.dienst, [[1, name]].concat(Object.keys(daten).map(function (n) { return [2, pb([[1, n], [2, daten[n]]])]; }), [[5, true]])); return true;
};
// Eigene Entitaeten in Home Assistant: o.eigene() -> [{ id, name, icon, art, an()->bool nur beim Schalter, tu(an) }], weg: fuer Home Assistant nicht da, die Nummern der anderen bleiben; mit stand() statt an() eine Update-Entitaet, tu(true) installiert, tu(false) sieht nach. Name und Reihenfolge nicht aendern,
// Home Assistant erkennt sie daran wieder. art 1 = Konfiguration, 2 = Diagnose
Geraet.prototype.eigene = function () { return this.o.eigene ? this.o.eigene() : []; };
// Geaenderte Schalter melden
Geraet.prototype.zeige = function () {
  var self = this, l = this.eigene();
  this.alle.forEach(function (k) { if (k.staende) l.forEach(function (e, i) { if (e.stand) return self.zeigeUpdate(k, e.stand(), i); if (!e.an || e.weg) return; var an = e.an(); if (k.staende[i] === an) return; k.staende[i] = an; self.an(k, T.schalter, [[1, { fix: i + 1 }], [2, an]]); }); });
};
// Update-Entitaet: s ist update.js, stand(). Ohne bekannte Version bleibt sie in Home Assistant unbekannt
Geraet.prototype.zeigeUpdate = function (k, s, i) {
  var j = JSON.stringify(s); if (k.staende[i] === j) return; k.staende[i] = j;
  this.an(k, T.update, [[1, { fix: i + 1 }]].concat(s.neueste ? [[3, s.laeuft], [6, s.version], [7, s.neueste], [8, 'RemoteProxy'], [9, s.text], [10, s.url]] : [[2, true]]));
};
// Hoert Home Assistant auf die eigenen Entitaeten?
Geraet.prototype.hoert = function () { return this.alle.some(function (k) { return k.staende && !k.s.destroyed && !k.zu; }); };
// Zustaende anfordern, jeden je Verbindung einmal; auch nach geaenderten Einstellungen
Geraet.prototype.abonniere = function () {
  var self = this, l = this.o.abos ? this.o.abos() : [];
  this.alle.forEach(function (k) { if (k.zustaende) l.forEach(function (e) { if (!k.zustaende[e]) { k.zustaende[e] = true; self.an(k, T.zustandAbo, [[1, e]]); } }); });
};
// Aktion in Home Assistant ausfuehren, z. B. 'button.press'. Geht nur, wenn der Eintrag dort Aktionen ausfuehren darf; sonst kommt keine Antwort.
// vorlage: Jinja-Text, den Home Assistant nach der Aktion auswertet; das Ergebnis kommt als JSON {response: ...} im dritten Wert von cb. Die Aktion muss dafuer etwas zurueckgeben koennen.
// daten: Texte. cb(ok, Fehlertext, Antwort) kommt genau einmal, ohne cb wird nicht auf eine Antwort gewartet. false = keine Verbindung
// mehr: { vorlagen: Daten, die Home Assistant erst auswertet, ms: laengere Frist }
Geraet.prototype.ruf = function (dienst, daten, cb, vorlage, mehr) {
  var self = this, k = this.alle.filter(function (x) { return x.dienste && !x.s.destroyed && !x.zu; }).pop(), nr = 0; if (!k) return false;
  if (cb) {
    nr = this.rufNr = this.rufNr % 1e6 + 1; var t = setTimeout(function () { self.rufe[nr](false, 'keine Antwort, darf das Geraet in Home Assistant Aktionen ausfuehren?'); }, mehr && mehr.ms || this.o.rufMs || 6000);
    this.rufe[nr] = function (ok, text, antwort) { clearTimeout(t); delete self.rufe[nr]; cb(ok, text, antwort); };
  }
  this.an(k, T.dienst, [[1, dienst]].concat(Object.keys(daten).map(function (n) { return [2, pb([[1, n], [2, daten[n]]])]; }), Object.keys(mehr && mehr.vorlagen || {}).map(function (n) { return [3, pb([[1, n], [2, mehr.vorlagen[n]]])]; }), [[6, nr], [7, !!vorlage], [8, vorlage || '']])); return true;
};
// Setzen nur ueber die Verbindung mit dem Nullschluessel, loeschen (leer) nur ueber eine mit dem richtigen
Geraet.prototype.neuerSchluessel = function (k, neu) {
  var self = this, setzt = neu.length === 32 && !neu.equals(NULL) && !this.psk && k.null_, weg = !neu.length && this.psk && k.stand === 2 && !k.null_, ok = false;
  try {
    if (setzt) { schreibe(this.o.datei, { schluessel: neu.toString('base64') }); try { this.merke(k.von); } catch (e) { loesche(this.o.datei); throw e; } this.psk = neu; ok = true; }
    else if (weg) { loesche(this.o.datei); loesche(this.o.konf); ok = true; }
  } catch (e) { this.o.log('[esphome] Schluessel:', e.code || e.message); }
  this.o.log('[esphome] Schluessel', ok ? weg ? 'geloescht' : 'gesetzt' : 'abgelehnt'); this.an(k, T.schluesselR, [[1, ok]]);
  // Antwort noch hinauslassen. Danach neu verbinden, jetzt mit Schluessel; entfernt: alles zu
  if (ok) { this.bis = 0; clearTimeout(this.t); setTimeout(function () { self.alle.forEach(function (x) { x.s.destroy(); }); if (weg) self.loese(); else { self.pruefe(); self.o.ereignis('zustand'); } }, 500); }
};
Geraet.prototype.zu = function () { clearTimeout(this.t); this.mdns.aus(); if (this.server) this.server.close(); this.alle.forEach(function (k) { k.s.destroy(); }); };

// Eigene Adresse aus der des LG, als "lokal vergeben" gekennzeichnet: Sonst legte Home Assistant das Geraet mit dem LG zusammen
function mac(lies_) {
  var m; ['eth0', 'wlan0'].some(function (i) { try { m = (lies_ || fs.readFileSync)('/sys/class/net/' + i + '/address', 'utf8').trim(); } catch (e) {} return /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m || '') || (m = null); });
  m = m || '00:00:00:51:52:45'; return ((parseInt(m, 16) | 2).toString(16).padStart(2, '0') + m.slice(2)).toUpperCase();
}
module.exports = { Geraet: Geraet, T: T, PORT: PORT, pb: pb, lies: lies, handschlag: handschlag, Chiffre: Chiffre, hkdf: hkdf, sha: sha, mac: mac };
