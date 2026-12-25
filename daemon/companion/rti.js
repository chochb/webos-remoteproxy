'use strict';
// Text ins offene Textfeld des Apple TV schreiben (Apples "Remote Text Input" ueber Companion, wie die Tastatur der Fernbedienung auf dem iPhone).
// Aufbau nach pyatv (protocols/companion/api.py, plist_payloads, MIT). Die Nutzlast ist ein NSKeyedArchiver-Archiv als binaere plist; hier nur, was dafuer noetig ist.
function Uid(n) { this.n = n; }

// Binaere plist -> Werte. Wirft bei Unsinn
function lies(b) {
  if (!Buffer.isBuffer(b) || b.length < 40 || b.toString('latin1', 0, 6) !== 'bplist') throw new Error('plist');
  var e = b.length - 32, ob = b[e + 6], rb = b[e + 7], n = b.readUInt32BE(e + 12), oben = b.readUInt32BE(e + 20), tab = b.readUInt32BE(e + 28), tiefe = 0;
  if (!ob || ob > 6 || !rb || rb > 4 || n > 5000 || tab + n * ob > e) throw new Error('plist');
  function uint(i, l) { if (i < 0 || i + l > b.length) throw new Error('plist'); var v = 0; while (l--) v = v * 256 + b[i++]; return v; }
  function ding(nr) {
    if (nr >= n || ++tiefe > 40) throw new Error('plist'); var i = uint(tab + nr * ob, ob), t = uint(i++, 1), a = t >> 4, l = t & 15, r, k;
    if (a >= 4 && a !== 8 && l === 15) { k = 1 << (uint(i, 1) & 15); if (k > 4) throw new Error('plist'); l = uint(i + 1, k); i += 1 + k; }
    if (l > b.length) throw new Error('plist');
    if (a === 0) r = l === 9 ? true : l === 8 ? false : null;
    else if (a === 1) r = uint(i, 1 << l); else if (a === 2) r = l === 2 ? b.readFloatBE(i) : b.readDoubleBE(i); else if (a === 3) r = b.readDoubleBE(i);
    else if (a === 4) { uint(i, l); r = b.slice(i, i + l); } else if (a === 5) r = b.toString('latin1', i, i + l);
    else if (a === 6) { uint(i, l * 2); r = ''; for (k = 0; k < l; k++) r += String.fromCharCode(b.readUInt16BE(i + k * 2)); }
    else if (a === 8) r = new Uid(uint(i, l + 1));
    else if (a === 10 || a === 12) { r = []; for (k = 0; k < l; k++) r.push(ding(uint(i + k * rb, rb))); }
    else if (a === 13) { r = {}; for (k = 0; k < l; k++) r[String(ding(uint(i + k * rb, rb)))] = ding(uint(i + (l + k) * rb, rb)); }
    else throw new Error('plist');
    tiefe--; return r;
  }
  return ding(oben);
}
// Werte -> binaere plist (Text, Buffer, kleine Zahlen, Uid, Listen, Objekte; hoechstens 255 Teile)
function baue(w) {
  var teile = [];
  function kopf(a, l) { if (l < 15) return Buffer.from([a << 4 | l]); if (l < 256) return Buffer.from([a << 4 | 15, 0x10, l]); if (l > 65535) throw new Error('zu lang'); return Buffer.from([a << 4 | 15, 0x11, l >> 8, l & 255]); }
  function lege(v) {
    var nr = teile.length, r, k, b, i; teile.push(null); if (nr > 254) throw new Error('zu viele Teile');
    if (v instanceof Uid) r = Buffer.from([0x80, v.n]);
    else if (typeof v === 'number') { r = Buffer.alloc(5); r[0] = 0x12; r.writeUInt32BE(v, 1); }
    else if (Buffer.isBuffer(v)) r = Buffer.concat([kopf(4, v.length), v]);
    else if (typeof v === 'string') {
      if (/^[\x00-\x7f]*$/.test(v)) r = Buffer.concat([kopf(5, v.length), Buffer.from(v, 'latin1')]);
      else { b = Buffer.alloc(v.length * 2); for (i = 0; i < v.length; i++) b.writeUInt16BE(v.charCodeAt(i), i * 2); r = Buffer.concat([kopf(6, v.length), b]); }
    } else if (Array.isArray(v)) r = Buffer.concat([kopf(10, v.length), Buffer.from(v.map(lege))]);
    else { k = Object.keys(v); r = Buffer.concat([kopf(13, k.length), Buffer.from(k.map(lege)), Buffer.from(k.map(function (x) { return lege(v[x]); }))]); }
    teile[nr] = r; return nr;
  }
  lege(w); var o = 8, tab = Buffer.alloc(teile.length * 4), ende = Buffer.alloc(32); teile.forEach(function (t, i) { tab.writeUInt32BE(o, i * 4); o += t.length; });
  ende[6] = 4; ende[7] = 1; ende.writeUInt32BE(teile.length, 12); ende.writeUInt32BE(o, 28);
  return Buffer.concat([Buffer.from('bplist00')].concat(teile, tab, ende));
}
// Antwort auf _tiStart -> { sitzung: Buffer, davor: Text vor der Schreibmarke } oder null, wenn kein Textfeld offen ist
function sitzung(d) {
  if (!Buffer.isBuffer(d)) return null; var p = lies(d), o = p.$objects, t = p.$top; if (!Array.isArray(o) || !t) throw new Error('Archiv');
  function weg(l) { var x = t; for (var i = 0; i < l.length; i++) { x = x && Object.prototype.hasOwnProperty.call(x, l[i]) ? x[l[i]] : undefined; if (x instanceof Uid) x = o[x.n]; } return x; }
  var s = weg(['sessionUUID']); if (s && !Buffer.isBuffer(s)) s = s['NS.uuidbytes']; if (!Buffer.isBuffer(s) || s.length !== 16) throw new Error('Archiv ohne Sitzung');
  var v = weg(['documentState', 'docSt', 'contextBeforeInput']); return { sitzung: s, davor: typeof v === 'string' && v !== '$null' ? v : '' };
}
function klasse(n) { return { $classname: n, $classes: [n, 'NSObject'] }; }
function eingabe(s, text) {
  return baue({ $version: 100000, $archiver: 'RTIKeyedArchiver', $top: { textOperations: new Uid(1) }, $objects: ['$null',
    { keyboardOutput: new Uid(2), $class: new Uid(7), targetSessionUUID: new Uid(5) }, { insertionText: new Uid(3), $class: new Uid(4) }, text, klasse('TIKeyboardOutput'),
    { 'NS.uuidbytes': s, $class: new Uid(6) }, klasse('NSUUID'), klasse('RTITextOperations')] });
}
module.exports = { lies: lies, baue: baue, sitzung: sitzung, eingabe: eingabe, Uid: Uid };
