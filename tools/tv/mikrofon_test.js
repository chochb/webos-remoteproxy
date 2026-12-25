'use strict';
// Testaufnahme auf dem TV: node mikrofon_test.js [Sekunden=30] [Ziel=/tmp/mikrofon-test.wav]
// Liest den Filter-Socket mit, zeigt je Remote Paketlaenge, Opus-Kennung (erwartet b8), Luecken und Pegel und schreibt eine WAV.
// Die Datei enthaelt Sprache: nach dem Anhoeren loeschen.
var net = require('net'), fs = require('fs'), D = process.env.DAEMON || '/home/root/siriremote/daemon', S = require(D + '/sprache');
var sek = +process.argv[2] || 30, ziel = process.argv[3] || '/tmp/mikrofon-test.wav', dek = S.dekoder(), pcm = [], st = {}, adr = {}, buf = '';
var s = net.connect(process.env.HCIFILTER_SOCK || '/tmp/hcifilter.sock', function () { console.log('bereit, Siri halten und sprechen (' + sek + ' s)'); });
s.on('error', function (e) { console.log('Socket:', e.message); process.exit(1); });
s.on('data', function (c) { buf += c; var a = buf.split('\n'); buf = a.pop(); a.forEach(zeile); });
function zeile(l) {
  var f = l.split(' '); if (f[0] === 'C') adr[f[1]] = f[2]; if (f[0] !== 'A') return;
  var b = Buffer.from(f[2] || '', 'hex'), x = st[f[1]] || (st[f[1]] = { n: 0, bytes: {}, kennung: {}, leer: 0, luecken: 0, fehler: 0, nr: null, sum: 0, z: 0 }), o = S.paket(b), nr;
  x.n++; x.bytes[b.length] = (x.bytes[b.length] || 0) + 1; if (!o) { x.leer++; x.nr = null; return; }
  nr = b.readUInt16LE(2); if (x.nr !== null && nr !== (x.nr + 1 & 0xffff)) x.luecken++; x.nr = nr;
  var k = o[0].toString(16); x.kennung[k] = (x.kennung[k] || 0) + 1;
  try { var p = dek.decode(o); pcm.push(p); for (var i = 0; i + 1 < p.length; i += 2) { var y = p.readInt16LE(i); x.sum += y * y; x.z++; } } catch (e) { if (!x.fehler++) console.log('Dekoder:', e.message); }
}
function fertig() {
  Object.keys(st).forEach(function (h) { var x = st[h]; console.log((adr[h] || h).slice(-5), JSON.stringify({ pakete: x.n, bytes: x.bytes, kennung: x.kennung, leer: x.leer, luecken: x.luecken, fehler: x.fehler, sekunden: +(x.z / S.RATE).toFixed(2), pegel: x.z ? Math.round(Math.sqrt(x.sum / x.z)) : 0 })); });
  if (!pcm.length) { console.log('kein Ton angekommen'); process.exit(1); }
  var d = Buffer.concat(pcm), k = Buffer.alloc(44); k.write('RIFF', 0); k.writeUInt32LE(36 + d.length, 4); k.write('WAVEfmt ', 8); k.writeUInt32LE(16, 16); k.writeUInt16LE(1, 20); k.writeUInt16LE(1, 22); k.writeUInt32LE(S.RATE, 24); k.writeUInt32LE(S.RATE * 2, 28); k.writeUInt16LE(2, 32); k.writeUInt16LE(16, 34); k.write('data', 36); k.writeUInt32LE(d.length, 40);
  fs.writeFileSync(ziel, Buffer.concat([k, d]), { mode: 384 }); console.log('geschrieben:', ziel); process.exit(0);
}
setTimeout(fertig, sek * 1000); process.on('SIGTERM', fertig); // vorzeitig beenden: kill
