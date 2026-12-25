'use strict';
// Schreibt app/sprachen.js: nur die Texte der App-Huelle, denn sie laeuft auch ohne Daemon. Nach Aenderungen an app/index.html oder daemon/i18n/ aufrufen.
// Aufruf: node --expose-internals tools/i18n_app.js [--pruefen]
var fs = require('fs'), path = require('path'), W = path.join(__dirname, '..'), i18n = require('../daemon/i18n'), texte = require('./i18n_texte');
var t = {}; i18n.LISTE.forEach(function (l) { if (l[0] === 'de') return; var k = JSON.parse(fs.readFileSync(W + '/daemon/i18n/' + l[0] + '.json', 'utf8')); t[l[0]] = {}; texte.datei(W + '/app/index.html').forEach(function (s) { t[l[0]][s] = k[s]; }); });
var js = '// Erzeugt von tools/i18n_app.js aus daemon/i18n/, nicht von Hand aendern\nvar SPRACHEN = ' + JSON.stringify(t, null, 1) + ', SPRACHE = {};\n' +
  "// Sprache des Fernsehers, bis der Daemon eine andere nennt\nfunction sprache(c) { c = String(c || 'en').toLowerCase().split(/[-_]/)[0]; if (c !== 'de' && !SPRACHEN[c]) c = 'en'; SPRACHE.code = c; SPRACHE.texte = SPRACHEN[c] || {}; }\nsprache(navigator.language);\n" + i18n.SEITE;
js = js.replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); });
var Z = W + '/app/sprachen.js';
if (process.argv[2] === '--pruefen') { if (!fs.existsSync(Z) || fs.readFileSync(Z, 'utf8') !== js) { console.log('app/sprachen.js ist veraltet: node --expose-internals tools/i18n_app.js'); process.exit(1); } console.log('OK app/sprachen.js'); }
else fs.writeFileSync(Z, js);
