'use strict';
// Apps auf dem Apple TV: Liste, Start, Umschalten des Eingangs; gegen den simulierten Apple TV
var assert = require('assert'), fs = require('fs'), companion = require('./companion/companion'), Link = require('./companion/link').Link, A = require('./companion/apps'), fake = require('./test_companion_sim');
var S = require('./settings'), Q = require('./quickmenu'), E = require('./eigenmenue'), F = '/tmp/siriremote-test-atv-apps.json';
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
async function until(f, what) { for (var i = 0; i < 500; i++) { if (f()) return; await wait(10); } throw new Error('nicht erreicht: ' + what); }
assert.deepStrictEqual(A.pruefe({ 'com.b': 'beta', 'com.a': ' Alpha\n', '../x': 'X', 'com.leer': ' ', 'com.zahl': 3 }), [{ id: 'com.a', title: 'Alpha' }, { id: 'com.b', title: 'beta' }]);
[null, 'x', undefined].forEach(function (x) { assert.deepStrictEqual(A.pruefe(x), []); });
// Einstellungen: nur Apps aus der Liste, Form reicht beim Laden
var cat = S.catalog([], [], [{ id: 'com.netflix.Netflix', title: 'Netflix' }]), ids = cat.map(function (c) { return c.id; }), y = function (a) { return ids.indexOf(a) >= 0; };
assert.strictEqual(cat[cat.length - 1].label, 'Netflix (Apple TV)');
var s = S.check({ menu: ['ATV:com.netflix.Netflix'], keys: { 'PlayPause.long': 'ATV:com.netflix.Netflix' } }, y); assert.throws(function () { S.check({ menu: ['ATV:com.fremd'] }, y); });
S.save(F, s); assert.deepStrictEqual(S.load(F, console.log), s); fs.unlinkSync(F); assert.deepStrictEqual(S.aufruf('ATV:com.a'), { atv: 'com.a' });
// Taste loest die Aktion aus, statt etwas an den LG zu senden
var L = require('./lgkeys'), taste = [], mp = new L.Mapper({ map: S.keyMap(L.DEFAULT_MAP, S.check({ keys: { 'Siri.short': 'ATV:com.netflix.Netflix', 'Siri.double': 'NONE' } }, y)), action: function (a) { taste.push(a); }, send: function (k) { taste.push('LG ' + k); return true; }, onSent: function () {} });
mp.button({ name: 'Siri', down: true }); mp.button({ name: 'Siri', down: false }); assert.deepStrictEqual(taste, ['ATV:com.netflix.Netflix']);
// LG-Dialog als Rueckfall: Knopf meldet sich ueber einen zweiten Dialog, auch von Seite 2
var rufe = [], gestartet = [], p = [0, 1, 2, 3, 4].map(function (i) { return i === 4 ? { label: 'Netflix', atv: 'com.netflix.Netflix' } : { label: 'P' + i, url: 'luna://x', params: {} }; }), seite = Q.build(p), knopf = seite.buttons[3].params.buttons[1];
function luna(u, q, cb) { rufe.push(u.split('/').pop()); cb({ returnValue: u.indexOf('launch') < 0, alertId: 'z' }); }
var m = new E.Menue({ log: function () {}, luna: luna, dialog: new Q.QuickMenu(function () {}, luna), starte: function (x) { gestartet.push(x.atv); }, port: 1 }); m.toggle({ punkte: p, kopf: null, seite: seite });
m.onAlert({ alertInfo: { message: knopf.params.message, alertId: 'q' } }); assert.deepStrictEqual(gestartet, ['com.netflix.Netflix']); assert.strictEqual(rufe.pop(), 'closeAlert');
['Start auf dem Apple TV 0', 'Start auf dem Apple TV 9', 'fremd'].forEach(function (t) { m.onAlert({ alertInfo: { message: t, alertId: 'q' } }); }); assert.strictEqual(gestartet.length, 1);

async function main() {
  var atv = new fake.FakeAtv(), port = await atv.listen(), c = new companion.Connection('127.0.0.1', port); await c.connect();
  atv.apps = {}; for (var i = 0; i < 40; i++) atv.apps['com.x.app' + i] = 'App ' + i; atv.apps['com.netflix.Netflix'] = 'Netflix'; atv.apps['com.zwei'] = 'Netflix'; // gleiche Namen, viele Eintraege
  var creds = await companion.pairSetup(c, function () { return Promise.resolve(fake.PIN); }, 'e2e-test'); c.close(); creds.host = '127.0.0.1'; creds.port = port; creds.device_name = 'Test';
  var bild = false, grund = null, schalter = 0, neu = 0, apps, link = new Link({ creds: creds, linger: 20, retry: [60000], browse: function () { return Promise.resolve([]); }, bereit: function (l) { apps.verbunden(l); } });
  var o = { file: F, log: function () {}, link: function () { return link; }, bereit: function () { return grund; }, imBild: function () { return bild; }, zeige: function () { schalter++; bild = true; setTimeout(function () { link.want(true); }, 20); }, geaendert: function () { neu++; }, frist: 3000 };
  function start(id) { return new Promise(function (r) { apps.start(id, r); }); }
  function starts() { return atv.received.filter(function (x) { return x._i === '_launchApp'; }).map(function (x) { return x._c; }); }
  apps = new A.Apps(o);
  // Apple TV nicht im Bild: umschalten, verbinden, starten; die Liste kommt gleich mit
  assert.strictEqual(await start('com.netflix.Netflix'), null); assert.strictEqual(schalter, 1); assert.deepStrictEqual(starts(), [{ _bundleID: 'com.netflix.Netflix' }]);
  await until(function () { return apps.liste.length === 42; }, 'Liste'); assert.strictEqual(neu, 1); assert.strictEqual(apps.name('com.zwei'), 'Netflix'); assert.strictEqual(new A.Apps(o).liste.length, 42, 'gespeichert');
  // im Bild: sofort, ohne umzuschalten; Fehler des Apple TV kommt an, Verbindung bleibt
  assert.strictEqual(await start('com.x.app1'), null); assert.strictEqual(schalter, 1); assert(/meldet Fehler 4/.test(await start('com.weg'))); assert(link.ready);
  assert.strictEqual(await start('../x'), 'Kennung ungueltig'); grund = 'aus'; assert.strictEqual(await start('com.x.app1'), 'aus'); grund = null;
  // Abriss mit langer Wartezeit: der Start verbindet sofort neu
  link.drop(link.conn, 'Test'); assert(!link.ready); assert.strictEqual(await start('com.x.app2'), null); await until(function () { return link.ready; }, 'neu'); assert.strictEqual(neu, 1, 'gleiche Liste meldet nichts');
  // keine Verbindung: Zeitlimit; ein neuer Start ersetzt den wartenden
  link.want(false, true); await until(function () { return !link.ready; }, 'getrennt'); o.frist = 100; var n = starts().length, a = start('com.x.app3'), b = start('com.x.app4');
  assert.strictEqual(await a, 'ersetzt'); assert.strictEqual(await b, 'keine Verbindung zum Apple TV'); link.want(true); await until(function () { return link.ready; }, 'wieder'); await wait(50); assert.strictEqual(starts().length, n, 'kein verspaeteter Start');
  apps.leer(); assert.strictEqual(apps.liste.length, 0); assert(!fs.existsSync(F));
  console.log('OK apps (node ' + process.version + ')'); process.exit(0);
}
main().catch(function (e) { console.error('apps FEHLER:', e && e.stack || e); process.exit(1); });
