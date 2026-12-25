'use strict';
// OPACK (Apples binaeres Serialisierungsformat), nach pyatv/support/opack.py.
// pack: schreibt keine Rueckverweise (0xA0..) - Annahme: der Apple TV akzeptiert das.
// unpack: versteht Rueckverweise nach pyatv-Logik (Strings, Bytes, Zahlen > 1 Byte).
//
// JS-Abbildung:  null <-> 0x04, true/false, Zahl (Ganzzahl >= 0) <-> int,
//   opack.float(x) bzw. nicht-ganzzahlige Zahl -> 0x36 double, string, Buffer -> bytes,
//   Array -> Liste, Objekt -> Dict (Schluessel immer Strings).
//   opack.uuid(buf16) -> 0x05, opack.u64(hi, lo) -> 0x33 (exakt 64 Bit).
//   unpack liefert 8-Byte-Ganzzahlen > 2^53 nur gerundet (Annahme: fuer HID unkritisch).

function OFloat(v) { this.value = v; }
function OUuid(b) { this.bytes = b; }
function OU64(hi, lo) { this.hi = hi >>> 0; this.lo = lo >>> 0; }

function float(v) { return new OFloat(v); }
function uuid(b) { return new OUuid(b); }
// exakte 64-Bit-Ganzzahl aus zwei 32-Bit-Haelften (JS-Zahlen sind nur bis 2^53 exakt)
function u64(hi, lo) { return new OU64(hi, lo); }

function uintLE(v, n) {
  var b = Buffer.alloc(n);
  var x = v;
  for (var i = 0; i < n; i++) {
    b[i] = x % 256;
    x = Math.floor(x / 256);
  }
  return b;
}

function readUintLE(buf, off, n) {
  var v = 0;
  for (var i = n - 1; i >= 0; i--) v = v * 256 + buf[off + i];
  return v;
}

function packLen(base1, len, widths) {
  // base1: Typbyte fuer 1-Byte-Laenge, widths z.B. [1,2,3,4]
  for (var i = 0; i < widths.length; i++) {
    if (len < Math.pow(2, 8 * widths[i])) return Buffer.concat([Buffer.from([base1 + i]), uintLE(len, widths[i])]);
  }
  throw new Error('opack: zu lang');
}

function pack(v) {
  if (v === null || v === undefined) return Buffer.from([0x04]);
  if (v === true) return Buffer.from([0x01]);
  if (v === false) return Buffer.from([0x02]);
  if (v instanceof OUuid) return Buffer.concat([Buffer.from([0x05]), v.bytes]);
  if (v instanceof OU64) return Buffer.concat([Buffer.from([0x33]), uintLE(v.lo, 4), uintLE(v.hi, 4)]);
  if (v instanceof OFloat || (typeof v === 'number' && !Number.isInteger(v))) {
    var f = Buffer.alloc(9);
    f[0] = 0x36;
    f.writeDoubleLE(v instanceof OFloat ? v.value : v, 1);
    return f;
  }
  if (typeof v === 'number') {
    if (v < 0) throw new Error('opack: negative Ganzzahlen nicht unterstuetzt (wie pyatv)');
    if (v < 0x28) return Buffer.from([v + 8]);
    // Apple liest 0x30 bis 0x32 mit Vorzeichen (am Mac mit CoreUtils geprueft): 200 als ein Byte kaeme als -56 an. Darum ab der Haelfte eine Stufe breiter.
    if (v <= 0x7f) return Buffer.from([0x30, v]);
    if (v <= 0x7fff) return Buffer.concat([Buffer.from([0x31]), uintLE(v, 2)]);
    if (v <= 0x7fffffff) return Buffer.concat([Buffer.from([0x32]), uintLE(v, 4)]);
    return Buffer.concat([Buffer.from([0x33]), uintLE(v, 8)]); // bis 2^53 exakt
  }
  if (typeof v === 'string') {
    var s = Buffer.from(v, 'utf8');
    if (s.length <= 0x20) return Buffer.concat([Buffer.from([0x40 + s.length]), s]);
    return Buffer.concat([packLen(0x61, s.length, [1, 2, 3, 4]), s]);
  }
  if (Buffer.isBuffer(v)) {
    if (v.length <= 0x20) return Buffer.concat([Buffer.from([0x70 + v.length]), v]);
    return Buffer.concat([packLen(0x91, v.length, [1, 2, 4, 8]), v]);
  }
  var parts, n;
  if (Array.isArray(v)) {
    n = v.length;
    parts = [Buffer.from([0xd0 + Math.min(n, 0xf)])];
    v.forEach(function (x) { parts.push(pack(x)); });
    if (n >= 0xf) parts.push(Buffer.from([0x03]));
    return Buffer.concat(parts);
  }
  if (typeof v === 'object') {
    var keys = Object.keys(v);
    n = keys.length;
    parts = [Buffer.from([0xe0 + Math.min(n, 0xf)])];
    keys.forEach(function (k) {
      parts.push(pack(k));
      parts.push(pack(v[k]));
    });
    if (n >= 0xf) parts.push(Buffer.from([0x03]));
    return Buffer.concat(parts);
  }
  throw new Error('opack: Typ nicht unterstuetzt: ' + typeof v);
}

function unpack(buf) {
  var objects = [];
  var off = 0;

  function remember(val) {
    for (var i = 0; i < objects.length; i++) {
      var o = objects[i];
      if (o === val) return;
      if (Buffer.isBuffer(o) && Buffer.isBuffer(val) && o.equals(val)) return;
    }
    objects.push(val);
  }

  function take(n) {
    if (off + n > buf.length) throw new Error('opack: Daten zu kurz');
    var s = buf.slice(off, off + n);
    off += n;
    return s;
  }

  function one() {
    var tag = take(1)[0];
    var val, n, i;
    if (tag === 0x01) return true;
    if (tag === 0x02) return false;
    if (tag === 0x04) return null;
    if (tag === 0x05) return uuid(take(16));
    if (tag === 0x06) { val = take(8).readDoubleLE(0); return { date: val }; } // Annahme: Absolute Time als double
    if (tag >= 0x08 && tag <= 0x2f) return tag - 8;
    if (tag === 0x35) { val = take(4).readFloatLE(0); remember(val); return val; }
    if (tag === 0x36) { val = take(8).readDoubleLE(0); remember(val); return val; }
    if (tag >= 0x30 && tag <= 0x33) {
      n = Math.pow(2, tag & 0xf);
      val = readUintLE(take(n), 0, n);
      remember(val);
      return val;
    }
    if (tag >= 0x40 && tag <= 0x60) { val = take(tag - 0x40).toString('utf8'); remember(val); return val; }
    if (tag >= 0x61 && tag <= 0x64) {
      n = tag & 0xf;
      val = take(readUintLE(take(n), 0, n)).toString('utf8');
      remember(val);
      return val;
    }
    if (tag >= 0x70 && tag <= 0x90) { val = take(tag - 0x70); remember(val); return val; }
    if (tag >= 0x91 && tag <= 0x94) {
      n = 1 << ((tag & 0xf) - 1);
      val = take(readUintLE(take(n), 0, n));
      remember(val);
      return val;
    }
    if (tag >= 0xa0 && tag <= 0xc0) return objects[tag - 0xa0];
    if (tag >= 0xc1 && tag <= 0xc4) {
      n = 1 << ((tag & 0xf) - 1);
      return objects[readUintLE(take(n), 0, n)];
    }
    if (tag >= 0xd0 && tag <= 0xdf) {
      n = tag & 0xf;
      var list = [];
      if (n === 0xf) {
        while (buf[off] !== 0x03) list.push(one());
        off++;
      } else {
        for (i = 0; i < n; i++) list.push(one());
      }
      return list;
    }
    if (tag >= 0xe0 && tag <= 0xef) {
      n = tag & 0xf;
      var obj = {};
      if (n === 0xf) {
        while (buf[off] !== 0x03) { var k = one(); obj[k] = one(); }
        off++;
      } else {
        for (i = 0; i < n; i++) { var k2 = one(); obj[k2] = one(); }
      }
      return obj;
    }
    throw new Error('opack: unbekannter Typ 0x' + tag.toString(16));
  }

  return one();
}

module.exports = { pack: pack, unpack: unpack, float: float, uuid: uuid, u64: u64, OFloat: OFloat, OUuid: OUuid };
