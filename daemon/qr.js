'use strict';
// QR-Code fuer Apple Home, nur was wir brauchen: Version 2 (25 x 25), Fehlerkorrektur Q, Zeichenvorrat 0-9 A-Z und " $%*+-./:", hoechstens 29 Zeichen
var Z = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', N = 25, DATEN = 22, KORR = 22, EXP = [], LOG = [];
(function () { for (var i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; } })();
function mal(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
function korrektur(d) {
  var g = [1], i, j; for (i = 0; i < KORR; i++) { var n = g.concat(0); for (j = 0; j < g.length; j++) n[j + 1] ^= mal(g[j], EXP[i]); g = n; }
  var r = d.concat(g.slice(1).map(function () { return 0; })); for (i = 0; i < d.length; i++) { var f = r[i]; for (j = 0; j < g.length; j++) r[i + j] ^= mal(g[j], f); } return r.slice(d.length);
}
// -> Zeilen mit 0 und 1
function matrix(t) {
  var bits = '', i, j, m = [], fest = []; function b(n, l) { bits += ('0000000000000000' + n.toString(2)).slice(-l); }
  if (t.length > 29 || t.split('').some(function (c) { return Z.indexOf(c) < 0; })) throw new Error('QR: Text'); b(2, 4); b(t.length, 9);
  for (i = 0; i < t.length; i += 2) if (i + 1 < t.length) b(Z.indexOf(t[i]) * 45 + Z.indexOf(t[i + 1]), 11); else b(Z.indexOf(t[i]), 6);
  bits += '0000'.slice(0, DATEN * 8 - bits.length); while (bits.length % 8) bits += '0'; var d = bits.match(/.{8}/g).map(function (x) { return parseInt(x, 2); }); for (i = 0; d.length < DATEN; i++) d.push(i % 2 ? 17 : 236);
  bits = d.concat(korrektur(d)).map(function (x) { return ('0000000' + x.toString(2)).slice(-8); }).join('') + '0000000';
  for (i = 0; i < N; i++) { m.push([]); fest.push([]); } function s(y, x, v) { if (y < 0 || x < 0 || y >= N || x >= N) return; m[y][x] = v ? 1 : 0; fest[y][x] = 1; }
  [[0, 0], [0, N - 7], [N - 7, 0]].forEach(function (e) { for (var y = -1; y < 8; y++) for (var x = -1; x < 8; x++) { var r = Math.max(Math.abs(y - 3), Math.abs(x - 3)); s(e[0] + y, e[1] + x, r < 2 || r === 3); } });
  for (i = 8; i < N - 8; i++) { s(6, i, i % 2 === 0); s(i, 6, i % 2 === 0); }
  for (i = -2; i < 3; i++) for (j = -2; j < 3; j++) s(18 + i, 18 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  // Kennung: Fehlerkorrektur Q (3), Maske 0; steht zweimal
  var f = 3 << 3, r = f; for (i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; f = (f << 10 | r) ^ 0x5412; function k(n) { return f >> n & 1; }
  for (i = 0; i < 6; i++) { s(i, 8, k(i)); s(8, 14 - 9 - i, k(9 + i)); } s(7, 8, k(6)); s(8, 8, k(7)); s(8, 7, k(8)); for (i = 0; i < 8; i++) s(8, N - 1 - i, k(i)); for (i = 8; i < 15; i++) s(N - 15 + i, 8, k(i)); s(N - 8, 8, 1);
  var n = 0, auf = true; for (var x = N - 1; x > 0; x -= 2) { if (x === 6) x--; for (i = 0; i < N; i++) for (j = 0; j < 2; j++) { var y = auf ? N - 1 - i : i; if (!fest[y][x - j]) m[y][x - j] = +bits[n++] ^ ((y + x - j) % 2 ? 0 : 1); } auf = !auf; }
  return m.map(function (z) { return z.join(''); });
}
// Fuer <path d>, ein Kaestchen je Einheit
function pfad(t) { return matrix(t).map(function (z, y) { return z.replace(/1+|0+/g, function (l, x) { return l[0] === '1' ? 'M' + x + ' ' + y + 'h' + l.length + 'v1h-' + l.length + 'z' : ''; }); }).join(''); }
module.exports = { matrix: matrix, pfad: pfad, GROESSE: N };
