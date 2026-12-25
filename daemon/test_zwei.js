'use strict';
// Zwei Remotes gleichzeitig: Zuordnung ueber das Handle, zusammengefuehrte Tasten, Wischen im App-Umschalter
var assert = require('assert'), r = require('./remote'), atv = require('./atvkeys');
var A = '02:00:00:12:34:56', B = '11:22:33:44:55:66', ev = [], out = [];
var m = new r.Merge(function (e) { out.push((e.down ? '+' : '-') + e.name); });
var h = new r.Hub(function (t, d, a) { ev.push([t, a, t === 'button' ? (d.down ? '+' : '-') + d.name : d.connected]); if (t === 'button') m.button(a, d); });
function L(s) { s.split('|').forEach(function (x) { h.line(x); }); }
function take(x) { var y = x.splice(0); return y; }
h.setSocket(true); assert.deepStrictEqual(take(ev), [['link', null, false]]); assert.strictEqual(h.state.link.socket, true); assert.strictEqual(h.state.link.connected, false);
L('C 200 ' + A + '|E 200 1|S 200|C 203 ' + B + '|S 203'); take(ev);
assert.strictEqual(h.handle(A), '200'); assert.strictEqual(h.handle(B), '203'); assert.strictEqual(h.state.link.remotes.length, 2);
// Beide Remotes liefern Tasten, keine verdraengt die andere
L('N 200 003a 0002|N 200 003a 0000|N 203 003a 0008|N 203 003a 0000'); assert.deepStrictEqual(take(out), ['+Up', '-Up', '+Down', '-Down']);
assert.deepStrictEqual(take(ev).map(function (e) { return e[1]; }), [A, A, B, B]);
// Dieselbe Taste an beiden: ein Druck, Loslassen erst am Ende
L('N 200 003a 0200|N 203 003a 0200'); assert.deepStrictEqual(h.state.pressed, ['VolUp']);
L('N 200 003a 0000'); assert.deepStrictEqual(take(out), ['+VolUp']); L('N 203 003a 0000'); assert.deepStrictEqual(take(out), ['-VolUp']);
// Trennt sich eine mit gedrueckter Taste, laesst nur ihre los; die andere laeuft weiter
L('N 200 003a 0200|N 203 003a 0008|D 200 13'); assert.deepStrictEqual(take(out), ['+VolUp', '+Down', '-VolUp']);
assert.strictEqual(h.state.link.connected, true); assert.strictEqual(h.state.link.address, B); assert.strictEqual(h.handle(A), null);
L('N 200 003a 0200'); assert.deepStrictEqual(take(out), []); // altes Handle
// Neu verbunden mit neuem Handle; Handle der anderen ohne Trennmeldung neu vergeben
L('C 205 ' + A + '|N 205 003a 0002|N 205 003a 0000'); assert.deepStrictEqual(take(out), ['+Up', '-Up']);
L('C 203 ' + A); assert.deepStrictEqual(take(out), ['-Down']); assert.strictEqual(h.handle(B), null); assert.strictEqual(h.handle(A), '203'); L('N 205 003a 0002'); assert.deepStrictEqual(take(out), []);
L('C 206 ' + B); take(ev); h.setSocket(false); assert.deepStrictEqual(take(ev), [['link', A, false], ['link', B, false], ['link', null, false]]); assert.strictEqual(h.state.link.socket, false);
// Umschalter geht zwischen zwei Wischen auf: jede Remote laesst die Richtung los, die sie gedrueckt hat
var s = new atv.Switcher(function () {}); s.swipe({ name: 'Left', down: true }, true, A); s.key('HOME'); s.key('HOME');
assert.strictEqual(s.swipe({ name: 'Left', down: true }, true, B).name, 'Right'); assert.strictEqual(s.swipe({ name: 'Left', down: false }, true, A).name, 'Left'); assert.strictEqual(s.swipe({ name: 'Left', down: false }, true, B).name, 'Right');
console.log('test_zwei OK');
