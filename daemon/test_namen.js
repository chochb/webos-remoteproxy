'use strict';
var assert = require('assert'), fs = require('fs'), N = require('./namen'), K = require('./akku');
var F = '/tmp/siriremote-test-namen-' + process.pid + '.json', A = '60:be:c4:00:00:01', G = '48:a9:1c:00:00:02', X = 'dc:2b:2a:00:00:03', addrs = [A, G, X], g1 = {}; g1[G] = g1[X] = true;
function neu() { return new N.Namen({ file: F, log: function () {}, addrs: function () { return addrs; }, gen1: function () { return g1; } }); }
var n = neu(); assert.strictEqual(n.name(A), 'Siri Remote Alu'); assert.strictEqual(n.name(G), 'Siri Remote schwarz (00:02)'); assert.strictEqual(n.lang(A), 'Siri Remote Alu');
n.setze(G, '  Wohn\n zimmer '); assert.strictEqual(n.name(G), 'Wohn zimmer'); assert.strictEqual(n.lang(G), 'Siri Remote \u201eWohn zimmer\u201c');
assert.strictEqual(n.name(X), 'Siri Remote schwarz', 'nur noch eine ohne eigenen Namen');
n = neu(); assert.strictEqual(n.name(G), 'Wohn zimmer', 'nach Neustart');
[[X, 'WOHN ZIMMER'], [X, 'siri remote alu'], [A, new Array(26).join('x')], [A, 5], [A, undefined], ['99:99:99:99:99:99', 'x'], ['__proto__', 'x']].forEach(function (p) { assert.throws(function () { n.setze(p[0], p[1]); }); });
n.setze(G, 'wohn zimmer'); assert.strictEqual(n.name(G), 'wohn zimmer', 'eigener Name in anderer Schreibweise');
n.setze(G, ' '); assert.strictEqual(n.name(G), 'Siri Remote schwarz (00:02)'); n.setze(A, 'Siri Remote Alu'); assert.deepStrictEqual(n.d, {});
n.setze(A, 'K\u00fcche <b>'); n.vergiss(A); n.vergiss(A); assert.strictEqual(neu().name(A), 'Siri Remote Alu', 'nach dem Entkoppeln weg');
fs.writeFileSync(F, '{"x":1,"' + A + '":7,"' + G + '":"Ok"}'); assert.deepStrictEqual(neu().d, JSON.parse('{"' + G + '":"Ok"}')); fs.writeFileSync(F, 'kaputt'); assert.deepStrictEqual(neu().d, {});
// Akkuhinweis nennt den aktuellen Namen, auch wenn er erst nach dem Lesen vergeben wurde
var an = false, toast = [], k = new K.Akku({ file: F + 'a', log: function () {}, luna: function (u, p, cb) { toast.push(p.message); cb({ returnValue: true }); }, grenze: function () { return 20; }, an: function () { return an; }, name: function (a) { return n.lang(a); } });
k.meld(A, 15, 'alt'); n.setze(A, 'K\u00fcche'); an = true; k.bereit = true; k.zeige(); assert.deepStrictEqual(toast, ['Siri Remote \u201eK\u00fcche\u201c: Akku 15 %, bitte laden']);
fs.unlinkSync(F); fs.unlinkSync(F + 'a'); console.log('test_namen OK');
