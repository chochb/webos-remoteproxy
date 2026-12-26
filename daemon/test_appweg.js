'use strict';
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), m = require('./appweg');
var T = fs.mkdtempSync(path.join(os.tmpdir(), 'appweg-')), apps = T + '/apps', t = 0, n = 0, sagt = [], voll = false; fs.mkdirSync(apps); fs.mkdirSync(T + '/hb');
function neu() { n = 0; sagt = []; return new m.Appweg({ log: function () {}, sagen: function (x) { sagt.push(x); }, apps: apps, marke: T + '/aus-app', hb: T + '/hb', jetzt: function () { return t; }, entfernen: function () { if (voll) throw new Error('koppelt'); n++; } }); }
function geht(a, s) { for (; s > 0; s -= 20) { t += 20000; a.pruefe(); } }
var a = neu(); geht(a, 600); assert.strictEqual(n, 0, 'ohne Marke nie'); fs.writeFileSync(T + '/aus-app', '');
m.IDS.forEach(function (i) { fs.mkdirSync(apps + '/' + i); a = neu(); geht(a, 600); assert.strictEqual(n, 0, i); fs.rmdirSync(apps + '/' + i); });
a = neu(); geht(a, 160); fs.mkdirSync(apps + '/' + m.IDS[0]); geht(a, 60); fs.rmdirSync(apps + '/' + m.IDS[0]); geht(a, 160); assert.strictEqual(n, 0, 'Aktualisieren: kurz weg zaehlt neu');
geht(a, 60); assert.strictEqual(n, 1); assert.strictEqual(sagt.length, 3); assert(/3 Minuten/.test(sagt[0]) && /3 Minuten/.test(sagt[1]) && /jetzt/.test(sagt[2])); geht(a, 600); assert.strictEqual(sagt.length, 3); // zweimal angekuendigt, weil die App zwischendurch wieder da war
 assert.strictEqual(n, 1, 'nur einmal');
a = neu(); voll = true; geht(a, 400); assert.strictEqual(n, 0); voll = false; geht(a, 20); assert.strictEqual(n, 1, 'nach dem Koppeln');
a = neu(); geht(a, 20); fs.mkdirSync(apps + '/' + m.IDS[0]); geht(a, 60); assert.strictEqual(sagt.length, 0, 'kurz weg: keine Meldung'); fs.rmdirSync(apps + '/' + m.IDS[0]);
// Tausch der App beim Update aus Home Assistant misslungen: Marke wartet, nichts wird entfernt. App wieder da: Marke gilt wieder, aber nicht sofort
fs.renameSync(T + '/aus-app', T + '/aus-app.wartet'); a = neu(); geht(a, 600); assert.strictEqual(n, 0, 'App fehlt nach Update'); fs.mkdirSync(apps + '/' + m.IDS[0]); geht(a, 20); assert(!fs.existsSync(T + '/aus-app'), 'gehoert noch dem Skript');
fs.utimesSync(T + '/aus-app.wartet', 1, 1); geht(a, 20); assert(fs.existsSync(T + '/aus-app') && !fs.existsSync(T + '/aus-app.wartet')); fs.rmdirSync(apps + '/' + m.IDS[0]);
fs.rmdirSync(T + '/hb'); a = neu(); geht(a, 600); assert.strictEqual(n, 0, 'Speicher fehlt'); fs.unlinkSync(T + '/aus-app'); fs.rmdirSync(apps); fs.rmdirSync(T); console.log('OK appweg');
