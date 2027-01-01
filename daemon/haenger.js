'use strict';
// Verhakter Bluetooth-Stack (OLED C9, webOS 4, 28.12.2026): Die Remote verbindet sich, der LG richtet sie aber nicht ein und trennt sie nach 3 s,
// immer wieder. Ausloeser: Beim Einschalten riss die erste Verbindung ab, waehrend der LG die Verschluesselung startete (0x2019 auf eine schon
// getrennte Verbindung). Danach verschluesselt er nie wieder. Nur ein Neustart des Bluetooth-Dienstes half. Erkannt an MAL solchen Verbindungen hintereinander, hoechstens einmal je PAUSE.
var MAL = 3, KURZ = 6000, FENSTER = 60000, PAUSE = 2 * 60000;
// o: log, darf() -> jetzt erlaubt (keine Kopplung, LG an), neustart(), jetzt() (Test)
function Haenger(o) { this.o = o; this.jetzt = o.jetzt || Date.now; this.seit = {}; this.l = {}; this.zuletzt = -PAUSE; }
// Bei jeder link-Meldung
Haenger.prototype.link = function (d) {
  var a = d.address, t = this.jetzt(), l; if (!a) return;
  if (d.ready) { this.l[a] = []; this.seit[a] = 0; return; }
  if (d.connected) { this.seit[a] = this.seit[a] || t; return; }
  var s = this.seit[a]; this.seit[a] = 0; if (!s) return;
  if (t - s > KURZ || !this.o.darf(a)) { this.l[a] = []; return; }
  l = this.l[a] = (this.l[a] || []).filter(function (x) { return t - x < FENSTER; }).concat(t);
  if (l.length < MAL || t - this.zuletzt < PAUSE) return;
  this.zuletzt = t; this.l[a] = []; this.o.log('[haenger] LG trennt die Remote', MAL + '-mal nach kurzer Zeit, Bluetooth startet neu'); this.o.neustart();
};
module.exports = { Haenger: Haenger };
