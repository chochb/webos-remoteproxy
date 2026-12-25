var assert = require('assert'), fs = require('fs'), A = require('./access'), F = '/tmp/siriremote-test-zugang.json', logs = 0;
try { fs.unlinkSync(F); } catch (e) {}
function neu() { return new A.Access(F, function () { logs++; }); }
function req(ip, c) { return { socket: { remoteAddress: ip }, headers: c ? { cookie: c } : {} }; }
var a = neu(); assert(a.allowed(req('127.0.0.1'))); assert(!a.allowed(req('192.0.2.5'))); assert(!a.allowed(req('192.0.2.5', 'siriremote=' + new Array(65).join('0')))); assert(!a.allowed(req(undefined)));
assert.strictEqual(a.redeem('000000'), null); assert.strictEqual(a.redeem(null), null); // ohne angeforderte PIN geht nichts
var p = a.newPin().pin; assert(/^\d{6}$/.test(p));
var c = a.redeem(p); assert(/HttpOnly; SameSite=Strict$/.test(c)); var ck = c.split(';')[0];
assert(a.allowed(req('192.0.2.5', 'x=1; ' + ck))); assert.strictEqual(a.redeem(p), null, 'PIN nur einmal');
assert(fs.readFileSync(F, 'utf8').indexOf(ck.split('=')[1]) < 0, 'Schluessel nicht im Klartext'); assert.strictEqual(fs.statSync(F).mode & 511, 384);
assert(neu().allowed(req('192.0.2.5', ck)), 'uebersteht Neustart');
p = a.newPin().pin; var falsch = p === '111111' ? '222222' : '111111'; for (var i = 0; i < A.TRIES; i++) assert.strictEqual(a.redeem(falsch), null); assert.strictEqual(a.redeem(p), null, 'nach 5 Fehlern verworfen');
p = a.newPin().pin; a.until = Date.now() - 1; assert.strictEqual(a.redeem(p), null, 'abgelaufen');
for (i = 0; i < 11; i++) a.redeem(a.newPin().pin); assert.strictEqual(a.keys.length, 10); assert(!a.allowed(req('192.0.2.5', ck)), 'aelteste faellt weg');
a.clear(); assert.strictEqual(neu().keys.length, 0);
fs.writeFileSync(F, 'kaputt'); assert.strictEqual(neu().keys.length, 0); fs.unlinkSync(F);
// Mitteilung am TV: gleiche PIN fuer alle, begrenzt, Fehlversuche zaehlen weiter, Pause verdoppelt sich
var echt = Date.now, jetzt = echt(); Date.now = function () { return jetzt; };
a = neu(); var z = a.zeige(); assert(/^\d{6}$/.test(z.pin)); assert.deepStrictEqual(a.zeige(), { schon: true });
jetzt += 9000; assert.strictEqual(a.zeige().pin, z.pin, 'gueltige PIN bleibt');
for (i = 0; i < 4; i++) { jetzt += 9000; assert(a.zeige().pin); } jetzt += 9000; assert(a.zeige().warten > 0, 'hoechstens 6 in 10 min'); assert(a.redeem(z.pin), 'PIN gilt trotzdem');
jetzt += 600000; function fehl(n) { while (n--) assert.strictEqual(a.redeem('x'), null); }
a.zeige(); fehl(3); jetzt += 299000; a.zeige(); fehl(1); assert(a.pin); fehl(1); assert.strictEqual(a.pin, null, 'Versuche zaehlen ueber neue PIN hinweg'); assert.strictEqual(a.zeige().warten, 900);
jetzt += 901000; assert(a.zeige().pin); fehl(5); assert.strictEqual(a.zeige().warten, 1800, 'Pause verdoppelt');
assert(a.redeem(a.newPin().pin), 'am TV geht es sofort'); assert(a.zeige().pin); Date.now = echt; fs.unlinkSync(F);
// Umgebogener Name im Browser des TV gilt nicht als "am TV"
function host(h) { var q = req('127.0.0.1'); q.headers.host = h; return neu().allowed(q); }
assert(host('127.0.0.1:8765') && host('localhost:8765') && !host('boese.example:8765') && !host('127.0.0.1.boese.example'));
// Einmal: eine Stunde, nur im Speicher. Liste ohne Pruefsummen, einzeln entfernen. Alte Datei (nur Pruefsummen) gilt weiter
Date.now = function () { return jetzt; }; a = neu(); var k1 = a.gib({ name: 'iPhone', ip: '192.0.2.5' }, true), k2 = a.gib({ name: 'Mac', ip: '192.0.2.6' }, false); assert(/Max-Age=3600;/.test(k1) && /Max-Age=31536000;/.test(k2));
k1 = k1.split(';')[0]; k2 = k2.split(';')[0]; assert(a.allowed(req('x', k1)) && a.allowed(req('x', k2))); assert(!neu().allowed(req('x', k1)) && neu().allowed(req('x', k2)));
var li = a.liste(); assert.deepStrictEqual(li.map(function (x) { return x.name + !!x.bis; }), ['Macfalse', 'iPhonetrue']); assert(li.every(function (x) { return x.id.length === 12 && !x.hash; }));
jetzt += 3600001; assert(!a.allowed(req('x', k1)) && a.liste().length === 1); assert(a.entferne(li[0].id) && !a.entferne(li[0].id)); assert(!a.allowed(req('x', k2)) && !neu().allowed(req('x', k2)));
var alt = new Array(65).join('a'); fs.writeFileSync(F, JSON.stringify([require('crypto').createHash('sha256').update(alt).digest('hex'), 'x', null, { hash: 5 }])); a = neu(); assert.strictEqual(a.keys.length, 1); assert(a.allowed(req('x', 'siriremote=' + alt))); assert.strictEqual(a.liste()[0].seit, 0); Date.now = echt; fs.unlinkSync(F);
console.log('OK zugang');
