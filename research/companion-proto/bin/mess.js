#!/usr/bin/env node
'use strict';
// Messung am gekoppelten Apple TV (node 8 kompatibel). Bewegt nur die Auswahl, oeffnet nichts.
//   node bin/mess.js tasten    10x rechts/links, Antwortzeit je Ereignis
//   node bin/mess.js halten    Rechts 1,5 s halten, danach Links 1,5 s
//   node bin/mess.js wischen   Wisch nach rechts, danach nach links (_hidT)
//   node bin/mess.js ruhe [s]  Verbindung ruhen lassen (Vorgabe 120), dann eine Taste
var fs = require('fs'), path = require('path'), companion = require('../../../daemon/companion/companion'), opack = require('../../../daemon/companion/opack');
var creds = JSON.parse(fs.readFileSync(process.env.CREDS || path.join(__dirname, '..', 'creds', 'credentials.json'), 'utf8'));
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var H = companion.HidCommand, A = companion.TouchAction;
function stat(name, a) {
  a = a.slice().sort(function (x, y) { return x - y; });
  console.log(name + ': Median ' + a[a.length >> 1].toFixed(1) + ' ms, min ' + a[0].toFixed(1) + ', max ' + a[a.length - 1].toFixed(1) + ' (n=' + a.length + ')');
}
async function timed(p) { var t = process.hrtime(); await p; t = process.hrtime(t); return t[0] * 1e3 + t[1] / 1e6; }
async function swipe(conn, t0, x0, x1, ms) {
  function ev(x, ph) {
    var d = process.hrtime(t0);
    conn.event('_hidT', { _ns: d[0] * 1e9 + d[1], _tFg: 1, _cx: Math.round(x), _cy: 500, _tPh: ph });
  }
  var n = Math.round(ms / 16);
  ev(x0, A.Press);
  for (var i = 1; i <= n; i++) { await wait(16); ev(x0 + (x1 - x0) * i / n, A.Hold); }
  ev(x1, A.Release);
}
async function main() {
  var cmd = process.argv[2], conn = new companion.Connection(creds.host, creds.port), closed = false;
  if (['tasten', 'halten', 'wischen', 'ruhe'].indexOf(cmd) < 0) throw new Error('Aufruf: tasten | halten | wischen | ruhe [s]');
  conn.on('error', function (e) { console.error('Verbindungsfehler:', e.message); });
  conn.on('close', function () { closed = true; console.log('Verbindung zu nach ' + process.uptime().toFixed(1) + ' s'); });
  console.log('Verbinden: ' + (await timed(conn.connect())).toFixed(0) + ' ms');
  console.log('Verify: ' + (await timed(companion.pairVerify(conn, creds))).toFixed(0) + ' ms');
  var t0 = process.hrtime(), s = await companion.startSession(conn, creds), d = [], u = [], i, k;
  if (cmd === 'tasten') {
    for (i = 0; i < 10; i++) {
      k = i % 2 ? H.Left : H.Right;
      d.push(await timed(companion.hid(conn, k, true))); u.push(await timed(companion.hid(conn, k, false))); await wait(250);
    }
    stat('Druecken', d); stat('Loslassen', u);
  } else if (cmd === 'halten') {
    for (i = 0; i < 2; i++) { k = i ? H.Left : H.Right; await companion.hid(conn, k, true); await wait(1500); await companion.hid(conn, k, false); await wait(1000); }
  } else if (cmd === 'wischen') {
    await swipe(conn, t0, 200, 800, 200); await wait(1500); await swipe(conn, t0, 800, 200, 200); await wait(500);
  } else {
    await wait((+process.argv[3] || 120) * 1000);
    if (closed) return;
    console.log('Taste nach Ruhe: ' + (await timed(companion.hid(conn, H.Right, true))).toFixed(1) + ' ms');
    await companion.hid(conn, H.Right, false); await companion.hid(conn, H.Left, true); await companion.hid(conn, H.Left, false);
  }
  await companion.stopSession(conn, s); conn.close();
}
if (require.main === module) main().then(function () { setTimeout(process.exit, 100, 0); }, function (e) { console.error('Fehler: ' + e.message); process.exit(1); });
