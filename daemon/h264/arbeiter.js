// Laeuft als Worker in der Klingelansicht (app-menue/index.html), hinter TinyH264.js und TinyH264Decoder.js, siehe klingel.dekoder.
// Hinein: ArrayBuffer mit einem Bild im Annex-B-Format. Hinaus: { b, h, bild: RGBA, rest: wartende Bilder } oder { fehler }
var dek = null, wartet = [], roh = null, fehler = 0, geplant = false, gezeigt = 0, PAUSE = 150, STAU = 25;
// Jede NAL einzeln, so erwartet es h264bsd
function nals(d) {
  var o = [], a = -1, i = 0; for (; i + 3 < d.length; i++) if (!d[i] && !d[i + 1] && (d[i + 2] === 1 || !d[i + 2] && d[i + 3] === 1)) { if (a >= 0) o.push(d.subarray(a, i)); a = i; i += d[i + 2] ? 2 : 3; }
  if (a >= 0) o.push(d.subarray(a)); return o;
}
// YUV 4:2:0 nach BT.601 mit begrenztem Umfang. Ab 1200 Punkten Breite halb so gross (Mittel aus vier Punkten): Die Ansicht ist nur 718 breit
function rgba(y, b, h) {
  var f = b >= 1200 ? 2 : 1, B = b / f | 0, H = h / f | 0, o = new Uint8ClampedArray(B * H * 4), U = b * h, V = U + (U >> 2), w = b >> 1, q = 0;
  for (var z = 0; z < H; z++) for (var x = 0, p = z * f * b, c = f === 2 ? z * w : (z >> 1) * w; x < B; x++, q += 4) {
    var l, k = c + (f === 2 ? x : x >> 1), u = y[U + k] - 128, v = y[V + k] - 128;
    if (f === 2) { l = 298 * ((y[p] + y[p + 1] + y[p + b] + y[p + b + 1] >> 2) - 16) + 128; p += 2; } else l = 298 * (y[p++] - 16) + 128;
    o[q] = l + 409 * v >> 8; o[q + 1] = l - 100 * u - 208 * v >> 8; o[q + 2] = l + 516 * u >> 8; o[q + 3] = 255;
  }
  return { b: B, h: H, bild: o.buffer };
}
function schluessel(n) { return n.some(function (x) { var i = x[2] === 1 ? 3 : 4; return (x[i] & 31) === 5; }); }
// Alles Wartende dekodieren, aber nur das neueste Bild umrechnen und zeigen (sonst hoechstens alle 150 ms eins). Bei grossem Rueckstand ab dem letzten Schluesselbild weiter
function arbeite() {
  geplant = false; var l = wartet.map(function (ab) { return nals(new Uint8Array(ab)); }), i; wartet = [];
  if (l.length > STAU) for (i = l.length - 1; i > 0; i--) if (schluessel(l[i])) { l = l.slice(i); break; }
  l.forEach(function (n, i) {
    roh = null; try { n.forEach(function (x) { if (x.length < 1048576) dek.decode(x); }); } catch (e) { if (!fehler++) postMessage({ fehler: String(e && e.message || e) }); }
    if (!roh || i < l.length - 1 && Date.now() - gezeigt < PAUSE) return;
    var r = rgba(roh.d, roh.b, roh.h); r.rest = l.length - 1 - i; gezeigt = Date.now(); postMessage(r, [r.bild]);
  });
}
function plane() { if (dek && !geplant && wartet.length) { geplant = true; setTimeout(arbeite, 0); } }
self.onmessage = function (e) { wartet.push(e.data); plane(); };
Module().then(function (m) { dek = new TinyH264Decoder(m, function (d, b, h) { roh = { d: d, b: b, h: h }; }); plane(); }, function (e) { postMessage({ fehler: String(e) }); });
