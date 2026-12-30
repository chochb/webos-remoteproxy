'use strict';
// Glasshouse: Auswahl je Fernseher, Regeln fuer Favoriten und Shortcuts, Leisten einrichten und oeffnen, Helligkeit, Ausfaelle
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), G = require('./glasshouse'), S = require('./settings'), Q = require('./quickmenu'), I = require('./icons'), K = require('./lgkeys');
var y = function () { return true; }, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-glh-')), apps = path.join(dir, 'apps'), ALLE = Object.keys(G.LISTE);
function p(f, a) { return new Promise(function (ok) { f.apply(null, (a || []).concat(function (e, j) { ok(e === undefined ? null : e); })); }); }
// Einstellungen: Ziele nur in die Favoriten, Funktionen nur in die Shortcuts, Tasten und Gesten alles
ALLE.forEach(function (n) {
  var a = 'GLH:' + n, ziel = n === 'home' || n === 'iptv'; assert.strictEqual(G.ziel(a), ziel); assert(I.kennt(I.vorgabe(a)), a); assert.notStrictEqual(I.vorgabe(a), 'apps', a); assert.deepStrictEqual(S.aufruf(a), { glh: n });
  assert.strictEqual(S.check({ keys: { 'TV.double': a, 'TippenMitte.long': a } }, y).keys['TippenMitte.long'], a);
  (ziel ? assert.doesNotThrow : assert.throws)(function () { S.check({ fav: [a] }, y); }); (ziel ? assert.throws : assert.doesNotThrow)(function () { S.check({ menu: [a] }, y); });
  assert.throws(function () { S.check({ start: a }, y); }, 'nicht als Startquelle');
});
[null, 'GLH:', 'GLH:toString', 'GLH:gibtsnicht', 'AKT:home'].forEach(function (a) { assert.strictEqual(G.name(a), null); });
var cat = S.catalog([], [], [], [], [{ id: 'GLH:leiste', label: 'L' }]); assert.deepStrictEqual(cat[cat.length - 1], { id: 'GLH:leiste', label: 'L', group: 'Glasshouse' }); assert(!S.catalog([], []).some(function (c) { return /^GLH/.test(c.id); }));
var f = path.join(dir, 'e.json'); fs.writeFileSync(f, JSON.stringify({ atvPort: 0, menu: ['GLH:leiste'], fav: ['GLH:home'], keys: { 'Mute.double': 'GLH:heller' } })); var c = S.load(f, function (a, b) { throw new Error(b); }); assert.deepStrictEqual([c.menu, c.fav, c.keys['Mute.double']], [['GLH:leiste'], ['GLH:home'], 'GLH:heller']);
assert.strictEqual(Q.build([{ label: 'L', glh: 'leiste' }]).buttons[0].params.modal, false, 'Rueckfall meldet sich ueber den zweiten Dialog');
var aus = [], mp = new K.Mapper({ map: { TV: { key: 'GLH:leiste' } }, action: function (a) { aus.push(a); }, send: function () { throw new Error('nie als Taste'); }, onSent: y }); mp.button({ name: 'TV', down: true, address: 'x' }); assert.deepStrictEqual(aus, ['GLH:leiste']);

var anfragen = [], antwort = {}, server = http.createServer(function (q, r) { var t = ''; q.on('data', function (d) { t += d; }); q.on('end', function () { anfragen.push([q.method, q.url, t && JSON.parse(t), q.headers['content-type']]); var a = antwort[q.url] || [404, { ok: false, error: 'not found' }]; r.writeHead(a[0], {}); r.end(typeof a[1] === 'string' ? a[1] : JSON.stringify(a[1])); }); });
server.listen(0, '127.0.0.1', async function () {
  var rufe = [], hin = [], neu = 0, sh = [], shOk = true, ruht = false;
  var g = new G.Glasshouse({ log: y, hinweis: function (t) { hin.push(t); }, neu: function () { neu++; }, ordner: dir, apps: apps, port: server.address().port, frist: 500,
    luna: function (u, q, cb) { rufe.push(q); cb(ruht ? { returnValue: false, errorText: 'nein' } : { returnValue: true }); },
    sh: function (a, cb) { sh.push(path.basename(a[2])); setTimeout(function () { if (shOk) fs.mkdirSync(path.join(apps, { 'homebar-app': 'com.tvweb.homebar', 'settingsbar-app': 'com.tvweb.settingsbar', 'inputbar-app': 'com.tvweb.inputbar' }[path.basename(a[2])]), { recursive: true }); cb(null); }, 10); } });
  // Kein Glasshouse auf dem LG: nichts in der Auswahl, keine Anfrage
  await p(g.hole.bind(g)); assert.deepStrictEqual([g.liste(), anfragen.length, neu], [[], 0, 0]);
  fs.writeFileSync(dir + '/tvweb.js', ''); antwort['/api/remotekeys'] = [200, { ok: true, brightnessStep: 5, brightnessBar: true, brightnessBarStyle: 'horizontal', choices: ['com.webos.app.home', 'com.tvweb.homebar', 'com.tvweb.inputbar', 'action:appSwitcher', 'action:brightnessUp', 'action:signalInfo', 'media:up', 'netflix'].map(function (x) { return { id: x }; }) }];
  await p(g.hole.bind(g)); assert.deepStrictEqual(g.liste().map(function (x) { return x.id; }), ['GLH:home', 'GLH:leiste', 'GLH:eingaenge', 'GLH:wechsler', 'GLH:heller', 'GLH:signal']); assert.strictEqual(neu, 1); await p(g.hole.bind(g)); assert.strictEqual(neu, 1, 'gleiche Auswahl meldet nichts');
  // Ausfall: Auswahl bleibt; entfernt: leer
  var gut = antwort['/api/remotekeys']; antwort['/api/remotekeys'] = [500, 'kaputt']; await p(g.hole.bind(g)); assert.strictEqual(g.liste().length, 6); antwort['/api/remotekeys'] = gut;
  // Belegt: fehlende Apps einrichten, jede einmal, nur was es hier gibt
  ['dashboard-app', 'homebar-app', 'inputbar-app'].forEach(function (d) { fs.mkdirSync(dir + '/assets/' + d, { recursive: true }); fs.writeFileSync(dir + '/assets/' + d + '/appinfo.json', '{}'); }); fs.writeFileSync(dir + '/assets/dashboard-app/install-app.sh', '');
  g.belegt(['GLH:eingaenge', 'GLH:wechsler', 'GLH:heller', 'GLH:einstellungen', 'GLH:home', 'SET:']); await g.kette; assert.deepStrictEqual(sh, ['inputbar-app']);
  // Fehlende App: einrichten, dann oeffnen
  assert.strictEqual(await p(g.tu.bind(g), ['leiste']), null); assert.deepStrictEqual(sh, ['inputbar-app', 'homebar-app']); assert.strictEqual(hin.length, 1); assert.strictEqual(rufe.length, 1); assert.strictEqual(rufe[0].id, 'com.tvweb.homebar'); assert.strictEqual(rufe[0].params.glasshouse, 'bar'); assert(rufe[0].params.press > 0);
  assert.strictEqual(await p(g.tu.bind(g), ['wechsler']), null); assert.deepStrictEqual(rufe[1], { id: 'com.tvweb.inputbar', params: { glasshouse: 'switcher' } }); assert.strictEqual(sh.length, 2);
  assert.strictEqual(await p(g.tu.bind(g), ['home']), null); assert.deepStrictEqual(rufe[2], { id: 'com.webos.app.home', params: { activateType: 'home', launchType: 'homeKey' } });
  // Helligkeit: ein Schritt, dann der Balken; er nimmt dem Film die Tasten nicht weg
  var w = [{ appId: 'com.webos.app.hdmi3' }, { appId: 'com.tvweb.inputbar' }]; assert.strictEqual(g.ohneBalken(w).length, 2); anfragen = []; antwort['/api/remotekeys/brightness'] = [200, { ok: true, level: 55 }];
  assert.strictEqual(await p(g.tu.bind(g), ['heller']), null); assert.deepStrictEqual(anfragen[0], ['POST', '/api/remotekeys/brightness', { delta: 5 }, 'application/json']); assert.deepStrictEqual(rufe[3].params, { glasshouse: 'osd', kind: 'brightness', level: 55, style: 'horizontal' }); assert.deepStrictEqual(g.ohneBalken(w), [w[0]]); assert.strictEqual(g.ohneBalken(null), null);
  await p(g.tu.bind(g), ['dunkler']); assert.deepStrictEqual(anfragen[1][2], { delta: -5 });
  // Fehler: Hinweis am LG, genau eine Antwort
  hin = []; assert.strictEqual(await p(g.tu.bind(g), ['signal']), 'not found'); ruht = true; assert.strictEqual(await p(g.tu.bind(g), ['leiste']), 'nein'); assert.strictEqual(hin.length, 2);
  shOk = false; fs.rmdirSync(apps + '/com.tvweb.homebar'); hin = []; assert(await p(g.tu.bind(g), ['leiste'])); assert.strictEqual(hin.length, 2); assert(await p(g.tu.bind(g), ['einstellungen']), 'Leiste gibt es in dieser Fassung nicht');
  server.close(); if (server.closeAllConnections) server.closeAllConnections(); assert.strictEqual(await p(g.tu.bind(g), ['signal']), 'Glasshouse antwortet nicht');
  fs.unlinkSync(dir + '/tvweb.js'); await p(g.hole.bind(g)); assert.deepStrictEqual(g.liste(), []);
  fs.rmSync ? fs.rmSync(dir, { recursive: true }) : 0; console.log('OK glasshouse');
});
process.on('unhandledRejection', function (e) { console.error(e); process.exit(1); });
