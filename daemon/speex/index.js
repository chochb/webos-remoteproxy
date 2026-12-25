'use strict';
// Speex-Breitband fuer die Siri Remote A1513: decode(70 Byte) -> 640 Byte PCM, 20 ms, 16 kHz mono. speex.wasm aus libspeex 1.2.1, Bau: tools/speex/bauen.sh
var fs = require('fs'), path = require('path'), modul = null;
function Speex() {
  var nichts = function () { return 8; }, x; // WASI: Dateien gibt es hier nicht
  if (!modul) modul = new WebAssembly.Module(fs.readFileSync(path.join(__dirname, 'speex.wasm')));
  x = this.x = new WebAssembly.Instance(modul, { wasi_snapshot_preview1: { fd_close: nichts, fd_seek: nichts, fd_write: nichts, proc_exit: function (c) { throw new Error('Speex: Abbruch ' + c); } } }).exports;
  x._initialize(); if (!x.neu()) throw new Error('Speex: kein Speicher');
}
Speex.prototype.decode = function (b) {
  var x = this.x, r; if (!b.length || b.length > 256) throw new Error('Speex: Laenge');
  new Uint8Array(x.memory.buffer, x.ein(), b.length).set(b);
  r = x.dekodiere(b.length); if (r) throw new Error('Speex: ' + r);
  return Buffer.from(Buffer.from(x.memory.buffer, x.aus(), 640)); // Kopie, der Speicher wird wieder benutzt
};
module.exports = Speex;
