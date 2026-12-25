'use strict';
// Zahlen wie Apples eigener Encoder (CoreUtils, OPACKEncoderCreateData): ab 128 zwei Bytes, sonst liest der Apple TV sie negativ
(function () {
  var o = require('./companion/opack'), a = require('assert');
  [[39, '2f'], [40, '3028'], [127, '307f'], [128, '318000'], [200, '31c800'], [255, '31ff00'], [256, '310001'], [1000, '31e803'], [32767, '31ff7f'], [40000, '32409c0000'], [2147483648, '330000008000000000']].forEach(function (x) {
    a.strictEqual(o.pack(x[0]).toString('hex'), x[1]); a.strictEqual([].concat(o.unpack(o.pack(x[0])))[0], x[0]); });
})();
// Verbindung fuer den Daemon gegen den simulierten Apple TV (node 8 kompatibel)
var assert = require('assert'), companion = require('./companion/companion'), link = require('./companion/link'), fake = require('./test_companion_sim');
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
async function until(f, what) { for (var i = 0; i < 500; i++) { if (f()) return; await wait(10); } throw new Error('nicht erreicht: ' + what); }
// TV an Kabel und WLAN: Weg uebers Kabel (hier lo0), sonst der gewohnte
async function kabel(creds, port, atv) {
  var os = require('os'), echt = os.networkInterfaces, v4 = { family: 'IPv4', address: '10.0.0.2' }, v6 = { family: 'IPv6', address: 'fe80::2' };
  function netz(o, soll) { os.networkInterfaces = function () { return o; }; assert.strictEqual(link.kabelNetz(), soll, JSON.stringify(o)); os.networkInterfaces = echt; }
  var lo = [{ family: 'IPv4', address: '127.0.0.1', internal: true }];
  netz({ lo: lo, eth0: [v4, v6], wlan0: [v4, v6] }, 'eth0'); netz({ lo: lo, eth0: [v4, v6] }, ''); netz({ lo: lo, wlan0: [v4, v6] }, ''); netz({ lo: lo, eth0: [v6], wlan0: [v4, v6] }, ''); netz({ lo: lo, eth0: [v4], wlan0: [v4, v6] }, '');
  // Adresse aus der mDNS-Antwort (AAAA)
  var mdns = require('./companion/mdns'), h = Buffer.alloc(12); h.writeUInt16BE(1, 6);
  var r = mdns.parse(Buffer.concat([h, Buffer.from([1, 97, 0, 0, 28, 0, 1, 0, 0, 0, 9, 0, 16]), Buffer.from('fe80000000000000149cd52d7366bb77', 'hex')]))[0]; assert.strictEqual(r.data, 'fe80:0:0:0:149c:d52d:7366:bb77');
  var dev = Object.keys(echt()).filter(function (k) { return echt()[k].some(function (a) { return a.internal && /^fe80:/.test(a.address); }); })[0];
  function neu(o) {
    var x = { logs: [], orte: [], such: 0 };
    x.l = new link.Link({ creds: creds, wo: { host: '127.0.0.1', port: o.port || port, lokal: o.lokal }, kabel: function () { return o.dev; }, retry: [20, 20, 40], linger: 0, answer: 200, ort: function (w) { x.orte.push(w); }, log: function () { x.logs.push([].join.call(arguments, ' ')); },
      browse: function () { x.such++; return Promise.resolve(o.weg ? [] : [{ name: 'Test', port: port, addresses: ['127.0.0.1'], v6: o.v6, txt: { rpMd: 'AppleTV6,2' } }]); } });
    x.zu = async function () { x.l.want(false, true); await until(function () { return !x.l.conn; }, 'zu'); }; x.l.want(true); return x;
  }
  var x; if (dev) await new Promise(function (ok, no) { require('net').createServer(function (s) { atv.handle(s); }).on('error', no).listen(port, 'fe80::1%' + dev, ok); });
  if (dev) { // nur wo es eine lokale fe80-Adresse gibt (Mac)
    x = neu({ dev: dev, v6: ['fd00::1', 'fe80::1'] }); await until(function () { return x.l.ready; }, 'Kabel'); assert(/fe80/.test(x.l.conn.host) && /uebers Kabel/.test(x.logs.join())); assert.strictEqual(x.such, 1);
    assert.deepStrictEqual(x.orte, [{ host: '127.0.0.1', port: port, lokal: 'fe80::1' }]); assert(x.l.key('UP', true)); x.l.key('UP', false); await x.zu();
    x = neu({ dev: dev, lokal: 'fe80::1' }); await until(function () { return x.l.ready; }, 'Kabel bekannt'); assert.strictEqual(x.such, 0); await x.zu();
    x = neu({ dev: dev, lokal: 'fe80::1', port: 1, v6: ['fe80::1'] }); await until(function () { return x.l.ready; }, 'neuer Port am Kabel'); assert(x.l.conn.kabel); await x.zu();
  }
  // Kabel geht nicht oder Suche ohne Ergebnis: gewohnter Weg, beim naechsten Mal wieder suchen
  x = neu({ dev: dev || 'eth0', lokal: 'fe80::dead', v6: [] }); await until(function () { return x.l.ready; }, 'ohne Kabel'); assert.strictEqual(x.l.conn.host, '127.0.0.1'); assert.strictEqual(x.l.lokal, ''); await x.zu();
  x = neu({ dev: 'eth0', weg: true }); await until(function () { return x.l.ready; }, 'nichts gefunden'); assert.strictEqual(x.l.conn.host, '127.0.0.1'); await x.zu();
  x = neu({ dev: '', v6: ['fe80::1'] }); await until(function () { return x.l.ready; }, 'nur ein Netz'); assert.strictEqual(x.such, 0); await x.zu();
  console.log('kabel ok' + (dev ? '' : ' (ohne fe80 am eigenen Rechner)'));
}
async function main() {
  var atv = new fake.FakeAtv(), port = await atv.listen(), socks = [], stumm = false, logs = [];
  atv.server.on('connection', function (s) { socks.push(s); });
  var frame = atv.frame; atv.frame = function (st, t, o, send) { frame.call(atv, st, t, o, stumm && o._i === '_hidC' ? function () {} : send); };
  var c = new companion.Connection('127.0.0.1', port); await c.connect();
  var creds = await companion.pairSetup(c, function () { return Promise.resolve(fake.PIN); }, 'e2e-test'); c.close();
  creds.host = '127.0.0.1'; creds.port = port; creds.device_name = 'Test'; creds.rp_id = 'aa'; creds.pub_id = 'bb';
  var hids = function () { return atv.received.filter(function (m) { return m._i === '_hidC'; }).map(function (m) { return m._c._hidC + ':' + m._c._hBtS; }); };
  var such = 0, orte = [], l = new link.Link({ creds: creds, ort: function (w) { orte.push(w); }, answer: 200, retry: [20, 20, 40], linger: 50, log: function () { logs.push([].join.call(arguments, ' ')); },
    browse: function () { such++; return Promise.resolve([{ name: 'Anderer', port: 1, addresses: ['127.0.0.1'], txt: { rpMd: 'AppleTV1' } }, { name: 'Test', port: port, addresses: ['127.0.0.1'], txt: { rpMd: 'AppleTV6,2' } }]); } });
  await wait(50); assert.strictEqual(l.key('UP', true), false, 'ohne want keine Verbindung'); assert.strictEqual(l.touch(1, 1, 'down'), false);
  l.want(true); await until(function () { return l.ready; }, 'verbunden');
  // echtes Druecken und Loslassen, Reihenfolge bleibt
  assert(l.key('ENTER', true)); assert(l.key('ENTER', false)); assert(l.key('BACK', true)); assert(l.key('BACK', false));
  assert.strictEqual(l.key('UP', false), false, 'Loslassen ohne Druecken');
  ['POWER', 'SIRI', 'constructor'].forEach(function (k) { assert.strictEqual(l.key(k, true), false, k); });
  await until(function () { return hids().length === 4; }, 'Tasten'); assert.deepStrictEqual(hids(), ['6:1', '6:2', '5:1', '5:2']);
  assert(l.touch(-5, 2000, 'down')); await until(function () { return atv.received.some(function (m) { return m._i === '_hidT'; }); }, 'Touch');
  var t = atv.received.filter(function (m) { return m._i === '_hidT'; })[0]._c; assert.strictEqual(t._cx, 0); assert.strictEqual(t._cy, 1000); assert.strictEqual(t._tPh, 1);
  assert(l.touch(300, 400, 'move')); assert(l.touch(300, 400, 'up')); await until(function () { return atv.received.filter(function (m) { return m._i === '_hidT'; }).length === 3; }, 'Bewegung');
  assert.deepStrictEqual(atv.received.filter(function (m) { return m._i === '_hidT'; }).map(function (m) { return m._c._tPh; }), [1, 2, 4]);
  // Abriss: sofort Rueckfall, danach von selbst wieder da
  l.key('LEFT', true); socks[socks.length - 1].destroy(); await until(function () { return !l.ready; }, 'Abriss');
  assert.strictEqual(l.key('UP', true), false); assert.strictEqual(l.key('LEFT', false), false);
  await until(function () { return l.ready; }, 'wieder verbunden');
  // keine Antwort: Verbindung gilt als tot
  stumm = true; l.key('UP', true); await until(function () { return !l.ready; }, 'keine Antwort'); stumm = false; await until(function () { return l.ready; }, 'erholt');
  // falscher Port: Suche ueber den Namen
  l.port = 1; socks[socks.length - 1].destroy(); await until(function () { return !l.ready; }, 'Abriss 2'); await until(function () { return l.ready && such > 0; }, 'neuer Port'); assert.strictEqual(l.port, port);
  assert.deepStrictEqual(orte.slice(-1), [{ host: '127.0.0.1', port: port }], 'neuer Port gemeldet'); assert(logs.some(function (x) { return /ECONNREFUSED.*Versuch in 0 ms/.test(x); }), 'sofort suchen');
  assert.strictEqual(new link.Link({ creds: { host: 'a', port: 5 }, wo: { host: 'b', port: 6 } }).port, 6);
  // kurz im LG-Menue: Verbindung bleibt; laenger: gehaltene Taste loslassen, trennen, nicht neu verbinden
  l.want(false); await wait(10); l.want(true); await wait(80); assert(l.ready);
  l.key('DOWN', true); l.want(false); await until(function () { return !l.ready; }, 'getrennt'); await until(function () { return hids().slice(-1)[0] === '2:2'; }, 'losgelassen');
  await wait(150); assert(!l.ready && !l.conn);
  await kabel(creds, port, atv);
  var txt = logs.join('\n'); [creds.ltsk, creds.ltpk].forEach(function (k) { assert(txt.indexOf(k) < 0); });
  console.log('link ok (node ' + process.version + ')'); process.exit(0);
}
main().catch(function (e) { console.error('link FEHLER:', e && e.stack || e); process.exit(1); });
