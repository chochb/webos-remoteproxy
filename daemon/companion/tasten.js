'use strict';
// Tasten der Siri Remote an den Apple TV: ueber die Companion-Verbindung mit echtem Druecken und Loslassen,
// ohne Verbindung wie bisher ueber den CEC-Mapper. Gleiche Schnittstelle wie lgkeys.Mapper (button, release).
// Langes Druecken wertet der Apple TV selbst aus (TV: Kontrollzentrum, Zurueck: Startbildschirm).
var KEY = { Up: 'UP', Down: 'DOWN', Left: 'LEFT', Right: 'RIGHT', Select: 'ENTER', Back: 'BACK', TV: 'HOME', PlayPause: 'PLAY',
  VolUp: 'VOLUMEUP', VolDown: 'VOLUMEDOWN' }; // Lautstaerke nur, wenn der Router sie herschickt (atvTon). Halten wiederholt der Apple TV selbst; per CEC geht sie nicht, ohne Verbindung faellt sie weg
var MAX_MS = 10000; // dann in jedem Fall loslassen

// o: link, cec (Mapper), direkt(name) -> diese Taste jetzt an den Apple TV, onSent(key), max (Test)
function Tasten(o) { this.o = o; this.held = {}; }
Tasten.prototype.release = function (name) {
  var h = this.held[name]; if (h) { clearTimeout(h.t); delete this.held[name]; this.o.link.key(h.key, false); }
  this.o.cec.release(name);
};
Tasten.prototype.button = function (ev) {
  var self = this, key = Object.prototype.hasOwnProperty.call(KEY, ev.name) ? KEY[ev.name] : null;
  if (!ev.down) { if (this.held[ev.name]) return this.release(ev.name); return this.o.cec.button(ev); }
  this.release(ev.name);
  if (!key || !this.o.direkt(ev.name) || !this.o.link.key(key, true)) return this.o.cec.button(ev);
  this.held[ev.name] = { key: key, t: setTimeout(function () { self.o.link.key(key, false); }, this.o.max || MAX_MS) };
  this.o.onSent(key);
};
module.exports = { Tasten: Tasten };
