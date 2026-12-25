var a = require('assert'), p = require('./suchsignal').parse;
function b(s) { return s.split(' ').map(function (x) { return parseInt(x, 16); }); }
var v = '03 19 C0 03 03 02 12 18 12 FF 4C 00 07 0D 02 14 03 02 02 00 00 12 34 56 44 48 46';
a.deepStrictEqual(p(b(v)), { model: 20, address: '02:00:00:12:34:56' });
a.deepStrictEqual(p(b(v).map(function (x) { return x > 127 ? x - 256 : x; })), { model: 20, address: '02:00:00:12:34:56' }); // Bytes mit Vorzeichen
a.strictEqual(p(b('16 FF 4C 00 07 11 08 01 02 03 04 05 06 07 08 09 0A 0B')), null); a.strictEqual(p(b(v).slice(0, 20)), null); a.strictEqual(p(undefined), null);
a.deepStrictEqual(p(b('02 01 06 03 02 12 18 0F FF 4C 00 8A 07 6D 02 02 02 00 01 00 00 0A 00')), { model: 'g1', ring: true, address: '02:00:01:00:00:0a' }); // gemessen 22.12.2026
a.deepStrictEqual(p(b('02 01 06 03 02 12 18 0F FF 4C 00 8A 07 66 02 02 02 00 02 00 00 0B 06')), { model: 'g1', ring: false, address: '02:00:02:00:00:0b' });
console.log('test_suchsignal OK');
