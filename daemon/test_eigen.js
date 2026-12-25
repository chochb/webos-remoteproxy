'use strict';
// Play/Pause lang und doppelt, waehrend der Apple TV im Bild ist; alles andere bleibt dort unveraendert
var assert = require('assert'), L = require('./lgkeys'), A = require('./atvkeys'), S = require('./settings'), T = require('./companion/tasten'), got = [], active = true, netz = true;
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function bel(k) { var c = S.clone(S.DEFAULTS); Object.keys(k).forEach(function (n) { c.keys[n] = k[n]; }); return S.keyMap(L.DEFAULT_MAP, c); }
var alle = bel({ 'TV.long': 'APP:nie', 'TV.double': 'APP:nie', 'Back.long': 'APP:nie' }), je = {}; function von(ev) { return je[ev.address] || alle; }
var lg = new L.Mapper({ mapFor: von, action: function (a, addr) { got.push(a + (addr ? '@' + addr : '')); }, send: function (k) { got.push('lg ' + k); return true; }, onSent: function () {} });
var cec = new L.Mapper({ map: A.MAP, press: function () { return false; }, send: function (k) { got.push('cec ' + k); return true; }, onSent: function () {} });
var held = {}, atv = new T.Tasten({ link: { key: function (k, d) { if (d && !netz || !d && !held[k]) return false; held[k] = d; got.push(k + (d ? '+' : '-')); return true; } }, cec: cec, direkt: function () { return true; }, onSent: function () {} });
var r = new A.Router({ lg: lg, atv: atv, active: function () { return active; }, eigen: new A.Eigen({ lg: lg, atv: atv, belegung: von }) });
function ev(n, d, a, x) { r.button(Object.assign({ name: n, down: d, address: a }, x)); } function tap(n, a) { ev(n, true, a); ev(n, false, a); }
function is(w, m) { assert.deepStrictEqual(got, w, m); got = []; }
async function halte(n, a) { ev(n, true, a); await wait(700); ev(n, false, a); }
(async function () {
  // ohne Belegung: echtes Druecken und Loslassen am Apple TV
  ev('PlayPause', true); is(['PLAY+']); await wait(650); ev('PlayPause', false); is(['PLAY-'], 'lang bleibt beim Apple TV');
  je.a = bel({ 'PlayPause.long': 'FAV' }); je.b = bel({ 'PlayPause.double': 'ATV:com.x' });
  await halte('PlayPause', 'a'); is(['FAV@a']); tap('PlayPause', 'a'); is(['PLAY+', 'PLAY-'], 'kurz sofort beim Loslassen'); await halte('PlayPause', 'c'); is(['PLAY+', 'PLAY-'], 'andere Remote');
  tap('PlayPause', 'b'); tap('PlayPause', 'b'); await wait(350); is(['ATV:com.x@b']); tap('PlayPause', 'b'); is([]); await wait(350); is(['PLAY+', 'PLAY-']);
  ev('PlayPause', true, 'b'); await wait(650); is(['PLAY+'], 'nur doppelt belegt: lang geht hin'); ev('PlayPause', false, 'b'); is(['PLAY-']);
  tap('PlayPause', 'b'); tap('Up', 'b'); is(['PLAY+', 'PLAY-', 'UP+', 'UP-'], 'Reihenfolge bleibt'); await wait(350); is([]);
  ev('PlayPause', true, 'a'); ev('PlayPause', false, 'a', { lost: true }); is([], 'Abriss'); ev('PlayPause', true, 'b'); await wait(650); ev('PlayPause', false, 'b', { lost: true }); is(['PLAY+', 'PLAY-'], 'nichts bleibt gedrueckt');
  // TV und Zurueck: am Apple TV nie die eigene Belegung
  await Promise.all([halte('TV'), halte('Back')]); tap('TV'); tap('TV'); is(['HOME+', 'BACK+', 'HOME-', 'BACK-', 'HOME+', 'HOME-', 'HOME+', 'HOME-']);
  netz = false; tap('PlayPause', 'a'); is(['cec PLAY'], 'CEC'); await halte('PlayPause', 'a'); is(['FAV@a']);
  active = false; await halte('PlayPause', 'a'); is(['FAV@a'], 'am LG'); tap('PlayPause', 'a'); is(['lg PLAY']);
  // Waehrend des Haltens geht ein LG-Menue auf
  active = true; ev('PlayPause', true, 'a'); active = false; await wait(650); ev('PlayPause', false, 'a'); is(['FAV@a']);
  console.log('OK Play/Pause am Apple TV'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
