'use strict';
// Video-Klingel: Klingelt es (Zustand eines Sensors in Home Assistant, siehe esphome.js), zeigt die App siriremote.menu einen Hinweis ueber dem laufenden Bild.
// Siri-Taste = rangehen: Livebild und Ton ueber RTSP. Siri halten, sprechen, loslassen: Der Satz wird danach an der Tuer abgespielt. TV-Taste halten = Tuer oeffnen.
// Sprechen und Oeffnen laufen als Aktion in Home Assistant (Integration abb_welcome). Weder Bild noch Ton landen in einer Datei oder im Log.
var fs = require('fs'), path = require('path'), crypto = require('crypto'), rtsp = require('./rtsp'), sprache = require('./sprache'), TX = require('./i18n').T;
var APP = require('./eigenmenue').APP, STEUER = require('./eigenmenue').CODE, LAUNCH = 'luna://com.webos.applicationManager/launch', H264 = path.join(__dirname, 'h264');
var ZEIT = { hinweis: 30000, live: 120000, laenger: 60000, da: 4000, bild: 20000, halten: 400, oeffnen: 1000, satz: 30000, text: 4000, ton: 12000 };
var STUECK_MS = 100, VOR = 3, STUECK = 1600; // je 100 ms Ton (8 kHz, 16 Bit), 300 ms Vorlauf: Die Integration puffert hoechstens 500 ms
var STAU = 512 * 1024, CLOSING = ['EXIT', 'HOME', 'QMENU', 'POWER'];

// Decoder fuer den Worker der Seite: Dateien aus tinyh264, unveraendert bis auf die Exporte
function dekoder() { return ['TinyH264.js', 'TinyH264Decoder.js', 'arbeiter.js'].map(function (f) { return fs.readFileSync(path.join(H264, f), 'utf8').replace(/^export default \w+;?\s*$/m, ''); }).join('\n'); }
// Probebild (ffmpeg testsrc2) in einzelne Bilder zerlegt
function probeBilder() {
  var b = fs.readFileSync(path.join(H264, 'probe.h264')), o = [], a = 0, bild = false, i = 0, t;
  while ((i = b.indexOf('\0\0\x01', i, 'latin1')) >= 0) { t = b[i + 3] & 31; var s = i && !b[i - 1] ? i - 1 : i; if (bild) { o.push(b.slice(a, s)); a = s; bild = false; } if (t === 1 || t === 5) bild = true; i += 3; }
  o.push(b.slice(a)); return o;
}
// Probeton: alle 2 s ein Zweiklang, G.711 A-law bei 8 kHz wie von der Sprechanlage
function alaw(x) { var s = x < 0 ? 0 : 0x80, e = 7; x = Math.min(32767, x < 0 ? -x - 1 : x); while (e && !(x & (0x80 << e))) e--; return (s | e << 4 | (x >> (e ? e + 3 : 4)) & 15) ^ 0x55; }
function probeTon() {
  var o = Buffer.alloc(16000); for (var i = 0; i < o.length; i++) { var t = i / 8000, h = t < 0.5 ? 660 : 528, u = t < 0.5 ? t : t - 0.5; o[i] = alaw(t < 1.3 ? Math.round(9000 * Math.min(1, u * 200) * Math.exp(-4 * u) * Math.sin(2 * Math.PI * h * u)) : 0); }
  return o;
}
// 16 kHz -> 8 kHz mit Tiefpass, sonst zischen S-Laute
var FIR = [-0.0093, 0, 0.0476, 0, -0.1457, 0, 0.5976, 1, 0.5976, 0, -0.1457, 0, 0.0476, 0, -0.0093].map(function (x, i, l) { return x / l.reduce(function (a, b) { return a + b; }); });
function halbiere(b) {
  var n = b.length >> 1, o = Buffer.alloc((n >> 1) * 2), m = FIR.length >> 1;
  for (var i = 0; i + 1 < n; i += 2) { for (var k = 0, s = 0; k < FIR.length; k++) { var j = i + k - m; if (j >= 0 && j < n) s += FIR[k] * b.readInt16LE(j * 2); } o.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s))), i); }
  return o;
}

// o: log, luna, port, konf() -> { an, sensor, kamera, oeffner }, darf() -> LG ist an, vorher() schliesst ein offenes Menue, farbe(), hinweis(text),
//    tonAn() sorgt dafuer, dass unser Ton zu hoeren ist -> Funktion zum Zurueckstellen, oder null (tonweg.js),
//    pause() haelt den Film an -> Funktion, die ihn weiterlaufen laesst, oder null,
//    ruf(dienst, daten, cb(ok, text) oder nichts) -> false ohne Verbindung, dekoder(speex); fuer Tests: strom(o), zeit
function Klingel(o) { this.o = o; this.Z = Object.assign({}, ZEIT, o.zeit); this.k = null; this.war = {}; this.eigen = {}; this.deks = {}; }
Klingel.prototype.fenster = function () {}; // Ansicht auf oder zu, webOS 4 fuehrt seine Fensterliste selbst
Klingel.prototype.aktiv = function () { return !!this.k; };
// Zustand aus Home Assistant. Der erste nach dem Verbinden ist nur der Ausgangswert
Klingel.prototype.zustand = function (id, wert) {
  var c = this.o.konf(), vor = this.war[id]; this.war[id] = wert;
  if (id === c.sensor && vor === undefined) this.o.log('[klingel] Sensor meldet', wert || 'nichts');
  if (c.an && id === c.sensor && wert === 'on' && vor !== undefined && vor !== 'on') this.klingelt(false);
};
Klingel.prototype.vergiss = function () { this.war = {}; };
// probe: ohne Sprechanlage, mit Testbild; Sprechen und Oeffnen werden nur gespielt. 'ton': nur 12 s Probeton, ohne Bild und Tasten. false = geht gerade nicht
Klingel.prototype.klingelt = function (probe) {
  var self = this, k = this.k; if (!this.o.darf()) { this.o.log('[klingel] klingelt, der LG ist aus'); return false; }
  if (k && k.probe && !probe) { this.ende('es klingelt wirklich'); k = null; }
  if (k) { if (k.phase === 'klingelt') this.frist(this.Z.hinweis); return !probe; }
  k = this.k = { token: crypto.randomBytes(12).toString('hex'), phase: 'klingelt', probe: probe, seite: null, satz: null, saetze: [], spielt: null, strom: null, text: '', los: Date.now() };
  this.o.log('[klingel]', probe === 'ton' ? 'Testton' : probe ? 'Probe' : 'es klingelt'); this.o.vorher(); this.frist(this.Z.hinweis);
  k.tDa = setTimeout(function () { self.kaputt('keine Meldung'); }, this.Z.da);
  this.o.luna(LAUNCH, { id: APP, params: { klingel: true, token: k.token, port: this.o.port, ton: this.o.farbe(), titel: probe === 'ton' ? TX('Testton') : TX('Es klingelt'), knopf: TX('T\u00fcr \u00f6ffnen') } }, function (m) { if (!m.returnValue && self.k === k) self.kaputt(m.errorText || 'Start'); });
  return true;
};
Klingel.prototype.kaputt = function (warum) { var k = this.k; if (!k || k.seite) return; this.o.log('[klingel] Ansicht geht nicht auf:', warum); this.o.hinweis(TX('Es klingelt')); this.ende('ohne Ansicht'); };
Klingel.prototype.frist = function (ms) { var self = this, k = this.k; clearTimeout(k.tEnde); k.bis = Date.now() + ms; k.tEnde = setTimeout(function () { self.ablauf(k); }, ms); };
// Zeit um: einen angefangenen Satz noch zu Ende bringen
Klingel.prototype.ablauf = function (k) { var self = this; if (this.k !== k) return; if ((k.satz || k.spielt || k.saetze.length) && Date.now() < k.bis + this.Z.laenger) { k.tEnde = setTimeout(function () { self.ablauf(k); }, 500); return; } this.ende('Zeit um'); };
Klingel.prototype.ende = function (warum) {
  var k = this.k; if (!k) return; this.k = null; this.fenster(); [k.tEnde, k.tDa, k.tBild, k.tText, k.tSpiel, k.tTv, k.tSatz].forEach(clearTimeout); clearInterval(k.tProbe);
  if (k.strom) k.strom.zu(); if (k.spielt && !k.probe) this.o.ruf('abb_welcome.talk_stop', { talkback_session_id: k.token });
  if (k.seite) { this.schick(k, 'Z', Buffer.from('{"zu":true}')); k.seite.end(); } else this.o.luna(LAUNCH, { id: APP, params: { zu: true } }, function () {});
  this.o.log('[klingel] geschlossen:', warum);
  var ton = k.tonAus && k.tonAus(); if (!k.weiter || /^(LG aus|Taste)/.test(warum)) return; // wer selbst woanders hin geht, dessen Film bleibt stehen
  // Erst den Tonausgang zurueck, sonst fehlt der Anfang des Films. Hoechstens 3 s warten
  if (ton && ton.then) Promise.race([ton, new Promise(function (r) { setTimeout(r, 3000); })]).then(k.weiter, k.weiter); else k.weiter();
};

// ---- Ansicht: eine Verbindung, darin Bloecke aus Art (1 Zeichen), Laenge (4 Byte BE) und Daten. Z = Stand (JSON), B = Bild (Annex B), T = Ton (PCMA 8 kHz)
Klingel.prototype.schick = function (k, art, d) { var h = Buffer.alloc(5); h.write(art, 0, 'latin1'); h.writeUInt32BE(d.length, 1); k.seite.write(Buffer.concat([h, d])); };
Klingel.prototype.seite = function (token, res) {
  var self = this, k = this.k; if (!k || token !== k.token || k.seite) return false;
  k.seite = res; clearTimeout(k.tDa); this.fenster(); this.o.log('[klingel] offen nach ' + (Date.now() - k.los) + ' ms'); res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.on('close', function () { if (self.k === k) self.ende('Ansicht weg'); }); if (k.probe === 'ton') this.testton(k); this.stand(); return true;
};
Klingel.prototype.testton = function (k) { var self = this, t = probeTon(), j = 0; k.phase = 'ton'; this.frist(this.Z.ton); k.tonAus = this.o.tonAn ? this.o.tonAn() : null; k.tProbe = setInterval(function () { self.ton(k, t.slice(j, j + 320)); j = (j + 320) % t.length; }, 40); };
Klingel.prototype.stand = function () {
  var k = this.k, t; if (!k || !k.seite) return;
  var tuer = !!(k.probe ? k.probe !== 'ton' : this.o.konf().oeffner);
  t = k.text || (k.phase === 'ton' ? TX('Alle 2 Sekunden ein Zweiklang') : k.satz ? TX('Aufnahme \u2026 Loslassen sendet') : k.spielt ? TX('Wird an der T\u00fcr abgespielt \u2026') : k.phase === 'klingelt' ? TX('Siri-Taste: rangehen') : k.phase === 'verbindet' ? k.saetze.length ? TX('Verbinde, dein Satz folgt \u2026') : TX('Verbinde \u2026') : TX('Siri halten und sprechen'));
  this.schick(k, 'Z', Buffer.from(JSON.stringify({ phase: k.phase, text: t, aufnahme: !!k.satz, leise: !!(k.satz || k.spielt), knopf: tuer, fuss: tuer ? TX('TV halten: T\u00fcr \u00f6ffnen \u00b7 Zur\u00fcck schlie\u00dft') : TX('Zur\u00fcck schlie\u00dft') })));
};
Klingel.prototype.sag = function (text, dann) { var self = this, k = this.k; if (!k) return; k.text = text; this.stand(); clearTimeout(k.tText); k.tText = setTimeout(function () { if (self.k !== k) return; k.text = ''; if (dann) dann(); else self.stand(); }, this.Z.text); };
// Meldung der Seite: { token, was: zu | tuer | fehler }. false = gehoert nicht zu uns
Klingel.prototype.meldung = function (m) {
  var k = this.k; if (!k || !m || m.token !== k.token) return false;
  if (m.was === 'zu') this.ende('von Hand'); else if (m.was === 'tuer') this.oeffne(); else if (m.was === 'fehler' || m.was === 'info') this.o.log('[klingel] Ansicht:', String(m.text || '').slice(0, 200)); return true;
};
Klingel.prototype.onKey = function (t) { if (this.k && CLOSING.indexOf(t) >= 0) this.ende('Taste ' + t); };

// ---- Rangehen
Klingel.prototype.annehmen = function () {
  var self = this, k = this.k, c = this.o.konf(); if (!k || k.phase !== 'klingelt') return; k.phase = 'verbindet'; this.frist(this.Z.live); this.o.log('[klingel] rangehen'); k.weiter = this.o.pause ? this.o.pause() : null; if (k.probe) k.tonAus = this.o.tonAn ? this.o.tonAn() : null; // sonst erst, wenn die Kamera auch Ton hat
  k.tBild = setTimeout(function () { self.keinBild(k, 'kein Bild nach ' + self.Z.bild / 1000 + ' s'); }, this.Z.bild);
  if (k.probe) { var l = probeBilder(), i = 0, t = probeTon(), j = 0; k.tProbe = setInterval(function () { self.bild(k, l[i], !i); i = (i + 1) % l.length; self.ton(k, t.slice(j, j + 320)); j = (j + 320) % t.length; }, 40); return; }
  k.strom = (this.o.strom || function (o) { return new rtsp.Strom(o); })({ url: c.kamera, log: this.o.log,
    info: function (s) { var p = s.video.sps[0]; self.o.log('[klingel] H.264 Profil', p ? p.slice(1, 4).toString('hex') : 'unbekannt', s.ton ? 'mit Ton' : 'ohne Ton'); if (s.ton && self.o.tonAn) k.tonAus = self.o.tonAn(); },
    bild: function (b, idr) { self.bild(k, b, idr); }, ton: function (b) { self.ton(k, b); }, ende: function (e) { self.keinBild(k, e); } });
};
Klingel.prototype.keinBild = function (k, warum) {
  var self = this; if (this.k !== k || k.aus) return; k.aus = true; clearTimeout(k.tBild); this.o.log('[klingel] Kamera:', warum);
  if (k.strom) { k.strom.zu(); k.strom = null; } k.saetze = []; if (k.spielt) { clearTimeout(k.tSpiel); k.spielt = null; }
  this.sag(k.phase === 'bild' ? TX('Gespr\u00e4ch beendet') : TX('Kein Bild von der Kamera'), function () { self.ende('Kamera'); });
};
// Beim Sprechen still
Klingel.prototype.ton = function (k, b) { if (this.k === k && k.seite && !k.satz && !k.spielt) this.schick(k, 'T', b); };
Klingel.prototype.bild = function (k, b, idr) {
  if (this.k !== k || !k.seite) return;
  if (k.phase === 'verbindet') { k.phase = 'bild'; clearTimeout(k.tBild); this.o.log('[klingel] Bild da'); this.stand(); this.spiele(); }
  // Kommt die Seite nicht nach: bis zum naechsten Schluesselbild auslassen
  var s = k.seite.socket || k.seite.connection, voll = s && (s.writableLength || s.bufferSize || 0) > STAU; if (voll) k.stau = true; else if (idr) k.stau = false; if (!k.stau) this.schick(k, 'B', b);
};

// ---- Tasten. true = gehoert der Klingel. Ein Druck von vorher geht seinen alten Weg zu Ende
Klingel.prototype.taste = function (addr, name, down) {
  var self = this, n = addr + ' ' + name, k = this.k; var steuer = this.fokuslos && STEUER[name]; if (name !== 'Siri' && name !== 'TV' && !steuer) return false;
  if (!down) { if (!this.eigen[n]) return false; delete this.eigen[n]; if (name === 'Siri') this.satzEnde(addr); else if (k) clearTimeout(k.tTv); return true; }
  // webOS 4 gibt der Ansicht nicht den Fokus: Zurueck schliesst sie von hier aus, Pfeile und OK gehen ueber die Verbindung an die Seite statt an den Film dahinter
  if (steuer) { if (!k || !k.seite) return false; this.eigen[n] = true; if (name === 'Back') this.ende('von Hand'); else this.schick(k, 'K', Buffer.from([steuer])); return true; }
  if (!k || k.probe === 'ton') return false; this.eigen[n] = true; if (k.aus) return true;
  if (name === 'TV') { clearTimeout(k.tTv); k.tTv = setTimeout(function () { if (self.k === k) self.oeffne(); }, this.Z.oeffnen); return true; }
  this.annehmen(); if (k.satz) return true;
  k.satz = { addr: addr, t: Date.now(), pcm: [], n: 0 }; k.tSatz = setTimeout(function () { self.satzEnde(addr); }, this.Z.satz); this.stand(); return true;
};
Klingel.prototype.audio = function (addr, b) {
  var k = this.k; if (!this.eigen[addr + ' Siri']) return false; if (!k || !k.satz || k.satz.addr !== addr) return true;
  var o = sprache.zerlege(b), d = o && (o.speex ? 'speex' : 'opus'); if (!o) return true;
  try { if (!this.deks[d]) this.deks[d] = this.o.dekoder(o.speex); k.satz.pcm.push(Buffer.from(this.deks[d].decode(o.daten))); k.satz.n++; } catch (e) { if (!k.fehler) { k.fehler = true; this.o.log('[klingel] Dekoder:', e.message); } }
  return true;
};
Klingel.prototype.satzEnde = function (addr) {
  var k = this.k, s = k && k.satz; if (!s || s.addr !== addr) return; k.satz = null; clearTimeout(k.tSatz);
  if (Date.now() - s.t >= this.Z.halten && !k.aus) { if (s.n) { k.saetze.push(halbiere(Buffer.concat(s.pcm))); this.o.log('[klingel] Satz mit', s.n, 'Paketen'); } else this.sag(TX('Kein Ton von der Remote')); }
  this.stand(); this.spiele();
};
// Naechsten Satz in Echtzeit an die Tuer geben
Klingel.prototype.spiele = function () {
  var self = this, k = this.k; if (!k || k.phase !== 'bild' || k.spielt || k.aus || !k.saetze.length) return;
  var pcm = Buffer.concat([k.saetze.shift(), Buffer.alloc(STUECK * 2)]), i = 0, n = Math.ceil(pcm.length / STUECK), los; k.spielt = { n: n }; this.stand();
  function fertig(fehler) {
    if (self.k !== k || !k.spielt) return; k.spielt = null; if (!k.probe) self.o.ruf('abb_welcome.talk_stop', { talkback_session_id: k.token });
    if (fehler) { self.o.log('[klingel] Sprechen:', fehler); k.saetze = []; self.sag(TX('Sprechen ging nicht')); } else { self.o.log('[klingel] Satz abgespielt'); self.stand(); self.spiele(); }
  }
  function weiter() {
    if (self.k !== k || !k.spielt) return; var soll = Math.min(n, Math.floor((Date.now() - los) / STUECK_MS) + VOR);
    for (; i < soll; i++) if (!k.probe && !self.o.ruf('abb_welcome.talk_pcm16le', { talkback_session_id: k.token, pcm16le: pcm.slice(i * STUECK, (i + 1) * STUECK).toString('base64') })) return fertig('Verbindung getrennt');
    k.tSpiel = setTimeout(i < n ? weiter : function () { fertig(); }, i < n ? STUECK_MS / 2 : Math.max(0, los + n * STUECK_MS - Date.now()) + 200);
  }
  function start() { los = Date.now(); weiter(); }
  if (k.probe) return start();
  // Gleich nach dem ersten Bild ist der Sprechweg manchmal noch nicht bereit
  (function versuch(rest) {
    if (self.k !== k || !k.spielt) return;
    if (!self.o.ruf('abb_welcome.talk_start', { talkback_session_id: k.token }, function (ok, text) { if (self.k !== k || !k.spielt) return; if (ok) start(); else if (rest && /not ready/.test(text)) k.tSpiel = setTimeout(function () { versuch(rest - 1); }, 700); else fertig(text); })) fertig('Home Assistant ist nicht verbunden');
  })(4);
};

// ---- Tuer: nur solange die Ansicht offen ist
Klingel.prototype.oeffne = function () {
  var self = this, k = this.k, c = this.o.konf(); if (!k || !k.seite || k.tuer || k.probe === 'ton' || !k.probe && !c.oeffner) return; k.tuer = true;
  function fertig(ok, text) {
    self.o.log('[klingel] Tuer', ok ? 'geoeffnet' : 'nicht geoeffnet: ' + text); if (self.k !== k) return; k.tuer = false;
    self.sag(ok ? k.probe ? TX('Probe: T\u00fcr w\u00e4re jetzt offen') : TX('T\u00fcr ge\u00f6ffnet') : TX('T\u00fcr lie\u00df sich nicht \u00f6ffnen'), ok && k.phase === 'klingelt' ? function () { if (k.phase === 'klingelt') self.ende('Tuer geoeffnet'); else self.stand(); } : null);
  }
  clearTimeout(k.tText); k.text = TX('T\u00fcr wird ge\u00f6ffnet \u2026'); this.stand();
  if (k.probe) return void setTimeout(function () { fertig(true); }, 300);
  if (!this.o.ruf('button.press', { entity_id: c.oeffner }, fertig)) fertig(false, 'Home Assistant ist nicht verbunden');
};
module.exports = { Klingel: Klingel, dekoder: dekoder, probeBilder: probeBilder, probeTon: probeTon, halbiere: halbiere };
