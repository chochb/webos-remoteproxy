'use strict';
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), w = require('./woble'), S = require('./sperren').Sperren;
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sperren')), F = path.join(tmp, 'g.json'), J = JSON.stringify, A = '60:be:c4:00:00:01', B = '48:a9:1c:00:00:02', nr = 0;
function nix() {}
// Liste: speichern, laden, unbekannte und kaputte Angaben
var l = [A, B]; function neu() { return new S({ file: F, log: nix, addrs: function () { return l; } }); }
var s = neu(); assert.strictEqual(s.ist(A), false); assert.strictEqual(s.setze(A, true), true); assert.strictEqual(s.setze(A, true), false); assert(neu().ist(A)); assert(!neu().ist(B));
assert.strictEqual(s.letzte(B), true); assert.strictEqual(s.letzte(A), false);
[['99:99:99:99:99:99', true], ['__proto__', true], [undefined, true], [B, 'ja'], [B, undefined]].forEach(function (p) { assert.throws(function () { s.setze(p[0], p[1]); }); });
s.setze(A, false); assert.deepStrictEqual(neu().l, []); s.setze(B, true); s.vergiss(B); s.vergiss(B); assert.deepStrictEqual(neu().l, []);
fs.writeFileSync(F, '["x",5,"' + A + '","' + A + '"]'); assert.deepStrictEqual(neu().l, [A]); fs.writeFileSync(F, 'kaputt'); assert.deepStrictEqual(neu().l, []); fs.writeFileSync(F, '{}'); assert.deepStrictEqual(neu().l, []);

// Chip nachgebildet: Filterliste und Verbindungen
function mk(zu, o) {
  var r = { cmds: [], liste: {}, hs: {}, zu: zu, pause: false }, ids = {}; o = o || {}; ids[A] = '200'; ids[B] = '203';
  function adr(p) { return p.slice(1).reverse().map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(':'); }
  var merk = path.join(tmp, 'adr' + nr); fs.writeFileSync(merk, A + '\n' + B + '/1');
  r.arm = new w.Arm({ delay: 5, retry: 5, ruhe: 60, wach: 0, halten: path.join(tmp, 'halten' + nr++), merk: merk, log: nix, handle: function (a) { return r.hs[a] || null; },
    dauer: function (a) { return r.zu.indexOf(a) >= 0; }, pause: function () { return r.pause; },
    hci: function (p, cb) { r.cmds.push(p); if (p.ocf === 17) r.liste[adr(p.parameters)] = true; if (p.ocf === 18 && !o.taub) delete r.liste[adr(p.parameters)]; if (p.ocf === 6) Object.keys(r.hs).forEach(function (a) { if (parseInt(r.hs[a], 16) === p.parameters[0] + 256 * p.parameters[1]) r.weg(a); }); setTimeout(cb, 1, null); } });
  r.weg = function (a) { delete r.hs[a]; r.arm.link({ socket: true, connected: false, address: a }); };
  r.druck = function (a) { if (r.liste[a] && !r.hs[a]) { r.hs[a] = ids[a]; r.arm.link({ socket: true, connected: true, address: a }); } return !!r.hs[a]; };
  r.dienst = function () { r.hs = {}; r.liste = {}; r.liste[A] = r.liste[B] = true; r.arm.link({ socket: false, address: null }); r.arm.link({ socket: true, address: null }); }; // LGs Stack traegt alle selbst ein
  r.muster = function () { return r.cmds.filter(function (c) { return Array.isArray(c) && c[0] === 6; }).slice(-1)[0]; };
  r.trennt = function () { return r.cmds.filter(function (c) { return c.ocf === 6; }).length; }; return r;
}
function warte(ms) { return new Promise(function (r) { setTimeout(r, ms || 150); }); }
var a = mk([]), b = mk([A]), c = mk([A, B]), d = mk([A]), e = mk([A], { taub: true }), f = mk([A]);
a.arm.spaeter = function (ms, g) { setTimeout(g, ms / 10); };
Promise.resolve().then(function () { // Sperren und Freigeben im Betrieb
  a.dienst(); return warte();
}).then(function () { assert(a.druck(A) && a.druck(B)); a.zu = [A]; a.arm.geaendert(A); return warte(); })
.then(function () { assert(!a.hs[A]); assert(!a.liste[A]); assert(a.hs[B] && a.liste[B], 'die andere bleibt'); assert(!a.druck(A)); assert.strictEqual(J(a.muster()), J(w.setCmds([B], a.arm.gen1)[1]), 'Weckfilter ohne A');
  a.zu = []; a.arm.geaendert(A); return warte(); })
.then(function () { assert(a.druck(A)); assert.strictEqual(a.trennt(), 1); assert.strictEqual(J(a.muster()), J(w.setCmds([A, B], a.arm.gen1)[3])); })
// Gleich wieder sperren, obwohl das vorige Trennen noch nachlaeuft
.then(function () { a.zu = [A]; a.arm.geaendert(A); a.zu = []; a.arm.geaendert(A); a.zu = [A]; a.arm.geaendert(A); return warte(500); }).then(function () { assert(!a.druck(A)); a.zu = []; a.arm.geaendert(A); return warte(); }).then(function () { assert(a.druck(A)); })
// Neustart von Bluetooth: draussen, auch wenn sie schneller ist als wir
.then(function () { b.dienst(); assert(b.druck(A)); return warte(); }).then(function () { assert(!b.hs[A]); assert(!b.druck(A)); assert(b.druck(B)); assert.strictEqual(b.arm.offen, false);
  // Tiefschlaf und Aufwachen: B darf wieder, A nicht
  b.arm.power('Active'); b.arm.power('Active Standby'); return warte(); })
.then(function () { assert(!b.liste[A] && !b.liste[B] && !b.hs[B]); b.arm.power('Suspend'); b.liste[A] = b.liste[B] = true; b.arm.power('Active'); return warte(); })
.then(function () { assert(!b.druck(A)); assert(b.druck(B));
  // Aus und gleich wieder an, waehrend noch getrennt wird
  b.arm.power('Active Standby'); b.arm.power('Active'); return warte(); })
.then(function () { assert(!b.liste[A]); assert(b.liste[B]); })
// Alle gesperrt: Muster, das nie passt, damit hcifilter.so nicht sein eigenes setzt
.then(function () { c.dienst(); return warte(); }).then(function () { assert(!c.druck(A) && !c.druck(B)); assert.strictEqual(J(c.muster()), J(w.setCmds(['00:00:00:00:00:00'])[1])); })
// Waehrend einer Kopplung ruht die Filterliste, danach wird nachgeholt
.then(function () { d.pause = true; d.dienst(); d.druck(A); return warte(); }).then(function () { assert.strictEqual(d.cmds.filter(function (x) { return x.ogf; }).length, 0); assert(d.hs[A]); d.arm.nachholen(); assert(d.hs[A]); d.pause = false; d.arm.nachholen(); return warte(); })
.then(function () { assert(!d.hs[A]); assert(!d.druck(A)); })
// Chip nimmt sie nicht aus der Liste: weiter trennen, aber nicht pausenlos
.then(function () { e.dienst(); e.arm.spaeter = function (ms, g) { setTimeout(g, ms === 2000 ? 5 : ms); }; var t = setInterval(function () { e.druck(A); }, 1); return warte(400).then(function () { clearInterval(t); }); })
.then(function () { var n = e.trennt(); assert(n >= 5 && n < 30, 'Trennungen: ' + n); })
// Freigeben, waehrend der LG aus ist: beim Einschalten wieder zugelassen und ab sofort im Weckfilter
.then(function () { f.dienst(); f.arm.power('Active'); return warte(); }).then(function () { f.arm.power('Active Standby'); return warte(); })
.then(function () { f.zu = []; f.arm.geaendert(A); return warte(); }).then(function () { assert(!f.liste[A]); assert.strictEqual(J(f.muster()), J(w.setCmds([A, B], f.arm.gen1)[3])); f.arm.power('Active'); return warte(); })
.then(function () { assert(f.druck(A)); console.log('test_sperren OK'); process.exit(0); })
.catch(function (x) { console.log(x.stack); process.exit(1); });
