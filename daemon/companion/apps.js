'use strict';
// Apps auf dem Apple TV: Liste merken (atv-apps.json) und einzelne Apps starten.
// Gelesen wird die Liste nach jedem Verbinden. Ist der Apple TV beim Start nicht im Bild, schaltet der LG erst dorthin,
// dadurch entsteht die Verbindung, und der Start folgt.
var fs = require('fs');
var ID = /^[A-Za-z0-9][\w.-]{0,150}$/, MAX = 300, NAME_MAX = 60, FRIST_MS = 20000;

// Antwort des Apple TV { Kennung: Name } geprueft und nach Namen sortiert
function pruefe(o) {
  if (!o || typeof o !== 'object') return [];
  return Object.keys(o).filter(function (id) { return ID.test(id) && typeof o[id] === 'string' && o[id].trim(); }).slice(0, MAX)
    .map(function (id) { return { id: id, title: o[id].replace(/[\x00-\x1f]/g, ' ').trim().slice(0, NAME_MAX) }; })
    .sort(function (a, b) { var x = a.title.toLowerCase(), y = b.title.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
}
// o: file, log, link() -> Link oder null, imBild() -> bool, zeige(): auf den Eingang schalten, bereit() -> null oder Grund, geaendert(), frist (Test)
function Apps(o) {
  this.o = o; this.liste = []; this.wartet = null;
  try {
    var m = {}; JSON.parse(fs.readFileSync(o.file, 'utf8')).forEach(function (a) { m[a.id] = a.title; }); this.liste = pruefe(m);
  } catch (e) { if (e.code !== 'ENOENT') o.log('[atv-apps] Liste nicht lesbar'); }
}
Apps.prototype.name = function (id) { var a = this.liste.filter(function (x) { return x.id === id; })[0]; return a ? a.title : id; };
Apps.prototype.setze = function (antwort) {
  var l = pruefe(antwort); if (!l.length || JSON.stringify(l) === JSON.stringify(this.liste)) return;
  this.liste = l; this.o.log('[atv-apps]', l.length, 'Apps gelesen');
  try { fs.writeFileSync(this.o.file + '.neu', JSON.stringify(l)); fs.renameSync(this.o.file + '.neu', this.o.file); } catch (e) { this.o.log('[atv-apps]', e.message); }
  this.o.geaendert();
};
// Anderer oder kein Apple TV mehr
Apps.prototype.leer = function () {
  this.ende('Verbindung geloest'); this.liste = [];
  try { fs.unlinkSync(this.o.file); } catch (e) { if (e.code !== 'ENOENT') this.o.log('[atv-apps]', e.message); }
};
// Nach jedem Verbinden: zuerst der wartende Start, dann die Liste
Apps.prototype.verbunden = function (link) {
  var self = this, w = this.wartet; if (w) this.los(link, w);
  link.apps().then(function (l) { if (self.o.link() === link) self.setze(l); }).catch(function (e) { self.o.log('[atv-apps] Liste:', e.message); });
};
Apps.prototype.ende = function (fehler) { var w = this.wartet; this.wartet = null; if (w) { clearTimeout(w.uhr); w.cb(fehler); } };
Apps.prototype.los = function (link, w) {
  if (this.wartet === w) this.wartet = null; clearTimeout(w.uhr);
  link.starte(w.id).then(function () { w.cb(null); }, function (e) { w.cb(e.message); });
};
// cb(Fehlertext oder null). Ein neuer Start ersetzt einen wartenden
Apps.prototype.start = function (id, cb) {
  var self = this, link = this.o.link(), grund = ID.test(id) ? this.o.bereit() : 'Kennung ungueltig', w = { id: id, cb: cb };
  if (grund) return cb(grund);
  this.ende('ersetzt');
  if (!this.o.imBild()) this.o.zeige();
  if (link.ready) return this.los(link, w);
  link.sofort(); this.wartet = w; w.uhr = setTimeout(function () { if (self.wartet === w) self.ende('keine Verbindung zum Apple TV'); }, this.o.frist || FRIST_MS);
};
module.exports = { Apps: Apps, pruefe: pruefe };
