'use strict';
// Tasten je HDMI-Anschluss belegen, mit CEC-Funktionen des Geraets oder Aktionen am LG.
// Ob ein Geraet eine Funktion kennt, sagt CEC vorher nicht zuverlaessig. Lehnt es eine ab (Feature Abort), merkt sich das Merker fuer App und Hinweis.
var fs = require('fs'), M = require('./i18n').M, lgkeys = require('./lgkeys');
// CEC User Control Codes. Nur diese nimmt auch cechalten an: nichts, was ein Geraet ein- oder ausschaltet oder die Lautstaerke aendert
var LISTE = [['CEC:HOME', M('Hauptmenü'), 0x09], ['CEC:SETUP', M('Einstellungen'), 0x0a], ['CEC:CONTENTS', M('Inhalte'), 0x0b], ['CEC:FAVORITES', M('Favoriten'), 0x0c],
  ['CEC:TOPMENU', M('Disc-Menü'), 0x10], ['CEC:OPTIONS', M('Optionen'), 0x11], ['CEC:INFO', M('Info'), 0x35], ['CEC:GUIDE', M('Programmführer'), 0x53],
  ['CEC:INPUT', M('Eingang wählen'), 0x34], ['CEC:SOUND', M('Tonspur'), 0x33], ['CEC:SUBTITLE', M('Untertitel'), 0x51], ['CEC:STOP', M('Stopp'), 0x45]];
// Je HDMI-Anschluss belegbare Tasten. Fest bleiben Pfeile, OK kurz, Zurueck kurz, Lautstaerke (sonst sperrt man sich aus), Siri (immer am LG) und Ein/Aus (immer der LG).
// Am Apple TV nur, was er nicht selbst auswertet.
var TASTEN = ['TV.short', 'TV.double', 'TV.long', 'Back.long', 'Select.long', 'PlayPause.short', 'PlayPause.double', 'PlayPause.long', 'Mute.short', 'Mute.double', 'Mute.long'];
var AM_APPLETV = ['PlayPause.double', 'PlayPause.long', 'Mute.short', 'Mute.double', 'Mute.long'];
function eintrag(id) { return LISTE.filter(function (x) { return x[0] === id; })[0]; }
function code(id) { var e = eintrag(id); return e ? e[2] : null; }

// Tasten mit eigener Belegung an diesem Anschluss. Gleiche Schnittstelle wie atvkeys.Eigen, der Router fragt gilt() zuerst.
// Was an einer Taste nicht belegt ist, bleibt wie ohne: TV kurz = Hauptmenue des Geraets, OK, Zurueck und Play/Pause gehen hin, Stumm und Play/Pause lang und
// doppelt wie allgemein belegt.
// o: port() -> gesteuerter Anschluss oder 0, apple(port) -> dort haengt der Apple TV, belegung(port) -> { 'TV.short': Aktion, ... },
// allgemein(ev) -> Tasten dieser Remote, home() -> bisherige Home-Taste, sende(id, port) -> CEC-Funktion ans Geraet, dort(name, down) -> Taste unveraendert ans Geraet, lg(aktion, adresse)
var KURZ = 'DORT_KURZ:', LANG = 'DORT_LANG:';
function Geraet(o) {
  var self = this; this.o = o; this.p = 0; this.haelt = {};
  this.m = new lgkeys.Mapper({ mapFor: function (ev) { var r = {}; r[ev.name] = self.tasten(ev); return r; } });
  this.m.out = function (id, addr) {
    var kurz = id.indexOf(KURZ) === 0, lang = id.indexOf(LANG) === 0, n = id.slice(KURZ.length);
    if (!kurz && !lang && code(id) === null) return o.lg(id, addr);
    if (o.port() !== self.p) return; // inzwischen ist etwas anderes im Bild
    if (kurz) { o.dort(n, true); o.dort(n, false); }
    else if (lang) { self.haelt[n] = true; o.dort(n, true); }
    else if (id === 'CEC:HOME') o.home(); else o.sende(id, self.p);
  };
}
// Eigene Belegung einer Taste am Anschluss: { short, double, long }, was fehlt, ist nicht belegt
Geraet.prototype.eigene = function (name, port) {
  var b = this.o.belegung(port) || {}, apple = this.o.apple(port), r = {};
  ['short', 'double', 'long'].forEach(function (g) {
    var k = name + '.' + g; if (!Object.prototype.hasOwnProperty.call(b, k) || (apple ? AM_APPLETV : TASTEN).indexOf(k) < 0 || apple && code(b[k]) !== null) return; r[g] = b[k];
  });
  return r;
};
Geraet.prototype.tasten = function (ev) {
  var n = ev.name, e = this.eigene(n, this.p), a = this.o.allgemein(ev)[n] || {}, t = {};
  var v = n === 'TV' ? { short: 'CEC:HOME' } : n === 'Mute' ? { short: a.short || a.key, double: a.double, long: a.long } :
    n === 'PlayPause' ? { short: KURZ + n, double: a.double, long: a.long || LANG + n } : n === 'Back' ? { short: KURZ + n, long: 'CEC:HOME' } : { short: KURZ + n, long: LANG + n };
  ['short', 'double', 'long'].forEach(function (g) { var x = e[g] || v[g]; if (x && x !== 'NONE') t[g] = x; });
  // Ohne lang und doppelt sofort beim Druecken. Ist lang hier ausdruecklich auf Nichts gestellt, soll Halten auch nichts tun
  return t.short && !t.double && !t.long && e.long !== 'NONE' ? { key: t.short } : t;
};
Geraet.prototype.gilt = function (ev) { var p = this.o.port(); return p > 0 && Object.keys(this.eigene(ev.name, p)).length > 0; };
Geraet.prototype.button = function (ev) {
  if (ev.down) { var p = this.o.port(); if (p !== this.p) { this.m.flush(); this.p = p; } }
  this.m.button(ev); if (!ev.down) this.los(ev.name);
};
Geraet.prototype.los = function (name) { if (this.haelt[name]) { delete this.haelt[name]; this.o.dort(name, false); } };
Geraet.prototype.release = function (name) { this.m.release(name); this.los(name); };

// Welche Funktionen ein Geraet abgelehnt hat, dauerhaft in o.file. Gemerkt je Anschluss und Geraetenamen: Ein anderes Geraet am selben Anschluss
// faengt leer an, kommt das alte zurueck, gilt seine Liste wieder. Ohne Namen wird nichts gemerkt.
var JE_PORT = 8; // so viele Geraete je Anschluss, das aelteste faellt weg
function Merker(o) {
  this.o = o || {}; this.jetzt = {}; this.l = [];
  if (this.o.file) try { this.l = pruefe(JSON.parse(fs.readFileSync(this.o.file, 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') this.log(e.message); }
}
function pruefe(l) {
  if (!Array.isArray(l)) throw new Error('kein Feld');
  return l.filter(function (e) { return e && e.port % 1 === 0 && e.port >= 1 && e.port <= 4 && typeof e.name === 'string' && e.name && Array.isArray(e.ids); })
    .map(function (e) { return { port: e.port, name: e.name, ids: e.ids.filter(function (x, i) { return code(x) !== null && e.ids.indexOf(x) === i; }) }; }).filter(function (e) { return e.ids.length; });
}
Merker.prototype.log = function (t) { if (this.o.log) this.o.log('[cec] abgelehnte Befehle:', t); };
Merker.prototype.sichern = function () {
  if (!this.o.file) return;
  try { fs.writeFileSync(this.o.file + '.neu', JSON.stringify(this.l)); fs.renameSync(this.o.file + '.neu', this.o.file); } catch (e) { this.log(e.message); }
};
Merker.prototype.eintrag = function (port) { var n = this.jetzt[port]; return n ? this.l.filter(function (e) { return e.port === port && e.name === n; })[0] : undefined; };
// Welches Geraet jetzt am Anschluss haengt
Merker.prototype.geraet = function (port, name) { this.jetzt[port] = name; };
// true = geaendert
Merker.prototype.setze = function (port, name, id, abgelehnt) {
  this.geraet(port, name); var e = this.eintrag(port), i = e ? e.ids.indexOf(id) : -1;
  if (!name || abgelehnt === (i >= 0)) return false;
  if (!abgelehnt) { e.ids.splice(i, 1); if (!e.ids.length) this.l.splice(this.l.indexOf(e), 1); }
  else if (e) e.ids.push(id);
  else {
    var da = this.l.filter(function (x) { return x.port === port; }); if (da.length >= JE_PORT) this.l.splice(this.l.indexOf(da[0]), 1);
    this.l.push({ port: port, name: name, ids: [id] });
  }
  this.sichern(); return true;
};
// Zuruecksetzen: nur das Geraet, das jetzt am Anschluss haengt
Merker.prototype.leere = function (port) { var e = this.eintrag(port); if (!e) return false; this.l.splice(this.l.indexOf(e), 1); this.sichern(); return true; };
Merker.prototype.liste = function (port) { var e = this.eintrag(port); return e ? e.ids.slice() : []; };
// Anschluss fuer 'AKT:cec': das Geraet im Bild; ist dort keins oder der Apple TV, das einzige andere gesteuerte Geraet. 0 = keins oder nicht eindeutig
function listePort(bild, cec, atvPort) {
  if (bild && bild !== atvPort) return bild;
  var l = [1, 2, 3, 4].filter(function (p) { return cec[p - 1] && p !== atvPort; }); return l.length === 1 ? l[0] : 0;
}
module.exports = { listePort: listePort, LISTE: LISTE, TASTEN: TASTEN, AM_APPLETV: AM_APPLETV, code: code, eintrag: eintrag, Geraet: Geraet, Merker: Merker };
