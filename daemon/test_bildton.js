'use strict';
var assert = require('assert'), B = require('./bildton'), S = require('./settings');
assert.strictEqual(B.ton({}, 2), ''); assert.strictEqual(B.ton({ bereich: 'sdr', farbton: '0' }, 3), ''); assert.strictEqual(B.ton({ bereich: 'sdr', farbton: '30' }, 3), '', 'kuehl bleibt');
assert.strictEqual(B.ton({ bereich: 'dolbyHdr', farbton: '-40' }, 0), ''); assert.strictEqual(B.ton({ bereich: 'dolbyHdr', farbton: '-40' }, 2), 'rgb(184,173,154)'); assert.strictEqual(B.ton({ bereich: 'hdr10', farbton: 0 }, 2), 'rgb(184,184,184)');
assert.strictEqual(B.ton({ bereich: 'sdr', farbton: '-50' }, 2), 'rgb(255,237,204)');
var b = {}; assert(B.lies(b, { dimension: { dynamicRange: 'dolbyHdr' }, settings: { colorTemperature: '-40' } })); assert(!B.lies(b, { settings: {} })); assert.deepStrictEqual(b, { bereich: 'dolbyHdr', farbton: '-40' });
var n = { bereich: 'dolbyHdr', farbton: '-40', licht: '100' }; assert(B.lies(n, { dimension: { pictureMode: 'personalized', input: 'hdmi2' }, settings: { colorTemperature: '0', backlight: '80' } }), 'von Dolby Vision zu SDR'); assert.deepStrictEqual(n, { bereich: '', farbton: '0', licht: '80' }); assert.strictEqual(B.ton(n, 2), 'rgb(231,231,231)');
assert(B.lies(b, { settings: { backlight: '80' } })); assert.strictEqual(b.licht, '80');
function rot(l, st, be) { return +(/\d+/.exec(B.ton({ bereich: be || 'sdr', farbton: '0', licht: l }, st)) || [255])[0]; }
assert.strictEqual(B.ton({ bereich: 'sdr', farbton: '0', licht: '100' }, 2), ''); assert.strictEqual(B.ton({ bereich: 'sdr', farbton: '0', licht: '20' }, 0), '', 'aus');
assert.strictEqual(rot('80', 2), 231); [1, 2, 3].forEach(function (st) { [100, 80, 50, 20].reduce(function (v, n) { assert(rot(n, st) < rot(v, st), 'folgt'); return n; }); }); assert(rot('50', 3) < rot('50', 2) && rot('50', 2) < rot('50', 1)); assert(rot('50', 2, 'dolbyHdr') < rot('50', 2)); assert.strictEqual(rot('0', 3, 'hdr10'), 89, 'bleibt lesbar');
function y() { return true; } assert.strictEqual(S.check({}, y).menueTon, 2); assert.strictEqual(S.check({ menueTon: 0 }, y).menueTon, 0); assert.throws(function () { S.check({ menueTon: 4 }, y); });
assert.strictEqual(S.check({}, y).menueZeit, 60); assert.strictEqual(S.check({ menueZeit: 10 }, y).menueZeit, 10); [0, 15, 90, '10', null].forEach(function (z) { assert.throws(function () { S.check({ menueZeit: z }, y); }); });
console.log('OK Bildton');
