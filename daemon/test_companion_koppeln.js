'use strict';
var assert = require('assert'), K = require('./companion/koppeln').Koppeln, companion = require('./companion/companion'), fake = require('./test_companion_sim'), B = require('./test_pinbild');
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
async function main() {
  var atv = new fake.FakeAtv(), port = await atv.listen(), seen = [], logs = [], creds = null, socks = [], leer = 1;
  // Die Gegenstelle erwartet sonst den Namen aus ihrem eigenen Test
  var op = require('./companion/opack'), un = op.unpack; op.unpack = function (b) { var o = un(b); return o && o.name === 'RemoteProxy' ? { name: 'e2e-test' } : o; };
  atv.server.on('connection', function (s) { socks.push(s); });
  var k = new K({ log: function () { logs.push([].join.call(arguments, ' ')); }, emit: function (s) { seen.push(s.phase); }, done: function (c) { creds = c; }, pinMs: 30000,
    browse: function () { if (leer-- > 0) return Promise.resolve([]); return Promise.resolve([{ name: 'HomePod', port: 1, addresses: ['127.0.0.1'], txt: { rpMd: 'AudioAccessory5,1' } }, { name: 'Arbeitszimmer', port: port, addresses: ['127.0.0.1'], txt: { rpMd: 'AppleTV6,2' } }]); } });
  async function bis(p) { for (var i = 0; i < 1500; i++) { if (k.phase === p) return; await wait(10); } throw new Error('Phase ' + k.phase + ' statt ' + p + ' ' + k.text); }
  assert.throws(function () { k.start('Arbeitszimmer'); }, /neu suchen/); assert.throws(function () { k.eingabe('1234'); }, /keine PIN/);
  k.suchen(); assert.throws(function () { k.suchen(); }, /schon/); await bis('bereit'); assert.deepStrictEqual(k.state().geraete, [{ name: 'Arbeitszimmer', host: '127.0.0.1' }]);
  assert.throws(function () { k.start('HomePod'); }, /unbekannt/);
  k.start('Arbeitszimmer'); assert.throws(function () { k.start('Arbeitszimmer'); }, /schon/); await bis('pin'); assert.throws(function () { k.eingabe('12a4'); }, /Ziffern/);
  k.eingabe('0000'); await bis('fehler'); assert.strictEqual(k.text, 'PIN falsch'); assert.strictEqual(creds, null);
  k.start('Arbeitszimmer'); await bis('pin'); k.abbrechen(); assert.strictEqual(k.phase, 'bereit'); await wait(50); assert.strictEqual(k.phase, 'bereit');
  k.start('Arbeitszimmer'); await bis('pin'); socks[socks.length - 1].destroy(); await bis('fehler');
  k.o.pinMs = 1000; k.start('Arbeitszimmer'); await bis('fehler'); assert.strictEqual(k.text, 'Zeit abgelaufen'); k.o.pinMs = 30000;
  seen = []; k.start('Arbeitszimmer'); await bis('pin'); k.eingabe(' ' + fake.PIN + ' '); await bis('ok'); assert.deepStrictEqual(seen, ['verbinde', 'pin', 'pruefe', 'ok']);
  assert.strictEqual(creds.device_name, 'Arbeitszimmer');
  var c = new companion.Connection(creds.host, creds.port); await c.connect(); await companion.pairVerify(c, creds); c.close(); // Zugangsdaten taugen
  // PIN vom Bild: falsches Bild, Wechsel, dann zweimal gleich; ohne erkennbares Bild bleibt die Eingabe
  var bilder = [B.bild(''), B.bild('1234'), B.bild(fake.PIN), B.bild(fake.PIN)], gezeigt = 0, fertig = []; creds = null;
  k.o.takt = 20; k.o.zeigen = function () { gezeigt++; return wait(10); }; k.o.fertig = function (ok) { fertig.push(ok); }; k.o.foto = function () { return Promise.resolve(bilder.shift()); };
  k.start('Arbeitszimmer'); await bis('ok'); assert(creds); assert.strictEqual(bilder.length, 0); assert.strictEqual(gezeigt, 1); assert.deepStrictEqual(fertig, [true]);
  k.o.foto = function () { return Promise.reject(new Error('Apple TV nicht im Bild')); }; k.start('Arbeitszimmer'); await bis('pin');
  for (var n = 0; n < 500 && !k.text; n++) await wait(10); assert(/nicht erkannt/.test(k.text)); assert.strictEqual(k.phase, 'pin'); k.eingabe(fake.PIN); await bis('ok');
  // Mit Dialog: erkannt wird nur gemeldet, uebernommen erst per Knopf; vorher bewirkt der Knopf nichts, danach schliesst der Dialog
  var dlg = []; k.o.dialog = function (z) { dlg.push(z); }; bilder = [B.bild(''), B.bild(fake.PIN), B.bild(fake.PIN)]; k.o.foto = function () { return Promise.resolve(bilder.shift()); };
  k.start('Arbeitszimmer'); await bis('pin'); k.uebernehmen(); assert.strictEqual(k.phase, 'pin'); for (n = 0; n < 500 && dlg.length < 2; n++) await wait(10);
  await wait(60); assert.strictEqual(k.phase, 'pin'); assert.deepStrictEqual(dlg, ['offen', 'erkannt']); k.uebernehmen(); await bis('ok'); assert.deepStrictEqual(dlg, ['offen', 'erkannt', null]);
  // Nicht erkannt: Masse stehen im Protokoll, der Knopf bleibt wirkungslos, Eintippen geht
  dlg = []; k.o.foto = function () { return Promise.resolve(B.bild('')); }; k.start('Arbeitszimmer'); await bis('pin'); for (n = 0; n < 500 && !k.text; n++) await wait(10);
  assert(logs.some(function (l) { return /Bildmasse aussen/.test(l); })); k.uebernehmen(); assert.strictEqual(k.phase, 'pin'); k.eingabe(fake.PIN); await bis('ok'); assert.deepStrictEqual(dlg, ['offen', null]);
  var txt = logs.join('\n') + JSON.stringify(k.state()); [creds.ltsk, creds.ltpk, fake.PIN].forEach(function (x) { assert(txt.indexOf(x) < 0, 'Geheimnis im Protokoll'); });
  console.log('OK koppeln (node ' + process.version + ')'); process.exit(0);
}
main().catch(function (e) { console.error(e.stack); process.exit(1); });
