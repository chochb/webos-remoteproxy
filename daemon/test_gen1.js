'use strict';
// Schwarze Siri Remote (1. Gen): Tasten, TV kurz/gehalten, Wischen, Mikrofon verwerfen, neben einer 2. Gen
var assert = require('assert'), r = require('./remote'), T = require('./touch'), G = '02:00:01:00:00:0a', A = '02:00:00:12:34:56', out = [], links = [], sw = [];
var t = new T.Touch(function (e) { sw.push((e.down ? '+' : '-') + e.name); });
var h = new r.Hub(function (k, d, a) { if (k === 'button') out.push((d.down ? '+' : '-') + d.name + (d.lost ? '!' : '')); if (k === 'touch') t.touch(d); if (k === 'link') links.push([a, d.gen]); });
function N(x) { h.line('N 201 0023 ' + x); } function take() { return out.splice(0).join(' '); }
h.setSocket(true); h.line('C 200 ' + A); h.line('C 201 ' + G + ' 1'); h.line('S 201'); assert.deepStrictEqual(links.pop(), [G, 1]); assert.strictEqual(h.state.link.remotes[0].gen, 2);
[['02', 'VolUp'], ['04', 'VolDown'], ['08', 'PlayPause'], ['10', 'Siri'], ['20', 'Back'], ['80', 'Select']].forEach(function (x) { N('00' + x[0]); N('0000'); assert.strictEqual(take(), '+' + x[1] + ' -' + x[1]); });
N('0001'); assert.strictEqual(take(), ''); N('0000'); assert.strictEqual(take(), '+TV -TV'); // kurz: erst beim Loslassen
h.line('N 201 003a 0200'); h.line('N 200 0023 0002'); N('00' + '02'.repeat(100)); assert.strictEqual(take(), ''); // fremde Handles, Mikrofon
// Wisch nach rechts: [Finger][Tasten] + dasselbe Format wie die 2. Gen
function f(x, y, p, b) { x &= 0xfff; y &= 0xfff; return '01' + (b || '00') + '32000000' + Buffer.from([x & 255, x >> 8 | (y & 15) << 4, y >> 4, 0, 0, p, 0]).toString('hex'); }
N(f(-600, -400, 20)); N(f(-350, -400, 20)); N(f(-350, -400, 0)); assert.strictEqual(sw.splice(0).join(' '), '+Right -Right'); assert.strictEqual(take(), '');
N(f(-340, -400, 40, '80')); N(f(-340, -400, 40, '00')); assert.strictEqual(take(), '+Select -Select'); t.end();
N('0001'); setTimeout(function () {
  assert.strictEqual(take(), '+Power'); N('0003'); N('0001'); assert.strictEqual(take(), '+VolUp -VolUp'); N('0000'); assert.strictEqual(take(), '-Power');
  N('0001'); h.line('D 201 13'); // Abriss beim Halten: kein Ein/Aus
  setTimeout(function () { assert.strictEqual(take(), ''); console.log('test_gen1 OK'); }, 700);
}, 700);
