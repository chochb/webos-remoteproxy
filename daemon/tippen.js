'use strict';
// Touchpad antippen (beruehren, nicht druecken) als eigene Tasten, je Remote: fuenf Felder, je einfach, doppelt und halten.
// Grenzen an 962 Beruehrungen vom C5 geprueft (23.12.2026, niemand hat dabei absichtlich getippt): 3 galten als Tippen, ohne ABSTAND waren es 18,
// 9 als Halten, alle im Feld unten, wo der Daumen ruht. Nach einem Druck auf OK federt der Finger oft 20 ms spaeter noch einmal kurz auf, daher der Abstand.
// Gelockert am 25.12.2026, weil Tipper oft nicht griffen: 142 kurze Klicks aus derselben Messung passten vorher zu 47 % in Dauer und Weg, jetzt zu 82 %. Ungewollt loesen 8 statt 2 Beruehrungen aus
var MIN_MS = 30, MAX_MS = 400; // Dauer beim Antippen
var WEG = 120;      // so weit darf der Finger dabei rutschen. Beginnt vorher ein Wisch (finger.js), zaehlt es trotzdem nicht. Muss unter dem ersten Schritt der Pfeiltasten bleiben (settings.SPEEDS)
// Halten: so lange aufliegen und ab SETZEN_MS fast still. Beim Aufsetzen gibt die Fingerkuppe nach, die Position wandert dabei 30 bis 80, danach nur noch 2 bis 15 (28 ruhende Beruehrungen vom C5).
// Unten ruht der Daumen, dort muss er von Anfang an still liegen
var HALT_MS = 600, HALT_WEG = 25, SETZEN_MS = 200;
var ABSTAND = 400, ABSTAND_FINGER = 150; // Ruhe nach einer Taste, nach einem Wisch oder Auflegen. War beides gleich lang, scheiterte nach einem misslungenen Antippen auch der schnelle zweite Versuch
var LOST_MS = 300;  // wie touch.js
var MITTE = { x: -340, y: -400 }, RADIUS = 300; // Mitte wie in finger.js, das Touchpad reicht rund 610 weit
// 1. Gen (schwarz), A1513 am C5 gemessen, 25.12.2026: x etwa -1705 bis -200, y -1074 bis 547. Die Wege sind gleich dicht (rund 40 je mm), nur die Flaeche ist groesser und liegt anders
var SCHWARZ = { x: -955, y: -265 }, RADIUS1 = 380;
var DOPPELT_MS = 350, DOPPELT_WEG = 250; // ein zweites Antippen so bald und so nah gehoert zum Feld des ersten, auch wenn es knapp daneben liegt
var FELDER = ['Links', 'Oben', 'Rechts', 'Unten', 'Mitte'];
function feld(x, y, gen1) {
  var m = gen1 ? SCHWARZ : MITTE, dx = x - m.x, dy = y - m.y; if (Math.sqrt(dx * dx + dy * dy) < (gen1 ? RADIUS1 : RADIUS)) return 'Mitte';
  return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'Rechts' : 'Links' : dy > 0 ? 'Oben' : 'Unten';
}
function weit(a, x, y) { return Math.sqrt((x - a.x) * (x - a.x) + (y - a.y) * (y - a.y)); }

// auf(addr, feld): Finger setzt auf. verworfen(addr, text): kurze Beruehrung, die nicht zaehlte, fuers ausfuehrliche Protokoll
// gen1(addr): Ist das eine schwarze Remote?
function Tippen(auf, gen1) { this.r = {}; this.auf = auf; this.gen1 = gen1 || function () { return false; }; }
Tippen.prototype.von = function (addr) { return this.r[addr] || (this.r[addr] = { ab: 0, t: 0, x: 0, y: 0, max: 0, feld: null, nein: false, zuletzt: 0, taste: 0, ruhe: 0, grund: '', lage: null, still: 0, tipp: null, tasten: {} }); };
// Diese Beruehrung zaehlt nicht (Taste, Wisch ging schon raus, Menue offen)
Tippen.prototype.nein = function (addr, grund) { var s = this.von(addr); if (!s.nein) s.grund = grund || ''; s.nein = true; };
Tippen.prototype.button = function (addr, ev) { var s = this.von(addr); this.nein(addr); s.taste = Date.now(); if (ev.down) s.tasten[ev.name] = 1; else delete s.tasten[ev.name]; };
Tippen.prototype.weg = function (addr) { delete this.r[addr]; };
// Liefert { feld, lang }, wenn mit dieser Meldung ein Antippen endete oder ein Halten lange genug dauert, sonst null
Tippen.prototype.touch = function (addr, t) {
  var s = this.von(addr), jetzt = Date.now(), f = t.fingers.filter(function (x) { return x.pressure > 0; }), p = f[0], d, v;
  if (s.ab && jetzt - s.t > LOST_MS) { s.zuletzt = s.t; s.ab = 0; } // Verbindung stockte: Diese Beruehrung zaehlt nicht
  if (!f.length) {
    if (!s.ab) return null;
    d = jetzt - s.ab; s.ab = 0; if (!s.nein && (d < MIN_MS || d > MAX_MS)) this.nein(addr, d < MIN_MS ? 'zu kurz' : 'zu lang');
    if (s.nein) { s.zuletzt = jetzt; if (s.grund && d <= 700 && s.max <= 250 && this.verworfen) this.verworfen(addr, 'Tippen' + s.feld + ' zaehlt nicht, ' + s.grund + ': ' + d + ' ms, Weg ' + Math.round(s.max) + ', Ruhe davor ' + Math.min(s.ruhe, 9999) + ' ms'); return null; }
    s.tipp = { x: s.x, y: s.y, t: jetzt, feld: s.feld }; return { feld: s.feld, lang: false };
  }
  if (!s.ab) {
    v = s.tipp; s.ab = jetzt; s.x = p.x; s.y = p.y; s.max = 0; s.nein = false; s.grund = ''; s.lage = null; s.still = 0; s.ruhe = jetzt - Math.max(s.zuletzt, s.taste);
    if (Object.keys(s.tasten).length || jetzt - s.taste < ABSTAND) this.nein(addr, 'gleich nach einer Taste'); else if (jetzt - s.zuletzt < ABSTAND_FINGER) this.nein(addr, 'gleich nach einer Beruehrung');
    s.feld = v && jetzt - v.t < DOPPELT_MS && weit(v, p.x, p.y) < DOPPELT_WEG ? v.feld : feld(p.x, p.y, this.gen1(addr));
    if (!s.nein && this.auf) this.auf(addr, s.feld);
  }
  s.t = jetzt; s.max = Math.max(s.max, weit(s, p.x, p.y)); if (f.length > 1) this.nein(addr, 'zweiter Finger'); else if (s.max > WEG) this.nein(addr, 'zu weit');
  if (!s.lage && jetzt - s.ab >= SETZEN_MS) s.lage = { x: p.x, y: p.y }; if (s.lage) s.still = Math.max(s.still, weit(s.lage, p.x, p.y));
  if (s.nein || jetzt - s.ab < HALT_MS) return null;
  d = (s.feld === 'Unten' ? s.max : s.still) <= HALT_WEG;
  this.nein(addr, d ? '' : 'beim Halten gerutscht'); return d ? { feld: s.feld, lang: true } : null; // einmal je Beruehrung
};
module.exports = { MITTE: MITTE, SCHWARZ: SCHWARZ, Tippen: Tippen, FELDER: FELDER, feld: feld, MAX_MS: MAX_MS };
