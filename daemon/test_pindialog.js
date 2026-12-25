'use strict';
var assert = require('assert'), Q = require('./quickmenu'), calls = [], n = 0, ja = 0;
function luna(url, p, cb) { calls.push([url.split('/').pop(), p]); setTimeout(function () { cb(/create/.test(url) ? { returnValue: true, alertId: 'a' + (++n) } : { returnValue: true }); }, 5); }
var d = new Q.PinDialog(function () {}, 'app.x', function () { ja++; d.setze(null); }, luna), w = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function labels(p) { return p.buttons.map(function (b) { return b.label; }).join('|'); }
(async function () {
  d.setze('offen'); d.setze('offen'); await w(30); assert.strictEqual(calls.length, 1); assert.strictEqual(labels(calls[0][1]), 'PIN eintragen'); assert.deepStrictEqual(calls[0][1].buttons[0].params, { id: 'app.x' });
  var p2 = null; d.setze('erkannt'); await w(40); assert.deepStrictEqual(calls[1], ['closeAlert', { alertId: 'a1' }]); p2 = calls[2][1]; assert.strictEqual(labels(p2), 'PIN \u00fcbernehmen|PIN eintragen'); assert(!/\d{4}/.test(JSON.stringify(p2)));
  d.onAlert({ alertInfo: { message: '<b>Shortcuts</b>', alertId: 'x' } }); assert.strictEqual(ja, 0);
  d.onAlert({ alertInfo: { message: p2.buttons[0].params.message, alertId: 'b9' } }); await w(30); assert.strictEqual(ja, 1); assert.deepStrictEqual(calls[3], ['closeAlert', { alertId: 'b9' }]); assert.strictEqual(calls.length, 4);
  d.onAlert({ alertInfo: { message: p2.buttons[0].params.message, alertId: 'b9' } }); assert.strictEqual(ja, 1, 'ohne erkannte PIN keine Uebernahme');
  d.setze('offen'); d.setze(null); await w(40); assert.strictEqual(calls[calls.length - 1][0], 'closeAlert'); assert.strictEqual(d.id, null); // schnell wieder weg: nichts bleibt stehen
  console.log('test_pindialog OK');
})().catch(function (e) { console.error(e.stack); process.exit(1); });
