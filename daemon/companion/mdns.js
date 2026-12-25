'use strict';
// Minimale mDNS-Suche (RFC 6762) ohne npm-Pakete.
// Fragt von Port 5353 aus und hoert dort mit (Port geteilt, reuseAddr). Fragen von einem zufaelligen Port beantwortet der
// Apple TV dem C5 fast nie (23.12.2026: 0 von 21 Versuchen, ueber 5353 6 von 6). Ist 5353 nicht zu haben, bleibt nur der zufaellige Port.

var dgram = require('dgram'), os = require('os');

var TYPE = { A: 1, PTR: 12, TXT: 16, AAAA: 28, SRV: 33 };

function encodeName(name) {
  var parts = name.replace(/\.$/, '').split('.');
  var bufs = parts.map(function (p) {
    var b = Buffer.from(p, 'utf8');
    return Buffer.concat([Buffer.from([b.length]), b]);
  });
  bufs.push(Buffer.from([0]));
  return Buffer.concat(bufs);
}

function buildQuery(name, type) {
  var header = Buffer.alloc(12);
  header.writeUInt16BE(Math.floor(Math.random() * 65535), 0); // ID (Legacy Unicast: != 0 erlaubt)
  header.writeUInt16BE(1, 4); // QDCOUNT
  var q = Buffer.alloc(4);
  q.writeUInt16BE(type, 0);
  q.writeUInt16BE(1, 2); // IN
  return Buffer.concat([header, encodeName(name), q]);
}

function readName(buf, off) {
  var labels = [];
  var jumped = false;
  var end = off;
  var guard = 0;
  while (guard++ < 128) {
    var len = buf[off];
    if (len === 0) { off++; break; }
    if ((len & 0xc0) === 0xc0) {
      var ptr = ((len & 0x3f) << 8) | buf[off + 1];
      if (!jumped) end = off + 2;
      jumped = true;
      off = ptr;
      continue;
    }
    labels.push(buf.slice(off + 1, off + 1 + len).toString('utf8'));
    off += 1 + len;
  }
  return { name: labels.join('.'), next: jumped ? end : off };
}

function parse(buf) {
  var qd = buf.readUInt16BE(4);
  var total = buf.readUInt16BE(6) + buf.readUInt16BE(8) + buf.readUInt16BE(10);
  var off = 12;
  var i;
  for (i = 0; i < qd; i++) off = readName(buf, off).next + 4;
  var records = [];
  for (i = 0; i < total; i++) {
    var n = readName(buf, off);
    off = n.next;
    var type = buf.readUInt16BE(off);
    var rdlen = buf.readUInt16BE(off + 8);
    var rd = off + 10;
    var rec = { name: n.name, type: type };
    if (type === TYPE.PTR) rec.data = readName(buf, rd).name;
    else if (type === TYPE.SRV) rec.data = { port: buf.readUInt16BE(rd + 4), target: readName(buf, rd + 6).name };
    else if (type === TYPE.A) rec.data = [buf[rd], buf[rd + 1], buf[rd + 2], buf[rd + 3]].join('.');
    else if (type === TYPE.AAAA && rdlen === 16) { var h = []; for (var j = 0; j < 16; j += 2) h.push(buf.readUInt16BE(rd + j).toString(16)); rec.data = h.join(':'); }
    else if (type === TYPE.TXT) {
      var txt = {};
      var p = rd;
      while (p < rd + rdlen) {
        var l = buf[p];
        var s = buf.slice(p + 1, p + 1 + l).toString('utf8');
        var eq = s.indexOf('=');
        if (eq > 0) txt[s.slice(0, eq)] = s.slice(eq + 1);
        else if (s) txt[s] = true;
        p += 1 + l;
      }
      rec.data = txt;
    }
    records.push(rec);
    off = rd + rdlen;
  }
  return records;
}

function adressen() {
  var l = [], n = os.networkInterfaces();
  Object.keys(n).forEach(function (k) { n[k].forEach(function (a) { if ((a.family === 'IPv4' || a.family === 4) && !a.internal) l.push(a.address); }); });
  return l;
}

// Sucht Dienste, z. B. browse('_companion-link._tcp.local', 3000)
// Ergebnis: [{ instance, host, port, addresses: [...], v6: [...], txt: {...} }]
// genug(liste) -> true beendet die Suche vorzeitig
function browse(service, timeoutMs, genug) {
  timeoutMs = timeoutMs || 3000;
  return new Promise(function (resolve, reject) {
    var all = [], socks = [], timer = [], offen = 2, zu = false;
    function ende() {
      if (zu) return; zu = true; timer.forEach(clearTimeout);
      socks.forEach(function (s) { try { s.close(); } catch (e) { /* schon zu */ } });
      resolve(collect(all, service));
    }
    function frage(name, type) {
      socks.forEach(function (s) {
        var q = buildQuery(name, type); if (s.fest) q.writeUInt16BE(0, 0);
        (s.fest ? s.netze : [null]).forEach(function (a) {
          try { if (a) s.setMulticastInterface(a); s.send(q, 0, q.length, 5353, '224.0.0.251', function () {}); } catch (e) { /* Netz gerade weg */ }
        });
      });
    }
    function runde() {
      if (zu) return; frage(service, TYPE.PTR);
      // Was in den Antworten fehlt, gezielt nachfragen
      collect(all, service).forEach(function (d) {
        if (!d.port) frage(d.instance, TYPE.SRV); else { if (!d.addresses.length) frage(d.host, TYPE.A); if (!d.v6.length) frage(d.host, TYPE.AAAA); }
        if (!Object.keys(d.txt).length) frage(d.instance, TYPE.TXT);
      });
    }
    function oeffnen(port) {
      var s = dgram.createSocket({ type: 'udp4', reuseAddr: true }), da = false;
      function bereit(fehler) {
        if (da) return; da = true; if (!fehler && !zu) socks.push(s);
        if (--offen) return;
        if (!socks.length) { zu = true; return reject(fehler || new Error('mDNS nicht moeglich')); }
        [0, 300, 1000, 1700].forEach(function (ms) { if (ms < timeoutMs) timer.push(setTimeout(runde, ms)); });
        timer.push(setTimeout(ende, timeoutMs + 400));
      }
      s.on('error', function (e) { try { s.close(); } catch (x) { /* egal */ } socks = socks.filter(function (x) { return x !== s; }); bereit(e); });
      s.on('message', function (msg) {
        if (zu) return; try { all = all.concat(parse(msg)); } catch (e) { return; /* kaputte Antwort */ }
        if (genug && genug(collect(all, service))) ende();
      });
      s.bind(port, function () {
        s.fest = port === 5353; s.netze = [];
        if (s.fest) { adressen().forEach(function (a) { try { s.addMembership('224.0.0.251', a); s.netze.push(a); } catch (e) { /* Netz ohne Multicast */ } }); try { s.setMulticastTTL(255); } catch (e) { /* egal */ } }
        bereit();
      });
    }
    oeffnen(5353); oeffnen(0);
  });
}

function lc(s) { return String(s).toLowerCase(); }

function collect(records, service) {
  var svc = service.replace(/\.$/, '');
  var instances = {};
  records.forEach(function (r) {
    if (r.type === TYPE.PTR && lc(r.name) === lc(svc)) instances[r.data] = true;
  });
  return Object.keys(instances).map(function (inst) {
    var srv = records.filter(function (r) { return r.type === TYPE.SRV && lc(r.name) === lc(inst); })[0];
    var txt = records.filter(function (r) { return r.type === TYPE.TXT && lc(r.name) === lc(inst); })[0];
    var host = srv ? srv.data.target : null;
    var addrs = {}, v6 = {};
    records.forEach(function (r) { if (r.type === TYPE.AAAA && r.data && host && lc(r.name) === lc(host)) v6[r.data] = true; });
    records.forEach(function (r) { if (r.type === TYPE.A && host && lc(r.name) === lc(host)) addrs[r.data] = true; });
    return {
      instance: inst,
      name: inst.replace('.' + svc, ''),
      host: host,
      port: srv ? srv.data.port : null,
      addresses: Object.keys(addrs),
      v6: Object.keys(v6),
      txt: txt ? txt.data : {}
    };
  });
}

module.exports = { browse: browse, parse: parse, buildQuery: buildQuery };
