'use strict';
// Prueft, dass alle Quelldateien als ECMAScript 2017 parsebar sind (Sprachstand node 8).
// Nutzt den in node >= 12 eingebauten acorn-Parser:
//   node --expose-internals test/check-es2017.js
// Prueft NUR Syntax, keine fehlenden APIs (z. B. Promise.prototype.finally); dafuer
// zusaetzlich die API-Liste unten per Textsuche.
var fs = require('fs');
var path = require('path');
var acorn = require('internal/deps/acorn/acorn/dist/acorn');
var root = path.join(__dirname, '..');
var files = [];
['bin', 'test'].forEach(function (d) {
  fs.readdirSync(path.join(root, d)).forEach(function (f) {
    if (/\.js$/.test(f) && f !== 'check-es2017.js' && f !== 'test-crypto.js') files.push(path.join(root, d, f));
  });
});
files = files.concat(process.argv.slice(2)); // weitere Dateien, z. B. daemon/*.js
// APIs, die es in node 8.12 nicht gibt
var BAD_API = [/\.finally\(/, /Object\.fromEntries/, /\.flat\(/, /\.flatMap\(/, /BigInt/, /\bcrypto\.hkdf/,
  /generateKeyPair/, /createPrivateKey/, /\.matchAll\(/, /globalThis/, /assert\.rejects/, /fs\.promises/,
  /readBig(U)?Int64/, /\?\?/, /\?\./];
var ok = true;
files.forEach(function (f) {
  var src = fs.readFileSync(f, 'utf8').replace(/^#!.*/, '');
  try {
    acorn.parse(src, { ecmaVersion: 2017, sourceType: 'script' });
  } catch (e) {
    ok = false;
    console.log('SYNTAX ' + path.relative(root, f) + ': ' + e.message);
  }
  var code = src.replace(/\/\/.*$/gm, '');
  // BigInt ist erlaubt, wo die Datei selbst prueft, ob es das gibt, und sonst einen anderen Weg geht
  if (/typeof BigInt === 'function'/.test(code)) code = code.replace(/BigInt/g, '');
  BAD_API.forEach(function (re) {
    if (re.test(code)) { ok = false; console.log('API    ' + path.relative(root, f) + ': ' + re); }
  });
});
console.log(ok ? 'ES2017/node-8-Check ok (' + files.length + ' Dateien)' : 'ES2017/node-8-Check FEHLGESCHLAGEN');
process.exit(ok ? 0 : 1);
