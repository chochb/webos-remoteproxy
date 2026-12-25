'use strict';
// Dauerhafte Companion-Verbindung zum Apple TV fuer den Daemon. Steht sie nicht, liefert key() beim Druecken false:
// Der Aufrufer nimmt dann CEC. Loslassen geht immer denselben Weg wie das Druecken.
// Verbunden wird nur, solange want(true) gilt (Apple TV im Bild), damit der Apple TV nicht im Standby gestoert wird.
var companion = require('./companion'), mdns = require('./mdns'), rti = require('./rti'), os = require('os');
var H = companion.HidCommand, A = companion.TouchAction;

// Nur diese Tasten: kein Ein/Aus, kein Siri. Stumm sendet ein iPhone als 18 (PageUp; atvr4samsung, docs/lld.md). Lautstaerke und Stumm nur mit atvTon
var KEYS = { UP: H.Up, DOWN: H.Down, LEFT: H.Left, RIGHT: H.Right, ENTER: H.Select, BACK: H.Menu, HOME: H.Home, PLAY: H.PlayPause, PAUSE: H.PlayPause,
  VOLUMEUP: H.VolumeUp, VOLUMEDOWN: H.VolumeDown, MUTE: H.PageUp };
var ANSWER_MS = 1500;      // keine Antwort: Verbindung gilt als tot
var RETRY = [1000, 2000, 5000, 15000, 60000];
var KABEL_MS = 1500;       // so lange darf der Verbindungsaufbau uebers Kabel dauern, sonst der gewohnte Weg
var TEXT_MS = 1000;        // Fragen nach dem Textfeld
var LINGER_MS = 30000;     // nach want(false) noch offen halten (kurz im LG-Menue)

// Haengt der TV an Kabel und WLAN zugleich, schickt er alles an 10.x/192.168.x uebers WLAN (C5, 23.12.2026: im Mittel 71 ms, bis 490 ms; uebers Kabel 0,4 ms).
// Dann stocken Wische am Apple TV. Nur eine Link-Local-Adresse mit Namen des Anschlusses legt den Weg fest, ohne am TV etwas umzustellen.
// Liefert den Namen des Kabelanschlusses, wenn daneben noch ein anderes Netz besteht, sonst ''
function kabelNetz() {
  var n = os.networkInterfaces(), ip4 = Object.keys(n).filter(function (k) { return n[k].some(function (a) { return !a.internal && (a.family === 'IPv4' || a.family === 4); }); });
  return ip4.length > 1 && ip4.filter(function (k) { return /^eth\d/.test(k) && n[k].some(function (a) { return /^fe80:/i.test(a.address); }); })[0] || '';
}

// o: creds, log, bereit(link) nach jedem Verbinden, browse (Test), answer, retry, linger
function Link(o) {
  this.creds = o.creds; this.log = o.log || function () {}; this.bereit = o.bereit || function () {}; this.browse = o.browse || mdns.browse;
  this.answer = o.answer || ANSWER_MS; this.retry = o.retry || RETRY; this.linger = o.linger === undefined ? LINGER_MS : o.linger;
  this.host = o.wo && o.wo.host || o.creds.host; this.port = o.wo && o.wo.port || o.creds.port; this.ort = o.ort; // wo: zuletzt gefunden, ort(wo) meldet Aenderungen
  this.lokal = o.wo && o.wo.lokal || ''; this.kabel = o.kabel || kabelNetz; this.kabelNein = false; this.kabelSuche = false; // lokal: Link-Local-Adresse des Apple TV
  this.medien = null; // was der Apple TV zur Wiedergabe anbietet (_mcF): 1 Play, 2 Pause; null = noch nichts gemeldet
  this.wanted = false; this.ready = false; this.conn = null; this.fails = 0; this.held = {}; this.t = null; this.lt = null;
}
// sofort: ohne Nachlauf trennen
Link.prototype.want = function (on, sofort) {
  var self = this; on = !!on; clearTimeout(this.lt);
  if (on) { if (!this.wanted) { this.wanted = true; this.fails = 0; this.gesucht = this.kabelNein = this.kabelSuche = false; clearTimeout(this.t); this.open(); } return; }
  if (this.wanted) this.lt = setTimeout(function () { self.wanted = false; clearTimeout(self.t); self.shut(); }, sofort ? 0 : this.linger);
};
Link.prototype.open = function () {
  if (this.conn || !this.wanted) return;
  var self = this, k = this.kabelNein ? '' : this.kabel();
  // Adresse fuers Kabel noch unbekannt: einmal je Einschalten kurz suchen, danach steht sie in der Datei
  if (k && !this.lokal && !this.kabelSuche) { this.kabelSuche = true; return this.find(true).then(function () { self.open(); }); }
  k = k && this.lokal ? k : '';
  var c = this.conn = new companion.Connection(k ? this.lokal + '%' + k : this.host, this.port), start = Date.now(); c.kabel = k;
  if (k) c.kt = setTimeout(function () { self.drop(c, 'Kabel antwortet nicht'); }, KABEL_MS);
  c.on('error', function (e) { self.drop(c, e.message); });
  c.on('close', function () { self.drop(c, 'getrennt'); });
  c.on('event', function (n, d) { if (n === '_iMC' && self.conn === c && d && typeof d._mcF === 'number') self.medien = d._mcF; });
  var guard = setTimeout(function () { self.drop(c, 'Zeit ueberschritten'); }, 10000);
  c.connect().then(function () { clearTimeout(c.kt); c.sock.setKeepAlive(true, 15000); return companion.pairVerify(c, self.creds); })
    .then(function () { c.t0 = process.hrtime(); return companion.startSession(c, self.creds); })
    .then(function (s) {
      clearTimeout(guard); if (self.conn !== c) return;
      c.session = s; self.ready = true; self.fails = 0; self.gesucht = false; self.log('[companion] verbunden nach', Date.now() - start, 'ms' + (k ? ' uebers Kabel' : ''));
      // Neuere tvOS beantworten die App-Liste erst nach dieser Anmeldung (pyatv #2868). Tasten gehen schon vorher
      return c.request('TVRCSessionStart', { ProtocolVersionKey: '1.2' }, 2000).catch(function (e) { self.log('[companion] TVRCSessionStart:', e.message); }).then(function () { if (self.conn !== c) return; c.event('_interest', { _regEvents: ['_iMC'] }); self.bereit(self); });
    }).catch(function (e) { clearTimeout(guard); self.drop(c, e.message); });
};
Link.prototype.drop = function (c, why) {
  if (this.conn !== c) return;
  var war = this.ready; this.conn = null; this.ready = false; this.held = {}; this.medien = null; clearTimeout(c.kt);
  if (c.sock) c.sock.destroy();
  if (!this.wanted) return;
  // Uebers Kabel gar nicht erst zustande gekommen: sofort der gewohnte Weg. Bei ECONNREFUSED ist er da, nur der Port ist neu
  if (c.kabel && !war && !/ECONNREFUSED/.test(why)) { this.kabelNein = true; this.lokal = ''; this.log('[companion]', why + ', weiter ohne Kabel'); return this.open(); }
  var self = this, ms = this.retry[Math.min(this.fails++, this.retry.length - 1)];
  if (/ECONNREFUSED/.test(why) && !this.gesucht) { ms = 0; this.gesucht = true; } // vermutlich neuer Port: gleich suchen
  this.log('[companion]', why + ', neuer Versuch in', ms, 'ms');
  this.t = setTimeout(function () { if (self.fails < 2 && !/ECONNREFUSED/.test(why)) return self.open(); self.find().then(function () { self.open(); }); }, ms);
};
// Der Port kann sich nach einem Neustart des Apple TV aendern: ueber den Namen neu suchen
// kabel: es fehlt nur die Adresse fuers Kabel
Link.prototype.find = function (kabel) {
  var self = this;
  function meiner(l) { return l.filter(function (x) { return x.name === self.creds.device_name && x.port && x.addresses.length && /AppleTV/i.test(x.txt.rpMd || ''); })[0]; }
  function lokal(d) { return d && (d.v6 || []).filter(function (a) { return /^fe80:/i.test(a); })[0] || ''; }
  return Promise.resolve().then(function () { return self.browse('_companion-link._tcp.local', kabel ? 1000 : 2000, function (l) { var d = meiner(l); return !!d && (!self.kabel() || !!lokal(d)); }); }).then(function (l) {
    var d = meiner(l); if (!d) return self.log('[companion] Suche: Apple TV nicht gefunden');
    var v = lokal(d) || self.lokal, gleich = d.addresses.indexOf(self.host) >= 0 && d.port === self.port;
    if (gleich && v === self.lokal) return;
    if (!gleich) { self.host = d.addresses[0]; self.port = d.port; self.log('[companion] Apple TV jetzt auf Port', d.port); }
    var w = { host: self.host, port: self.port }; if (v) { self.lokal = w.lokal = v; } if (self.ort) self.ort(w);
  }).catch(function (e) { self.log('[companion] Suche:', e.message); });
};
Link.prototype.shut = function () {
  var c = this.conn, self = this; if (!c) return;
  if (this.ready) Object.keys(this.held).forEach(function (k) { self.hid(k, false); });
  this.conn = null; this.ready = false; this.held = {}; this.medien = null;
  var end = function () { c.close(); };
  if (c.session) companion.stopSession(c, c.session).then(end, end); else end();
  this.log('[companion] getrennt, Apple TV nicht im Bild');
};
Link.prototype.hid = function (key, down) {
  var self = this, c = this.conn;
  c.request('_hidC', { _hBtS: down ? 1 : 2, _hidC: KEYS[key] }, this.answer).catch(function (e) { self.drop(c, key + ': ' + e.message); });
};
// true: Taste ist (oder war) auf diesem Weg unterwegs
Link.prototype.key = function (key, down) {
  if (!Object.prototype.hasOwnProperty.call(KEYS, key)) return false;
  if (down) { if (!this.ready) return false; this.held[key] = true; this.hid(key, true); return true; }
  if (!this.held[key]) return false;
  delete this.held[key]; this.hid(key, false); return true;
};
// Echte Finger-Bewegung. x, y: 0..1000 (y nach unten), phase: 'down' | 'move' | 'up', zeit: wann (wie Date.now()), sonst jetzt
Link.prototype.touch = function (x, y, phase, zeit) {
  if (!this.ready) return false;
  var d = process.hrtime(this.conn.t0), lim = function (v) { return Math.max(0, Math.min(1000, Math.round(v))); };
  var ns = Math.max(0, Math.round(d[0] * 1e9 + d[1] - (zeit ? Math.max(0, Date.now() - zeit) * 1e6 : 0)));
  ns = this.conn.ns = Math.max(ns, (this.conn.ns || 0) + 1000); // beide Uhren runden verschieden: nie rueckwaerts
  this.conn.event('_hidT', { _ns: ns, _tFg: 1, _cx: lim(x), _cy: lim(y), _tPh: { down: A.Press, move: A.Move, up: A.Release }[phase] });
  return true;
};
// Laeuft gerade etwas? Bietet der Apple TV nur Pause an, laeuft es, nur Play, steht es. null = unklar
Link.prototype.spielt = function () { var f = this.medien & 3; return f === 2 ? true : f === 1 ? false : null; };
// Gezielt weiter oder anhalten, anders als die Taste Play/Pause, die nur umschaltet
Link.prototype.spiele = function (an) {
  if (!this.ready) return Promise.reject(new Error('nicht verbunden')); var M = companion.MediaControlCommand;
  return this.conn.request('_mcc', { _mcc: an ? M.Play : M.Pause }, this.answer).then(function (r) { if (r._ec) throw new Error('Apple TV meldet Fehler ' + r._ec); });
};
// Nicht auf den naechsten Versuch warten
Link.prototype.sofort = function () { if (this.wanted && !this.conn) { clearTimeout(this.t); this.open(); } };
// Startbare Apps als { Kennung: Name } und eine davon starten
Link.prototype.apps = function () {
  if (!this.ready) return Promise.reject(new Error('nicht verbunden'));
  return this.conn.request('FetchLaunchableApplicationsEvent', {}).then(function (r) { return r._c; });
};
Link.prototype.starte = function (id) {
  if (!this.ready) return Promise.reject(new Error('nicht verbunden'));
  // Ein Fehlschlag kommt auch ohne _em, nur mit Fehlernummer
  return this.conn.request('_launchApp', { _bundleID: id }).then(function (r) { if (r._ec || r._eu) throw new Error('Apple TV meldet Fehler ' + (r._eu && r._eu._ec || r._ec)); });
};
// Ist am Apple TV ein Textfeld offen? -> { sitzung, davor } oder null. Jedes Mal frisch gefragt, dauerhaft angemeldet sind wir dafuer nicht
Link.prototype.textfeld = function () {
  var c = this.conn; if (!this.ready) return Promise.resolve(null);
  function stop() { return c.request('_tiStop', {}, TEXT_MS).catch(function () {}); } // ohne laufende Anmeldung meldet er einen Fehler, der stoert nicht
  return stop().then(function () { return c.request('_tiStart', {}, TEXT_MS); }).then(function (r) { var f = rti.sitzung(r._c && r._c._tiD); if (!f) stop(); return f; });
};
// Text an der Schreibmarke einfuegen. Weder Text noch Inhalt des Feldes kommen ins Protokoll
Link.prototype.schreibe = function (text) {
  var self = this, c = this.conn;
  return this.textfeld().then(function (f) {
    if (!f || self.conn !== c) throw new Error('kein Textfeld offen');
    c.event('_tiC', { _tiV: 1, _tiD: rti.eingabe(f.sitzung, (f.davor && !/\s$/.test(f.davor) ? ' ' : '') + text) });
    setTimeout(function () { if (self.conn === c) c.request('_tiStop', {}, TEXT_MS).catch(function () {}); }, 1000);
  });
};
module.exports = { Link: Link, KEYS: KEYS, kabelNetz: kabelNetz };
