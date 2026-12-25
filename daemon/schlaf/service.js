'use strict';
// Verzoegert den Tiefschlaf, bis die Siri Remote ihre eigene Suche (~20 s) beendet hat (docs/notizen.md, 22.12.2026).
// Nutzt LGs eigenen Weg fuer Dienste, die nach dem Ausschalten noch arbeiten (Aufnahme, HomeKit): Beim Ausschalten fragt
// tvpowerd "ActiveStandbyRequest". ack:true = bitte in "Active Standby" bleiben (Bild, Ton und Geraete sind aus).
// HomeKit verlangt nach 5 s erneut das Ausschalten, dann fragt tvpowerd noch einmal. Ist die Zeit um, schaltet dieser
// Dienst selbst mit powerOff endgueltig aus. Faellt er aus, beendet LGs Zeitlimit (4 h) Active Standby.
// Option "Nachts einschaltbar" (nacht.js): In LGs taeglicher Always-on-Pause (Vorgabe 1 bis 6 Uhr) ebenfalls ack:true, dann bleibt der LG
// in Active Standby. Die Pause steht in NACHT als "von bis" in Minuten; fehlt die Datei, bleibt alles wie von LG vorgesehen.
// SuspendRequest nie ablehnen: Der TV startete danach neu.
// Ziel ist die Zeit in HALTEN (ms seit 1970, schreibt woble.js). Fehlt sie oder ist sie vorbei, wird nichts verzoegert.
var fs = require('fs');
var HALTEN = '/tmp/siriremote-halten', NACHT = '/tmp/siriremote-nacht', LOG = '/home/root/siriremote/daemon/schlaf.log', MAX = 200000, WARTE = 600;
var N = 'siriremote.proxy.service', T = 'luna://com.webos.service.tvpower/power/';

// text: Inhalt von NACHT, d: Uhrzeit. Eine Minute frueher, weil LG selbst 60 s vor der Zeit umschaltet
function inPause(text, d) {
  var m = /^(\d{1,4}) (\d{1,4})\s*$/.exec(text || ''); if (!m || +m[1] >= 1440 || +m[2] >= 1440) return false;
  var lang = (+m[2] - +m[1] + 1440) % 1440 || 1440; // gleich: LG pausiert dann immer
  return (d.getHours() * 60 + d.getMinutes() - +m[1] + 1 + 1440) % 1440 < Math.min(lang + 1, 1440);
}

// o: nacht() -> bool, rest() -> ms, antwort(zeitstempel, ack), aus(), log
function Halter(o) { this.o = o; this.state = null; this.proc = ''; this.haelt = false; this.timer = null; }
Halter.prototype.zustand = function (st, proc) {
  var self = this, t0 = Date.now(), erster = this.state === null;
  this.state = st; this.proc = proc || '';
  // Beim Start schon im Standby (nach Stromausfall oder Neustart des Dienstes): Es kommt keine Anfrage mehr, also selbst
  // halten, sobald woble.js HALTEN geschrieben hat, und danach endgueltig ausschalten.
  if (erster && st === 'Active Standby') (function warte() {
    if (self.haelt || self.state !== 'Active Standby') return;
    if (self.o.rest() > 0) { self.haelt = true; self.o.log('Start im Standby, halten, Rest', self.o.rest()); return self.pruefe(); }
    if (Date.now() - t0 < 10000) setTimeout(warte, 100);
  })();
  if (this.haelt && st !== 'Active Standby' && !this.proc) { this.haelt = false; clearTimeout(this.timer); this.o.log('Ende, Zustand', st); }
};
Halter.prototype.anfrage = function (p) {
  var self = this, t0 = Date.now();
  if (!self.o.rest() && self.o.nacht && self.o.nacht()) { self.o.antwort(p.timestamp, true); return self.o.log('Anfrage', p.state, p.reason, '-> halten, nachts einschaltbar'); }
  (function warte() { // woble.js schreibt HALTEN eventuell erst kurz nach der ersten Anfrage
    var r = self.o.rest();
    if (!r && p.state !== 'Active Standby' && Date.now() - t0 < WARTE) return setTimeout(warte, 30);
    self.o.antwort(p.timestamp, r > 0); self.o.log('Anfrage', p.state, p.reason, '->', r > 0 ? 'halten, Rest ' + r : 'nicht halten');
    if (r > 0 && !self.haelt) { self.haelt = true; self.pruefe(); }
  })();
};
// Laeuft, solange gehalten wird. HALTEN kann sich verlaengern (Remote kam zurueck) oder verschwinden (TV wieder an).
Halter.prototype.pruefe = function () {
  var self = this; clearTimeout(this.timer);
  this.timer = setTimeout(function () {
    if (!self.haelt) return;
    if (self.o.rest() > 0 || self.proc) return self.pruefe();
    self.haelt = false;
    if (self.state !== 'Active Standby') return self.o.log('Zeit um, Zustand', self.state, '-> nichts tun');
    self.o.log('Zeit um, schalte endgueltig aus'); self.o.aus();
  }, 200);
};
module.exports = { Halter: Halter, inPause: inPause };

function start() {
  var palmbus = require('palmbus');
  function log() {
    try { if (fs.existsSync(LOG) && fs.statSync(LOG).size > 200000) fs.unlinkSync(LOG);
      fs.appendFileSync(LOG, new Date().toISOString().slice(5, 23) + ' ' + [].join.call(arguments, ' ') + '\n'); } catch (e) {}
  }
  var h = new palmbus.Handle(N); log('Busname ok');
  function abo(m, params, cb) {
    var c = h.subscribe(T + m, JSON.stringify(params));
    c.on('response', function (x) {
      var p; try { p = JSON.parse(x.payload()); } catch (e) { return log(m, 'unlesbar'); }
      if (p.returnValue === false) { log(m, 'Fehler', x.payload()); c.cancel(); setTimeout(function () { abo(m, params, cb); }, 5000); return; }
      cb(p);
    });
  }
  function ruf(m, params) { h.call(T + m, JSON.stringify(params)).on('response', function (x) { if (!/"returnValue": ?true/.test(x.payload())) log(m, x.payload()); }); }
  var halter = new Halter({
    log: log,
    nacht: function () { try { return inPause(fs.readFileSync(NACHT, 'utf8'), new Date()); } catch (e) { return false; } },
    rest: function () { var t; try { t = +fs.readFileSync(HALTEN, 'utf8'); } catch (e) { return 0; } var r = t - Date.now(); return r > 0 && r <= MAX ? r : 0; },
    antwort: function (ts, ack) { ruf('responseActiveStandbyRequest', { clientName: 'siriremote', timestamp: ts, ack: ack }); },
    aus: function () { ruf('powerOff', { reason: 'homekit' }); }
  });
  abo('getPowerState', { subscribe: true }, function (p) { if (p.state) halter.zustand(p.state, p.processing); });
  abo('registerActiveStandbyRequest', { clientName: 'siriremote', subscribe: true }, function (p) { if (p.timestamp) halter.anfrage(p); else log('angemeldet'); });
  // Haelt node am Leben (der Bus tut das nicht) und beendet den Dienst, wenn der Daemon weg ist
  var VATER = process.ppid; setInterval(function () { if (process.ppid !== VATER) { log('Daemon weg, Ende'); process.exit(0); } }, 3000);
}
if (!process.env.SCHLAF_TEST) start();
