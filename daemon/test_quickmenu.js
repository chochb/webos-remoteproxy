var assert = require('assert'), q = require('./quickmenu'), calls = [], n = 0;
var m = new q.QuickMenu(function () {}, function (u, p, cb) { var c = u.split('/').pop(); calls.push(c); cb(c === 'createAlert' ? { returnValue: true, alertId: 'x-' + (++n) } : { returnValue: true }); });
function t(want) { calls = []; m.toggle(); assert.deepStrictEqual(calls, want); }
t(['createAlert']); t(['closeAlert']); t(['createAlert']); m.onKey('RIGHT'); t(['closeAlert']);
t(['createAlert']); m.onKey('BACK'); t(['createAlert']);                       // Zurueck -> naechster Druck oeffnet
m.onKey('ENTER'); m.onAlert({ alertInfo: { message: '<b>Shortcuts</b> (Gast)', alertId: 's-9' } }); assert.strictEqual(m.id, 's-9'); t(['closeAlert']);
t(['createAlert']); m.t -= 61000; t(['createAlert']); m.onAlert({ alertInfo: { message: 'Shortcuts fremd', alertId: 'a-1' } }); assert.strictEqual(m.id, 'x-' + n);
// webOS 10: Knoepfe untereinander, darum Zeilen statt aufgefuellter Leerzeichen
var kopf = { name: 'USB-C <x>', pct: 84, prozent: true, grenze: 20 }, vier = [1, 2, 3, 4].map(function (i) { return { label: 'K' + i, params: {} }; });
q.hoch(true); var z = q.build(vier, kopf).message; assert(/^<b>Shortcuts<\/b><br>USB-C &lt;x&gt;<br><font.*&nbsp;&nbsp;84 %$/.test(z), z); assert.strictEqual(z.split('<br>').length, 3);
assert.strictEqual(q.build(vier, { name: 'A', pct: null }).message, '<b>Shortcuts</b><br>A'); assert.strictEqual(q.build(vier).message, '<b>Shortcuts</b>');
q.hoch(false); assert(!/<br>/.test(q.build(vier, kopf).message));
console.log('OK menue');
