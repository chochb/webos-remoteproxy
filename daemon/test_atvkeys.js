var assert = require('assert'), L = require('./lgkeys'), A = require('./atvkeys');
var got = [], active = true, sent = [];
function mk(tag, map) { return new L.Mapper({ map: map, action: function (a) { got.push(tag + '*' + a); }, send: function (k) { got.push(tag + k); return true; }, onSent: function () {} }); }
var r = new A.Router({ lg: mk('L:'), atv: mk('A:', A.MAP), active: function () { return active; } });
function ev(n, d) { r.button({ name: n, down: d }); }
function tap(n) { ev(n, true); ev(n, false); }
function step(ms, want, f) { return function () { got = []; f(); return new Promise(function (res) { setTimeout(function () { typeof want === 'function' ? want(got) : assert.deepStrictEqual(got, want); res(); }, ms); }); }; }
var H = { appId: 'com.webos.app.hdmi2', windowType: '_WEBOS_WINDOW_TYPE_CARD' };
function only(more) { return A.onlyApp([H].concat(more), H.appId); }
assert.strictEqual(only([]), true); assert.strictEqual(only([{ appId: 'com.webos.app.spinner', windowType: '_WEBOS_WINDOW_TYPE_SPINNER' }]), true);
assert.strictEqual(only([{ appId: 'com.webos.app.volume', windowType: '_WEBOS_WINDOW_TYPE_VOLUME' }, { appId: 'com.webos.app.toast', windowType: '_WEBOS_WINDOW_TYPE_TOAST' }]), true);
[['com.palm.app.settings', '_WEBOS_WINDOW_TYPE_OVERLAY'], ['com.webos.app.quicksettings', '_WEBOS_SYSTEM_UI_TYPE_OVERLAY'], ['com.webos.app.home', '_WEBOS_WINDOW_TYPE_HOME'], ['com.webos.app.alert', '_WEBOS_WINDOW_TYPE_ALERT']]
  .forEach(function (w) { assert.strictEqual(only([{ appId: w[0], windowType: w[1] }]), false, w[0]); });
assert.strictEqual(A.onlyApp(null, H.appId), false); assert.strictEqual(A.onlyApp([], H.appId), false);
var j = A.splitJson('{"a":1}\n{\n "b": "}{\\"", "c": {"d": 2}\n}\n{"e":'); assert.deepStrictEqual(j.items.map(JSON.parse), [{ a: 1 }, { b: '}{"', c: { d: 2 } }]); assert.strictEqual(j.rest, '{"e":');
Promise.resolve()
  .then(step(20, ['A:UP', 'A:ENTER', 'A:BACK', 'A:HOME', 'A:PLAY', 'L:VOLUMEUP', 'L:VOLUMEDOWN', 'L:MUTE', 'L:*MENU'], function () { ['Up', 'Select', 'Back', 'TV', 'PlayPause', 'VolUp', 'VolDown', 'Mute', 'Siri'].forEach(tap); }))
  .then(step(20, ['L:UP', 'L:HOME'], function () { active = false; tap('Up'); tap('TV'); }))
  .then(step(700, ['A:HOME'], function () { active = true; ev('Back', true); setTimeout(ev, 660, 'Back', false); }))
  .then(step(700, ['L:POWER'], function () { ev('Power', true); setTimeout(ev, 660, 'Power', false); }))
  // Eingang wechselt waehrend des Haltens: Loslassen beendet die Wiederholung am alten Ziel
  .then(step(1400, function (g) { assert(g.length >= 1 && g.length <= 3 && g.every(function (k) { return k === 'A:RIGHT'; }), g.join()); }, function () { ev('Right', true); setTimeout(function () { active = false; ev('Right', false); }, 700); }))
  .then(function () {
    var pend = [], s = new A.Sender(function (u, p, cb) { sent.push(p.key); pend.push(cb); }, function () {});
    assert.strictEqual(s.send('VOLUMEUP'), false); assert.strictEqual(s.send('constructor'), false);
    assert.deepStrictEqual(['UP', 'DOWN', 'LEFT', 'RIGHT'].map(function (k) { return s.send(k); }), [true, true, true, false]);
    assert.strictEqual(sent.length, 1); pend.shift()({ returnValue: true }); pend.shift()({ returnValue: false }); pend.shift()({ returnValue: true });
    assert.deepStrictEqual(sent, [0x01000013, 0x01000015, 0x01000012]); console.log('OK');
  }).catch(function (e) { console.log(e.stack); process.exit(1); });
// App-Umschalter: nur dort sind links/rechts beim Wischen gedreht
(function () {
  var assert = require('assert'), A = require('./atvkeys'), s = new A.Switcher(function () {}), real = Date.now, now = 1e6; Date.now = function () { return now; };
  function w(n, act) { var d = s.swipe({ name: n, down: true }, act !== false).name, u = s.swipe({ name: n, down: false }, true); assert.strictEqual(u.name, d); assert.strictEqual(u.down, false); return d; }
  assert.strictEqual(w('Left'), 'Left'); s.key('HOME'); assert.strictEqual(w('Left'), 'Left');
  now += 900; s.key('HOME'); assert.strictEqual(w('Left'), 'Left', 'zu langsam'); now += 200; s.key('HOME');
  assert.strictEqual(w('Left'), 'Right'); assert.strictEqual(w('Right'), 'Left'); assert.strictEqual(w('Up'), 'Up'); assert.strictEqual(w('Down'), 'Down');
  s.key('RIGHT'); s.key('UP'); assert.strictEqual(w('Left'), 'Right', 'bleibt beim Blaettern und Schliessen offen');
  ['ENTER', 'BACK', 'HOME'].forEach(function (k) { now += 5000; if (!s.open) { s.key('HOME'); s.key('HOME'); } assert(s.open); s.key(k); assert.strictEqual(w('Left'), 'Left', k); });
  now += 5000; s.key('HOME'); s.key('HOME'); s.held = {}; s.swipe({ name: 'Left', down: true }, true); s.key('ENTER'); assert.strictEqual(s.swipe({ name: 'Left', down: false }, true).name, 'Right', 'Loslassen passt zum Druecken');
  now += 5000; s.key('HOME'); s.key('HOME'); assert.strictEqual(w('Left', false), 'Left', 'LG im Vordergrund');
  now += 5000; s.key('HOME'); s.key('HOME'); now += 61000; assert.strictEqual(w('Left'), 'Left', 'Zeitlimit');
  Date.now = real; console.log('OK umschalter');
})();
