'use strict';
// Wischen auf dem Touchpad als Pfeiltasten. Gibt dieselben Ereignisse aus wie die echten Tasten
// ({ name: 'Up', down: true }), der Router waehlt damit wie gewohnt LG oder Apple TV.
// Nach dem letzten Schritt bleibt die Taste gedrueckt, bis der Finger abhebt: So wiederholt der Mapper den Pfeil beim Liegenlassen.
// Koordinaten: x nach rechts, y nach oben, Pad etwa 1220 breit.
var FIRST = 200;  // Weg bis zum ersten Schritt; beim Klicken rutscht der Finger vorher bis etwa 80
var NEXT = 250;   // Weg je weiterem Schritt
var AXIS = 1.3;   // so viel laenger muss die Hauptrichtung sein, sonst (schraeg) abwarten
var LOST_MS = 300; // aufliegend kommt alle 10 ms eine Meldung; bleibt sie aus, gilt der Finger als abgehoben

// emit(ev): Tastenereignis
function Touch(emit) { this.first = FIRST; this.next = NEXT; this.hold = true; this.emit = emit; this.ref = null; this.dir = null; this.moved = false; this.locked = false; this.t = null; }
Touch.prototype.up = function () { var d = this.dir; this.dir = null; if (d) this.emit({ name: d, down: false }); };
// Finger weg oder Verbindung getrennt
Touch.prototype.end = function () { clearTimeout(this.t); this.up(); this.ref = null; this.moved = false; this.locked = false; };
// Echte Taste oder zweiter Finger: Wischen bis zum Abheben sperren
Touch.prototype.lock = function () { this.up(); this.locked = true; };
// Ohne Finger auf dem Pad nichts sperren, sonst fiele nach z. B. Lauter der naechste Wisch aus
Touch.prototype.button = function (ev) { if (ev.down && this.ref) this.lock(); };
Touch.prototype.touch = function (t) {
  var f = t.fingers.filter(function (x) { return x.pressure > 0; }), self = this;
  if (!f.length) return this.end();
  clearTimeout(this.t); this.t = setTimeout(function () { self.end(); }, LOST_MS);
  if (f.length > 1) this.lock();
  if (this.locked) return;
  var p = f[0]; if (!this.ref) { this.ref = { x: p.x, y: p.y }; return; }
  var dx = p.x - this.ref.x, dy = p.y - this.ref.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < (this.moved ? this.next : this.first) || Math.max(ax, ay) < AXIS * Math.min(ax, ay)) return;
  this.up();
  this.dir = ax > ay ? (dx > 0 ? 'Right' : 'Left') : (dy > 0 ? 'Up' : 'Down');
  this.ref = { x: p.x, y: p.y }; this.moved = true;
  this.emit({ name: this.dir, down: true });
  if (!this.hold) this.up(); // kein Wiederholen beim Liegenlassen
};
module.exports = { Touch: Touch, FIRST: FIRST, NEXT: NEXT };
