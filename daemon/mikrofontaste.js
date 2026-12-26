'use strict';
// Mikrofon-Taste in der Tastatur des LG: Sie startet LGs eigene Spracheingabe, und die hoert die Siri Remote nicht. Dann zeigt der LG,
// wie das Diktat geht. Eine Schnittstelle dafuer gibt es nicht, nur eine Zeile im Systemprotokoll. Gelesen wird allein, was in den
// zwei Sekunden nach OK bei offener Tastatur dazukommt. Der Inhalt (auch getippter Text) wird nur durchsucht, nie gemerkt oder ausgegeben.
var fs = require('fs');
var ZEILE = 'SWITCHPLUGIN {"STATE_CHANGE":"STTPlugin"}', WANN = [300, 700, 1200, 2000], MAX = 1024 * 1024;
// o: gefunden(), datei, wann (Test)
function Mikrofontaste(o) { this.o = o; this.datei = o.datei || '/var/log/messages'; this.t = []; }
// OK wurde gedrueckt, waehrend die Tastatur offen ist
Mikrofontaste.prototype.ok = function () {
  var self = this, ab; this.t.forEach(clearTimeout);
  try { ab = fs.statSync(this.datei).size; } catch (e) { this.t = []; return; } // andere Fernseher: kein Protokoll, kein Hinweis
  this.t = (this.o.wann || WANN).map(function (ms) { return setTimeout(function () { if (self.steht(ab)) { self.t.forEach(clearTimeout); self.t = []; self.o.gefunden(); } }, ms); });
};
Mikrofontaste.prototype.steht = function (ab) {
  var fd = null;
  try {
    fd = fs.openSync(this.datei, 'r'); var g = fs.fstatSync(fd).size; if (g < ab) ab = 0; // inzwischen neu begonnen
    ab = Math.max(ab, g - MAX); var b = Buffer.alloc(g - ab), n = b.length ? fs.readSync(fd, b, 0, b.length, ab) : 0;
    return b.slice(0, n).indexOf(ZEILE) >= 0;
  } catch (e) { return false; } finally { if (fd !== null) fs.closeSync(fd); }
};
module.exports = { Mikrofontaste: Mikrofontaste, ZEILE: ZEILE };
