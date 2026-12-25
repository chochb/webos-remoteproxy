'use strict';
// Original-Siri auf dem Apple TV: Der LG meldet sich in Apple Home als Fernbedienung mit Mikrofon ("Target Control", HAP Kapitel 12).
// Beim Halten der Siri-Taste gehen die Opus-Rahmen der Remote ueber einen HomeKit Data Stream (hds.js) an den Apple TV, dort laeuft Siri wie mit der eigenen Remote.
// Aufbau und Zahlen nach HAP-NodeJS (Apache-2.0, RemoteController). Nummern der Dienste nie aendern, Apple Home merkt sie sich.
var homekit = require('./homekit'), hds = require('./hds'), tlv = require('./companion/tlv8');
var JE = 5, MAX_RAHMEN = 1600, FEHLT_MS = 90000, NUR_TASTEN_MS = 45000, PAUSE_MS = 10 * 60000, PAUSE_MAX = 4 * 3600000;
var TASTEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 11]; // 11 = Siri

function u8(n) { return Buffer.from([n]); } function u16(n) { return Buffer.from([n & 255, n >> 8 & 255]); } function u32(n) { var b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0, 0); return b; }
function b64(l) { return tlv.encode(l).toString('base64'); } function auf(t) { if (typeof t !== 'string') throw new Error('kein Text'); return tlv.decode(Buffer.from(t, 'base64')); }
function zahl(b) { if (!b || !b.length || b.length > 4) throw new Error('Zahl'); return b.readUIntLE(0, b.length); }
function koennen(siri) { return b64([[1, u8(10)], [2, u16(1000)], [3, Buffer.concat(TASTEN.filter(function (t) { return siri || t !== 11; }).map(function (t) { return tlv.encode([[1, u8(100 + t)], [2, u16(t)]]); }))], [4, u8(siri ? 1 : 0)]]); }
// Opus, 1 Kanal, variable Bitrate, 16 kHz, 20 ms
function ton(gewaehlt) { return b64([[1, tlv.encode([[1, u8(3)], [2, tlv.encode([[1, u8(1)], [2, u8(0)], [3, u8(1)]].concat(gewaehlt ? [[4, u8(20)]] : []))]])]]); }
// Tasten eines Ziels: ohne Trennzeichen, jede beginnt mit Kennung 1
function tasten(b) { var o = {}, i = 0, j; while (i < b.length) { j = i + 2 + b[i + 1]; while (j < b.length && b[j] !== 1) j += 2 + b[j + 1]; var t = tlv.decode(b.slice(i, j)); o[zahl(t[1])] = { typ: t[2] ? zahl(t[2]) : 0, name: t[3] ? t[3].toString() : '' }; i = j; } return o; }

// o: log, datei, ip(), version, name, zustand(), port, hdsPort, ziel() -> { ip, name } des gekoppelten Apple TV oder null, wach() -> Apple TV ist an
function AppleSiri(o) {
  var self = this; this.o = o; this.aktivVon = null; this.stroeme = {}; this.lauf = null; this.nurTasten = false; this.fehltSeit = 0; this.naechste = 0; this.pause = PAUSE_MS;
  this.hk = new homekit.HomeKit({ log: o.log, datei: o.datei, ip: o.ip, name: o.name, version: o.version, modell: 'RemoteProxy', port: o.port, zustand: function () { o.zustand(); } }); this.hk.geraet = this;
  this.hds = new hds.Server({ log: o.log, port: o.hdsPort, ereignis: function (k, p, n, m) { self.ereignis(k, p, n, m); }, zu: function (k) { self.stromZu(k); } });
  this.hk.start(); this.t = setInterval(function () { self.pruefe(); }, 15000); if (this.t.unref) this.t.unref();
}
AppleSiri.prototype.zustand = function () { var h = this.hk, z = this.zielId(); return { gekoppelt: h.gekoppelt(), offen: !!h.code, fenster: h.fenster(), anzeige: h.anzeige(), geprueft: !!(h.d && h.d.geprueft), bereit: !!(z && this.stroeme[z]), ziel: z ? this.ziele()[z].name : null }; };
AppleSiri.prototype.oeffne = function () { this.hk.oeffne(); }; AppleSiri.prototype.schliesse = function () { this.hk.schliesse(); }; AppleSiri.prototype.loese = function () { this.hk.loese(); };
AppleSiri.prototype.zu = function () { clearInterval(this.t); clearTimeout(this.tN); this.hk.zu(); this.hds.aus(); };
AppleSiri.prototype.vergiss = function () { this.hds.aus(); clearTimeout(this.tN); this.nurTasten = false; this.fehltSeit = 0; this.naechste = 0; this.pause = PAUSE_MS; this.aktivVon = null; };
AppleSiri.prototype.ziele = function () { var d = this.hk.d; if (!d) return {}; return d.ziele || (d.ziele = {}); };
// Welcher Apple TV gemeint ist: der uebers Netz gekoppelte (Adresse, dann Name), sonst der zuletzt aktive, sonst der erste
AppleSiri.prototype.zielId = function () {
  var self = this, z = this.ziele(), l = Object.keys(z), w = this.o.ziel(), d = this.hk.d; if (!l.length) return null;
  if (w) { var t = l.filter(function (i) { return w.ip && self.stroeme[i] && self.stroeme[i].ip === w.ip; })[0] || l.filter(function (i) { return w.name && z[i].name === w.name; })[0]; if (t) return t; }
  return d.aktiv && z[d.aktiv] ? String(d.aktiv) : l[0];
};
AppleSiri.prototype.dienste = function () {
  var P = ['pr'], W = ['pr', 'pw'], R = ['pr', 'pw', 'wr'], V = ['pr', 'pw', 'ev']; function c(iid, typ, format, darf, min, max) { return { iid: iid, typ: typ, format: format, darf: darf, min: min, max: max }; }
  var l = [
    { iid: 1, typ: '3E', c: [c(2, '14', 'bool', ['pw']), c(3, '20', 'string', P), c(4, '21', 'string', P), c(5, '23', 'string', P), c(6, '30', 'string', P), c(7, '52', 'string', P)] },
    { iid: 8, typ: 'A2', c: [c(9, '37', 'string', P)] },
    { iid: 16, typ: '122', haupt: true, c: [c(17, '123', 'tlv8', P), c(18, '124', 'tlv8', R)] },
    { iid: 24, typ: '125', c: [c(25, 'E7', 'uint32', V), c(26, 'B0', 'uint8', V, 0, 1), c(27, '126', 'tlv8', ['pr', 'ev'])] }];
  if (!this.nurTasten) l.push({ iid: 32, typ: '133', mit: [48, 40], c: [c(33, '132', 'uint8', P, 0, 0)] }, { iid: 40, typ: '127', c: [c(41, '115', 'tlv8', P), c(42, '128', 'tlv8', W)] }, { iid: 48, typ: '129', c: [c(49, '130', 'tlv8', P), c(50, '131', 'tlv8', R), c(51, '37', 'string', P)] });
  return l;
};
AppleSiri.prototype.lies = function (k, iid) {
  var d = this.hk.d; switch (iid) {
    case 3: return 'siriremote'; case 4: return 'RemoteProxy'; case 5: return this.o.name; case 6: return d.id.replace(/:/g, ''); case 7: return this.o.version; case 9: return '1.1.0';
    case 17: return koennen(!this.nurTasten); case 18: return this.liste(); case 25: return d.aktiv || 0; case 26: return this.aktivVon ? 1 : 0; case 27: return ''; case 33: return 0;
    case 41: return ton(false); case 42: return ton(true); case 49: return b64([[1, tlv.encode([[1, u8(0)]])]]); case 50: return ''; case 51: return '1.0';
  }
  return null;
};
AppleSiri.prototype.liste = function () {
  var z = this.ziele(), t = []; Object.keys(z).forEach(function (i, n) {
    if (n) t.push(Buffer.from([0, 0])); var b = z[i].tasten;
    t.push(tlv.encode([[2, tlv.encode([[1, u32(+i)], [2, Buffer.from(z[i].name)], [3, u16(z[i].art)], [4, Buffer.concat(Object.keys(b).map(function (k) { return tlv.encode([[1, u8(+k)], [2, u16(b[k].typ)]].concat(b[k].name ? [[3, Buffer.from(b[k].name)]] : [])); }))]])]]));
  }); return Buffer.concat(t).toString('base64');
};
AppleSiri.prototype.schreib = function (k, iid, wert, cb) {
  var self = this; if (iid === 2) return cb(0); if (iid === 18) return this.ziel(auf(wert), cb);
  if (iid === 25) { if (wert && !this.ziele()[wert]) return cb(-70410); this.setzeAktiv(+wert || 0, k); return cb(0); }
  if (iid === 26) { if (!this.hk.d.aktiv) return cb(-70410); this.aktivVon = +wert ? k : null; this.hk.melde(26, +wert ? 1 : 0, k); this.o.log('[siri] Apple TV', +wert ? 'hoert zu' : 'hoert nicht mehr zu'); return cb(0); }
  if (iid === 42) { auf(wert); return cb(0); } // angeboten wird nur ein Format
  if (iid !== 50) return cb(-70404); var t = auf(wert); if (!t[1] || t[1][0] || !t[2] || t[2][0] || !t[3] || t[3].length !== 32) return cb(-70410);
  this.hds.bereite(k, k.geheim, t[3], function (e, port, salz) { if (e) { self.o.log('[hds]', e.message); return cb(-70402); } cb(0, b64([[1, u8(0)], [2, tlv.encode([[1, u16(port)]])], [3, salz]])); });
};
// Apple Home traegt ein, welche Apple TV diese Fernbedienung steuert: 1 Liste, 2 neu, 3 weg, 4 alle weg, 5 geaendert
AppleSiri.prototype.ziel = function (t, cb) {
  var d = this.hk.d, z = this.ziele(), art = zahl(t[1]), c = t[2] && tlv.decode(t[2]), id = c && zahl(c[1]), b = c && c[4] ? tasten(c[4]) : {}, alt = id && z[id];
  if (art === 1 || art === 4) { if (c) return cb(-70410); if (art === 4) { d.ziele = {}; this.setzeAktiv(0); } }
  else if (!id) return cb(-70410);
  else if (art === 2) { if (!c[2] || !c[3] || !alt && Object.keys(z).length >= 10) return cb(-70410); z[id] = { name: c[2].toString(), art: zahl(c[3]), tasten: b }; }
  else if (!alt) return cb(-70410);
  else if (art === 5) { if (c[2]) alt.name = c[2].toString(); if (c[3]) alt.art = zahl(c[3]); Object.keys(b).forEach(function (k) { alt.tasten[k] = b[k]; }); }
  else if (art === 3) { if (Object.keys(b).length) Object.keys(b).forEach(function (k) { delete alt.tasten[k]; }); else { delete z[id]; if (d.aktiv === id) this.setzeAktiv(+Object.keys(z)[0] || 0); } }
  else return cb(-70410);
  cb(0, this.liste()); if (art === 2 && !d.aktiv) this.setzeAktiv(id); if (art !== 1) { this.o.log('[siri] Apple TV in Apple Home zugeordnet:', Object.keys(this.ziele()).length); this.hk.sichern(); this.o.zustand(); }
};
AppleSiri.prototype.setzeAktiv = function (id, ausser) {
  var d = this.hk.d; if ((d.aktiv || 0) === id) return; d.aktiv = id; this.hk.sichern(); this.hk.melde(25, id, ausser); if (this.aktivVon) { this.aktivVon = null; this.hk.melde(26, 0); }
};
// HomeKit-Verbindung zu Ende
AppleSiri.prototype.hapZu = function (k) { if (this.aktivVon === k) { this.aktivVon = null; this.hk.melde(26, 0); } this.hds.hapZu(k); };
AppleSiri.prototype.ereignis = function (k, p, n, m) {
  if (p === 'targetControl' && n === 'whoami' && typeof m.identifier === 'number') { this.stroeme[m.identifier >>> 0] = k; this.fehltSeit = 0; this.pause = PAUSE_MS; this.naechste = 0; this.o.log('[siri] Sprachweg zum Apple TV steht'); return this.o.zustand(); }
  var l = this.lauf; if (p !== 'dataSend' || !l || l.k !== k || l.id === null || m.streamId !== l.id) return;
  if (n === 'ack' && m.endOfStream === true) { l.schluss(0); if (!this.hk.d.geprueft) { this.hk.d.geprueft = true; this.hk.sichern(); this.o.zustand(); } } else if (n === 'close') { if (!l.fertig) this.o.log('[siri] Apple TV hat beendet, Grund', m.reason); l.weg(); }
};
AppleSiri.prototype.stromZu = function (k) { var s = this.stroeme, da = false; Object.keys(s).forEach(function (i) { if (s[i] === k) { delete s[i]; da = true; } }); if (this.lauf && this.lauf.k === k) this.lauf.weg(); if (da) { this.o.log('[siri] Sprachweg getrennt'); this.o.zustand(); } };
// Der Apple TV oeffnet den Sprachweg nach einem Neustart oft erst, wenn sich die Faehigkeiten aendern. Fehlt er laenger, einmal ohne Siri anbieten und wieder mit
AppleSiri.prototype.pruefe = function () {
  var self = this, jetzt = Date.now(), z = this.zielId(); if (!this.hk.gekoppelt() || !z || this.stroeme[z] || this.nurTasten || !this.hk.s || !this.o.wach()) { if (!this.nurTasten) this.fehltSeit = 0; return; }
  if (!this.fehltSeit) { this.fehltSeit = jetzt; return; } if (jetzt - this.fehltSeit < (this.o.fehltMs || FEHLT_MS) || jetzt < this.naechste) return;
  this.nurTasten = true; this.naechste = jetzt + this.pause; this.pause = Math.min(this.pause * 2, PAUSE_MAX); this.o.log('[siri] kein Sprachweg, Faehigkeiten neu anbieten'); this.hk.geaendert();
  this.tN = setTimeout(function () { self.nurTasten = false; self.fehltSeit = 0; self.hk.geaendert(); }, this.o.nurTastenMs || NUR_TASTEN_MS);
};
AppleSiri.prototype.bereit = function () { var z = this.zielId(); return !!(z && this.stroeme[z]); };
// Ein Satz: -> { rahmen(opus, pegel), ende() } oder null, wenn der Apple TV gerade nicht zuhoert
AppleSiri.prototype.beginne = function (fehler) {
  var z = this.zielId(), k = z && this.stroeme[z]; if (!k) return null; this.setzeAktiv(+z); if (this.lauf) this.lauf.schluss(this.lauf.fertig ? 0 : 3);
  return this.lauf = new Lauf(this, k, fehler);
};
function Lauf(a, k, fehler) {
  var l = this; this.a = a; this.k = k; this.id = null; this.puffer = []; this.nr = 0; this.fertig = false; this.vorbei = false; this.seit = Date.now();
  k.frage('dataSend', 'open', { target: 'controller', type: 'audio.siri' }, function (e, m) {
    if (!e && typeof m.streamId !== 'number') e = new Error('ohne Nummer');
    if (l.vorbei) { if (!e) k.sende('dataSend', 'close', { streamId: new hds.I64(m.streamId), reason: new hds.I64(3) }); return; }
    if (e) { a.o.log('[siri] Apple TV nimmt Sprache nicht an:', e.message); l.weg(); return fehler(); }
    l.id = m.streamId; a.o.log('[siri] offen nach', Date.now() - l.seit, 'ms'); l.sende();
  });
}
Lauf.prototype.rahmen = function (d, pegel) { if (this.vorbei || this.fertig || this.puffer.length > MAX_RAHMEN) return; this.puffer.push([d, pegel]); this.sende(); };
Lauf.prototype.ende = function () { var l = this; if (this.vorbei || this.fertig) return; this.fertig = true; this.t = setTimeout(function () { l.schluss(0); }, 5000); this.sende(); }; // ohne Bestaetigung nach 5 s schliessen
Lauf.prototype.sende = function () {
  var l = this; if (this.id === null || this.vorbei || this.zu) return;
  while (this.puffer.length >= JE || this.fertig && !this.zu) {
    var p = this.puffer.splice(0, JE).map(function (r) { return { data: r[0], metadata: { rms: new hds.F32(r[1]), sequenceNumber: new hds.I64(l.nr++) } }; }); this.zu = this.fertig && !this.puffer.length;
    this.k.sende('dataSend', 'data', { packets: p, streamId: new hds.I64(this.id), endOfStream: this.zu });
  }
};
Lauf.prototype.schluss = function (grund) { if (this.vorbei) return; if (this.id !== null) this.k.sende('dataSend', 'close', { streamId: new hds.I64(this.id), reason: new hds.I64(grund) }); this.weg(); };
Lauf.prototype.weg = function () { clearTimeout(this.t); this.vorbei = true; this.puffer = []; if (this.a.lauf === this) this.a.lauf = null; };
module.exports = { AppleSiri: AppleSiri, koennen: koennen, ton: ton, tasten: tasten };
