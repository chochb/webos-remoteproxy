'use strict';
// Die App wurde im Homebrew Channel deinstalliert: Dann sollen auch Filter, Daemon und Dienst verschwinden, sonst blieben sie unsichtbar im TV.
// Gilt nur, wenn aus der App heraus eingerichtet wurde (Marke aus-app in der Sicherung). Beim Aktualisieren fehlt der App-Ordner kurz, deshalb
// muss er FEHLT_MS am Stueck weg sein. Fehlt auch der Homebrew Channel, ist wohl der ganze Speicher nicht da: dann nichts tun.
var fs = require('fs'), path = require('path'), M = require('./i18n').M;
var IDS = ['io.github.chochb.remoteproxy', 'siriremote.proxy'], FEHLT_MS = 180000, TAKT_MS = 20000, WARTET_MS = 600000; // zweite Kennung: bis 1.0.1
function Appweg(o) {
  this.o = o; this.seit = null; this.fertig = false; this.gesagt = false; this.takt = o.takt || TAKT_MS; this.fehlt = o.fehlt || FEHLT_MS;
  this.apps = o.apps || '/media/developer/apps/usr/palm/applications'; this.marke = o.marke || '/home/root/siriremote-sicherung/aus-app';
  this.hb = o.hb || '/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service'; this.jetzt = o.jetzt || Date.now;
}
// Beim Update aus Home Assistant nimmt aktualisieren.sh die Marke weg, solange es die App tauscht. Misslingt das und die App fehlt, bleibt der Rest
// trotzdem da. Ist die App wieder da, gilt die Marke wieder; frisch gehoert sie noch dem Skript.
Appweg.prototype.heile = function () {
  var w = this.marke + '.wartet', a = this.apps; try { if (Date.now() - fs.statSync(w).mtime.getTime() > WARTET_MS && fs.existsSync(path.join(a, IDS[0]))) fs.renameSync(w, this.marke); } catch (e) { if (e.code !== 'ENOENT') this.o.log('[app]', e.message); }
};
Appweg.prototype.weg = function () {
  var a = this.apps; return fs.existsSync(this.marke) && fs.existsSync(this.hb) && !IDS.some(function (i) { return fs.existsSync(path.join(a, i)); });
};
Appweg.prototype.pruefe = function () {
  if (this.fertig) return; this.heile(); if (!this.weg()) { this.seit = null; this.gesagt = false; return; }
  if (this.seit === null) { this.seit = this.jetzt(); this.o.log('[app] Die App fehlt, ohne Rueckkehr wird alles entfernt'); return; }
  // Erst im zweiten Takt melden: Beim Aktualisieren ist der Ordner nur kurz weg
  if (!this.gesagt) { this.gesagt = true; this.o.sagen(M('RemoteProxy wird in etwa 3 Minuten vollst\u00e4ndig entfernt. Zum Behalten die App wieder installieren.')); }
  if (this.jetzt() - this.seit < this.fehlt) return;
  try { this.o.entfernen(); this.fertig = true; this.o.sagen(M('RemoteProxy wird jetzt entfernt. Alle Fernbedienungen sind kurz weg.')); } catch (e) { this.o.log('[app] Entfernen noch nicht moeglich:', e.message); } // etwa mitten im Koppeln: naechster Takt
};
Appweg.prototype.start = function () { var self = this; this.uhr = setInterval(function () { self.pruefe(); }, this.takt); if (this.uhr.unref) this.uhr.unref(); return this; };
module.exports = { Appweg: Appweg, IDS: IDS };
