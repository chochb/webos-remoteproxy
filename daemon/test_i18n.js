'use strict';
// Texte: Jeder Text im Code hat in jeder Sprache eine Uebersetzung mit denselben Platzhaltern und <b>, nichts ist uebrig. Startet sich selbst mit --expose-internals.
var assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), W = path.join(__dirname, '..');
if (process.execArgv.indexOf('--expose-internals') < 0) { var r = cp.spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' }); process.exit(r.status); }
var i18n = require('./i18n'), texte = require('../tools/i18n_texte').alle(W), K = Object.keys(texte).sort();
function form(s) { return (s.match(/\{\d\}|<\/?b>|\n/g) || []).sort().join(); }
assert(K.length > 500);
i18n.LISTE.forEach(function (l) {
  if (l[0] === 'de') return; var t = JSON.parse(fs.readFileSync(__dirname + '/i18n/' + l[0] + '.json', 'utf8'));
  K.forEach(function (k) { assert(typeof t[k] === 'string' && t[k], l[0] + ' fehlt: ' + k + ' (' + texte[k] + ')'); assert.strictEqual(form(t[k]), form(k), l[0] + ': ' + k); });
  Object.keys(t).forEach(function (k) { assert(texte[k], l[0] + ' unbenutzt: ' + k); });
});
// Wahl und Sprache des LG
[['auto', 'de-DE', 'de'], ['auto', 'sk-SK', 'sk'], ['auto', 'ja-JP', 'en'], ['auto', null, 'en'], ['fr', 'de-DE', 'fr'], ['auto', 'es', 'es'], ['auto', '__proto__', 'en']].forEach(function (x) { assert.strictEqual(i18n.aufloesen(x[0], x[1]), x[2]); });
assert.strictEqual(i18n.T('Akku {0} %', 5), 'Akku 5 %'); assert.strictEqual(i18n.setze('en'), true); assert.strictEqual(i18n.setze('en'), false); assert.strictEqual(i18n.setze('xx'), false);
assert.strictEqual(i18n.T('Akku {0} %', 5), 'Battery 5%'); assert.strictEqual(i18n.T('{0} startet nicht: {1}', '{1}$&', 'x'), "{1}$& doesn't start: x"); assert.strictEqual(i18n.T('gibt es nicht'), 'gibt es nicht'); assert.strictEqual(i18n.T('constructor'), 'constructor');
// Seite im Browser: gleiches Ergebnis, nur ASCII
i18n.LISTE.forEach(function (l) { i18n.setze(l[0]); var s = i18n.seite('auto'), c = {}; assert(/^[\x00-\x7e]*$/.test(s), 'ASCII'); vm.runInNewContext(s, c); assert.strictEqual(c.SPRACHE.code, l[0]); K.forEach(function (k) { assert.strictEqual(c.T(k, 1, 2), i18n.T(k, 1, 2)); }); });
fs.readdirSync(__dirname + '/public').forEach(function (f) { if (/html$/.test(f)) assert(/^[\x00-\x7e]*$/.test(fs.readFileSync(__dirname + '/public/' + f, 'latin1')), f + ' nicht ASCII'); });
// Eigene Dialoge am TV werden in jeder Sprache erkannt
var q = require('./quickmenu'); i18n.LISTE.forEach(function (l) { i18n.setze(l[0]); var t = i18n.T(M('Start auf dem Apple TV {0}'), 2); i18n.setze('de'); assert.strictEqual(q.ATV_WAHL.exec(t)[1], '2', t); }); assert.strictEqual(q.ATV_WAHL.exec('Start auf dem Apple TV x'), null);
function M(s) { return s; }
var a = cp.spawnSync(process.execPath, ['--expose-internals', W + '/tools/i18n_app.js', '--pruefen'], { encoding: 'utf8' }); assert.strictEqual(a.status, 0, a.stdout + a.stderr);
console.log('OK i18n, ' + K.length + ' Texte');
