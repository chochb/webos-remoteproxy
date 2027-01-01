'use strict';
// node test_pair_gatt.js - pair_gatt.js endet erst mit gespeicherten Schluesseln, auch ohne Meldung im Protokoll, und bleibt nie haengen
var fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), assert = require('assert');
var A = '02:00:02:00:00:0b', V = '6a:bb:0d:00:00:03', K = '02:00:01:00:00:0a', REC = [2, 1, 6, 3, 2, 18, 24, 15, 255, 76, 0, 138, 7, 102, 2, 2, 2, 0, 2, 0, 0, 0x0b, 6];
function sek(a, wert) { return '[' + a + ']\nDevType = 2\nLE_KEY_PENC = ' + wert + '\nLE_KEY_PID = ' + Array(33).join('e') + '00' + A.replace(/:/g, '') + '\n'; }
// o: log (BONDED im Protokoll), ende (endPairing), nach (ms bis die Schluessel in der Datei stehen, 0 = nie), rest (Schluessel von vorher), fest (unpair wirkt nicht), nein (pair abgelehnt), leer (keine Remote)
function lauf(name, o, cb) {
  var d = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), conf = d + '/bt.conf', src = fs.readFileSync(path.join(__dirname, 'pair_gatt.js'), 'utf8');
  fs.writeFileSync(d + '/pair_gatt.js', src.replace(/'\/home\/root\/siriremote\/probe\/pair-'/, JSON.stringify(d + '/probe-')));
  ['suchsignal.js', 'unpair.js'].forEach(function (f) { fs.copyFileSync(path.join(__dirname, f), d + '/' + f); });
  fs.writeFileSync(conf, '[Info]\nx = 1\n[' + K + ']\nDevType = 2\nLE_KEY_PENC = x\n' + (o.rest ? sek(o.rest, 'alt') : '')); fs.writeFileSync(d + '/syslog', '');
  fs.writeFileSync(d + '/luna-send', '#!' + process.execPath + '\n' + '(' + function (d, conf, A, REC, SEK, o) {
    var fs = require('fs'), u = process.argv[3], p = JSON.parse(process.argv[4]); function sag(m) { process.stdout.write(JSON.stringify(m) + '\n'); }
    fs.appendFileSync(d + '/rufe', u.split('/').pop() + ' ' + (p.address || '') + '\n');
    if (/startScan/.test(u)) { fs.writeFileSync(d + '/scanpid', String(process.pid)); var t0 = Date.now(); if (!o.leer) setInterval(function () { if (Date.now() - t0 > (o.spaet || 0)) sag({ returnValue: true, devices: [{ address: A, rssi: -60, scanRecord: REC }] }); }, 300); else setInterval(function () {}, 1e6); }
    else if (o.w4 && /startDiscovery/.test(u)) { fs.writeFileSync(d + '/sucht', ''); setTimeout(function () { try { fs.unlinkSync(d + '/sucht'); } catch (e) {} }, 1500); sag({ returnValue: true }); }
    else if (o.w4 && /cancelDiscovery/.test(u)) { try { fs.unlinkSync(d + '/sucht'); } catch (e) {} setTimeout(function () { sag({ returnValue: true }); }, o.zaeh || 0); }
    else if (o.w4 && /device\/getStatus/.test(u) && p.subscribe) { fs.writeFileSync(d + '/scanpid', String(process.pid)); var t1 = Date.now(), M = { companyId: [76, 0], data: REC.slice(11), scanRecord: REC.slice(9) };
      sag({ returnValue: true, devices: [{ address: '02:09:09:09:09:09', rssi: 11455, paired: false, scanRecord: [], manufacturerData: M }] }); // von frueher bekannt
      setInterval(function () { if (!o.leer && fs.existsSync(d + '/sucht') && Date.now() - t1 > (o.spaet || 0)) sag({ returnValue: true, devices: [{ address: '02:09:09:09:09:09', rssi: 11455, paired: false, scanRecord: [], manufacturerData: M }, { address: A, rssi: 11460, paired: false, scanRecord: [], manufacturerData: M }] }); }, 300); }
    else if (/getStatus/.test(u)) sag({ returnValue: true, devices: [] });
    else if (/unpair/.test(u) && o.haengt) setInterval(function () {}, 1e6);
    else if (/unpair/.test(u)) { if (!o.fest) fs.writeFileSync(conf, fs.readFileSync(conf, 'utf8').split(/^(?=\[)/m).filter(function (s) { return s.indexOf(p.address) !== 1; }).join('')); sag({ returnValue: true }); setTimeout(function () {}, 500); }
    else if (o.nein || o.erst && !fs.existsSync(d + '/einmal')) { fs.writeFileSync(d + '/einmal', ''); sag({ returnValue: true, subscribed: true }); setTimeout(function () { sag({ returnValue: false, request: 'endPairing', errorText: 'x' }); }, 100); setInterval(function () {}, 1e6); }
    else { sag({ returnValue: true, subscribed: true });
      setTimeout(function () { if (o.log) fs.appendFileSync(d + '/syslog', 'BT_BOND_STATE_BONDED\n'); if (o.ende) sag({ returnValue: true, request: 'endPairing' }); }, 200);
      if (o.nach) setTimeout(function () { fs.appendFileSync(conf, SEK); fs.writeFileSync(d + '/zeit', String(Date.now())); }, o.nach); setInterval(function () {}, 1e6); }
  }.toString() + ')(' + [d, conf, A, REC, sek(A, 'neu'), o].map(function (x) { return JSON.stringify(x); }).join(',') + ');\n', { mode: 493 });
  fs.writeFileSync(d + '/tail', '#!/bin/sh\nexec /usr/bin/tail -n 0 -f ' + d + '/syslog\n', { mode: 493 });
  var t0 = Date.now(), out = '', p = cp.spawn(process.execPath, [d + '/pair_gatt.js', '-', '4', '5', 'none'], { env: Object.assign({}, process.env, { PATH: d + ':' + process.env.PATH, BT_CONFIG: conf, WEBOS4: o.w4 ? '1' : '0', AUSGABE: d + '/neu', BEKANNT: K, NACH: '6', GESAMT: String(o.gesamt || ''), TAKT: '100' }) });
  function lies(f) { try { return fs.readFileSync(d + '/' + f, 'utf8'); } catch (e) { return ''; } }
  p.stdout.on('data', function (x) { out += x; }); p.stderr.on('data', function (x) { out += x; });
  p.on('exit', function () { var ende = Date.now(); setTimeout(function () {
    var scan = false; try { process.kill(+lies('scanpid'), 0); scan = true; } catch (e) {}
    assert(!scan, name + ': Suche laeuft weiter'); assert(!/= alt|= neu|LE_KEY|eeee/.test(out), name + ': Schluessel ausgegeben');
    assert(ende - t0 < 14000, name + ': zu lange'); assert(/DevType = 2\nLE_KEY_PENC = x/.test(lies('bt.conf')), name + ': andere Remote verloren');
    try { cb({ dauer: ende - t0, ende: ende, zeit: +lies('zeit'), neu: lies('neu'), out: out, rufe: lies('rufe'), conf: lies('bt.conf') }); } catch (e) { console.log('FEHLER ' + name + ': ' + e.message + '\n' + out + lies('rufe')); process.exit(1); }
    cp.execFileSync('rm', ['-r', d]); console.log('ok', name); if (!--offen) console.log('test_pair_gatt OK');
  }, 300); });
}
var GUT = A + ' g1\n', offen = 0; function fall(n, o, cb) { offen += 2; lauf(n, o, cb); lauf('webOS 4: ' + n, Object.assign({ w4: true }, o), cb); }
function gut(r) { assert.strictEqual(r.neu, GUT); assert(r.zeit && r.ende > r.zeit); } function schlecht(r) { assert.strictEqual(r.neu, ''); }
fall('Protokoll und Schluessel', { log: true, nach: 3000 }, gut);
fall('ohne Protokoll, mit endPairing (14:03)', { ende: true, nach: 3000 }, gut);
fall('nur Schluessel', { nach: 2000 }, gut);
fall('gekoppelt gemeldet, nie gespeichert', { log: true, ende: true }, function (r) { schlecht(r); assert(/nicht fertig geworden/.test(r.out)); });
fall('nach dem Fund nichts', {}, schlecht);
fall('Gesamtzeit', { gesamt: 5 }, function (r) { schlecht(r); assert(r.dauer < 7000); });
fall('spaeter Fund behaelt die volle Zeit', { spaet: 3000, nach: 5000 }, function (r) { gut(r); assert(r.dauer > 8000); });
fall('Rest unter derselben Adresse', { rest: A, ende: true, nach: 1500 }, function (r) { gut(r); assert(r.rufe.indexOf('unpair ' + A) < r.rufe.indexOf('\npair ')); assert(!/= alt/.test(r.conf)); });
fall('Rest unter verschleierter Adresse', { rest: V, nach: 1500 }, function (r) { gut(r); assert(r.rufe.indexOf('unpair ' + V) >= 0); assert(!/= alt/.test(r.conf)); });
fall('Rest laesst sich nicht loeschen', { rest: A, fest: true, ende: true }, function (r) { schlecht(r); assert(!/^pair /m.test(r.rufe)); });
fall('abgelehnt', { nein: true }, schlecht);
offen++; lauf('webOS 4: erst abgelehnt, dann gekoppelt', { w4: true, erst: true, nach: 1500 }, function (r) { gut(r); assert(r.rufe.split('\npair ').length === 3); });
offen++; lauf('webOS 4: Vorarbeit geht nicht von der Zeit ab', { w4: true, zaeh: 2500, nach: 5000 }, function (r) { gut(r); assert(r.dauer > 8000); });
fall('Loeschen haengt', { rest: A, haengt: true, gesamt: 6 }, function (r) { schlecht(r); assert(r.dauer < 8500); });
fall('keine Remote', { leer: true }, function (r) { schlecht(r); assert(/keine Remote in 4 s/.test(r.out)); });
