'use strict';
// Shortcuts als LG-Dialog ueber dem laufenden Bild. Vier Knoepfe je Seite passen in den Dialog.
var spawn = require('child_process').spawn, i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var LAUNCH = 'luna://com.webos.applicationManager/launch', ALERT = 'luna://com.webos.notification/createAlert', TITEL = M('Shortcuts');
// Kopfzeile jeder Seite; onAlert erkennt sie daran, auch wenn die Sprache inzwischen gewechselt hat
function unser(m) { return i18n.alle(TITEL).concat(i18n.alle(M('Favoriten'))).some(function (t) { return String(m).indexOf('<b>' + t + '<') === 0; }); }

function lunaOnce(url, params, cb) {
  var out = '', done = false, p = spawn('luna-send', ['-i', url, JSON.stringify(params)]);
  function end(m) { if (done) return; done = true; clearTimeout(t); setTimeout(function () { try { p.kill(); } catch (e) {} }, 0); cb(m); }
  var t = setTimeout(function () { end({ returnValue: false, errorText: out ? 'Antwort unlesbar' : 'Zeitlimit' }); }, 4000);
  // Eine Antwort endet am Zeilenende, manche Dienste (com.webos.service.ime) verteilen sie aber auf mehrere Zeilen
  p.stdout.on('data', function (d) { out += d; for (var i = out.indexOf('\n'); i >= 0 && !done; i = out.indexOf('\n', i + 1)) { var m = null; try { m = JSON.parse(out.slice(0, i)); } catch (e) {} if (m) end(m); } });
  p.on('error', function (e) { end({ returnValue: false, errorText: e.message }); });
  p.on('exit', function () { end({ returnValue: false, errorText: 'keine Antwort' }); });
}

// Breiten in Bildpunkten bei 1920, an LGs Dialog gemessen: e je Normalbuchstabe, Text 15.8, Text fett 17.8, Knopf 18.1
function breite(t, e) { var n = 0, i, c; for (i = 0; i < t.length; i++) { c = t[i]; n += /[iljI.,:;|!' ]/.test(c) ? 0.5 : /[tfr()\[\]-]/.test(c) ? 0.6 : /[mwMW%\u2026]/.test(c) ? 1.5 : /[scz]/.test(c) ? 0.85 : /[A-Z\u00c4\u00d6\u00dc]/.test(c) ? 1.15 : 1; } return n * e; }
function html(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function mal(t, n) { return new Array(n + 1).join(t); }
function farbig(t, f) { return t ? '<font color="' + f + '">' + t + '</font>' : ''; }
// Ampel; grenze: ab hier rot (Akkuhinweis der App, aus = 20)
function ampel(pct, grenze) { return pct <= (grenze || 20) ? '#d62828' : pct <= 50 ? '#f0ad00' : '#2ea84f'; }
// Akkusymbol aus Blockzeichen, fuenf Felder und der Pol: Bilder zeigt LGs Dialog nur im Titel, das Batteriezeichen ist immer gruen und voll
function akku(pct, grenze) { var n = Math.max(1, Math.min(5, Math.round(pct / 20))); return '<font size="2">' + farbig(mal('\u2588', n), ampel(pct, grenze)) + farbig(mal('\u2588', 5 - n), '#c4c4c4') + farbig('\u258c', '#606060') + '</font>'; }
var AKKU_B = 134;
// Kopfzeile: Shortcuts (Name) ... 84 % [Akku]. Sie steht im Text des Dialogs, nicht im Titel: Der Text darf nicht leer sein, und nur dort ist die
// Schrift duenn. Ausrichten kann der LG nicht, feste Leerzeichen schieben den Akku nach rechts.
// k: { titel (sonst Shortcuts), name, pct (null = unbekannt), prozent (Zahl zeigen), grenze }
// Neuere LGs (webOS 10): Die Knoepfe stehen rechts untereinander, links ist Platz fuer Zeilen. Dann Name und Akku je in eine eigene Zeile.
var QML = '/usr/lib/qml/SystemUI/Notification/Alert.qml', spalte = false;
try { spalte = /id: *buttonColumn/.test(require('fs').readFileSync(QML, 'utf8')); } catch (e) {}
function hoch(an) { spalte = !!an; }
function zeilen(k) {
  var t = '<b>' + (k && k.titel || T(TITEL)) + '</b>'; if (!k) return t;
  if (k.name) t += '<br>' + html(k.name);
  return k.pct === null || k.pct === undefined ? t : t + '<br>' + akku(k.pct, k.grenze) + (k.prozent ? '&nbsp;&nbsp;' + k.pct + ' %' : '');
}
function kopfzeile(k, knoepfe) {
  if (spalte) return zeilen(k);
  var n = k && k.titel || T(TITEL), t = '<b>' + n + '</b>', w = breite(n, 17.8), z, platz; if (!k) return t;
  if (k.name) { z = ' (' + k.name + ')'; t += html(z); w += breite(z, 15.8); }
  if (k.pct === null || k.pct === undefined) return t;
  z = k.prozent ? k.pct + ' % ' : ''; w += breite(z, 16.5) + AKKU_B;
  platz = knoepfe.reduce(function (n, b) { return n + Math.max(180, breite(b.label, 18.1) + 30) + 18; }, -18) - 6 - w;
  return t + mal('&nbsp;', Math.max(2, Math.floor(platz / 7.9))) + z + akku(k.pct, k.grenze);
}
function page(b, kopf) { return { message: kopfzeile(kopf, b), modal: false, buttons: b }; }

// LGs Knoepfe koennen nur Dienste des LG rufen. Eine App auf dem Apple TV meldet sich darum ueber einen zweiten Dialog, den Menue.onAlert sieht und schliesst.
var ATV_TEXT = M('Start auf dem Apple TV {0}');
var ATV_WAHL = { exec: function (m) { var r = null; i18n.alle(ATV_TEXT).forEach(function (t) { t = t.split('{0}'); m = String(m); var n = m.slice(t[0].length, m.length - t[1].length); if (/^\d$/.test(n) && m === t[0] + n + t[1]) r = [m, n]; }); return r; } };
// Ebenso der Eintrag Favoriten (fav).
// items: [{ label, params, url }, { label, atv } oder { label, fav }]; mehr als 7 passen nicht, der Rest fehlt hier; ab dem fuenften kommt eine zweite Seite dazu. kopf: siehe kopfzeile
function build(items, kopf) {
  var b = items.map(function (i, n) { return i.atv || i.fav || i.cec || i.liste || i.glh ? { label: i.label, onclick: ALERT, params: { message: T(ATV_TEXT, n), modal: false, buttons: [{ label: 'OK' }] } } : { label: i.label, onclick: i.url || LAUNCH, params: i.params }; });
  if (b.length <= 4) return page(b, kopf);
  return page(b.slice(0, 3).concat({ label: T('Mehr …'), onclick: ALERT, params: page(b.slice(3, 7), kopf) }), kopf);
}

// Oeffnen; ist der Dialog noch offen, stattdessen schliessen
function QuickMenu(log, luna) { this.page = build([]); this.log = log; this.luna = luna || lunaOnce; this.id = null; this.t = 0; this.busy = false; }
var CLOSING = ['ENTER', 'BACK', 'EXIT', 'HOME', 'QMENU', 'POWER'], STALE_MS = 60000;
// Der TV meldet das Oeffnen (auch Seite 2), aber nicht das Schliessen: das folgt aus unseren eigenen Tasten.
QuickMenu.prototype.onKey = function (key) { if (CLOSING.indexOf(key) >= 0) this.id = null; };
QuickMenu.prototype.onAlert = function (m) {
  var a = m.alertInfo; if (!a || !unser(a.message) || !a.alertId) return;
  this.id = a.alertId; this.t = Date.now();
};
QuickMenu.prototype.toggle = function (cb) {
  var self = this; cb = cb || function () {};
  if (this.busy) return; this.busy = true;
  function fin(s) { self.busy = false; self.log('[menue]', s); cb(s); }
  function open() {
    self.luna(ALERT, self.page, function (m) { self.id = m.returnValue ? m.alertId : null; self.t = Date.now(); fin(m.returnValue ? 'offen' : 'Fehler: ' + m.errorText); });
  }
  if (!this.id || Date.now() - this.t > STALE_MS) return open();
  var id = this.id; this.id = null;
  this.luna('luna://com.webos.notification/closeAlert', { alertId: id }, function (m) { if (m.returnValue) fin('geschlossen'); else open(); });
};
// Waehrend der Apple TV seine PIN zeigt: Knoepfe ueber dem HDMI-Bild. Der LG laesst Knoepfe nur eigene Dienste rufen, darum meldet sich
// "uebernehmen" ueber einen zweiten Dialog, den onAlert sieht und schliesst (wie Seite 2 der Shortcuts).
// Die PIN selbst steht nie im Dialog. ja: uebernehmen gedrueckt
var PIN_TITEL = M('Apple TV koppeln'), PIN_JA = M('PIN wird \u00fcbernommen');
function PinDialog(log, app, ja, luna) { this.log = log; this.app = app; this.ja = ja; this.luna = luna || lunaOnce; this.id = null; this.soll = null; this.busy = false; }
PinDialog.prototype.setze = function (z) { this.soll = z; this.tu(); };
PinDialog.prototype.tu = function () {
  var self = this, z = this.soll; if (this.busy || z === this.ist) return; this.busy = true;
  function weiter() { self.busy = false; self.ist = z; self.tu(); }
  function auf() {
    if (!z) return weiter();
    var b = [{ label: T('PIN eintragen'), onclick: LAUNCH, params: { id: self.app } }];
    if (z === 'erkannt') b.unshift({ label: T('PIN \u00fcbernehmen'), onclick: ALERT, params: { message: T(PIN_JA), modal: false, buttons: [{ label: 'OK' }] } });
    self.luna(ALERT, { message: '<b>' + T(PIN_TITEL) + '</b> ' + (z === 'erkannt' ? T('PIN erkannt') : T('PIN merken und eintragen')), modal: false, buttons: b }, function (m) {
      self.id = m.returnValue ? m.alertId : null; self.log('[koppeln] Knoepfe', m.returnValue ? z : 'Fehler: ' + m.errorText); weiter();
    });
  }
  var id = this.id; this.id = null; if (id) this.luna('luna://com.webos.notification/closeAlert', { alertId: id }, auf); else auf();
};
PinDialog.prototype.onAlert = function (m) {
  var a = m.alertInfo; if (!a || i18n.alle(PIN_JA).indexOf(a.message) < 0 || !a.alertId) return;
  this.id = null; this.luna('luna://com.webos.notification/closeAlert', { alertId: a.alertId }, function () {});
  if (this.soll === 'erkannt') { this.log('[koppeln] uebernehmen gedrueckt'); this.ja(); }
};
module.exports = { ATV_WAHL: ATV_WAHL, hoch: hoch, PinDialog: PinDialog, ampel: ampel, QuickMenu: QuickMenu, build: build, LAUNCH: LAUNCH, lunaOnce: lunaOnce };
