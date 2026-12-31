'use strict';
// webOS 4: Einschlafen, Selbstneustart und abgelehnte Befehle (29.12.2026, 02:14: Bluetooth startete in "Prepare Suspend" neu, danach der LG)
var W = require('./woble'), assert = require('assert'), os = require('os'), path = require('path'), A = '60:be:c4:00:00:01', nr = 0, alle = [];
function neu(o) {
  o = o || {}; var x = { c: [], l: [], ein: 0, fehl: false, h: null, offen: [] };
  x.a = new W.Arm({ immer: o.immer !== false, delay: 20, wach: 40, such: 40, nach: 40, takt: 20, retry: 20, halten: path.join(os.tmpdir(), 'woble5-' + process.pid + '-' + nr++), log: function () { x.l.push([].join.call(arguments, ' ')); },
    hci: function (p, cb) { x.c.push(p); if (o.spaet) return x.offen.push(cb); setTimeout(function () { cb(x.fehl ? 'abgelehnt' : null); }, 1); }, handle: function () { return x.h; }, ein: function () { x.ein++; } });
  x.a.addrs = [A]; x.a.link({ socket: true, address: null }); alle.push(x); return x;
}
function muster(x) { return x.c.filter(function (p) { return Array.isArray(p) && p[0] === 6; }).length; }
function liste(x, ocf) { return x.c.filter(function (p) { return p.ocf === ocf; }).length; }
function hat(x, t) { return x.l.filter(function (l) { return l.indexOf(t) >= 0; }).length; }
function w(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function aus(x) { x.a.power('Active', 'Request Power Off'); x.a.power('Active Standby', ''); }
async function an(o) { var x = neu(o); x.a.power('Active', ''); await w(120); return x; }
function bt(x) { x.a.link({ socket: false, address: null }); x.a.link({ socket: true, address: null }); }
(async function () {
  var x = await an(), n, l; aus(x); await w(30); x.a.power('Active Standby', 'Request Suspend'); x.a.power('Active Standby', 'Prepare Suspend');
  // Bluetooth neu beim Einschlafen: Muster noch einmal, aber nichts an der Filterliste
  n = muster(x); l = liste(x, 17) + liste(x, 18); bt(x); await w(400); assert.strictEqual(muster(x), n + 1); assert.strictEqual(liste(x, 17) + liste(x, 18), l);
  x.a.power('Active Standby', 'Prepare Power Off'); n = x.c.length; x.a.power('Reboot', ''); bt(x); await w(300); assert.strictEqual(x.c.length, n, 'Neustart: kein Befehl mehr'); assert(x.a.zu); assert.strictEqual(hat(x, 'zugelassen'), 1);
  // Remote noch verbunden: kein Muster, sonst weckte ihre Suche den LG
  x = await an(); aus(x); x.a.power('Active Standby', 'Prepare Suspend'); n = muster(x); x.h = '200'; bt(x); await w(300); assert.strictEqual(muster(x), n); assert.strictEqual(hat(x, 'kein Muster mehr'), 1);
  // LG schlaeft ein, solange die Remote noch verbunden ist oder nach dem Trennen sucht: Muster weg, sonst ginge er von selbst an
  x = await an(); aus(x); x.h = '200'; n = x.c.length; x.a.power('Active Standby', 'Request Suspend'); assert.deepStrictEqual(x.c.slice(n), W.CLEAR); n = x.c.length; x.a.power('Active Standby', 'Prepare Suspend'); assert.strictEqual(x.c.length, n);
  x.h = null; n = muster(x); x.a.power('Active Standby', ''); await w(1000); assert.strictEqual(muster(x), n + 1, 'abgebrochen: Muster wieder da');
  x = await an(); x.a.suchzeit = 300; x.a.link({ socket: true, connected: true, address: A }); x.a.link({ socket: true, connected: false, address: A }); aus(x); await w(150); n = x.c.length; assert(x.a.sucht()); x.a.power('Active Standby', 'Request Suspend'); assert(x.c.length >= n + 3);
  x = await an(); x.a.suchzeit = 100; x.a.link({ socket: true, connected: true, address: A }); x.a.link({ socket: true, connected: false, address: A }); await w(150); aus(x); n = hat(x, 'geloescht'); x.a.power('Active Standby', 'Request Suspend'); assert(!x.a.sucht()); assert.strictEqual(hat(x, 'geloescht'), n, 'ruhig: Muster bleibt');
  // Ohne Always-on: Nach der Pixelpflege schlaeft der LG erst nach rund 4 min ein. Bis dahin bleibt die Remote draussen, das Muster also stehen
  x = await an(); aus(x); x.a.nach = undefined; x.a.pausezeit = function () { return null; }; x.a.bis = Date.now(); x.a.oeffneBald(); assert(x.a.oeffTimer._idleTimeout > 10 * 60e3); assert(!x.a.bereit);
  // Tiefschlaf und zurueck
  x = await an(); aus(x); await w(30); x.a.power('Active Standby', 'Prepare Suspend'); x.a.power('Suspend', ''); n = x.c.length; bt(x); x.a.power('Suspend', 'Prepare Resume'); x.a.power('Suspend', 'Screen On'); await w(200); assert.strictEqual(x.c.length, n);
  n = muster(x); x.a.power('Active', ''); await w(300); assert(!x.a.zu && !x.a.offen && !x.a.ruht); assert.strictEqual(muster(x), n + 1); assert.strictEqual(hat(x, '] zugelassen'), 2);
  // Einschlafen abgebrochen, einmal nach Request und einmal nach Prepare samt neuem Bluetooth: Tasten schalten wieder ein
  x = await an(); aus(x); await w(1700); assert(x.a.bereit); x.a.power('Active Standby', 'Request Suspend'); assert(!x.a.bereit); x.a.power('Active Standby', ''); await w(1500); assert(x.a.bereit);
  x.a.power('Active Standby', 'Prepare Suspend'); assert(!x.a.bereit); bt(x); x.a.power('Active Standby', ''); await w(1800); assert(x.a.bereit && !x.a.ruht); x.a.taste({ name: 'Up', down: true }); assert.strictEqual(x.ein, 1);
  // Laufende Antworten von vorher starten nichts mehr
  x = neu({ spaet: true }); x.a.active = true; x.a.herein(); assert.strictEqual(x.c.length, 6); x.a.power('Active Standby', 'Prepare Suspend'); n = x.c.length; x.offen.splice(0).forEach(function (f) { f(null); }); assert.strictEqual(x.c.length, n); assert(x.a.offen);
  // Luna lehnt alles ab: nicht als zugelassen melden, begrenzt wiederholen, danach wieder herein
  x = await an(); x.a.offen = true; x.fehl = true; l = hat(x, '] zugelassen'); x.a.herein(); await w(60); assert(x.a.offen); assert.strictEqual(hat(x, '] zugelassen'), l); x.fehl = false; await w(500); assert(!x.a.offen); assert.strictEqual(hat(x, '] zugelassen'), l + 1);
  x.fehl = true; x.a.offen = true; x.a.herein(); await w(1500); assert.strictEqual(x.a.fehl, 6, 'hoechstens fuenf Wiederholungen'); n = x.c.length; await w(300); assert.strictEqual(x.c.length, n);
  // CX und C5 unveraendert
  x = await an({ immer: false }); x.fehl = true; x.a.offen = true; x.a.herein(); await w(100); assert(!x.a.offen); x.fehl = false; aus(x); x.a.power('Active Standby', 'Prepare Suspend'); assert.strictEqual(x.a.ruht, 0);
  console.log('OK Einschlafen webOS 4'); process.exit(0);
})().catch(function (e) { console.error(e); alle[alle.length - 1].l.slice(-12).forEach(function (l) { console.log('  ', l); }); process.exit(1); });
setTimeout(function () { console.log('FEHLER: haengt'); process.exit(1); }, 30000);
