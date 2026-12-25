'use strict';
// Favoriten und Shortcuts getrennt, Shortcuts als Symbole unter den Favoriten
var assert = require('assert'), S = require('./settings'), I = require('./icons'), E = require('./eigenmenue'), Q = require('./quickmenu'), y = function () { return true; }, A = '02:00:00:00:00:01', D = 'APP:com.webos.app.homeconnect';
function voll(n) { var l = []; while (l.length < n) l.push('ATV:f' + l.length); return l; }
// Dateien bis 0.38: Ziele wandern in die Favoriten, nichts geht verloren
var c = S.check({ menu: ['FAV', 'SET:', 'APP:com.webos.app.hdmi3', D, 'ATV:com.x'], fav: ['ATV:com.x', 'ATV:com.y'] }, y);
assert.deepStrictEqual(c.menu, ['FAV', 'SET:', 'APP:com.webos.app.hdmi3', D], 'ein Eingang darf bleiben'); assert.deepStrictEqual(c.fav, ['ATV:com.x', 'ATV:com.y']); assert.deepStrictEqual(S.check(c, y), c, 'zweimal gleich');
c = S.check({ menu: ['APP:a', 'SET:', 'APP:b'], fav: voll(11) }, y); assert.deepStrictEqual(c.menu, ['SET:', 'APP:b'], 'kein Platz: bleibt'); assert.strictEqual(c.fav.length, 12); assert.strictEqual(c.fav[11], 'APP:a');
assert.deepStrictEqual(S.check({ menu: ['APP:a'] }, y).menu, S.DEFAULTS.menu); assert.strictEqual(S.DEFAULTS.menu.length, 4);
var r = {}; r[A] = { menu: ['APP:a', 'SET:'], fav: ['ATV:z'] }; c = S.check({ remotes: r }, y); assert.deepStrictEqual(c.remotes[A], { menu: ['SET:'], fav: ['ATV:z', 'APP:a'] }); assert.deepStrictEqual(c.fav, []);
r[A] = { menu: ['APP:a', 'SET:'] }; c = S.check({ remotes: r }, y); assert.deepStrictEqual(c.fav, ['APP:a'], 'ohne eigene Favoriten: gemeinsame');
// Symbole
assert.strictEqual(S.check({}, y).favFuss, false); assert.throws(function () { S.check({ favFuss: 1 }, y); });
c = S.check({ favFuss: true, icons: { 'SET:': 'herz', 'AKT:apps': 'apps', 'SET:sound': 'gibtsnicht', 'AKT:app': 'constructor', HOME: 'herz', 'SET:weg': 'herz' } }, function (a) { return a !== 'SET:weg'; }); assert.deepStrictEqual(c.icons, { 'SET:': 'herz' }); assert(c.favFuss);
S.catalog([], [], []).forEach(function (x) { if (/^(SET|AKT):/.test(x.id)) assert(I.kennt(I.vorgabe(x.id)) && I.vorgabe(x.id) !== (x.id === 'AKT:apps' ? '' : 'apps'), x.id); });
assert.strictEqual(I.name('SET:', { 'SET:': 'herz' }), 'herz'); assert.strictEqual(I.name('SET:', {}), 'zahnrad'); assert.strictEqual(I.vorgabe('APP:com.webos.app.hdmi3'), 'eingang'); I.liste().forEach(function (i) { assert(/^M[\d.\sMLHVACSZa-z-]+$/.test(i.pfad), i.id); });
// Menue: Nummern der Symbole folgen auf die Kacheln
var rufe = [], los = []; function luna(u, p, cb) { rufe.push(p); cb({ returnValue: true }); }
var m = new E.Menue({ log: function () {}, luna: luna, dialog: new Q.QuickMenu(function () {}, luna), starte: function (p) { los.push(p.label); }, port: 1 }), pu = [{ label: 'A', url: 'u', params: { id: 'geheim' } }];
var fav = { art: 'fav', punkte: pu, fuss: [{ label: 'Ton', url: 'v', params: { id: 'geheim' }, pfad: 'M1 1' }], kopf: null, seite: Q.build(pu) };
function wahl(i) { m.toggle(fav); return m.meldung({ token: rufe[rufe.length - 1].params.token, was: 'wahl', i: i }); }
assert(wahl(1)); assert(wahl(0)); assert(!wahl(2)); assert.deepStrictEqual(los, ['Ton', 'A']); assert.deepStrictEqual(rufe[0].params.fuss, [{ label: 'Ton', pfad: 'M1 1' }]); assert(!/geheim/.test(JSON.stringify(rufe[0].params)));
fav.fuss = []; m.toggle(fav); assert.strictEqual(rufe.pop().params.fuss, undefined);
// CEC-Befehle als Shortcut: einzeln oder als Liste, je Anschluss
var L = require('./lgkeys'), IN = [{ id: 'HDMI_2', port: 2, label: 'AV', cec: ['SR6012'] }], kat = S.catalog([], IN, [], [2, 4]), k2 = kat.filter(function (x) { return /^CEC2:/.test(x.id); });
assert.strictEqual(k2.length, 13); assert.deepStrictEqual(k2[0], { id: 'CEC2:ALLE', label: 'SR6012: Alle Befehle', group: 'SR6012 (HDMI 2)' }); assert(kat.some(function (x) { return x.id === 'CEC4:SETUP' && x.label === 'HDMI 4: Einstellungen'; })); assert(!S.catalog([], IN, []).some(function (x) { return /^CEC/.test(x.id); }));
assert.deepStrictEqual(S.aufruf('CEC2:SETUP'), { cec: 'CEC:SETUP', port: 2 }); assert.deepStrictEqual(S.aufruf('CEC2:ALLE'), { liste: 2 }); k2.forEach(function (x) { assert(I.vorgabe(x.id) !== 'apps', x.id); });
var fs = require('fs'), f = require('path').join(require('os').tmpdir(), 'sr-fuss-' + process.pid + '.json'); function laden(o) { fs.writeFileSync(f, JSON.stringify(o)); try { return S.load(f, function () {}); } finally { fs.unlinkSync(f); } }
assert.deepStrictEqual(laden({ menu: ['CEC2:SETUP', 'CEC2:ALLE'], icons: { 'CEC2:ALLE': 'herz' } }).menu, ['CEC2:SETUP', 'CEC2:ALLE']); ['CEC2:POWER', 'CEC5:SETUP', 'CEC2:constructor', 'CEC:SETUP'].forEach(function (a) { assert.deepStrictEqual(laden({ menu: [a] }).menu, S.DEFAULTS.menu, a); });
var ak = [], mp = new L.Mapper({ map: { Siri: { key: 'CEC2:ALLE' } }, action: function (a) { ak.push(a); }, send: function () { ak.push('falsch'); }, onSent: function () {} }); mp.button({ name: 'Siri', down: true }); assert.deepStrictEqual(ak, ['CEC2:ALLE']);
m.offen = null; fav.fuss = [{ label: 'Alle', liste: 2, pfad: 'M1 1' }]; m.toggle(fav); assert.deepStrictEqual(rufe.pop().params.bleibt, [false, true]); m.toggle(fav);
var ce = { art: 'cec2', punkte: [{ label: 'Info', cec: 'CEC:INFO', port: 2, pfad: 'M2 2', matt: true, unter: 'kennt es nicht' }], kopf: { titel: 'SR6012' }, seite: Q.build([{ label: 'Info', cec: 'x' }]) }; m.toggle(ce); var cp = rufe.pop().params; assert.strictEqual(cp.titel, 'SR6012'); assert.strictEqual(cp.kacheln[0].pfad, 'M2 2'); assert(cp.kacheln[0].matt);
assert(m.meldung({ token: cp.token, was: 'wahl', i: 0 })); assert.strictEqual(los.pop(), 'Info');
console.log('OK Fusszeile'); process.exit();
