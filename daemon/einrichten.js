'use strict';
// Einrichtung aus der App: weitere Siri Remote koppeln (hcifilter/pair_flow.sh) und die noetigen LG-Einstellungen lesen/setzen.
// Das Koppelskript laeuft als eigene Prozessgruppe und schreibt in eine Datei: Endet der Daemon mittendrin, laeuft es
// trotzdem zu Ende und laesst den Bluetooth-Dienst nicht ohne Adressaufloesung zurueck.
var fs = require('fs'), path = require('path'), cp = require('child_process'), i18n = require('./i18n'), T = i18n.T, M = i18n.M;

// Einstellungen am LG mit dem Wert, den der Proxy braucht (soll). nur: 'cx' mit, 'c5' ohne Wecken per Siri Remote (Datei weckfilter-aus).
// frei: gibt es nicht auf jedem LG, fehlt dann in der Liste. Gesetzt wird nur, was in der App einzeln oder gemeinsam bestaetigt wurde
var LG = [
  { key: 'simplinkEnable', category: 'other', label: 'SIMPLINK (HDMI-CEC)', soll: 'on', text: M('Der LG steuert Ger\u00e4te am HDMI') },
  { key: 'simplinkAutoPowerOn', category: 'other', label: M('Automatisch ein/aus per SIMPLINK'), soll: 'on', text: M('Ger\u00e4te am HDMI gehen mit dem LG an und aus') },
  { key: 'bleAdvertisingOnOff', category: 'network', label: M('Einschalten \u00fcber Bluetooth'), soll: 'on', nur: 'cx', text: M('Die Siri Remote schaltet den LG ein') },
  { key: 'alwaysOn', category: 'general', label: M('Always-on'), soll: 'on', nur: 'c5', frei: true, text: M('Die Siri Remote schaltet den LG ein, auch nach Stunden') },
  { key: 'automaticUpdate', category: 'support', label: M('Automatische Updates'), soll: 'off', frei: true, text: M('Ein Update kann den Proxy entfernen') }
];
var URL = 'luna://com.webos.settingsservice/';

// Siri Remote entkoppeln: hcifilter/unpair_flow.sh, gleiches Vorgehen. Koppeln und Entkoppeln laufen nie gleichzeitig.
// o: log, test(an) Tastentest, vergessen(adresse) nach dem Entkoppeln, emit(state), luna(url, params, cb), dir (…/hcifilter), merk (Datei fuer die alten LG-Werte); fuer Tests: neu, out, poll
function Setup(o) {
  this.o = o; this.neu = o.neu || '/tmp/siriremote-neu'; this.out = o.out || '/tmp/siriremote-koppeln.log';
  this.phase = 'bereit'; this.p = null; this.timer = null; this.weg = null; this.marke = o.marke || process.env.MARKE || '/tmp/siriremote-kopplung'; // weg: Remote, um die es beim Entkoppeln geht
}
// bereit | start (Dienst startet neu) | suche (jetzt Tasten halten) | gefunden (Dienst startet noch einmal) | lauter (nur 1. Gen: jetzt mehrmals Lauter druecken) | ok | unfertig (gefunden, aber nicht gekoppelt) | halb (gekoppelt, aber ohne HID-Eintrag) | nichts | voll | abbruch | fehler
// Entkoppeln: loesen | geloest | loesfehler (alles wie vorher) | filterfehler (entkoppelt, aber der Filter laeuft nicht)
Setup.prototype.state = function () { return { phase: this.phase, laeuft: !!this.p, stopp: this.stoppbar(), weg: this.weg, remotes: this.remotes() }; };
// Gekoppelte Remotes laut Filter; ohne dessen Datei gilt die des Daemons
Setup.prototype.remotes = function () {
  var t = ''; try { t = fs.readFileSync(path.join(this.o.dir, 'peers'), 'utf8'); } catch (e) { try { t = fs.readFileSync(path.join(this.o.dir, '../daemon/remote-adresse'), 'utf8'); } catch (x) {} }
  var ring = ''; try { ring = fs.readFileSync(path.join(this.o.dir, 'ring'), 'utf8').toLowerCase(); } catch (e) {} // schwarze mit weissem Ring, nur fuer die Bilder
  return t.toLowerCase().split(/\s+/).filter(function (l) { return /^([0-9a-f]{2}:){5}[0-9a-f]{2}(\/\d)?$/.test(l); }).map(function (l) { return { address: l.slice(0, 17), gen: l.slice(17) === '/1' ? 1 : 2, ring: ring.indexOf(l.slice(0, 17)) >= 0 }; });
};
// Ohne Wecken per Siri Remote (Datei weckfilter-aus, C5) bleibt "Einschalten ueber Bluetooth", wie es ist
Setup.prototype.schalter = function () { var aus = fs.existsSync(path.join(this.o.dir, '../daemon/weckfilter-aus')); return LG.filter(function (s) { return !s.nur || s.nur === (aus ? 'c5' : 'cx'); }); };
Setup.prototype.set = function (ph) { if (ph === this.phase) return; this.phase = ph; this.konnte = this.stoppbar(); this.o.log('[einrichten] Kopplung:', ph); this.o.emit(this.state()); };
Setup.prototype.pair = function () {
  var self = this, sh = path.join(this.o.dir, 'pair_flow.sh');
  if (this.p) throw new Error(M('Kopplung l\u00e4uft schon'));
  this.weg = null;
  [sh, path.join(this.o.dir, '../pairing/pair_gatt.js'), path.join(this.o.dir, '../pairing/suchsignal.js')].forEach(function (f) { if (!fs.existsSync(f)) { self.o.log('[einrichten]', path.basename(f), 'fehlt'); throw new Error(M('Die Installation auf dem Fernseher ist unvollst\u00e4ndig')); } });
  try { fs.unlinkSync(this.neu); } catch (e) {}
  this.stopped = false; this.merkeBekannte();
  var fd = fs.openSync(this.out, 'w'), p;
  try { p = cp.spawn('sh', [sh], { detached: true, stdio: ['ignore', fd, fd] }); } finally { fs.closeSync(fd); }
  this.p = p; this.set('start');
  p.on('error', function (e) { self.o.log('[einrichten]', e.message); self.end('fehler'); });
  p.on('exit', function () { self.fertig(); });
  this.beobachte();
};
// Eine neue Remote schickt gleich nach dem Verbinden die noch gehaltene Kombination (Zurueck + Lauter). Bis die Kopplung zu Ende ist,
// wirkt sie deshalb nirgends, sonst blaettert der LG die App zurueck. true = nicht weitergeben. Druck und Loslassen bleiben zusammen
Setup.prototype.merkeBekannte = function () { this.unten = {}; this.bekannt = this.remotes().map(function (r) { return r.address; }); };
Setup.prototype.schluckt = function (addr, type, ev) {
  if (!addr || !this.bekannt || type !== 'button' && type !== 'touch') return false;
  var neu = !!this.p && !this.weg && this.bekannt.indexOf(addr.toLowerCase()) < 0, k = addr + ' ' + ev.name, s;
  if (type === 'touch') return neu;
  if (ev.down) { if (neu) this.unten[k] = true; else delete this.unten[k]; return neu; }
  s = !!this.unten[k]; delete this.unten[k]; return s;
};
Setup.prototype.fertig = function () {
    var t = this.text();
    this.end(/^Gekoppelt: /m.test(t) ? (/^ACHTUNG: HID-Eintrag/m.test(t) ? 'halb' : 'ok') : this.stopped ? 'abbruch' : /^Schon \d+ Remotes/m.test(t) ? 'voll' : /^Keine neue Remote/m.test(t) ? (/Remote im Pairing-Advertising/.test(t) ? 'unfertig' : 'nichts') : 'fehler');
};
Setup.prototype.beobachte = function () {
  var self = this;
  this.timer = setInterval(function () {
    if (self.p && self.p.fremd) { try { process.kill(self.p.pid, 0); } catch (e) { return self.fertig(); } }
    if (self.phase === 'start' && /^Dienst ohne Aufloesung/m.test(self.text())) self.set('suche');
    if (self.phase === 'suche' && !self.stopped) { try { if (fs.statSync(self.neu).size) self.set('gefunden'); } catch (e) {} }
    if (self.phase === 'gefunden' && /^Jetzt an der Remote/m.test(self.text())) self.set('lauter');
    if (self.konnte !== self.stoppbar()) { self.konnte = !self.konnte; self.o.emit(self.state()); }
  }, this.o.poll || 500);
};
// Beim Start des Daemons: Eine Kopplung, die noch laeuft, gehoert wieder zur App. Sonst einen liegen gebliebenen Zustand ohne Adressaufloesung beenden
Setup.prototype.anlauf = function () {
  var sh = path.join(this.o.dir, 'pair_flow.sh'), pid = 0, fd;
  try { pid = parseInt(fs.readFileSync(this.marke + '.pid', 'utf8'), 10); process.kill(pid, 0); } catch (e) { pid = 0; }
  if (pid > 1) { this.stopped = false; this.merkeBekannte(); this.p = { pid: pid, fremd: true }; this.set(/^Jetzt an der Remote/m.test(this.text()) ? 'lauter' : /^Dienst ohne Aufloesung/m.test(this.text()) ? 'suche' : 'start'); return this.beobachte(); }
  if (!fs.existsSync(sh)) return;
  fd = fs.openSync(this.out + '.start', 'w');
  try { cp.spawn('sh', [sh, 'aufraeumen'], { detached: true, stdio: ['ignore', fd, fd] }).on('error', function () {}); } finally { fs.closeSync(fd); }
};
Setup.prototype.unpair = function (addr) {
  var self = this, sh = path.join(this.o.dir, 'unpair_flow.sh'), los = false;
  addr = String(addr || '').toLowerCase();
  if (this.p) throw new Error(M('Kopplung l\u00e4uft schon'));
  if (!this.remotes().some(function (r) { return r.address === addr; })) throw new Error(M('Diese Remote ist nicht gekoppelt'));
  [sh, path.join(this.o.dir, '../pairing/unpair.js')].forEach(function (f) { if (!fs.existsSync(f)) { self.o.log('[einrichten]', path.basename(f), 'fehlt'); throw new Error(M('Die Installation auf dem Fernseher ist unvollst\u00e4ndig')); } });
  var fd = fs.openSync(this.out, 'w'), p;
  try { p = cp.spawn('sh', [sh, addr], { detached: true, stdio: ['ignore', fd, fd] }); } finally { fs.closeSync(fd); }
  this.p = p; this.weg = addr; this.phase = 'bereit'; this.set('loesen');
  // Sobald der LG sie vergessen hat, auch hier: Der Neustart des Dienstes danach setzt den Weckfilter schon ohne sie
  function weg() { if (!los && /^Entkoppelt: /m.test(self.text())) { los = true; self.o.vergessen(addr); } }
  p.on('error', function (e) { self.o.log('[einrichten]', e.message); self.end('loesfehler'); });
  p.on('exit', function () { weg(); self.end(!los ? 'loesfehler' : /^FEHLER/m.test(self.text()) || !/^Fertig/m.test(self.text()) ? 'filterfehler' : 'geloest'); });
  this.timer = setInterval(weg, this.o.poll || 500);
};
Setup.prototype.text = function () { try { return fs.readFileSync(this.out, 'utf8'); } catch (e) { return ''; } };
Setup.prototype.end = function (ph) { if (!this.p) return; clearInterval(this.timer); this.p = null; this.set(ph); };
// Abbrechen geht, bis die Suche zu Ende ist, und beim Warten auf Lauter. Dazwischen startet Bluetooth gerade in den Normalzustand
// zurueck, das darf nicht unterbrochen werden. Nach dem Abbrechen stellt das Skript den Dienst selbst wieder her (rund 10 s)
Setup.prototype.stoppbar = function () {
  if (!this.p || this.stopped) return false; var t = this.text();
  return this.phase === 'lauter' ? !/^Warten beendet/m.test(t) : /^(start|suche|gefunden)$/.test(this.phase) && !/^Suche beendet/m.test(t);
};
Setup.prototype.stop = function () {
  if (!this.stoppbar()) throw new Error(M('Das l\u00e4sst sich gerade nicht abbrechen, es ist gleich fertig'));
  this.stopped = true; process.kill(-this.p.pid, 'SIGTERM'); this.konnte = false; this.o.emit(this.state());
};

// cb(err, [{ key, label, text, value, soll }])
Setup.prototype.lgRead = function (cb) {
  var self = this, L = this.schalter(), r = [], n = L.length, err = null;
  L.forEach(function (s, i) {
    self.o.luna(URL + 'getSystemSettings', { category: s.category, keys: [s.key] }, function (m) {
      var v = m.settings && m.settings[s.key];
      if (s.frei && (v === undefined || v === '')) { if (!m.settings && !/result/.test(m.errorText || '') && !m.errorKey) err = err || new Error(s.key + ': ' + (m.errorText || 'keine Antwort')); }
      else if (m.returnValue === false || !m.settings) err = err || new Error(s.key + ': ' + (m.errorText || 'keine Antwort'));
      else r[i] = { key: s.key, label: T(s.label), text: T(s.text), value: String(v), soll: s.soll };
      if (!--n) cb(err, err ? null : r.filter(Boolean));
    });
  });
};
// Auf den Sollwert, einer nach dem anderen (SIMPLINK aendert simplinkAutoPowerOn mit); key: nur diese. Den ersten Wert von vorher je Einstellung merken
Setup.prototype.lgOn = function (cb, key) {
  var self = this;
  this.lgRead(function (err, old) {
    if (err) return cb(err);
    if (key && !old.some(function (x) { return x.key === key; })) return cb(new Error(M('Diese Einstellung gibt es hier nicht')));
    var todo = self.schalter().filter(function (s) { return (!key || s.key === key) && old.some(function (x) { return x.key === s.key && x.value !== s.soll; }); });
    if (!todo.length) return cb(null, old);
    var alt = []; try { alt = JSON.parse(fs.readFileSync(self.o.merk, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') return cb(e); }
    old.forEach(function (x) { if (!alt.some(function (a) { return a.key === x.key; })) alt.push({ key: x.key, label: x.label, value: x.value }); });
    try { fs.writeFileSync(self.o.merk + '.neu', JSON.stringify(alt, null, 1)); fs.renameSync(self.o.merk + '.neu', self.o.merk); } catch (e) { return cb(e); }
    (function next() {
      var s = todo.shift(), v = {}; if (!s) return self.lgRead(cb);
      v[s.key] = s.soll; self.o.log('[einrichten] LG:', s.key, '->', s.soll);
      self.o.luna(URL + 'setSystemSettings', { category: s.category, settings: v }, function (m) { if (m.returnValue !== true) return cb(new Error(s.label + ': ' + (m.errorText || 'nicht gesetzt'))); next(); });
    })();
  });
};

// Anbindung in server.js; true = Anfrage gehoert hierher. h: answer, post, local(req), allowed(req)
// Alles vom TV entfernen (einrichtung/entfernen.sh aus der Sicherung). Laeuft als eigene Sitzung weiter, denn es beendet auch diesen Daemon.
// Die Kopie in /tmp, weil das Skript die Sicherung am Ende loescht. Das Ergebnis kommt als Mitteilung.
Setup.prototype.entfernen = function () {
  var quelle = process.env.ENTFERNEN || '/home/root/siriremote-sicherung/entfernen.sh', s = quelle.indexOf('/home/root/') ? path.dirname(quelle) + '/kopie' : '/tmp/siriremote-entfernen';
  if (this.state().laeuft) throw new Error(M('Gerade wird gekoppelt, versuche es danach noch einmal'));
  if (!fs.existsSync(quelle)) throw new Error(M('Das Skript zum Entfernen fehlt auf diesem Fernseher'));
  fs.writeFileSync(s + '.sh', fs.readFileSync(quelle), { mode: 448 });
  // Die Mitteilungen fertig mitgeben: Der Daemon samt Texten ist dann weg
  var sag = 'sage() { luna-send -n 1 luna://com.webos.notification/createToast "$1"; }; ', gut = T('RemoteProxy ist entfernt'), rest = T('RemoteProxy: Reste blieben, siehe {0}', s + '.log');
  function mit(t) { return JSON.stringify({ sourceId: 'siriremote', message: t }); }
  var p = cp.spawn('sh', ['-c', sag + 'sleep 2; if sh "$0.sh" > "$0.log" 2>&1; then sage "$1"; else sage "$2"; fi; rm -f "$0.sh"', s, mit(gut), mit(rest)], { detached: true, stdio: 'ignore' });
  p.on('error', function () {}); p.unref(); this.o.log('[einrichtung] wird entfernt');
};
Setup.prototype.http = function (url, req, res, h) {
  var self = this;
  if (url.indexOf('/api/setup') !== 0) return false;
  function lg(err, r) { h.answer(res, err ? 502 : 200, err ? { error: err.message } : { lg: r }); }
  if (url === '/api/setup' && req.method === 'GET') { h.answer(res, 200, this.state()); return true; }
  if (url === '/api/setup/lg' && req.method === 'GET') { this.lgRead(lg); return true; }
  h.post(req, res, function (o) {
    if (url === '/api/setup/lg') { if (!h.allowed(req)) return h.answer(res, 403, { error: M('Freigabe am Fernseher n\u00f6tig'), pin: true }); return self.lgOn(lg, o && o.key ? String(o.key) : null); }
    // Koppeln und Entkoppeln unterbrechen alle Fernbedienungen: nur am TV selbst
    if (!h.local(req)) return h.answer(res, 403, { error: M('nur am TV') });
    if (url === '/api/setup/pair') self.pair(); else if (url === '/api/setup/unpair') self.unpair(o && o.address); else if (url === '/api/setup/stop') self.stop(); else if (url === '/api/setup/test') self.o.test(!!(o && o.an)); else if (url === '/api/setup/entfernen') self.entfernen(); else return h.answer(res, 404, { error: 'unbekannt' });
    h.answer(res, 200, self.state());
  });
  return true;
};
module.exports = { Setup: Setup, LG: LG };
