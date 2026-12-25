'use strict';
// Option "Nachts einschaltbar". LG haelt den Fernseher mit Always-on nach dem Ausschalten in Active Standby, schaltet ihn aber in einer
// taeglichen Pause (Vorgabe 1 bis 6 Uhr) ganz ab. Dann erreicht ihn keine Siri Remote. Mit der Option antwortet der Schlafdienst
// (schlaf/service.js) in dieser Zeit "noch gebraucht". LGs Einstellungen bleiben unveraendert. Belege in docs/notizen.md, 0.33.0.
var fs = require('fs');
var DATEI = '/tmp/siriremote-nacht';
var KEYS = ['alwaysOn', 'alwaysOnDisableStartHour', 'alwaysOnDisableStartMinute', 'alwaysOnDisableEndHour', 'alwaysOnDisableEndMinute'];

// o: log, an() -> Option gewaehlt, passt() -> dieser Weg gilt auf diesem LG, datei (Test)
function Nacht(o) { this.o = o; this.datei = o.datei || DATEI; this.zeit = null; this.war = undefined; }
// Antwort von settingsservice (Kategorie general); bei Aenderungen kommen nur die geaenderten Werte
Nacht.prototype.lg = function (s) {
  var w = this.werte = this.werte || {}; KEYS.forEach(function (k) { if (s && s[k] !== undefined) w[k] = String(s[k]); });
  function min(h, m) { h = parseInt(w[h], 10); m = parseInt(w[m], 10); return h >= 0 && h <= 24 && m >= 0 && m < 60 ? (h * 60 + m) % 1440 : null; }
  var v = min(KEYS[1], KEYS[2]), b = min(KEYS[3], KEYS[4]);
  this.zeit = w.alwaysOn === 'on' && v !== null && b !== null ? { von: v, bis: b } : null; this.setze();
};
Nacht.prototype.moeglich = function () { return !!(this.zeit && this.o.passt()); };
Nacht.prototype.setze = function () {
  var t = this.moeglich() && this.o.an() ? this.zeit.von + ' ' + this.zeit.bis : '';
  try { if (t) fs.writeFileSync(this.datei, t); else if (fs.existsSync(this.datei)) fs.unlinkSync(this.datei); } catch (e) { return this.o.log('[nacht]', e.message); }
  if (t !== this.war && (t || this.war)) this.o.log('[nacht]', t ? 'bleibt in der Pause an, Minuten ' + t : 'aus, LG schaltet in der Pause ab');
  this.war = t;
};
// Fuer die Oberflaeche; null = hier nicht moeglich
Nacht.prototype.stand = function () { return this.moeglich() ? this.zeit : null; };
module.exports = { Nacht: Nacht, KEYS: KEYS };
