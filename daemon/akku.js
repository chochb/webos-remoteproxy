'use strict';
// Akkustand der Siri Remotes: letzten Stand merken (akku.json) und am LG einmal je Stufe hinweisen.
// Stufe 1 ab der eingestellten Grenze, Stufe 2 ab 10 Prozent. Nach dem Laden (10 Punkte ueber der Grenze) beginnt es von vorn.
// Dazu auf Wunsch (Einstellung akkuAn) nach jedem Einschalten, solange der Stand unter der Grenze liegt.
// Laden (Einstellung akkuLaden): ein Hinweis, wenn die Remote ans Kabel kommt, wenn sie voll ist und wenn sie vorher abgesteckt wird.
// Der Stand kommt vom hcifilter (Zeilen "B" und "L"), hier wird die Remote nie selbst angesprochen.
var fs = require('fs'), T = require('./i18n').T;
var TOAST = 'luna://com.webos.notification/createToast', KNAPP = 10, FRISCH = 12 * 3600 * 1000, RUHE = 5000;

function name(addr, addrs, gen1) {
  function n(a) { return gen1[a] ? T('Siri Remote schwarz') : T('Siri Remote Alu'); }
  var gleich = addrs.filter(function (a) { return n(a) === n(addr); }).length > 1;
  return n(addr) + (gleich ? ' (' + addr.slice(-5).toUpperCase() + ')' : '');
}

// o: file, log, luna(url, params, cb), name(adresse) fuer den Hinweis, grenze() in Prozent (0 = kein Hinweis), an() = LG eingeschaltet, warte (ms nach dem Einschalten),
// jedesmal() = nach jedem Einschalten hinweisen, gesperrt(adresse) = kein Hinweis, kalt() = der LG selbst ist gerade erst gestartet,
// laden() = Hinweise beim Laden, ruhe (ms): so lange muss das Kabel an oder ab sein
function Akku(o) {
  this.o = o; this.d = {}; this.busy = false; this.timer = null; this.war = null; this.bereit = false; this.offen = {}; this.da = {}; this.uhr = {};
  try { var d = JSON.parse(fs.readFileSync(o.file, 'utf8')); if (d && typeof d === 'object') this.d = d; } catch (e) { if (e.code !== 'ENOENT') o.log('[akku]', e.message); }
}
Akku.prototype.save = function () { try { fs.writeFileSync(this.o.file + '.neu', JSON.stringify(this.d)); fs.renameSync(this.o.file + '.neu', this.o.file); } catch (e) { this.o.log('[akku]', e.message); } };
Akku.prototype.meld = function (addr, pct, nm) {
  var e = this.d[addr] || (this.d[addr] = { stufe: 0 });
  e.pct = pct; e.t = Date.now(); e.name = nm;
  if (pct >= (this.o.grenze() || KNAPP) + 10) e.stufe = 0;
  if (e.kabel && pct >= 100 && !e.voll && !this.uhr[addr]) { e.voll = true; this.merke(e, 'voll'); }
  this.o.log('[akku]', nm, pct + ' %'); this.save(); this.zeige();
};
// Kabel an oder ab. Kurz warten: Wackelkontakt, und der Filter liest dabei den Stand neu. roh: Byte der Remote, nur fuers Protokoll
Akku.prototype.kabel = function (addr, an, roh, nm) {
  var self = this, e = this.d[addr] || (this.d[addr] = { stufe: 0 }), alt = e.kabel; e.name = nm; this.da[addr] = true;
  clearTimeout(this.uhr[addr]); delete this.uhr[addr]; if (alt === an) return;
  if (alt === undefined && !an) { e.kabel = false; return this.save(); } // zum ersten Mal gelesen, sie haengt nicht am Kabel
  this.uhr[addr] = setTimeout(function () {
    delete self.uhr[addr]; if (self.d[addr] !== e) return;
    var voll = e.pct >= 100; e.kabel = an;
    self.o.log('[akku]', (e.pct === undefined ? 0 : e.pct) + ' %,', an ? 'am Kabel' : 'abgesteckt', '(0x' + (roh || 0).toString(16) + ')');
    if (an) { e.voll = voll; self.merke(e, voll ? 'voll' : 'an'); } else { if (e.voll || voll) delete e.hinweis; else self.merke(e, 'ab'); e.voll = false; }
    self.save(); self.zeige(); if (self.o.neu) self.o.neu();
  }, this.o.ruhe === undefined ? RUHE : this.o.ruhe);
};
// Nur der letzte Hinweis zaehlt; bei ausgeschaltetem LG bleibt er bis zum Einschalten liegen
Akku.prototype.merke = function (e, was) { e.hinweis = { was: was, t: Date.now() }; };
// true, wenn sich dadurch die Anzeige aendert
Akku.prototype.verbunden = function (addr, da) { var war = this.laedt(addr); this.da[addr] = !!da; if (!da) { clearTimeout(this.uhr[addr]); delete this.uhr[addr]; } return war !== this.laedt(addr); };
Akku.prototype.laedt = function (addr) { return !!(this.da[addr] && this.d[addr] && this.d[addr].kabel); };
Akku.prototype.ladeText = function (a) {
  var e = this.d[a], h = e.hinweis, n = this.o.name ? this.o.name(a) : e.name; if (!h) return null;
  if (!(this.o.laden && this.o.laden()) || Date.now() - h.t > FRISCH || e.pct === undefined || this.o.gesperrt && this.o.gesperrt(a)) { delete e.hinweis; return null; }
  return h.was === 'an' ? T('{0} l\u00e4dt, {1} %', n, e.pct) : h.was === 'voll' ? T('{0} ist voll geladen', n) : T('{0} vom Kabel getrennt bei {1} %, noch nicht voll', n, e.pct);
};
// Entkoppelte Remote: kein Hinweis mehr auf ihren alten Stand
Akku.prototype.vergiss = function (addr) { if (!this.d[addr]) return; clearTimeout(this.uhr[addr]); delete this.uhr[addr]; delete this.d[addr]; this.save(); };
// Nach dem Einschalten einmal je Remote. Ein aelterer Stand zaehlt erst, wenn die Remote ihn neu gemeldet hat: Sie kann inzwischen geladen sein
Akku.prototype.faellig = function (a) {
  var e = this.d[a], s = this.stufe(e); if (!s || e.pct === undefined || e.kabel || this.o.gesperrt && this.o.gesperrt(a)) return false;
  return s > e.stufe || !!(this.offen[a] && this.o.jedesmal && this.o.jedesmal() && Date.now() - e.t < FRISCH);
};
Akku.prototype.stufe = function (e) { var g = this.o.grenze(); return !g || e.pct > g ? 0 : e.pct <= KNAPP ? 2 : 1; };
// Faellige Hinweise nacheinander zeigen; bei ausgeschaltetem LG bleiben sie bis zum Einschalten liegen
Akku.prototype.zeige = function () {
  var self = this, o = this.o; if (this.busy || !this.bereit || !o.an()) return;
  var lade = Object.keys(this.d).map(function (k) { var h = self.d[k].hinweis, t = self.ladeText(k); return t && { e: self.d[k], h: h, text: t }; }).filter(Boolean);
  if (lade.length) {
    this.busy = true;
    return o.luna(TOAST, { sourceId: 'siriremote', message: lade.map(function (x) { return x.text; }).join(' \u00b7 ') }, function (m) {
      self.busy = false; if (!m.returnValue) return o.log('[akku] Hinweis fehlgeschlagen', m.errorText || '');
      lade.forEach(function (x) { o.log('[akku] Hinweis', x.e.pct + ' %,', { an: 'laedt', voll: 'voll', ab: 'abgesteckt' }[x.h.was]); if (x.e.hinweis === x.h) delete x.e.hinweis; if (x.h.was === 'ab') x.e.stufe = Math.max(x.e.stufe, self.stufe(x.e)); }); self.save();
      setTimeout(function () { self.zeige(); }, o.warte === undefined ? 6000 : 0); // ein weiterer Hinweis soll diesen nicht verdecken
    });
  }
  var l = Object.keys(this.d).filter(function (k) { return self.faellig(k); }).map(function (k) { var e = self.d[k]; return { a: k, e: e, s: self.stufe(e), text: T('{0}: Akku {1} %', o.name ? o.name(k) : e.name, e.pct) }; }); if (!l.length) return;
  this.busy = true; // mehrere Remotes in einer Mitteilung, sonst verdeckt eine die andere
  o.luna(TOAST, { sourceId: 'siriremote', message: T('{0}, bitte laden', l.map(function (x) { return x.text; }).join(', ')) }, function (m) {
    self.busy = false;
    if (!m.returnValue) return o.log('[akku] Hinweis fehlgeschlagen', m.errorText || ''); // naechster Versuch beim naechsten Stand oder Einschalten
    l.forEach(function (x) { o.log('[akku] Hinweis', x.text); x.e.stufe = Math.max(x.s, x.e.stufe); delete self.offen[x.a]; }); self.save(); self.zeige();
  });
};
// Bei jeder Meldung des Betriebszustands: nach dem Einschalten warten, bis das Bild steht und die Startquelle offen ist (start.js, bis 8 s)
Akku.prototype.zeigeBald = function () {
  var self = this, an = this.o.an(), war = this.war; this.war = an;
  if (!an) { clearTimeout(this.timer); this.bereit = false; this.offen = {}; return; }
  if (war) return;
  // war === null: Der Daemon ist neu. Nur nach einem Kaltstart des LG zaehlt das als Einschalten
  if (war === false || this.o.kalt && this.o.kalt()) { this.offen = {}; Object.keys(this.d).forEach(function (a) { self.offen[a] = true; }); }
  this.timer = setTimeout(function () { self.bereit = true; self.zeige(); }, this.o.warte === undefined ? 15000 : this.o.warte);
};
Akku.prototype.liste = function (addrs, gen1) {
  var self = this; return addrs.map(function (a) { var e = self.d[a]; return { address: a, name: name(a, addrs, gen1), pct: e && e.pct !== undefined ? e.pct : null, laedt: self.laedt(a), t: e ? e.t : null }; });
};
module.exports = { Akku: Akku, name: name };
