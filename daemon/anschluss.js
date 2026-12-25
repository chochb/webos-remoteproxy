'use strict';
// Bild je HDMI-Anschluss fuer Favoriten, Shortcuts und die App: Logo, Symbol (icons.js) oder eigenes Bild. Ohne Wahl nach dem Geraet, das sich dort per CEC gemeldet hat.
// Von selbst gilt das flache Zeichen des Herstellers, falls vorhanden (marken.js), sonst ein Symbol nach der Geraeteart. Die farbigen Logos bringt der LG fuer seine eigene Eingangsliste mit, sie gelten nur auf Wahl.
// Wahl (settings.js, hdmiLogo): '' = automatisch, 'sym:<Name>', 'lg:<Name>', 'eigen:<Pruefwert>'. Fuer /api/bild: 'LOGO:<Name>' und 'EIGEN:<Anschluss>:<Pruefwert>'
var fs = require('fs'), path = require('path'), crypto = require('crypto'), icons = require('./icons'), marken = require('./marken'), typ = require('./bilder').typ, i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var ORT = '/usr/palm/plugins/inputapps/assets/small/', MAX = 200 * 1024;
var LOGOS = { appletv: 'Apple TV', ps3: 'PlayStation', xbox: 'Xbox', roku: 'Roku' };
var SYMBOLE = [['receiver', M('Receiver')], ['box', M('Box')], ['spiel', M('Konsole')], ['disc', M('Disc-Player')], ['computer', M('Computer')], ['lautsprecher', M('Lautsprecher')], ['soundbar', M('Soundbar')], ['stick', M('Streaming-Stick')], ['satellit', M('Satellit')], ['kamera', M('Kamera')], ['film', M('Film')], ['musik', M('Musik')], ['eingang', M('Eingang')]];
// CEC-Name -> Zeichen (marken.js) oder Symbol
var GERAETE = [[/apple ?tv/i, 'appletv'], [/playstation|^ps ?[345]\b/i, 'playstation'], [/xbox/i, 'xbox'], [/roku/i, 'roku'], [/switch|nintendo/i, 'switch'], [/\bwii/i, 'wii'], [/steam/i, 'steam'], [/fire ?tv|^aft/i, 'firetv'], [/shield/i, 'shield'], [/chromecast/i, 'chromecast'], [/magenta/i, 'magentatv'], [/^sky\b/i, 'sky'],
  [/marantz/i, 'marantzm'], [/denon/i, 'denon'], [/onkyo/i, 'onkyo'], [/yamaha/i, 'yamaha'], [/sonos/i, 'sonos'], [/bose/i, 'bose'], [/blu-?ray|dvd|\bbd/i, 'disc'], [/sound ?bar/i, 'soundbar'], [/\bpc\b|laptop|macbook|mac ?mini/i, 'computer']];
// Ohne die Zeichen der Hersteller (marken.js): Symbol nach der Art des Geraets
var ART = { playstation: 'spiel', xbox: 'spiel', switch: 'spiel', wii: 'spiel', steam: 'spiel', firetv: 'stick', chromecast: 'stick', marantzm: 'receiver', denon: 'receiver', onkyo: 'receiver', yamaha: 'receiver', sonos: 'soundbar', bose: 'soundbar' };
var LGBILD = { hometheater: 'receiver', streamingbox: 'box', settopbox: 'box', gameconsole: 'spiel', dvd: 'disc', bluray: 'disc', pc: 'computer' }; // Symbol, das der LG selbst fuer den Eingang fuehrt
var WAHL = /^(?:sym:([a-z]+)|lg:([a-z0-9]+)|eigen:([0-9a-f]{12}))$/;
function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function symbol(n) { return marken.kennt(n) || SYMBOLE.some(function (x) { return x[0] === n; }); }
function gueltig(w) { if (w === '') return true; var m = typeof w === 'string' && WAHL.exec(w); return !!m && (m[1] ? symbol(m[1]) || marken.gueltig(m[1]) : m[2] ? hat(LOGOS, m[2]) : true); }
// o: dir (eigene Bilder), ort (Test)
function Anschluss(o) { this.dir = o.dir; this.ort = o.ort || ORT; this.logos = null; this.eigene = {}; }
Anschluss.prototype.gibt = function (n) {
  var self = this; if (!this.logos) this.logos = Object.keys(LOGOS).filter(function (x) { return fs.existsSync(path.join(self.ort, x + '.png')); });
  return this.logos.indexOf(n) >= 0;
};
Anschluss.prototype.datei = function (p) { return path.join(this.dir, 'anschluss-' + p + '.bild'); };
function pruefwert(b) { return crypto.createHash('sha256').update(b).digest('hex').slice(0, 12); }
// Pruefwert des eigenen Bildes an diesem Anschluss oder ''
Anschluss.prototype.eigen = function (p) {
  if (this.eigene[p] === undefined) try { this.eigene[p] = pruefwert(fs.readFileSync(this.datei(p))); } catch (e) { this.eigene[p] = ''; }
  return this.eigene[p];
};
// d: Eintrag aus inputs { port, cec: [Namen], typ, icon, marke: Kennung des Herstellers }, atv: hier haengt laut Einstellung der Apple TV
Anschluss.prototype.auto = function (d, atv) {
  var name = d && d.cec && d.cec[0] || (atv ? 'Apple TV' : ''), g = GERAETE.filter(function (x) { return x[0].test(name); })[0];
  if (g && symbol(g[1])) return { logo: '', sym: g[1] };
  if (g) return { logo: '', sym: d && d.typ === 5 ? 'receiver' : hat(ART, g[1]) ? ART[g[1]] : 'box' };
  var m = marken.cec(d && d.marke); if (m) return { logo: '', sym: m };
  var i = String(d && d.icon || '').replace(/\.png$/, '');
  return { logo: '', sym: d && d.typ === 5 ? 'receiver' : hat(LGBILD, i) ? LGBILD[i] : name ? 'box' : 'eingang' };
};
// Was gezeigt wird: { logo: Kennung fuer /api/bild oder '', sym: Symbol }. Fehlt das gewaehlte Bild inzwischen, gilt wieder die Vorgabe
Anschluss.prototype.bild = function (p, d, wahl, atv) {
  var a = this.auto(d, atv), m = WAHL.exec(wahl || ''); if (!m) return a;
  if (m[1] && symbol(m[1])) return { logo: '', sym: m[1] };
  if (m[2] && this.gibt(m[2])) return { logo: 'LOGO:' + m[2], sym: a.sym };
  return m[3] && this.eigen(p) === m[3] ? { logo: 'EIGEN:' + p + ':' + m[3], sym: a.sym } : a;
};
// Eigenes Bild (base64), die App hat es schon verkleinert. Liefert die Wahl dafuer
Anschluss.prototype.setze = function (p, daten) {
  if ([1, 2, 3, 4].indexOf(p) < 0) throw new Error('port');
  var b = Buffer.from(typeof daten === 'string' ? daten : '', 'base64'); if (!typ(b)) throw new Error(M('Kein lesbares Bild')); if (b.length > MAX) throw new Error(M('Das Bild ist zu groß'));
  if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir);
  fs.writeFileSync(this.datei(p) + '.neu', b); fs.renameSync(this.datei(p) + '.neu', this.datei(p)); this.eigene[p] = pruefwert(b); return 'eigen:' + this.eigene[p];
};
// Bild zu einer Kennung. cb(Fehler, Daten, Typ)
Anschluss.prototype.lies = function (id, cb) {
  var l = /^LOGO:([a-z0-9]+)$/.exec(id), e = /^EIGEN:([1-4]):([0-9a-f]{12})$/.exec(id), f = l && hat(LOGOS, l[1]) ? path.join(this.ort, l[1] + '.png') : e && this.eigen(e[1]) === e[2] ? this.datei(e[1]) : null;
  if (!f) return cb(new Error('unbekannt'));
  fs.readFile(f, function (x, b) { var t = !x && typ(b); if (t) cb(null, b, t); else cb(new Error('kein Bild')); });
};
// Auswahl fuer die App
Anschluss.prototype.liste = function () {
  var self = this;
  return { logos: Object.keys(LOGOS).filter(function (n) { return self.gibt(n); }).map(function (n) { return { id: 'lg:' + n, label: LOGOS[n], logo: 'LOGO:' + n }; }), symbole: SYMBOLE.map(function (x) { return { id: 'sym:' + x[0], label: T(x[1]), pfad: icons.pfad(x[0]) }; }) };
};
// Anschluss zu einer Aktion, die den Eingang aufruft, sonst 0
function port(a) { var m = /^APP:com\.webos\.app\.hdmi([1-4])$/.exec(a); return m ? +m[1] : 0; }
module.exports = { Anschluss: Anschluss, gueltig: gueltig, port: port };
