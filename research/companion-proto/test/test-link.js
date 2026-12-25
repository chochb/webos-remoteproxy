'use strict';
// Verbindung fuer den Daemon gegen den simulierten Apple TV (node 8 kompatibel)
var assert = require('assert'), companion = require('../../../daemon/companion/companion'), link = require('../../../daemon/companion/link'), fake = require('./test-e2e');
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
async function until(f, what) { for (var i = 0; i < 500; i++) { if (f()) return; await wait(10); } throw new Error('nicht erreicht: ' + what); }
async function main() {
  var atv = new fake.FakeAtv(), port = await atv.listen(), socks = [], stumm = false, logs = [];
  atv.server.on('connection', function (s) { socks.push(s); });
  var frame = atv.frame; atv.frame = function (st, t, o, send) { frame.call(atv, st, t, o, stumm && o._i === '_hidC' ? function () {} : send); };
  var c = new companion.Connection('127.0.0.1', port); await c.connect();
  var creds = await companion.pairSetup(c, function () { return Promise.resolve(fake.PIN); }, 'e2e-test'); c.close();
  creds.host = '127.0.0.1'; creds.port = port; creds.device_name = 'Test'; creds.rp_id = 'aa'; creds.pub_id = 'bb';
  var hids = function () { return atv.received.filter(function (m) { return m._i === '_hidC'; }).map(function (m) { return m._c._hidC + ':' + m._c._hBtS; }); };
  var such = 0, l = new link.Link({ creds: creds, answer: 200, retry: [20, 20, 40], linger: 50, log: function () { logs.push([].join.call(arguments, ' ')); },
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
  // Abriss: sofort Rueckfall, danach von selbst wieder da
  l.key('LEFT', true); socks[socks.length - 1].destroy(); await until(function () { return !l.ready; }, 'Abriss');
  assert.strictEqual(l.key('UP', true), false); assert.strictEqual(l.key('LEFT', false), false);
  await until(function () { return l.ready; }, 'wieder verbunden');
  // keine Antwort: Verbindung gilt als tot
  stumm = true; l.key('UP', true); await until(function () { return !l.ready; }, 'keine Antwort'); stumm = false; await until(function () { return l.ready; }, 'erholt');
  // falscher Port: Suche ueber den Namen
  l.port = 1; socks[socks.length - 1].destroy(); await until(function () { return !l.ready; }, 'Abriss 2'); await until(function () { return l.ready && such > 0; }, 'neuer Port'); assert.strictEqual(l.port, port);
  // kurz im LG-Menue: Verbindung bleibt; laenger: gehaltene Taste loslassen, trennen, nicht neu verbinden
  l.want(false); await wait(10); l.want(true); await wait(80); assert(l.ready);
  l.key('DOWN', true); l.want(false); await until(function () { return !l.ready; }, 'getrennt'); await until(function () { return hids().slice(-1)[0] === '2:2'; }, 'losgelassen');
  await wait(150); assert(!l.ready && !l.conn);
  var txt = logs.join('\n'); [creds.ltsk, creds.ltpk].forEach(function (k) { assert(txt.indexOf(k) < 0); });
  console.log('link ok (node ' + process.version + ')'); process.exit(0);
}
main().catch(function (e) { console.error('link FEHLER:', e && e.stack || e); process.exit(1); });
