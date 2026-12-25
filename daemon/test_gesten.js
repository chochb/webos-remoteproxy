'use strict';
// Doppelklick und langer Druck: Reihenfolge, Wartezeit, alte Einstellungsdatei
var assert = require('assert'), S = require('./settings'), L = require('./lgkeys'), y = function () { return true; };
var out = [], t0, map = S.keyMap(L.DEFAULT_MAP, S.DEFAULTS), A = 'a', B = 'b';
function rec(k) { out.push(k); t0 = Date.now(); }
var m = new L.Mapper({ mapFor: function () { return map; }, action: rec, send: function (k) { rec(k); return true; }, onSent: function () {} });
function ev(n, d, a, lost) { m.button({ name: n, down: d, address: a || A, lost: lost }); }
function tap(n, a) { ev(n, true, a); ev(n, false, a); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function want(w, n) { assert.deepStrictEqual(out, w, n + ': ' + out.join()); out = []; }
(async function () {
  var s = Date.now(); tap('TV'); want([], 'wartet'); await wait(400); want(['HOME'], 'einfach'); assert(t0 - s >= 280 && t0 - s < 390, 'Wartezeit ' + (t0 - s));
  tap('TV'); await wait(100); ev('TV', true); want(['AKT:apps'], 'doppelt schon beim Druecken'); await wait(700); ev('TV', false); await wait(400); want([], 'danach nichts, auch kein lang');
  tap('Siri'); tap('Siri'); await wait(400); want(['MENU', 'FAV'], 'Siri doppelt: beide Menues in einem Fenster');
  tap('Siri'); want(['MENU'], 'Siri kurz, ohne Wartezeit'); await wait(400); want([], 'nur einmal'); ev('Siri', true); await wait(700); ev('Siri', false); await wait(400); want([], 'Siri lang bleibt frei');
  tap('TV'); tap('TV'); tap('TV'); await wait(400); want(['AKT:apps', 'HOME'], 'dreifach');
  tap('TV'); tap('Down'); await wait(400); want(['HOME', 'DOWN'], 'andere Taste: Reihenfolge');
  tap('TV', A); tap('TV', B); await wait(400); want(['HOME', 'HOME'], 'zwei Remotes sind kein Doppelklick');
  tap('TV'); ev('TV', true, A); ev('TV', false, A, true); await wait(400); want(['AKT:apps'], 'Abriss nach dem zweiten Druck');
  ev('TV', true); ev('TV', false, A, true); await wait(400); want([], 'Abriss beim ersten Druck');
  ev('TV', true); await wait(650); want(['QMENU'], 'TV lang'); ev('TV', false); await wait(350); want([], 'nach lang');
  tap('Mute'); want(['MUTE'], 'Stumm ohne Wartezeit'); ev('Mute', true); await wait(650); ev('Mute', false); want(['SET:SoundOut'], 'Stumm lang');
  ['Up', 'Select', 'Back', 'VolUp'].forEach(function (n) { tap(n); tap(n); }); want(['UP', 'UP', 'ENTER', 'ENTER', 'BACK', 'BACK', 'VOLUMEUP', 'VOLUMEUP'], 'schnelle Tasten ohne Doppelklick');
  // doppelt = Nichts: sofort wie frueher
  var c = S.clone(S.DEFAULTS); c.keys['TV.double'] = c.keys['TV.long'] = 'NONE'; map = S.keyMap(L.DEFAULT_MAP, c); ev('TV', true); want(['HOME'], 'sofort'); ev('TV', false); await wait(350); want([], 'nur einmal');
  // Datei bis 0.21: neue Vorgaben, eigene Wahl bleibt
  var alt = { 'TV.short': 'HOME', 'TV.long': 'QMENU', 'Back.long': 'EXIT', 'Siri.short': 'MENU', 'PlayPause.short': 'PLAYPAUSE', 'PlayPause.long': 'NONE', 'Mute.short': 'MUTE', 'Mute.long': 'NONE' };
  assert.deepStrictEqual(S.check({ keys: alt }, y).keys, S.DEFAULTS.keys); alt['Mute.long'] = 'APP:x'; assert.strictEqual(S.check({ keys: alt }, y).keys['Mute.long'], 'APP:x');
  var neu = S.clone(S.DEFAULTS); neu.keys['Mute.long'] = 'NONE'; assert.strictEqual(S.check(neu, y).keys['Mute.long'], 'NONE');
  assert(!('Back.double' in S.check({ keys: { 'Back.double': 'HOME', 'Siri.long': 'HOME' } }, y).keys));
  // Apps auf dem Apple TV: in der Auswahl, gespeichert und ausgeloest, bei doppelt und lang
  var N = 'ATV:com.netflix.Netflix', ids = S.catalog([], [], [{ id: 'com.netflix.Netflix', title: 'Netflix' }]).map(function (x) { return x.id; }), v = S.clone(S.DEFAULTS); assert(ids.indexOf(N) >= 0);
  ['TV', 'Siri', 'PlayPause', 'Mute'].forEach(function (k) { v.keys[k + '.double'] = N; if (k !== 'Siri') v.keys[k + '.long'] = N; }); map = S.keyMap(L.DEFAULT_MAP, S.check(v, function (x) { return ids.indexOf(x) >= 0; }));
  for (var k of ['TV', 'Siri', 'PlayPause', 'Mute']) { tap(k); tap(k); want([N], k + ' doppelt'); if (k !== 'Siri') { ev(k, true); await wait(650); ev(k, false); want([N], k + ' lang'); } }
  // frueh: beim Druecken vorbereiten, beim Halten oder Abriss verwerfen, nicht beim zweiten Druck
  var f = [], g = new L.Mapper({ mapFor: function () { return S.keyMap(L.DEFAULT_MAP, S.DEFAULTS); }, action: function (k) { f.push(k); }, frueh: function (k, x, ja) { f.push((ja ? 'vor ' : 'weg ') + k); }, send: function () { return true; }, onSent: function () {} });
  function d(n, down, lost) { g.button({ name: n, down: down, address: A, lost: lost }); } function soll(w, n) { assert.deepStrictEqual(f, w, n + ': ' + f.join()); f = []; }
  d('Siri', true); soll(['vor MENU'], 'gedrueckt'); d('Siri', false); soll(['MENU'], 'losgelassen'); d('Siri', true); soll(['FAV'], 'doppelt'); d('Siri', false); await wait(350); soll([], 'nichts mehr');
  d('Siri', true); await wait(300); soll(['vor MENU', 'weg MENU'], 'gehalten'); d('Siri', false); soll(['MENU'], 'langsamer Druck oeffnet trotzdem'); await wait(350);
  d('Siri', true); d('Siri', false, true); await wait(300); soll(['vor MENU', 'weg MENU'], 'Abriss'); d('TV', true); d('TV', false); await wait(350); soll([], 'TV: Taste, kein Menue');
  // Doppelklicken und halten gehoert der Sprache: Der zweite Druck entscheidet beim Loslassen, vorher blitzt nichts auf
  var basis = S.keyMap(L.DEFAULT_MAP, S.DEFAULTS); map = Object.assign({}, basis, { Siri: Object.assign({ warten: true }, basis.Siri) }); out = [];
  tap('Siri'); want([], 'kurz wartet'); await wait(350); want(['MENU'], 'kurz'); tap('Siri'); ev('Siri', true); want([], 'zweiter Druck'); await wait(100); ev('Siri', false); want(['FAV'], 'doppelt beim Loslassen'); await wait(350); want([], 'nur einmal');
  tap('Siri'); ev('Siri', true); await wait(650); ev('Siri', false); await wait(350); want([], 'doppelt halten: frei'); map.Siri = { warten: true, short: 'MENU' }; tap('Siri'); tap('Siri'); await wait(350); want(['MENU'], 'ohne Doppelklick-Belegung');
  console.log('OK gesten');
})().catch(function (e) { console.log(e.stack); process.exit(1); });
