'use strict';
// Nach dem Einschalten: gewaehlte App oder gewaehlten Eingang oeffnen (Einstellung "start", leer = wie am LG eingestellt).
// Eingeschaltet heisst: aus dem Standby nach "Active". Bildschirm aus und Bildschirmschoner zaehlen nicht.
// Gestartet wird erst nach "Active": Glasshouse prueft genau dann, was vorn ist, und oeffnet seine Startseite sonst nachtraeglich darueber.
var ZU = /Standby|Suspend|Power Off/, HOME = /^com\.(tvweb\.home(input)?|webos\.app\.(home|fullhome|livetv))$/;
// Grund laut tvpower: hdmiCec = ein Geraet hat den LG geweckt und zeigt sich selbst, alwaysOn = LGs Dauerbetrieb, niemand schaut
var NICHT = /^(hdmiCec|alwaysOn)$/;

// o: log, ziel() -> Aktion oder '', app() -> App-ID, die danach vorn sein soll, starte(aktion, cb(Fehler)), zeige(cb(Fehler)): nur diese App nach vorn,
// grund(cb): Einschaltgrund, frisch() -> true, wenn der LG selbst gerade erst gestartet ist (nur einmal je Start), ruhe/fenster in ms (Test)
function Start(o) {
  this.o = o; this.war = null; this.scharf = false; this.vorn = null; this.warum = ''; this.uhr = null; this.offen = null; this.lauf = 0;
}
Start.prototype.power = function (m) {
  if (m.reason && /Power On/.test(m.processing || '')) this.warum = m.reason;
  if (ZU.test(m.state)) { this.war = 'aus'; this.scharf = true; if (!/Power On/.test(m.processing || '')) { this.warum = ''; this.ende(); } return; }
  if (m.processing) return; // z. B. gerade beim Ausschalten
  var erst = this.war === null; this.war = 'an';
  if (this.scharf) { this.scharf = false; this.an(false); }
  else if (erst && this.o.ziel() && this.o.frisch()) this.an(true);
};
// kalt: Der Daemon kam erst nach dem Bild. Dann nur eine Startseite ersetzen, nichts, was schon jemand geoeffnet hat
Start.prototype.an = function (kalt) {
  var self = this, lauf = ++this.lauf; if (!this.o.ziel()) return;
  clearTimeout(this.uhr); this.offen = { kalt: kalt, n: 0, bis: Date.now() + (this.o.fenster || 8000) };
  function los() { self.uhr = setTimeout(function () { if (lauf === self.lauf && self.offen) { self.offen.bereit = true; self.pruefe(); } }, self.o.ruhe || 400); }
  function weiter(g) {
    if (lauf !== self.lauf || !self.offen) return;
    if (NICHT.test(g || '')) { self.o.log('[start] eingeschaltet durch', g, '-> nichts geoeffnet'); return self.ende(); }
    los();
  }
  if (this.warum) weiter(this.warum); else this.o.grund(weiter);
};
Start.prototype.ende = function () { this.lauf++; clearTimeout(this.uhr); this.offen = null; };
// Taste gedrueckt: Ab jetzt entscheidet, wer die Fernbedienung hat
Start.prototype.taste = function () { if (this.offen) { this.o.log('[start] Taste gedrueckt, kein weiteres Oeffnen'); this.ende(); } };
Start.prototype.fg = function (app) { this.vorn = app; if (this.offen && this.offen.bereit) this.pruefe(); };
Start.prototype.pruefe = function () {
  var self = this, f = this.offen, ziel = this.o.ziel(); if (!f || !ziel) return;
  if (Date.now() > f.bis) return this.ende();
  var da = this.vorn === this.o.app(), home = HOME.test(this.vorn || '');
  if (f.n) { if (da || !home || f.n > 2) return; } // danach nur noch gegen eine Startseite, die sich darueberlegt
  else if (f.kalt && !home) return;
  function fertig(e) { self.o.log('[start]', ziel, e ? 'Fehler: ' + e : 'geoeffnet', '| vorher', self.vorher || 'leer'); }
  this.vorher = this.vorn; f.n++;
  if (f.n > 1) this.o.zeige(fertig); else if (!da || ziel.indexOf('ATV:') === 0) this.o.starte(ziel, fertig);
};
module.exports = { Start: Start };
