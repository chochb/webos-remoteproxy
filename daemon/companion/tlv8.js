'use strict';
// TLV8 wie in HAP: Werte > 255 Byte werden in mehrere Eintraege mit gleichem Typ zerlegt.

var T = {
  Method: 0x00,
  Identifier: 0x01,
  Salt: 0x02,
  PublicKey: 0x03,
  Proof: 0x04,
  EncryptedData: 0x05,
  SeqNo: 0x06,
  Error: 0x07,
  BackOff: 0x08,
  Signature: 0x0a,
  Name: 0x11,
  Flags: 0x13
};

// items: Array von [typ, Buffer] (Reihenfolge bleibt erhalten)
function encode(items) {
  var parts = [];
  items.forEach(function (it) {
    var tag = it[0];
    var val = Buffer.isBuffer(it[1]) ? it[1] : Buffer.from(it[1]);
    if (val.length === 0) {
      parts.push(Buffer.from([tag, 0]));
      return;
    }
    for (var off = 0; off < val.length; off += 255) {
      var chunk = val.slice(off, Math.min(off + 255, val.length));
      parts.push(Buffer.from([tag, chunk.length]), chunk);
    }
  });
  return Buffer.concat(parts);
}

// Rueckgabe: Objekt typ -> Buffer (aufeinanderfolgende Fragmente zusammengefuegt)
function decode(buf) {
  var out = {};
  var off = 0;
  var lastTag = -1;
  while (off + 2 <= buf.length) {
    var tag = buf[off];
    var len = buf[off + 1];
    var val = buf.slice(off + 2, off + 2 + len);
    off += 2 + len;
    if (tag === lastTag && out[tag] !== undefined) out[tag] = Buffer.concat([out[tag], val]);
    else out[tag] = val;
    lastTag = tag;
  }
  return out;
}

var ERRORS = { 1: 'Unknown', 2: 'Authentication', 3: 'BackOff', 4: 'MaxPeers', 5: 'MaxTries', 6: 'Unavailable', 7: 'Busy' };

module.exports = { T: T, encode: encode, decode: decode, ERRORS: ERRORS };
