'use strict';
// Nach dem Einschalten: Ablauf wie am C5 gemessen (22.12.2026 19:52), Rueckholen, Taste, Gruende, Kaltstart
var assert = require('assert'), S = require('./settings'), Start = require('./start').Start;
var H3 = 'com.webos.app.hdmi3', LGH = 'com.webos.app.home', GH = 'com.tvweb.homeinput', y = function () { return true; };
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function neu(x) {
  var r = { rufe: [], ziel: 'APP:' + H3, grund: 'remoteKey', frisch: false, gefragt: 0 }; Object.assign(r, x);
  r.s = new Start({ log: function () {}, ziel: function () { return r.ziel; }, app: function () { return r.ziel.indexOf('ATV:') ? r.ziel.slice(4) : H3; },
    starte: function (a, cb) { r.rufe.push(a); cb(null); }, zeige: function (cb) { r.rufe.push('zeige'); cb(null); }, grund: function (cb) { r.gefragt++; cb(r.grund); }, frisch: function () { return r.frisch; }, ruhe: 20, fenster: 150 });
  return r;
}
function p(state, processing, reason) { return { state: state, processing: processing, reason: reason }; }
function aus(r) { r.s.power(p('Active', 'Request Active Standby', 'remoteKey')); r.s.fg(''); r.s.power(p('Active Standby')); }
function an(r, grund) { r.s.power(p('Active Standby', 'Prepare Power On', grund || 'remoteKey')); r.s.fg(GH); r.s.fg(LGH); r.s.power(p('Active')); }
(async function () {
  var r = neu(); r.s.power(p('Active')); await wait(40); assert.deepStrictEqual(r.rufe, [], 'Daemon-Neustart bei laufendem LG');
  aus(r); an(r); assert.deepStrictEqual(r.rufe, [], 'erst nach Active'); await wait(40); assert.deepStrictEqual(r.rufe, ['APP:' + H3]); assert.strictEqual(r.gefragt, 0, 'Grund kam mit');
  r.s.fg(H3); r.s.fg(LGH); assert.deepStrictEqual(r.rufe, ['APP:' + H3, 'zeige'], 'Startseite legt sich darueber'); r.s.fg(H3); r.s.fg('com.netflix'); assert.strictEqual(r.rufe.length, 2, 'andere App bleibt');
  await wait(170); r.s.fg(LGH); assert.strictEqual(r.rufe.length, 2, 'Fenster vorbei');
  aus(r); an(r); await wait(40); assert.strictEqual(r.rufe.length, 3, 'zweites Einschalten'); for (var i = 0; i < 9; i++) r.s.fg(LGH); assert.strictEqual(r.rufe.length, 5, 'kein endloser Streit');
  // Bildschirm aus und Schoner sind kein Einschalten
  r = neu(); r.s.power(p('Active')); r.s.power(p('Screen Off')); r.s.power(p('Active')); r.s.power(p('Screen Saver')); r.s.power(p('Active')); await wait(40); assert.deepStrictEqual(r.rufe, []);
  // Ein anderes Geraet hat geweckt, Dauerbetrieb, Einstellung leer
  for (var g of ['hdmiCec', 'alwaysOn']) { r = neu(); aus(r); an(r, g); await wait(40); assert.deepStrictEqual(r.rufe, [], g); aus(r); an(r); await wait(40); assert.strictEqual(r.rufe.length, 1, 'danach wieder'); }
  r = neu({ ziel: '' }); aus(r); an(r); await wait(40); assert.deepStrictEqual(r.rufe, []);
  // Grund fehlt in der Meldung: nachfragen
  r = neu({ grund: 'hdmiCec' }); aus(r); r.s.power(p('Active')); await wait(40); assert.strictEqual(r.gefragt, 1); assert.deepStrictEqual(r.rufe, []);
  // Taste und sofortiges Ausschalten brechen ab
  r = neu(); aus(r); an(r); r.s.taste(); await wait(40); assert.deepStrictEqual(r.rufe, []);
  r = neu(); aus(r); an(r); r.s.power(p('Active Standby')); await wait(40); assert.deepStrictEqual(r.rufe, []);
  // Schon da: nichts tun. App auf dem Apple TV: trotzdem starten
  r = neu(); aus(r); r.s.fg(H3); r.s.power(p('Active')); await wait(40); assert.deepStrictEqual(r.rufe, []);
  r = neu({ ziel: 'ATV:com.apple.TVWatchList' }); aus(r); r.s.fg(H3); r.s.power(p('Active')); await wait(40); assert.deepStrictEqual(r.rufe, ['ATV:com.apple.TVWatchList']);
  // LG selbst neu gestartet, Daemon kommt erst nach dem Bild: nur eine Startseite ersetzen
  r = neu({ frisch: true }); r.s.fg(GH); r.s.power(p('Active')); await wait(40); assert.strictEqual(r.rufe.length, 1);
  r = neu({ frisch: true }); r.s.fg('com.netflix'); r.s.power(p('Active')); await wait(40); assert.deepStrictEqual(r.rufe, []);
  // Nach einem Stromausfall startet der LG im Standby
  r = neu({ frisch: true }); r.s.power(p('Active Standby')); an(r); await wait(40); assert.strictEqual(r.rufe.length, 1);
  // Einstellung
  assert.strictEqual(S.DEFAULTS.start, ''); assert.strictEqual(S.check({ start: 'APP:' + H3 }, y).start, 'APP:' + H3); assert.strictEqual(S.check({ start: '' }, function () { return false; }).start, ''); assert(S.benutzt(S.check({ start: 'ATV:com.a' }, y)).indexOf('ATV:com.a') >= 0);
  ['HOME', 'SET:', 'AKT:apps', 3, null].forEach(function (v) { assert.throws(function () { S.check({ start: v }, y); }, String(v)); }); assert.throws(function () { S.check({ start: 'APP:fremd' }, function () { return false; }); });
  console.log('OK start');
})().catch(function (e) { console.error(e); process.exit(1); });
