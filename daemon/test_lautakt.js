var assert = require('assert'), Lautakt = require('./lautakt').Lautakt, Mapper = require('./lgkeys').Mapper;
// Der LG gibt dem Audiosystem alle 50 ms (hier zehnfach schneller) einen Schritt weiter und reiht den Rest ein: raus = wann er dort ankommt
var an = true, raus = [], frei = 0, t0;
function neu() { raus = []; frei = 0; t0 = Date.now(); return new Lautakt({ ms: 52, an: function () { return an; }, sende: function (k) { var j = Date.now(); frei = Math.max(j, frei + 50); raus.push([k, frei - t0, j - t0]); return true; } }); }
function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function stau() { return Math.max.apply(null, raus.map(function (x) { return x[1] - x[2]; })); }
var L;
Promise.resolve()
  // Halten: im Takt, kein Stau, nach dem Loslassen kommt nichts mehr
  .then(function () { L = neu(); L.send('VOLUMEUP', false); var i = setInterval(function () { L.send('VOLUMEUP', true); }, 13); return warte(400).then(function () { clearInterval(i); var n = raus.length; assert(n >= 5 && n <= 8, 'n=' + n); assert(stau() <= 5, 'Stau ' + stau()); return warte(120).then(function () { assert.strictEqual(raus.length, n); }); }); })
  .then(function () { L = neu(); L.send('VOLUMEUP', false); assert.strictEqual(L.send('VOLUMEUP', true), null); })
  // Schnelles Tippen: hoechstens ein Schritt wartet
  .then(function () { return warte(60); })
  .then(function () { L = neu(); for (var i = 0; i < 9; i++) assert.strictEqual(L.send('VOLUMEUP', false), true); return warte(150); })
  .then(function () { assert.deepStrictEqual(raus.map(function (x) { return x[0]; }), ['VOLUMEUP', 'VOLUMEUP']); })
  // Die Gegentaste gilt sofort: Das wartende Lauter faellt weg
  .then(function () { L = neu(); L.send('VOLUMEUP', false); L.send('VOLUMEUP', false); L.send('VOLUMEDOWN', false); return warte(150); })
  .then(function () { assert.deepStrictEqual(raus.map(function (x) { return x[0]; }), ['VOLUMEUP', 'VOLUMEDOWN']); })
  // Langsames Tippen: jeder Druck sofort
  .then(function () { L = neu(); L.send('VOLUMEUP', false); return warte(70); }).then(function () { L.send('VOLUMEUP', false); assert.strictEqual(raus.length, 2); })
  // Uhr zurueckgestellt: bleibt nicht haengen
  .then(function () { var j = 1e6, n = 0; L = new Lautakt({ an: function () { return true; }, sende: function () { n++; return true; }, jetzt: function () { return j; } }); L.send('VOLUMEUP', false); j = 5; assert.strictEqual(L.send('VOLUMEUP', true), true); assert.strictEqual(n, 2); })
  // Anderer Tonausgang: alles wie bisher
  .then(function () { an = false; L = neu(); for (var i = 0; i < 5; i++) assert.strictEqual(L.send('VOLUMEUP', i > 0), true); assert.strictEqual(raus.length, 5); an = true; })
  // Der Mapper meldet uebersprungene Wiederholungen nicht als gesendet
  .then(function () { var gemeldet = 0, art = []; var m = new Mapper({ send: function (k, h) { art.push(h); return h ? null : true; }, onSent: function () { gemeldet++; } });
    m.button({ name: 'VolUp', down: true }); return warte(800).then(function () { m.button({ name: 'VolUp', down: false }); assert(art.length >= 3 && art[0] === false && art[1] === true, art.join()); assert.strictEqual(gemeldet, 1); }); })
  .then(function () { console.log('OK'); process.exit(0); }).catch(function (e) { console.log(e.stack); process.exit(1); });
