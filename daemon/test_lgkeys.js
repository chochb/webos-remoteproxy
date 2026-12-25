var assert = require('assert'), net = require('net'), fs = require('fs'), L = require('./lgkeys');
var P = '/tmp/lgkeys-test.sock', got = []; try { fs.unlinkSync(P); } catch (e) {}
net.createServer(function (c) { var b = Buffer.alloc(0); c.on('data', function (d) { b = Buffer.concat([b, d]); while (b.length >= 4 && b.length >= 4 + b.readUInt32BE(0)) { var n = b.readUInt32BE(0); got.push(/name:(\w+)\n\n$/.exec(b.slice(4, 4 + n))[1]); b = b.slice(4 + n); } }); }).listen(P, function () {
  var s = new L.Sender(P, function () {}), play = null;
  var m = new L.Mapper({ send: function (k) { return s.send(k); }, action: function (a) { got.push('*' + a); }, isPlaying: function () { return play; }, onSent: function () {} });
  function ev(n, d, lost) { m.button({ name: n, down: d, lost: lost }); }
  function step(ms, want, f) { return function () { got = []; f(); return new Promise(function (r) { setTimeout(function () { typeof want === 'function' ? want(got) : assert.deepStrictEqual(got, want); r(); }, ms); }); }; }
  function tap(n) { ev(n, true); ev(n, false); }
  new Promise(function (r) { setTimeout(r, 100); })
    .then(step(60, ['UP', 'DOWN', 'LEFT', 'RIGHT', 'ENTER', 'MUTE', 'VOLUMEUP', 'VOLUMEDOWN', 'BACK', 'HOME'], function () { ['Up', 'Down', 'Left', 'Right', 'Select', 'Mute', 'VolUp', 'VolDown', 'Back', 'TV'].forEach(tap); }))
    .then(step(100, ['*MENU'], function () { tap('Power'); tap('Siri'); }))
    .then(step(800, [], function () { ev('Siri', true); setTimeout(ev, 700, 'Siri', false); }))
    .then(step(700, ['POWER'], function () { ev('Power', true); setTimeout(ev, 660, 'Power', false); }))
    .then(step(700, ['QMENU'], function () { ev('TV', true); setTimeout(ev, 660, 'TV', false); }))
    .then(step(60, [], function () { ev('Back', true); ev('Back', false, true); }))
    .then(step(1300, function (g) { assert(g.length >= 4 && g.length <= 6, 'n=' + g.length); }, function () { ev('VolUp', true); setTimeout(ev, 1000, 'VolUp', false); }))
    .then(step(60, ['PLAY', 'PAUSE'], function () { tap('PlayPause'); tap('PlayPause'); }))
    .then(step(60, ['PAUSE'], function () { play = true; tap('PlayPause'); }))
    .then(function () { assert.strictEqual(s.send('IN_START'), false); console.log('OK'); process.exit(0); })
    .catch(function (e) { console.log(e.stack); process.exit(1); });
});
