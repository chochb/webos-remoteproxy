'use strict';
// Lauter und Leiser an ein Audiosystem am ARC. Der LG gibt sie ihm per HDMI-CEC weiter, auf webOS 4 nur zwei Schritte je Sekunde (gemessen: 0,5 s,
// Sonos Arc), und reiht alles Weitere ein: Nach dem Loslassen lief der Ton noch Sekunden weiter, und die Gegentaste kam erst am Ende der Reihe dran.
// Deshalb hier nur so schnell senden, wie es ankommt. Halten ueberspringt, was zu frueh kommt; ein Tippen wartet, hoechstens eines, das letzte gilt.
// sende(key) -> ok, an() -> Ton geht an ein Audiosystem am ARC, ms (Test)
var TAKT_MS = 520;
function Lautakt(o) { this.o = o; this.ms = o.ms || TAKT_MS; this.zuletzt = -Infinity; this.wartet = null; this.t = null; }
// halten: Wiederholung beim Halten. null: uebersprungen
Lautakt.prototype.send = function (key, halten) {
  var self = this, rest = this.zuletzt + this.ms - (this.o.jetzt || Date.now)();
  if (rest > this.ms) rest = 0; // Uhr zurueckgestellt
  if (!this.o.an()) { this.leer(); return this.o.sende(key); }
  if (halten && this.wartet) return null;
  if (rest <= (halten ? this.ms / 25 : 0)) { this.leer(); return this.raus(key); }
  if (halten) return null;
  this.leer(); this.wartet = key;
  this.t = setTimeout(function () { var k = self.wartet; self.wartet = null; self.raus(k); }, Math.min(rest, this.ms));
  return true;
};
Lautakt.prototype.raus = function (key) { this.zuletzt = (this.o.jetzt || Date.now)(); return this.o.sende(key); };
Lautakt.prototype.leer = function () { clearTimeout(this.t); this.wartet = null; };
module.exports = { Lautakt: Lautakt };
