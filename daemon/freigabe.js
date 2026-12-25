'use strict';
// Ein Browser moechte an die Einstellungen: Dialog am TV mit Ablehnen, Einmal erlauben, Dauerhaft erlauben. Derselbe Code steht im Browser.
// Ausloesen kann das jedes Geraet im Netz, darum: eine Anfrage zur Zeit, eine Frist, Pause nach dem Ablehnen, begrenzte Zahl von Dialogen.
// Das Ja gilt nur dem Browser, der gefragt hat: Er bekommt beim Fragen einen Schluessel (Cookie) und holt damit seine Freigabe ab.
// LGs Knoepfe koennen nur Dienste des LG rufen. Sie oeffnen darum einen zweiten Dialog mit einer Zufallsmarke, den onAlert sieht und schliesst (wie PinDialog).
var crypto = require('crypto'), hash = require('./access').hash, i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var FRIST_MS = 60000, ABHOLEN_MS = 60000, FRUEH_MS = 1000, NEU_AUF = 2, FENSTER_MS = 10 * 60000, DIALOGE = 6, PAUSE_MS = 10 * 60000, TAG_MS = 86400000, ADRESSEN = 50;
var ALERT = 'luna://com.webos.notification/createAlert', ZU = 'luna://com.webos.notification/closeAlert', SCHLIESST = ['BACK', 'EXIT', 'HOME', 'QMENU', 'POWER'];

function zufall(n) { return crypto.randomBytes(n).toString('hex'); }
// Nur Namen aus dieser Liste, nie Text des Browsers: LGs Dialog deutet HTML. tippt: Bildschirm mit mehreren Fingern, ein iPad gibt sich als Mac aus
function geraet(ua, tippt) {
  ua = String(ua || '');
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || tippt && /Macintosh/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
}

// o: { log, luna(url, params, cb) }
function Freigabe(o) { this.o = o; this.offen = null; this.busy = false; this.fertig = []; this.gezeigt = []; this.sperre = {}; }
Freigabe.prototype.finde = function (s) {
  var n = Date.now(), h = hash(s); this.fertig = this.fertig.filter(function (a) { return n - a.ende < ABHOLEN_MS; });
  return this.fertig.concat(this.offen || []).filter(function (a) { return a.h === h; })[0] || null;
};
// Sekunden bis zur naechsten Anfrage dieser Adresse, 0 = sofort
Freigabe.prototype.warten = function (ip) {
  var n = Date.now(), g = this.gezeigt = this.gezeigt.filter(function (t) { return n - t < FENSTER_MS; }), s = this.sperre[ip], bis = s ? s.bis : 0;
  if (g.length >= DIALOGE) bis = Math.max(bis, g[0] + FENSTER_MS);
  return Math.max(0, Math.ceil((bis - n) / 1000));
};
Freigabe.prototype.gesperrt = function (ip) { return !!this.sperre[ip] && this.sperre[ip].bis > Date.now(); };
Freigabe.prototype.entsperren = function () { this.sperre = {}; this.gezeigt = []; };
// cb({ s, code, rest }) oder { warten }, { besetzt }, { fehler }
Freigabe.prototype.frage = function (ip, name, cb) {
  var self = this, w = this.warten(ip), s, a; if (w) return cb({ warten: w });
  if (this.offen || this.busy) return cb({ besetzt: true });
  s = zufall(32); a = { h: hash(s), ip: ip, name: name, code: ('0000' + crypto.randomBytes(4).readUInt32BE(0) % 10000).slice(-4), bis: Date.now() + FRIST_MS, stand: 'offen', auf: 0, id: null };
  this.gezeigt.push(Date.now()); this.busy = true;
  this.zeige(a, function (ok) {
    self.busy = false; self.o.log('[freigabe] Anfrage von', ip, ok ? 'gezeigt' : 'nicht gezeigt'); if (!ok) return cb({ fehler: true });
    cb({ s: s, code: a.code, rest: self.rest(a) });
  });
};
Freigabe.prototype.rest = function (a) { return Math.max(0, Math.ceil((a.bis - Date.now()) / 1000)); };
// Ablehnen steht zuerst: Ein OK, das noch dem Apple TV galt, gibt dann nichts frei
Freigabe.prototype.zeige = function (a, cb) {
  var self = this, marken = a.marken = {};
  function knopf(l, was) { var m = 'Siri Remote ' + zufall(8); marken[m] = was; return { label: l, onclick: ALERT, params: { message: m, modal: false, buttons: [{ label: 'OK' }] } }; }
  a.auf++; a.t = Date.now(); this.offen = a; // schon jetzt, der Knopf kann vor der Antwort kommen
  this.o.luna(ALERT, { message: '<b>Siri Remote</b><br>' + T('{0} ({1}) m\u00f6chte Einstellungen \u00e4ndern. Steht dort der Code {2}?', a.name || T('Ein Ger\u00e4t'), a.ip, '<b>' + a.code + '</b>'), modal: false,
    buttons: [knopf(T('Ablehnen'), 'nein'), knopf(T('Einmal erlauben'), 'einmal'), knopf(T('Dauerhaft erlauben'), 'dauer')] }, function (m) {
    var ok = !!(m.returnValue && m.alertId);
    if (!ok) { if (self.offen === a) self.ende(a, 'fehler'); return cb(false); }
    if (self.offen !== a) { self.zu(m.alertId); return cb(true); } // inzwischen entschieden
    a.id = m.alertId; clearTimeout(a.timer); a.timer = setTimeout(function () { self.ende(a, 'frist'); }, Math.max(0, a.bis - Date.now())); cb(true);
  });
};
Freigabe.prototype.zu = function (id) { if (id) this.o.luna(ZU, { alertId: id }, function () {}); };
// stand: einmal, dauer, nein, zu (am TV geschlossen), frist, fehler
Freigabe.prototype.ende = function (a, stand) {
  if (this.offen !== a) return; clearTimeout(a.timer); this.offen = null; a.stand = stand; a.ende = Date.now(); this.fertig.push(a); this.zu(a.id); a.id = null;
  if (stand === 'nein') this.pause(a.ip); else if (stand === 'einmal' || stand === 'dauer') delete this.sperre[a.ip];
  this.o.log('[freigabe]', a.ip, stand);
};
Freigabe.prototype.pause = function (ip) {
  var s = this.sperre[ip] || { n: 0 }, k = Object.keys(this.sperre), self = this; s.bis = Date.now() + Math.min(TAG_MS, PAUSE_MS * Math.pow(2, s.n++)); this.sperre[ip] = s;
  if (k.length > ADRESSEN) delete this.sperre[k.sort(function (x, y) { return self.sperre[x].bis - self.sperre[y].bis; })[0]];
};
Freigabe.prototype.abbrechen = function () { if (this.offen) this.ende(this.offen, 'zu'); this.fertig = []; };
Freigabe.prototype.onKey = function (k) { if (this.offen && this.offen.id && SCHLIESST.indexOf(k) >= 0) this.ende(this.offen, 'zu'); };
Freigabe.prototype.onAlert = function (m) {
  var a = this.offen, i = m.alertInfo, was = a && i && i.alertId && Object.prototype.hasOwnProperty.call(a.marken, i.message) ? a.marken[i.message] : null; if (!was) return;
  this.zu(i.alertId); a.marken = {};
  // In der ersten Sekunde hat das niemand gelesen: noch einmal zeigen
  if (Date.now() - a.t < FRUEH_MS) { if (a.auf > NEU_AUF) return this.ende(a, 'zu'); this.zu(a.id); a.id = null; return this.zeige(a, function () {}); }
  if (Date.now() > a.bis) was = 'frist';
  this.ende(a, was);
};
// Stand fuer den Browser mit Schluessel s. Ein Ja gibt es einmal: { ja: 'einmal' | 'dauer', name, ip }
Freigabe.prototype.hole = function (s) {
  var a = s && this.finde(s); if (!a) return { stand: 'keine' };
  if (a.stand === 'offen') return { stand: 'offen', code: a.code, rest: this.rest(a) };
  this.fertig = this.fertig.filter(function (x) { return x !== a; });
  return a.stand === 'einmal' || a.stand === 'dauer' ? { stand: 'ja', ja: a.stand, name: a.name, ip: a.ip } : { stand: a.stand };
};
module.exports = { Freigabe: Freigabe, geraet: geraet, FRIST_MS: FRIST_MS };
