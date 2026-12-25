'use strict';
// Eine Siri Remote am LG vergessen lassen: node unpair.js <Adresse>. Ende 0: Der LG kennt sie nicht mehr.
// Geprueft wird an zwei Stellen: in der Geraeteliste des Dienstes und in seiner Datei mit den Schluesseln (nur ob es welche gibt).
var fs = require('fs'), cp = require('child_process');
var A = String(process.argv[2] || '').toLowerCase(), LS = 'luna://com.webos.service.bluetooth2';
// webOS 10 (C5): Ordner fluoride-mtk, webOS 6/7 (CX): bluedroid-mtk
var CONF = process.env.BT_CONFIG || ['fluoride-mtk', 'bluedroid-mtk'].map(function (x) { return '/mnt/lg/cmn_data/btsvc/' + x + '/rec/bluedroid/bt_config.conf'; }).filter(fs.existsSync)[0] || '/mnt/lg/cmn_data/btsvc/bluedroid-mtk/rec/bluedroid/bt_config.conf', TAKT = +process.env.TAKT || 1500;
// luna-send -i laeuft weiter, darum nach der ersten Antwort beenden
function call(url, params) {
  return new Promise(function (ok) {
    var buf = '', done = false, p = cp.spawn('luna-send', ['-i', url, JSON.stringify(params)]);
    function end(m) { if (done) return; done = true; clearTimeout(t); p.kill(); ok(m); }
    var t = setTimeout(function () { end({ returnValue: false, errorText: 'keine Antwort' }); }, 8000);
    p.stdout.on('data', function (d) { buf += d; try { end(JSON.parse(buf)); } catch (e) {} });
    p.on('error', function (e) { end({ returnValue: false, errorText: e.message }); });
    p.on('exit', function () { end({ returnValue: false, errorText: 'luna-send beendet' }); });
  });
}
// Unter welchen Adressen der LG diese Remote fuehrt. Beim Koppeln kann das eine verschleierte sein (gemessen 22.12.2026: 6a:bb:.. fuer
// 60:be:..); die feste steht dann in LE_KEY_PID hinter Schluessel (16 Byte) und Adresstyp (1 Byte). Nur Abschnitte mit Schluesseln.
// null: Datei nicht lesbar oder ohne Abschnitte
function eintraege() {
  var c, r = [], n = 0; try { c = fs.readFileSync(CONF, 'utf8').toLowerCase(); } catch (e) { return null; }
  c.split(/^\[/m).slice(1).forEach(function (s) {
    n++; var a = s.slice(0, 17); if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(a) || !/^\s*(le_key_|linkkey)/m.test(s)) return;
    var pid = /^\s*le_key_pid\s*=\s*[0-9a-f]{34}([0-9a-f]{12})/m.exec(s);
    if (a === A || (pid && pid[1] === A.replace(/:/g, ''))) r.push(a);
  });
  return n ? r : null;
}
// Adressen, die der LG noch als gekoppelt fuehrt; null: nicht pruefbar
function gekoppelt(auch) {
  var e = eintraege(); if (!e) { console.log('Schluesseldatei nicht lesbar'); return Promise.resolve(null); }
  return call(LS + '/device/getStatus', {}).then(function (m) {
    if (!Array.isArray(m.devices)) { console.log('Geraeteliste:', m.errorText || 'fehlt'); return null; }
    m.devices.forEach(function (d) { var a = String(d.address).toLowerCase(); if (d.paired && (a === A || auch.indexOf(a) >= 0) && e.indexOf(a) < 0) e.push(a); });
    return e;
  });
}
gekoppelt([]).then(function (l) {
  if (!l) return false; // im Zweifel nichts anfassen
  if (!l.length) { console.log('War am LG nicht mehr gekoppelt'); return true; }
  return l.reduce(function (p, a) { return p.then(function () { return call(LS + '/adapter/unpair', { address: a }); }).then(function (r) { console.log('unpair', a, '->', r.returnValue === true ? 'ok' : r.errorText || 'abgelehnt'); }); }, Promise.resolve()).then(function () {
    return new Promise(function (ok) { // Der Dienst schreibt seine Datei verzoegert
      (function warte(n) { setTimeout(function () { gekoppelt(l).then(function (g) { if (g && !g.length) ok(true); else if (n < 8) warte(n + 1); else { console.log(g ? 'LG hat die Remote noch' : 'Ergebnis nicht pruefbar'); ok(false); } }); }, TAKT); })(1);
    });
  });
}).then(function (ok) { process.exit(ok ? 0 : 1); });
