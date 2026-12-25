'use strict';
// Einstellungen je Remote: Pruefung, Vorrang, Belegung und Shortcuts
var assert = require('assert'), S = require('./settings'), L = require('./lgkeys'), y = function (a) { return a !== 'APP:fremd'; };
var A = '02:00:00:00:00:01', B = '48:a9:1c:00:00:02', s = S.clone(S.DEFAULTS); s.keys['Siri.double'] = 'NONE'; var k = S.clone(s.keys); k['Siri.short'] = 'HOME'; k['TV.long'] = 'APP:com.x';
assert.deepStrictEqual(S.check({}, y).remotes, {}); // alte Datei
s.remotes[A] = { keys: k, menu: ['SET:sound'] }; s.remotes[B] = {}; var c = S.check(s, y);
assert.deepStrictEqual(Object.keys(c.remotes), [A]); // leerer Eintrag faellt weg
assert.deepStrictEqual(S.fuer(c, A).menu, ['SET:sound']); assert.strictEqual(S.fuer(c, A).touch, c.touch); assert.strictEqual(S.fuer(c, B).keys, c.keys); assert.strictEqual(S.fuer(c, undefined).keys, c.keys);
assert(S.benutzt(c).indexOf('APP:com.x') >= 0 && S.benutzt(c).indexOf('AKT:apps') >= 0);
[[], null, 'x', { x: {} }, { '02:00:00:00:00:01': null }].forEach(function (r) { assert.throws(function () { S.check({ remotes: r }, y); }); });
function bad(o) { var r = {}; r[A] = o; assert.throws(function () { S.check({ remotes: r }, y); }); }
bad({ touch: { speed: 9 } }); bad({ keys: { 'TV.short': 'APP:fremd' } }); bad({ menu: [] }); bad({ menu: ['HOME'] });
// Belegung je Remote, Loslassen nach der Belegung vom Druecken
var map = { alle: S.keyMap(L.DEFAULT_MAP, c) }, out = []; map[A] = S.keyMap(L.DEFAULT_MAP, S.fuer(c, A));
var m = new L.Mapper({ mapFor: function (e) { return map[e.address] || map.alle; }, action: function (a, addr) { out.push(a + ' ' + addr); }, send: function () { return true; }, onSent: function (x) { out.push(x); } });
function tippe(n, a) { m.button({ name: n, down: true, address: a }); m.button({ name: n, down: false, address: a }); return out.splice(0); }
assert.deepStrictEqual(tippe('Siri', A), ['HOME']); assert.deepStrictEqual(tippe('Siri', B), ['MENU ' + B]); assert.deepStrictEqual(tippe('Up', A), ['UP']);
m.button({ name: 'Siri', down: true, address: B }); map.alle = map[A]; m.button({ name: 'Siri', down: false, address: B }); assert.deepStrictEqual(out.splice(0), ['MENU ' + B]);
console.log('OK je Remote');
// Ab 0.53: Tasten und Touchpad weichen einzeln ab, der Rest folgt dem gemeinsamen Wert
var n = S.clone(S.DEFAULTS); n.remotes[A] = { touch: { speed: 5 }, keys: { 'Mute.long': 'NONE' } }; n = S.check(n, y);
assert.deepStrictEqual(n.remotes[A], { touch: { speed: 5 }, keys: { 'Mute.long': 'NONE' } }); assert.strictEqual(S.fuer(n, A).keys['Mute.long'], 'NONE');
n.touch.hold = false; n.keys['TV.short'] = 'FAV'; n = S.check(n, y); assert.deepStrictEqual(S.fuer(n, A).touch, { on: true, speed: 5, hold: false, echt: false, halten: 3 }); assert.strictEqual(S.fuer(n, A).keys['TV.short'], 'FAV'); assert.strictEqual(S.fuer(n, B).touch.speed, 3);
n.remotes[A] = { touch: { speed: 3 } }; assert.deepStrictEqual(S.check(n, y).remotes[A], { touch: { speed: 3 } }, 'bewusst gleich bleibt fest'); n.remotes[A] = { touch: {}, keys: {} }; assert.deepStrictEqual(S.check(n, y).remotes, {});
// Datei bis 0.52: ganze Kopien. Es gilt danach genau dasselbe, gespeichert bleibt nur, was abweicht
var v = S.clone(S.DEFAULTS); delete v.einzeln; v.touch.speed = 2; v.remotes[A] = { touch: { on: true, speed: 4, hold: true, echt: false }, keys: S.clone(v.keys) }; v.remotes[A].keys['TV.short'] = 'NONE';
var w = S.check(v, y); assert.deepStrictEqual(w.remotes[A], { touch: { speed: 4 }, keys: { 'TV.short': 'NONE' } }); assert.deepStrictEqual(S.fuer(w, A).touch, Object.assign({ halten: 3 }, v.remotes[A].touch)); assert.deepStrictEqual(S.fuer(w, A).keys, v.remotes[A].keys); assert.deepStrictEqual(S.check(w, y), w);
console.log('OK je Remote, einzeln');
// Siri-Taste und Tempo beim Halten je Remote
var q = S.clone(S.DEFAULTS); q.remotes[A] = { sprechen: { 'atv.halt': 'ha', 'x.y': 'ha' }, touch: { halten: 5 } }; q = S.check(q, y); assert.deepStrictEqual(q.remotes[A], { touch: { halten: 5 }, sprechen: { 'atv.halt': 'ha' } });
assert.strictEqual(S.wer(q, A, 'atv', 'halt'), 'ha'); assert.strictEqual(S.wer(q, B, 'atv', 'halt'), 'apple'); assert.strictEqual(S.wer(q, A, 'atv', 'doppelt'), 'aus'); assert.strictEqual(S.wer(q, undefined, 'lg', 'halt'), 'ha'); bad({ sprechen: { 'lg.halt': 'x' } }); bad({ touch: { halten: 6 } });
assert.strictEqual(S.keyMap(L.DEFAULT_MAP, S.fuer(q, A)).Up.repeat, 75); assert.strictEqual(S.keyMap(L.DEFAULT_MAP, q).Up.repeat, 130, 'Vorgabe wie bisher'); assert.strictEqual(L.DEFAULT_MAP.Up.repeat, 130); assert.strictEqual(S.keyMap(L.DEFAULT_MAP, S.fuer(q, A)).VolUp.repeat, 130);
console.log('OK je Remote, Siri und Halten');
