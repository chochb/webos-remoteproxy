'use strict';
// Tasten per HDMI-CEC an den Apple TV senden (LG-Dienst eim, SIMPLINK muss an sein).
// Jeder Aufruf ergibt auf dem Bus "Pressed" + "Released" (ca. 150 ms). Echtes Halten (nur OK) macht das Hilfsprogramm cechalten.
var fs = require('fs'), spawn = require('child_process').spawn;
var URL = 'luna://com.webos.service.eim/cec/sendKeyEvent';

// Tastencodes aus der Tabelle in /usr/sbin/eim. Nur diese duerfen gesendet werden.
// Lautstaerke fehlt absichtlich: eim schickt sie an ein Audiosystem (Adresse 5) und blockiert den Bus mit Wiederholungen.
var CODES = {
  UP: 0x01000013, DOWN: 0x01000015, LEFT: 0x01000012, RIGHT: 0x01000014, ENTER: 0x01000004,
  BACK: 0x01200003, HOME: 0x01202001, PLAY: 0x01000080, PAUSE: 0x01000085
};
var MAP = {
  Up: { key: 'UP', repeat: 200 }, Down: { key: 'DOWN', repeat: 200 }, Left: { key: 'LEFT', repeat: 200 }, Right: { key: 'RIGHT', repeat: 200 },
  Select: { key: 'ENTER', hold: true }, Back: { short: 'BACK', long: 'HOME' }, TV: { key: 'HOME' },
  PlayPause: { key: 'PLAYPAUSE' }
};
// Ein/Aus bleibt beim LG: Per CEC (0x01202000) schlaeft der Apple TV nicht sofort ein. Der LG nimmt ihn ueber
// simplinkAutoPowerOn mit.
var MAX_WAIT = 2; // mehr wartende Tasten verwerfen, sonst laeuft die Auswahl nach dem Loslassen weiter

function Sender(luna, log, helper) { this.helper = helper; this.pressed = false; this.luna = luna; this.log = log; this.queue = []; this.busy = false; }
Sender.prototype.send = function (key) {
  if (!Object.prototype.hasOwnProperty.call(CODES, key) || this.queue.length >= MAX_WAIT) return false;
  this.queue.push(key); this.next(); return true;
};
// OK druecken/loslassen, in derselben Reihe wie die uebrigen Tasten. false: nicht moeglich, dann send() nehmen
// adr (auch bei tap): CEC-Adresse, die cechalten zuerst fragt, 0 = keine
function zuerst(adr) { return adr ? ' ' + adr.toString(16) : ''; }
Sender.prototype.press = function (key, down, port, adr) {
  if (key !== 'ENTER') return false;
  if (down) { if (!port || !this.helper || !this.helper.ready || this.queue.length >= MAX_WAIT) return false; this.pressed = true; this.queue.push({ cmd: 'p ' + port + zuerst(adr) }); }
  else { if (!this.pressed) return false; this.pressed = false; this.queue.push({ cmd: 'r' }); }
  this.next(); return true;
};
// CEC-Funktion (Code aus cecmenue.js) an das Geraet am Anschluss, nur ueber cechalten. cb(Fehler oder null)
Sender.prototype.tap = function (code, port, cb, adr) {
  if (!this.helper || !this.helper.ready || this.queue.length >= MAX_WAIT) return false;
  this.queue.push({ cmd: 't ' + port + ' ' + code.toString(16) + zuerst(adr), cb: cb }); this.next(); return true;
};
Sender.prototype.next = function () {
  var self = this; if (this.busy || !this.queue.length) return;
  var key = this.queue.shift(); this.busy = true;
  if (key.cmd) return this.helper.run(key.cmd, function (err) {
    self.busy = false;
    if (key.cb) key.cb(err || null);
    else if (err) { self.log('[atv] Halten:', err); if (key.cmd !== 'r') self.queue.unshift('ENTER'); } // dann als einfacher Druck
    self.next();
  });
  this.luna(URL, { key: CODES[key] }, function (m) {
    if (!m.returnValue) self.log('[atv]', key, 'Fehler:', m.errorText);
    self.busy = false; self.next();
  });
};

var path4 = require('path').join(__dirname, '../webos4');
// Hilfsprogramm cechalten: eine Zeile hin, eine Antwort zurueck
function Helper(bin, log) {
  var self = this; this.ready = false; this.cb = null; this.buf = '';
  if (!fs.existsSync(bin)) { log('[atv] Halten nicht moeglich: cechalten fehlt'); return; }
  // webOS 4: keine CEC-Schnittstelle, das Programm endete sonst alle 10 s
  if (fs.existsSync(path4) && !fs.existsSync(process.env.CEC0 || '/dev/cec0')) { log('[atv] ohne /dev/cec0, HDMI-CEC geht hier nicht'); return; }
  (function start() {
    var p = self.p = spawn(bin, [], { stdio: ['pipe', 'pipe', 'ignore'] }), over = false; self.ready = true; self.buf = '';
    function end(why) { if (over) return; over = true; self.ready = false; log('[atv] cechalten beendet', why); self.done('beendet'); setTimeout(start, 10000); }
    p.stdin.on('error', function () {}); p.on('error', function (e) { end(e.message); }); p.on('exit', function (c) { end(c); });
    p.stdout.on('data', function (d) { var i; self.buf += d; while ((i = self.buf.indexOf('\n')) >= 0) { var l = self.buf.slice(0, i); self.buf = self.buf.slice(i + 1); self.done(l === 'ok' ? null : l); } });
  })();
}
Helper.prototype.done = function (err) { var cb = this.cb; this.cb = null; clearTimeout(this.t); if (cb) cb(err); };
Helper.prototype.run = function (cmd, cb) {
  var self = this; if (!this.ready) return cb('nicht bereit');
  this.cb = cb; this.t = setTimeout(function () { self.p.kill(); }, 5000); this.p.stdin.write(cmd + '\n');
};

// Ziel je Taste beim Druecken festlegen; Loslassen geht immer an dasselbe Ziel.
// o.eigen (optional): Eigen, uebernimmt am HDMI-Geraet Play/Pause mit eigener Belegung. o.geraet (optional): cecmenue.Geraet, eigene Belegung je Anschluss, geht vor
// o: lg, atv (Mapper), active() -> Apple-TV-Eingang im Vordergrund und kein LG-Menue offen, ton() (optional) -> Lauter und Leiser gehen an den Apple TV
function Router(o) { this.o = o; this.at = {}; }
Router.prototype.button = function (ev) {
  var t = this.at[ev.name];
  if (ev.down) {
    if (t) t.release(ev.name);
    var e = this.o.eigen, g = this.o.geraet, dort = /^Vol/.test(ev.name) ? this.o.ton && this.o.ton() : MAP[ev.name] && this.o.active();
    t = this.at[ev.name] = g && g.gilt(ev) ? g : !dort ? this.o.lg : e && e.gilt(ev) ? e : this.o.atv;
    [e, g].forEach(function (x) { if (x && x !== t) x.m.flush(); }); // wartender einfacher Druck zuerst
  }
  else delete this.at[ev.name];
  (t || this.o.lg).button(ev);
};
// Play/Pause lang und doppelt mit eigener Belegung, waehrend der Apple TV (oder ein anderes HDMI-Geraet) im Bild ist. Alles andere behaelt dort
// seine Bedeutung: TV doppelt und lang, Zurueck lang loesen am Apple TV selbst etwas aus. Ohne Belegung bekommt er auch Play/Pause unveraendert.
// o: lg (Mapper, fuehrt die Aktion aus), atv, belegung(ev) -> Tasten dieser Remote
var KURZ = 'DORT_KURZ', LANG = 'DORT_LANG', NAME = 'PlayPause';
function Eigen(o) {
  var self = this; this.o = o; this.haelt = false;
  function dort(down) { o.atv.button({ name: NAME, down: down }); }
  this.los = function () { if (self.haelt) { self.haelt = false; dort(false); } };
  this.m = new (require('./lgkeys').Mapper)({ mapFor: function (ev) { var b = o.belegung(ev)[NAME]; return { PlayPause: { short: KURZ, long: b.long || LANG, double: b.double } }; } });
  this.m.out = function (key, addr) {
    if (key === KURZ) { dort(true); dort(false); }
    else if (key === LANG) { self.haelt = true; dort(true); } // nur doppelt ist belegt: langer Druck bleibt beim Apple TV
    else o.lg.out(key, addr);
  };
}
Eigen.prototype.gilt = function (ev) { var b = ev.name === NAME && this.o.belegung(ev)[NAME]; return !!b && !!(b.long || b.double); };
Eigen.prototype.button = function (ev) { this.m.button(ev); if (!ev.down) this.los(); };
Eigen.prototype.release = function (name) { this.m.release(name); this.los(); };
// Nur true, wenn ausser dem Eingang kein bedienbares Fenster offen ist
var PASSIVE = ['SPINNER', 'VOLUME', 'TOAST'].map(function (t) { return '_WEBOS_WINDOW_TYPE_' + t; });
function onlyApp(windows, appId) {
  var w = (windows || []).filter(function (x) { return PASSIVE.indexOf(x.windowType) < 0; });
  return w.length === 1 && w[0].appId === appId;
}

// App-Umschalter des Apple TV: zweimal TV oeffnet ihn, OK, Zurueck oder TV beenden ihn. Er meldet das nicht, wir folgern es
// aus den gesendeten Tasten. Apple blaettert dort in Wischrichtung der Karten, also links/rechts umgekehrt zu den Pfeiltasten.
var DOUBLE_MS = 500, IDLE_MS = 60000, SWAP = { Left: 'Right', Right: 'Left' };
function Switcher(log) { this.log = log; this.open = false; this.home = 0; this.last = 0; this.held = {}; }
Switcher.prototype.set = function (on) { if (on !== this.open) this.log('[atv] App-Umschalter', on ? 'offen' : 'zu'); this.open = on; };
// key: an den Apple TV gesendete Taste
Switcher.prototype.key = function (key) {
  var now = Date.now();
  if (key === 'HOME') { var dbl = !this.open && now - this.home < DOUBLE_MS; this.home = now; this.set(dbl); }
  else { this.home = 0; if (key === 'ENTER' || key === 'BACK') this.set(false); }
  this.last = now;
};
// Wisch-Ereignis, gegebenenfalls gedreht; Loslassen immer so wie das Druecken. active: Apple TV wird gesteuert, src: welche Remote
Switcher.prototype.swipe = function (ev, active, src) {
  var n = ev.name, k = (src || '') + n;
  if (ev.down) {
    if (this.open && (!active || Date.now() - this.last > IDLE_MS)) this.set(false);
    this.held[k] = this.open && SWAP[n] || n;
  }
  return { name: this.held[k] || n, down: ev.down };
};

// luna-send-Ausgabe in JSON-Objekte zerlegen; manche Dienste antworten mehrzeilig
function splitJson(s) {
  var items = [], depth = 0, start = -1, str = false, esc = false;
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"' && depth) str = true;
    else if (c === '{') { if (!depth++) start = i; }
    else if (c === '}' && depth && !--depth) { items.push(s.slice(start, i + 1)); start = -1; }
  }
  return { items: items, rest: start < 0 ? '' : s.slice(start) };
}
module.exports = { Helper: Helper, Switcher: Switcher, onlyApp: onlyApp, splitJson: splitJson, Sender: Sender, Router: Router, Eigen: Eigen, MAP: MAP, CODES: CODES };
