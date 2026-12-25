'use strict';
// Gesperrte Siri Remotes (gesperrt.json neben dem Daemon): bleiben am LG gekoppelt, er nimmt sie aber nicht an und laesst sich nicht
// von ihnen wecken. Das Aussperren am Chip macht woble.js, ihre Tasten verwirft server.js.
var M = require('./i18n').M, fs = require('fs'), ADR = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/;
// o: file, log, addrs() bekannte Adressen
function Sperren(o) {
  this.o = o; this.l = [];
  try { var d = JSON.parse(fs.readFileSync(o.file, 'utf8')); if (Array.isArray(d)) this.l = d.filter(function (a, i) { return ADR.test(a) && d.indexOf(a) === i; }); } catch (e) { if (e.code !== 'ENOENT') o.log('[sperren]', e.message); }
}
Sperren.prototype.ist = function (a) { return this.l.indexOf(a) >= 0; };
// Waere nach dem Sperren von a keine Siri Remote mehr frei?
Sperren.prototype.letzte = function (a) { var self = this; return !this.o.addrs().some(function (x) { return x !== a && !self.ist(x); }); };
// true = geaendert. Wirft, wenn die Adresse unbekannt ist oder sich nicht speichern laesst
Sperren.prototype.setze = function (a, an) {
  if (typeof an !== 'boolean') throw new Error(M('Angabe fehlt'));
  if (this.o.addrs().indexOf(a) < 0) throw new Error(M('Diese Remote ist nicht gekoppelt'));
  if (this.ist(a) === an) return false;
  this.schreibe(an ? this.l.concat(a) : this.l.filter(function (x) { return x !== a; }));
  this.o.log('[sperren]', a.slice(-5), an ? 'gesperrt' : 'freigegeben'); return true;
};
Sperren.prototype.vergiss = function (a) { if (this.ist(a)) try { this.schreibe(this.l.filter(function (x) { return x !== a; })); } catch (e) { this.o.log('[sperren]', e.message); } };
Sperren.prototype.schreibe = function (l) { fs.writeFileSync(this.o.file + '.neu', JSON.stringify(l)); fs.renameSync(this.o.file + '.neu', this.o.file); this.l = l; };
module.exports = { Sperren: Sperren };
