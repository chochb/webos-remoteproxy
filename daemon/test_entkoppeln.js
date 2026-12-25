'use strict';
// Entkoppeln: die echten Skripte (unpair_flow.sh, hcifilter_on.sh, unpair.js) mit nachgebildetem luna-send, systemctl und sleep
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
var E = require('./einrichten'), w = require('./woble'), R = require('./remote');
var T = fs.mkdtempSync(path.join(os.tmpdir(), 'entkoppeln-')), H = T + '/hcifilter', B = T + '/bin', A = '60:be:c4:00:00:01', C = '48:a9:1c:00:00:02', V = '6a:bb:0d:00:00:03'; // V: unter dieser verschleierten Adresse fuehrt der LG die Remote A
function pid(a) { return 'LE_KEY_PID = ' + Array(33).join('e') + '00' + a.replace(/:/g, '') + '\n'; }
['hcifilter', 'pairing', 'daemon', 'bin'].forEach(function (d) { fs.mkdirSync(T + '/' + d); });
['unpair_flow.sh', 'hcifilter_on.sh', 'pair_flow.sh'].forEach(function (f) { fs.writeFileSync(H + '/' + f, fs.readFileSync(path.join(__dirname, '../hcifilter', f)), { mode: 493 }); });
fs.writeFileSync(H + '/hcifilter_off.sh', '#!/bin/sh\necho Filter aus\n', { mode: 493 }); fs.writeFileSync(H + '/hcifilter.log', '');
fs.writeFileSync(T + '/pairing/unpair.js', fs.readFileSync(path.join(__dirname, '../tools/tv/unpair.js')));
fs.writeFileSync(T + '/pairing/pair_gatt.js', 'console.log("BEKANNT=" + process.env.BEKANNT);');
fs.writeFileSync(B + '/sleep', '#!/bin/sh\nexec /bin/sleep 0.05\n', { mode: 493 });
fs.writeFileSync(B + '/systemctl', '#!/bin/sh\necho "$@ norpa=$(grep -c NORPA $ENV) $(grep PEERS $ENV)" >> $T/neustarts\n', { mode: 493 });
// Gekoppelte Geraete stehen in $T/bonds, Datei stur: unpair wirkt nicht, Datei tot: der Dienst antwortet nicht
fs.writeFileSync(B + '/luna-send', '#!' + process.execPath + '\n' + 'var fs=require("fs"),T=process.env.T,u=process.argv[3],p=JSON.parse(process.argv[4]||"{}"),l=fs.readFileSync(T+"/bonds","utf8").split("\\n").filter(Boolean),r={returnValue:true};' +
  'if(/device.getStatus/.test(u))r.devices=l.map(function(a){return{address:a.toUpperCase(),paired:true};}).concat({address:"aa:aa:aa:aa:aa:aa",paired:false});' +
  'if(/unpair/.test(u)&&!fs.existsSync(T+"/stur")){l=l.filter(function(a){return a!==p.address;});fs.writeFileSync(T+"/bonds",l.join("\\n"));fs.writeFileSync(T+"/bt",fs.readFileSync(T+"/bt","utf8").split(/^(?=\\[)/m).filter(function(s){return s.indexOf(p.address)!==1;}).join(""));}' +
  'if(/adapter.getStatus/.test(u)){if(fs.existsSync(T+"/tot"))r={returnValue:false};else r.adapters=[{powered:true}];}process.stdout.write(JSON.stringify(r)+"\\n");setTimeout(function(){},5000);', { mode: 493 });
process.env.PATH = B + ':' + process.env.PATH; process.env.T = T; process.env.D = H; process.env.ENV = T + '/env'; process.env.WARTE = '0'; process.env.BT_CONFIG = T + '/bt'; process.env.TAKT = '20';
function lies(f) { return fs.readFileSync(T + '/' + f, 'utf8'); }
function da(f, an) { if (an) fs.writeFileSync(T + '/' + f, ''); else try { fs.unlinkSync(T + '/' + f); } catch (e) {} }
function stand(peers) {
  fs.writeFileSync(H + '/peers', peers); fs.writeFileSync(T + '/daemon/remote-adresse', peers.trim()); fs.writeFileSync(T + '/env', 'FREMD=1\nLD_PRELOAD=x\nHCIFILTER_PEERS=' + peers.trim().split('\n').join(',') + '\n');
  fs.writeFileSync(T + '/bonds', V + '\n' + C + '\n99:99:99:99:99:99'); fs.writeFileSync(T + '/hcifilter/ring', A + '\n'); fs.writeFileSync(T + '/bt', '[Info]\nx = 1\n[99:99:99:99:99:99]\n' + pid('99:99:99:99:99:99') + '[' + V + ']\nAddrType = 1\n' + pid(A) + '[' + C + ']\nLE_KEY_PENC = 00\n'); da('neustarts'); da('stur'); da('tot');
}
var seen = [], weg = [], s = new E.Setup({ log: function () {}, emit: function (x) { seen.push(x.phase); }, vergessen: function (a) { weg.push(a); }, dir: H, neu: T + '/neu', out: T + '/out', poll: 20 });
function lauf(a, soll) {
  return new Promise(function (ok) {
    seen = []; weg = []; s.unpair(a); assert.throws(function () { s.unpair(a); }, /schon/); assert.throws(function () { s.pair(); }, /schon/); assert.throws(function () { s.stop(); });
    (function warte(n) { if (s.p) { assert(n < 500, 'haengt: ' + s.text()); return setTimeout(warte, 20, n + 1); } assert.deepStrictEqual(seen, ['loesen', soll], seen + '\n' + s.text()); ok(); })(0);
  });
}
stand(A + '\n' + C + '/1\n');
assert.deepStrictEqual(s.state().remotes, [{ address: A, gen: 2, ring: true }, { address: C, gen: 1, ring: false }]);
assert.throws(function () { s.unpair('11:22:33:44:55:66'); }, /nicht gekoppelt/); assert.throws(function () { s.unpair('x; rm'); }, /nicht gekoppelt/); assert.throws(function () { s.unpair(); }, /nicht gekoppelt/);
lauf(A, 'geloest').then(function () {
  assert.strictEqual(lies('hcifilter/peers'), C + '/1\n', 'die andere bleibt samt Endung'); assert.strictEqual(lies('daemon/remote-adresse').trim(), C + '/1'); assert.deepStrictEqual(weg, [A]); assert.strictEqual(s.state().weg, A);
  assert.strictEqual(lies('bonds'), C + '\n99:99:99:99:99:99'); assert(/^FREMD=1$/m.test(lies('env')) && !/NORPA/.test(lies('env')) && lies('env').indexOf('HCIFILTER_PEERS=' + C + '/1\n') > 0);
  var n = lies('neustarts').trim().split('\n'); assert.strictEqual(n.length, 2); assert(/norpa=1/.test(n[0]) && /norpa=0/.test(n[1]));
  return lauf(C, 'geloest'); // die letzte
}).then(function () {
  assert.strictEqual(lies('hcifilter/peers'), ''); assert(/^HCIFILTER_PEERS=$/m.test(lies('env')), 'leer statt Vorgabe des Filters'); assert.deepStrictEqual(s.state().remotes, []);
  cp.spawnSync('sh', [H + '/pair_flow.sh']); assert.strictEqual(lies('hcifilter/peers'), '', 'Koppeln holt die alte nicht zurueck'); assert(!/NORPA/.test(lies('env')));
  stand(A + '\n' + C + '\n'); da('stur', true); return lauf(A, 'loesfehler'); // LG vergisst sie nicht: alles wie vorher
}).then(function () {
  assert.strictEqual(lies('hcifilter/peers'), A + '\n' + C + '\n'); assert.deepStrictEqual(weg, []); assert(!/NORPA/.test(lies('env')));
  stand(A + '\n' + C + '\n'); fs.writeFileSync(T + '/bonds', C); fs.writeFileSync(T + '/bt', '[Info]\n[' + C + ']\nLE_KEY_PENC = 00\n'); da('stur', true); return lauf(A, 'geloest'); // nach einem Abbruch noch einmal: war schon weg
}).then(function () {
  assert.strictEqual(lies('hcifilter/peers'), C + '\n'); stand(A + '\n' + C + '\n'); fs.writeFileSync(T + '/bt', ''); return lauf(A, 'loesfehler'); // Schluesseldatei leer: nichts anfassen
}).then(function () {
  assert.strictEqual(lies('hcifilter/peers'), A + '\n' + C + '\n'); assert(lies('bonds').indexOf(V) === 0); stand(A + '\n' + C + '\n'); da('tot', true); return lauf(A, 'filterfehler');
}).then(function () {
  assert.deepStrictEqual(weg, [A]);
  // Weckfilter
  var merk = T + '/daemon/remote-adresse', cmds = []; fs.writeFileSync(merk, A + '\n' + C);
  function arm() { cmds = []; return new w.Arm({ delay: 5, retry: 5, merk: merk, halten: T + '/halten', log: function () {}, hci: function (p, cb) { cmds.push(p); setImmediate(cb); } }); }
  function ruhe() { return new Promise(function (ok) { setTimeout(ok, 150); }); }
  function muster() { return cmds.filter(Array.isArray).slice(w.CLEAR.length); }
  var a = arm(); a.offen = false; a.link({ socket: true, address: null });
  return ruhe().then(function () { assert.strictEqual(muster().length, 4); cmds = []; a.vergiss(A); a.vergiss(A); return ruhe(); })
    .then(function () { assert.deepStrictEqual(muster(), w.setCmds([C])); assert.strictEqual(fs.readFileSync(merk, 'utf8'), C); cmds = []; a.vergiss(C); return ruhe(); })
    .then(function () { assert.deepStrictEqual(cmds, w.CLEAR, 'ohne Remote kein Muster'); a = arm(); a.offen = false; a.link({ socket: true, address: null }); return ruhe(); })
    .then(function () { assert.deepStrictEqual(cmds, w.CLEAR, 'auch nach einem Neustart'); cmds = []; a.link({ socket: true, connected: true, address: A }); return ruhe(); })
    .then(function () { assert.deepStrictEqual(muster(), w.setCmds([A]), 'neu gekoppelt'); fs.writeFileSync(merk, A + '\n' + C + '/1'); a = arm(); a.offen = false; a.link({ socket: true, address: null }); a.vergiss(A); return ruhe(); })
    .then(function () { var g = {}; g[C] = true; assert.deepStrictEqual(muster(), w.setCmds([C], g), 'schwarze behaelt ihr Muster'); assert.strictEqual(fs.readFileSync(merk, 'utf8'), C + '/1'); a.vergiss(C); a.link({ socket: true, connected: true, address: C, gen: 2 }); assert.strictEqual(fs.readFileSync(merk, 'utf8'), C); });
}).then(function () {
  var ev = [], h = new R.Hub(function (t, d, a) { ev.push(t + ' ' + (d.name || d.connected) + ' ' + (d.down === undefined ? '' : d.down) + a); });
  h.setSocket(true); h.line('C 200 ' + A); h.line('C 201 ' + C); h.line('N 200 3a 0200'); h.vergiss(A); h.vergiss('x');
  assert(ev.indexOf('button VolUp false' + A) > 0, 'nichts bleibt gedrueckt'); assert.deepStrictEqual(h.state.link.remotes.map(function (r) { return r.address; }), [C]); assert.strictEqual(h.state.link.address, C);
  h.vergiss(C); assert.strictEqual(h.state.link.address, null); assert.strictEqual(h.state.link.connected, false);
  var toast = [], K = require('./akku'), an = false, k = new K.Akku({ file: T + '/akku.json', log: function () {}, luna: function (u, p) { toast.push(p.message); }, grenze: function () { return 20; }, an: function () { return an; } });
  k.meld(A, 5, 'weg'); k.vergiss(A); k.vergiss(A); an = true; k.zeige(); assert.deepStrictEqual(toast, [], 'kein Akkuhinweis fuer eine entkoppelte'); assert.strictEqual(lies('akku.json'), '{}');
  assert(lies('hcifilter/ring').indexOf(A) < 0, 'Ring-Merker vergessen');
  cp.execFileSync('rm', ['-r', T]); console.log('OK entkoppeln');
}).catch(function (e) { console.error(e.stack, '\n', s.text()); process.exit(1); });
