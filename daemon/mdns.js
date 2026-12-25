'use strict';
// Meldung im Netz (mDNS/DNS-SD): So zeigt Home Assistant den LG unter "Entdeckt" an. Nur ein Dienst, nur IPv4.
// Port 5353 teilen wir uns mit LGs avahi (reuseAddr).
var dgram = require('dgram'), os = require('os');
var GRUPPE = '224.0.0.251', PORT = 5353, A = 1, PTR = 12, TXT = 16, SRV = 33, ANY = 255, LISTE = '_services._dns-sd._udp.local';

function name(n) { return Buffer.concat(n.split('.').map(function (t) { t = Buffer.from(t); return Buffer.concat([Buffer.from([t.length]), t]); }).concat([Buffer.alloc(1)])); }
// Fragen eines Pakets -> [{ name, typ }]; Antworten und Unsinn -> []
function fragen(b) {
  var o = [], i = 12, n; if (b.length < 12 || b[2] & 0x80) return o;
  function lies() {
    var t = [], p = i, ende = 0, sprung = 0;
    for (;;) {
      var l = b[p]; if (l === undefined) throw new Error('kurz');
      if ((l & 0xc0) === 0xc0) { if (p + 2 > b.length || ++sprung > 10) throw new Error('Zeiger'); if (!ende) ende = p + 2; p = (l & 0x3f) << 8 | b[p + 1]; continue; }
      if (l & 0xc0 || p + 1 + l > b.length || t.length > 40) throw new Error('Name'); p++; if (!l) break; t.push(b.toString('utf8', p, p + l)); p += l;
    }
    i = ende || p; return t.join('.').toLowerCase();
  }
  try { for (n = Math.min(b.readUInt16BE(4), 50); n--;) { var x = lies(); if (i + 4 > b.length) break; o.push({ name: x, typ: b.readUInt16BE(i) }); i += 4; } } catch (e) {}
  return o;
}
function satz(n, typ, ttl, d) { var k = Buffer.alloc(10); k.writeUInt16BE(typ, 0); k.writeUInt16BE(typ === PTR ? 1 : 0x8001, 2); k.writeUInt32BE(ttl, 4); k.writeUInt16BE(d.length, 8); return Buffer.concat([name(n), k, d]); }
// d: { dienst: '_esphomelib._tcp', name, host (sonst name), port, txt: { a: 'b' } } -> Antwort mit allem; weg: Abmeldung (TTL 0)
function antwort(d, ip, weg) {
  var dienst = d.dienst + '.local', inst = d.name + '.' + dienst, host = (d.host || d.name) + '.local', kopf = Buffer.alloc(12), p = Buffer.alloc(6); kopf[2] = 0x84; kopf[7] = 5; p.writeUInt16BE(d.port, 4);
  var txt = Buffer.concat(Object.keys(d.txt).map(function (k) { var t = Buffer.from(k + '=' + d.txt[k]); return Buffer.concat([Buffer.from([t.length]), t]); }));
  function t(s) { return weg ? 0 : s; }
  return Buffer.concat([kopf, satz(LISTE, PTR, t(4500), name(dienst)), satz(dienst, PTR, t(4500), name(inst)), satz(inst, SRV, t(120), Buffer.concat([p, name(host)])), satz(inst, TXT, t(4500), txt), satz(host, A, t(120), Buffer.from(ip.split('.').map(Number)))]);
}
function gemeint(d, q) {
  var dienst = d.dienst + '.local', inst = d.name + '.' + dienst, z = {}; z[LISTE] = [PTR]; z[dienst] = [PTR]; z[inst.toLowerCase()] = [SRV, TXT]; z[((d.host || d.name) + '.local').toLowerCase()] = [A]; // fragen() liefert klein
  return q.some(function (f) { var t = z[f.name]; return t && (f.typ === ANY || t.indexOf(f.typ) >= 0); });
}
// Adresse des LG im Heimnetz: Kabel vor WLAN
function eigeneIp() { var n = os.networkInterfaces(), r = null; ['eth0', 'wlan0'].some(function (i) { return (n[i] || []).some(function (a) { return (a.family === 'IPv4' || a.family === 4) && !a.internal && (r = a.address); }); }); return r; }

// daten() -> d wie oben. Meldet sofort, auf Fragen und nach einem Wechsel der Adresse
function Meldung(o) { this.o = o; this.s = null; this.an_ = null; this.t = null; this.letzte = 0; }
Meldung.prototype.an = function () { var self = this; if (this.t) return this.sende(); this.pruefe(); this.t = setInterval(function () { self.pruefe(); }, 30000); };
Meldung.prototype.pruefe = function () { var ip = this.o.ip(); if (ip === this.an_ && this.s) return; this.zu(); if (ip) this.auf(ip); };
Meldung.prototype.auf = function (ip) {
  var self = this, s = this.s = dgram.createSocket({ type: 'udp4', reuseAddr: true }); this.an_ = ip;
  s.on('error', function (e) { self.o.log('[mdns]', e.message); if (self.s === s) self.zu(); });
  s.on('message', function (b) { if (self.s === s && gemeint(self.o.daten(), fragen(b)) && Date.now() - self.letzte > 250) self.sende(); });
  s.bind(PORT, function () {
    if (self.s !== s) return;
    try { s.addMembership(GRUPPE, ip); s.setMulticastInterface(ip); s.setMulticastTTL(255); s.setMulticastLoopback(true); } catch (e) { self.o.log('[mdns]', e.message); return self.zu(); }
    s.bereit = true; self.sende(); setTimeout(function () { if (self.s === s) self.sende(); }, 1000);
  });
};
Meldung.prototype.sende = function (weg, fertig) { if (!this.s || !this.s.bereit) return fertig && fertig(); this.letzte = Date.now(); this.s.send(antwort(this.o.daten(), this.an_, weg), PORT, GRUPPE, function () { if (fertig) fertig(); }); };
Meldung.prototype.zu = function () { var s = this.s; this.s = null; this.an_ = null; if (s) try { s.close(); } catch (e) {} };
// Abmelden, damit der LG unter "Entdeckt" verschwindet
Meldung.prototype.aus = function () { var self = this; if (!this.t) return; clearInterval(this.t); this.t = null; var s = this.s; this.sende(true, function () { if (self.s === s && !self.t) self.zu(); }); };
module.exports = { Meldung: Meldung, fragen: fragen, antwort: antwort, gemeint: gemeint, name: name, eigeneIp: eigeneIp };
