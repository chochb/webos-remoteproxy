'use strict';
// Apple TV per PIN koppeln, bedient ueber die Einstellungsseite. Die PIN zeigt der Apple TV auf seinem Bild.
// Phasen: bereit, suche, verbinde, pin (wartet auf Eingabe), pruefe, ok, fehler
var crypto = require('crypto'), companion = require('./companion'), mdns = require('./mdns'), pinbild = require('./pinbild'), i18n = require('../i18n'), T = i18n.T, M = i18n.M;
var PIN_MS = 3 * 60000;

// o: log, emit(state), done(creds), zeigen() -> Promise (Eingang des Apple TV ins Bild), foto() -> Promise<BMP> (Bild dieses Eingangs),
//    dialog(zustand) mit 'offen' (nur PIN eintragen), 'erkannt' (auch PIN uebernehmen) oder null (schliessen), fertig(ok) nach Ende, browse, pinMs, takt (Test). Ohne foto tippt man die PIN ein.
function Koppeln(o) { this.o = o; this.browse = o.browse || mdns.browse; this.phase = 'bereit'; this.text = ''; this.name = null; this.geraete = []; this.conn = null; this.pin = null; }
Koppeln.prototype.state = function () { return { phase: this.phase, text: T(this.text), name: this.name, geraete: this.geraete.map(function (g) { return { name: g.name, host: g.host }; }) }; };
Koppeln.prototype.set = function (ph, text) { if (this.phase === 'pin' && ph !== 'pin') { this.gelesen = null; if (this.o.dialog) this.o.dialog(null); } this.phase = ph; this.text = text || ''; this.o.log('[koppeln]', ph, this.text); this.o.emit(this.state()); };
Koppeln.prototype.laeuft = function () { return ['suche', 'verbinde', 'pin', 'pruefe'].indexOf(this.phase) >= 0; };
Koppeln.prototype.suchen = function () {
  var self = this; if (this.laeuft()) throw new Error(M('l\u00e4uft schon'));
  this.name = null; this.set('suche');
  // Eine einzelne Anfrage bleibt gelegentlich ohne Antwort: bis zu dreimal
  (function versuch(n) {
    Promise.resolve().then(function () { return self.browse('_companion-link._tcp.local', 2500); }).then(function (l) {
      if (self.phase !== 'suche') return;
      self.geraete = l.filter(function (d) { return /AppleTV/i.test(d.txt.rpMd || '') && d.port && d.addresses.length; }).map(function (d) { return { name: d.name, host: d.addresses[0], port: d.port }; });
      if (self.geraete.length) return self.set('bereit');
      if (n < 3) return versuch(n + 1);
      self.set('fehler', M('Kein Apple TV im Netz gefunden'));
    }).catch(function (e) { if (self.phase === 'suche') self.set('fehler', e.message); });
  })(1);
};
// Nur Geraete aus der letzten Suche
Koppeln.prototype.start = function (name) {
  var self = this, d = this.geraete.filter(function (g) { return g.name === name; })[0];
  if (this.laeuft()) throw new Error(M('l\u00e4uft schon'));
  if (!d) throw new Error(M('Ger\u00e4t unbekannt, bitte neu suchen'));
  var c = this.conn = new companion.Connection(d.host, d.port), t = null;
  this.name = d.name; this.set('verbinde');
  function ende(ph, text) { if (self.conn !== c) return; if (self.o.fertig) self.o.fertig(ph === 'ok'); self.conn = null; self.pin = null; clearTimeout(t); c.close(); self.set(ph, text); }
  this.ende = ende;
  t = setTimeout(function () { ende('fehler', M('Zeit abgelaufen')); }, this.o.pinMs || PIN_MS);
  c.on('error', function (e) { ende('fehler', e.message); });
  c.on('close', function () { ende('fehler', M('Der Apple TV hat die Verbindung beendet')); });
  Promise.resolve(this.o.zeigen && this.o.zeigen()).catch(function () {}).then(function () { if (self.conn !== c) throw new Error('abgebrochen'); return c.connect(); }).then(function () {
    return companion.pairSetup(c, function () { return new Promise(function (ok) { if (self.conn !== c) return; self.pin = ok; self.set('pin'); if (self.o.dialog) self.o.dialog('offen'); self.lesen(c); }); }, 'RemoteProxy');
  }).then(function (k) {
    if (self.conn !== c) return;
    if (!k.m6_signature_ok) return ende('fehler', M('Signatur des Apple TV ung\u00fcltig'));
    k.host = d.host; k.port = d.port; k.device_name = d.name; k.created = new Date().toISOString();
    k.rp_id = crypto.randomBytes(6).toString('hex'); k.pub_id = crypto.randomBytes(6).toString('hex').toUpperCase().match(/../g).join(':');
    try { self.o.done(k); } catch (e) { return ende('fehler', T('Speichern: {0}', e.message)); }
    ende('ok');
  }).catch(function (e) { ende('fehler', /Fehler 2\b/.test(e.message) ? M('PIN falsch') : /Fehler 3\b/.test(e.message) ? M('Der Apple TV nimmt nach mehreren Versuchen kurz nichts an, bitte eine Minute warten') : e.message); });
};
// PIN vom Bild lesen, bis zwei Aufnahmen hintereinander dasselbe ergeben. Uebernommen wird sie erst per Knopf (uebernehmen).
// Ohne Dialog gilt sie sofort. Nach 12 Versuchen kommt der Hinweis zum Eintippen, gelesen wird weiter, solange die PIN gefragt ist.
Koppeln.prototype.lesen = function (c) {
  var self = this, takt = this.o.takt || 600, alt = null; if (!this.o.foto) return;
  function offen() { return self.conn === c && self.phase === 'pin'; }
  (function versuch(n) {
    setTimeout(function () {
      if (!offen()) return;
      self.o.foto().then(function (b) { var l = pinbild.lese(b); if (!l && (n === 3 || n === 10)) self.o.log('[koppeln] Bildmasse', pinbild.masse(b)); return l; }).catch(function (e) { self.o.log('[koppeln] Bild:', e.message); return null; }).then(function (r) {
        if (!offen()) return;
        if (r && r.pin === alt) { self.o.log('[koppeln] PIN vom Bild gelesen'); if (!self.o.dialog) return self.eingabe(r.pin); self.gelesen = r.pin; self.set('pin'); return self.o.dialog('erkannt'); }
        alt = r && r.pin;
        if (n === 12) self.set('pin', M('PIN auf dem Bild nicht erkannt, bitte eintippen'));
        if (n < 60) versuch(n + 1);
      });
    }, takt);
  })(1);
};
Koppeln.prototype.uebernehmen = function () { if (this.phase === 'pin' && this.gelesen) this.eingabe(this.gelesen); };
Koppeln.prototype.eingabe = function (pin) {
  if (this.phase !== 'pin' || !this.pin) throw new Error(M('Zurzeit wird keine PIN erwartet'));
  pin = String(pin).replace(/\s/g, ''); if (!/^\d{4,8}$/.test(pin)) throw new Error(M('Die PIN besteht nur aus Ziffern'));
  var ok = this.pin; this.pin = null; this.set('pruefe'); ok(pin);
};
Koppeln.prototype.abbrechen = function () {
  if (this.conn) return this.ende('bereit'); if (this.phase !== 'bereit') this.set('bereit');
};
// Nach dem Loesen der Verbindung: letztes Ergebnis nicht weiter anzeigen
Koppeln.prototype.vergiss = function () { if (this.laeuft()) throw new Error(M('l\u00e4uft schon')); this.name = null; this.geraete = []; this.set('bereit'); };
module.exports = { Koppeln: Koppeln };
