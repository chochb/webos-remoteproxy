'use strict';
var assert = require('assert'), net = require('net'), P = require('./klingelpruefung').Pruefung;
(async function () {
  var an = true, rufe = [], darf = true, dienste = true, abos = 0, ha = { 'binary_sensor.klingel': 'off', 'binary_sensor.tot': 'unavailable', 'button.tuer': 'unknown' }, gefragt = {};
  var p = new P({ log: function () {}, zeit: { zustand: 60, kamera: 300 }, verbunden: function () { return an; }, ruf: function (d, x, cb) { rufe.push(d); if (!dienste) return false; setTimeout(function () { cb(darf, darf ? '' : 'keine Antwort'); }, 5); return true; },
    abonniere: function () { abos++; p.abos().forEach(function (e) { if (gefragt[e]) return; gefragt[e] = true; if (ha[e]) setTimeout(function () { p.wert(e, ha[e]); }, 5); }); } });
  async function ist(was, wert, soll) { assert.deepStrictEqual(await p.pruefe(was, wert), soll, was + ' ' + wert); }
  await ist('ha', undefined, { ok: true }); darf = false; await ist('ha', undefined, { ok: false, grund: 'aktionen', wert: undefined }); dienste = false; await ist('ha', undefined, { ok: false, grund: 'aktionen', wert: undefined });
  await ist('sensor', 'binary_sensor.klingel', { ok: true, wert: 'off' }); await ist('sensor', 'binary_sensor.klingel', { ok: true, wert: 'off' }); p.wert('binary_sensor.klingel', 'on'); await ist('sensor', 'binary_sensor.klingel', { ok: true, wert: 'on' });
  p.wert('binary_sensor.schon_abonniert', 'off'); await ist('sensor', 'binary_sensor.schon_abonniert', { ok: true, wert: 'off' }); // von der Klingel selbst, vor der Pruefung gemeldet
  await ist('sensor', 'binary_sensor.fehlt', { ok: false, grund: 'unbekannt', wert: undefined }); await ist('sensor', 'binary_sensor.tot', { ok: false, grund: 'weg', wert: 'unavailable' });
  await ist('oeffner', 'button.tuer', { ok: true, wert: 'unknown' }); assert(rufe.every(function (r) { return r === 'persistent_notification.dismiss'; }), 'oeffnet nie');
  await ist('sensor', 'button.tuer', { ok: false, grund: 'form', wert: undefined }); await ist('oeffner', 'lock.tuer', { ok: false, grund: 'form', wert: undefined }); await ist('kamera', 'rtsp://u:p@h/x', { ok: false, grund: 'form', wert: undefined }); await ist('constructor', 'x', { ok: false, grund: 'form', wert: undefined });
  var kam, antwort; dienste = true; p.o.ruf = function (d, x, cb, v) { kam = [d, v]; setTimeout(function () { if (antwort === null) cb(false, 'x'); else cb(true, '', Buffer.from(JSON.stringify({ response: antwort }))); }, 5); return true; };
  antwort = [3, [['binary_sensor.tuer', 'T\u00fcr'], ['binary_sensor.klingel', 'Klingel'], ['light.x', 'x'], ['input_boolean.a', 'A']]];
  var erg = { ok: true, liste: [['binary_sensor.klingel', 'Klingel'], ['binary_sensor.tuer', 'T\u00fcr'], ['input_boolean.a', 'A']], vorn: 1 };
  assert.deepStrictEqual((await p.liste('sensor')).liste[0], erg.liste[0]); assert(kam[0] === 'recorder.get_statistics' && /binary_sensor/.test(kam[1]));
  antwort = JSON.stringify([2, [antwort[1][0], antwort[1][1], antwort[1][3]]]); assert.deepStrictEqual(await p.liste('sensor'), erg, 'auch als Text'); antwort = null; assert.deepStrictEqual(await p.liste('oeffner'), { ok: false }); antwort = 5; assert.deepStrictEqual(await p.liste('oeffner'), { ok: false }); assert.deepStrictEqual(await p.liste('kamera'), { ok: false }); assert.deepStrictEqual(await p.liste('__proto__'), { ok: false });
  antwort = [['Hauseingang', 'ABB', [['binary_sensor.klingel_batterie', 'Klingel Batterie'], ['binary_sensor.klingel', 'Klingel']], [['button.neu', 'Refresh'], ['button.auf', 'T\u00fcr\u00f6ffner']], [['rtsp_url', 'rtsp://127.0.0.1:1/a'], ['x', 'rtsp://10.0.0.8/b'], ['lan_rtsp_url', 'rtsp://10.0.0.9:2/c'], ['lan_y', 'rtsp://u:p@10.0.0.9/d']]], ['Nur Klingel', '', [['binary_sensor.gong', 'Doorbell']], [['button.neu', 'Restart']], []], ['Fremd', '', [['binary_sensor.x', 'Label']], [], []]];
  assert.deepStrictEqual(await p.geraete(), { ok: true, liste: [{ name: 'Hauseingang', hersteller: 'ABB', sensor: 'binary_sensor.klingel', oeffner: 'button.auf', kamera: 'rtsp://10.0.0.9:2/c' }, { name: 'Nur Klingel', hersteller: '', sensor: 'binary_sensor.gong', oeffner: '', kamera: '' }] });
  assert(/device_entities/.test(kam[1]) && /'@' not in v/.test(kam[1])); antwort = null; assert.deepStrictEqual(await p.geraete(), { ok: false }); antwort = [5]; assert.deepStrictEqual(await p.geraete(), { ok: false });
  an = false; assert.deepStrictEqual(await p.geraete(), { ok: false }); await ist('sensor', 'binary_sensor.klingel', { ok: false, grund: 'getrennt', wert: undefined });
  var daten = 0, s = net.createServer(function (c) { c.on('data', function () { daten++; }); c.on('error', function () {}); }); await new Promise(function (r) { s.listen(0, '127.0.0.1', r); }); var port = s.address().port;
  await ist('kamera', 'rtsp://127.0.0.1:' + port + '/tuer', { ok: true }); await new Promise(function (r) { setTimeout(r, 30); }); assert.strictEqual(daten, 0, 'nichts gesendet'); s.close(); await ist('kamera', 'rtsp://127.0.0.1:' + port + '/tuer', { ok: false, grund: 'zu', wert: undefined });
  for (var i = 0; i < 12; i++) p.pruefe('sensor', 'binary_sensor.x' + i); an = true; for (i = 0; i < 12; i++) await p.pruefe('sensor', 'binary_sensor.y' + i); assert(p.abos().length <= 10);
  console.log('OK klingelpruefung'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
