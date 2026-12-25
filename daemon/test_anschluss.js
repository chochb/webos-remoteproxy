'use strict';
// Bild je HDMI-Anschluss: Vorgabe nach Geraet, Wahl, eigenes Bild, Kennungen
// Die Zeichen der Hersteller liegen nicht bei (marken.js): Hier stehen Platzhalter dafuer, ohne Zeichen prueft der Schluss.
process.env.MARKEN_DATEI = require('path').join(require('os').tmpdir(), 'marken-' + process.pid + '.json');
var Mod = require('module'), ZIEL = require('path').join(__dirname, 'markenzeichen.js'), echt = Mod._resolveFilename, ohne = process.argv[2] === 'ohne';
Mod._resolveFilename = function (n) { if (n !== './markenzeichen') return echt.apply(this, arguments); if (ohne) { var e = new Error(n); e.code = 'MODULE_NOT_FOUND'; throw e; } return ZIEL; };
if (!ohne) { var IDS = /IDS = '([^']+)'/.exec(require('fs').readFileSync(__dirname + '/marken.js', 'utf8'))[1].split(' '), G = {}; IDS.forEach(function (n) { G[n] = [n, 'M1 1h22v22H1z']; }); require.cache[ZIEL] = { id: ZIEL, filename: ZIEL, loaded: true, exports: [['Computer', G]] }; }
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), A = require('./anschluss'), S = require('./settings'), icons = require('./icons'), K = require('./marken');
var D = fs.mkdtempSync(path.join(os.tmpdir(), 'anschluss-')), ort = path.join(D, 'lg'), PNG = Buffer.from('89504e470d0a1a0a00', 'hex'), JPG = Buffer.from('ffd8ffe000104a464946', 'hex'); fs.mkdirSync(ort);
['appletv', 'ps3'].forEach(function (n) { fs.writeFileSync(path.join(ort, n + '.png'), PNG); });
var a = new A.Anschluss({ dir: path.join(D, 'bilder'), ort: ort }), atv = { port: 3, cec: ['Apple TV'], typ: 4 }, amp = { port: 2, cec: ['SR6012'], typ: 5 };
if (ohne) {
  [['Apple TV', 4, 'box'], ['PlayStation 5', 4, 'spiel'], ['Xbox', 4, 'spiel'], ['Fire TV', 4, 'stick'], ['Marantz', 5, 'receiver'], ['SR6012', 5, 'receiver'], ['Sonos', 5, 'receiver'], ['Sonos', 4, 'soundbar'], ['Neu', 4, 'box']].forEach(function (x) { assert.deepStrictEqual(a.auto({ cec: [x[0]], typ: x[1], marke: 0x0010fa }), { logo: '', sym: x[2] }, x[0]); assert(icons.kennt(x[2])); });
  assert.deepStrictEqual(K.liste(), []); assert.strictEqual(K.cec(0x0010fa), ''); assert(!K.kennt('appletv')); assert.strictEqual(a.auto(undefined, true).sym, 'box');
  assert.deepStrictEqual(a.bild(3, atv, 'sym:psfuenf'), a.auto(atv), 'gespeicherte Wahl ohne Zeichen'); assert.deepStrictEqual(S.check({ hdmiLogo: ['sym:psfuenf', '', '', ''] }, function () { return true; }).hdmiLogo[0], 'sym:psfuenf');
  assert.throws(function () { S.check({ hdmiLogo: ['sym:zahnrad', '', '', ''] }, function () { return true; }); });
  // Nachladen: nur bekannte Kennungen und echte Pfade, bleibt nach Neustart, laesst sich entfernen
  var st = K.stand(), ids = Object.keys(st.laden); assert(!st.fest && !st.liste.length && ids.length === 43 && ids.every(function (n) { return K.gueltig(n) && /^https:\/\/cdn\.jsdelivr\.net\/npm\/simple-icons@[\d.]+\/icons\/[a-z0-9]+\.svg$/.test(st.laden[n]); }));
  [undefined, 1, {}, { xbox: 'M1 1z' }, { apple: '"><script>' }, { apple: 'M' + new Array(10001).join('1') }, { constructor: 'M1 1z' }].forEach(function (z) { assert.throws(function () { K.setze(z); }); }); assert(!fs.existsSync(process.env.MARKEN_DATEI));
  assert.strictEqual(K.setze({ appletv: 'M1 1h2z', denon: 'M2 2h2z', xbox: 'M3 3z', sony: '<b>' }), 2); assert.strictEqual(a.auto(atv).sym, 'appletv'); assert.strictEqual(icons.pfad('appletv'), 'f:M1 1h2z'); assert.strictEqual(a.auto({ cec: ['Xbox'], typ: 4 }).sym, 'spiel');
  delete require.cache[require.resolve('./marken')]; assert.strictEqual(require('./marken').liste().length, 2, 'nach Neustart'); assert.strictEqual(K.setze(null), 0); assert.strictEqual(K.setze(null), 0); assert(!fs.existsSync(process.env.MARKEN_DATEI)); assert.strictEqual(a.auto(atv).sym, 'box'); return;
}
assert.strictEqual(require('child_process').spawnSync(process.execPath, [__filename, 'ohne'], { stdio: 'inherit' }).status, 0, 'ohne Zeichen');
// Nach dem Geraet
assert.deepStrictEqual(a.auto(atv), { logo: '', sym: 'appletv' }); assert.deepStrictEqual(a.auto({ cec: ['PlayStation 5'], typ: 4, marke: 0x080046 }), { logo: '', sym: 'playstation' }); assert.deepStrictEqual(a.auto({ cec: ['SR6012'], typ: 5, marke: 1656 }).sym, 'marantzm'); assert.strictEqual(a.auto({ cec: ['X'], typ: 5, marke: 7 }).sym, 'receiver'); assert.deepStrictEqual(a.auto(amp), { logo: '', sym: 'receiver' });
assert.strictEqual(a.auto({ cec: ['Xbox'], typ: 4 }).sym, 'xbox'); assert.deepStrictEqual(a.auto({ cec: [], icon: 'gameconsole.png' }), { logo: '', sym: 'spiel' }); assert.deepStrictEqual(a.auto({ cec: [], icon: 'HDMI_4.png' }), { logo: '', sym: 'eingang' });
assert.deepStrictEqual(a.auto(undefined), { logo: '', sym: 'eingang' }); assert.deepStrictEqual(a.auto({ cec: [] }, true).sym, 'appletv', 'eingestellter Anschluss des Apple TV'); assert.strictEqual(a.auto({ cec: ['Unbekannt'], typ: 4 }).sym, 'box');
// Wahl
assert.deepStrictEqual(a.bild(3, atv, 'sym:film'), { logo: '', sym: 'film' }); assert.strictEqual(a.bild(2, amp, 'lg:ps3').logo, 'LOGO:ps3'); assert.deepStrictEqual(a.bild(2, amp, 'lg:xbox'), a.auto(amp), 'Logo gibt es hier nicht');
// Eigenes Bild
assert.strictEqual(a.eigen(2), ''); var w = a.setze(2, PNG.toString('base64')); assert(/^eigen:[0-9a-f]{12}$/.test(w)); assert(A.gueltig(w)); var id = a.bild(2, amp, w).logo; assert.strictEqual(id, 'EIGEN:2:' + w.slice(6));
assert.deepStrictEqual(a.bild(3, atv, w), a.auto(atv), 'gehoert zu einem anderen Anschluss'); assert.strictEqual(new A.Anschluss({ dir: path.join(D, 'bilder'), ort: ort }).bild(2, amp, w).logo, id, 'nach Neustart');
var w2 = a.setze(2, JPG.toString('base64')); assert.notStrictEqual(w2, w); assert.deepStrictEqual(a.bild(2, amp, w), a.auto(amp), 'altes Bild ersetzt');
[[5, PNG], [0, PNG], ['1', PNG], [1, Buffer.from('<svg/>      ')], [1, Buffer.concat([PNG, Buffer.alloc(201 * 1024)])]].forEach(function (x) { assert.throws(function () { a.setze(x[0], x[1].toString('base64')); }); }); assert.throws(function () { a.setze(1); });
assert.deepStrictEqual(fs.readdirSync(path.join(D, 'bilder')), ['anschluss-2.bild']);
// Kennungen: nur bekannte, kein Weg aus dem Ordner
var n = 0; function kein(x) { n++; a.lies(x, function (e) { assert(e, x); n--; }); }
['LOGO:../x', 'LOGO:streamingbox', 'LOGO:constructor', id, 'EIGEN:5:' + w2.slice(6), 'EIGEN:1:' + w2.slice(6), ''].forEach(kein);
a.lies('LOGO:appletv', function (e, b, t) { assert.ifError(e); assert.strictEqual(t, 'image/png'); a.lies('EIGEN:2:' + w2.slice(6), function (e2, b2, t2) { assert.ifError(e2); assert.strictEqual(t2, 'image/jpeg'); assert.strictEqual(n, 0); console.log('OK anschluss'); }); });
assert.deepStrictEqual(a.liste().logos.map(function (x) { return x.id; }), ['lg:appletv', 'lg:ps3']); a.liste().symbole.concat(K.liste()).forEach(function (x) { assert(x.pfad && A.gueltig(x.id), x.id); });
// Zeichen der Hersteller: eindeutig, gefuellt, keine Ueberschneidung mit den eigenen Symbolen
var kl = K.liste(); assert(kl.length >= 60); kl.forEach(function (x) { var n = x.id.slice(4); assert(/^sym:[a-z]+$/.test(x.id) && /^f:M[-0-9A-Za-z., ]+$/i.test(x.pfad), x.id); assert(!icons.kennt(n), n); assert.strictEqual(icons.pfad(n), x.pfad); assert.strictEqual(a.bild(1, null, x.id).sym, n); }); assert(!K.kennt('constructor')); assert.strictEqual(K.cec(undefined), ''); assert.strictEqual(K.cec('constructor'), '');
// Einstellungen
var y = function () { return true; }; assert.deepStrictEqual(S.check({}, y).hdmiLogo, ['', '', '', '']); assert.deepStrictEqual(S.check({ hdmiLogo: ['sym:box', w, 'lg:ps3', ''] }, y).hdmiLogo, ['sym:box', w, 'lg:ps3', '']);
[['', '', ''], ['x', '', '', ''], [null, '', '', ''], ['sym:zahnrad', '', '', ''], ['lg:../a', '', '', ''], ['sym:constructor', '', '', ''], 'x'].forEach(function (h) { assert.throws(function () { S.check({ hdmiLogo: h }, y); }, String(h)); });
assert.strictEqual(A.port('APP:com.webos.app.hdmi3'), 3); assert.strictEqual(A.port('APP:com.webos.app.hdmi5'), 0); assert.strictEqual(A.port('SET:'), 0);
