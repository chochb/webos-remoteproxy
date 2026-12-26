'use strict';
// Sprache: Siri-Taste halten und sprechen. Zwei Wege, gewaehlt beim Druecken: Original-Siri auf dem Apple TV (applesiri.js) oder Home Assistant.
// Fuer Home Assistant ist der Daemon ein ESPHome-Geraet mit Sprachassistent, siehe esphome.js
// (Integration ESPHome, Adresse des TV, Port 6053). Antwort als Hinweis am LG, gesprochen wird nichts.
// Ablauf: Druck -> puffern; nach HALTEN_MS Start und der Puffer; dann laufend Ton; Loslassen -> Ende.
// Einschalten: in der App "Home Assistant" -> Verbinden. Gemerkt wird das in sprache.json, siehe esphome.js. Weder Ton noch Text landen im Log oder in einer Datei.
// Diktat: Ist beim Halten ein Textfeld offen (o.feld), geht der Satz als Text dorthin statt als Befehl an Home Assistant. Dafuer fragt Home Assistant selbst "nach"
// (assist_satellite.ask_question): Nur dieser Lauf endet nach der Spracherkennung. Ein gewoehnlicher wuerde "Licht aus" ausfuehren. Gesendet wird deshalb erst, wenn genau unsere Frage da ist.
// Paket der Remote (0xFA): [2..3] Zaehler LE, [4] Laenge, ab [5] Opus, 20 ms mono. Der Dekoder (opus/) ist opusscript, MIT.
var esphome = require('./esphome'), T = esphome.T, TX = require('./i18n').T;
var RATE = 16000, HALTEN_MS = 600, DOPPEL_MS = 300, MAX_MS = 30000, PUFFER = 60, FRAGE_MS = 4000, TEXT_MS = 20000, MAX_TEXT = 1000; // HALTEN/DOPPEL wie in lgkeys.js

// -> Opus-Daten oder null (leeres Paket, Laenge passt nicht)
function paket(b) { var n = b.length > 5 ? b[4] : 0; return n && 5 + n <= b.length ? b.slice(5, 5 + n) : null; }

// Schwarze Remote A1513: Speex Breitband statt Opus, 80 Byte: 70 Byte Rahmen, [70..71] Laenge, [72..75] ?, [76..79] Zeit in s (float LE, 0,02 je Rahmen)
// -> { speex, daten, nr } oder null
function zerlege(b) {
  if (b.length === 80 && b.readUInt16LE(70) === 70) return { speex: true, daten: b.slice(0, 70), nr: Math.round(b.readFloatLE(76) * 50) & 0xffff };
  var o = paket(b); return o && { speex: false, daten: o, nr: b.readUInt16LE(2) };
}

// Satz fuers Textfeld: einzeilig, ohne den Punkt, den die Spracherkennung ans Ende setzt (stoert in Suchfeldern)
function satz(t) { t = String(t || '').replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, MAX_TEXT); return /^[^.]*\.$/.test(t) ? t.slice(0, -1) : t; }
// Unser Satellit in Home Assistant, gefunden ueber die Adresse, die esphome.js meldet
function satellit(mac) { return "{% for s in states.assist_satellite if '" + mac.toLowerCase() + "' in (device_attr(s.entity_id, 'connections') | string | lower) %}{% if loop.first %}{{ s.entity_id }}{% endif %}{% endfor %}"; }

// feld(cb, addr): cb(null) oder cb({ geheim, bild (Anzeige moeglich), schreib(text)->Promise }), bild: Sprechbild oder null, stimme()->bool
// o: log, hinweis(text), an()->bool, weg(doppelt, addr)->'apple', 'ha' oder null, apple()->AppleSiri, kodierer()->{ encode(pcm, n) }, neuKodieren()->bool, dekoder(speex)->{ decode(Buffer)->Buffer }, zustand(); der Rest wie in esphome.js
function Sprache(o) {
  var self = this; this.o = o; this.jetzt = null; this.los = {}; this.druck = {}; this.dek = null; this.dekS = null; this.kod = null; this.gezeigt = true; this.dik = null; this.leer = 0;
  this.geraet = new esphome.Geraet(Object.assign({}, o, { ereignis: function (art, a, b, c) { self.von(art, a, b, c); } }));
}
// Ereignisse von Home Assistant. Lauf: 0 Fehler, 1 Beginn, 6 Antwort steht fest, 7 Antwort wird gesprochen, 8 Ton liegt bereit
Sprache.prototype.von = function (art, a, b, c) {
  var o = this.o, self = this, d = this.dik;
  if (art === 'verbunden') return o.log('[sprache] Home Assistant verbunden');
  if (art === 'zustand') { this.vorab(); return o.zustand(); }
  if (art === 'staende') { if (o.staende) o.staende(); return; }
  if (art === 'wert') { if (o.wert) o.wert(a, b); return; }
  if (art === 'getrennt') { if (o.wertWeg) o.wertWeg(); o.log('[sprache] Home Assistant getrennt'); if (d) this.diktatEnde(d, TX('Home Assistant ist nicht verbunden')); if (this.jetzt && this.jetzt.an && !this.jetzt.apple) this.ende(); return; }
  if (art === 'ansage' && c && c.indexOf(ADRESSE) === 0) { if (d && !d.offen && c === ADRESSE + d.token) this.diktatLos(d);
    // Zu spaet: Home Assistant wartet jetzt auf eine Antwort und nimmt sonst den naechsten Befehl dafuer. Mit einem leeren Lauf ist die Frage erledigt
    else if (!(this.jetzt && this.jetzt.an)) { this.leer = Date.now(); this.geraet.sende(T.start, [[1, true]]); this.geraet.sende(T.ton, [[2, true]]); } return; }
  if (art === 'ansage') { if (a) o.hinweis(a + (b ? ' ' + TX('(Siri halten zum Antworten)') : '')); return; }
  if (d && d.offen) { // nur Text, nie ein Befehl
    if (a === 4) this.diktatText(d, b.text); else if (a === 0) this.diktatEnde(d, /^stt-no-text/.test(b.code || '') ? TX('Nichts verstanden') : 'Home Assistant: ' + (b.message || TX('Fehler'))); else if (a === 2) this.diktatEnde(d, TX('Nichts verstanden')); return;
  }
  if (this.leer) { if (Date.now() - this.leer > 15000 || a === 2) this.leer = 0; return; }
  if (a === 4) { if (b.text) this.bild('du', b.text); return; }
  if (a === 2) { if (this.gezeigt === false) { this.gezeigt = true; if (o.bild) o.bild.zu(); } return; }
  if (a === 1) this.gezeigt = false;
  else if (a === 6 || a === 7) { var t = a === 6 ? b.speech : b.text; if (t && !this.gezeigt) { this.gezeigt = true; this.zeig('antwort', t); } if (a === 7 && this.laut()) o.bild.tonVorab(); }
  else if (a === 8) { var ok = function () { self.geraet.sende(T.fertig, [[1, true]]); }; if (this.laut() && b.url) o.bild.sprich(b.url, ok); else ok(); } // sonst haelt Home Assistant das Geraet fuer sprechend
  else if (a === 0) {
    o.log('[sprache] Fehler von Home Assistant:', b.code || '');
    this.gezeigt = true; this.zeig('fehler', /^stt-no-text/.test(b.code || '') ? TX('Nichts verstanden') : 'Home Assistant: ' + (b.message || TX('Fehler')));
  }
};
var ADRESSE = 'http://siriremote.invalid/diktat/';
Sprache.prototype.bild = function (art, text, wer) { return !!this.o.bild && this.o.bild.sag(art, text, wer); };
Sprache.prototype.zeig = function (art, text) { if (!this.bild(art, text)) this.o.hinweis(text); };
Sprache.prototype.laut = function () { return !!this.o.bild && !!this.o.stimme && this.o.stimme(); };
// ---- Diktat. d: { token, feld, offen: Home Assistant hoert zu, los: Taste schon losgelassen, puffer }
Sprache.prototype.diktat = function (feld) {
  var self = this, d = this.dik = { token: require('crypto').randomBytes(8).toString('hex'), feld: feld, offen: false, los: false, puffer: [] };
  d.uhr = setTimeout(function () { self.o.log('[sprache] Fehler: Home Assistant fragt nicht nach dem Diktat'); self.diktatEnde(d, TX('Home Assistant nimmt das Diktat nicht an')); }, this.o.frageMs || FRAGE_MS);
  // Die Antwort kommt schon als Ereignis, hier zaehlt nur ein Fehler. Der Text soll nicht noch einmal ueber die Leitung
  // preannounce als Vorlage: Direkte Werte kommen als Text an, Home Assistant verlangt hier aber einen Wahrheitswert
  var ok = this.geraet.ruf('assist_satellite.ask_question', { question_media_id: ADRESSE + d.token }, function (gut, text) {
    if (gut || self.dik !== d || d.offen) return; self.o.log('[sprache] Fehler beim Diktat:', text); self.diktatEnde(d, TX('Home Assistant nimmt das Diktat nicht an'));
  }, '{{ 1 }}', { vorlagen: { entity_id: satellit(this.o.mac), preannounce: '{{ false }}' }, ms: MAX_MS + TEXT_MS });
  if (!ok) this.diktatEnde(d, TX('Home Assistant nimmt das Diktat nicht an')); return d;
};
Sprache.prototype.diktatLos = function (d) {
  var self = this; clearTimeout(d.uhr); d.offen = true; this.geraet.sende(T.start, [[1, true]]);
  d.puffer.forEach(function (p) { self.geraet.sende(T.ton, [[1, p]]); }); d.puffer = []; if (d.los) this.diktatStop(d);
};
Sprache.prototype.diktatStop = function (d) {
  var self = this; d.los = true; if (!d.offen) return; this.geraet.sende(T.ton, [[2, true]]); clearTimeout(d.uhr);
  d.uhr = setTimeout(function () { self.diktatEnde(d, TX('Nichts verstanden')); }, this.o.textMs || TEXT_MS);
};
Sprache.prototype.diktatText = function (d, t) {
  var self = this; t = satz(t); if (!t) return this.diktatEnde(d, TX('Nichts verstanden')); this.diktatEnde(d);
  d.feld.schreib(t).then(function () { if (d.feld.bild) self.bild('antwort', t, TX('Eingef\u00fcgt')); }, function (e) { self.o.log('[sprache] Fehler beim Schreiben ins Textfeld:', e.message); self.zeig('fehler', TX('Das Textfeld nimmt den Text nicht an')); });
};
Sprache.prototype.diktatEnde = function (d, grund) {
  if (this.dik !== d) return; this.dik = null; clearTimeout(d.uhr); d.puffer = []; var j = this.jetzt; if (j && j.dik === d) { clearTimeout(j.t); this.jetzt = null; } if (grund) this.zeig('fehler', grund);
};
// Taste Siri. Kurz und doppelt gehoeren den Shortcuts und Favoriten. Halten und doppelklicken und halten koennen Verschiedenes starten
Sprache.prototype.taste = function (addr, down) {
  var self = this, j = this.jetzt;
  if (!down) { // nur ein kurzer erster Druck zaehlt als Anfang eines Doppelklicks
    var d = this.druck[addr]; delete this.druck[addr]; this.los[addr] = d && !d.doppelt && Date.now() - d.t < HALTEN_MS ? Date.now() : 0;
    if (j && j.addr === addr) this.ende(); return;
  }
  var doppelt = Date.now() - (this.los[addr] || 0) < DOPPEL_MS; this.druck[addr] = { t: Date.now(), doppelt: doppelt };
  var weg = this.o.weg ? this.o.weg(doppelt, addr) : doppelt ? null : 'ha', apple = weg === 'apple', feld = !doppelt && this.o.feld && this.geraet.kunde; if (!feld && (!weg || !apple && !this.geraet.ha) || j || this.dik || !this.o.an()) return;
  j = this.jetzt = { addr: addr, apple: apple, lauf: null, an: false, puffer: [], feld: null, dik: null, weg: weg, n: 0, fehler: 0, luecken: 0, nr: null };
  if (feld) this.o.feld(function (f) { if (self.jetzt === j) j.feld = f; }, addr); // Antwort kommt vor dem Ende von HALTEN_MS, sonst gilt der gewohnte Weg
  j.t = setTimeout(function () { self.start(); }, HALTEN_MS);
};
Sprache.prototype.start = function () {
  var self = this, j = this.jetzt;
  if (j.feld && j.feld.geheim) { this.o.hinweis(TX('In Passwortfelder wird nicht diktiert')); this.jetzt = null; return; }
  if (j.feld) j.apple = false; else if (!j.weg || !j.apple && !this.geraet.ha) { this.jetzt = null; return; }
  if (j.apple) { j.lauf = this.o.apple().beginne(function () { self.o.hinweis(TX('Siri auf dem Apple TV antwortet nicht')); }); if (!j.lauf) { this.o.hinweis(TX('Siri auf dem Apple TV ist noch nicht bereit')); this.jetzt = null; return; } }
  else if (!this.geraet.kunde) { this.o.hinweis(TX('Home Assistant ist nicht verbunden')); this.jetzt = null; return; }
  j.an = true; j.t = setTimeout(function () { self.o.log('[sprache] nach', MAX_MS / 1000, 's beendet'); self.ende(); }, MAX_MS);
  if (!j.apple) { if (this.o.bild) this.o.bild.zu(); if (!(this.o.bild && (!j.feld || j.feld.bild) && this.o.bild.auf())) this.o.hinweis(TX('Ich h\u00f6re zu \u2026')); if (j.feld) { j.dik = this.diktat(j.feld); if (this.dik !== j.dik) return; } else this.geraet.sende(T.start, [[1, true]]); } // Siri zeigt der Apple TV selbst
  var p = j.puffer; j.puffer = []; p.forEach(function (x) { self.ton(x); });
};
// Ton der Remote; der Filter liefert ihn nur bei gehaltener Siri-Taste
Sprache.prototype.audio = function (addr, b) {
  var j = this.jetzt, o; if (!j || j.addr !== addr || !(o = zerlege(b))) return;
  var nr = o.nr; if (j.nr !== null && nr !== (j.nr + 1 & 0xffff)) j.luecken++; j.nr = nr; j.n++;
  if (j.an) this.ton(o); else if (j.puffer.length < PUFFER) j.puffer.push(o);
};
Sprache.prototype.ton = function (o) {
  var pcm;
  try { var d = o.speex ? 'dekS' : 'dek'; if (!this[d]) this[d] = this.o.dekoder(o.speex); pcm = this[d].decode(o.daten); } catch (e) { if (!this.jetzt.fehler++) this.o.log('[sprache] Dekoder:', e.message); return; }
  var l = this.jetzt && this.jetzt.lauf, k = this.jetzt && this.jetzt.dik; if (!l && this.o.bild) this.o.bild.pegel(pegel(pcm));
  if (k && !k.offen) { k.puffer.push(Buffer.from(pcm)); return; } // Home Assistant fragt gleich nach, bis dahin aufheben (hoechstens FRAGE_MS lang)
  if (!l) return this.geraet.sende(T.ton, [[1, pcm]]);
  // Opus der Remote passt so, wie es ist. Nur Speex (1. Generation) wird neu kodiert
  try { if (o.speex || this.o.neuKodieren && this.o.neuKodieren()) { if (!this.kod) this.kod = this.o.kodierer(); l.rahmen(this.kod.encode(pcm, pcm.length / 2), pegel(pcm)); } else l.rahmen(Buffer.from(o.daten), pegel(pcm)); } catch (e) { if (!this.jetzt.fehler++) this.o.log('[sprache] Kodierer:', e.message); }
};
// Lautstaerke eines Rahmens, 0 bis 1
function pegel(b) { for (var i = 0, s = 0, v; i + 1 < b.length; i += 2) { v = b.readInt16LE(i); s += v * v; } return b.length ? Math.sqrt(s * 2 / b.length) / 32768 : 0; }
Sprache.prototype.ende = function () {
  var j = this.jetzt; if (!j) return; clearTimeout(j.t); this.jetzt = null; if (!j.an) return;
  if (j.lauf) j.lauf.ende(); else { this.bild('denkt'); if (j.dik) this.diktatStop(j.dik); else this.geraet.sende(T.ton, [[2, true]]); }
  this.o.log('[sprache]', j.n, 'Pakete,', j.luecken, 'L\u00fccken,', j.fehler, 'Fehler');
  if (!j.n) { if (j.dik) { if (j.dik.offen) this.leer = Date.now(); this.diktatEnde(j.dik); } this.zeig('fehler', TX('Kein Ton von der Remote')); }
};
// Dekoder vorab laden, damit der erste Satz nicht wartet
Sprache.prototype.vorab = function () { if (this.geraet && (this.geraet.ha || this.o.apple && this.o.apple().hk.gekoppelt()) && !this.dek) try { this.dek = this.o.dekoder(); } catch (e) { this.o.log('[sprache] Dekoder:', e.message); } };
Sprache.prototype.zu = function () { this.ende(); this.geraet.zu(); };

// WASM braucht ein neueres node als das der LGs mit webOS 5 (8.12); dort dieselbe Fassung als asm.js
function dekoder(speex) { if (speex) return new (require('./speex'))(); var O = require('./opus'); try { return new O(RATE, 1); } catch (e) { return new O(RATE, 1, undefined, { wasm: false }); } }
function kodierer() { var O = require('./opus'), k; try { k = new O(RATE, 1, O.Application.VOIP); } catch (e) { k = new O(RATE, 1, O.Application.VOIP, { wasm: false }); } k.setBitrate(24000); return k; }
module.exports = { Sprache: Sprache, kodierer: kodierer, paket: paket, zerlege: zerlege, satz: satz, satellit: satellit, ADRESSE: ADRESSE, dekoder: dekoder, RATE: RATE };
