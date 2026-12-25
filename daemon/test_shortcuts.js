'use strict';
// Shortcuts: Vorgabe, Uebernahme alter Dateien, Aufrufe, Aufbau der LG-Dialoge mit Name und Akku in der Kopfzeile
var assert = require('assert'), S = require('./settings'), Q = require('./quickmenu'), y = function () { return true; }, A = '02:00:00:00:00:01', D = S.DEFAULTS;
var cat = S.catalog([{ id: 'com.x.a', title: 'A' }, { id: 'siriremote.proxy', title: 'Siri' }, { id: 'io.github.chochb.remoteproxy', title: 'Neu' }], [{ id: 'HDMI_2', port: 2, label: 'Apple' }]), ids = cat.map(function (c) { return c.id; });
D.menu.forEach(function (v) { assert(ids.indexOf(v) >= 0, v); }); assert(ids.indexOf('APP:siriremote.proxy') < 0 && ids.indexOf('APP:io.github.chochb.remoteproxy') < 0);
function menu(m, u) { return S.check({ menu: m, unter: u }, y).menu; }
assert.deepStrictEqual(menu(S.MENU_ALT), D.menu); assert.deepStrictEqual(menu(['SET:sound', 'APP:siriremote.proxy']), ['SET:sound', 'AKT:app']);
assert.deepStrictEqual(S.check({ menu: ['UM:einstellungen', 'UM:apps', 'UM:eingaenge', 'UM:aktionen'], unter: { apps: [] } }, y), D); // 0.18.0
assert.deepStrictEqual(S.check({ menu: ['SET:', 'AKT:apps', 'AKT:eingaenge', 'UM:aktionen'], unter: { aktionen: ['AKT:bildaus'] } }, y), D); // 0.18.1
var r = {}; r[A] = { menu: ['UM:aktionen', 'APP:com.x.a'], unter: {} }; var c = S.check({ remotes: r, prozent: false }, y); assert.deepStrictEqual(S.fuer(c, A).menu, ['AKT:aktionen']); assert.deepStrictEqual(c.fav, ['APP:com.x.a']); assert.strictEqual(c.prozent, false); assert.deepStrictEqual(S.check(c, y), c);
[{ menu: ['MENU'] }, { menu: ['UM:x'] }, { prozent: 1 }].forEach(function (s) { assert.throws(function () { S.check(s, y); }); });
assert.throws(function () { S.check({ menu: ['AKT:toString'] }, function (a) { return ids.indexOf(a) >= 0; }); });
assert.strictEqual(S.aufruf('AKT:eingaenge').url, 'luna://com.webos.surfacemanager/showInputPicker'); assert.strictEqual(S.aufruf('AKT:home').sonst.params.id, 'com.webos.app.home'); assert(!('sonst' in S.aufruf('AKT:apps'))); assert.deepStrictEqual(S.aufruf('AKT:aktionen').params, { appId: 'com.webos.app.screenremote' }); assert.deepStrictEqual(S.aufruf('AKT:home').params, { id: 'com.webos.app.fullhome' }); assert(ids.indexOf('AKT:home') >= 0); assert.deepStrictEqual(S.aufruf('AKT:apps'), { url: Q.LAUNCH, params: { id: 'com.webos.app.home' } });
// Dialoge
var i7 = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { label: 'P' + n, url: 'luna://x', params: {} }; }), kopf = { name: 'A<b>&', pct: 61, prozent: true, grenze: 20 };
var p = Q.build(i7, kopf), p2 = p.buttons[3].params; assert.strictEqual(p.buttons.length, 4); assert.strictEqual(p2.buttons.length, 4);
[p, p2].forEach(function (x) { assert.strictEqual(x.title, undefined); assert(/^<b>Shortcuts<\/b> \(A&lt;b&gt;&amp;\)(&nbsp;){10,}61 % <font size="2"><font color="#2ea84f">\u2588{3}<\/font><font color="#c4c4c4">\u2588\u2588<\/font><font color="#606060">\u258c<\/font><\/font>$/.test(x.message), x.message); });
function text(o) { for (var n in o) kopf[n] = o[n]; return Q.build(i7, kopf).message; }
assert(!/%/.test(text({ prozent: false }))); assert(/#d62828">\u2588<\/font><font color="#c4c4c4">\u2588{4}</.test(text({ pct: 0 }))); assert(/#2ea84f">\u2588{5}<\/font><font color="#606060/.test(text({ pct: 100 }))); assert.strictEqual(text({ pct: null }), '<b>Shortcuts</b> (A&lt;b&gt;&amp;)');
assert.strictEqual(Q.build(i7).message, '<b>Shortcuts</b>'); kopf.pct = 5; kopf.name = 'Ein sehr langer Name fuer w'; assert(/w\)&nbsp;&nbsp;<font/.test(Q.build(i7.slice(0, 1), kopf).message));
assert.deepStrictEqual([0, 20, 21, 50, 51].map(function (n) { return Q.ampel(n, 20); }), ['#d62828', '#d62828', '#f0ad00', '#f0ad00', '#2ea84f']); assert.strictEqual(Q.ampel(30, 30), '#d62828'); assert.strictEqual(Q.ampel(20, 0), '#d62828');
console.log('OK Shortcuts');
