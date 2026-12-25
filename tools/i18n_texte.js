'use strict';
// Sammelt die uebersetzbaren Texte: erstes Argument von T(), TX() und M() sowie Elemente mit data-t und <title>. Braucht node --expose-internals.
var fs = require('fs'), acorn = require('internal/deps/acorn/acorn/dist/acorn'), ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', hellip: '\u2026' };
function ent(s) { return s.replace(/&#(\d+);/g, function (x, n) { return String.fromCharCode(+n); }).replace(/&#x([0-9a-f]+);/gi, function (x, n) { return String.fromCharCode(parseInt(n, 16)); }).replace(/&(\w+);/g, function (x, n) { return ENT[n] || x; }); }
function js(src, o) {
  (function w(n) {
    if (n.type === 'CallExpression' && /^(T|TX|M)$/.test(n.callee.name || '') && n.arguments[0] && n.arguments[0].type === 'Literal' && typeof n.arguments[0].value === 'string') o.push(n.arguments[0].value);
    Object.keys(n).forEach(function (k) { [].concat(n[k]).forEach(function (v) { if (v && typeof v.type === 'string') w(v); }); });
  })(acorn.parse(src, { ecmaVersion: 2019, allowReturnOutsideFunction: true }));
}
exports.datei = function (f) {
  var s = fs.readFileSync(f, 'utf8'), o = [], m, r;
  if (!/\.html$/.test(f)) js(s, o); else {
    m = /<title>([^<]*)<\/title>/.exec(s); if (m) o.push(ent(m[1]).trim());
    r = /<[a-z][^>]*\sdata-t[\s>][^>]*?>?([^<]*)</g; while ((m = r.exec(s))) o.push(ent(m[1]).trim());
    r = /<script>([\s\S]*?)<\/script>/g; while ((m = r.exec(s))) js(m[1], o);
  }
  return o.filter(function (x, i) { return x && o.indexOf(x) === i; });
};
exports.alle = function (w) {
  var l = []; ['daemon', 'daemon/companion', 'daemon/public'].forEach(function (d) { fs.readdirSync(w + '/' + d).forEach(function (f) { if (/\.(js|html)$/.test(f) && !/^test_|^i18n\.js$/.test(f)) l.push(d + '/' + f); }); }); l.push('app/index.html');
  var o = {}; l.forEach(function (f) { exports.datei(w + '/' + f).forEach(function (t) { (o[t] = o[t] || []).push(f); }); }); return o;
};
