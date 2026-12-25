'use strict';
// RTSP-Empfaenger fuer die Tuerkamera: H.264 (und PCMA, wenn vorhanden) ueber die eine TCP-Verbindung. Ohne Anmeldung, nur lesen.
var net = require('net'), url = require('url'), START = Buffer.from([0, 0, 0, 1]), MAX = 4 * 1024 * 1024;

// SDP -> { video: { spur, pt, sps: [Buffer] }, ton: { spur, pt } oder null }; spur ist die Adresse fuer SETUP
function sdp(text, basis) {
  var o = { video: null, ton: null }, m = null, all = '*';
  function spur(c) { return !c || c === '*' ? basis : /^rtsp:/i.test(c) ? c : basis.replace(/\/?$/, '/') + c; }
  text.split(/\r?\n/).forEach(function (z) {
    var t = /^m=(\w+) \d+ \S+ ([\d ]+)/.exec(z), r;
    if (t) { m = { art: t[1], pts: t[2].trim().split(' ').map(Number), spur: spur(all), sps: [] }; return; }
    if (z.indexOf('a=control:') === 0) { if (m) m.spur = spur(z.slice(10).trim()); else all = z.slice(10).trim(); return; }
    if (!m) return;
    if ((r = /^a=rtpmap:(\d+) ([\w-]+)\/(\d+)/.exec(z))) {
      if (m.art === 'video' && /^h264$/i.test(r[2]) && !o.video) { m.pt = +r[1]; o.video = m; }
      if (m.art === 'audio' && /^pcma$/i.test(r[2]) && r[3] === '8000' && !o.ton) { m.pt = +r[1]; o.ton = m; }
    } else if ((r = /^a=fmtp:(\d+) .*sprop-parameter-sets=([^;\s]+)/.exec(z)) && m.art === 'video') m.sps = r[2].split(',').map(function (x) { return Buffer.from(x, 'base64'); }).filter(function (b) { return b.length; });
    if (m.art === 'audio' && !o.ton && m.pts.indexOf(8) >= 0) { m.pt = 8; o.ton = m; } // 8 = PCMA, auch ohne rtpmap
  });
  return o;
}
// RTP -> { pt, nr, zeit, ende, daten } oder null
function rtp(b) {
  if (b.length < 12 || b[0] >> 6 !== 2) return null; var i = 12 + (b[0] & 15) * 4, e = b.length;
  if (b[0] & 16) { if (b.length < i + 4) return null; i += 4 + b.readUInt16BE(i + 2) * 4; } if (b[0] & 32) e -= b[b.length - 1]; if (i >= e) return null;
  return { pt: b[1] & 127, nr: b.readUInt16BE(2), zeit: b.readUInt32BE(4), ende: !!(b[1] & 128), daten: b.slice(i, e) };
}
// RTP-Pakete -> ganze Bilder. bild(Buffer im Annex-B-Format, istSchluesselbild)
function Bilder(sps, bild) { this.sps = sps; this.bild = bild; this.l = []; this.fu = null; this.zeit = null; this.nr = null; this.los = false; }
Bilder.prototype.paket = function (p) {
  var d = p.daten, t = d[0] & 31, i, n; if (this.nr !== null && p.nr !== (this.nr + 1 & 65535)) this.fu = null; this.nr = p.nr;
  if (this.zeit !== null && p.zeit !== this.zeit) this.fertig(); this.zeit = p.zeit;
  if (t >= 1 && t <= 23) this.l.push(d);
  else if (t === 24) for (i = 1; i + 2 < d.length; i += 2 + n) { n = d.readUInt16BE(i); if (!n || i + 2 + n > d.length) break; this.l.push(d.slice(i + 2, i + 2 + n)); }
  else if (t === 28 && d.length > 2) {
    if (d[1] & 128) this.fu = [Buffer.from([d[0] & 224 | d[1] & 31])]; if (this.fu) { this.fu.push(d.slice(2)); if (d[1] & 64) { this.l.push(Buffer.concat(this.fu)); this.fu = null; } }
  }
  if (p.ende) this.fertig();
};
Bilder.prototype.fertig = function () {
  var l = this.l, o = []; this.l = []; if (!l.length) return; function hat(t) { return l.some(function (n) { return (n[0] & 31) === t; }); }
  var idr = hat(5); if (!this.los) { if (!idr) return; this.los = true; }
  if (idr && !hat(7)) l = this.sps.concat(l); l.forEach(function (n) { o.push(START, n); }); this.bild(Buffer.concat(o), idr);
};

// o: url, log, info(sdp), bild(buf, idr), ton(buf), ende(Text oder null)
function Strom(o) {
  var self = this, u = url.parse(o.url); this.o = o; this.b = Buffer.alloc(0); this.nr = 0; this.offen = null; this.sitzung = ''; this.basis = o.url; this.zuEnde = false;
  this.s = net.connect({ host: u.hostname, port: +u.port || 554 }); this.s.setNoDelay(true);
  this.s.on('error', function (e) { self.ende(e.code || e.message); }); this.s.on('close', function () { self.ende('Verbindung getrennt'); });
  this.s.on('connect', function () { self.frage('OPTIONS', o.url, {}, function () { self.frage('DESCRIBE', o.url, { Accept: 'application/sdp' }, function (r) { self.spuren(r); }); }); });
  this.s.on('data', function (d) { try { self.daten(d); } catch (e) { self.ende(e.message); } });
}
Strom.prototype.frage = function (was, wo, kopf, cb) {
  var z = [was + ' ' + wo + ' RTSP/1.0', 'CSeq: ' + ++this.nr, 'User-Agent: siriremote']; if (this.sitzung) z.push('Session: ' + this.sitzung);
  Object.keys(kopf).forEach(function (k) { z.push(k + ': ' + kopf[k]); }); this.offen = cb; this.s.write(z.join('\r\n') + '\r\n\r\n');
};
Strom.prototype.spuren = function (r) {
  var self = this, o = this.o, s = sdp(r.text, r.kopf['content-base'] || o.url); if (!s.video) return this.ende('kein H.264'); o.info(s);
  this.b264 = new Bilder(s.video.sps, o.bild); this.spur = s;
  function t(k) { return { Transport: 'RTP/AVP/TCP;unicast;interleaved=' + k + '-' + (k + 1) }; }
  function spiel() { self.frage('PLAY', o.url, { Range: 'npt=0.000-' }, function () { self.t = setInterval(function () { self.frage('OPTIONS', o.url, {}, function () {}); }, 25000); }); }
  this.frage('SETUP', s.video.spur, t(0), function (r) { self.sitzung = (r.kopf.session || '').split(';')[0]; if (s.ton) self.frage('SETUP', s.ton.spur, t(2), spiel); else spiel(); });
};
Strom.prototype.daten = function (d) {
  this.b = this.b.length ? Buffer.concat([this.b, d]) : d; if (this.b.length > MAX) throw new Error('zu viele Daten');
  while (this.b.length && !this.zuEnde) {
    var b = this.b, n;
    if (b[0] === 36) { if (b.length < 4) return; n = 4 + b.readUInt16BE(2); if (b.length < n) return; this.b = b.slice(n); this.rtp(b[1], b.slice(4, n)); continue; }
    n = b.indexOf('\r\n\r\n'); if (n < 0) { if (b.length > 16384) throw new Error('Antwort ungueltig'); return; }
    var z = b.toString('latin1', 0, n).split('\r\n'), m = /^RTSP\/1\.\d (\d+)/.exec(z[0]), k = {}; z.slice(1).forEach(function (x) { var i = x.indexOf(':'); if (i > 0) k[x.slice(0, i).toLowerCase()] = x.slice(i + 1).trim(); });
    if (!m) throw new Error('Antwort ungueltig'); var l = +k['content-length'] || 0; if (l > 65536) throw new Error('Antwort zu lang'); if (b.length < n + 4 + l) return;
    this.b = b.slice(n + 4 + l); if (m[1] !== '200') throw new Error('RTSP ' + m[1]);
    var cb = this.offen; this.offen = null; if (cb) cb({ kopf: k, text: b.toString('utf8', n + 4, n + 4 + l) });
  }
};
Strom.prototype.rtp = function (kanal, b) {
  var p = rtp(b); if (!p || !this.spur) return; if (kanal === 0 && p.pt === this.spur.video.pt) this.b264.paket(p); else if (kanal === 2 && this.spur.ton && p.pt === this.spur.ton.pt) this.o.ton(p.daten);
};
Strom.prototype.ende = function (warum) { if (this.zuEnde) return; this.zuEnde = true; clearInterval(this.t); this.s.destroy(); this.o.ende(warum); };
// Von uns beendet: abmelden, ohne Meldung
Strom.prototype.zu = function () { if (this.zuEnde) return; this.zuEnde = true; clearInterval(this.t); if (this.sitzung) this.s.end('TEARDOWN ' + this.o.url + ' RTSP/1.0\r\nCSeq: ' + ++this.nr + '\r\nSession: ' + this.sitzung + '\r\n\r\n'); var s = this.s; setTimeout(function () { s.destroy(); }, 300); };
module.exports = { Strom: Strom, Bilder: Bilder, sdp: sdp, rtp: rtp };
