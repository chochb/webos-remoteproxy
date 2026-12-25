// node test_remote.js <mitschnitt> – prueft Dekoder gegen echten Mitschnitt vom TV
var assert = require('assert'), fs = require('fs'), r = require('./remote');
assert.deepStrictEqual(r.parseTouch(Buffer.from('32200c019feec05b2909e4', 'hex')).fingers[0], { x: -353, y: -1010, pressure: 0x09, flags: 0xe4 });
var down = [], up = 0, touch = 0, d = new r.Decoder(function (t, e) { if (t === 'button') { if (e.down) down.push(e.name); else up++; } if (t === 'touch') touch++; });
fs.readFileSync(process.argv[2], 'utf8').split('\n').forEach(function (l) { if (l) d.line(l.replace(/^\S+ /, '')); });
console.log(down.join(' '), '| Touch', touch, '| ready', d.state.link.ready);
assert.deepStrictEqual(down.slice(-11), ['Up', 'Right', 'Down', 'Left', 'Select', 'Back', 'TV', 'PlayPause', 'VolUp', 'VolDown', 'Mute']);
assert.strictEqual(up, down.length); assert(d.state.link.ready);
d.line('N 202 003a 0002'); d.line('D 202 13'); assert.deepStrictEqual(d.state.pressed, []);
console.log('OK');
