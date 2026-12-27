'use strict';
// Diktat und Sprachanzeige: Text zum Apple TV (Archiv), Ablauf mit Home Assistant (nur Text, nie ein Befehl), Anzeige mit Ersatz und gesprochener Antwort
var assert = require('assert'), http = require('http'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
var R = require('./companion/rti'), Link = require('./companion/link').Link, S = require('./sprache'), T = require('./esphome').T, B = require('./sprechbild').Sprechbild, O = require('./opus');
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var U = R.Uid, uuid = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
function feld(davor) { return R.baue({ $version: 100000, $top: { sessionUUID: new U(1), documentState: new U(2) }, $objects: ['$null', uuid, { docSt: new U(3) }, { contextBeforeInput: new U(4) }, davor] }); }
(async function () {
  // Archiv: hin und zurueck, Umlaute, langer Text, Unsinn wirft statt zu haengen
  var lang = new Array(400).join('\u00e4b '), e = R.lies(R.eingabe(uuid, lang)); assert.strictEqual(e.$objects[3], lang); assert(e.$objects[5]['NS.uuidbytes'].equals(uuid) && e.$objects[1].targetSessionUUID.n === 5 && e.$archiver === 'RTIKeyedArchiver');
  assert.deepStrictEqual(R.sitzung(feld('Hallo')), { sitzung: uuid, davor: 'Hallo' }); assert.strictEqual(R.sitzung(undefined), null);
  var x = R.eingabe(uuid, 'a'); for (var i = 0; i < x.length; i++) { try { R.lies(x.slice(0, i)); } catch (er) {} var y = Buffer.from(x); y[i] ^= 0xff; try { R.lies(y); } catch (er) {} }
  // Apples eigenes Werkzeug liest dasselbe
  if (process.platform === 'darwin') { var f = path.join(os.tmpdir(), 'rti-' + process.pid + '.plist'); fs.writeFileSync(f, R.eingabe(uuid, 'Stra\u00dfe 5')); var p = cp.spawnSync('plutil', ['-p', f], { encoding: 'utf8' }); fs.unlinkSync(f); assert(p.status === 0 && /insertionText/.test(p.stdout) && /Stra\u00dfe 5/.test(p.stdout), p.stdout + p.stderr); }
  // Link: Leerzeichen nach vorhandenem Text, ohne Textfeld ein Fehler
  var weg = [], l = new Link({ creds: { host: 'x', port: 1 }, wo: null }), offen = 'Hallo'; l.ready = true;
  l.conn = { request: function (n) { weg.push(n); return n === '_tiStop' ? Promise.reject(new Error('nein')) : Promise.resolve({ _c: offen === null ? {} : { _tiD: feld(offen) } }); }, event: function (n, c) { weg.push(R.lies(c._tiD).$objects[3]); } };
  await l.schreibe('Welt'); assert.deepStrictEqual(weg, ['_tiStop', '_tiStart', ' Welt']); offen = null; assert.strictEqual(await l.textfeld(), null); await assert.rejects(l.schreibe('x'));
  ['Tatort.|Tatort', ' a\nb |a b', 'Ja. Nein.|Ja. Nein.', 'Was?|Was?'].forEach(function (z) { z = z.split('|'); assert.strictEqual(S.satz(z[0]), z[1]); });

  // Fuer eine Remote eigens abgeschaltet: nur dort und nur an diesem Ort kein Diktat
  var K = require('./settings'), kk = { remotes: { X: { sprechen: { 'lg.halt': 'aus' } }, Y: { sprechen: { 'lg.halt': 'ha' } } } }; assert(K.stumm(kk, 'X', 'lg') && !K.stumm(kk, 'X', 'atv') && !K.stumm(kk, 'Y', 'lg') && !K.stumm(kk, 'Z', 'lg') && !K.stumm(K.DEFAULTS, 'X', 'lg'));
  // Sprache mit nachgebildeter Verbindung zu Home Assistant
  var enc = new O(16000, 1, O.Application.RESTRICTED_LOWDELAY), nr = 0, A = '02:00:00:12:34:56', hin = [], logs = [], raus = [], rufe = [], text = [], ziel = null, wegW = 'ha', gesagt = [];
  function rahmen() { var o = Buffer.from(enc.encode(Buffer.alloc(640), 320)), r = Buffer.alloc(99); r.writeUInt16LE(nr++, 2); r[4] = o.length; o.copy(r, 5); return r; }
  var bild = { an: false, auf: function () { this.an = true; return true; }, sag: function (a, t) { if (this.an) gesagt.push(a + (t ? ':' + t : '')); return this.an; }, pegel: function () {}, zu: function () { this.an = false; }, tonVorab: function () { gesagt.push('vorab'); }, sprich: function (u, ok) { gesagt.push('ton ' + u); this.ok = ok; } }, stimme = false;
  var s = new S.Sprache({ log: function () { logs.push([].join.call(arguments, ' ')); }, konf: '/nicht/da', datei: '/nicht/da', ip: function () { return null; }, zustand: function () {}, name: 'x', anzeige: 'X', mac: '62:75:6C:00:00:01', version: 'x', dekoder: S.dekoder, an: function () { return true; }, weg: function (d) { return d ? null : wegW; }, hinweis: function (t) { hin.push(t); }, bild: bild, stimme: function () { return stimme; }, frageMs: 400, textMs: 400, feld: function (cb, a) { assert.strictEqual(a, A); cb(ziel); } });
  s.geraet.ha = '1.2.3.4'; s.geraet.kunde = {}; s.geraet.sende = function (t, d) { raus.push(t === T.start ? 'start' : t === T.fertig ? 'fertig' : d[0][0] === 2 ? 'ende' : 'ton'); }; s.geraet.ruf = function (d, x, cb, v, m) { rufe.push({ d: d, x: x, cb: cb, m: m }); return true; };
  function frage() { s.von('ansage', '', true, rufe[rufe.length - 1].x.question_media_id); }
  async function halte(ms, mitte) { s.taste(A, true); var t = Date.now(), n = 0; while (Date.now() - t < ms) { s.audio(A, rahmen()); n++; if (mitte && s.dik) { mitte(); mitte = null; } await wait(20); } s.taste(A, false); return n; }
  function leer() { hin = []; raus = []; rufe = []; text = []; gesagt = []; logs = []; }
  var lg = { bild: false, schreib: function (t) { text.push(t); return Promise.resolve(); } };
  // LG: vor der Frage geht nichts hinaus, danach alles; der Text landet im Feld, nichts davon im Log oder auf dem Bild
  ziel = lg; var n = await halte(900); assert.deepStrictEqual(raus, []); assert(rufe.length === 1 && rufe[0].d === 'assist_satellite.ask_question' && rufe[0].m.vorlagen.entity_id.indexOf('62:75:6c:00:00:01') > 0); assert(rufe[0].x.preannounce === undefined && rufe[0].m.vorlagen.preannounce === '{{ false }}');
  s.von('ansage', '', true, S.ADRESSE + 'falsch'); assert.deepStrictEqual(raus, ['start', 'ende'], 'fremde Frage: leerer Lauf'); raus = []; s.von('lauf', 0, { code: 'stt-no-text-recognized' }); s.leer = 0;
  frage(); assert.strictEqual(raus.length, n + 2); assert(raus[0] === 'start' && raus[raus.length - 1] === 'ende'); s.von('lauf', 1, {}); s.von('lauf', 4, { text: 'Licht aus.' }); s.von('lauf', 2, {}); await wait(10);
  assert.deepStrictEqual(text, ['Licht aus']); assert(!s.dik && !/Licht/.test(logs.join() + hin.join() + gesagt.join()));
  // Frage kommt schon beim Sprechen: Ton in Reihenfolge weiter
  leer(); n = await halte(1000, function () { setTimeout(frage, 60); }); assert.strictEqual(raus.length, n + 2); s.von('lauf', 0, { code: 'stt-no-text-recognized', message: 'x' }); assert.deepStrictEqual(hin.slice(1), ['Nichts verstanden']); s.von('lauf', 2, {}); assert(!s.dik && !text.length);
  // Keine Frage: Hinweis, kein Ton hinaus. Die verspaetete Frage bekommt einen leeren Lauf, dessen Ergebnis niemand sieht; danach geht ein Befehl wieder
  leer(); await halte(700); await wait(450); assert(!s.dik && raus.length === 0 && /nimmt das Diktat nicht an/.test(hin[1])); hin = []; frage(); s.von('lauf', 1, {}); s.von('lauf', 0, { code: 'stt-no-text-recognized' }); s.von('lauf', 2, {}); assert(raus.join() === 'start,ende' && !hin.length && !s.leer);
  // Passwortfeld: kein Ton. Weg aus und kein Feld: nichts. Weg aus, Feld offen: Diktat geht trotzdem
  leer(); ziel = { geheim: true }; await halte(700); assert(!raus.length && !rufe.length && /Passwort/.test(hin[0])); leer(); wegW = null; ziel = null; await halte(700); assert(!raus.length && !hin.length && !s.jetzt); ziel = lg; await halte(700); assert.strictEqual(rufe.length, 1); s.von('getrennt'); assert(!s.dik); wegW = 'ha';
  // Apple TV mit Anzeige; Schreiben scheitert
  leer(); ziel = { bild: true, schreib: function () { return Promise.reject(new Error('zu')); } }; await halte(700); frage(); s.von('lauf', 4, { text: 'x' }); await wait(10); assert.deepStrictEqual(gesagt, ['denkt', 'fehler:Das Textfeld nimmt den Text nicht an']); s.von('lauf', 2, {}); 
  // Befehl wie bisher, mit Anzeige und Stimme
  leer(); ziel = null; stimme = true; await halte(700); assert(!rufe.length && raus[0] === 'start'); raus = []; s.von('lauf', 1, {}); s.von('lauf', 4, { text: 'Hallo' }); s.von('lauf', 6, { speech: 'Ja' }); s.von('lauf', 7, { text: 'Ja' }); s.von('lauf', 8, { url: 'http://h/a.mp3' }); s.von('lauf', 2, {});
  assert.deepStrictEqual(gesagt, ['denkt', 'du:Hallo', 'antwort:Ja', 'vorab', 'ton http://h/a.mp3']); assert.deepStrictEqual(raus, []); bild.ok(); assert.deepStrictEqual(raus, ['fertig']); assert(bild.an);

  // Anzeige: Seite verbindet sich, bekommt Stand, holt den Ton; Tonausgang genau einmal hin und zurueck
  var ha = http.createServer(function (q, r) { r.writeHead(q.url === '/a' ? 200 : 404); r.end('TON'); }); await new Promise(function (r) { ha.listen(0, '127.0.0.1', r); });
  var um = [], gut = true, b = new B({ log: function () { logs.push([].join.call(arguments, ' ')); }, port: 1, darf: function () { return true; }, vorher: function () {}, farbe: function () { return ''; }, hinweis: function (t) { hin.push(t); }, luna: function (u, q, cb) { cb({ returnValue: gut }); }, tonAn: function () { um.push('an'); return function () { um.push('zurueck'); }; }, tonBereit: function () { return Promise.resolve(); }, zeit: { frist: 600, nach: 30 } });
  var seite = []; var srv = http.createServer(function (q, r) { var t = q.url.split('=')[1]; if (!(/ton/.test(q.url) ? b.ton(t, r) : b.verbinde(t, r))) { r.writeHead(403); r.end(); } }); await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); });
  function hole(u) { return new Promise(function (ok) { http.get({ port: srv.address().port, path: u, host: '127.0.0.1' }, function (r) { var t = ''; r.on('data', function (d) { t += d; if (/event/.test(r.headers['content-type'])) seite.push(String(d)); }); r.on('end', function () { ok([r.statusCode, t]); }); if (/event/.test(r.headers['content-type'])) ok([200]); }); }); }
  hin = []; assert(b.auf()); var tk = b.s.token; assert.strictEqual((await hole('/bild?t=falsch'))[0], 403); await hole('/bild?t=' + tk); await wait(700); assert(!hin.length); b.sag('du', 'Hallo'); b.sag('antwort', 'Ja'); b.tonVorab(); var f1 = 0; b.sprich('http://127.0.0.1:' + ha.address().port + '/a', function () { f1++; }); await wait(20);
  assert(/"ton":true/.test(seite.join())); assert.deepStrictEqual(await hole('/ton?t=' + tk), [200, 'TON']); assert.strictEqual((await hole('/ton?t=' + tk))[0], 403, 'nur einmal'); assert(b.meldung({ token: tk, was: 'gespielt' }) && !b.meldung({ token: 'x', was: 'zu' })); await wait(60); assert(f1 === 1 && um.join() === 'an,zurueck' && !b.s && /"zu":true/.test(seite.join()));
  // Seite geschlossen waehrend der Antwort: alles zurueck. Seite meldet sich nicht: Hinweise des LG
  b.auf(); tk = b.s.token; b.sag('antwort', 'x'); b.sprich('http://127.0.0.1:1/', function () { f1++; }); b.meldung({ token: tk, was: 'zu' }); assert(f1 === 2 && um.join() === 'an,zurueck,an,zurueck' && !b.s);
  hin = []; b.auf(); await wait(700); b.sag('denkt'); b.sag('antwort', 'Ja'); b.sprich('http://x/', function () { f1++; }); assert(hin.length === 2 && hin[1] === 'Ja' && f1 === 3); b.zu(); gut = false; hin = []; b.auf(); assert.strictEqual(hin.length, 1); b.zu();
  // Lange Antwort haelt den Film an, danach erst der Tonausgang zurueck, dann weiter; kurze nicht. Auch beim Schliessen und beim naechsten Satz
  gut = true; var film = [], zurueck; b.o.pause = function () { film.push('halt'); return function () { film.push('weiter'); }; }; b.o.tonAn = function () { return function () { film.push('ton'); return new Promise(function (r) { zurueck = r; }); }; };
  function rede(sek) { film = []; b.auf(); tk = b.s.token; b.verbinde(tk, { writeHead: function () {}, write: function () {}, end: function () {}, on: function () {} }); b.meldung({ token: tk, was: 'dauer', s: 60 }); assert(!film.length, 'spricht noch nicht'); b.sag('antwort', 'x'); b.sprich('http://127.0.0.1:1/', function () {}); b.meldung({ token: tk, was: 'dauer', s: sek }); }
  rede(4.9); b.meldung({ token: tk, was: 'gespielt' }); zurueck(); await wait(5); assert.deepStrictEqual(film, ['ton']); b.zu();
  rede(9); b.meldung({ token: tk, was: 'dauer', s: 9 }); assert.deepStrictEqual(film, ['halt']); b.meldung({ token: tk, was: 'gespielt' }); await wait(5); assert.deepStrictEqual(film, ['halt', 'ton'], 'wartet auf den Tonausgang'); zurueck(); await wait(5); b.zu(); await wait(5); assert.deepStrictEqual(film, ['halt', 'ton', 'weiter'], 'genau einmal');
  rede(9); b.meldung({ token: tk, was: 'zu' }); zurueck(); await wait(5); assert.deepStrictEqual(film, ['halt', 'ton', 'weiter']);
  rede(9); b.auf(); zurueck(); await wait(5); assert.deepStrictEqual(film, ['halt', 'ton', 'weiter'], 'naechster Satz'); b.zu();
  b.Z.tonFrist = 20; rede(9); b.zu(); await wait(60); assert.deepStrictEqual(film, ['halt', 'ton', 'weiter'], 'Tonausgang haengt');
  b.o.pause = function () { return null; }; rede(9); b.zu(); assert.deepStrictEqual(film, ['ton']);
  console.log('OK diktat'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
