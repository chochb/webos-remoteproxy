'use strict';
var assert = require('assert'), E = require('./eigenmenue'), Q = require('./quickmenu'), rufe = [], gestartet = [], ok = true;
function luna(u, p, cb) { rufe.push([u.split('/').pop(), p]); cb(u.indexOf('createAlert') > 0 ? { returnValue: true, alertId: 'x' } : { returnValue: u.indexOf('launch') > 0 ? ok : true, errorText: 'fehlt' }); }
function neu(f) { rufe = []; return new E.Menue({ log: function () {}, luna: luna, dialog: new Q.QuickMenu(function () {}, luna), starte: function (p) { gestartet.push(p); }, port: 8765, frist: f, erst: f }); }
function namen() { return rufe.map(function (r) { return r[0]; }); }
var s = { punkte: [{ label: 'A', url: 'u', params: { id: 'a' } }, { label: 'B', url: 'v', params: {} }], kopf: { name: 'N', pct: 0, prozent: true, farbe: '#d62828' }, seite: Q.build([{ label: 'A', params: {} }]) };
var m = neu(), p; m.toggle(s); p = rufe[0][1].params; assert.deepStrictEqual(namen(), ['launch']); assert.deepStrictEqual(p.punkte, ['A', 'B']); assert.strictEqual(p.pct, 0); assert(!JSON.stringify(p).match(/"id"/));
assert(!m.meldung({ token: 'falsch', was: 'wahl', i: 0 }) && !m.meldung(null)); assert(m.meldung({ token: p.token, was: 'da' }));
assert(m.meldung({ token: p.token, was: 'wahl', i: 1 })); assert.strictEqual(gestartet[0].label, 'B'); assert(!m.meldung({ token: p.token, was: 'wahl', i: 0 }), 'Token gilt einmal');
m.toggle(s); assert.notStrictEqual(rufe[1][1].params.token, p.token); m.toggle(s); assert.deepStrictEqual(namen(), ['launch', 'launch', 'launch']); assert.deepStrictEqual(rufe[2][1].params, { zu: true }, 'nur verstecken'); assert.strictEqual(m.offen, null);
m.toggle(s); ['99', -1, 7, 'length'].forEach(function (i) { m.toggle.call(m = neu(), s); assert(!m.meldung({ token: rufe[0][1].params.token, was: 'wahl', i: i })); }); assert.strictEqual(gestartet.length, 1);
ok = false; m = neu(); m.toggle(s); assert.deepStrictEqual(namen(), ['launch', 'closeByAppId', 'createAlert']); m.toggle(s); assert.strictEqual(namen()[3], 'closeAlert');
ok = true; m = neu(30); m.toggle(s); setTimeout(function () { assert.deepStrictEqual(namen(), ['launch', 'closeByAppId', 'launch', 'closeByAppId', 'createAlert'], 'Seite meldet sich nicht: einmal neu starten, dann LGs Dialog'); assert.deepStrictEqual(rufe[2][1], rufe[0][1], 'gleicher Inhalt');
  m = neu(); m.toggle(s); m.vorab(); assert.deepStrictEqual(namen(), ['launch'], 'offenes Menue bleibt'); m = neu(); m.bilder = function () { return ['APP:x']; }; m.vorab(); m.leben({ appId: 'siriremote.menu', event: 'stop' });
  setTimeout(function () { assert.deepStrictEqual(namen(), ['closeByAppId', 'launch']); assert.strictEqual(rufe[1][1].preload, 'full'); assert.deepStrictEqual(rufe[1][1].params, { vorab: ['APP:x'], port: 8765 }); leben(); }, 600);
}, 80);

// Vom LG beendet: nachladen, ausser beim eigenen Neustart, offenem Menue, ausgeschaltetem LG oder wenn die Seite schon wieder da ist
function leben() {
  function fall(vor, soll, was) { return new Promise(function (weiter) { var x = neu(); rufe.length = 0; x.nach = 20; vor(x); setTimeout(function () { assert.deepStrictEqual(namen(), soll, was); weiter(x); }, 60); }); }
  var stop = { appId: 'siriremote.menu', event: 'stop', reason: 'windowPolicy' };
  fall(function (x) { x.leben(stop); }, ['launch'], 'nachladen').then(function () { assert.strictEqual(rufe[0][1].preload, 'full');
    return fall(function (x) { x.leben({ appId: 'andere', event: 'stop' }); x.leben(null); }, [], 'andere App'); }).then(function () {
    return fall(function (x) { x.leben(stop); x.leben({ appId: 'siriremote.menu', event: 'launch' }); }, [], 'schon wieder da'); }).then(function () {
    return fall(function (x) { x.leben({ appId: 'siriremote.menu', event: 'stop', reason: 'memoryReclaim' }); }, [], 'Speichermangel: spaeter'); }).then(function (x) { clearTimeout(x.nt);
    return fall(function (x) { x.wach = function () { return false; }; x.leben(stop); }, [], 'LG aus'); }).then(function (x) { assert(x.fehlt); clearTimeout(x.nt);
    return fall(function (x) { x.toggle(s); x.meldung({ token: x.offen.token, was: 'da' }); x.leben(stop); assert.strictEqual(x.offen, null); x.toggle(s); }, ['launch', 'launch'], 'waehrend offen beendet: naechster Druck oeffnet'); }).then(function () {
    var x = neu(30), t; x.toggle(s); t = x.offen.token; return new Promise(function (weiter) { setTimeout(function () { assert(x.meldung({ token: t, was: 'da' }), 'nach dem Neustart da'); setTimeout(function () { assert.deepStrictEqual(namen(), ['launch', 'closeByAppId', 'launch'], 'kein LG-Dialog'); weiter(); }, 60); }, 45); }); }).then(function () {
    // Waehrend des Neustarts geschlossen: Seite wieder unsichtbar laden, nichts oeffnen
    var x = neu(20), echt = x.luna, zu; x.nach = 20; x.luna = function (u, p, cb) { if (/closeBy/.test(u)) { rufe.push(['closeByAppId', p]); zu = cb; } else echt(u, p, cb); };
    x.toggle(s); return new Promise(function (weiter) { setTimeout(function () { x.toggle(s); assert.strictEqual(x.offen, null); zu({ returnValue: true }); setTimeout(function () { assert.deepStrictEqual(namen(), ['launch', 'closeByAppId', 'launch', 'launch']); assert.strictEqual(rufe[3][1].preload, 'full'); assert.strictEqual(x.offen, null); weiter(); }, 60); }, 40); }); }).then(function () {
    druck(); console.log('OK eigenes Menue'); process.exit(); }).catch(function (e) { console.error(e); process.exit(1); });
}

// Beim Druecken unsichtbar vorbereitet, beim Loslassen gezeigt, beim Halten verworfen
function druck() {
  var a = [], f = { art: 'fav', punkte: s.punkte, seite: s.seite }, x = neu(), t, cb = function (v, neu) { a.push(neu ? 'neu' : v); };
  x.bereit(f); t = x.offen.token; assert.strictEqual(rufe[0][1].params.still, true); x.warte(t, cb); assert.deepStrictEqual(a, []); x.toggle(f); assert.deepStrictEqual(a, [true]); assert.deepStrictEqual(namen(), ['launch']); assert(x.meldung({ token: t, was: 'da' }));
  x.bereit(f); assert.strictEqual(x.offen.token, t, 'offen: Druecken aendert nichts'); x.toggle(f); assert.strictEqual(x.offen, null, 'Loslassen schliesst');
  x = neu(); a = []; x.bereit(f); t = x.offen.token; x.toggle(f); x.warte(t, cb); assert.deepStrictEqual(a, [true], 'Loslassen vor der Frage');
  x = neu(); a = []; x.bereit(f); t = x.offen.token; x.warte(t, cb); x.verwirf(); assert.deepStrictEqual(a, [false]); assert.strictEqual(x.offen, null); x.warte(t, cb); assert.deepStrictEqual(a, [false, false]);
  x.toggle(f); assert.strictEqual(rufe[1][1].params.still, undefined, 'nach dem Verwerfen normal'); x.verwirf(); assert(x.offen, 'gezeigtes Menue bleibt');
  x = neu(); a = []; x.bereit(f); x.warte(x.offen.token, cb); x.toggle(s); assert.deepStrictEqual(a, ['neu'], 'Fenster nicht verstecken'); assert.deepStrictEqual(namen(), ['launch', 'launch']); clearTimeout(x.offen.uhr);
  // Doppelklick, bevor die Seite fragt: Das zweite Menue ist schon unterwegs
  x = neu(); a = []; x.bereit(f); t = x.offen.token; x.toggle(f); x.toggle(s); x.warte(t, cb); assert.deepStrictEqual(a, ['neu']); clearTimeout(x.offen.uhr);
}
