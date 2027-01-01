'use strict';
// Eigenes Shortcuts-Menue und die Favoriten: die App siriremote.menu liegt als durchsichtiges Fenster ueber dem Bild. Meldet sie sich nicht, wird sie einmal neu gestartet, erst danach kommt LGs Dialog (quickmenu.js).
var APP = 'siriremote.menu', SAM = 'luna://com.webos.applicationManager/', FRIST_MS = 4000, ERST_MS = 2500, STALE_MS = 65000, NACH_MS = 1500, MEM_MS = 60000, ATV_WAHL = require('./quickmenu').ATV_WAHL, T = require('./i18n').T;
var Rad = require('./rad').Rad, icons = require('./icons');
var CLOSING = ['EXIT', 'HOME', 'QMENU', 'POWER'];
// dialog: QuickMenu als Rueckfall, starte(punkt): ausgewaehlten Punkt ausfuehren
function Menue(o) { this.log = o.log; this.ruhe = o.ruhe || function () { return 60; }; this.luna = o.luna; this.dialog = o.dialog; this.starte = o.starte; this.ton = o.ton || function () { return ''; }; this.port = o.port; this.frist = o.frist || FRIST_MS; this.erst = o.erst || ERST_MS; this.offen = null; this.punkte = []; this.bilder = o.bilder || function () { return []; }; this.wach = o.wach || function () { return true; }; this.nach = o.nach || NACH_MS; this.fehlt = false; this.laedt = false; this.nt = null; this.finger = new Rad(); this.belegt = o.belegt || function () { return false; }; }
Menue.prototype.onKey = function (k) { this.dialog.onKey(k); if (CLOSING.indexOf(k) >= 0) this.offen = null; };
Menue.prototype.onAlert = function (m) {
  var a = m.alertInfo, w = a && a.alertId && ATV_WAHL.exec(a.message), p = w && this.punkte[w[1]];
  if (!p || !p.atv && !p.fav && !p.cec && !p.liste && !p.glh) return this.dialog.onAlert(m);
  this.dialog.id = null; this.luna('luna://com.webos.notification/closeAlert', { alertId: a.alertId }, function () {});
  this.log('[menue] gewaehlt', p.label); this.starte(p);
};
// Ohne cb versteckt sich die Seite nur und bleibt geladen, so geht das naechste Oeffnen ohne Neustart. Mit cb (Rueckfall) wird sie beendet.
Menue.prototype.zu = function (cb) {
  var o = this.offen; this.offen = null; if (o) clearTimeout(o.uhr);
  if (cb) this.luna(SAM + 'closeByAppId', { id: APP }, cb); else this.luna(SAM + 'launch', { id: APP, params: { zu: true } }, function () {});
};
// Zeichen eines Shortcuts: ein Pfad oder 'bild:<Kennung fuer /api/bild>'
function zeichen(x) { return x.logo ? 'bild:' + x.logo : x.pfad || icons.pfad('apps'); }
// Beim Start des Daemon: Seite frisch und unsichtbar laden, samt Logos (Aktionen fuer /api/bild)
Menue.prototype.vorab = function () {
  var self = this; if (this.offen) return;
  this.laedt = true; // das Beenden hier ist gewollt
  this.luna(SAM + 'closeByAppId', { id: APP }, function () { setTimeout(function () { self.laden(); }, 500); });
};
Menue.prototype.laden = function () {
  var self = this; if (this.offen) { this.laedt = false; return; }
  this.laedt = true; this.fehlt = false;
  this.luna(SAM + 'launch', { id: APP, preload: 'full', params: { vorab: this.bilder(), port: this.port } }, function (m) {
    self.laedt = false; self.log('[menue]', m.returnValue ? 'bereit' : 'vorab laden geht nicht: ' + (m.errorText || ''));
  });
};
// Der LG beendet die geladene Seite, z. B. wenn aus dem Menue eine App startet ("windowPolicy"). Ohne Nachladen waere das naechste Oeffnen ein Neustart
// (C5: bis 1,1 s statt 0,1 bis 0,3 s). ev: Ereignis aus getAppLifeEvents. Bei Speichermangel erst spaeter, sonst arbeiten wir gegen den LG
Menue.prototype.leben = function (ev) {
  if (!ev || ev.appId !== APP) return;
  if (ev.event === 'launch') { this.fehlt = false; clearTimeout(this.nt); return; }
  if (ev.event !== 'stop' || this.laedt) return;
  if (this.offen && this.offen.da) { clearTimeout(this.offen.uhr); this.offen = null; }
  this.fehlt = true; this.log('[menue] vom LG beendet:', ev.reason || 'ohne Grund'); this.nachladen(/mem/i.test(ev.reason || '') ? MEM_MS : this.nach);
};
Menue.prototype.nachladen = function (ms) {
  var self = this; clearTimeout(this.nt);
  this.nt = setTimeout(function () { if (self.fehlt && !self.offen && !self.belegt() && !self.laedt && self.wach()) self.laden(); }, ms);
};
// Die Klingel braucht die Seite (klingel.js): offenes Menue vergessen
Menue.prototype.raus = function () { var o = this.offen; this.offen = null; if (!o) return; clearTimeout(o.uhr); this.sag(o, true); };
// LG wieder an: im Standby beendete Seite nachholen
Menue.prototype.an = function () { if (this.fehlt) this.nachladen(5000); };
// s.art 'fav' oder 'cec<Anschluss>': Kacheln, jeder Punkt hat dann auch { unter, farbe, bild (Aktion fuer /api/bild) oder pfad (Symbol), plus, matt }
// s.fuss: Shortcuts als Symbole darunter [{ label, pfad, ... }], ihre Nummern folgen auf die der Kacheln
// Im Rad ist beim Oeffnen die Mitte gewaehlt (i = -1), sie schliesst es: 'ok -1' an die Seite
// s.rad: die Punkte als Rad statt wie im Kontrollzentrum, jeder mit pfad (Symbol)
// s: { punkte: [{ label, url, params } oder { label, atv }], kopf: { name, pct, prozent, grenze, farbe } oder null, seite: Dialog fuer den Rueckfall }
Menue.prototype.toggle = function (s) {
  var o = this.offen, k = s.kopf || {}; if (this.belegt()) return;
  if (this.dialog.id) return this.dialog.toggle();
  if (o && o.wartet && o.art === s.art) { o.wartet = false; o.t = Date.now(); return this.sag(o); }
  if (o && o.wartet) this.verwirf(true); // schon fuer das andere Menue vorbereitet
  else if (o && o.art === s.art && Date.now() - o.t < STALE_MS) { this.log('[menue] geschlossen'); return this.zu(); }
  if (o) clearTimeout(o.uhr); this.starten(s, k, false); // das andere Menue ist offen: dieselbe Seite zeigt jetzt dieses
};
// Taste ist gedrueckt: Fenster schon holen, die Seite bleibt darin unsichtbar, bis toggle() kommt. verwirf(): doch nicht
Menue.prototype.bereit = function (s) { if (this.belegt() || this.dialog.id || this.offen && Date.now() - this.offen.t < STALE_MS) return; if (this.offen) clearTimeout(this.offen.uhr); this.starten(s, s.kopf || {}, true); };
Menue.prototype.verwirf = function (neu) { var o = this.offen; if (!o || !o.wartet) return; clearTimeout(o.uhr); this.offen = null; this.sag(o, neu); };
// Die Seite fragt mit ihrem Token, ob sie sich zeigen soll. cb(true/false, neu), sobald es feststeht. neu: Ein anderes Menue ist schon unterwegs (Doppelklick).
// Dann darf sie sich nicht verstecken, sonst verschwindet das Fenster, das der LG dafuer gerade holt (C5, 23.12.2026: nichts zu sehen, nach 4 s LGs Dialog)
Menue.prototype.warte = function (token, cb) { var o = this.offen; if (!o || token !== o.token) return cb(false, !!o); o.cb = cb; if (!o.wartet) this.sag(o); };
Menue.prototype.sag = function (o, neu) { var cb = o.cb; o.cb = null; if (cb) cb(this.offen === o, !!neu); };
Menue.prototype.starten = function (s, k, wartet) {
  var self = this, o;
  this.dialog.page = s.seite; this.punkte = s.punkte;
  o = this.offen = { token: require('crypto').randomBytes(12).toString('hex'), t: Date.now(), art: s.art, punkte: s.punkte.concat(s.fuss || []), da: false, wartet: wartet, druck: wartet ? Date.now() : 0 };
  function rueckfall(warum) {
    if (self.offen !== o || o.da) return; clearTimeout(o.uhr);
    self.log('[menue] eigenes Menue geht nicht (' + warum + '), LG-Dialog'); self.zu(function () { self.dialog.toggle(); });
  }
  if (s.rad) { o.rad = true; o.loslassen = !!s.loslassen; o.i = -1; o.strom = null; this.finger.end(); }
  // Der LG zeigt die geladene Seite manchmal nicht (C5, 23.12.2026, zweimal: 4 s nichts, dann sein eigener Dialog). Die Seite frisch gestartet, bevor der einspringt
  function nochmal() {
    if (self.offen !== o || o.da) return; self.log('[menue] keine Meldung, Seite neu starten'); self.laedt = true;
    self.luna(SAM + 'closeByAppId', { id: APP }, function () {
      self.laedt = false; if (self.offen !== o) { if (!self.offen) { self.fehlt = true; self.nachladen(self.nach); } return; } // inzwischen geschlossen oder das andere Menue
      o.da = false; if (!o.wartet) delete p.still; o.uhr = setTimeout(function () { rueckfall('keine Meldung'); }, self.frist); start();
    });
  }
  o.uhr = setTimeout(nochmal, this.erst);
  var p = { titel: k.titel || T('Shortcuts'), token: o.token, port: this.port, punkte: s.punkte.map(function (p) { return p.label; }), name: k.name || '', pct: k.pct === undefined ? null : k.pct, laedt: !!k.laedt, prozent: !!k.prozent, farbe: k.farbe || '', ton: this.ton() }; if (wartet) p.still = true;
  // Nach diesen Punkten zeigt dieselbe Seite gleich die Favoriten oder die CEC-Liste, sie darf sich nicht schliessen
  p.bleibt = o.punkte.map(function (x) { return !!(x.fav || x.liste); });
  // aktiv: laeuft schon, ist blass und laesst sich nicht starten
  p.aktiv = o.punkte.map(function (x) { return !!x.aktiv; }); p.laeuft = T('Läuft gerade'); p.ruhe = this.ruhe();
  if (s.art) { p.art = s.art; p.kacheln = s.punkte.map(function (x) { return { unter: x.unter || '', farbe: x.farbe || '', bild: x.bild || '', plus: !!x.plus, pfad: x.pfad || '', matt: !!x.matt }; }); }
  if (s.rad) { p.rad = s.punkte.map(zeichen); p.groesse = s.groesse; p.platz = s.platz; p.mitte = T('Schließen'); } else if (!s.art) p.symbole = s.punkte.map(zeichen);
  if (s.fuss && s.fuss.length) p.fuss = s.fuss.map(function (x) { return { label: x.label, pfad: zeichen(x) }; });
  function start() { self.luna(SAM + 'launch', { id: APP, params: p }, function (m) { if (!m.returnValue) rueckfall(m.errorText || 'Start'); }); }
  start();
};
// Gehoeren Fingerbewegungen gerade dem Rad? fenster: sichtbare Fenster. Sie muessen das Menue nennen (gleich nach dem Oeffnen fehlt es dort noch),
// sonst bliebe das Wischen gesperrt, wenn der LG die Seite wegnimmt, ohne dass sie es meldet. Ohne Verbindung zur Seite (strom) gelten die Pfeiltasten
Menue.prototype.radAn = function (fenster) {
  var o = this.offen; if (!o || !o.rad || o.wartet) return false;
  return Date.now() - o.t < 1000 || !!o.strom && (fenster || []).some(function (w) { return w.appId === APP; });
};
// Finger der Remote addr: die Auswahl springt in seine Richtung
// ring: nur Kreisen waehlt aus (rad.js)
Menue.prototype.wisch = function (addr, t, ring) {
  var o = this.offen, i = this.finger.touch(addr, t, o.punkte.length, o.i, ring); if (!o.da) this.finger.alt = true;
  // Mit loslassen startet das Abheben den Eintrag, auch nach kurzem Antippen, aber erst, wenn das Rad zu sehen ist. Die Seite waehlt ihn wie bei OK
  if (this.finger.los && o.loslassen && o.da && o.strom) return o.strom.write('data: ok ' + o.i + '\n\n');
  if (i === o.i) return;
  o.i = i; this.sagRad(o);
};
// Klick auf den Ring: startet den gewaehlten Eintrag wie OK, sobald das Rad zu sehen ist
Menue.prototype.klick = function () { var o = this.offen; if (o && o.rad && o.da && o.strom && o.i >= 0) o.strom.write('data: ok ' + o.i + '\n\n'); };
Menue.prototype.sagRad = function (o) { if (o.strom) o.strom.write('data: ' + o.i + '\n\n'); };
// Die Seite haelt eine Verbindung offen, darueber kommt die Auswahl (Server-Sent Events). false = Token gilt nicht
Menue.prototype.radStrom = function (token, res) {
  var o = this.offen; if (!o || !o.rad && !this.tasten || token !== o.token) return false; // tasten: webOS 4, siehe taste()
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.write(':\n\n');
  o.strom = res; res.on('close', function () { if (o.strom === res) o.strom = null; }); if (o.i >= 0) this.sagRad(o); return true;
};
// webOS 4: Tasten der Siri Remote ueber den Strom an die Seite, sie hat nicht immer den Fokus. true = verbraucht, Loslassen gehoert dazu
var CODE = { Up: 38, Down: 40, Left: 37, Right: 39, Select: 13, Back: 461 };
Menue.prototype.taste = function (addr, name, down) {
  var o = this.offen, k = addr + name, u = this.unten || (this.unten = {}); if (!down) { var war = u[k]; delete u[k]; return !!war; }
  if (!this.tasten || !CODE[name] || !o || !o.da || !o.strom) return false;
  u[k] = true; o.strom.write('data: taste ' + CODE[name] + '\n\n'); return true;
};
// Meldung der Seite: { token, was: da | zu | wahl | steht, i }, steht: Auswahl per Taste oder Zeiger geaendert. false = gehoert zu keinem offenen Menue
Menue.prototype.meldung = function (m) {
  var o = this.offen; if (!o || !m || m.token !== o.token) return false;
  if (m.was === 'da') { if (!o.da) { o.da = true; clearTimeout(o.uhr); this.log('[menue] offen nach ' + (Date.now() - o.t) + ' ms' + (o.druck ? ', ab Druck ' + (Date.now() - o.druck) + ' ms' : '')); } return true; }
  if (m.was === 'steht') { if (o.rad && (m.i === -1 || Number.isInteger(m.i) && o.punkte[m.i])) o.i = m.i; return true; }
  if (m.was === 'wahl' && Number.isInteger(m.i) && o.punkte[m.i] && o.punkte[m.i].aktiv) return true;
  clearTimeout(o.uhr); this.offen = null;
  if (m.was === 'wahl') { var p = Number.isInteger(m.i) && o.punkte[m.i]; if (!p) return false; this.log('[menue] gewaehlt', p.label); this.starte(p); } else this.log('[menue] geschlossen');
  return true;
};
module.exports = { CODE: CODE, Menue: Menue, APP: APP };
