'use strict';
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), w = require('./woble');
var J = JSON.stringify, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'woble')), AD = '02:00:00:12:34:56', nr = 0;
function mk(o) {
  var r = { cmds: [], logs: [], h: null, datei: path.join(tmp, 'halten' + nr++) };
  r.arm = new w.Arm({ delay: 5, retry: 5, tries: 3, off: o.off, halten: r.datei, handle: function (a) { return r.hs ? r.hs[a] : r.h; },
    log: function () { r.logs.push([].join.call(arguments, ' ')); },
    merk: o.merk, wach: o.wach || 0, ein: function () { r.ein++; }, hci: function (p, cb) { r.cmds.push(p); setTimeout(function () { cb(o.err ? o.err(r.cmds.length, p) : null); }, 2); } });
  r.ein = 0; r.arm.offen = !!o.offen; r.n = function (ocf) { return r.cmds.filter(function (c) { return c.ocf === ocf; }).length; };
  return r;
}
function after(f) { setTimeout(f, 200); }
var FULL = J(w.CLEAR.concat(w.setCmds(null)));
assert.strictEqual(J(w.setCmds(null)[1]), '[6,0,5,76,0,7,13,2,20,3,255,255,255,255,255]');
assert.strictEqual(J(w.setCmds(AD)[1]), '[6,0,5,76,0,7,13,2,20,3,2,2,0,0,18,52,86,255,255,255,255,255,255,255,255,255,255,255,255]');
var a = mk({}); // normal, wiederholte Meldungen setzen nicht erneut, neuer Socket schon, neue Adresse auch
a.arm.link({ socket: true }); a.arm.link({ socket: true, connected: true });
after(function () {
  assert.strictEqual(J(a.cmds), FULL);
  a.arm.link({ socket: false }); a.arm.link({ socket: true });
  after(function () { assert.strictEqual(a.cmds.length, 10); a.arm.link({ socket: true, address: AD }); a.arm.link({ socket: true, address: AD });
    after(function () { assert.strictEqual(a.cmds.length, 15); assert.strictEqual(J(a.cmds.pop()), J(w.setCmds(AD)[1])); }); });
});
var b = mk({ err: function (n, p) { return w.CLEAR.indexOf(p) >= 0 ? 'gibt es nicht' : n === 4 ? 'Dienst fehlt' : null; } }); // Clear-Fehler egal, danach Wiederholung
b.arm.link({ socket: true }); after(function () { assert.strictEqual(b.cmds.length, 9); assert(/gesetzt/.test(b.logs.pop())); });
var c = mk({ err: function () { return 'x'; } }); // gibt nach 3 Versuchen auf
c.arm.link({ socket: true }); after(function () { assert.strictEqual(c.cmds.length, 12); });
var d = mk({}); d.arm.link({ socket: true }); d.arm.link({ socket: false }); after(function () { assert.strictEqual(d.cmds.length, 0); });
var off = path.join(tmp, 'weckfilter-aus'); fs.writeFileSync(off, ''); // abgeschaltet: nichts, auch nicht halten
var e = mk({ off: off }); e.h = '200'; e.arm.link({ socket: true, address: AD }); e.arm.power('Active'); e.arm.power('Active Standby');
after(function () { assert.strictEqual(e.cmds.length, 0); assert(!fs.existsSync(e.datei)); });
// Ausschalten: Liste raus, trennen, halten; Suspend und Aufwachen: Datei weg, Filter neu, keine Listenbefehle
var g = mk({}); g.h = '202'; g.arm.power('Active'); g.arm.link({ socket: true, address: AD });
after(function () {
  assert.strictEqual(g.cmds.length, 5); g.arm.power('Active Standby'); g.arm.power('Active Standby');
  assert(+fs.readFileSync(g.datei, 'utf8') > Date.now() + 20000);
  after(function () {
    assert.strictEqual(g.n(18), 15); assert.strictEqual(g.n(14), 15); assert.strictEqual(g.n(6), 1);
    assert.strictEqual(J(g.cmds.filter(function (x) { return x.ocf === 18; })[0].parameters), '[0,86,52,18,0,0,2]');
    assert.strictEqual(J(g.cmds.filter(function (x) { return x.ocf === 6; })[0].parameters), '[2,2,19]');
    g.arm.power('Suspend'); g.arm.power('Active');
    after(function () { assert(!fs.existsSync(g.datei)); assert.strictEqual(g.n(17), 15); assert.strictEqual(J(g.cmds.filter(function (x) { return Array.isArray(x); }).slice(-5)), J(w.CLEAR.concat(w.setCmds(AD)))); });
  });
});
// Kommt sie trotz Sperre zurueck: erneut, hoechstens 3 mal. Wiedereinschalten ohne Suspend: Liste rein, Filter bleibt
var k = mk({}); k.h = '200'; k.arm.power('Active'); k.arm.link({ socket: true, address: AD });
after(function () {
  k.arm.power('Active Standby');
  after(function () {
    for (var i = 0; i < 4; i++) k.arm.link({ socket: true, connected: true, address: AD });
    after(function () { assert.strictEqual(k.n(6), 3); assert.strictEqual(k.n(17), 0); k.arm.power('Active');
      after(function () { assert.strictEqual(k.n(17), 15); assert(!fs.existsSync(k.datei)); assert.strictEqual(k.n(6), 3); }); });
  });
});
// Ausschalten aus dem Bildschirmschoner (so am 22.12.2026 01:28), auch wenn der Dienst erst dort startet
var m = mk({}); m.h = '200'; m.arm.link({ socket: true, address: AD }); m.arm.power('Screen Saver'); m.arm.power('Active Standby');
after(function () { assert.strictEqual(m.n(6), 1); assert(fs.existsSync(m.datei)); });
// Schon beim Uebergang trennen, nicht erst in Active Standby, und nur einmal
var q = mk({}); q.h = '200'; q.arm.link({ socket: true, address: AD }); q.arm.power('Active');
q.arm.power('Active', 'Request Active Standby'); q.arm.power('Active', 'Prepare Active Standby'); q.arm.power('Active Standby', 'Request Suspend');
after(function () { assert.strictEqual(q.n(6), 1); assert.strictEqual(q.n(17), 0); assert(fs.existsSync(q.datei)); });
// Weckdruck nach Ablauf der Haltezeit: Verbindung kommt vor "Active" (22.12.2026 01:48:02), darf nicht getrennt werden
var u = mk({}); u.h = '200'; u.arm.link({ socket: true, address: AD }); u.arm.power('Active'); u.arm.power('Active Standby');
after(function () { u.arm.power('Suspend'); u.arm.bis = Date.now() - 1; u.arm.link({ socket: true, connected: true, address: AD });
  after(function () { assert.strictEqual(u.n(6), 1); u.arm.power('Active'); after(function () { assert.strictEqual(u.n(6), 1); assert.strictEqual(u.arm.zu, false); }); }); });
// Neustart des Dienstes, waehrend die Remote ausgesperrt ist: Adresse aus der Datei, beim Setzen wieder zulassen, auch wenn abgeschaltet
var merk = path.join(tmp, 'adr'); var x1 = mk({ merk: merk }); x1.arm.link({ socket: true, address: AD }); assert.strictEqual(fs.readFileSync(merk, 'utf8'), AD);
var x2 = mk({ merk: merk, offen: true }), x3 = mk({ merk: merk, offen: true, off: off }), x4 = mk({ offen: true });
[x2, x3, x4].forEach(function (x) { x.arm.link({ socket: true, connected: false, address: null }); });
after(function () { assert.strictEqual(x2.n(17), 15); assert.strictEqual(x2.arm.offen, false); assert.strictEqual(J(x2.cmds[4]), J(w.setCmds(AD)[1]));
  assert.strictEqual(x3.n(17), 15); assert.strictEqual(x4.n(17), 0); assert.strictEqual(x4.arm.offen, true); });
// Wachzeit: Remote bleibt verbunden, Ein/Aus schaltet ein, andere Tasten werden verschluckt, nach Ablauf wird getrennt
function wa() { var x = mk({ wach: 300 }); x.h = '200'; x.arm.link({ socket: true, connected: true, address: AD }); x.arm.power('Active'); return x; }
function P(n, d) { return { name: n, down: d }; }
var y1 = wa(); assert.strictEqual(y1.arm.taste(P('Up', true)), false); assert.strictEqual(y1.arm.taste(P('Power', true)), false);
y1.arm.power('Active', 'Request Power Off'); assert.strictEqual(y1.arm.taste(P('Power', false)), false); y1.arm.power('Active Standby');
assert(+fs.readFileSync(y1.datei, 'utf8') > Date.now() + 24200);
y1.arm.link({ socket: true, connected: true, address: AD }); assert.strictEqual(y1.n(6), 0); // Verbindung in der Wachzeit nicht trennen
assert.strictEqual(y1.arm.taste(P('VolUp', true)), true); assert.strictEqual(y1.ein, 0); assert.strictEqual(y1.arm.taste(P('Power', true)), true); assert.strictEqual(y1.ein, 1);
y1.arm.power('Active Standby', 'Prepare Power On'); y1.arm.power('Active'); assert(!fs.existsSync(y1.datei)); assert.strictEqual(y1.arm.taste(P('Up', true)), false);
setTimeout(function () { assert.strictEqual(y1.n(6), 0); assert.strictEqual(y1.n(18), 0); assert.strictEqual(y1.n(17), 0); }, 700);
var y2 = wa(); y2.arm.power('Active', 'Request Power Off'); y2.arm.taste(P('Power', true)); assert.strictEqual(y2.ein, 0); y2.arm.power('Active Standby'); assert.strictEqual(y2.ein, 1); // zu frueh gedrueckt
y2.arm.power('Active');
var y3 = wa(); y3.arm.power('Active Standby'); setTimeout(function () { assert.strictEqual(y3.n(6), 1); y3.arm.taste(P('Power', true)); assert.strictEqual(y3.ein, 0); }, 700); // Wachzeit um
var y4 = wa(); y4.arm.power('Active Standby'); y4.arm.power('Suspend'); setTimeout(function () { assert.strictEqual(y4.n(6), 0); y4.arm.taste(P('Power', true)); assert.strictEqual(y4.ein, 0); }, 700); // schon im Tiefschlaf
// Dienst startet im Standby (nach Stromausfall): Ein/Aus schaltet ein, danach normal
var z1 = mk({ wach: 300 }); z1.h = '200'; z1.arm.power('Active Standby'); assert(fs.existsSync(z1.datei)); z1.arm.link({ socket: true, connected: true, address: AD });
z1.arm.taste(P('Power', true)); assert.strictEqual(z1.ein, 1); z1.arm.power('Active Standby', 'Prepare Power On'); z1.arm.power('Active'); assert(!fs.existsSync(z1.datei));
assert.strictEqual(z1.arm.taste(P('Up', true)), false); setTimeout(function () { assert.strictEqual(z1.n(6), 0); }, 700);
// Zwei Remotes: zwei Indizes, beide sperren und trennen, Rueckkehr nur der einen, beide wieder zulassen; Datei mit beiden Adressen
var B2 = '11:22:33:44:55:66', merk2 = path.join(tmp, 'adr2'), v = mk({ merk: merk2 }); v.hs = {}; v.hs[AD] = '200'; v.hs[B2] = '203';
v.arm.power('Active'); v.arm.link({ socket: true, connected: true, address: AD }); v.arm.link({ socket: true, connected: true, address: B2 });
assert.strictEqual(fs.readFileSync(merk2, 'utf8'), AD + '\n' + B2);
function trenn(x) { return x.cmds.filter(function (c) { return c.ocf === 6; }).map(function (c) { return c.parameters[0]; }); }
after(function () {
  assert.strictEqual(J(v.cmds), J(w.CLEAR.concat(w.setCmds([AD, B2])))); assert.strictEqual(J(v.cmds[5]).slice(0, 7), '[1,0,6,'); assert.strictEqual(v.cmds[6][2], 6);
  v.arm.power('Active Standby');
  after(function () {
    assert.deepStrictEqual(trenn(v), [0, 3]); assert.strictEqual(v.n(18), 30);
    v.arm.link({ socket: true, connected: true, address: B2 });
    after(function () { assert.deepStrictEqual(trenn(v), [0, 3, 3]); assert.strictEqual(v.n(18), 45); v.arm.power('Active');
      after(function () { assert.strictEqual(v.n(17), 30); assert.strictEqual(v.arm.offen, false); }); });
  });
});
var v2 = mk({ merk: merk2 }), C3 = '48:a9:1c:00:00:01', D4 = '77:22:33:44:55:66'; assert.deepStrictEqual(v2.arm.addrs, [AD, B2]);
v2.hs = {}; v2.hs[AD] = '200'; v2.hs[C3] = '205'; v2.arm.link({ socket: true, connected: true, address: C3, gen: 1 }); // dritte: 1. Gen, eigenes Muster
assert.strictEqual(fs.readFileSync(merk2, 'utf8'), [AD, B2, C3 + '/1'].join('\n')); var v3 = mk({ merk: merk2 }); assert.deepStrictEqual(v3.arm.addrs, [AD, B2, C3]); assert(v3.arm.gen1[C3]);
after(function () {
  assert.strictEqual(J(v2.cmds), J(w.CLEAR.concat(w.setCmds([AD, B2, C3], v2.arm.gen1)))); assert.strictEqual(J(v2.cmds[8]), '[6,0,7,76,0,138,7,0,2,2,72,169,28,0,0,1,255,255,255,255,0,255,255,255,255,255,255,255,255]');
  v2.arm.link({ socket: true, connected: true, address: D4 }); assert.deepStrictEqual(v2.arm.addrs, [AD, C3, D4]); // vierte verdraengt die nicht verbundene
});
var v4 = mk({}); v4.arm.link({ socket: true, connected: true, address: C3, gen: 1 }); after(function () { assert.strictEqual(J(v4.cmds), J(w.CLEAR.concat(w.setCmds([C3], v4.arm.gen1)))); });
setTimeout(function () { console.log('test_woble OK'); }, 1500);
