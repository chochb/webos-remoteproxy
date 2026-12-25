'use strict';
// HKDF-SHA512 (RFC 5869), node 8 hat kein crypto.hkdf (erst node 15).
var crypto = require('crypto');

function hkdfSha512(ikm, salt, info, length) {
  length = length || 32;
  var saltBuf = Buffer.from(salt || '', 'utf8');
  if (saltBuf.length === 0) saltBuf = Buffer.alloc(64); // RFC 5869: HashLen Nullbytes
  var prk = crypto.createHmac('sha512', saltBuf).update(ikm).digest();
  var infoBuf = Buffer.from(info || '', 'utf8');
  var out = [];
  var prev = Buffer.alloc(0);
  var total = 0;
  for (var i = 1; total < length; i++) {
    prev = crypto.createHmac('sha512', prk).update(Buffer.concat([prev, infoBuf, Buffer.from([i])])).digest();
    out.push(prev);
    total += prev.length;
  }
  return Buffer.concat(out).slice(0, length);
}

module.exports = { hkdfSha512: hkdfSha512 };
