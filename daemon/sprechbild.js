'use strict';
// Sprachanzeige nach Vorbild von Siri: Kugel und Text unten ueber dem Bild, in der Seite des eigenen Menues (siriremote.menu). Meldet die Seite sich nicht, kommen LGs Hinweise wie bisher.
// Dazu auf Wunsch die gesprochene Antwort: Home Assistant nennt die Adresse des Tons, der Daemon holt ihn, die Seite spielt ihn ab.
// Nicht beim Diktat in eine Tastatur des LG: Ein Fenster darueber naehme dem Textfeld den Fokus.
var http = require('http'), https = require('https'), crypto = require('crypto'), APP = require('./eigenmenue').APP, T = require('./i18n').T, LAUNCH = 'luna://com.webos.applicationManager/launch';
var Z = { frist: 2500, denkt: 20000, spricht: 60000, nach: 1500, pegel: 100, lang: 5, tonFrist: 3000, ton: 8 * 1024 * 1024 };
// o: log, luna, port, darf()->bool, vorher(), farbe(), hinweis(text), tonAn()->Funktion oder null (Tonausgang, siehe tonweg.js), tonBereit()->Promise,
//    pause() haelt den Film fuer eine lange Antwort an -> Funktion, die ihn weiterlaufen laesst, oder null; fuer Tests: zeit
function Sprechbild(o) { this.o = o; this.Z = Object.assign({}, Z, o.zeit); this.s = null; }
Sprechbild.prototype.auf = function () {
  var self = this, o = this.o; if (this.s) this.weg(this.s, true); if (!o.darf()) return false; o.vorher();
  var s = this.s = { token: crypto.randomBytes(12).toString('hex'), stand: { art: 'hoert', text: T('Ich h\u00f6re zu \u2026') }, strom: null, p: 0, ersatz: false, tonAus: null };
  function nein(warum) { if (self.s !== s || s.strom || s.ersatz) return; s.ersatz = true; o.log('[sprache] Anzeige geht nicht:', warum); if (s.stand.text) o.hinweis(s.stand.text); }
  s.frist = setTimeout(function () { nein('keine Meldung'); }, this.Z.frist);
  o.luna(LAUNCH, { id: APP, params: { sprache: true, token: s.token, port: o.port, ton: o.farbe() } }, function (m) { if (!m.returnValue) nein(m.errorText || 'Start'); });
  return true;
};
// art: hoert, denkt, du (verstandener Satz), antwort, fehler. false = keine Anzeige offen
Sprechbild.prototype.sag = function (art, text, wer) {
  var s = this.s, self = this; if (!s) return false; s.stand = { art: art, text: text || '', wer: art === 'du' ? T('Du') : art === 'antwort' && !wer ? 'Home Assistant' : wer || '' }; clearTimeout(s.uhr);
  if (s.ersatz && text && art !== 'du') this.o.hinweis(text);
  this.schreib(s, s.stand); var ende = art === 'antwort' || art === 'fehler'; if (art === 'hoert') return true;
  s.uhr = setTimeout(function () { self.weg(s); }, !ende ? this.Z.denkt : s.spricht ? this.Z.spricht : Math.min(12000, 3000 + s.stand.text.length * 60)); return true;
};
Sprechbild.prototype.schreib = function (s, x) { if (s.strom) s.strom.write('data: ' + JSON.stringify(x) + '\n\n'); };
Sprechbild.prototype.pegel = function (p) { var s = this.s, t = Date.now(); if (!s || t - s.p < this.Z.pegel) return; s.p = t; this.schreib(s, { p: Math.round(Math.min(1, p * 6) * 100) / 100 }); };
// Antwort sprechen. fertig() kommt genau einmal, auch wenn es nicht geht
Sprechbild.prototype.sprich = function (adresse, fertig) {
  var s = this.s, self = this, o = this.o; if (!s || s.ersatz || s.spricht || !/^https?:\/\//.test(adresse)) return fertig();
  s.spricht = true; s.fertig = fertig; s.adresse = adresse; clearTimeout(s.uhr); s.uhr = setTimeout(function () { self.weg(s); }, this.Z.spricht);
  this.tonVorab(); o.tonBereit(!!s.tonAus).then(function () { if (self.s === s && s.spricht) self.schreib(s, { ton: true }); });
};
// Tonausgang schon umstellen, waehrend Home Assistant die Antwort noch spricht
Sprechbild.prototype.tonVorab = function () { var s = this.s; if (!s || s.ersatz || s.gestellt) return; s.gestellt = true; s.tonAus = this.o.tonAn(); };
Sprechbild.prototype.gesprochen = function (s) { var f = s.fertig, a = s.tonAus, w = s.film, t, ms = this.Z.tonFrist; s.spricht = false; s.fertig = s.tonAus = s.film = null; t = a && a(); if (f) f(); if (!w) return;
  // Erst den Tonausgang zurueck, sonst fehlt der Anfang des Films
  if (t && t.then) Promise.race([t, new Promise(function (r) { setTimeout(r, ms); })]).then(w, w); else w(); };
Sprechbild.prototype.weg = function (s, bleib) {
  clearTimeout(s.uhr); clearTimeout(s.frist); if (this.s === s) this.s = null; this.gesprochen(s);
  if (s.strom) { if (!bleib) this.schreib(s, { zu: true }); s.strom.end(); s.strom = null; }
};
Sprechbild.prototype.zu = function () { if (this.s) this.weg(this.s); };
// Verbindung der Seite (Server-Sent Events). false = Token gilt nicht
Sprechbild.prototype.verbinde = function (token, res) {
  var s = this.s, self = this; if (!s || s.token !== token || s.strom || s.ersatz) return false; clearTimeout(s.frist);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); s.strom = res; this.schreib(s, s.stand);
  res.on('close', function () { if (s.strom === res) { s.strom = null; if (self.s === s) self.weg(s); } }); return true;
};
// Ton der Antwort an die Seite. false = gibt es gerade nicht
Sprechbild.prototype.ton = function (token, res) {
  var s = this.s, self = this; if (!s || s.token !== token || !s.adresse) return false; var a = s.adresse, n = 0; s.adresse = null;
  function nein(t) { self.o.log('[sprache] Fehler beim Ton der Antwort:', t); if (!res.headersSent) { res.writeHead(502, { 'Access-Control-Allow-Origin': '*' }); res.end(); } else res.destroy(); }
  var q = (/^https/.test(a) ? https : http).get(a, function (r) {
    if (r.statusCode !== 200) { r.resume(); return nein('HTTP ' + r.statusCode); }
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    r.on('data', function (d) { n += d.length; if (n > self.Z.ton) q.abort(); }); r.on('aborted', function () { res.destroy(); }); r.pipe(res);
  }); q.setTimeout(10000, function () { q.abort(); }); q.on('error', function (e) { nein(e.code || 'Verbindung'); }); return true;
};
// Meldung der Seite { token, was: zu | dauer | gespielt | fehler }, bei dauer dazu s: Laenge der Antwort in Sekunden, kurz bevor sie beginnt
Sprechbild.prototype.meldung = function (m) {
  var s = this.s, self = this; if (!s || !m || m.token !== s.token) return false;
  if (m.was === 'zu') this.weg(s);
  else if (m.was === 'dauer') {
    if (!s.spricht || !(m.s >= this.Z.lang)) return true; if (!s.film && this.o.pause) s.film = this.o.pause();
    if (m.s * 1000 + 5000 > this.Z.spricht) { clearTimeout(s.uhr); s.uhr = setTimeout(function () { self.weg(s); }, Math.min(300, m.s) * 1000 + 5000); } // sehr lange Antworten nicht abschneiden
  } // kurze Antworten: Der LG macht den Film nur leiser
  else if ((m.was === 'gespielt' || m.was === 'fehler') && s.spricht) { if (m.was === 'fehler') this.o.log('[sprache] Fehler beim Abspielen'); this.gesprochen(s); clearTimeout(s.uhr); s.uhr = setTimeout(function () { self.weg(s); }, m.was === 'fehler' ? 5000 : this.Z.nach); }
  return true;
};
module.exports = { Sprechbild: Sprechbild };
