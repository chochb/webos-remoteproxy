'use strict';
// PIN aus dem Bild lesen, mit gezeichneten Bildern. Aufruf: node daemon/test_pinbild.js [echte Aufnahme.bmp erwartete-PIN]
var assert = require('assert'), fs = require('fs'), P = require('./companion/pinbild'), Z = require('./companion/ziffern.json');
// Bild wie von tvOS: vier graue Felder, Ziffern 55 hoch. dx, dy: Versatz, grund: Hintergrund
function bild(pin, o) {
  o = o || {}; var W = 1920, H = 1080, b = Buffer.alloc(54 + W * H * 3, o.grund === undefined ? 40 : o.grund), F = P.FELD; b.write('BM', 0, 'latin1'); b.writeUInt32LE(54, 10); b.writeInt32LE(W, 18); b.writeInt32LE(H, 22); b.writeUInt16LE(24, 28);
  function set(x, y, v) { var i = 54 + (H - 1 - y) * W * 3 + x * 3; b[i] = b[i + 1] = b[i + 2] = v; }
  pin.split('').forEach(function (c, n) {
    for (var y = 0; y < F.h; y++) for (var x = 0; x < F.w; x++) {
      var r = Math.floor((y - 62 - (o.dy || 0)) / 55 * 24), s = Math.floor((x - 50 - (o.dx || 0)) / 55 * 24 + 10), v = r >= 0 && r < 24 && s >= 0 && s < 20 ? parseInt(Z[+c][r * 20 + s], 36) / 35 : 0;
      set(F.x[n] + x, F.y + y, Math.round((o.feld || 125) + v * ((o.hell || 250) - (o.feld || 125))));
    }
  });
  return b;
}
module.exports = { bild: bild };
if (require.main === module) {
  ['0123', '4567', '8901', '6839', '7711'].forEach(function (p) { [{}, { dx: 3, dy: -4 }, { grund: 90, feld: 160 }, { grund: 29, feld: 20, hell: 92 }].forEach(function (o) { var r = P.lese(bild(p, o)); assert(r && r.pin === p, p + ' ' + JSON.stringify(o) + ' -> ' + JSON.stringify(r)); }); });
  assert.strictEqual(P.lese(bild('')), null); assert.strictEqual(P.lese(bild('', { grund: 255 })), null); assert.strictEqual(P.lese(bild('123')), null, 'nur drei Ziffern');
  var ma = P.masse(bild('', { grund: 29, feld: 20 })); assert(/^aussen\/feld\/hell 29\/20\//.test(P.masse(bild('1234', { grund: 29, feld: 20, hell: 92 }))) && /keine|Zeile/.test(ma));
  assert.throws(function () { P.lese(Buffer.from('BMxx')); }); assert.throws(function () { P.lese(bild('1234').slice(0, 5000)); });
  if (process.argv[2]) { var r = P.lese(fs.readFileSync(process.argv[2])); assert.strictEqual(r && r.pin, process.argv[3] || null); console.log('echte Aufnahme', r && r.werte.map(function (w) { return w[0].toFixed(2) + '/' + w[1].toFixed(2); }).join(' ')); }
  console.log('OK pinbild');
}
