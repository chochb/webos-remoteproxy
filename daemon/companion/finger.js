'use strict';
// Echtes Wischen am Apple TV: Der Finger auf dem Touchpad geht als Fingerbewegung an den Apple TV, Schwung und Richtung macht er selbst.
// Darum laeuft es auch nicht durch die Drehung im App-Umschalter (atvkeys.Switcher), die gilt nur fuer Wischen als Pfeiltasten.
var MITTE = { x: -340, y: -400 }, BREITE = 1220; // am Geraet gemessen, y nach oben
var START = 90;     // ab diesem Weg immer senden: beim Klicken rutscht der Finger bis etwa 80
// Schon frueher, wenn der Finger leicht aufliegt und in Fahrt ist. Beim Klicken drueckt er mehr, bleibt liegen oder bremst gleich wieder (48 Klicks und 291 Wische am C5, 23.12.2026)
var FRUEH_WEG = 30, FRUEH_DRUCK = 30, FRUEH_SCHRITT = 10, FRUEH_ZWEI = 26;
var SEQ_MS = 0.5026; // Zaehler der Remote: rund 19,9 Schritte je 10 ms (am C5 ueber 6 s gemessen). Er sagt, wann der Finger dort war, auch wenn Bluetooth stockt
var LOST_MS = 300;  // wie touch.js
var RUHE_MS = 350, RUHE_WEG = 40; // so lange liegt der Finger nach dem Wischen still: ab da Pfeiltaste halten
var HALT_WEG = 150; // so weit muss er dafuer gewischt haben
// Gleiche Stufe, gleiches Tempo wie bei den Pfeiltasten am LG: next ist dort der Fingerweg je Schritt (settings.SPEEDS). Am C5 abgestimmt:
// Der halbe Fingerweg entspricht am Apple TV dem Schrittweg 350, seit 0.42.1 ist das Stufe 3 (Normal)
function faktor(next) { return 0.5 * 350 / next; }

// o: sende(x, y, 'down'|'move'|'up', zeit) -> bool (zeit: wie Date.now(), mit Bruchteilen), aktiv() -> Apple TV wird gerade direkt gesteuert, beginn(), taste(ev) -> Pfeiltaste wie touch.Touch, platz: { wer } gemeinsam fuer alle Remotes
function Finger(o) { this.o = o; this.faktor = 0.5; this.ref = null; this.an = false; this.zu = false; this.pos = null; this.t = null; this.basis = null; this.zeit = 0; this.hold = true; this.letzte = []; this.start = null; this.ruhe = null; this.dir = null; }
// Zeitpunkt der Meldung nach der Uhr der Remote, nie rueckwaerts.
Finger.prototype.wann = function (seq) {
  var jetzt = Date.now(), z = jetzt, b = this.basis;
  if (typeof seq === 'number') {
    if (b) { z = b.zeit + ((seq - b.seq) & 0xffff) * SEQ_MS; if (z > jetzt || jetzt - z > 100) { z = jetzt; b = null; } }
    if (!b) this.basis = { seq: seq, zeit: jetzt };
  }
  return this.zeit = Math.max(z, this.zeit);
};
// Pfeiltaste loslassen, die beim Liegenlassen gehalten wird
Finger.prototype.frei = function () { var d = this.dir; this.dir = null; if (d) this.o.taste({ name: d, down: false }); };
// Liegt der Finger nach dem Wischen still: Fingerbewegung beenden und den Pfeil in Wischrichtung halten, der Mapper wiederholt ihn
Finger.prototype.liegt = function (p) {
  var dx = p.x - this.start.x, dy = p.y - this.start.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (!this.hold || !this.o.taste || Math.max(ax, ay) < HALT_WEG) return;
  this.los(); this.dir = ax > ay ? (dx > 0 ? 'Right' : 'Left') : (dy > 0 ? 'Up' : 'Down');
  this.o.taste({ name: this.dir, down: true });
};
// zeit: beim Abheben der Zeitpunkt der Remote. Ohne: sofort beenden (Klick, zweiter Finger, Menue)
Finger.prototype.los = function (zeit) {
  if (!this.an) return; this.an = false; this.o.platz.wer = null;
  this.o.sende(this.pos.x, this.pos.y, 'up', zeit || Math.max(Date.now(), this.zeit));
};
Finger.prototype.end = function (zeit) {
  clearTimeout(this.t); this.los(zeit); this.frei();
  this.start = this.ruhe = null; this.letzte = []; this.ref = null; this.zu = false; this.basis = null;
};
Finger.prototype.lock = function () { this.los(); this.frei(); this.zu = true; };
Finger.prototype.button = function (ev) { if (ev.down && this.ref) this.lock(); };
// Punkt des Fingers auf der Flaeche des Apple TV (0 bis 1000, y nach unten). Jeder Wisch beginnt in der Mitte, egal wo der Finger aufsetzt:
// Wische nach rechts setzen am linken Rand auf, und ein Finger am Rand kann als Druck in diese Richtung gelten. Nur ueber Faktor 0,5 rueckt der Anfang
// zum Aufsetzpunkt hin, sonst reichte die Flaeche nicht.
Finger.prototype.punkt = function (p) {
  var s = 1000 / BREITE, r = this.ref, f = this.faktor, k = f > 0.5 ? 2 * f - 0.95 : 0; // 0.05 mehr als noetig: etwas Luft zum Rand
  function g(v) { return Math.max(0, Math.min(1000, Math.round(v))); }
  // Anfang erst auf die Flaeche begrenzen, sonst ginge ueber Faktor 1 am Rand der erste Teil des Wischs verloren
  return { x: g(g(500 + (r.x - MITTE.x) * k * s) + (p.x - r.x) * f * s), y: g(g(500 - (r.y - MITTE.y) * k * s) - (p.y - r.y) * f * s) };
};
// Beginnt mit dieser Meldung ein Wisch? letzte: die Meldungen davor
Finger.prototype.beginnt = function (p) {
  function w(a, b) { return Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
  var l = this.letzte, n = l.length, weg = w(this.ref, p); if (weg >= START) return true;
  return weg >= FRUEH_WEG && n > 1 && p.pressure <= FRUEH_DRUCK && w(l[n - 2], l[n - 1]) >= FRUEH_SCHRITT && w(l[n - 1], p) >= Math.max(FRUEH_SCHRITT, 0.6 * w(l[n - 2], l[n - 1])) && w(l[n - 2], p) >= FRUEH_ZWEI;
};
Finger.prototype.touch = function (t) {
  var f = t.fingers.filter(function (x) { return x.pressure > 0; }), self = this, p = f[0], q, z;
  if (!f.length) return this.end(this.an ? this.wann(t.seq) : 0);
  clearTimeout(this.t); this.t = setTimeout(function () { self.end(); }, LOST_MS);
  if (!this.ref) { this.ref = { x: p.x, y: p.y }; this.start = this.ref; }
  z = this.wann(t.seq);
  if (this.zu) return;
  if (f.length > 1 || !this.o.aktiv()) return this.lock();
  if (!this.ruhe || Math.max(Math.abs(p.x - this.ruhe.x), Math.abs(p.y - this.ruhe.y)) > RUHE_WEG) this.ruhe = { x: p.x, y: p.y, t: Date.now() };
  if (this.dir) { // Finger liegt; bewegt er sich weiter, beginnt ein neuer Wisch
    if (Math.max(Math.abs(p.x - this.ref.x), Math.abs(p.y - this.ref.y)) < START) return;
    this.frei(); this.ref = this.start = { x: p.x, y: p.y }; this.letzte = []; return;
  }
  if (this.an && Date.now() - this.ruhe.t >= RUHE_MS) { this.ruhe.t = Date.now(); this.liegt(p); if (this.dir) { this.ref = { x: p.x, y: p.y }; return; } }
  if (!this.an) {
    if (!this.beginnt(p)) { this.letzte = this.letzte.slice(-1).concat({ x: p.x, y: p.y }); return; }
    if (this.o.platz.wer) return this.lock(); // eine andere Remote wischt gerade
    this.ref = { x: p.x, y: p.y }; // von hier an, sonst begaenne jeder Wisch mit einem Sprung
    this.pos = this.punkt(p); if (!this.o.sende(this.pos.x, this.pos.y, 'down', z)) return this.lock();
    this.an = true; this.o.platz.wer = this; if (this.o.beginn) this.o.beginn();
  }
  q = this.punkt(p); if (q.x === this.pos.x && q.y === this.pos.y) return;
  this.pos = q; if (!this.o.sende(q.x, q.y, 'move', z)) this.lock();
};

// Eine Beruehrung geht vom Aufsetzen bis zum Abheben ganz an die Pfeiltasten (touch.Touch) oder ganz an den Finger.
// echt() -> bool und pfeil() -> bool: was beim Aufsetzen gilt; keins von beiden: nichts
function Weiche(pfeile, finger, o) { this.pfeile = pfeile; this.finger = finger; this.o = o; this.ziel = null; this.auf = false; this.zuletzt = 0; }
Weiche.prototype.touch = function (t) {
  var da = t.fingers.some(function (x) { return x.pressure > 0; }), jetzt = Date.now();
  if (da && (!this.auf || jetzt - this.zuletzt > LOST_MS)) this.ziel = this.o.echt() ? this.finger : this.o.pfeil() ? this.pfeile : null;
  this.auf = da; this.zuletzt = jetzt; if (this.ziel) this.ziel.touch(t); if (!da) this.ziel = null;
};
Weiche.prototype.button = function (ev) { this.pfeile.button(ev); this.finger.button(ev); };
Weiche.prototype.end = function () { this.pfeile.end(); this.finger.end(); this.ziel = null; this.auf = false; };
module.exports = { Finger: Finger, Weiche: Weiche, faktor: faktor, START: START };
