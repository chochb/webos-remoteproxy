'use strict';
// Glasshouse (github.com/rorygallagher2024/glasshouse), wenn es auf dem LG laeuft: dessen Ansichten und Funktionen als Aktionen GLH:<Name>.
// Was dieser Fernseher kann, sagt Glasshouse selbst (choices aus /api/remotekeys, die Auswahl fuer die Tasten der Magic Remote). Vom LG aus braucht es keine Anmeldung.
// Die Leisten sind eigene kleine Apps. Glasshouse installiert sie erst, wenn eine Taste der Magic Remote sie oeffnet, und entfernt sie danach wieder.
// Darum richten wir sie mit seinem eigenen Skript ein: beim Belegen, und noch einmal, wenn das Oeffnen scheitert.
var http = require('http'), fs = require('fs'), path = require('path'), i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var LAUNCH = 'luna://com.webos.applicationManager/launch', INPUT = 'com.tvweb.inputbar', APPS = '/media/developer/apps/usr/palm/applications';
// wahl: Kennung bei Glasshouse; app + dir: App der Leiste und ihr Ordner unter assets/; ziel: gehoert zu den Favoriten, der Rest zu den Shortcuts
var LISTE = {
  home: { name: 'Glasshouse Home', wahl: 'com.webos.app.home', ziel: true, params: { activateType: 'home', launchType: 'homeKey' }, app: 'com.webos.app.home' },
  iptv: { name: 'Glasshouse IPTV', wahl: 'action:homeGuide', ziel: true, post: '/api/iptv/open' }, // installiert seine App selbst
  leiste: { name: M('Glasshouse Leiste'), wahl: 'com.tvweb.homebar', app: 'com.tvweb.homebar', dir: 'homebar-app', params: { glasshouse: 'bar' }, druck: true },
  einstellungen: { name: M('Glasshouse Einstellungen'), wahl: 'com.tvweb.settingsbar', app: 'com.tvweb.settingsbar', dir: 'settingsbar-app', params: { glasshouse: 'bar' }, druck: true },
  eingaenge: { name: M('Glasshouse Eing\u00e4nge'), wahl: INPUT, app: INPUT, dir: 'inputbar-app', params: {}, druck: true },
  wechsler: { name: M('App-Umschalter'), wahl: 'action:appSwitcher', app: INPUT, dir: 'inputbar-app', params: { glasshouse: 'switcher' } },
  ha: { name: M('Home-Assistant-Leiste'), wahl: 'com.tvweb.habar', post: '/api/ha/bar/open' }, // ebenso
  heller: { name: M('Bild heller'), wahl: 'action:brightnessUp', hell: 1, app: INPUT, dir: 'inputbar-app' },
  dunkler: { name: M('Bild dunkler'), wahl: 'action:brightnessDown', hell: -1, app: INPUT, dir: 'inputbar-app' },
  ton: { name: M('N\u00e4chste Tonausgabe'), wahl: 'action:soundOutput', post: '/api/remotekeys/sound-output' },
  ambiente: { name: M('Ambiente-Licht an/aus'), wahl: 'action:piccap', post: '/api/remotekeys/piccap' },
  signal: { name: M('Signal-Info'), wahl: 'action:signalInfo', post: '/api/control', body: { action: 'signalInfo' } }
};
var FORM = /^GLH:([a-z]+)$/, HELL_MS = 2500;
function name(a) { var m = FORM.exec(a); return m && Object.prototype.hasOwnProperty.call(LISTE, m[1]) ? m[1] : null; }
function ziel(a) { var n = name(a); return !!n && !!LISTE[n].ziel; }
function label(a) { return T(LISTE[name(a)].name); }

// o: luna(url, params, cb), log, hinweis(text), neu() bei geaenderter Auswahl; fuer Tests: ordner, apps, port, sh(args, cb)
function Glasshouse(o) {
  this.o = o; this.ordner = o.ordner || '/var/lib/tvweb'; this.apps = o.apps || APPS; this.da = []; this.schritt = 10; this.stil = 'lg'; this.t = 0; this.wartet = {}; this.kette = Promise.resolve(); this.hellBis = 0;
}
// Nur den Port lesen, in der Datei stehen auch Zugangsdaten
Glasshouse.prototype.port = function () { if (this.o.port) return this.o.port; try { var p = JSON.parse(fs.readFileSync(path.join(this.ordner, 'config.json'), 'utf8')).port; return p % 1 === 0 && p > 0 && p < 65536 ? p : 8080; } catch (e) { return 8080; } };
// cb(Fehlertext oder null, Antwort)
Glasshouse.prototype.frage = function (weg, body, cb) {
  var fertig = false, text = body ? JSON.stringify(body) : '', kopf = body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) } : {};
  function ende(e, j) { if (fertig) return; fertig = true; clearTimeout(uhr); cb(e, j); }
  var r = http.request({ host: '127.0.0.1', port: this.port(), path: weg, method: body ? 'POST' : 'GET', headers: kopf }, function (a) {
    var t = ''; a.setEncoding('utf8'); a.on('data', function (d) { t += d; if (t.length > 500000) { r.abort(); ende('Antwort zu gross'); } });
    a.on('end', function () { var j = null; try { j = JSON.parse(t); } catch (e) {} if (!j) return ende('HTTP ' + a.statusCode); ende(a.statusCode === 200 && j.ok !== false ? null : String(j.error || 'HTTP ' + a.statusCode).slice(0, 120), j); });
    a.on('error', function (e) { ende(e.message); });
  });
  var uhr = setTimeout(function () { ende('Zeitlimit'); r.abort(); }, this.o.frist || 8000);
  r.on('error', function (e) { ende(e.code === 'ECONNREFUSED' ? 'Glasshouse antwortet nicht' : e.message); }); r.end(text);
};
// Auswahl holen. Antwortet Glasshouse nicht (startet noch), bleibt die alte stehen; ist es entfernt, wird sie leer
Glasshouse.prototype.hole = function (cb) {
  var self = this; cb = cb || function () {}; this.t = Date.now();
  if (!fs.existsSync(path.join(this.ordner, 'tvweb.js'))) { this.setze([]); return cb(false); }
  this.frage('/api/remotekeys', null, function (e, j) {
    if (e || !Array.isArray(j.choices)) { if (!e) self.setze([]); return cb(!e); }
    var ids = j.choices.map(function (c) { return c && c.id; });
    if (j.brightnessStep % 1 === 0 && j.brightnessStep > 0 && j.brightnessStep <= 50) self.schritt = j.brightnessStep;
    self.stil = j.brightnessBar === false ? 'none' : typeof j.brightnessBarStyle === 'string' ? j.brightnessBarStyle : 'lg';
    self.setze(Object.keys(LISTE).filter(function (n) { return ids.indexOf(LISTE[n].wahl) >= 0; })); cb(true);
  });
};
Glasshouse.prototype.setze = function (l) { if (l.join() === this.da.join()) return; this.da = l; this.o.log('[glasshouse]', l.length, 'Funktionen'); this.o.neu(); };
// Beim Start des LG kommt Glasshouse spaeter als wir: ein paar Mal nachfragen
Glasshouse.prototype.start = function () { var self = this, n = 0; (function noch() { self.hole(function (ok) { if (!ok && ++n < 8 && fs.existsSync(path.join(self.ordner, 'tvweb.js'))) { var u = setTimeout(noch, self.o.pause || 15000); if (u.unref) u.unref(); } }); })(); };
// Jemand sieht die Auswahl an
Glasshouse.prototype.auffrischen = function () { if (Date.now() - this.t >= 10000) this.hole(); };
Glasshouse.prototype.liste = function () { return this.da.map(function (n) { return { id: 'GLH:' + n, label: label('GLH:' + n) }; }); };

Glasshouse.prototype.fehlt = function (n) { var x = LISTE[n]; return !!x.dir && !fs.existsSync(path.join(this.apps, x.app)); };
Glasshouse.prototype.sh = function (args, cb) { if (this.o.sh) return this.o.sh(args, cb); require('child_process').execFile('/bin/sh', args, { timeout: 90000, env: Object.assign({}, process.env, { TVWEB_PORT: String(this.port()) }) }, function (e) { cb(e); }); };
// App einer Leiste einrichten, eine nach der anderen. cb(Fehlertext oder null)
Glasshouse.prototype.richteEin = function (n, cb) {
  var self = this, x = LISTE[n], w = this.wartet[x.app]; if (w) return w.push(cb);
  w = this.wartet[x.app] = [cb];
  this.kette = this.kette.then(function () {
    return new Promise(function (weiter) {
      function ende(e) { delete self.wartet[x.app]; self.o.log('[glasshouse]', x.app, e ? 'einrichten: ' + e : 'eingerichtet'); w.forEach(function (f) { f(e); }); weiter(); }
      var a = path.join(self.ordner, 'assets'), s = path.join(a, 'dashboard-app/install-app.sh');
      if (!fs.existsSync(s) || !fs.existsSync(path.join(a, x.dir, 'appinfo.json'))) return ende('in Glasshouse nicht enthalten');
      self.sh([s, 'install', path.join(a, x.dir)], function (e) { ende(self.fehlt(n) ? e && e.message || 'nicht installiert' : null); });
    });
  });
};
// Nach dem Speichern: was belegt ist, gleich einrichten, damit der erste Druck nicht warten muss. l: belegte Aktionen
Glasshouse.prototype.belegt = function (l) { var self = this; l.map(name).filter(Boolean).forEach(function (n) { if (self.da.indexOf(n) >= 0 && self.fehlt(n)) self.richteEin(n, function () {}); }); };

Glasshouse.prototype.oeffne = function (n, params, cb) {
  var self = this, x = LISTE[n], p = Object.assign({}, params); if (x.druck) p.press = Date.now();
  function auf(danach) { self.o.luna(LAUNCH, { id: x.app, params: p }, function (m) { danach(m.returnValue ? null : m.errorText || 'Fehler'); }); }
  if (!x.dir) return auf(cb);
  function einrichten() { self.o.hinweis(T('{0} wird eingerichtet und \u00f6ffnet gleich', T(x.name))); self.richteEin(n, function (e) { if (e) return cb(e); if (x.druck) p.press = Date.now(); auf(cb); }); }
  if (this.fehlt(n)) return einrichten();
  auf(cb);
};
// Aktion ausfuehren. cb(Fehlertext oder null)
Glasshouse.prototype.tu = function (n, cb) {
  var self = this, x = LISTE[n];
  function ende(e) { if (e) self.o.hinweis(T('{0} geht gerade nicht', T(x.name))); cb(e); }
  if (x.hell) return this.frage('/api/remotekeys/brightness', { delta: x.hell * this.schritt }, function (e, j) {
    if (e) return ende(e); cb(null);
    // Balken von Glasshouse, nur wenn seine App da ist. Dafuer kein Hinweis und kein Warten
    if (self.stil === 'none' || typeof j.level !== 'number' || self.fehlt(n)) return;
    self.hellBis = Date.now() + HELL_MS; self.o.luna(LAUNCH, { id: INPUT, params: { glasshouse: 'osd', kind: 'brightness', level: j.level, style: self.stil } }, function () {});
  });
  if (x.post) return this.frage(x.post, x.body || {}, ende);
  this.oeffne(n, x.params, ende);
};
// Der Helligkeitsbalken liegt kurz als Fenster ueber dem Bild, gehoert aber nicht bedient: Die Tasten gehen weiter an den Film
Glasshouse.prototype.ohneBalken = function (l) { return l && Date.now() < this.hellBis ? l.filter(function (w) { return w.appId !== INPUT; }) : l; };
module.exports = { Glasshouse: Glasshouse, LISTE: LISTE, name: name, ziel: ziel, label: label };
