'use strict';
// Tasten der Siri Remote auf den LG abbilden und ueber LGs Dienst networkinput senden.
// Protokoll des Sockets: 4 Byte Laenge (big endian) + "type:button\nname:<TASTE>\n\n".
var net = require('net'), fs = require('fs');

// Nur diese Tasten duerfen gesendet werden: der Dienst kennt auch Werks-/Servicetasten.
var ALLOWED = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'ENTER', 'BACK', 'EXIT', 'HOME', 'QMENU', 'VOLUMEUP', 'VOLUMEDOWN', 'MUTE', 'PLAY', 'PAUSE', 'POWER', 'INFO'];

// hold: gedrueckt halten, solange die Taste gedrueckt ist (sonst wie key) | key: beim Druecken | repeat: beim Halten wiederholen (ms) | short/long: Entscheidung beim Loslassen bzw. nach LONG_MS
// double: zweiter Druck binnen DOUBLE_MS nach dem Loslassen. Nur dann wartet short so lange ab, ausser beide oeffnen ein eigenes Menue
var DEFAULT_MAP = {
  Up: { key: 'UP', repeat: 130 }, Down: { key: 'DOWN', repeat: 130 }, Left: { key: 'LEFT', repeat: 130 }, Right: { key: 'RIGHT', repeat: 130 },
  Select: { key: 'ENTER', hold: true }, Mute: { key: 'MUTE' },
  VolUp: { key: 'VOLUMEUP', repeat: 130 }, VolDown: { key: 'VOLUMEDOWN', repeat: 130 },
  Back: { short: 'BACK', long: 'EXIT' }, TV: { short: 'HOME', long: 'QMENU' },
  Siri: { short: 'MENU' },         // Shortcuts; langes Halten bleibt frei
  PlayPause: { key: 'PLAYPAUSE' }, // je nach Wiedergabe PLAY oder PAUSE
  Power: { long: 'POWER' }         // nur gehalten, gegen versehentliches Ausschalten
};
var LONG_MS = 600, REPEAT_DELAY_MS = 450, REPEAT_MAX_MS = 10000, DOUBLE_MS = 300, FRUEH_MS = 250;

function frame(key) {
  var m = Buffer.from('type:button\nname:' + key + '\n\n'), l = Buffer.alloc(4);
  l.writeUInt32BE(m.length, 0);
  return Buffer.concat([l, m]);
}

function Sender(path, log) {
  var self = this; this.ready = false; this.sock = null;
  (function open() {
    var s = net.connect(path);
    s.on('connect', function () { self.ready = true; self.sock = s; log('[lg] Tasten-Socket verbunden'); });
    s.on('error', function () {});
    s.on('data', function () {});
    s.on('close', function () { if (self.ready) log('[lg] Tasten-Socket getrennt'); self.ready = false; self.sock = null; setTimeout(open, 2000); });
  })();
}
Sender.prototype.send = function (key) {
  if (ALLOWED.indexOf(key) < 0 || !this.ready) return false;
  this.sock.write(frame(key)); return true;
};

// Echtes Druecken und Loslassen: Der Socket kennt nur ganze Tastendruecke. Deshalb direkt an das Eingabegeraet, ueber das LGs Dienst
// selbst sendet ("LGE Network Input"). Nur OK (KEY_ENTER 28), nichts anderes.
var DEVICE = 'LGE Network Input', HOLD_CODES = { ENTER: 28 }, HOLD_DELAY_MS = 500, HOLD_REPEAT_MS = 50;
function findDevice(text) {
  var b = text.split(/\n\s*\n/).filter(function (x) { return x.indexOf('Name="' + DEVICE + '"') >= 0; })[0], m = b && /\bevent\d+/.exec(b);
  return m ? '/dev/input/' + m[0] : null;
}
// struct input_event: Zeit (setzt der Kernel; 8 Byte, bei einem 64-Bit-Node 16), type, code, value; danach SYN
function inputEvent(code, value, arch) {
  var z = /64$/.test(arch || process.arch) ? 16 : 8, b = Buffer.alloc(2 * (z + 8)); b.writeUInt16LE(1, z); b.writeUInt16LE(code, z + 2); b.writeInt32LE(value, z + 4); return b;
}
function Holder(log, list) { this.fd = null; this.log = log; this.list = list; this.open(); }
Holder.prototype.open = function () {
  var log = this.log;
  try {
    var d = findDevice(fs.readFileSync(this.list || '/proc/bus/input/devices', 'utf8')); if (!d) throw new Error('Eingabegeraet fehlt');
    this.fd = fs.openSync(d, 'w'); log('[lg] Halten ueber', d);
    this.set('ENTER', false); // falls ein frueherer Lauf mit gedrueckter Taste endete
  } catch (e) { if (this.fehler !== e.message) log('[lg] Halten nicht moeglich:', e.message); this.fehler = e.message; }
};
Holder.prototype.set = function (key, down) {
  if (!Object.prototype.hasOwnProperty.call(HOLD_CODES, key)) return false;
  if (this.fd === null && down) this.open(); // Das Eingabegeraet kommt erst, wenn der LG eingeschaltet wird
  if (this.fd === null) return false;
  var self = this; clearInterval(this.t); clearTimeout(this.t);
  function write(v) { try { fs.writeSync(self.fd, inputEvent(HOLD_CODES[key], v)); return true; } catch (e) { return false; } }
  var ok = write(down ? 1 : 0);
  // Wiederholung (Wert 2) wie bei der Magic Remote: Daran erkennt der LG das lange Druecken
  if (ok && down) this.t = setTimeout(function () { self.t = setInterval(function () { write(2); }, HOLD_REPEAT_MS); }, HOLD_DELAY_MS);
  return ok;
};

// Interne Aktionen, gehen nicht als Taste an den LG: Shortcuts, Favoriten, SET:<Einstellung>, APP:<id>, AKT:<Aktion>, ATV:<App auf dem Apple TV>, GLH:<Funktion von Glasshouse>
var ACTION = /^(MENU$|FAV$|SET:|APP:|AKT:|ATV:|GLH:|CEC[1-4]:)/;
// warten (Siri, wenn doppelklicken und halten etwas startet): Der zweite Druck entscheidet erst beim Loslassen, short wartet den Doppelklick ab
// Diese Menues teilen sich ein Fenster: short oeffnet sofort, double wechselt darin zum anderen. Das spart die Wartezeit
var FENSTER = /^(MENU|FAV|CEC[1-4]:ALLE)$/;
function sofort(m) { return !m.warten && FENSTER.test(m.short) && FENSTER.test(m.double) && m.short !== m.double; }
// opts: press(key, down)->bool (fuer hold), action(name), send(key)->bool, isPlaying()->bool|null, onSent(key, ok), map
// mapFor(ev) statt map: Belegung je Remote, sie gilt vom Druecken bis zum Loslassen
function Mapper(opts) { this.o = opts; this.map = opts.map || DEFAULT_MAP; this.held = {}; this.playing = false; this.tap = null; }
// halten: Wiederholung beim Halten; send() -> null, wenn sie ausfaellt
Mapper.prototype.out = function (key, addr, halten) {
  if (ACTION.test(key)) return this.o.action && this.o.action(key, addr);
  if (key === 'PLAYPAUSE') {
    var p = this.o.isPlaying ? this.o.isPlaying() : null;
    if (p === null || p === undefined) { p = this.playing; this.playing = !p; }
    key = p ? 'PAUSE' : 'PLAY';
  }
  var ok = this.o.send(key, !!halten); if (ok !== null) this.o.onSent(key, ok);
};
// Zurueckgehaltenen einfachen Druck jetzt ausfuehren (Zeit um oder andere Taste gedrueckt: Reihenfolge bleibt)
Mapper.prototype.flush = function () { var t = this.tap; if (!t) return; clearTimeout(t.t); this.tap = null; if (t.key) this.out(t.key, t.addr); };
// Wartet short von name noch auf den Doppelklick: ab jetzt ms laenger (Antippen: Der Finger liegt schon zum zweiten Mal auf, gezaehlt wird erst das Abheben)
Mapper.prototype.warte = function (name, addr, ms) { var t = this.tap, self = this; if (!t || t.name !== name || t.addr !== addr) return; clearTimeout(t.t); t.t = setTimeout(function () { self.flush(); }, ms); };
Mapper.prototype.release = function (name) { var h = this.held[name]; if (h) { clearTimeout(h.t); clearInterval(h.i); delete this.held[name]; if (h.press) { h.press = false; this.o.press(h.key, false); } } return h; };
Mapper.prototype.button = function (ev) {
  var self = this, m;
  if (!ev.down) {
    var h = this.release(ev.name); m = h && h.m; if (h && h.v) { clearTimeout(h.v); if (ev.lost) this.o.frueh(m.short, h.addr, false); }
    if (!h || h.fired || ev.lost || Date.now() - h.at >= LONG_MS) return; // Verbindungsabbruch loest nichts aus
    if (h.dbl) { var k = m.double || m.short; return k && this.out(k, h.addr); }
    if (m.double || m.warten) { this.flush(); var s = sofort(m); if (s) this.out(m.short, h.addr); this.tap = { name: ev.name, key: s ? null : m.short, addr: h.addr, t: setTimeout(function () { self.flush(); }, DOUBLE_MS) }; }
    else if (m.short) this.out(m.short, h.addr);
    return;
  }
  this.release(ev.name);
  var tap = this.tap, dbl = tap && tap.name === ev.name && tap.addr === ev.address;
  if (dbl) { clearTimeout(tap.t); this.tap = null; } else this.flush();
  m = (this.o.mapFor ? this.o.mapFor(ev) : this.map)[ev.name]; if (!m) return;
  var st = this.held[ev.name] = { fired: false, at: Date.now(), m: m, addr: ev.address };
  if (dbl && m.warten) { st.dbl = true; return; }
  if (dbl && m.double) { st.fired = true; return this.out(m.double, ev.address); }
  if (m.hold && this.o.press && this.o.press(m.key, true)) {
    st.key = m.key; st.press = true; this.o.onSent(m.key, true);
    st.t = setTimeout(function () { if (st.press) { st.press = false; self.o.press(st.key, false); } }, REPEAT_MAX_MS);
    return;
  }
  if (m.key) this.out(m.key, ev.address);
  // Das Menue schon beim Druecken unsichtbar vorbereiten, das Loslassen zeigt es nur noch. Wer haelt (Siri: Sprache), bekommt es nicht zu sehen
  if (this.o.frueh && !dbl && sofort(m)) { this.o.frueh(m.short, ev.address, true); st.v = setTimeout(function () { st.v = null; self.o.frueh(m.short, ev.address, false); }, FRUEH_MS); }
  if (m.long) st.t = setTimeout(function () { st.fired = true; self.out(m.long, ev.address); }, LONG_MS);
  else if (m.repeat) st.t = setTimeout(function () {
    st.i = setInterval(function () { self.out(m.key, undefined, true); }, m.repeat);
    st.t = setTimeout(function () { clearInterval(st.i); }, REPEAT_MAX_MS);
  }, REPEAT_DELAY_MS);
};

module.exports = { Holder: Holder, findDevice: findDevice, inputEvent: inputEvent, Sender: Sender, Mapper: Mapper, DEFAULT_MAP: DEFAULT_MAP, ALLOWED: ALLOWED, frame: frame };
