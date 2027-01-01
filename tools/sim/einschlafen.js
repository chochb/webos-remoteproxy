'use strict';
// Virtuelle Uhr: echter Code von woble.js und schlaf/service.js, echte Zeiten, aber in Millisekunden durchgerechnet
process.env.SCHLAF_TEST = '1';
var P = process.argv[2] || __dirname + '/../../daemon', mono = 0, wand = 0, q = [], id = 0;
Date.now = function () { return 1798500000000 + mono + wand; };
global.setTimeout = function (f, ms) { ms = !(ms >= 1) ? 1 : ms > 2147483647 ? 1 : ms; var t = { id: ++id, at: mono + ms, f: f, a: [].slice.call(arguments, 2), unref: function () { return t; } }; q.push(t); return t; };
global.clearTimeout = function (t) { if (t) q = q.filter(function (x) { return x !== t; }); };
process.hrtime = function () { return [Math.floor(mono / 1000), (mono % 1000) * 1e6]; };
var schritte = 0; function bis(t) { for (;;) { q.sort(function (a, b) { return a.at - b.at || a.id - b.id; }); if (!q.length || q[0].at > t) { mono = t; return; } var x = q.shift(); mono = x.at; if (++schritte > 3e6) throw new Error('Endlosschleife bei ' + mono); x.f.apply(null, x.a); } }
var W = require(P + '/woble'), H = require(P + '/schlaf/service.js').Halter, fs = require('fs'), A = '60:be:c4:00:00:01', HALT = '/tmp/siriremote-sim-halten';
// o: daemon (s ab TV-Start), bt (s), fragt (LG fragt vor dem Schlafen), fehl(t) -> Luna lehnt ab, btNeu [s..], dNeu [s..], sprung [s, ms], abbruch
function lauf(o) {
  mono = 0; wand = 0; q = []; schritte = 0; try { fs.unlinkSync(HALT); } catch (e) {}
  var s = { st: 'Active Standby', pr: '', muster: false, teil: 0, liste: true, verb: false, suche: 0, bt: false, wach: [], log: [], halter: null, arm: null, an: 0 }, z = o.fertig || 600;
  function L() { s.log.push((mono / 1000).toFixed(1) + ' ' + [].join.call(arguments, ' ')); }
  function meld() { if (s.halter) s.halter.zustand(s.st, s.pr); if (s.arm) s.arm.power(s.st, s.pr); }
  function zu(st, pr) { s.st = st; s.pr = pr || ''; L('LG', st, s.pr); meld(); }
  function schlafe() { if (s.st !== 'Active Standby' || s.pr) return; zu('Active Standby', 'Request Suspend'); setTimeout(function () { if (s.st !== 'Active Standby') return; zu('Active Standby', 'Prepare Suspend'); if (o.abbruch && !s.abg) { s.abg = 1; return setTimeout(function () { zu('Active Standby', ''); }, 800); }
    setTimeout(function () { if (s.st !== 'Active Standby') return; if (s.verb) { s.verb = false; s.suche = mono + 20000; } zu('Suspend', ''); pruef(); }, 1600); }, 20); }
  function wecke(w) { if (s.st !== 'Suspend') return; s.wach.push([Math.round(mono / 1000), w]); L('WACH durch', w); zu('Active', ''); }
  function pruef() { if (s.st === 'Suspend' && s.muster && s.suche > mono) wecke(s.taste ? 'Taste' : 'eigene Suche'); }
  function link() { if (s.arm) s.arm.link({ socket: s.bt, connected: s.verb, ready: s.verb, address: s.verb || s.war ? A : null, gen: 2 }); }
  function verbinde() { if (s.bt && s.liste && !s.verb && !/Suspend/.test(s.st + s.pr) && (s.suche > mono || s.ruhig)) { s.verb = true; s.war = true; s.suche = 0; link(); if (s.taste && s.arm) s.arm.taste({ name: 'Up', down: true }); } }
  function btAn() { s.bt = true; s.muster = false; s.teil = 0; s.liste = true; s.ruhig = true; L('Bluetooth da'); link(); setTimeout(verbinde, 700); }
  function btAus() { s.bt = false; s.verb = false; s.muster = false; L('Bluetooth weg'); link(); }
  function hci(p, cb) { setTimeout(function () { if (!s.bt || o.fehl && o.fehl(mono / 1000)) return cb('abgelehnt');
    if (Array.isArray(p)) { if (p[0] === 1 && p[1] === 1) { if (p[2] === 5) { s.muster = false; s.teil = 0; } } else if (p[2] === 5) { s.teil |= p[0] === 1 ? 1 : 2; if (s.teil === 3 && !s.muster) { s.muster = true; L('Weckfilter im Chip'); } } }
    else if (p.ogf === 8 && p.ocf === 18) s.liste = false; else if (p.ogf === 8 && p.ocf === 17) { s.liste = true; setTimeout(verbinde, 100); }
    else if (p.ogf === 1 && s.verb) { s.verb = false; s.ruhig = false; s.suche = mono + 20000; L('Remote getrennt'); link(); }
    cb(null); }, 30); }
  function anfrage(grund) { var ack = null; if (s.halter) { s.antw = function (a) { ack = a; }; s.halter.anfrage({ timestamp: 1, state: s.st, reason: grund }); } setTimeout(function () { if (ack) return L('LG bleibt wach'); schlafe(); }, 1000); }
  function daemon() {
    if (s.arm) { clearTimeout(s.arm.timer); clearTimeout(s.arm.oeffTimer); clearTimeout(s.arm.wachTimer); clearTimeout(s.arm.reinTimer); if (s.halter) { clearTimeout(s.halter.timer); s.halter.haelt = false; } s.arm = s.halter = null; }
    L('RemoteProxy startet'); setTimeout(function () {
      s.arm = new W.Arm({ immer: true, hci: hci, halten: HALT, pausezeit: function () { return o.pause || null; }, uhr: function () { return new Date(2026, 11, 29, 2, 15); }, log: function () { L([].join.call(arguments, ' ')); }, handle: function () { return s.verb ? '200' : null; }, ein: function () { s.an++; L('EIN'); zu('Active', ''); } }); s.arm.addrs = [A];
      s.arm.power(s.st, s.pr); if (s.bt) link();
    }, 1500);
    setTimeout(function () { s.halter = new H({ log: function () { L('[schlaf]', [].join.call(arguments, ' ')); }, rest: function () { var t; try { t = +fs.readFileSync(HALT, 'utf8'); } catch (e) { return 0; } var r = t - Date.now(); return r > 0 && r <= 200000 ? r : 0; }, antwort: function (ts, a) { if (s.antw) s.antw(a); }, aus: function () { L('powerOff'); anfrage('homekit'); } }); s.halter.zustand(s.st, s.pr); }, 2500);
  }
  if (o.daemon !== null) setTimeout(daemon, (o.daemon === undefined ? 15 : o.daemon) * 1000);
  if (o.bt) setTimeout(btAn, o.bt * 1000); else btAn();
  (o.btNeu || []).forEach(function (t) { setTimeout(btAus, t * 1000); setTimeout(btAn, t * 1000 + 3000); }); (o.dNeu || []).forEach(function (t) { setTimeout(daemon, t * 1000); });
  if (o.sprung) setTimeout(function () { wand += o.sprung[1]; L('Uhr springt', o.sprung[1] / 1000); }, o.sprung[0] * 1000);
  setTimeout(function () { if (o.fragt) anfrage('boot'); else schlafe(); }, 33000);
  bis(z * 1000); var r = { zustand: s.st, muster: s.muster, selbst: s.wach.length, schlafAb: null }; s.log.forEach(function (l) { if (/LG Suspend/.test(l)) r.schlafAb = parseFloat(l); });
  // Taste
  if (s.st !== 'Active') { s.taste = true; s.suche = mono + 20000; pruef(); verbinde(); if (s.verb && s.st === 'Active Standby' && s.arm) s.arm.taste({ name: 'Up', down: true }); bis(mono + 8000); r.taste = s.st === 'Active'; }
  r.schritte = schritte; r.log = s.log; return r;
}
module.exports = lauf;
if (require.main === module) {
  var F = [['Bluetooth sofort', {}], ['Bluetooth nach 10 s', { bt: 10 }], ['Bluetooth nach 25 s', { bt: 25 }], ['Bluetooth nach 30 s (wie in der Nacht)', { bt: 30 }], ['Bluetooth nach 35 s', { bt: 35 }], ['Bluetooth neu waehrend der Konfiguration', { bt: 25, btNeu: [26.6] }], ['Bluetooth neu direkt nach der Konfiguration', { bt: 20, btNeu: [22.5] }],
    ['Bluetooth dreimal neu', { bt: 20, btNeu: [40, 90, 150] }], ['Alle Versuche scheitern', { fehl: function () { return true; } }], ['Erst Fehler, nach 60 s geht es', { fehl: function (t) { return t < 60; } }], ['RemoteProxy zweimal neu', { dNeu: [30, 80] }], ['RemoteProxy neu bei Prepare Suspend', { dNeu: [32.5] }], ['Einschlafen abgebrochen', { abbruch: 1 }],
    ['RemoteProxy kommt zu spaet (31 s)', { daemon: 31 }], ['Uhr springt 7 Jahre vor', { sprung: [25, 2.2e11] }], ['Uhr springt 7 Jahre zurueck', { sprung: [25, -2.2e11] }], ['Uhr springt 2 min zurueck', { sprung: [60, -120000] }]];
  [true, false].forEach(function (fragt) { console.log('\n== LG ' + (fragt ? 'FRAGT vor dem Einschlafen (RemoteProxy kann halten)' : 'FRAGT NICHT (schlaeft nach 33 s einfach ein)')); F.forEach(function (f) { var o = Object.assign({ fragt: fragt }, f[1]), r; try { r = lauf(o); } catch (e) { return console.log('  ' + (f[0] + ' '.repeat(45)).slice(0, 45), 'FEHLER', e.message); }
    console.log('  ' + (f[0] + ' '.repeat(45)).slice(0, 45), 'schlaeft ab', r.schlafAb, 's |', r.selbst ? 'GEHT VON SELBST AN' : 'bleibt aus', '|', r.selbst ? '' : r.taste ? 'Taste weckt' : 'TASTE WECKT NICHT', r.schritte > 20000 ? '| SCHRITTE ' + r.schritte : ''); if (process.argv[3] === f[0] && String(fragt) === process.argv[4]) console.log(r.log.join('\n')); }); });
}
