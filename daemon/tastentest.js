'use strict';
// Tastentest der Einrichtung: Solange er laeuft, kommen die Tasten der Siri Remotes nur auf der Seite an und wirken weder am LG
// noch am Apple TV (MENU ginge sonst zurueck, Ein/Aus schaltete aus). Die Seite meldet sich alle 2 s, sonst endet er von selbst.
function Tastentest(o) { this.log = o.log; this.ttl = o.ttl || 6000; this.lgAn = o.lgAn; this.bis = 0; this.unten = {}; }
Tastentest.prototype.aktiv = function () { return Date.now() < this.bis && this.lgAn(); }; // bei ausgeschaltetem LG muss Ein/Aus wirken
Tastentest.prototype.setze = function (an) {
  var war = this.aktiv(); this.bis = an ? Date.now() + this.ttl : 0;
  if (war !== this.aktiv()) this.log('[tastentest]', an ? 'an' : 'aus');
};
// true: Taste nicht weitergeben. Druck und Loslassen bleiben zusammen, auch wenn der Test dazwischen beginnt oder endet
Tastentest.prototype.schluckt = function (addr, ev) {
  var k = addr + ' ' + ev.name;
  if (ev.down) { if (this.aktiv()) this.unten[k] = true; else delete this.unten[k]; return !!this.unten[k]; }
  var s = !!this.unten[k]; delete this.unten[k]; return s;
};
module.exports = { Tastentest: Tastentest };
