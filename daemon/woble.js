'use strict';
// Wecken per Siri Remote, siehe docs/notizen.md (Messung 22.12.2026 01:06).
// Die Remote sendet als Herstellerdaten der Firma 0x004C (Apple):
//   07 0D 02 14 03 02 <Adresse> ..  Suchsignal: sofort bei Tastendruck, aber auch rund 20 s lang nach jeder Trennung
//   07 11 08 ..                     Ruhesignal: danach alle paar Sekunden ohne Tastendruck. Darauf NICHT filtern.
// Index 5 im Chipfilter (Android-APCF, HCI 0xFD57) weckt beim Suchsignal. Der Chip vergisst ihn bei jedem HCI_Reset,
// darum neu setzen, wenn sich der hcifilter-Socket verbindet und wenn der TV wieder "Active" wird.
// Beim Ausschalten bleibt der LG erst WACH ms in Active Standby (Bild, Ton, Geraete aus) und die Remote verbunden:
// Ein/Aus kommt direkt an und schaltet sofort ein (taste()). Danach: Remote aus der Filterliste des Chips nehmen, trennen und den Tiefschlaf
// ueber daemon/schlaf (Datei HALTEN) verzoegern, bis ihre Suche vorbei ist. Sonst weckt sie den TV von selbst.
// Mehrere Remotes (hoechstens MAX): je Adresse ein eigener Index ab 5, gesperrt und getrennt werden sie nacheinander.
// 1. Gen (schwarz): 8A 07 <Produkt> 02 02 <Adresse>, nur nach einem Tastendruck, sonst schweigt sie (gemessen 22.12.2026).
// In der Datei remote-adresse steht sie mit der Endung "/1".
// Dauerhaft gesperrte Remotes (sperren.js) stehen weder in der Filterliste noch im Weckfilter. LGs Stack traegt sie nach jedem
// Neustart und Tiefschlaf selbst wieder ein, darum nimmt herein() sie jedes Mal heraus und raus() trennt sie, wenn sie schneller war.
// Abschalten: Datei "weckfilter-aus".
var fs = require('fs');
var spawn = require('child_process').spawn;
var splitJson = require('./atvkeys').splitJson;

var URL = 'luna://com.webos.service.bluetooth2/adapter/internal/sendHciCommand';
var HALTEN = '/tmp/siriremote-halten', WACH = 120000;
var ALT = 'Zustand gewechselt', MAX = 3, NIEMAND = '00:00:00:00:00:00';
var CLEAR = [[1, 1, 5], [1, 1, 6], [1, 1, 7]]; // Fehler hier egal: Nach einem Reset gibt es den Index noch nicht
function param(i) { return [1, 0, i, 32, 0, 32, 0, 0, 129, 0, 0, 0, 0, 0, 0, 0, 0]; }
function bytes(a) { return /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(a || '') ? a.split(':').map(function (x) { return parseInt(x, 16); }) : []; }
// Filterbefehle; mit Adresse trifft das Muster nur diese eine Remote
function setCmds(list, gen1) {
  list = [].concat(list || []); if (!list.length) list = [null];
  return list.reduce(function (r, a, n) {
    var d = [7, 13, 2, 20, 3], g1 = gen1 && gen1[a]; if (bytes(a).length) d = d.concat(2, bytes(a));
    if (g1) d = [138, 7, 0, 2, 2].concat(bytes(a)); // Produkt mit Maske 0: gilt fuer beide schwarzen; Maske braucht vorn 2 Bytes fuer die Firma
    return r.concat([param(5 + n), [6, 0, 5 + n, 76, 0].concat(d, g1 ? [255, 255] : [], d.map(function (x, i) { return g1 && i === 2 ? 0 : 255; }))]);
  }, []);
}

// Ein Befehl, cb(fehler). luna-send -i laeuft weiter, darum nach der ersten Antwort beenden.
// params: Liste fuer 0xFD57 oder { ogf, ocf, parameters }
function lunaHci(params, cb) {
  if (Array.isArray(params)) params = { ogf: 63, ocf: 343, parameters: params };
  var buf = '', done = false, p = spawn('luna-send', ['-i', URL, JSON.stringify(params)]);
  function end(err) { if (done) return; done = true; clearTimeout(t); p.kill(); cb(err); }
  var t = setTimeout(function () { end('keine Antwort'); }, 3000);
  p.stdout.on('data', function (d) {
    var r = splitJson(buf + d.toString()); buf = r.rest;
    if (!r.items.length) return;
    var m; try { m = JSON.parse(r.items[0]); } catch (e) { return end(e.message); }
    end(m.returnValue === true ? null : (m.errorText || 'abgelehnt'));
  });
  p.on('error', function (e) { end(e.message); });
  p.on('exit', function () { end('luna-send beendet'); });
}

// o: hci, log, off (Pfad der Abschaltdatei), handle(adresse), halten (Datei), such (ms), delay, retry, tries
function Arm(o) {
  this.hci = o.hci || lunaHci; this.log = o.log; this.off = o.off; this.halten = o.halten || HALTEN;
  this.delay = o.delay === undefined ? 1500 : o.delay; this.retry = o.retry || 2000; this.tries = o.tries || 5;
  this.handle = o.handle || function () { return null; }; this.such = o.such || 24000;
  this.dauer = o.dauer || function () { return false; }; this.pause = o.pause || function () { return false; }; this.raeumt = {}; this.wurf = {}; this.ruhe = o.ruhe || 30000; // dauer: gesperrt? pause: Kopplung laeuft
  this.addrs = []; this.gen1 = {}; this.socket = false; this.active = null; this.run = 0; this.timer = null; this.zu = false; this.gesperrt = false; this.sperren = {}; this.bis = 0; // sperren: Versuche je Adresse
  // offen: Remote fehlt vielleicht in der Filterliste des Chips. Nach einem Neustart des Dienstes unbekannt, darum true.
  // Ohne diese Pruefung bliebe sie ausgesperrt (22.12.2026 01:48 bis 01:56).
  this.offen = true; this.merk = o.merk;
  this.ruht = 0; this.epoche = 0; this.fehl = 0; this.chipNeu = false; this.trennT = null; this.verb = {}; this.suchzeit = o.suchzeit === undefined ? 22000 : o.suchzeit; // siehe schlafgang()
  // immer (webOS 4): Mit Quick Start+ bleibt der LG in Active Standby und schlaeft nicht (C9, 28.12.2026: Kernel-Uhr lief 9 h ohne Pause). Der Weckfilter im Chip
  // nuetzt dann nichts, und die ausgesperrte Remote kommt nicht durch. Darum nach ihrer Suche wieder zulassen (oeffne) und selbst einschalten. Filter trotzdem jedes Mal neu setzen
  this.immer = !!o.immer; this.nach = o.nach; this.bereit = false; this.oeffTimer = null; this.anT = 0; this.zst = '';
  this.pausezeit = o.pausezeit || function () { return null; }; this.takt = o.takt || 30000; this.uhr = o.uhr || function () { return new Date(); }; // pausezeit: LGs Tiefschlaf-Fenster { von, bis } in Minuten
  this.wach = o.wach === undefined ? WACH : o.wach; this.wachTimer = null; this.standby = false; this.wunsch = false; this.ein = o.ein || function () {};
  if (this.merk) try { var g = this.gen1; this.addrs = fs.readFileSync(this.merk, 'utf8').split(/\s+/).map(function (x) { var p = x.split('/'); if (p[1] === '1') g[p[0]] = true; return p[0]; }).filter(function (a) { return bytes(a).length; }).slice(0, MAX); this.keine = !this.addrs.length; } catch (e) {} // leere Datei: bewusst keine Remote
}
Arm.prototype.aus = function () { return !!(this.off && fs.existsSync(this.off)); };
// Entkoppelte Remote vergessen und den Weckfilter ohne sie neu setzen. Bleibt keine, gibt es auch kein Muster: Eines ohne
// Adresse wuerde den LG bei jeder Siri Remote auf Suche wecken, auch bei der, die gerade zurueck an den Apple TV geht.
Arm.prototype.vergiss = function (a) {
  if (this.addrs.indexOf(a) < 0) return;
  this.addrs = this.addrs.filter(function (x) { return x !== a; }); delete this.gen1[a]; this.keine = !this.addrs.length;
  this.schreibe(); this.log('[weckfilter] vergesse', a);
  if (this.socket) { this.run++; clearTimeout(this.timer); this.plan(this.run, 1, this.delay); }
};
// Neue Remote merken; sind schon MAX bekannt, faellt die aelteste nicht verbundene heraus
Arm.prototype.merke = function (a, gen) {
  var self = this; if (gen === 1) this.gen1[a] = true;
  if (this.addrs.length >= MAX) { var alt = this.addrs.filter(function (x) { return !self.handle(x); })[0] || this.addrs[0]; this.log('[weckfilter] vergesse', alt); this.addrs = this.addrs.filter(function (x) { return x !== alt; }); }
  this.addrs.push(a); this.keine = false; this.schreibe();
};
Arm.prototype.schreibe = function () { var g = this.gen1; if (this.merk) try { fs.writeFileSync(this.merk, this.addrs.map(function (x) { return x + (g[x] ? '/1' : ''); }).join('\n')); } catch (e) {} };
Arm.prototype.hatDauer = function () { return this.addrs.some(this.dauer); };
// Gesperrte Remote aus der Filterliste nehmen und trennen. Kommt sie trotzdem wieder, nach 5 Versuchen Pause; ihre Tasten verwirft server.js.
Arm.prototype.raus = function (a) {
  var self = this, w = this.wurf[a] || (this.wurf[a] = { n: 0 }); if (!this.socket || this.ruht || this.pause()) return;
  if (this.raeumt[a]) { this.raeumt[a] = 2; return; } // laeuft schon: danach noch einmal
  this.raeumt[a] = 1;
  function ende(ms) { self.spaeter(ms, function () { var noch = self.raeumt[a] === 2; self.raeumt[a] = 0; if (self.dauer(a) && (noch || self.handle(a))) self.raus(a); else w.n = 0; }); }
  this.liste(18, a, function (fehler) {
    if (fehler === ALT) { self.raeumt[a] = 0; return; }
    if (!self.dauer(a)) { self.raeumt[a] = 0; return self.zu ? undefined : self.liste(17, a, function () {}); } // inzwischen freigegeben
    var h = parseInt(self.handle(a), 16); if (isNaN(h)) { var noch = self.raeumt[a] === 2; self.raeumt[a] = 0; w.n = 0; if (noch) self.raus(a); return; }
    self.hci({ ogf: 1, ocf: 6, parameters: [h & 255, h >> 8, 0x13] }, function (err) { self.log('[sperren] getrennt', a, err || ''); ende(++w.n % 5 ? 2000 : self.ruhe); });
  });
};
Arm.prototype.spaeter = function (ms, f) { var t = setTimeout(f, ms); if (t.unref) t.unref(); };
// Nach dem Sperren oder Freigeben: Filterliste und Weckfilter anpassen
Arm.prototype.geaendert = function (a) {
  if (!this.socket || this.ruht) return; // go() holt es nach, sobald der Filter wieder da ist
  if (this.dauer(a)) this.raus(a); else if (this.zu) this.offen = true; else this.liste(17, a, function () {});
  this.run++; clearTimeout(this.timer); this.plan(this.run, 1, this.delay);
};
// Nach einer Kopplung: waehrenddessen blieb die Filterliste in Ruhe
Arm.prototype.nachholen = function () { if (this.socket && !this.zu && !this.pause() && this.hatDauer()) this.herein(); };
// Bei jeder link-Meldung von remote.js aufrufen (Stand einer Remote, address null: nur der Socket)
Arm.prototype.link = function (l) {
  if (l.address) { if (this.verb[l.address] && !l.connected) this.trennT = laufzeit(); this.verb[l.address] = !!l.connected; }
  var up, a = l.address, neu = a && this.addrs.indexOf(a) < 0; if (neu) this.merke(a, l.gen);
  if (!this.ruht && a && l.socket && l.connected && this.dauer(a)) this.raus(a);
  // Beim Einschlafen und Neustart nur merken. Startet Bluetooth dabei neu, ist das Muster weg: dann nur das noch einmal setzen, siehe go()
  else if (this.ruht) { up = !!l.socket; if (up !== this.socket) { this.socket = up; if (up) this.chipNeu = true; this.run++; clearTimeout(this.timer); if (up && this.ruht === 1) this.plan(this.run, 1, 200); } return; }
  // Nach Ablauf der Haltezeit ist es ein Weckdruck (die Meldung "Active" kommt spaeter als die Verbindung): nicht trennen
  else if (this.zu && l.connected && this.gesperrt && (this.sperren[a] || 0) < 3 && Date.now() < this.bis) { this.log('[weckfilter] Remote kam zurueck, trenne erneut', a); this.sperre(a); }
  up = !!l.socket; if (up === this.socket && !(neu && up)) return;
  this.socket = up; this.run++; clearTimeout(this.timer);
  if (up) this.plan(this.run, 1, this.delay);
};
// Bei jeder Antwort von tvpower/power/getPowerState aufrufen. Der erste Wert ist nur der Anfangsstand.
// proc: laufender Uebergang, z. B. "Prepare Active Standby" schon waehrend st noch "Active" ist.
Arm.prototype.power = function (st, proc) {
  var ab = st === 'Active Standby' || /^(Request|Prepare) (Active Standby|Power Off)$/.test(proc || '');
  // active null: Dienst startet, waehrend der LG schon im Standby ist (so nach einem Stromausfall)
  if (ab && this.active !== false && !this.zu && !this.aus()) { this.zu = true; this.gesperrt = false; this.sperren = {}; this.wunsch = false; this.warte(); }
  this.standby = st === 'Active Standby' && !proc;
  if (this.immer && this.zu && st + proc !== this.zst) {
    this.zst = st + proc; this.log('[weckfilter] Zustand', st, proc || '');
    // Tiefschlaf ohne Vorwarnung, Remote noch verbunden: Filter loeschen, sonst weckt ihre Suche den LG sofort wieder. Beim naechsten Einschalten kommt er neu
    // Lieber taub als von selbst an: Dann weckt nur die Magic Remote, beim naechsten Einschalten ist alles wieder da
    if (/Suspend/.test(st + proc) && !this.ruht && !this.chipNeu && (this.bereit || this.sucht())) {
      if (!this.bereit) this.log('[weckfilter] LG schlaeft ein, bevor die Remote ruhig ist: Muster geloescht, sie weckt ihn dieses Mal nicht');
      this.bereit = false; this.chipNeu = true; this.run++; clearTimeout(this.timer); CLEAR.forEach(function (c) { this.hci(c, function () {}); }, this); this.oeffneBald();
    }
  }
  if (this.immer && this.schlafgang(st, proc || '')) return;
  if (this.standby && this.wunsch) this.schalteEin();
  if (ab) return; // Chip laeuft weiter
  var act = st !== 'Suspend' && st !== 'Power Off' && st !== 'Reboot', was = this.active; // auch "Screen Saver" und "Screen Off" sind an
  if (act && this.zu) { this.zu = false; this.frei(was !== false); if (this.immer && was !== false) this.neu(4000); }
  if (act === was) return;
  this.active = act;
  if (!act) { this.run++; clearTimeout(this.timer); this.wachEnde(); return; }
  if (was === false && this.socket) { this.run++; clearTimeout(this.timer); this.plan(this.run, 1, this.delay); }
};
// webOS 4: Ab "Prepare Suspend" keine Aenderung an der Filterliste und keine Zeitgeber mehr. 1 = nur das Weckmuster darf noch gesetzt werden (Bluetooth
// startete am 29.12.2026 genau dann neu), 2 = gar nichts. Laufende Antworten erkennen an der Epoche, dass sie veraltet sind. true = power() ist fertig
Arm.prototype.schlafgang = function (st, proc) {
  var alt = this.ruht, r = /^(Suspend|Power Off|Reboot)$/.test(st) || st === 'Active Standby' && proc === 'Prepare Power Off' ? 2 : proc === 'Prepare Suspend' ? Math.max(1, alt) : alt && st === 'Active Standby' && proc ? alt : 0;
  if (!r && !alt) { if (this.chipNeu && st === 'Active Standby' && !proc) { this.chipNeu = false; this.neu(500); } return false; }
  if (r === alt) return r === 2; this.ruht = r;
  if (r) {
    if (!alt) { this.epoche++; clearTimeout(this.oeffTimer); clearTimeout(this.reinTimer); this.wachEnde(); this.bereit = false; this.wunsch = false; this.offen = true; }
    if (r === 2) { this.run++; clearTimeout(this.timer); this.active = false; this.standby = false; }
    return r === 2;
  }
  // Doch nicht eingeschlafen: Muster erneuern, falls der Chip neu ist, und die Remote spaeter wieder zulassen
  if (st === 'Active Standby' && this.zu) { if (this.chipNeu) this.neu(500); this.oeffneBald(); }
  this.chipNeu = false; return false;
};
// Filterliste des Chips aendern (ocf 18 = Remote raus, 17 = rein). Geht nur direkt nach einem Abbruch des
// Verbindungsaufbaus (ocf 14), den LGs Stack sofort neu startet. Darum beides mehrfach gleichzeitig in die Warteschlange.
Arm.prototype.liste = function (ocf, addr, cb) {
  // cb(fehler): ALT = Zustand hat gewechselt, sonst nur auf webOS 4 und nur, wenn Luna keinen der 15 Befehle annahm. Was der Chip daraus macht, sagt Luna nicht
  var self = this, a = bytes(addr).reverse(), n = 5, ep = this.epoche, gut = 0, letzter = null;
  if (!a.length) return cb();
  (function runde() {
    if (self.ruht || ep !== self.epoche) return cb(ALT);
    if (!n--) return cb(gut || !self.immer ? null : letzter || 'keine Antwort');
    var k = 6; function f() { if (!--k) runde(); } function g(err) { if (err) letzter = err; else gut++; f(); }
    for (var i = 0; i < 3; i++) { self.hci({ ogf: 8, ocf: 14, parameters: [] }, f); self.hci({ ogf: 8, ocf: ocf, parameters: [0].concat(a) }, g); }
  })();
};
// Verbunden oder in den letzten 22 s getrennt: Ihre Suche (rund 20 s) traefe das Muster. Laufzeit statt Uhrzeit, die kann springen
function laufzeit() { var h = process.hrtime(); return h[0] * 1000 + h[1] / 1e6; }
Arm.prototype.sucht = function () { var self = this; return this.addrs.some(function (a) { return self.handle(a); }) || this.trennT !== null && laufzeit() - this.trennT < this.suchzeit; };
Arm.prototype.wachEnde = function () { clearTimeout(this.wachTimer); this.wachTimer = null; };
Arm.prototype.warte = function () {
  var self = this; if (!this.wach) return this.sperre();
  this.halte(this.wach); this.log('[weckfilter] aus, Remote bleibt noch', this.wach / 1000, 's verbunden');
  this.wachTimer = setTimeout(function () { self.wachTimer = null; self.sperre(); }, this.wach);
};
Arm.prototype.schalteEin = function () { this.wunsch = false; this.log('[weckfilter] Ein/Aus im Standby, schalte ein'); this.ein(); };
// Taste der Siri Remote. true = verbraucht: Bei ausgeschaltetem LG geht nichts an ihn, nur Ein/Aus schaltet ein.
Arm.prototype.taste = function (ev) {
  if (!this.zu || !ev.down) return false; // Loslassen immer weitergeben
  if (this.bereit) { this.weck(); return true; }
  if (ev.name === 'Power' && this.wachTimer) { if (this.standby) this.schalteEin(); else this.wunsch = true; }
  return true;
};
Arm.prototype.halte = function (extra) { this.bis = Date.now() + this.such + (extra || 0); try { fs.writeFileSync(this.halten, String(this.bis)); } catch (e) { this.log('[weckfilter]', e.message); } };
// nur: eine Adresse, sonst alle
Arm.prototype.sperre = function (nur) {
  if (this.ruht) return; var self = this, ep = this.epoche, l = nur ? [nur] : this.addrs.slice(); this.gesperrt = true; this.offen = true; this.halte();
  (function next() {
    var a = l.shift(); if (!self.zu || ep !== self.epoche) return; if (!a) { if (self.immer) { self.neu(500); self.oeffneBald(); } return; }
    self.sperren[a] = (self.sperren[a] || 0) + 1;
    self.liste(18, a, function (fehler) {
      if (fehler === ALT) return; if (fehler) self.log('[weckfilter] nicht gesperrt', a, fehler); // trotzdem trennen
      if (!self.zu) return self.dauer(a) ? next() : self.liste(17, a, function () {}); // inzwischen wieder an
      var h = parseInt(self.handle(a), 16); if (isNaN(h)) { self.log('[weckfilter] gesperrt, war nicht verbunden', a); return next(); }
      self.hci({ ogf: 1, ocf: 6, parameters: [h & 255, h >> 8, 0x13] }, function (err) { if (ep !== self.epoche) return; self.halte(); self.log('[weckfilter] gesperrt und getrennt', a, err || ''); next(); });
    });
  })();
};
// Nach echtem Suspend laesst go() sie wieder herein, sonst sofort.
Arm.prototype.frei = function (ohneSuspend) {
  var self = this; this.wachEnde(); clearTimeout(this.oeffTimer); clearTimeout(this.reinTimer); this.fehl = 0; this.bereit = false; this.wunsch = false; try { fs.unlinkSync(this.halten); } catch (e) {}
  if (ohneSuspend && this.offen) this.herein();
};
Arm.prototype.herein = function () {
  var self = this, l = this.addrs.slice(); if (!l.length || this.ruht) return; clearTimeout(this.reinTimer);
  (function next() {
    if (self.zu || self.ruht) return;
    var a = l.shift(), frei = self.addrs.filter(function (x) { return !self.dauer(x); });
    if (!a) { self.offen = false; self.fehl = 0; self.addrs.forEach(function (x) { if (self.dauer(x) && self.handle(x)) self.raus(x); }); return self.log('[weckfilter] zugelassen', frei.join(' ') || 'keine', frei.length < self.addrs.length ? '| gesperrt ' + self.addrs.filter(self.dauer).join(' ') : ''); }
    self.liste(self.dauer(a) ? 18 : 17, a, function (fehler) {
      if (!fehler) return next(); self.offen = true; if (fehler === ALT) return;
      self.log('[weckfilter] nicht zugelassen', a, fehler); if (++self.fehl > 5) return; // sonst bliebe sie ausgesperrt: 2, 4, 8, 16, 32 s spaeter noch einmal
      self.reinTimer = setTimeout(function () { if (!self.zu && self.socket) self.herein(); }, self.retry * Math.pow(2, self.fehl - 1));
    });
  })();
};
// Minuten bis zum Tiefschlaf-Fenster des LG, 0 = mittendrin (LG schaltet 60 s frueher um), null = unbekannt
Arm.prototype.bisPause = function () {
  var z = this.pausezeit(), d, jetzt, v; if (!z) return null; if (z.von === z.bis) return 0; d = this.uhr(); jetzt = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; v = (z.von - 1 + 1440) % 1440;
  if ((jetzt - v + 1440) % 1440 < (z.bis - v + 1440) % 1440) return 0; return (v - jetzt + 1440) % 1440;
};
// Erst wenn die Suche nach dem Trennen sicher vorbei ist und kein Tiefschlaf bevorsteht: Beim Einschlafen risse die Verbindung ab, die Remote suchte 20 s und weckte
// den LG von selbst. Schlaeft er wirklich, steht auch dieser Zeitgeber, dann gilt der Weckfilter. Fenster unbekannt (ohne Always-on): 15 min warten. Der LG schlaeft gleich,
// nur nach der Pixelpflege erst nach rund 4 min. Kaeme die Remote vorher zurueck, muesste das Muster weg und sie weckte ihn nicht (29.12.2026, 11:55)
Arm.prototype.oeffneBald = function () {
  if (this.ruht) return; var self = this, p = this.bisPause(), nach = this.nach || (p === null ? 900000 : 8000); clearTimeout(this.oeffTimer);
  this.oeffTimer = setTimeout(function () {
    if (!self.zu) return; var p = self.bisPause(); if (Date.now() < self.bis || !self.standby || p !== null && p < 6) return self.oeffneBald(); self.oeffne();
  }, Math.max(p !== null && p < 6 ? this.takt : 1000, this.bis - Date.now() + nach));
};
Arm.prototype.oeffne = function () {
  if (this.ruht) return; var self = this, ep = this.epoche, l = this.addrs.filter(function (a) { return !self.dauer(a); }); this.gesperrt = false;
  (function next() {
    if (!self.zu || ep !== self.epoche) return; var a = l.shift();
    if (a) return self.liste(17, a, function (fehler) {
      if (!fehler) return next(); if (fehler === ALT) return; self.gesperrt = true; self.log('[weckfilter] im Standby nicht zugelassen', a, fehler); if (++self.fehl <= 5) self.oeffneBald();
    });
    self.fehl = 0;
    self.bereit = true; self.log('[weckfilter] LG ist wach geblieben, jede Taste schaltet ein'); self.wache();
  })();
};
// Vor dem Tiefschlaf wieder trennen
Arm.prototype.wache = function () {
  var self = this; clearTimeout(this.oeffTimer);
  this.oeffTimer = setTimeout(function () {
    if (!self.zu || !self.bereit) return; var p = self.bisPause(); if (p === null || p >= 4) return self.wache();
    self.log('[weckfilter] LG schlaeft gleich, Remote wird getrennt'); self.bereit = false; self.sperren = {}; self.sperre();
  }, this.takt);
};
Arm.prototype.weck = function () {
  if (Date.now() - this.anT < 5000) return; this.anT = Date.now(); this.log('[weckfilter] Tastendruck bei ausgeschaltetem LG, schalte ein');
  if (this.standby) this.ein(); else this.wunsch = true;
};
Arm.prototype.neu = function (ms) { if (!this.socket) return; this.run++; clearTimeout(this.timer); this.plan(this.run, 1, ms); };
Arm.prototype.plan = function (run, n, ms) {
  var self = this; this.timer = setTimeout(function () { self.go(run, n); }, ms);
};
Arm.prototype.go = function (run, n) {
  var self = this;
  function rein() { var g = self.hatDauer(); if ((self.offen || g) && !self.zu && !(g && self.pause())) self.herein(); }
  if (this.ruht === 2) return;
  // Waehrend des Einschlafens nur, wenn keine Remote verbunden ist: Ihre Suche nach dem Trennen traefe sonst gleich das Muster und weckte den LG
  if (this.ruht && this.sucht()) return this.log('[weckfilter] Remote noch nicht ruhig, kein Muster mehr vor dem Tiefschlaf');
  if (this.aus()) { this.log('[weckfilter] abgeschaltet'); rein(); return; }
  // Alle gesperrt: ein Muster, das nie passt. Ohne eigenes Muster setzt hcifilter.so beim Tiefschlaf seines, dort mit allen Remotes
  var frei = this.addrs.filter(function (a) { return !self.dauer(a); }), all = this.keine ? CLEAR : CLEAR.concat(setCmds(this.addrs.length && !frei.length ? [NIEMAND] : frei, this.gen1));
  function step(i) {
    if (run !== self.run) return; // Chip inzwischen neu gestartet oder zu
    if (i === all.length) { self.log('[weckfilter] gesetzt', self.addrs.length ? (frei.length ? 'mit Adresse ' + frei.join(' ') : 'fuer niemanden, alle gesperrt') : self.keine ? 'leer, keine Remote gekoppelt' : 'ohne Adresse'); rein(); return; }
    self.hci(all[i], function (err) {
      if (run !== self.run) return;
      if (!err || i < CLEAR.length) return step(i + 1);
      self.log('[weckfilter] Versuch', n, err);
      if (n < self.tries) self.plan(run, n + 1, self.retry);
    });
  }
  step(0);
};

module.exports = { Arm: Arm, CLEAR: CLEAR, setCmds: setCmds };
