'use strict';
// Sprache: Tasten und Ton wie vom Filter, gegen einen nachgebildeten ESPHome-Kunden (Home Assistant), offen und verschluesselt
var assert = require('assert'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
var S = require('./sprache'), E = require('./esphome'), M = require('./mdns'), remote = require('./remote'), O = require('./opus'), T = E.T;
var A = '02:00:00:12:34:56', hin = [], logs = [], an = true, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprache-')), DATEI = path.join(dir, 's.json'), KONF = path.join(dir, 'k.json'), stand = [];
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function neu(ha, fenster) { if (ha) fs.writeFileSync(KONF, JSON.stringify({ ha: ha })); else if (ha === null) try { fs.unlinkSync(KONF); } catch (e) {} return new S.Sprache({ log: function () { logs.push([].slice.call(arguments).join(' ')); }, konf: KONF, ip: function () { return null; }, zustand: function () { stand.push(1); }, port: 0, fensterMs: fenster, name: 'siri-remote', anzeige: 'Siri Remote', mac: '62:00:00:00:00:01', version: 'x', datei: DATEI, dekoder: S.dekoder, an: function () { return an; }, hinweis: function (t) { hin.push(t); } }); }
// Kunde: psk = null offen, sonst Noise als Initiator (Gegenstueck zu handschlag)
function kunde(port, psk, stueck) {
  var k = { ev: [], zu: false, roh: [], s: net.connect(port, '127.0.0.1') }, b = Buffer.alloc(0), h, ck, c, t, e = crypto.generateKeyPairSync('x25519'), pub = e.publicKey.export({ type: 'spki', format: 'der' }).slice(-32), st = 0;
  function mi(d) { h = E.sha(h, d); } function key(d) { t = E.hkdf(ck, d, 2); ck = t[0]; c = new E.Chiffre(t[1]); } function ra(x) { return Buffer.concat([Buffer.from([1, x.length >> 8, x.length & 255]), x]); }
  function schreib(x) { if (!stueck) return k.s.write(x); for (var i = 0; i < x.length; i += stueck) k.s.write(x.slice(i, i + stueck)); }
  k.fertig = new Promise(function (r) { k.ok = r; if (!psk) r(); });
  if (psk) { h = E.sha('Noise_NNpsk0_25519_ChaChaPoly_SHA256'); ck = h; mi('NoiseAPIInit\0\0'); t = E.hkdf(ck, psk, 3); ck = t[0]; mi(t[1]); c = new E.Chiffre(t[2]); mi(pub); key(pub); var tag = c.zu(Buffer.alloc(0), h); mi(tag); schreib(Buffer.concat([Buffer.from([1, 0, 0]), ra(Buffer.concat([Buffer.from([0]), pub, tag]))])); }
  k.s.on('close', function () { k.zu = true; k.ok(); }); k.s.on('error', function () {});
  k.s.on('data', function (d) {
    b = Buffer.concat([b, d]);
    for (;;) {
      if (!psk) { if (b[0] === 1) { k.roh.push(b); return; } if (b.length < 3) return; var i = 1, z = [0, 0]; for (var q = 0; q < 2; q++) { var m = 1; do { if (i >= b.length) return; z[q] += (b[i] & 127) * m; m *= 128; } while (b[i++] & 128); } if (b.length < i + z[0]) return; k.ev.push({ t: z[1], d: E.lies(b.slice(i, i + z[0])) }); b = b.slice(i + z[0]); continue; }
      if (b.length < 3) return; var l = b[1] << 8 | b[2]; if (b.length < 3 + l) return; var f = b.slice(3, 3 + l); b = b.slice(3 + l);
      if (st === 0) { k.gruss = f; st = 1; }
      else if (st === 1) { if (f[0]) { k.fehler = f.slice(1).toString(); return; } var re = f.slice(1, 33); mi(re); key(re); key(crypto.diffieHellman({ privateKey: e.privateKey, publicKey: crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b656e032100', 'hex'), re]), format: 'der', type: 'spki' }) })); c.auf(f.slice(33), h); t = E.hkdf(ck, Buffer.alloc(0), 2); k.raus = new E.Chiffre(t[0]); k.rein = new E.Chiffre(t[1]); st = 2; k.ok(); }
      else { var p = k.rein.auf(f); k.ev.push({ t: p[0] << 8 | p[1], d: E.lies(p.slice(4)) }); }
    }
  });
  k.an = function (typ, felder) { var d = E.pb(felder || []); schreib(psk ? ra(k.raus.zu(Buffer.concat([Buffer.from([typ >> 8, typ & 255, d.length >> 8, d.length & 255]), d]))) : Buffer.concat([Buffer.from([0, d.length, typ]), d])); };
  k.nimm = function () { var x = k.ev; k.ev = []; return x; }; return k;
}
function ereignis(k, nr, d) { k.an(T.ereignis, [[1, nr]].concat(Object.keys(d || {}).map(function (n) { return [2, E.pb([[1, n], [2, d[n]]])]; }))); }
function arten(e) { return e.map(function (x) { return x.t; }); }
var enc = new O(16000, 1, O.Application.RESTRICTED_LOWDELAY); enc.setBitrate(24000);
function rahmen(i) { var b = Buffer.alloc(640), r = Buffer.alloc(99), o; for (var k = 0; k < 320; k++) b.writeInt16LE(Math.round(8000 * Math.sin((i * 320 + k) * 2 * Math.PI * 440 / 16000)), k * 2); o = Buffer.from(enc.encode(b, 320)); assert(o.length <= 94); assert.strictEqual(o[0], 0xb8); r.writeUInt16LE(i, 2); r[4] = o.length; o.copy(r, 5); return r; }
(async function () {
  // Protobuf hin und zurueck, abgeschnitten wirft
  var x = E.pb([[1, 300], [2, '\u00e4'], [3, true], [4, false], [17, 53]]); assert.deepStrictEqual(E.lies(x), { 1: [300], 2: [Buffer.from('\u00e4')], 3: [1], 17: [53] }); assert.throws(function () { E.lies(x.slice(0, 4)); });
  assert.strictEqual(E.mac(function (p) { if (/eth0/.test(p)) return '60:75:6c:01:02:03\n'; }), '62:75:6C:01:02:03'); assert.strictEqual(E.mac(function () { throw new Error(); }), '02:00:00:51:52:45');
  assert.strictEqual(S.paket(Buffer.alloc(99)), null); assert.strictEqual(S.paket(Buffer.from([0, 0, 1, 0, 90, 1])), null);
  // mDNS: Frage lesen, Antwort bauen, Unsinn aushalten
  var d = { dienst: '_esphomelib._tcp', name: 'siri-remote-000001', port: 6053, txt: { mac: 'aa' } }, q = Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0]), M.name('_x._tcp.local'), Buffer.from([0, 12, 0, 1]), Buffer.from([11]), Buffer.from('_esphomelib'), Buffer.from([0xc0, 15, 0, 12, 0x80, 1])]);
  assert.deepStrictEqual(M.fragen(q), [{ name: '_x._tcp.local', typ: 12 }, { name: '_esphomelib._tcp.local', typ: 12 }]); assert(M.gemeint(d, M.fragen(q)) && !M.gemeint(d, M.fragen(q).slice(0, 1)) && M.gemeint(d, [{ name: 'siri-remote-000001.local', typ: 255 }]) && !M.gemeint(d, [{ name: 'siri-remote-000001.local', typ: 28 }]));
  for (var l = 0; l < q.length; l++) M.fragen(q.slice(0, l)); assert.deepStrictEqual(M.fragen(Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0xc0, 12])), []); var ant = M.antwort(d, '10.0.0.9'); assert(ant[2] === 0x84 && ant.slice(-4).equals(Buffer.from([10, 0, 0, 9])) && !M.fragen(ant).length);
  // Nie verbunden: kein Port, Tasten wirkungslos. Fremde Adresse abgewiesen
  var aus = neu(null); aus.taste(A, true); assert(!aus.geraet.server && !aus.jetzt); aus.vorab(); assert(!aus.dek); aus.zu();
  var f = neu('10.9.9.9'); await wait(50); var fk = kunde(f.geraet.port()); await wait(100); assert(fk.zu && !f.geraet.alle.length); f.zu();
  // Fenster laeuft ab: Port wieder zu
  f = neu(null, 200); f.geraet.oeffne(); await wait(50); fk = kunde(f.geraet.port()); await wait(50); assert(!fk.zu && f.geraet.zustand().offen); await wait(200); assert(fk.zu && !f.geraet.server && !f.geraet.zustand().offen && !fs.existsSync(KONF)); f.zu();

  var s = neu(null), n = 0, k, e, ha = crypto.randomBytes(32), NULL = Buffer.alloc(32), P; s.geraet.oeffne(); await wait(50); P = s.geraet.port(); assert(!s.dek);
  // Einrichten: offen ansehen, offen kein Sprecher, Schluessel offen abgelehnt, ueber den Nullschluessel gesetzt, danach alle getrennt
  k = kunde(P); k.an(T.hello, [[1, 'HA'], [2, 1], [3, 19]]); k.an(T.info); k.an(T.liste); k.an(T.abo, [[1, true]]); k.an(T.schluessel, [[1, ha.toString('base64')]]); await wait(80); e = k.nimm();
  assert.deepStrictEqual(arten(e), [T.helloR, T.infoR, T.listeR, T.schluesselR]); assert(String(e[1].d[2]) === 'siri-remote-000001' && String(e[1].d[3]) === '62:00:00:00:00:01' && e[1].d[17][0] === 53 && e[1].d[19] && e[1].d[26] && !e[3].d[1]); assert(!fs.existsSync(DATEI) && !s.geraet.kunde && s.geraet.meldung().txt.api_encryption_supported);
  var z = kunde(P, NULL, 7); await z.fertig; assert.strictEqual(z.gruss.toString(), '\x01siri-remote-000001\x00620000000001\0'); z.an(T.abo, [[1, true]]); z.an(T.schluessel, [[1, NULL.toString('base64')]]); z.an(T.schluessel, [[1, ha.toString('base64')]]); await wait(80); e = z.nimm(); assert(!s.geraet.kunde && !e[0].d[1] && e[1].d[1]);
  assert.strictEqual(fs.statSync(DATEI).mode & 511, 384); assert.deepStrictEqual(JSON.parse(fs.readFileSync(KONF)), { ha: '127.0.0.1', name: 'siri-remote-000001' }); await wait(600); assert(k.zu && z.zu && !s.geraet.offen() && s.geraet.server && s.dek && s.geraet.meldung().txt.api_encryption);
  // Jetzt nur noch mit Schluessel: offen, Nullschluessel und falscher abgewiesen
  k = kunde(P); k.an(T.hello, []); await wait(80); assert(k.zu && k.roh[0][0] === 1 && !k.ev.length);
  for (var falsch of [NULL, crypto.randomBytes(32)]) { k = kunde(P, falsch); await k.fertig; assert(k.zu && k.fehler === 'Handshake MAC failure'); }
  // Neustart: Schluessel und Name bleiben. Home Assistant mit neuer Adresse: erst im Fenster, nur mit Schluessel, dann gemerkt
  s.zu(); fs.writeFileSync(KONF, JSON.stringify({ ha: '10.9.9.9', name: 'x-1' })); s = neu(); await wait(50); P = s.geraet.port(); s.vorab(); assert(s.dek);
  k = kunde(P, ha); await k.fertig; assert(k.zu && !k.raus); s.geraet.oeffne(); k = kunde(P); k.an(T.hello, []); await wait(80); assert(k.zu && !k.ev.length);
  k = kunde(P, ha); await k.fertig; k.an(T.abo, [[1, true]]); await wait(50); assert(s.geraet.kunde && !s.geraet.offen() && s.geraet.ha === '127.0.0.1'); assert.deepStrictEqual(JSON.parse(fs.readFileSync(KONF)), { ha: '127.0.0.1', name: 'x-1' }); k.s.destroy(); await wait(50); assert(!s.geraet.kunde);

  // Kette wie im Daemon: Zeilen des Filters -> Hub -> Sprache
  var hub = new remote.Hub(function (t, d, a) { if (t === 'button' && d.name === 'Siri') s.taste(a, d.down); if (t === 'audio') s.audio(a, d); });
  hub.setSocket(true); hub.line('C 200 ' + A); function siri(d) { hub.line('N 200 003a ' + (d ? '2000' : '0000')); } function ton() { hub.line('A 200 ' + rahmen(n++).toString('hex')); }
  async function halte(ms) { siri(true); var t = Date.now(), c = 0; while (Date.now() - t < ms) { ton(); c++; await wait(20); } siri(false); await wait(50); return c; }

  await halte(700); assert.deepStrictEqual(hin, ['Home Assistant ist nicht verbunden']); hin = [];
  k = kunde(P, ha, 11); await k.fertig; k.an(T.ping); k.an(T.konfig); await wait(80); assert.deepStrictEqual(arten(k.nimm()), [T.pong, T.konfigR]);
  await halte(700); assert.strictEqual(k.nimm().length, 0, 'erst nach dem Abo'); hin = []; k.an(T.abo, [[1, true], [2, 1]]); await wait(50); assert(/verbunden$/.test(logs[logs.length - 1]) && stand.length);

  // kurz: nichts geht hinaus. Ton ohne gedrueckte Taste: nichts
  await halte(200); ton(); await wait(700); assert.strictEqual(k.nimm().length, 0); assert.deepStrictEqual(hin, []);
  // doppelt, zweiter Druck gehalten: gehoert den Favoriten
  siri(true); siri(false); await wait(100); await halte(800); assert.strictEqual(k.nimm().length, 0); await wait(350);
  // lang: alles ab dem Druecken, in Reihenfolge
  var c = await halte(1000); e = k.nimm(); var ch = e.slice(1, -1);
  assert.deepStrictEqual(e[0], { t: T.start, d: { 1: [1] } }); assert.deepStrictEqual(e[e.length - 1], { t: T.ton, d: { 2: [1] } });
  assert.strictEqual(ch.length, c); ch.forEach(function (x) { assert(x.t === T.ton && x.d[1][0].length === 640); });
  var pcm = Buffer.concat(ch.map(function (x) { return x.d[1][0]; })), null_ = 0, sum = 0, m = pcm.length / 2; for (var i = 3201; i < m; i++) { var y = pcm.readInt16LE(i * 2); sum += y * y; if (y >= 0 !== pcm.readInt16LE(i * 2 - 2) >= 0) null_++; }
  assert(Math.abs(null_ / 2 / ((m - 3201) / 16000) - 440) < 15, 'Ton 440 Hz'); assert(Math.abs(Math.sqrt(sum / (m - 3201)) - 5657) < 600, 'Pegel');
  assert.deepStrictEqual(hin, ['Ich h\u00f6re zu \u2026']); hin = [];
  // Antwort: Text einmal als Hinweis, nach dem Ton "fertig" zurueck
  ereignis(k, 1, {}); ereignis(k, 4, { text: 'geheim' }); ereignis(k, 6, { conversation_id: '1', speech: 'Licht ist an' }); ereignis(k, 7, { text: 'Licht ist an' }); ereignis(k, 8, { url: 'x' }); ereignis(k, 2, {}); await wait(80);
  assert.deepStrictEqual(hin, ['Licht ist an']); assert.deepStrictEqual(k.nimm(), [{ t: T.fertig, d: { 1: [1] } }]); hin = [];
  ereignis(k, 1, {}); ereignis(k, 7, { text: 'Nur Ton' }); ereignis(k, 0, { code: 'stt-no-text-recognized', message: 'x' }); await wait(50); assert.deepStrictEqual(hin, ['Nur Ton', 'Nichts verstanden']); hin = [];
  k.an(T.ansage, [[2, 'W\u00e4sche fertig']]); k.an(T.ansage, [[2, 'Licht aus?'], [4, true]]); await wait(50); assert.deepStrictEqual(hin, ['W\u00e4sche fertig', 'Licht aus? (Siri halten zum Antworten)']); assert.deepStrictEqual(arten(k.nimm()), [T.fertig, T.fertig]); hin = [];
  // Zustaende anfordern und Aktionen ausfuehren (Klingel); Nummern nach api.proto
  var werte = [], ant = []; s.o.wert = function (a, b) { werte.push(a + '=' + b); }; s.geraet.o.abos = function () { return ['binary_sensor.k']; }; s.geraet.o.rufMs = 100; assert.strictEqual(s.geraet.ruf('button.press', {}), false, 'erst nach der Anmeldung');
  k.an(38); k.an(34); await wait(50); s.geraet.abonniere(); await wait(50); e = k.nimm(); assert.deepStrictEqual(e.map(function (x) { return [x.t, String(x.d[1])]; }), [[39, 'binary_sensor.k']], 'nur einmal'); k.an(40, [[1, 'binary_sensor.k'], [2, 'on']]); await wait(50); assert.deepStrictEqual(werte, ['binary_sensor.k=on']);
  function an2(ok, t) { ant.push([ok, t]); } assert(s.geraet.ruf('button.press', { entity_id: 'button.t' }, an2)); await wait(30); e = k.nimm()[0]; assert(e.t === 35 && String(e.d[1]) === 'button.press' && String(E.lies(e.d[2][0])[1]) === 'entity_id' && String(E.lies(e.d[2][0])[2]) === 'button.t');
  k.an(130, [[1, e.d[6][0]], [2, true]]); k.an(130, [[1, e.d[6][0]], [2, true]]); await wait(50); s.geraet.ruf('a.b', {}, an2); s.geraet.ruf('a.c', {}); await wait(150); assert(ant.length === 2 && ant[0][0] === true && ant[1][0] === false && /keine Antwort/.test(ant[1][1])); assert(!k.nimm()[1].d[6]);
  // Eigene Entitaeten: Schalter und Knopf, nur verschluesselt
  var tat = [], sch = false; s.geraet.o.web = 8765; s.geraet.o.eigene = function () { return [{ id: 'a', name: 'A', icon: 'mdi:a', an: function () { return sch; }, tu: function (x) { tat.push(x); if (x) sch = true; } }, { id: 'b', name: 'B', art: 2, tu: function () { tat.push('b'); } }]; };
  k.an(T.info); k.an(T.liste); k.an(T.staende); await wait(50); e = k.nimm(); assert.deepStrictEqual(arten(e), [T.infoR, 17, 61, T.listeR, 26]); assert(e[0].d[10][0] === 8765 && e[1].d[2][0].readUInt32LE(0) === 1 && String(e[1].d[3]) === 'A' && e[2].d[7][0] === 2 && !e[4].d[2]);
  k.an(33, [[1, { fix: 1 }], [2, true]]); k.an(62, [[1, { fix: 2 }]]); k.an(62, [[1, { fix: 1 }]]); k.an(33, [[1, { fix: 2 }], [2, true]]); k.an(62, [[1, { fix: 9 }]]); k.an(62, []); await wait(50); e = k.nimm(); assert.deepStrictEqual(tat, [true, 'b']); assert(e[0].t === 26 && e[0].d[2][0] === 1); sch = false; s.geraet.zeige(); s.geraet.zeige(); await wait(50); e = k.nimm(); assert(e.length === 1 && !e[0].d[2]);
  // Update-Entitaet: 116 Liste, 117 Stand, 118 Befehl
  var up = { version: '1.0.0', neueste: null, laeuft: false, text: '', url: '' }, ub = []; s.geraet.o.eigene = function () { return [{ id: 'u', name: 'U', art: 1, stand: function () { return up; }, tu: function (x) { ub.push(x); } }]; }; assert(s.geraet.hoert());
  var hoerte = 0; s.o.staende = function () { hoerte++; }; k.an(T.liste); k.an(T.staende); await wait(50); e = k.nimm(); assert.deepStrictEqual(arten(e).filter(function (x) { return x !== 41; }), [116, T.listeR, 117]); assert(e[0].d[7][0] === 1 && String(e[0].d[8]) === 'firmware' && hoerte === 1 && e[e.length - 1].d[2][0] === 1);
  up = { version: '1.0.0', neueste: '1.1.0', laeuft: true, text: 'txt', url: 'https://x' }; s.geraet.zeige(); s.geraet.zeige(); await wait(50); e = k.nimm(); assert(e.length === 1 && !e[0].d[2] && e[0].d[3][0] === 1 && !e[0].d[4]); assert.deepStrictEqual([6, 7, 8, 9, 10].map(function (x) { return String(e[0].d[x]); }), ['1.0.0', '1.1.0', 'RemoteProxy', 'txt', 'https://x']);
  k.an(118, [[1, { fix: 1 }], [2, 2]]); k.an(118, [[1, { fix: 1 }], [2, 1]]); k.an(118, [[1, { fix: 1 }]]); k.an(118, [[1, { fix: 5 }], [2, 1]]); k.an(62, [[1, { fix: 1 }]]); k.an(33, [[1, { fix: 1 }], [2, true]]); await wait(50); assert.deepStrictEqual(ub, [false, true]); k.nimm();
  // Eigene Aktionen (ExecuteService nach api.proto) und Ereignisse
  var tut = []; s.geraet.o.aktionen = function () { return [{ name: 'm', felder: [['t', 'text'], ['l', 'liste'], ['n', 'zahl']], tu: function (x) { tut.push(x); } }]; }; k.an(T.liste); await wait(50); e = k.nimm().filter(function (x) { return x.t === 41; })[0]; assert(String(e.d[1]) === 'm' && e.d[2][0].readUInt32LE(0) === 1001);
  assert.deepStrictEqual(e.d[3].map(function (x) { x = E.lies(x); return [String(x[1]), x[2][0]]; }), [['t', 3], ['l', 7], ['n', 1]]); k.an(42, [[1, { fix: 1001 }], [2, E.pb([[4, 'Hallo']])], [2, Buffer.concat([E.pb([[9, 'a']]), E.pb([[9, 'b']])])], [2, E.pb([[5, 40]])]]); k.an(42, [[1, { fix: 1 }]]); await wait(50);
  assert.deepStrictEqual(tut, [{ t: 'Hallo', l: ['a', 'b'], n: 20 }]); assert(s.geraet.melde('esphome.x', { a: 'b' })); await wait(50); e = k.nimm().pop(); assert(e.t === 35 && e.d[5][0] === 1 && String(e.d[1]) === 'esphome.x' && String(E.lies(e.d[2][0])[2]) === 'b' && !e.d[6]); s.geraet.o.aktionen = null;
  ant = []; s.geraet.ruf('a.d', { x: 'y' }, function (ok, t, b) { ant.push([ok, String(b)]); }, '{{ 1 }}'); await wait(30); e = k.nimm().pop(); assert(e.d[7][0] === 1 && String(e.d[8]) === '{{ 1 }}'); k.an(130, [[1, e.d[6][0]], [2, true], [4, '{"response":1}']]); await wait(50); assert.deepStrictEqual(ant, [[true, '{"response":1}']]);
  // gehalten ohne Ton; Remote weg beim Sprechen; LG aus
  siri(true); await wait(700); siri(false); await wait(50); assert(hin.indexOf('Kein Ton von der Remote') > 0); assert(k.nimm().pop().d[2]); hin = [];
  siri(true); await wait(700); ton(); hub.line('D 200 08'); await wait(50); assert(k.nimm().pop().d[2]); assert(!s.jetzt); hub.line('C 201 ' + A);
  an = false; s.taste(A, true); assert(!s.jetzt); an = true;
  // Home Assistant faellt beim Sprechen weg
  s.taste(A, true); await wait(650); assert(s.jetzt.an); k.s.destroy(); await wait(50); assert(!s.jetzt && !s.geraet.kunde); s.taste(A, false);
  // Geraet in Home Assistant entfernt: alles vergessen, Port zu. Genauso beim Loesen am LG
  k = kunde(P, ha); await k.fertig; k.an(T.schluessel, []); await wait(50); assert(k.nimm()[0].d[1]); await wait(600); assert(!fs.existsSync(DATEI) && !fs.existsSync(KONF) && !s.geraet.server && k.zu && s.geraet.name === 'siri-remote-000001');
  fs.writeFileSync(DATEI, JSON.stringify({ schluessel: ha.toString('base64') })); s = neu('127.0.0.1'); await wait(50); assert.strictEqual(s.geraet.name, 'siri-remote', 'vor 0.28.0 eingerichtet'); k = kunde(s.geraet.port(), ha); await k.fertig; k.an(T.abo, [[1, true]]); await wait(50); assert(s.geraet.kunde); s.geraet.loese(); assert(!s.geraet.zustand().verbunden); await wait(50); assert(k.zu && !s.geraet.kunde && !s.geraet.server && !fs.existsSync(DATEI) && !fs.existsSync(KONF));
  // 1. Gen: Ton ueber das Tasten-Handle, zwei Byte Vorspann; und derselbe Dekoder ohne WASM (node 8)
  var g1 = [], h1 = new remote.Hub(function (t, d) { if (t === 'audio') g1.push(d); }), r1 = rahmen(7), o2 = new O(16000, 1, undefined, { wasm: false }); h1.setSocket(true); h1.line('C 201 ' + A + ' 1');
  h1.line('A 201 0010' + r1.toString('hex')); h1.line('N 201 0023 0010'); h1.line('A 201 0010' + r1.toString('hex')); h1.line('N 201 0023 0000'); h1.line('A 201 0010' + r1.toString('hex'));
  assert(g1.length === 1 && g1[0].equals(r1)); assert.strictEqual(o2.decode(S.paket(g1[0])).length, 640);
  var sx = Buffer.alloc(80); sx[0] = 0x36; sx.writeUInt16LE(70, 70); sx.writeFloatLE(0.06, 76); var zx = S.zerlege(sx); assert(zx.speex && zx.daten.length === 70 && zx.nr === 3 && !S.zerlege(r1).speex);
  var sp = fs.readFileSync(__dirname + '/testdata/speex.bin'), ds = S.dekoder(true), laut = 0, m; for (m = 0; m < sp.length; m += 70) { var pc = ds.decode(sp.slice(m, m + 70)); assert.strictEqual(pc.length, 640); for (var q = 0; q < 640; q += 2) laut = Math.max(laut, Math.abs(pc.readInt16LE(q))); }
  assert(laut > 5000 && laut < 32767, 'Speex ' + laut);
  // Beschaedigte Schluesseldatei: zu, nicht offen
  fs.writeFileSync(DATEI, '{'); s = neu('127.0.0.1'); await wait(50); k = kunde(s.geraet.port()); k.an(T.hello, []); await wait(80); assert(k.zu && !k.ev.length); s.zu(); fs.unlinkSync(KONF);
  assert(!/geheim|Licht|W.sche/.test(logs.join()) && logs.join().indexOf(ha.toString('base64')) < 0); fs.unlinkSync(DATEI); fs.rmdirSync(dir); console.log('test_sprache OK'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
