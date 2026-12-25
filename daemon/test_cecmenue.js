'use strict';
// TV-Taste an HDMI-Geraeten ausser dem Apple TV: Belegung je Anschluss, Weg an cechalten, Ablehnung
var assert = require('assert'), fs = require('fs'), L = require('./lgkeys'), A = require('./atvkeys'), S = require('./settings'), C = require('./cecmenue');
var got = [], port = 2, atvPort = 3, conf = S.clone(S.DEFAULTS);
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var lg = new L.Mapper({ map: L.DEFAULT_MAP, action: function (a, addr) { got.push(a + '@' + addr); }, send: function (k) { got.push('lg ' + k); return true; }, onSent: function () {} });
var atv = new L.Mapper({ map: A.MAP, press: function () { return false; }, send: function (k) { got.push('dort ' + k); return true; }, onSent: function () {} });
var allgKeys = S.clone(S.DEFAULTS); function allg() { return S.keyMap(L.DEFAULT_MAP, allgKeys); }
var g = new C.Geraet({ port: function () { return port; }, apple: function (p) { return p === atvPort; }, belegung: function (p) { return conf.hdmi[p - 1]; }, allgemein: allg, dort: function (n, d) { atv.button({ name: n, down: d }); }, home: function () { atv.out('HOME'); }, sende: function (id, p) { got.push(id + '>' + p); }, lg: function (a, addr) { lg.out(a, addr); } });
var r = new A.Router({ lg: lg, atv: atv, active: function () { return port > 0; }, eigen: new A.Eigen({ lg: lg, atv: atv, belegung: allg }), geraet: g });
function ev(n, d) { r.button({ name: n, down: d, address: 'a' }); } function tap(n) { ev(n, true); ev(n, false); }
function is(w, m) { assert.deepStrictEqual(got, w, m); got = []; }
(async function () {
  // Vorgabe: wie bisher sofort Home, auch doppelt und lang
  ev('TV', true); is(['dort HOME']); ev('TV', false); tap('TV'); is(['dort HOME']);
  conf.hdmi[1] = { 'TV.double': 'CEC:OPTIONS', 'TV.long': 'CEC:SETUP' };
  tap('TV'); is([]); await wait(350); is(['dort HOME']); tap('TV'); tap('TV'); await wait(350); is(['CEC:OPTIONS>2']);
  ev('TV', true); await wait(650); is(['CEC:SETUP>2']); ev('TV', false); is([]);
  tap('TV'); tap('Up'); is(['dort HOME', 'dort UP'], 'Reihenfolge bleibt');
  // Aktion am LG, Nichts, anderer Anschluss, Apple TV, LG im Bild
  conf.hdmi[1] = { 'TV.short': 'NONE', 'TV.long': 'FAV' }; tap('TV'); ev('TV', true); await wait(650); ev('TV', false); is(['FAV@a']);
  port = 4; tap('TV'); is(['dort HOME'], 'je Anschluss');
  port = 3; conf.hdmi[2] = { 'TV.short': 'CEC:SETUP', 'TV.double': 'FAV', 'TV.long': 'FAV', 'Back.long': 'FAV', 'Select.long': 'FAV', 'PlayPause.short': 'FAV' }; tap('TV'); is(['dort HOME'], 'Apple TV bleibt'); tap('PlayPause'); assert(/^dort (PLAY|PAUSE)/.test(got[0]) && got.length === 1, String(got)); got = []; ev('Back', true); await wait(650); ev('Back', false); is(['dort HOME']); tap('Select'); is(['dort ENTER']);
  conf.hdmi[2] = { 'PlayPause.long': 'FAV', 'Mute.short': 'CEC:SETUP', 'Mute.long': 'MENU' }; ev('PlayPause', true); await wait(650); ev('PlayPause', false); is(['FAV@a']); tap('Mute'); is(['lg MUTE'], 'CEC am Apple TV zaehlt nicht'); ev('Mute', true); await wait(650); ev('Mute', false); is(['MENU@a']);
  port = 0; tap('TV'); is(['lg HOME']);
  // Waehrend der Wartezeit wechselt das Bild: nichts mehr ans Geraet
  port = 2; conf.hdmi[1] = { 'TV.short': 'CEC:INFO', 'TV.double': 'CEC:SETUP' }; tap('TV'); port = 0; await wait(350); is([]);
  port = 2; tap('TV'); port = 4; tap('TV'); await wait(350); is(['dort HOME'], 'nicht am falschen Anschluss');

  // Uebrige Tasten: OK, Zurueck, Play/Pause, Stumm; was nicht belegt ist, bleibt wie sonst
  async function halte(n) { ev(n, true); await wait(650); ev(n, false); }
  port = 2; conf.hdmi[1] = {}; tap('Select'); tap('Back'); tap('Mute'); await halte('Back'); is(['dort ENTER', 'dort BACK', 'lg MUTE', 'dort HOME']);
  conf.hdmi[1] = { 'Select.long': 'CEC:OPTIONS', 'Back.long': 'NONE', 'PlayPause.short': 'CEC:STOP', 'Mute.double': 'CEC:SOUND' };
  tap('Select'); is(['dort ENTER']); await halte('Select'); is(['CEC:OPTIONS>2']); tap('Back'); is(['dort BACK']); await halte('Back'); is([]);
  tap('PlayPause'); is(['CEC:STOP>2']); await halte('PlayPause'); assert(/^dort (PLAY|PAUSE)/.test(got[0]) && got.length === 1, String(got)); got = [];
  allgKeys.keys['PlayPause.long'] = 'FAV'; await halte('PlayPause'); is(['FAV@a'], 'lang wie allgemein'); conf.hdmi[1]['PlayPause.long'] = 'NONE'; await halte('PlayPause'); is([], 'hier abgeschaltet'); allgKeys.keys['PlayPause.long'] = 'NONE';
  tap('Mute'); await wait(350); is(['lg MUTE']); tap('Mute'); tap('Mute'); await wait(350); is(['CEC:SOUND>2']); await halte('Mute'); is(['SET:SoundOut@a'], 'lang wie allgemein');
  ['Up', 'VolUp', 'Siri'].forEach(tap); is(['dort UP', 'lg VOLUMEUP', 'MENU@a'], 'fest'); conf.hdmi[1]['Siri.short'] = conf.hdmi[1]['Select.short'] = 'FAV'; tap('Siri'); tap('Select'); is(['MENU@a', 'dort ENTER'], 'nicht belegbar');
  port = 0; tap('Mute'); await wait(350); is(['lg MUTE'], 'LG-Menue offen'); port = 2;
  ev('Select', true); port = 0; await wait(650); ev('Select', false); is([], 'Bild gewechselt'); port = 2;

  // Sender: Befehl, Rueckmeldung, kein Rueckfall auf OK
  var cmd = [], luna = [], ant = null, erg = [], s = new A.Sender(function (u, p, cb) { luna.push(p.key); cb({ returnValue: true }); }, function () {}, { ready: true, run: function (c, cb) { cmd.push(c); setTimeout(cb, 5, ant); } });
  function f(e) { erg.push(e); }
  assert(s.tap(0x0a, 2, f)); await wait(15); ant = 'err abgelehnt'; assert(s.tap(0x53, 4, f)); await wait(15);
  assert.deepStrictEqual(cmd, ['t 2 a', 't 4 53']); assert.deepStrictEqual(erg, [null, 'err abgelehnt']); assert.deepStrictEqual(luna, []);
  ant = null; cmd = []; s.tap(0x0a, 2, f, 5); await wait(15); s.press('ENTER', true, 2, 5); s.press('ENTER', false, 2, 5); await wait(20); s.press('ENTER', true, 3, 0); await wait(15); assert.deepStrictEqual(cmd, ['t 2 a 5', 'p 2 5', 'r', 'p 3'], 'Receiver zuerst');
  assert.strictEqual(new A.Sender(function () {}, function () {}, { ready: false }).tap(9, 1, f), false);

  // Liste: gleich wie in cechalten.c, nichts mit Strom oder Lautstaerke
  var m = /ERLAUBT\[\] = \{([^}]*)\}/.exec(fs.readFileSync(__dirname + '/cechalten.c', 'utf8'))[1].split(',').map(Number).sort(), codes = C.LISTE.map(function (x) { return x[2]; }).sort();
  assert.deepStrictEqual(m, codes); [0x40, 0x41, 0x42, 0x43, 0x6b, 0x6c, 0x6d].forEach(function (c) { assert(codes.indexOf(c) < 0); }); assert.strictEqual(C.code('constructor'), null);

  // Einstellungen: alte Datei bekommt die Vorgabe, nur Bekanntes
  function ok(v) { return v === 'FAV' || v === 'NONE'; }
  assert.deepStrictEqual(S.check({}, ok).hdmi, [{}, {}, {}, {}]); var x = [{}, { 'TV.short': 'CEC:SETUP', 'Mute.long': 'FAV', 'TV.long': 'NONE' }, {}, {}];
  assert.deepStrictEqual(S.check({ hdmi: x }, ok).hdmi, x); assert(S.benutzt({ hdmi: x, keys: {} }).indexOf('FAV') >= 0); assert.deepStrictEqual(S.check({ hdmi: [{ 'Siri.short': 'FAV', 'Up.short': 'FAV' }, {}, {}, {}] }, ok).hdmi[0], {});
  assert.deepStrictEqual(S.check({ cecTV: [{ short: 'CEC:HOME', double: 'NONE', long: 'NONE' }, { short: 'CEC:SETUP', double: 'FAV', long: 'NONE' }, {}, { short: 'NONE' }] }, ok).hdmi, [{}, { 'TV.short': 'CEC:SETUP', 'TV.double': 'FAV' }, {}, { 'TV.short': 'NONE' }], '0.39 uebernehmen');
  [[], 'x', [1, 2, 3, 4], [{ 'TV.short': 'CEC:POWER' }, {}, {}, {}], [{ 'TV.long': 'APP:fremd' }, {}, {}, {}], null].forEach(function (c) { assert.throws(function () { S.check({ hdmi: c }, ok); }); });
  assert.throws(function () { S.check({ keys: { 'TV.short': 'CEC:SETUP' } }, ok); }, 'nur am Geraet, nicht am LG');

  // Merker
  var n = new C.Merker(); assert(n.setze(2, 'A', 'CEC:INFO', true)); assert(!n.setze(2, 'A', 'CEC:INFO', true)); assert.deepStrictEqual(n.liste(2), ['CEC:INFO']); n.geraet(2, 'A'); assert.strictEqual(n.liste(2).length, 1);
  assert(n.setze(2, 'A', 'CEC:INFO', false)); n.setze(2, 'A', 'CEC:INFO', true); n.geraet(2, 'B'); assert.deepStrictEqual(n.liste(2), []);
  // Dauerhaft je Anschluss und Geraet
  var F = require('path').join(require('os').tmpdir(), 'cec-abgelehnt-' + process.pid + '.json'), logs = [], neu = function () { return new C.Merker({ file: F, log: function () { logs.push([].join.call(arguments, ' ')); } }); };
  n = neu(); n.setze(2, 'SR', 'CEC:INFO', true); n.setze(2, 'SR', 'CEC:HOME', true); n.setze(4, 'SR', 'CEC:STOP', true); assert.strictEqual(n.setze(1, '', 'CEC:INFO', true), false, 'ohne Namen nicht');
  n = neu(); assert.deepStrictEqual(n.liste(2), [], 'erst wenn das Geraet bekannt ist'); n.geraet(2, 'SR'); n.geraet(4, 'SR'); assert.deepStrictEqual(n.liste(2), ['CEC:INFO', 'CEC:HOME']);
  n.geraet(2, 'PS5'); assert.deepStrictEqual(n.liste(2), []); assert(!n.leere(2)); n.setze(2, 'PS5', 'CEC:GUIDE', true); n.geraet(2, ''); assert.deepStrictEqual(n.liste(2), []); n.geraet(2, 'SR'); assert.strictEqual(n.liste(2).length, 2, 'kommt zurueck');
  assert(n.leere(2)); n = neu(); [[2, 'SR'], [4, 'SR']].forEach(function (x) { n.geraet(x[0], x[1]); }); assert.deepStrictEqual([n.liste(2), n.liste(4)], [[], ['CEC:STOP']], 'nur dieser Anschluss'); n.geraet(2, 'PS5'); assert.deepStrictEqual(n.liste(2), ['CEC:GUIDE']);
  for (var i = 0; i < 12; i++) n.setze(3, 'G' + i, 'CEC:INFO', true); assert.strictEqual(n.l.filter(function (e) { return e.port === 3; }).length, 8); assert.deepStrictEqual(logs, []);
  fs.writeFileSync(F, JSON.stringify([{ port: 9, name: 'x', ids: ['CEC:INFO'] }, null, { port: 1, name: '__proto__', ids: ['CEC:INFO', 'CEC:POWER', 'CEC:INFO'] }])); n = neu(); assert.deepStrictEqual(n.l, [{ port: 1, name: '__proto__', ids: ['CEC:INFO'] }]);
  fs.writeFileSync(F, '{kaputt'); n = neu(); assert(logs.length === 1 && !n.l.length); fs.unlinkSync(F);
  // Liste aller Befehle auf einer Taste, allgemein und je HDMI-Geraet
  var LP = C.listePort; assert.deepStrictEqual([LP(2, [0, 1, 1, 0], 3), LP(3, [0, 1, 1, 0], 3), LP(0, [0, 1, 1, 0], 3), LP(0, [1, 1, 1, 0], 3), LP(1, [1, 1, 1, 0], 3), LP(3, [0, 0, 1, 0], 3)], [2, 2, 2, 0, 1, 0]);
  assert.deepStrictEqual([S.aufruf('AKT:cec'), S.aufruf('CEC2:ALLE')], [{ liste: 'bild' }, { liste: 2 }]);
  var kat = S.catalog([], [], [], [2]).map(function (c) { return c.id; }), inKat = function (a) { return kat.indexOf(a) >= 0; }; assert(inKat('AKT:cec') && inKat('CEC2:ALLE'));
  x = S.check({ keys: { 'PlayPause.long': 'AKT:cec' }, hdmi: [{}, { 'TV.long': 'CEC2:ALLE' }, {}, {}] }, inKat); assert(x.keys['PlayPause.long'] === 'AKT:cec' && x.hdmi[1]['TV.long'] === 'CEC2:ALLE');
  got = []; port = 2; conf.hdmi[1] = { 'TV.long': 'CEC2:ALLE', 'Mute.short': 'AKT:cec' }; await halte('TV'); tap('Mute'); await wait(350); is(['CEC2:ALLE@a', 'AKT:cec@a']);
  console.log('OK TV-Taste an HDMI-Geraeten'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
