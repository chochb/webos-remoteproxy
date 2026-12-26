'use strict';
// Antworten von luna-send: einzeilig, auf mehrere Zeilen verteilt, unbrauchbar
var fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
var D = fs.mkdtempSync(path.join(os.tmpdir(), 'luna-'));
fs.writeFileSync(path.join(D, 'luna-send'), '#!/bin/sh\ncase "$2" in\n eins) echo \'{"returnValue":true,"a":1}\';;\n mehr) printf \'{\\n  "returnValue": true\'; sleep 0.1; printf \',\\n "b": {\\n }\\n}\\n\\n\'; exec sleep 5;;\n *) echo "x{";;\nesac\n', { mode: 493 });
process.env.PATH = D + ':' + process.env.PATH;
var luna = require('./quickmenu').lunaOnce, offen = 3;
function fertig() { if (--offen) return; fs.unlinkSync(path.join(D, 'luna-send')); fs.rmdirSync(D); console.log('OK luna'); }
luna('eins', {}, function (m) { assert.deepStrictEqual(m, { returnValue: true, a: 1 }); fertig(); });
luna('mehr', {}, function (m) { assert.deepStrictEqual(m, { returnValue: true, b: {} }); fertig(); });
luna('kaputt', {}, function (m) { assert.strictEqual(m.returnValue, false); fertig(); });
