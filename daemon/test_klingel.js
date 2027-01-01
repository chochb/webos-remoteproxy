'use strict';
// Video-Klingel gegen eine nachgebildete Kamera (RTSP wie go2rtc), Home Assistant und die Seite im Menue-Fenster
var assert = require('assert'), net = require('net'), http = require('http'), K = require('./klingel'), R = require('./rtsp'), S = require('./sprache'), settings = require('./settings'), O = require('./opus');
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var A = '02:00:00:12:34:56', bilder = K.probeBilder();
assert.strictEqual(K.probeTon().length % 320, 0); assert(K.probeTon().slice(200, 3000).some(function (x) { return x !== 0xd5; }), 'Probeton hoerbar'); assert(K.probeTon().slice(11000).every(function (x) { return x === 0xd5; }), 'danach still');
// ---- SDP und RTP
var SDP = 'v=0\r\nm=video 0 RTP/AVP 96\r\na=control:trackID=0\r\na=rtpmap:96 H264/90000\r\na=fmtp:96 packetization-mode=1;sprop-parameter-sets=Z0LAH9oB,aM48gA==;profile-level-id=42C01F\r\nm=audio 0 RTP/AVP 8\r\na=control:trackID=1\r\na=rtpmap:8 PCMA/8000\r\n';
var s = R.sdp(SDP, 'rtsp://h/x/'); assert(s.video.spur === 'rtsp://h/x/trackID=0' && s.video.pt === 96 && s.video.sps.length === 2 && s.ton.spur === 'rtsp://h/x/trackID=1');
assert.strictEqual(R.sdp('m=audio 0 RTP/AVP 0\r\na=rtpmap:0 PCMU/8000', 'x').ton, null); assert.strictEqual(R.rtp(Buffer.alloc(5)), null);
function nals(b) { var o = [], i = 0, a = -1; while ((i = b.indexOf('\0\0\x01', i, 'latin1')) >= 0) { if (a >= 0) o.push(b.slice(a, b[i - 1] ? i : i - 1)); a = i += 3; } o.push(b.slice(a)); return o; }
var nr = 65500; function rtp(pt, zeit, ende, d) { var h = Buffer.alloc(12); h[0] = 128; h[1] = pt | (ende ? 128 : 0); h.writeUInt16BE(nr++ & 65535, 2); h.writeUInt32BE(zeit, 4); return Buffer.concat([h, d]); }
function pakete(b, zeit) { // Bild -> RTP mit FU-A
  var o = [], l = nals(b); l.forEach(function (n, j) { var z = j === l.length - 1; if (n.length < 1200) return o.push(rtp(96, zeit, z, n));
    for (var i = 1; i < n.length; i += 1200) o.push(rtp(96, zeit, z && i + 1200 >= n.length, Buffer.concat([Buffer.from([n[0] & 224 | 28, (i === 1 ? 128 : 0) | (i + 1200 >= n.length ? 64 : 0) | n[0] & 31]), n.slice(i, i + 1200)]))); }); return o;
}
var aus = [], B = new R.Bilder([], function (b, i) { aus.push([b, i]); }); pakete(bilder[1], 1).concat(pakete(bilder[0], 2), pakete(bilder[1], 3)).forEach(function (p) { B.paket(R.rtp(p)); });
assert.deepStrictEqual(aus.map(function (x) { return x[1]; }), [true, false], 'erst ab dem Schluesselbild'); assert.deepStrictEqual(nals(aus[0][0]), nals(bilder[0]), 'FU-A wieder ganz'); assert.deepStrictEqual(nals(aus[1][0]), nals(bilder[1]));
aus = []; B = new R.Bilder([Buffer.from([0x67, 1]), Buffer.from([0x68, 2])], function (b) { aus.push(b); }); B.paket({ nr: 1, zeit: 1, ende: true, daten: Buffer.from([24, 0, 2, 0x65, 9, 0, 2, 0x65, 8]) }); assert.strictEqual(aus[0].toString('hex'), '000000016701000000016802000000016509000000016508', 'STAP-A, SPS aus der SDP');
// ---- Einstellungen
function ja() { return true; } var G = { an: true, sensor: 'binary_sensor.klingel', kamera: 'rtsp://10.0.0.1:18556/tuer', oeffner: 'button.tuer', pause: true, tonweg: true, tonStart: 'passThrough' };
assert.deepStrictEqual(settings.check({}, ja).klingel, { an: false, sensor: '', kamera: '', oeffner: '', pause: true, tonweg: true, tonStart: 'aus' }); assert.strictEqual(settings.check({ klingel: { pause: false } }, ja).klingel.pause, false); assert.deepStrictEqual(settings.check({ klingel: G }, ja).klingel, G); assert.strictEqual(settings.check({ klingel: { an: true } }, ja).klingel.an, false);
[{ kamera: 'rtsp://u:p@h/x' }, { kamera: 'http://h/x' }, { oeffner: 'lock.x' }, { sensor: 'x' }, { an: 1 }, { tonStart: 'x' }, { kamera: 'rtsp://h/x\r\nA: b' }].forEach(function (k) { assert.throws(function () { settings.check({ klingel: k }, ja); }, JSON.stringify(k)); });
// ---- 16 -> 8 kHz: 440 Hz bleibt, 6 kHz verschwindet
function ton(f, n) { var b = Buffer.alloc(n * 2); for (var i = 0; i < n; i++) b.writeInt16LE(Math.round(10000 * Math.sin(2 * Math.PI * f * i / 16000)), i * 2); return b; }
function laut(b) { for (var i = 0, s = 0; i < b.length; i += 2) s += Math.pow(b.readInt16LE(i), 2); return Math.sqrt(s * 2 / b.length); }
assert.strictEqual(K.halbiere(ton(440, 1600)).length, 1600); assert(Math.abs(laut(K.halbiere(ton(440, 1600))) - 7071) < 200); assert(laut(K.halbiere(ton(6000, 1600))) < 400);

(async function () {
  // Kamera
  var kam = { fragen: [], offen: 0, stumm: false }, srv = net.createServer(function (c) {
    var t = '', uhr; kam.offen++; c.on('error', function () {}); c.on('close', function () { kam.offen--; clearInterval(uhr); });
    c.on('data', function (d) { t += d.toString('latin1'); var i; while ((i = t.indexOf('\r\n\r\n')) >= 0) {
      var q = t.slice(0, i); t = t.slice(i + 4); var was = q.split(' ')[0], cs = /CSeq: (\d+)/.exec(q)[1]; kam.fragen.push(was);
      if (was === 'DESCRIBE' && kam.nein) { c.write('RTSP/1.0 404 Not Found\r\nCSeq: ' + cs + '\r\n\r\n'); continue; }
      c.write('RTSP/1.0 200 OK\r\nCSeq: ' + cs + '\r\n' + (was === 'SETUP' ? 'Session: 7;timeout=60\r\n' : '') + (was === 'DESCRIBE' ? 'Content-Base: rtsp://h/tuer/\r\nContent-Length: ' + SDP.length + '\r\n\r\n' + SDP : '\r\n'));
      if (was === 'PLAY') { var n = 0; uhr = setInterval(function () { function r(k, p) { return Buffer.concat([Buffer.from([36, k, p.length >> 8, p.length & 255]), p]); } var all = Buffer.concat(pakete(bilder[n % 75], n * 3600).map(function (p) { return r(0, p); }).concat([r(2, rtp(8, n * 160, false, Buffer.alloc(160, 0xd5)))])); n++; c.write(all.slice(0, 777)); c.write(all.slice(777)); }, 20); }
    } });
  }); await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); G.kamera = 'rtsp://127.0.0.1:' + srv.address().port + '/tuer';
  // Daemon rundherum
  var rufe = [], luna = [], logs = [], an = true, antwort = {}, hinweise = [], vorher = 0;
  function neu(zeit) { return new K.Klingel({ log: function () { logs.push([].slice.call(arguments).join(' ')); }, luna: function (u, p, cb) { luna.push(p.params); cb({ returnValue: true }); }, port: 1, konf: function () { return G; }, darf: function () { return an; }, vorher: function () { vorher++; }, farbe: function () { return ''; }, hinweis: function (t) { hinweise.push(t); }, dekoder: S.dekoder,
    ruf: function (d, x, cb) { rufe.push({ t: Date.now(), d: d, x: x }); if (antwort[d] === null) return false; if (cb) { var a = (antwort[d] || []).shift() || [true, '']; setTimeout(function () { cb(a[0], a[1]); }, 5); } return true; }, zeit: Object.assign({ text: 100, oeffnen: 150 }, zeit) }); }
  var k = neu(), web = http.createServer(function (q, r) { if (!k.seite(q.url.slice(1), r)) { r.writeHead(403); r.end(); } }); await new Promise(function (r) { web.listen(0, '127.0.0.1', r); });
  function seite(token) { return new Promise(function (ok) { http.get({ host: '127.0.0.1', port: web.address().port, path: '/' + token, agent: false }, function (r) { var p = { code: r.statusCode, stand: null, b: 0, t: 0, zu: false, r: r }, b = Buffer.alloc(0); ok(p); r.on('error', function () {}); r.on('close', function () { p.zu = true; }); r.on('data', function (d) { b = Buffer.concat([b, d]); while (b.length >= 5) { var l = b.readUInt32BE(1); if (b.length < 5 + l) return; var a = String.fromCharCode(b[0]), x = b.slice(5, 5 + l); b = b.slice(5 + l); if (a === 'Z') p.stand = JSON.parse(x); else if (a === 'B') p.b++; else p.t++; } }); }); }); }
  var e = new O(16000, 1, O.Application.VOIP); function sprich(kl, n) { for (var i = 0; i < n; i++) { var o = Buffer.from(e.encode(ton(440, 320), 320)), h = Buffer.alloc(5); h.writeUInt16LE(i, 2); h[4] = o.length; assert(kl.audio(A, Buffer.concat([h, o]))); } }

  // Erster Zustand zaehlt nicht, fremde Sensoren und ausgeschalteter LG auch nicht
  k.zustand(G.sensor, 'on'); assert(!k.aktiv()); k.zustand(G.sensor, 'off'); k.zustand('binary_sensor.x', 'off'); k.zustand('binary_sensor.x', 'on'); assert(!k.aktiv());
  an = false; k.zustand(G.sensor, 'on'); assert(!k.aktiv()); an = true; k.zustand(G.sensor, 'off');
  assert.strictEqual(k.taste(A, 'Siri', true), false, 'ohne Klingel gehoert Siri den anderen'); k.zustand(G.sensor, 'on'); assert(k.aktiv() && vorher === 1); assert.strictEqual(k.taste(A, 'Siri', false), false, 'Druck von vorher'); assert.strictEqual(k.taste(A, 'Select', true), false);
  assert.strictEqual((await seite('abc')).code, 403); var p = await seite(luna[0].token); await wait(30); assert.strictEqual(p.stand.phase, 'klingelt'); assert(!kam.fragen.length, 'ohne Rangehen keine Verbindung');
  // Gleich halten und sprechen: annehmen, Satz wartet auf das Bild, laeuft dann in Echtzeit
  assert(k.taste(A, 'Siri', true)); sprich(k, 50); await wait(450); assert(p.stand.aufnahme && !rufe.length, 'waehrend der Aufnahme geht nichts hinaus'); antwort['abb_welcome.talk_start'] = [[false, 'talkback is not ready; open the camera stream first']]; assert(k.taste(A, 'Siri', false));
  await wait(600); assert.deepStrictEqual(kam.fragen.slice(0, 5), ['OPTIONS', 'DESCRIBE', 'SETUP', 'SETUP', 'PLAY']); assert(p.b > 5 && p.stand.phase === 'bild' && p.stand.leise); await wait(2300);
  var st = rufe.filter(function (r) { return r.d === 'abb_welcome.talk_pcm16le'; }); assert.strictEqual(rufe.filter(function (r) { return r.d === 'abb_welcome.talk_start'; }).length, 2, 'noch nicht bereit: noch einmal'); assert.strictEqual(rufe[rufe.length - 1].d, 'abb_welcome.talk_stop');
  assert.strictEqual(st.length, 12); assert.strictEqual(Buffer.concat(st.map(function (r) { return Buffer.from(r.x.pcm16le, 'base64'); })).length, 16000 + 3200); assert(laut(Buffer.from(st[4].x.pcm16le, 'base64')) > 4000);
  st.forEach(function (r, i) { var v = i * 100 - (r.t - st[0].t); assert(v >= -80 && v <= 320, 'Vorlauf ' + v); }); assert(rufe[rufe.length - 1].t - st[0].t >= 1200, 'erst nach dem letzten Stueck Schluss'); assert(p.t > 5 && !p.stand.leise, 'Ton von der Tuer');
  // Kurz druecken sendet nichts
  rufe = []; k.taste(A, 'Siri', true); sprich(k, 5); k.taste(A, 'Siri', false); await wait(100); assert(!rufe.length);
  // Tuer: kurz nicht, halten ja, einmal; Fehler wird gemeldet
  k.taste(A, 'TV', true); await wait(60); assert(k.taste(A, 'TV', false)); await wait(200); assert(!rufe.length, 'TV kurz oeffnet nicht'); k.taste(A, 'TV', true); await wait(300); k.taste(A, 'TV', false); assert.deepStrictEqual(rufe.map(function (r) { return [r.d, r.x]; }), [['button.press', { entity_id: 'button.tuer' }]]);
  await wait(120); antwort['button.press'] = [[false, 'x']]; assert(!k.meldung({ token: 'falsch', was: 'tuer' })); assert(k.meldung({ token: luna[0].token, was: 'tuer' })); await wait(50); assert(/nicht \u00f6ffnen/.test(p.stand.text)); assert(k.aktiv());
  // Zurueck: aufgelegt, Seite zu
  assert(k.meldung({ token: luna[0].token, was: 'zu' })); await wait(450); assert(!k.aktiv() && p.zu && p.stand.zu && !kam.offen); assert(kam.fragen.indexOf('TEARDOWN') > 0); assert.strictEqual(k.meldung({ token: luna[0].token, was: 'tuer' }), false, 'nach dem Schliessen kein Oeffnen');
  // Kamera sagt nein; Seite kommt nicht; Zeit laeuft ab; Seite verschwindet
  kam.nein = true; rufe = []; k.klingelt(false); p = await seite(luna[luna.length - 1].token); k.taste(A, 'Siri', true); k.taste(A, 'Siri', false); await wait(60); assert(/Kein Bild/.test(p.stand.text)); await wait(200); assert(!k.aktiv() && !rufe.length); kam.nein = false;
  k = neu({ da: 50 }); k.klingelt(false); await wait(100); assert(!k.aktiv() && hinweise.length === 1); k = neu({ hinweis: 80 }); k.klingelt(false); await seite(luna[luna.length - 1].token); await wait(150); assert(!k.aktiv());
  k = neu(); k.klingelt(false); p = await seite(luna[luna.length - 1].token); k.taste(A, 'Siri', true); k.taste(A, 'Siri', false); await wait(200); assert(kam.offen === 1); p.r.destroy(); await wait(450); assert(!k.aktiv() && !kam.offen, 'Seite weg = aufgelegt');
  // Probe: Testbild, keine Kamera, kein Home Assistant
  rufe = []; kam.fragen = []; k.klingelt(true); p = await seite(luna[luna.length - 1].token); k.taste(A, 'Siri', true); sprich(k, 10); await wait(450); k.taste(A, 'Siri', false); k.taste(A, 'TV', true); await wait(600); k.taste(A, 'TV', false); assert(p.b > 10 && /Probe/.test(p.stand.text) || p.b > 10); assert(!rufe.length && !kam.fragen.length); k.onKey('HOME'); assert(!k.aktiv()); await wait(50); assert(!rufe.length);
  // Testton: nur Ton, kein Bild, keine Tasten, keine Tuer, Ende von selbst; echtes Klingeln geht vor
  rufe = []; k = neu({ ton: 400 }); assert(k.klingelt('ton')); assert.strictEqual(luna[luna.length - 1].titel, 'Testton'); p = await seite(luna[luna.length - 1].token); await wait(200); assert(p.t >= 3 && !p.b && p.stand.phase === 'ton' && !p.stand.knopf && !p.stand.leise);
  assert.strictEqual(k.taste(A, 'Siri', true), false); assert.strictEqual(k.taste(A, 'TV', true), false); k.meldung({ token: k.k.token, was: 'tuer' }); assert(!rufe.length); await wait(350); assert(!k.aktiv() && p.zu, 'endet von selbst');
  k.klingelt('ton'); assert(k.klingelt(false)); assert(k.k && !k.k.probe && k.k.phase === 'klingelt', 'echtes Klingeln geht vor'); k.ende('Test');
  // Film: anhalten erst beim Rangehen, weiter nach dem Auflegen, nicht nach Startseite oder Ausschalten
  var film = []; k.o.pause = function () { film.push('halt'); return function () { film.push('weiter'); }; };
  [['zu', ['halt', 'weiter']], ['HOME', ['halt']], ['aus', ['halt']]].forEach(function (x) { film = []; k.klingelt(true); assert(!film.length); k.taste(A, 'Siri', true); k.taste(A, 'Siri', false); if (x[0] === 'zu') k.meldung({ token: k.k.token, was: 'zu' }); else if (x[0] === 'HOME') k.onKey('HOME'); else k.ende('LG aus'); assert.deepStrictEqual(film, x[1], x[0]); });
  // webOS 4: Zurueck schliesst, Pfeile und OK gehen an die Ansicht; sonst und vor der Ansicht gehoeren sie weiter dem LG
  k.klingelt(true); p = await seite(k.k.token); assert.strictEqual(k.taste(A, 'Back', true), false, 'neuere Geraete unveraendert'); k.ende('Test'); var fe = 0; k.fokuslos = true; k.fenster = function () { fe++; }; k.klingelt('ton'); assert.strictEqual(k.taste(A, 'Up', true), false, 'noch keine Ansicht'); p = await seite(k.k.token); assert.strictEqual(fe, 1);
  assert(k.taste(A, 'Up', true) && k.taste(A, 'Up', false) && k.taste(A, 'Select', true) && k.taste(A, 'Select', false) && k.aktiv()); assert.strictEqual(k.taste(A, 'Vol+', true), false); assert.strictEqual(k.taste(A, 'Play', true), false); assert(k.taste(A, 'Back', true)); assert(!k.aktiv() && fe === 2); assert(k.taste(A, 'Back', false), 'Loslassen gehoert dazu'); assert.strictEqual(k.taste(A, 'Back', true), false); k.fokuslos = false; k.fenster = function () {};
  // Tonausgang: umstellen beim Rangehen und beim Testton, immer zurueck
  var tw = []; k.o.tonAn = function () { tw.push('an'); return function () { tw.push('zurueck'); }; };
  k.klingelt(true); assert(!tw.length); k.taste(A, 'Siri', true); k.taste(A, 'Siri', false); k.ende('LG aus'); assert.deepStrictEqual(tw, ['an', 'zurueck']); tw = []; k.klingelt('ton'); p = await seite(k.k.token); assert.deepStrictEqual(tw, ['an']); k.onKey('HOME'); assert.deepStrictEqual(tw, ['an', 'zurueck']);
  // Echte Kamera: nur umstellen, wenn sie Ton hat
  [[true, ['an', 'zurueck']], [false, []]].forEach(function (x) { var info; tw = []; k.o.strom = function (o) { info = o.info; return { zu: function () {} }; }; k.klingelt(false); k.annehmen(); assert(!tw.length); info({ video: { sps: [] }, ton: x[0] ? {} : null }); k.ende('LG aus'); assert.deepStrictEqual(tw, x[1]); }); k.o.strom = null;
  var los; film = []; k.o.tonAn = function () { return function () { return new Promise(function (r) { los = r; }); }; }; k.klingelt(true); k.taste(A, 'Siri', true); k.taste(A, 'Siri', false); k.ende('von Hand'); await wait(20); assert.deepStrictEqual(film, ['halt']); los(); await wait(20); assert.deepStrictEqual(film, ['halt', 'weiter'], 'Film erst nach dem Tonausgang'); k.o.tonAn = null;
  film = []; k.klingelt(true); k.ende('von Hand'); assert(!film.length, 'ohne Rangehen bleibt der Film');
  var L = require('./companion/link').Link, l = new L({ creds: { host: 'h', port: 1 } }), ge = []; [[null, null], [0, null], [2, true], [1, false], [3, null], [2 | 256, true]].forEach(function (x) { l.medien = x[0]; assert.strictEqual(l.spielt(), x[1]); });
  await l.spiele(true).then(function () { assert(false); }, function () {}); l.ready = true; l.conn = { request: function (n, d) { ge.push([n, d]); return Promise.resolve({}); } }; await l.spiele(false); await l.spiele(true); assert.deepStrictEqual(ge, [['_mcc', { _mcc: 2 }], ['_mcc', { _mcc: 1 }]]);
  assert(!logs.some(function (l) { return l.indexOf('rtsp://') >= 0; }), 'keine Adresse im Log'); console.log('OK klingel'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
