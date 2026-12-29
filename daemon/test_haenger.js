'use strict';
var assert = require('assert'), H = require('./haenger').Haenger, t = 0, n = 0, darf = true, A = '02:00:00:00:00:01';
var h = new H({ log: function () {}, jetzt: function () { return t; }, darf: function () { return darf; }, neustart: function () { n++; } });
function auf(ready) { h.link({ address: A, connected: true, ready: false }); if (ready) h.link({ address: A, connected: true, ready: true }); }
function zu(ms) { t += ms; h.link({ address: A, connected: false, ready: false }); t += 50; }
function runde(k) { while (k--) { auf(); zu(3000); } }
runde(2); assert.strictEqual(n, 0); auf(true); zu(3000); runde(2); assert.strictEqual(n, 0, 'richtig verbunden setzt zurueck'); runde(1); assert.strictEqual(n, 1);
runde(20); assert.strictEqual(n, 1, 'nicht gleich noch einmal'); t += 600000; runde(3); assert.strictEqual(n, 2);
t += 600000; darf = false; runde(9); assert.strictEqual(n, 2, 'Kopplung oder Standby'); darf = true;
for (var i = 0; i < 9; i++) { auf(); zu(20000); } assert.strictEqual(n, 2, 'lange Verbindungen zaehlen nicht');
for (i = 0; i < 9; i++) { auf(); zu(3000); t += 30000; } assert.strictEqual(n, 2, 'zu selten'); h.link({ address: null, connected: false }); 
console.log('OK haenger');
