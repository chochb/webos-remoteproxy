'use strict';
// Shortcuts als Rad: Die Auswahl springt auf den Eintrag, in dessen Richtung der Finger wischt. Eintrag 0 steht oben, weiter im Uhrzeigersinn.
// Der Bezugspunkt liegt, wo der Finger aufsetzt, und wird ab LEINE hinterhergezogen: Aendert der Finger die Richtung, folgt die Auswahl sofort, auch beim Kreisen.
// Koordinaten wie touch.js: x nach rechts, y nach oben, Pad etwa 1220 breit.
var START = 140;   // Weg bis zum ersten Sprung; beim Klicken rutscht der Finger bis etwa 80
var LEINE = 200;   // groesster Abstand zum Bezugspunkt
var HALTEN = 0.12; // so weit (Anteil eines Feldes) ueber die Grenze hinaus bleibt der gewaehlte Eintrag, sonst flackert die Auswahl dazwischen
var TIPP_MS = 700; // so kurz muss ein Antippen sein; wer laenger auflegt, ueberlegt oder ruht nur
var LOST_MS = 300; // wie touch.js
// Nur Kreisen (Remotes mit Ring): Gezaehlt wird der Winkel um die Mitte, und nur aussen. Gerade Wische, Pfeile und ein ruhender Finger waehlen nichts
var MITTE = require('./tippen').MITTE, INNEN = 300, KERN = 160, GRAD = Math.PI / 180;
// KERN: Naeher an der Mitte gilt die Mitte des Rads (-1, schliesst). Beim Kreisen bleibt der Finger weiter draussen (gemessen ab 365), dazwischen aendert sich nichts
// Aus der Mitte nach aussen: ab RAUS gilt der Eintrag, bei dem der Finger liegt, und die Auswahl folgt ihm direkt, auch zurueck und quer durch die Mitte.
// Wo der Finger aufsetzt, ist egal: Der Daumen landet oft unterhalb der Mitte und zieht zuegig hindurch (C5, 25.12.2026: 4 von 13 Wischen, Abstand 342 bis 639). Bis 0.70.1 musste er dafuer 200 ms in der Mitte bleiben
var RAUS = 180;
var ANLAUF = 30 * GRAD; // bis zum ersten Eintrag; ein ruhender oder klickender Finger kommt nicht so weit
var STUFE = 60 * GRAD;  // hoechstens je weiterem Eintrag; ab sechs Eintraegen dreht sich die Auswahl genau mit dem Finger
var QUER = 0.7;         // kommt der Finger der Mitte so viel naeher oder ferner (Anteil am Bogen), wischt er und kreist nicht

function Rad() { this.wer = null; this.ref = null; this.zu = false; this.t = 0; this.weit = false; this.los = false; this.seit = 0; this.alt = false; this.ring = null; this.mitte = null; this.lage = null; }
Rad.prototype.end = function () { this.wer = null; this.ref = null; this.zu = false; this.weit = false; this.alt = false; this.ring = null; this.mitte = null; this.lage = null; };
// Liefert -1, 0 oder 1: Eintrag gegen oder im Uhrzeigersinn weiter
Rad.prototype.kreis = function (p, n) {
  var stufe = Math.min(2 * Math.PI / n, STUFE);
  var x = p.x - MITTE.x, y = p.y - MITTE.y, r = Math.sqrt(x * x + y * y), w = Math.atan2(x, y), k = this.ring, d; if (r < INNEN) { this.ring = null; return 0; }
  if (!k) { this.ring = { w: w, r: r, an: false }; return 0; }
  d = w - k.w; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  if (!k.an && Math.abs(r - k.r) > 60 && Math.abs(r - k.r) > QUER * Math.abs(d) * r) { this.ring = { w: w, r: r, an: false }; return 0; }
  if (Math.abs(d) < (k.an ? stufe : ANLAUF)) return 0;
  this.ring = { w: k.an ? k.w + (d > 0 ? stufe : -stufe) : w, r: r, an: true }; return d > 0 ? 1 : -1;
};
// Finger in der Mitte, r: Abstand. true = nach aussen gewischt, lage ist dann der Punkt, um den die Richtung zaehlt
Rad.prototype.raus = function (p, r) {
  var m = this.mitte, x = p.x - m.x, y = p.y - m.y, w = Math.sqrt(x * x + y * y); m.r = Math.min(m.r, r);
  if (r >= RAUS && (!m.erst || w >= START && (m.r < KERN || r - m.r > w / 2))) { this.lage = m.erst ? m : MITTE; this.mitte = null; return true; }
  return false;
};
// Echte Taste bei aufliegendem Finger: bis zum Abheben nichts mehr verstellen
Rad.prototype.button = function (addr, ev) { if (ev.down && this.ref && this.wer === addr) this.zu = true; };
// Eintrag in Richtung dx, dy bei n Eintraegen; jetzt: gewaehlter Eintrag, -1 = Mitte
function feld(dx, dy, n, jetzt) {
  var w = (Math.atan2(dx, dy) / (2 * Math.PI) + 1) * n, i = Math.round(w) % n, ab; if (jetzt < 0) return i; ab = Math.abs(w % n - jetzt); ab = Math.min(ab, n - ab);
  return i !== jetzt && ab < 0.5 + HALTEN ? jetzt : i;
}
// los ist danach true, wenn der Finger mit dieser Meldung nach einem Wisch oder kurzen Antippen abhob, ohne dass eine Taste oder ein zweiter Finger dazwischenkam
// alt setzt das Menue: Der Finger lag schon auf, bevor das Rad zu sehen war, dann ist es kein Antippen
// Meldung der Remote addr. Liefert den Eintrag, auf dem die Auswahl stehen soll (jetzt = unveraendert)
// ring: Diese Remote waehlt nur durch Kreisen und durch Wischen aus der Mitte. Abheben in der Mitte schliesst, auch nach kurzem Auflegen; auf dem Ring startet es nur nach dem Kreisen
Rad.prototype.touch = function (addr, t, n, jetzt, ring) {
  var f = t.fingers.filter(function (x) { return x.pressure > 0; }), zeit = Date.now(), p = f[0], dx, dy, w; this.los = false;
  if (this.wer !== null && zeit - this.t > LOST_MS) this.end();
  if (this.wer !== null && this.wer !== addr) return jetzt; // eine andere Remote wischt gerade
  if (!f.length) { this.los = !!this.ref && !this.zu && (ring ? this.mitte ? this.weit || !this.alt : this.weit && jetzt >= 0 : this.weit || !this.alt && zeit - this.seit <= TIPP_MS); this.end(); return jetzt; }
  this.t = zeit; this.wer = addr; if (f.length > 1) this.zu = true;
  var neu = !this.ref; if (neu) { this.ref = { x: p.x, y: p.y }; this.seit = zeit; }
  if (this.zu) return jetzt;
  if (ring) {
    dx = p.x - MITTE.x; dy = p.y - MITTE.y; w = Math.sqrt(dx * dx + dy * dy);
    if (!this.mitte && w < (neu ? INNEN : KERN)) { this.mitte = { x: p.x, y: p.y, r: w, erst: neu }; this.lage = null; }
    if (this.mitte) { this.ring = null; if (!this.raus(p, w) && this.mitte) return -1; }
    if (this.lage) { this.weit = true; return feld(p.x - this.lage.x, p.y - this.lage.y, n, jetzt); }
    w = this.kreis(p, n); if (!w) return jetzt;
    this.weit = true; return jetzt < 0 ? feld(dx, dy, n, -1) : (jetzt + w + n) % n; // aus der Mitte: der Eintrag, neben dem der Finger liegt
  }
  dx = p.x - this.ref.x; dy = p.y - this.ref.y; w = Math.sqrt(dx * dx + dy * dy); if (w < START) return jetzt;
  this.weit = true; if (w > LEINE) this.ref = { x: p.x - dx * LEINE / w, y: p.y - dy * LEINE / w };
  return feld(dx, dy, n, jetzt);
};
module.exports = { Rad: Rad, feld: feld, START: START };
