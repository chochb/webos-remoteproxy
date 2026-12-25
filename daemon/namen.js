'use strict';
// Eigene Namen der Siri Remotes (namen.json neben dem Daemon). Ohne eigenen Namen gilt die Vorgabe je Modell aus akku.js.
// Eigene Datei: "Auf Vorgaben zuruecksetzen" laesst die Namen stehen, Entkoppeln loescht den der Remote.
var fs = require('fs'), akku = require('./akku'), i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var MAX = 24, ADR = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/;
var VORSCHLAG = [M('Wohnzimmer'), M('Schlafzimmer'), M('K\u00fcche'), M('Kinderzimmer'), M('G\u00e4ste')];

// o: file, log, addrs() bekannte Adressen, gen1() Adressen der 1. Gen als Objekt
function Namen(o) {
  this.o = o; this.d = {}; var self = this;
  try { var d = JSON.parse(fs.readFileSync(o.file, 'utf8')); Object.keys(d).forEach(function (a) { var n = sauber(d[a]); if (ADR.test(a) && n) self.d[a] = n.slice(0, MAX); }); } catch (e) { if (e.code !== 'ENOENT') o.log('[namen]', e.message); }
}
function sauber(s) { return typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\ufeff\s]+/g, ' ').trim() : ''; }
// Die Endung der Adresse braucht nur, wer sich die Vorgabe mit einer anderen unbenannten Remote teilt
Namen.prototype.vorgabe = function (a) { var self = this; return akku.name(a, this.o.addrs().filter(function (x) { return x === a || !self.d[x]; }), this.o.gen1()); };
Namen.prototype.name = function (a) { return this.d[a] || this.vorgabe(a); };
// Fuer Meldungen ausserhalb der App, dort ist sonst unklar, was gemeint ist
Namen.prototype.lang = function (a) { var n = this.name(a); return /remote|fernbedienung/i.test(n) ? n : T('Siri Remote \u201e{0}\u201c', n); };
// Leerer Name: zurueck zur Vorgabe
Namen.prototype.setze = function (a, name) {
  var self = this, n = sauber(name);
  if (typeof name !== 'string') throw new Error(M('Name fehlt'));
  if (this.o.addrs().indexOf(a) < 0) throw new Error(M('Diese Remote ist nicht gekoppelt'));
  if (n.length > MAX) throw new Error(T('H\u00f6chstens {0} Zeichen', MAX));
  if (n && this.o.addrs().some(function (x) { return x !== a && self.name(x).toLowerCase() === n.toLowerCase(); })) throw new Error(M('Den Namen hat schon eine andere Remote'));
  var d = Object.assign({}, this.d); if (n && n !== this.vorgabe(a)) d[a] = n; else delete d[a];
  this.schreibe(d); this.d = d; this.o.log('[namen]', a.slice(-5), n || 'Vorgabe');
};
Namen.prototype.vergiss = function (a) { if (!this.d[a]) return; delete this.d[a]; try { this.schreibe(this.d); } catch (e) { this.o.log('[namen]', e.message); } };
Namen.prototype.schreibe = function (d) { fs.writeFileSync(this.o.file + '.neu', JSON.stringify(d)); fs.renameSync(this.o.file + '.neu', this.o.file); };
module.exports = { Namen: Namen, MAX: MAX, VORSCHLAG: VORSCHLAG };
