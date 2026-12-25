#!/usr/bin/env node
'use strict';
// Prototyp-CLI fuer das Companion-Protokoll (node 8 kompatibel).
//
//   node bin/atv.js scan                       Apple TVs per mDNS suchen
//   node bin/atv.js pair  [--host IP --port P] Pairing per PIN (PIN erscheint am Apple TV)
//   node bin/atv.js press Menu [single|double|hold]
//   node bin/atv.js verify                      nur Pair-Verify + Sitzung testen
//
// Optionen: --host, --port, --name <Teil des mDNS-Namens>, --creds <Datei>, --debug
// Zugangsdaten landen in creds/credentials.json (Modus 0600, per .gitignore ausgeschlossen)
// und werden nie ausgegeben.

var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var readline = require('readline');

var mdns = require('../../../daemon/companion/mdns');
var companion = require('../../../daemon/companion/companion');
var aead = require('../../../daemon/companion/chacha20poly1305');

var SERVICE = '_companion-link._tcp.local';

function parseArgs(argv) {
  var o = { _: [] };
  for (var i = 0; i < argv.length; i++) {
    var a = argv[i];
    if (a.slice(0, 2) === '--') {
      var k = a.slice(2);
      if (k === 'debug') o.debug = true;
      else o[k] = argv[++i];
    } else o._.push(a);
  }
  return o;
}

var args = parseArgs(process.argv.slice(2));
var credsPath = path.resolve(args.creds || path.join(__dirname, '..', 'creds', 'credentials.json'));

function loadCreds() {
  if (!fs.existsSync(credsPath)) throw new Error('Keine Zugangsdaten in ' + credsPath + ' - zuerst "pair" ausfuehren.');
  return JSON.parse(fs.readFileSync(credsPath, 'utf8'));
}

function saveCreds(c) {
  var dir = path.dirname(credsPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, 0o700);
  fs.writeFileSync(credsPath, JSON.stringify(c, null, 2), { mode: 0o600 });
  fs.chmodSync(credsPath, 0o600);
}

function pairingInfo(txt) {
  var flags = parseInt(txt.rpFl || txt.rpfl || '0x0', 16);
  if (flags & 0x04) return 'Pairing deaktiviert (rpfl & 0x04)';
  if (flags & 0x4000) return 'PIN-Pairing moeglich (rpfl & 0x4000)';
  return 'Pairing laut rpfl nicht unterstuetzt';
}

async function findDevice() {
  if (args.host) return { host: args.host, port: parseInt(args.port || '49153', 10), name: args.host };
  var list = await mdns.browse(SERVICE, 3000);
  if (args.name) list = list.filter(function (d) { return d.name.toLowerCase().indexOf(args.name.toLowerCase()) !== -1; });
  // Apple TVs haben rpMd wie "AppleTV11,1"
  var atvs = list.filter(function (d) { return /AppleTV/i.test(d.txt.rpMd || ''); });
  if (atvs.length === 0) atvs = list;
  if (atvs.length === 0) throw new Error('Kein Geraet mit ' + SERVICE + ' gefunden. --host/--port angeben.');
  if (atvs.length > 1) console.error('Mehrere Geraete gefunden, nehme das erste (mit --name eingrenzen).');
  var d = atvs[0];
  if (!d.addresses.length || !d.port) throw new Error('Keine Adresse/Port fuer ' + d.name + ' aufgeloest.');
  return { host: d.addresses[0], port: d.port, name: d.name };
}

function askPin() {
  return new Promise(function (resolve) {
    var rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    rl.question('PIN vom Apple-TV-Bildschirm eingeben: ', function (a) {
      rl.close();
      resolve(a);
    });
  });
}

async function cmdScan() {
  var list = await mdns.browse(SERVICE, 3000);
  if (!list.length) {
    console.log('Nichts gefunden.');
    return;
  }
  list.forEach(function (d) {
    console.log(d.name + '  ' + (d.addresses.join(',') || '?') + ':' + d.port +
      '  Modell=' + (d.txt.rpMd || '?') + '  rpFl=' + (d.txt.rpFl || d.txt.rpfl || '?') + '  -> ' + pairingInfo(d.txt));
  });
}

async function cmdPair() {
  var dev = await findDevice();
  console.error('Pairing mit ' + dev.name + ' (' + dev.host + ':' + dev.port + ') ...');
  var conn = new companion.Connection(dev.host, dev.port, { debug: args.debug });
  await conn.connect();
  try {
    var creds = await companion.pairSetup(conn, askPin, args['display-name'] || 'webOS SiriRemote');
    creds.host = dev.host;
    creds.port = dev.port;
    creds.device_name = dev.name;
    creds.rp_id = crypto.randomBytes(6).toString('hex');
    creds.pub_id = crypto.randomBytes(6).toString('hex').toUpperCase().match(/../g).join(':');
    creds.created = new Date().toISOString();
    // gleiches Format wie pyatv (HapCredentials): ltpk:ltsk:atv_id:client_id in Hex
    creds.pyatv_string = [creds.ltpk, creds.ltsk, creds.atv_id, creds.client_id].join(':');
    saveCreds(creds);
    console.log('Pairing erfolgreich. Zugangsdaten gespeichert in ' + path.relative(process.cwd(), credsPath) +
      ' (M6-Signatur ' + (creds.m6_signature_ok ? 'gueltig' : 'NICHT geprueft/ungueltig') + ').');
  } finally {
    conn.close();
  }
}

async function withSession(fn) {
  var creds = loadCreds();
  var host = args.host || creds.host;
  var port = parseInt(args.port || creds.port, 10);
  var conn = new companion.Connection(host, port, { debug: args.debug });
  conn.on('event', function (id) { if (args.debug) console.error('[event]', id); });
  conn.on('error', function () { /* wird ueber failAll gemeldet */ });
  await conn.connect();
  var t0 = Date.now();
  try {
    await companion.pairVerify(conn, creds);
    console.error('Pair-Verify ok (' + (Date.now() - t0) + ' ms, AEAD ' + (aead.hasNative() ? 'nativ' : 'reines JS') + ')');
    var session = await companion.startSession(conn, creds);
    console.error('Sitzung gestartet (' + (Date.now() - t0) + ' ms)');
    await fn(conn);
    await companion.stopSession(conn, session);
  } finally {
    conn.close();
  }
}

async function cmdPress() {
  var button = args._[1] || 'Menu';
  var action = args._[2] || 'single';
  await withSession(async function (conn) {
    var t = Date.now();
    await companion.pressButton(conn, button, action);
    console.log('Taste ' + button + ' (' + action + ') gesendet, Antwort nach ' + (Date.now() - t) + ' ms.');
  });
}

async function main() {
  var cmd = args._[0];
  if (cmd === 'scan') return cmdScan();
  if (cmd === 'pair') return cmdPair();
  if (cmd === 'press') return cmdPress();
  if (cmd === 'verify') return withSession(async function () { console.log('Verbindung + Sitzung ok.'); });
  console.log('Aufruf: node bin/atv.js scan | pair | press <Taste> [single|double|hold] | verify  [--host --port --name --creds --debug]');
  console.log('Tasten: ' + Object.keys(companion.HidCommand).join(', '));
}

main().then(function () {
  process.exit(0);
}, function (e) {
  console.error('Fehler: ' + e.message);
  process.exit(1);
});
