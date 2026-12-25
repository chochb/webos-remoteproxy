var assert = require('assert'), fs = require('fs'), S = require('./settings'), L = require('./lgkeys'), Q = require('./quickmenu');
var D = S.DEFAULTS, cat = S.catalog([{ id: 'com.x.arte', title: 'ARTE' }, { id: 'com.webos.app.hdmi1', title: 'x' }, { id: 'com.webos.app.homeconnect', title: 'Home Dashboard' }], [{ id: 'HDMI_2', port: 2, label: 'Apple' }, { id: 'HDMI_3', port: 3, label: 'HDMI 3' }]);
var ids = cat.map(function (c) { return c.id; });
function ok(v) { return ids.indexOf(v) >= 0; }
assert.strictEqual(new Set(ids).size, ids.length); assert(ok('APP:com.x.arte'));
assert.strictEqual(cat[ids.indexOf('APP:com.webos.app.hdmi2')].label, 'HDMI 2 (Apple)'); assert.strictEqual(cat[ids.indexOf('APP:com.webos.app.hdmi3')].label, 'HDMI 3');
assert.deepStrictEqual(S.check(D, ok), D); assert.deepStrictEqual(S.check({}, ok), D);
function bad(s) { assert.throws(function () { S.check(s, ok); }); }
bad(null); bad([]); bad({ touch: { speed: 9 } }); bad({ touch: { on: 'ja' } }); bad({ atvPort: 5 }); bad({ atvNetz: 1 }); bad({ atvTon: 1 }); bad({ atvTonImmer: 1 }); assert.strictEqual(S.check({ atvTonImmer: true }, ok).atvTonImmer, true); assert.strictEqual(S.check({}, ok).atvTon, false); assert.strictEqual(S.check({ atvTon: true }, ok).atvTon, true); assert.strictEqual(S.check({ atvNetz: false }, ok).atvNetz, false); bad({ keys: { 'TV.short': 'IN_START' } }); bad({ keys: { 'TV.short': 'POWER' } });
bad({ menu: [] }); bad({ menu: ['HOME'] }); bad({ menu: ['APP:fremd'] }); bad({ menu: D.menu.concat(D.menu, D.menu) }); bad({ menu: [3] });
assert(!('Power.long' in S.check({ keys: { 'Power.long': 'HOME' } }, ok).keys));
// Vorgaben ohne die Gesten aus 0.22 entsprechen der bisherigen Belegung
var og = S.clone(D); ['TV.double', 'Siri.double', 'Mute.long'].forEach(function (k) { assert.notStrictEqual(og.keys[k], 'NONE'); og.keys[k] = 'NONE'; });
assert.deepStrictEqual(Object.assign({}, S.keyMap(L.DEFAULT_MAP, og)), Object.assign({}, L.DEFAULT_MAP));
var s = S.clone(og); s.keys['PlayPause.long'] = 'APP:com.x.arte'; s.keys['TV.long'] = 'NONE'; s.keys['Mute.short'] = 'NONE'; s.keys['Back.long'] = 'NONE';
var m = S.keyMap(L.DEFAULT_MAP, s); assert.deepStrictEqual(m.PlayPause, { short: 'PLAYPAUSE', long: 'APP:com.x.arte' }); assert.deepStrictEqual(m.TV, { key: 'HOME' }); assert.deepStrictEqual(m.Mute, {}); assert.deepStrictEqual(m.Back, { short: 'BACK' });
assert.deepStrictEqual(m.Power, L.DEFAULT_MAP.Power);
// Jede waehlbare Taste ist auf der Whitelist oder intern
cat.forEach(function (c) { assert(/^(SET:|APP:|UM:|AKT:)/.test(c.id) || ['NONE', 'MENU', 'FAV', 'PLAYPAUSE'].concat(L.ALLOWED).indexOf(c.id) >= 0, c.id); });
assert.deepStrictEqual(S.launchParams('SET:'), { id: 'com.palm.app.settings', params: {} }); assert.deepStrictEqual(S.launchParams('SET:Timer').params, { target: 'Timer' }); assert.deepStrictEqual(S.launchParams('APP:com.x.arte'), { id: 'com.x.arte' });
// Schnellmenue: 4 auf eine Seite, 7 auf zwei
function it(n) { return S.MENU_ALT.slice(0, n).map(function (a) { return { label: a, params: S.launchParams(a) }; }); }
assert.strictEqual(Q.build(it(4)).buttons.length, 4); var p = Q.build(it(7)); assert.strictEqual(p.buttons.length, 4); assert.strictEqual(p.buttons[3].params.buttons.length, 4); assert.strictEqual(Q.build(it(5)).buttons[3].params.buttons.length, 2);
// Speichern, laden, kaputte Datei
// Sprechen je Ort und Geste, Wahl aus 0.44
var J = function () { return true; }, sp = S.check({}, J).sprechen; assert.deepStrictEqual(sp, S.DEFAULTS.sprechen); assert.strictEqual(S.check({ siri: 'auto' }, J).sprechen.atv.halt, 'apple');
sp = S.check({ siri: 'ha' }, J).sprechen; assert(sp.atv.halt === 'ha' && sp.lg.halt === 'ha' && sp.atv.doppelt === 'aus'); assert.strictEqual(S.check({ siri: 'apple' }, J).sprechen.lg.halt, 'apple'); assert.strictEqual(S.DEFAULTS.sprechen.lg.halt, 'ha');
sp = S.check({ siri: 'ha', sprechen: { lg: { doppelt: 'apple' } } }, J).sprechen; assert(sp.lg.halt === 'ha' && sp.lg.doppelt === 'apple' && sp.atv.halt === 'apple'); assert.throws(function () { S.check({ sprechen: { lg: { halt: 'x' } } }, J); }); assert.throws(function () { S.check({ sprechen: null }, J); });
var F = '/tmp/siriremote-test-einstellungen.json', msg = []; S.save(F, s); assert.deepStrictEqual(S.load(F, console.log), s);
fs.writeFileSync(F, '{kaputt'); assert.deepStrictEqual(S.load(F, function () { msg.push(1); }), D); assert.strictEqual(msg.length, 1); fs.unlinkSync(F); assert.deepStrictEqual(S.load(F, function () { msg.push(1); }), D); assert.strictEqual(msg.length, 1);
console.log('OK einstellungen');
// Der TV liest die Seiten trotz UTF-8-Angabe als windows-1252: deshalb nur ASCII, Umlaute als \u00fc bzw. &#252;
['index', 'diagnose', 'onboarding'].forEach(function (f) { assert(!/[^\x00-\x7f]/.test(fs.readFileSync(__dirname + '/public/' + f + '.html', 'utf8')), f + '.html enthaelt Nicht-ASCII'); });
// CEC je Anschluss: alte Datei uebernimmt den bisherigen Anschluss
(function () {
  var assert = require('assert'), S = require('./settings'), y = function () { return true; };
  assert.deepStrictEqual(S.check({ atvPort: 2 }, y).cec, [false, true, false, false]); assert.deepStrictEqual(S.check({ atvPort: 0 }, y).cec, [false, false, false, false]);
  assert.deepStrictEqual(S.check({ atvPort: 2, cec: [true, false, true, false] }, y).cec, [true, false, true, false]);
  [[true], 'ja', [1, 2, 3, 4], [true, true, true, null], null].forEach(function (c) { assert.throws(function () { S.check({ cec: c }, y); }); }); console.log('OK cec');
  // Ohne Apple TV: neu ist keiner vorbelegt, alte Dateien ohne den Wert behalten die fruehere Vorgabe
  var fs = require('fs'), os = require('os'), path = require('path'), F = path.join(os.tmpdir(), 'siriremote-test-ohneatv-' + process.pid + '.json');
  assert(S.DEFAULTS.atvPort === 0 && S.DEFAULTS.ohneAtv === false); assert.deepStrictEqual(S.DEFAULTS.cec, [false, false, false, false]);
  assert.strictEqual(S.check({ atvPort: 0, ohneAtv: true }, y).ohneAtv, true); assert.strictEqual(S.check({ atvPort: 3, ohneAtv: true }, y).ohneAtv, false); assert.throws(function () { S.check({ ohneAtv: 1 }, y); });
  fs.writeFileSync(F, '{"touch":{"on":true}}'); assert.strictEqual(S.load(F, console.log).atvPort, 2); fs.writeFileSync(F, '{"atvPort":0,"ohneAtv":true}'); var o = S.load(F, console.log); assert(o.atvPort === 0 && o.ohneAtv === true); fs.unlinkSync(F); console.log('OK ohne Apple TV');
})();
