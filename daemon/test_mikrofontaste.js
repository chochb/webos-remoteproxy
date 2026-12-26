'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), m = require('./mikrofontaste');
var D = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mik-')), 'messages'), Z = '2026-12-26T09:59:20Z user.info MaliitServer [] IME ' + m.ZEILE + ' \n', n = 0;
function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var k = new m.Mikrofontaste({ datei: D, wann: [20, 60, 120], gefunden: function () { n++; } });
(async function () {
  k.ok(); await warte(150); assert.strictEqual(n, 0, 'ohne Protokoll');
  fs.writeFileSync(D, 'alt\n' + Z); k.ok(); await warte(150); assert.strictEqual(n, 0, 'alte Zeile zaehlt nicht');
  k.ok(); fs.appendFileSync(D, 'x\n'); await warte(30); fs.appendFileSync(D, Z); await warte(130); assert.strictEqual(n, 1, 'genau ein Hinweis');
  k.ok(); fs.writeFileSync(D, Z); await warte(150); assert.strictEqual(n, 2, 'Protokoll neu begonnen');
  k.ok(); fs.appendFileSync(D, 'IME SWITCHPLUGIN {"STATE_CHANGE":"GlobalPlugin"}\n'); await warte(150); assert.strictEqual(n, 2, 'normale Tastatur');
  fs.appendFileSync(D, Buffer.alloc(1.5 * 1024 * 1024, 'a')); k.ok(); fs.appendFileSync(D, Z); await warte(150); assert.strictEqual(n, 3, 'grosse Datei');
  fs.unlinkSync(D); fs.rmdirSync(path.dirname(D)); console.log('OK mikrofontaste');
})().catch(function (e) { console.error(e); process.exit(1); });
