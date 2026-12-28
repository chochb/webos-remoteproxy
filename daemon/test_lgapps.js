'use strict';
// Apps des LG: volle Liste, Aenderungsmeldungen, Auffrischen
var assert = require('assert'), L = require('./lgapps');
var tv = [{ id: 'a', title: 'A', iconColor: '#112233', icon: 'i' }], rufe = 0, neu = [], fehler = false;
var l = new L.LgApps({ warte: 20, pause: 60, luna: function (u, p, cb) { rufe++; assert.strictEqual(u, L.URL); cb(fehler ? { returnValue: false } : { returnValue: true, launchPoints: tv }); }, neu: function (a) { neu.push(a.map(function (x) { return x.id; }).join()); } });
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  l.meldung({ launchPoints: tv, caseDetail: { change: [] } }); l.meldung({ launchPoints: tv }); assert.deepStrictEqual(neu, ['a'], 'gleiche Liste meldet nichts'); assert.strictEqual(rufe, 0);
  // Installation: Meldungen nur ueber die neue App, die uebrigen duerfen nicht verschwinden
  tv = tv.concat({ id: 'plex', title: 'Plex' }); l.meldung({ change: 'added', launchPoint: { id: 'plex' } }); l.meldung({ launchPoints: [{ id: 'plex' }], caseDetail: { change: ['added'] } }); await wait(60);
  assert.strictEqual(rufe, 1, 'mehrere Meldungen, eine Anfrage'); assert.deepStrictEqual(neu, ['a', 'a,plex']);
  tv = tv.slice(1); l.meldung({ returnValue: true, change: 'removed', id: 'a' }); await wait(60); assert.strictEqual(neu[2], 'plex');
  // Auffrischen: nicht bei jedem Aufruf, ein Fehler laesst die Liste stehen
  await wait(70); rufe = 0; fehler = true; l.auffrischen(); l.auffrischen(); assert.strictEqual(rufe, 1); assert.strictEqual(neu.length, 3);
  console.log('OK lgapps');
})().catch(function (e) { console.error(e); process.exit(1); });
