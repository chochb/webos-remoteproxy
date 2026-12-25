'use strict';
// PIN des Apple TV aus dem Bild des HDMI-Eingangs lesen (LG-Dienst capture, BMP 1920x1080).
// tvOS zeigt vier graue Felder an fester Stelle mit weissen Ziffern (Systemschrift). Im Zweifel null: dann tippt man sie ein.
var FELD = { x: [730, 850, 970, 1090], y: 450, w: 100, h: 180 }, W = 1920, H = 1080;
var ZEILEN = 24, SPALTEN = 20;

// Unkomprimiertes BMP mit 24 oder 32 Bit -> Funktion hell(x, y) 0..255
function bmp(b) {
  if (b.length < 54 || b.toString('latin1', 0, 2) !== 'BM') throw new Error('kein BMP');
  var off = b.readUInt32LE(10), w = b.readInt32LE(18), h = b.readInt32LE(22), bits = b.readUInt16LE(28), top = h < 0, n = bits / 8; h = Math.abs(h);
  var row = Math.floor((bits * w + 31) / 32) * 4;
  if (w !== W || h !== H || (n !== 3 && n !== 4) || b.length < off + row * h) throw new Error('BMP ' + w + 'x' + h + ' mit ' + bits + ' Bit passt nicht');
  return function (x, y) { var i = off + (top ? y : h - 1 - y) * row + x * n; return (b[i] + b[i + 1] + b[i + 2]) / 3; };
}
// Ziffer im Feld: auf 24 Zeilen Hoehe gebracht, waagerecht mittig, Werte 0..1. null: keine Ziffer
function muster(hell, fx) {
  var x, y, v = [], max = 0, rand = [];
  for (y = 0; y < FELD.h; y++) for (x = 0; x < FELD.w; x++) {
    var p = hell(fx + x, FELD.y + y); v.push(p);
    if (x >= 8 && x < FELD.w - 8 && y >= 8 && y < FELD.h - 8) { if (p > max) max = p; if (y < 30 || y > FELD.h - 30) rand.push(p); }
  }
  rand.sort(function (a, b) { return a - b; });
  var grau = rand[rand.length >> 1], aussen = (hell(fx - 10, FELD.y + 90) + hell(fx + FELD.w + 9, FELD.y + 90)) / 2;
  if (max - grau < 50 || Math.abs(grau - aussen) < 5 || rand[rand.length - 1] - rand[0] > 50) return null; // kein gleichmaessiges Feld mit heller Ziffer
  var s = (max + grau) / 2, x0 = 99, x1 = -1, y0 = 999, y1 = -1;
  for (y = 8; y < FELD.h - 8; y++) for (x = 8; x < FELD.w - 8; x++) if (v[y * FELD.w + x] > s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  var h = y1 - y0 + 1, w = x1 - x0 + 1; if (h < 45 || h > 68 || w < 12 || w > 60) return null;
  var k = h / ZEILEN, mx = (x0 + x1 + 1) / 2, m = [];
  for (var r = 0; r < ZEILEN; r++) for (var c = 0; c < SPALTEN; c++) {
    var sum = 0; for (var i = 0; i < 9; i++) { // 3x3 Stuetzstellen je Zelle
      var px = Math.floor(mx + (c + (i % 3 + 0.5) / 3 - SPALTEN / 2) * k), py = Math.floor(y0 + (r + (Math.floor(i / 3) + 0.5) / 3) * k);
      if (px >= 0 && px < FELD.w && py >= 0 && py < FELD.h) sum += Math.max(0, Math.min(1, (v[py * FELD.w + px] - grau) / (max - grau)));
    } m.push(sum / 9);
  }
  return m;
}
function abstand(a, b) { var s = 0; for (var i = 0; i < a.length; i++) { var d = a[i] - b[i]; s += d * d; } return Math.sqrt(s / a.length); }
var ZIFFERN = null;
function laden() { if (!ZIFFERN) ZIFFERN = require('./ziffern.json').map(function (s) { return s.split('').map(function (c) { return parseInt(c, 36) / 35; }); }); return ZIFFERN; }
// { pin, werte: je Ziffer [bester, zweitbester Abstand] } oder null
function lese(buf) {
  var hell = bmp(buf), pin = '', werte = [];
  for (var i = 0; i < 4; i++) {
    var m = muster(hell, FELD.x[i]); if (!m) return null;
    var a = laden().map(function (z, n) { return [abstand(m, z), n]; }).sort(function (p, q) { return p[0] - q[0]; });
    if (a[0][0] > 0.2 || a[1][0] < a[0][0] * 1.4) return null; // unklar
    pin += a[0][1]; werte.push([a[0][0], a[1][0]]);
  }
  return { pin: pin, werte: werte };
}
// Fuers Protokoll, wenn nichts erkannt wird: Helligkeit und Lage der Felder, nichts, woraus sich eine Ziffer ablesen laesst.
// Kanten entlang einer Zeile ueber den Ziffern (y 470) und einer Spalte am linken Rand des ersten Feldes (x 740)
function masse(buf) {
  var hell = bmp(buf), f, i, j;
  function kanten(n, wert) { var o = [], alt = wert(0); for (i = 4; i < n && o.length < 24; i += 4) { var v = wert(i); if (Math.abs(v - alt) > 8) o.push(i + ':' + Math.round(alt) + '>' + Math.round(v)); alt = v; } return o.join(' ') || 'keine'; }
  f = FELD.x.map(function (x) { var max = 0; for (i = 40; i < FELD.h - 40; i += 2) for (j = 10; j < FELD.w - 10; j += 2) max = Math.max(max, hell(x + j, FELD.y + i)); return [hell(x - 10, FELD.y + 90), hell(x + 50, FELD.y + 15), max].map(Math.round).join('/'); });
  return 'aussen/feld/hell ' + f.join(' ') + ' | Zeile 470: ' + kanten(W, function (x) { return hell(x, 470); }) + ' | Spalte 740: ' + kanten(H, function (y) { return hell(740, y); });
}
module.exports = { masse: masse, lese: lese, muster: muster, bmp: bmp, abstand: abstand, FELD: FELD };
