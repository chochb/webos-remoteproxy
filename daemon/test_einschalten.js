'use strict';
// Ganzer Daemon mit nachgebildetem luna-send, Filter und Tasten-Socket: Ein/Aus lang bei LG im Standby (docs/notizen.md, 0.30.4)
// node test_einschalten.js [Daemon-Ordner]
var assert = require('assert'), fs = require('fs'), net = require('net'), os = require('os'), path = require('path'), cp = require('child_process');
var QUELLE = path.resolve(process.argv[2] || __dirname), A = '60:be:c4:00:00:01';
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function lauf(n, zustand, mitSocket) {
  var d = fs.mkdtempSync(path.join(os.tmpdir(), 'ein')), bin = path.join(d, 'bin'), dm = path.join(d, 'daemon'), rufe = path.join(d, 'rufe'), tasten = '';
  fs.mkdirSync(bin); fs.mkdirSync(dm); fs.writeFileSync(rufe, '');
  fs.readdirSync(QUELLE).filter(function (f) { return /\.js$/.test(f) && !/^test_/.test(f); }).forEach(function (f) { fs.copyFileSync(path.join(QUELLE, f), path.join(dm, f)); });
  ['companion', 'public', 'opus'].forEach(function (f) { fs.symlinkSync(path.join(QUELLE, f), path.join(dm, f)); });
  fs.writeFileSync(path.join(dm, 'weckfilter-aus'), ''); // wie am C5
  fs.writeFileSync(path.join(bin, 'luna-send'), '#!/bin/sh\necho "$2 $3" >> "' + rufe + '"\ncase "$2" in\n*getPowerState) echo \'{"returnValue":true,"state":"' + zustand + '"}\';;\n*) echo \'{"returnValue":true}\';;\nesac\nexec sleep 20\n', { mode: 493 });
  var filter = net.createServer(function (c) { c.on('error', function () {}); c.write('C 200 ' + A + '\nE 200 1\nS 200\n'); filter.c = c; }).listen(path.join(d, 'f'));
  var lg = mitSocket && net.createServer(function (c) { c.on('error', function () {}); c.on('data', function (x) { tasten += x; }); }).listen(path.join(d, 'n'));
  var out = '', p = cp.spawn(process.execPath, ['server.js'], { cwd: dm, env: Object.assign({}, process.env, { PATH: bin + ':' + process.env.PATH, PORT: String(20000 + process.pid % 9000 * 4 + n), HCIFILTER_SOCK: path.join(d, 'f'), NETINPUT_SOCK: path.join(d, 'n') }) });
  p.stdout.on('data', function (x) { out += x; }); p.stderr.on('data', function (x) { out += x; });
  try {
    for (var i = 0; i < 100 && !/"ready":true/.test(out); i++) await wait(100);
    assert(/"ready":true/.test(out), 'Daemon nicht bereit:\n' + out); await wait(1500);
    filter.c.write('N 200 3a 1000\n'); await wait(800); filter.c.write('N 200 3a 0000\n'); await wait(700);
    return { ein: (fs.readFileSync(rufe, 'utf8').match(/power\/powerOn .*/g) || []), lg: (tasten.match(/name:POWER/g) || []).length };
  } finally { p.kill(); filter.close(); if (filter.c) filter.c.destroy(); if (lg) lg.close(); fs.rmSync(d, { recursive: true, force: true }); }
}
Promise.all([lauf(0, 'Active Standby', false), lauf(1, 'Active Standby', true), lauf(2, 'Active', false), lauf(3, 'Active', true)]).then(function (r) {
  assert.deepStrictEqual(r[1], { ein: [], lg: 1 }, 'Standby, Socket da: wie bisher'); assert.deepStrictEqual(r[2], { ein: [], lg: 0 }, 'LG an: nie powerOn'); assert.deepStrictEqual(r[3], { ein: [], lg: 1 }, 'LG an: Ausschalten wie bisher');
  assert.strictEqual(r[0].ein.length, 1, 'Standby nach Neustart: einmal powerOn'); assert(/remoteKey/.test(r[0].ein[0])); assert.strictEqual(r[0].lg, 0);
  console.log('OK'); process.exit(0);
}).catch(function (e) { console.log(e.message); process.exit(1); });
