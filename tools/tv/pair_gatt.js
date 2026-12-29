'use strict';
// Neu koppeln + sofort GATT auf derselben Verbindung (ohne hid/connect):
// 1. alte Kopplung entfernen (Argument 1, optional)
// 2. Scan auf eine Siri Remote im Kopplungsmodus, die nicht in BEKANNT steht (Adressen, durch Komma getrennt)
//    Ihre feste Adresse und ihr Modell kommen nach der Kopplung in die Datei AUSGABE
// 3. adapter/pair; sobald BONDED (syslog): gatt/connect -> monitorCharacteristics 1812/2A4D -> write 0xAF
// 4. Mitschnitt; Verbindung bleibt danach bestehen (kein disconnect), damit Folgetests moeglich sind
// Aufruf: node pair_gatt.js [alte-adresse|-] [Wartezeit s=120] [Mitschnitt s=90] [writeType=default]
process.env.UV_THREADPOOL_SIZE = '8';
var fs = require('fs'), cp = require('child_process');
var OLD = (process.argv[2] || '-').toLowerCase();
var WAIT = parseInt(process.argv[3] || '120', 10), CAPTURE = parseInt(process.argv[4] || '90', 10);
var WTYPE = process.argv[5] || 'default';
var NACH = +process.env.NACH || 35, GESAMT = +process.env.GESAMT || WAIT + NACH + 10; // auch bei einem Fund in letzter Sekunde bleiben die vollen NACH s
var LS = 'luna://com.webos.service.bluetooth2';
var suche = require('./suchsignal'), BEKANNT = (process.env.BEKANNT || '').toLowerCase().split(','), AUSGABE = process.env.AUSGABE, neu = null;
// webOS 4 (OLED C9): le/startScan meldet nichts. Dort sucht adapter/internal/startDiscovery, die Funde stehen in device/getStatus und die Werbedaten
// in manufacturerData (scanRecord = Firma + Daten), gemessen 28.12.2026
var versuch = 0, neuSuchen = false, fund = 0, gespeichert = false; // fund: zaehlt die Funde, Wartendes aus einem frueheren gilt nicht mehr
var WEBOS4 = process.env.WEBOS4 ? process.env.WEBOS4 === '1' : fs.existsSync(__dirname + '/../webos4');
function daten4(d) {
  var m = d.manufacturerData || {}, x = m.data || []; if (suche.parse(m.scanRecord)) return m.scanRecord;
  return x.length ? [0x4c, 0].concat(x) : [];
}
// Wie luna(LS + '/le/startScan'), liefert dieselbe Form. LGs Suche endet von selbst, darum bis zum Fund alle 15 s neu starten
function scan4(onMsg) {
  var alt = null, start = 0, laeuft = false;
  var uhr = setInterval(function () {
    if (finished) return clearInterval(uhr); if (addr || laeuft || !neuSuchen && Date.now() - start < 15000) return;
    laeuft = true; neuSuchen = false;
    (start ? call(LS + '/adapter/cancelDiscovery', {}, 3000) : Promise.resolve()).then(function () {
      return addr || finished ? {} : call(LS + '/adapter/internal/startDiscovery', { typeOfDevice: 'ble' }, 3000);
    }).then(function (r) { start = Date.now(); laeuft = false; if (r.returnValue === false) log('[Suche]', r.errorText); });
  }, 500);
  return luna(LS + '/device/getStatus', { subscribe: true }, function (m, p) {
    var l = m.devices || [];
    // Die erste Antwort nennt auch, was der Dienst von frueher kennt: erst beachten, wenn sich die Feldstaerke aendert
    if (!alt) { alt = {}; l.forEach(function (d) { alt[d.address] = d.rssi; }); return; }
    onMsg({ returnValue: true, devices: l.filter(function (d) { return !d.paired && alt[d.address] !== d.rssi; }).map(function (d) { return { address: d.address, rssi: (d.rssi & 255) - 256, scanRecord: daten4(d) }; }) }, p);
  });
}
function uuid16(x) { return '0000' + x + '-0000-1000-8000-00805f9b34fb'; }
var HID = uuid16('1812'), REPORT = uuid16('2a4d'), BAS = uuid16('180f'), BATT = uuid16('2a19');

var OUT = '/home/root/siriremote/probe/pair-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
cp.execSync('mkdir -p ' + OUT);
var logFd = fs.openSync(OUT + '/probe.log', 'a'), T0 = Date.now();
function log() {
  var line = new Date().toISOString().slice(11, 23) + ' +' + (Date.now() - T0) + 'ms ' + Array.prototype.join.call(arguments, ' ');
  console.log(line); fs.writeSync(logFd, line + '\n');
}
var children = [];
function kill(p) { try { if (p && p.exitCode === null && !p.killed) p.kill(); } catch (e) {} }
function spawnLines(cmd, args, onLine) {
  var p = cp.spawn(cmd, args); children.push(p);
  var buf = '';
  p.stdout.on('data', function (d) { buf += d; var ls = buf.split('\n'); buf = ls.pop(); ls.forEach(function (l) { if (l.trim()) onLine(l, p); }); });
  p.on('exit', function () { children = children.filter(function (c) { return c !== p; }); });
  return p;
}
function luna(url, params, onMsg) {
  return spawnLines('luna-send', ['-i', url, JSON.stringify(params)], function (l, p) {
    var m; try { m = JSON.parse(l); } catch (e) { log('[parse]', l.slice(0, 200)); return; }
    onMsg(m, p);
  });
}
function call(url, params, ms) {
  return new Promise(function (res) {
    var done = false;
    var p = luna(url, params, function (m, pr) { if (done) return; done = true; kill(pr); res(m); });
    setTimeout(function () { if (!done) { done = true; kill(p); res({ returnValue: false, errorText: 'timeout' }); } }, ms || 8000);
  });
}
var finished = false;
function finish(why) {
  if (finished) return; finished = true;
  if (WTYPE === 'none' && !fertig && AUSGABE) try { fs.unlinkSync(AUSGABE); } catch (e) {} // nie eine halbe Kopplung melden
  log('Ende:', why, '| Notifications:', notifCount);
  children.slice().forEach(kill);
  setTimeout(function () { process.exit(0); }, 200);
}
process.on('exit', function () { children.slice().forEach(kill); });
process.on('uncaughtException', function (e) { log('FEHLER', e.stack); finish('Exception'); });
process.on('SIGINT', function () { finish('SIGINT'); });
process.on('SIGTERM', function () { finish('SIGTERM'); });

var notifFd = fs.openSync(OUT + '/notifications.txt', 'a'), notifCount = 0;
function onNotify(m) {
  notifCount++;
  fs.writeSync(notifFd, Date.now() + ' ' + JSON.stringify(m) + '\n');
  var c = m.changed || m;
  var bytes = (c.value && c.value.bytes) || [];
  if (notifCount <= 80 || notifCount % 50 === 0)
    log('[notify #' + notifCount + '] inst=' + c.instanceId, (c.characteristic || '').slice(4, 8), bytes.length + 'B:',
      bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(' '));
}

// LG schreibt bt_config.conf erst 3 s nach dem letzten Ereignis. Ein Neustart davor verliert die Kopplung (A1513, 22.12.2026 12:25).
// Darum warten, bis Schluessel UND Geraetetyp zu dieser Adresse in der Datei stehen; Inhalte werden nie ausgegeben.
// webOS 10 (C5): Ordner fluoride-mtk, webOS 6/7 (CX): bluedroid-mtk
var CONF = process.env.BT_CONFIG || ['fluoride-mtk', 'bluedroid-mtk'].map(function (x) { return '/mnt/lg/cmn_data/btsvc/' + x + '/rec/bluedroid/bt_config.conf'; }).filter(fs.existsSync)[0] || '/mnt/lg/cmn_data/btsvc/bluedroid-mtk/rec/bluedroid/bt_config.conf';
// Abschnitte mit Schluesseln zu dieser Remote: unter der Adresse aus der Suche oder mit ihrer festen Adresse in LE_KEY_PID (wie unpair.js).
// Verglichen wird nur im Speicher. null: Datei nicht lesbar
function eintraege(addr, neu) {
  var t; try { t = fs.readFileSync(CONF, 'utf8'); } catch (e) { return null; }
  return ('\n' + t).split('\n[').slice(1).filter(function (x) {
    var a = x.slice(0, 18).toLowerCase(), pid = /^LE_KEY_PID *= *[0-9a-f]{34}([0-9a-f]{12})/im.exec(x);
    return /^LE_KEY_/m.test(x) && (a === addr + ']' || a === neu.address + ']' || (pid && pid[1].toLowerCase() === neu.address.replace(/:/g, '')));
  });
}
// Nur Kopplung: fertig, sobald neue Schluessel UND Geraetetyp in der Datei stehen. Die Meldung BT_BOND_STATE_BONDED im Protokoll
// blieb am 22.12.2026 um 14:03 aus, obwohl die Kopplung gelang. Sie beschleunigt darum nur noch die Anzeige.
var fertig = false;
// AUSGABE.lg: Adresse, unter der der LG sie fuehrt (bei der 2. Gen verschleiert), fuer hid/connect
function gefunden(addr, neu) { if (AUSGABE) fs.writeFileSync(AUSGABE + '.lg', addr + '\n'); if (AUSGABE) fs.writeFileSync(AUSGABE, neu.address + ' ' + neu.model + (neu.ring ? ' ring' : '') + '\n'); }
// Adresse und Remote bleiben die dieses Fundes, auch wenn inzwischen neu gesucht wird
function warteAufSchluessel(meiner, addr, neu) {
  var t0 = Date.now();
  (function pruefe() {
    if (finished || fund !== meiner) return;
    if ((eintraege(addr, neu) || []).some(function (x) { return /^DevType *=/m.test(x) && /^LE_KEY_PENC *=/m.test(x); })) {
      log('Schluessel gespeichert nach', Date.now() - t0, 'ms');
      gespeichert = true; // jetzt nicht neu suchen, das loeschte sie wieder
      return setTimeout(function () { gefunden(addr, neu); fertig = true; finish('nur Kopplung'); }, 500);
    }
    setTimeout(pruefe, 300);
  })();
}
// Reste einer abgebrochenen Kopplung zuerst loeschen: Sonst saehen alte Schluessel wie eine gelungene Kopplung aus
function aufraeumen(cb) {
  var r = eintraege(addr, neu); if (!r) return finish('Schluesseldatei nicht lesbar'); if (!r.length) return cb();
  log('LG hat noch Schluessel dieser Remote, loesche sie');
  var p = spawnLines(process.execPath, [__dirname + '/unpair.js', neu.address], function (l) { log('[unpair]', l); });
  p.on('exit', function (c) { if (finished) return; var n = eintraege(addr, neu); if (c !== 0 || !n || n.length) return finish('alte Kopplung nicht geloescht'); cb(); });
}

// ---- GATT direkt nach Bonding
var addr = null, gestartet = false, gattStarted = false, clientId = null;
function startGatt(why) {
  if (gattStarted || !addr) return; gattStarted = true; // ohne addr wird gerade neu gesucht
  gefunden(addr, neu);
  if (WTYPE === 'none') return log('BONDED (' + why + ')', addr, '– nur Kopplung'); // weiter in warteAufSchluessel
  log('BONDED (' + why + ') -> gatt/connect', addr);
  luna(LS + '/gatt/connect', { address: addr, subscribe: true }, function (m) {
    log('[gatt/connect]', JSON.stringify(m));
    if (m.clientId && !clientId) { clientId = m.clientId; afterConnect(); }
    if (m.returnValue === false) log('gatt/connect fehlgeschlagen');
  });
}
function afterConnect() {
  luna(LS + '/gatt/monitorCharacteristics', { service: HID, characteristics: [REPORT], subscribe: true, clientId: clientId }, function (m) {
    if (m.changed || m.value) onNotify(m); else log('[monitor HID]', JSON.stringify(m));
  });
  luna(LS + '/gatt/monitorCharacteristics', { service: BAS, characteristics: [BATT], subscribe: true, clientId: clientId }, function (m) {
    if (m.changed || m.value) onNotify(m); else log('[monitor BAS]', JSON.stringify(m));
  });
  setTimeout(function () {
    call(LS + '/gatt/writeCharacteristicValue', { service: HID, characteristic: REPORT, writeType: WTYPE, value: { bytes: [0xaf] }, clientId: clientId }, 6000)
      .then(function (r) {
        log('write 0xAF ->', JSON.stringify(r));
        call(LS + '/gatt/getServices', { address: addr }, 8000).then(function (s) {
          fs.writeFileSync(OUT + '/gatt_services.json', JSON.stringify(s, null, 1));
          log('getServices:', s.returnValue ? (s.services || []).length + ' Dienste gesichert' : JSON.stringify(s));
        });
        log('Mitschnitt', CAPTURE, 's');
        setTimeout(function () { finish('Mitschnitt vorbei'); }, CAPTURE * 1000);
      });
  }, 250);
}

// ---- Ablauf
var syslog = spawnLines('tail', ['-n', '0', '-f', '/var/log/messages'], function (l) {
  if (/BT_BOND_STATE_BONDED/.test(l) && gestartet) startGatt('syslog');
  if (addr && /reason: 0x|BT_ACL_STATE_DISCONNECTED|BT_BOND_STATE_NONE/.test(l)) log('[syslog]', l.replace(/^.*?user\.[a-z]+ /, '').slice(0, 160));
});

(OLD !== '-' ? call(LS + '/adapter/unpair', { address: OLD }, 5000) : Promise.resolve(null)).then(function (r) {
  if (r) log('unpair', OLD, '->', JSON.stringify(r));
  log('Scan – Remote-Taste druecken');
  var ts = Date.now();
  var scan = WEBOS4 ? scan4(treffer) : luna(LS + '/le/startScan', { subscribe: true }, treffer);
  function treffer(m) {
    if (addr || finished || gespeichert || !WEBOS4 && Date.now() - ts < 2000) return; // Cache-Eintraege der ersten Meldungen ignorieren
    (m.devices || []).forEach(function (d) {
      var s = suche.parse(d.scanRecord);
      if (addr || !s || d.address.toLowerCase() === OLD || BEKANNT.indexOf(s.address) >= 0) return;
      neu = s; fund++; log('Siri Remote', s.address, 'Modell', s.model);
      addr = d.address.toLowerCase();
      log('Remote im Pairing-Advertising:', addr, 'rssi', d.rssi);
      // Suche weiterlaufen lassen (endet in finish): Abmelden bei laufenden Meldungen liess den Bluetooth-Dienst am
      // 22.12.2026 abstuerzen (notifySubscriberLeDevicesChanged, SIGSEGV), das Koppeln schlug dadurch fehl
      function koppeln() {
        if (finished) return; gestartet = true;
        // Erst ab hier NACH s: Suche beenden und Reste loeschen dauert auf webOS 4 einige Sekunden. Alles zusammen begrenzt GESAMT (unten)
        if (WTYPE === 'none' && !versuch) setTimeout(function () { finish('nach dem Fund nicht fertig geworden'); }, NACH * 1000);
        versuch++; var schluss = false;
        luna(LS + '/adapter/pair', { address: addr, subscribe: true }, function (m, p) {
          if (schluss || finished) return;
          log('[pair]', JSON.stringify(m));
          // webOS 4 brach nach 0,1 s ab, obwohl die Verbindung stand (28.12.2026). Die Remote wechselt alle 20 s ihre Adresse, darum neu suchen statt nur neu koppeln
          if (m.returnValue === false && WEBOS4 && versuch < 8) { schluss = true; kill(p); log('Versuch', versuch, 'gescheitert, noch einmal'); addr = null; neuSuchen = true; }
          else if (m.returnValue === false) finish('pair fehlgeschlagen');
          else if (WTYPE === 'none' && JSON.stringify(m).indexOf('endPairing') >= 0) startGatt('endPairing');
        });
        if (WTYPE === 'none') warteAufSchluessel(fund, addr, neu);
      }
      if (WTYPE !== 'none') return setTimeout(koppeln, 300);
      // webOS 4: Die laufende Suche des Adapters vorher beenden
      if (WEBOS4) return call(LS + '/adapter/cancelDiscovery', {}, 4000).then(function () { setTimeout(function () { aufraeumen(koppeln); }, 500); });
      setTimeout(function () { aufraeumen(koppeln); }, 300);
    });
  }
  // Nie laenger, egal was haengt: Lange Suchen blockieren den Bluetooth-Dienst
  if (WTYPE === 'none') setTimeout(function () { finish('nach dem Fund nicht fertig geworden (Gesamtzeit)'); }, GESAMT * 1000);
  setTimeout(function () { if (!addr && !versuch) { kill(scan); finish('keine Remote in ' + WAIT + ' s'); } }, WAIT * 1000);
});
