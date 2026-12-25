'use strict';
// Lesen und Aendern: am TV selbst (127.0.0.1) frei, von anderen Geraeten erst nach Freigabe am TV (freigabe.js) oder mit einer PIN.
// Die PIN ist der Rueckfallweg. Sie gilt 5 Minuten, einmal und fuer hoechstens 5 Versuche. Es gibt sie am TV auf Anforderung (newPin) und als
// Mitteilung am TV (zeige). Letzteres kann jedes Geraet im Netz ausloesen, darum: begrenzte Zahl von Mitteilungen,
// Fehlversuche zaehlen ueber neue PINs hinweg, danach Pause, die sich verdoppelt. Der Browser und das Log bekommen die PIN nie.
// Danach merkt sich der Browser einen Schluessel im Cookie; hier liegt nur dessen Pruefsumme mit Name und Datum (zugang.json).
// Einmal erlaubt: Der Schluessel gilt eine Stunde und liegt nur im Speicher.
var fs = require('fs'), crypto = require('crypto');
var PIN_MS = 5 * 60000, TRIES = 5, ABSTAND_MS = 8000, FENSTER_MS = 10 * 60000, ANZEIGEN = 6, PAUSE_MS = 15 * 60000, TAG_MS = 86400000, EINMAL_MS = 3600000, MAX = 10, COOKIE = 'siriremote';

function hash(t) { return crypto.createHash('sha256').update(String(t)).digest('hex'); }
function same(a, b) { return crypto.timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b))); }

function Access(file, log) {
  this.file = file; this.log = log; this.pin = null; this.until = 0; this.tries = 0; this.keys = []; this.kurz = [];
  this.gezeigt = []; this.pause = 0; this.folge = 0; // Mitteilungen: Zeitpunkte, Pause bis, Pausen in Folge
  try { var k = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(k)) this.keys = k.map(function (x) { return typeof x === 'string' ? { hash: x, name: '', ip: '', seit: 0 } : x || {}; }).filter(function (x) { return /^[0-9a-f]{64}$/.test(x.hash); }); } // bis 0.36.0 nur Pruefsummen
  catch (e) { if (e.code !== 'ENOENT') log('[zugang]', e.message, '-> keine Freigaben'); }
}
Access.prototype.save = function () { fs.writeFileSync(this.file + '.neu', JSON.stringify(this.keys), { mode: 384 }); fs.renameSync(this.file + '.neu', this.file); }; // 0600
// Der Host muss eine IP oder localhost sein: Eine fremde Seite im Browser des TV koennte sonst ihren Namen auf 127.0.0.1 umbiegen und mitlesen
Access.prototype.local = function (req) { var h = req.headers.host; return (h === undefined || /^(localhost|\d+\.\d+\.\d+\.\d+)(:\d+)?$/.test(h)) && /^(::ffff:)?127\.0\.0\.1$/.test(req.socket.remoteAddress || ''); };
// Eintrag des Browsers oder null
Access.prototype.eintrag = function (req) {
  var m = new RegExp('(?:^|; ?)' + COOKIE + '=([0-9a-f]{64})(?:;|$)').exec(req.headers.cookie || ''), h = m && hash(m[1]);
  return h && this.alle().filter(function (x) { return x.hash === h; })[0] || null;
};
Access.prototype.alle = function () { var n = Date.now(); this.kurz = this.kurz.filter(function (x) { return x.bis > n; }); return this.keys.concat(this.kurz); };
Access.prototype.allowed = function (req) { return this.local(req) || !!this.eintrag(req); };
// Fuer die Einstellungen: ohne Pruefsummen, id ist nur deren Anfang
function id(x) { return x.hash.slice(0, 12); }
Access.prototype.liste = function () { return this.alle().map(function (x) { return { id: id(x), name: x.name, ip: x.ip, seit: x.seit, bis: x.bis || 0 }; }); };
Access.prototype.entferne = function (i) {
  function rest(x) { return id(x) !== i; } var n = this.alle().length;
  this.keys = this.keys.filter(rest); this.kurz = this.kurz.filter(rest); if (this.alle().length === n) return false;
  this.save(); this.log('[zugang] ein Browser entfernt,', n - 1, 'uebrig'); return true;
};
// Neuer Schluessel -> Cookie-Zeile. wer: { name, ip }
Access.prototype.gib = function (wer, einmal) {
  var t = crypto.randomBytes(32).toString('hex'), n = Date.now(), e = { hash: hash(t), name: wer && wer.name || '', ip: wer && wer.ip || '', seit: n }, l = einmal ? this.kurz : this.keys;
  if (einmal) e.bis = n + EINMAL_MS; l.push(e); if (l.length > MAX) l.shift(); if (!einmal) this.save();
  this.log('[zugang] Browser freigegeben,', einmal ? 'fuer eine Stunde' : 'dauerhaft');
  return COOKIE + '=' + t + '; Path=/; Max-Age=' + (einmal ? EINMAL_MS / 1000 : 31536000) + '; HttpOnly; SameSite=Strict';
};
// Neue PIN, die alte verfaellt
Access.prototype.newPin = function () {
  this.wuerfeln(); this.tries = 0; this.pause = 0; this.folge = 0; this.gezeigt = [];
  return { pin: this.pin, seconds: PIN_MS / 1000 };
};
Access.prototype.wuerfeln = function () { this.pin = ('000000' + crypto.randomBytes(4).readUInt32BE(0) % 1000000).slice(-6); this.until = Date.now() + PIN_MS; };
// PIN fuer die Mitteilung am TV: { pin } = anzeigen, { schon } = steht gerade da, { warten: Sekunden } = zu oft.
// Eine gueltige PIN bleibt, damit ein zweiter Browser dem ersten nicht die PIN nimmt.
Access.prototype.zeige = function () {
  var n = Date.now(), g = this.gezeigt = this.gezeigt.filter(function (t) { return n - t < FENSTER_MS; });
  if (n < this.pause) return { warten: Math.ceil((this.pause - n) / 1000) };
  if (this.pin && n < this.until && g.length && n - g[g.length - 1] < ABSTAND_MS) return { schon: true };
  if (g.length >= ANZEIGEN) return { warten: Math.ceil((g[0] + FENSTER_MS - n) / 1000) };
  if (!this.pin || this.until - n < 60000) this.wuerfeln(); // tries bleibt stehen
  g.push(n); return { pin: this.pin };
};
// Richtige PIN -> Cookie-Zeile, sonst null
Access.prototype.redeem = function (pin, wer) {
  if (!this.pin || Date.now() > this.until) { this.pin = null; return null; }
  if (!same(pin, this.pin)) { if (++this.tries >= TRIES) { this.pin = null; this.tries = 0; this.pause = Date.now() + Math.min(TAG_MS, PAUSE_MS * Math.pow(2, this.folge++)); this.log('[zugang] zu viele falsche PINs, PIN verworfen'); } return null; }
  this.pin = null; this.tries = 0; this.folge = 0; return this.gib(wer, false);
};
Access.prototype.clear = function () { this.keys = []; this.kurz = []; this.pin = null; this.save(); this.log('[zugang] alle Freigaben geloescht'); };
module.exports = { Access: Access, TRIES: TRIES, hash: hash };
