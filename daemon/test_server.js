'use strict';
// Echter server.js in einer Kopie, mit nachgebildetem luna-send: Wer darf was lesen? "Fern" ist die eigene Netzadresse dieses Rechners.
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
var T = fs.mkdtempSync(path.join(os.tmpdir(), 'server-')), PORT = 18765, ip = null, n = os.networkInterfaces();
Object.keys(n).forEach(function (k) { n[k].forEach(function (a) { if (!a.internal && (a.family === 'IPv4' || a.family === 4) && !/^169\.254/.test(a.address)) ip = ip || a.address; }); });
if (!ip) { console.log('OK server (uebersprungen, kein Netz)'); process.exit(0); }
cp.execSync('cp -R "' + __dirname + '" "' + T + '/daemon"'); ['protokoll.json', 'zugang.json', 'sprache.json', 'esphome-schluessel.json', 'homekit.json', 'homekit-code.json', 'companion-zugang.json', 'peers', 'cec-abgelehnt.json'].forEach(function (f) { try { fs.unlinkSync(T + '/daemon/' + f); } catch (e) {} });
fs.writeFileSync(T + '/daemon/cechalten', '#!/bin/sh\nexec cat\n', { mode: 493 }); // am Rechner laeuft das ARM-Programm nicht
fs.mkdirSync(T + '/bin'); fs.writeFileSync(T + '/bin/luna-send', '#!/bin/sh\necho "$*" >> ' + T + '/luna.log\ncase "$*" in *localeInfo*) echo \'{"returnValue":true,"settings":{"localeInfo":{"locales":{"UI":"de-DE"}}}}\'; sleep 60;; *getAllInputStatus*) echo \'{"returnValue":true,"devices":[{"id":"HDMI_1","port":1,"label":"HDMI 1","hdmiPlugIn":false,"subList":[{"id":"SIMPLINK","osdName":"Alt"}]},{"id":"HDMI_3","port":3,"label":"HDMI 3","hdmiPlugIn":true,"subList":[{"id":"SIMPLINK","osdName":"Apple TV"},{"id":"URCU"}]},{"id":"HDMI_4","port":4,"label":"HDMI 4","hdmiPlugIn":true}]}\'; exec sleep 60 ;; *getAlertNotification*) exec tail -f ' + T + '/alerts ;; *createAlert*) echo \'{"returnValue":true,"alertId":"a-1"}\' ;; *getPowerState*) echo \'{"returnValue":true,"state":"Active"}\'; exec sleep 60 ;; *) echo \'{"returnValue":true}\' ;; esac\n', { mode: 493 });
fs.writeFileSync(T + '/alerts', ''); fs.writeFileSync(T + '/entfernen.sh', 'echo weg > ' + T + '/entfernt\n');
var env = Object.assign({}, process.env, { PATH: T + '/bin:' + process.env.PATH, PORT: PORT, HOMEKIT_PORT: 0, HCIFILTER_SOCK: T + '/kein.sock', NETINPUT_SOCK: T + '/kein2.sock', ENTFERNEN: T + '/entfernen.sh' });
var p = cp.spawn(process.execPath, ['server.js'], { cwd: T + '/daemon', env: env, detached: true, stdio: ['ignore', fs.openSync(T + '/log', 'a'), fs.openSync(T + '/log', 'a')] });
function weg() { try { process.kill(-p.pid); } catch (e) {} cp.execSync('rm -rf "' + T + '"'); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ruf(h, url, o) { // o: { post, head }; Antwort { code, head, text, j }
  o = o || {}; return new Promise(function (ok, nein) {
    var d = o.post && JSON.stringify(o.post), q = http.request({ host: h, port: PORT, path: url, method: d ? 'POST' : 'GET', headers: Object.assign(d ? { 'Content-Type': 'application/json' } : {}, o.head) }, function (r) {
      var t = ''; if (o.offen) return ok({ code: r.statusCode, head: r.headers, res: r });
      r.on('data', function (x) { t += x; }).on('end', function () { var j = null; try { j = JSON.parse(t); } catch (e) {} ok({ code: r.statusCode, head: r.headers, text: t, j: j }); });
    }); q.on('error', nein); q.end(d);
  });
}
var L = '127.0.0.1', DATEN = ['/api/settings', '/api/events', '/api/setup', '/api/setup/lg', '/api/reports/x', '/api/protokoll', '/api/bild?id=APP:x', '/api/pin'];
(async function () {
  var r, i, k; for (i = 0; i < 50; i++) { try { await ruf(L, '/api/status'); break; } catch (e) { await wait(100); } } await wait(300);
  // Am TV: alles, aber nicht fuer fremde Seiten
  r = await ruf(L, '/api/status'); assert(r.j.version && r.j.control && !r.head['access-control-allow-origin']);
  assert.deepStrictEqual((await ruf(L, '/api/settings')).j.geraete, [{ port: 3, label: 'HDMI 3', cec: ['Apple TV'] }, { port: 4, label: 'HDMI 4', cec: [] }], 'nur was steckt, mit CEC-Namen');
  assert.deepStrictEqual((await ruf(L, '/api/settings')).j.atvFund, [3], 'Apple TV am CEC-Namen erkannt');
  assert.strictEqual((await ruf(L, '/api/settings')).j.access, 'tv'); assert(/api\/settings/.test((await ruf(L, '/')).text));
  for (var o of ['null', 'http://boese.example', 'http://127.0.0.1:1']) { r = await ruf(L, '/api/status', { head: { Origin: o } }); assert.deepStrictEqual(Object.keys(r.j), ['version', 'sprache']); assert.strictEqual(r.head['access-control-allow-origin'], '*'); }
  r = await ruf(L, '/api/settings', { head: { Origin: 'http://boese.example' } }); assert(!r.head['access-control-allow-origin'], 'Browser verweigert die Antwort');
  assert.strictEqual((await ruf(L, '/api/settings', { head: { Host: 'boese.example' } })).code, 403, 'umgebogener Name');
  // Diagnose: Protokoll lesen, neue Zeilen nur an die Seite, die sie bestellt hat, Bericht nur per POST von der eigenen Seite
  fs.writeFileSync(T + '/daemon/daemon.log', '2026-12-24T08:00:00.000Z [klingel] Kamera: 10.9.8.7 weg\n'); r = await ruf(L, '/api/protokoll'); assert(r.j.zeilen.length === 1 && /10\.9\.8\.7/.test(r.j.zeilen[0]) && new RegExp(r.j.fehler).test('Timeout'));
  assert.deepStrictEqual((await ruf(L, '/api/protokoll?was=filter')).j.zeilen, []); assert.strictEqual((await ruf(L, '/api/protokoll?was=../zugang')).j.zeilen, undefined, 'nur feste Dateien');
  assert.deepStrictEqual((await ruf(L, '/api/protokoll')).j.ausfuehrlich, { an: false, bis: 0 }); assert(!/\[fg\]|\[bildton\]/.test(fs.readFileSync(T + '/log', 'utf8')), 'normal ohne Apps'); assert.strictEqual((await ruf(L, '/api/protokoll/ausfuehrlich', { post: { an: 1 } })).code, 400);
  r = await ruf(L, '/api/protokoll/ausfuehrlich', { post: { an: true } }); assert(r.j.an && r.j.bis > Date.now() + 86e6 && fs.existsSync(T + '/daemon/protokoll.json')); r = await ruf(L, '/api/protokoll/ausfuehrlich', { post: { an: false } }); assert(!r.j.an && !fs.existsSync(T + '/daemon/protokoll.json'));
  r = await ruf(L, '/api/bericht', { post: {} }); assert(/^siriremote-.*\.txt$/.test(r.j.name) && /Fehlerbericht/.test(r.j.text) && /Kamera: IP-\d+ weg/.test(r.j.text) && r.j.text.indexOf('10.9.8.7') < 0); assert.strictEqual((await ruf(L, '/api/bericht')).code, 403);
  var mit = '', ohne = '', e3 = await ruf(L, '/api/events?log=1', { offen: true }), e4 = await ruf(L, '/api/events', { offen: true }); e3.res.on('data', function (x) { mit += x; }); e4.res.on('data', function (x) { ohne += x; });
  await ruf(L, '/api/settings', { post: (await ruf(L, '/api/settings')).j.settings }); await wait(200); assert(/event: log\ndata: "[^"]*\[einstellungen\] gespeichert/.test(mit), mit); assert(!/event: log/.test(ohne) && /event: settings/.test(ohne)); e3.res.destroy(); e4.res.destroy();
  // Fern ohne Freigabe: nur Version, PIN-Seite und PIN
  assert.deepStrictEqual(Object.keys((await ruf(ip, '/api/status')).j), ['version', 'sprache']);
  for (k of DATEN) { r = await ruf(ip, k); assert.strictEqual(r.code, 403, k); assert(r.j.pin); }
  for (k of ['/', '/index.html', '/onboarding.html', '/diagnose.html']) { r = await ruf(ip, k); assert(r.code === 200 && /Am Fernseher anfragen/.test(r.text) && r.head['x-frame-options'] === 'DENY' && !/api\/settings/.test(r.text), k); }
  assert.strictEqual((await ruf(ip, '/icon.png')).code, 200);
  for (k of ['/api/settings', '/api/bericht', '/api/protokoll/ausfuehrlich', '/api/setup/pair', '/api/setup/entfernen', '/api/pin', '/api/pin/clear', '/api/remote/name', '/api/ha/verbinden', '/api/siri/verbinden', '/api/siri/loesen', '/api/atv/suchen', '/api/menue', '/api/cec/zuruecksetzen', '/api/freigabe/entfernen']) assert.strictEqual((await ruf(ip, k, { post: {} })).code, 403, k);
  // Freigabe am TV: Dialog, Code, Ja holen, Liste, Entfernen
  function luna() { return fs.readFileSync(T + '/luna.log', 'utf8'); }
  function druck(i) { var z = luna().split('\n').filter(function (x) { return /createAlert/.test(x); }).pop(), d = JSON.parse(z.slice(z.indexOf('{'))); fs.appendFileSync(T + '/alerts', JSON.stringify({ alertInfo: { message: d.buttons[i].params.message, alertId: 'm' } }) + '\n'); return wait(400); }
  function keks(r, n) { return { Cookie: r.head['set-cookie'].filter(function (c) { return c.indexOf(n + '=') === 0; })[0].split(';')[0], 'User-Agent': 'iPhone' }; }
  for (o of [{ Origin: 'http://boese.example' }, { 'Content-Type': 'text/plain' }, { Host: 'boese.example' }]) assert.strictEqual((await ruf(ip, '/api/freigabe/anfragen', { post: {}, head: o })).code, 403);
  assert(!/createAlert/.test(luna()), 'fremde Seite loest keinen Dialog aus'); assert.strictEqual((await ruf(ip, '/api/freigabe/stand', { post: {} })).j.stand, 'keine');
  r = await ruf(ip, '/api/freigabe/anfragen', { post: {}, head: { 'User-Agent': 'iPhone' } }); assert(r.code === 200 && r.j.stand === 'offen' && !r.j.s); var af = keks(r, 'siriremote-anfrage'); assert(/HttpOnly; SameSite=Strict/.test(r.head['set-cookie'][0])); assert(luna().indexOf(r.j.code) > 0);
  assert.strictEqual((await ruf(ip, '/api/freigabe/anfragen', { post: {}, head: af })).j.code, r.j.code, 'derselbe Browser bekommt keine zweite Frage'); assert.strictEqual((await ruf(ip, '/api/freigabe/anfragen', { post: {} })).code, 409, 'ein anderer wartet');
  await wait(1100); await druck(1); assert.strictEqual((await ruf(ip, '/api/freigabe/stand', { post: {} })).j.stand, 'keine', 'ohne Schluessel kein Ja');
  r = await ruf(ip, '/api/freigabe/stand', { post: {}, head: af }); assert.strictEqual(r.j.stand, 'frei'); var e1 = keks(r, 'siriremote'); assert.strictEqual((await ruf(ip, '/api/freigabe/stand', { post: {}, head: af })).j.stand, 'keine');
  r = (await ruf(ip, '/api/settings', { head: e1 })).j; assert(r.access === 'ok' && r.freigaben.length === 1 && r.freigaben[0].id === r.ich && r.freigaben[0].bis && r.freigaben[0].name === 'iPhone'); assert(!fs.existsSync(T + '/daemon/zugang.json'), 'einmal wird nicht gespeichert');
  r = await ruf(ip, '/api/freigabe/anfragen', { post: {} }); af = keks(r, 'siriremote-anfrage'); await wait(1100); await druck(2); r = await ruf(ip, '/api/freigabe/stand', { post: {}, head: af }); var e2 = keks(r, 'siriremote'), id2 = (await ruf(ip, '/api/settings', { head: e2 })).j.ich;
  assert.strictEqual((await ruf(ip, '/api/freigabe/entfernen', { post: { id: id2 }, head: e1 })).code, 403, 'einmal erlaubt entfernt keine anderen');
  var s2 = await ruf(ip, '/api/events', { head: e2, offen: true }), zu2 = 0; s2.res.resume().on('end', function () { zu2 = 1; });
  assert.strictEqual((await ruf(L, '/api/freigabe/entfernen', { post: { id: id2 } })).code, 200); await wait(100); assert.strictEqual(zu2, 1); assert.strictEqual((await ruf(ip, '/api/settings', { head: e2 })).code, 403); assert.strictEqual((await ruf(L, '/api/freigabe/entfernen', { post: { id: id2 } })).code, 404);
  r = await ruf(ip, '/api/freigabe/anfragen', { post: {} }); af = keks(r, 'siriremote-anfrage'); var code = r.j.code; await wait(1100); await druck(0); assert.strictEqual((await ruf(ip, '/api/freigabe/stand', { post: {}, head: af })).j.stand, 'nein');
  assert.strictEqual((await ruf(ip, '/api/freigabe/anfragen', { post: {} })).code, 429); assert.strictEqual((await ruf(ip, '/api/pin/zeigen', { post: {} })).code, 429, 'nach dem Ablehnen auch keine PIN'); assert(!new RegExp('code|' + af.Cookie.split('=')[1]).test(fs.readFileSync(T + '/log', 'utf8')));
  assert.strictEqual((await ruf(L, '/api/pin', { post: {} })).code, 200); // am TV hebt die Pause auf
  // Rueckfallweg PIN
  assert.strictEqual((await ruf(ip, '/api/pin/zeigen', { post: { a: 1 } })).code, 200); var m = /PIN (\d{6})/.exec(fs.readFileSync(T + '/luna.log', 'utf8')); assert(m, 'Mitteilung am TV');
  assert.strictEqual((await ruf(ip, '/api/pin/redeem', { post: { pin: m[1] === '111111' ? '222222' : '111111' } })).code, 403);
  r = await ruf(ip, '/api/pin/redeem', { post: { pin: m[1] } }); assert.strictEqual(r.code, 200); var ck = { Cookie: r.head['set-cookie'][0].split(';')[0] };
  assert.strictEqual((await ruf(ip, '/api/settings', { head: ck })).j.access, 'ok'); assert((await ruf(ip, '/api/status', { head: ck })).j.control); assert(/api\/settings/.test((await ruf(ip, '/', { head: ck })).text));
  // Freigaben loeschen beendet auch offene Seiten, die am TV nicht
  var fern = await ruf(ip, '/api/events', { head: ck, offen: true }), nah = await ruf(L, '/api/events', { offen: true }), zu = [0, 0]; assert(fern.code === 200 && nah.code === 200);
  fern.res.resume().on('end', function () { zu[0] = 1; }); nah.res.resume().on('end', function () { zu[1] = 1; });
  assert.strictEqual((await ruf(L, '/api/cec/zuruecksetzen', { post: { port: 9 } })).code, 400); r = await ruf(L, '/api/cec/zuruecksetzen', { post: { port: 2 } }); assert(r.code === 200 && r.j.cecNein.length === 4);
  assert.strictEqual((await ruf(L, '/api/pin/clear', { post: {} })).code, 200); await wait(200); assert.deepStrictEqual(zu, [1, 0]); assert.strictEqual((await ruf(ip, '/api/settings', { head: ck })).code, 403);
  // Siri am Apple TV: Code nur im Fenster, ohne Kopplung entsteht keine Datei
  r = (await ruf(L, '/api/siri/verbinden', { post: {} })).j; r.code = r.anzeige.code; assert(r.offen && /^\d{3}-\d\d-\d{3}$/.test(r.code) && !r.gekoppelt); assert.strictEqual((await ruf(L, '/api/settings')).j.siri.anzeige.code, r.code); assert(fs.readFileSync(T + '/log', 'utf8').indexOf(r.code) < 0);
  r = (await ruf(L, '/api/siri/abbrechen', { post: {} })).j; assert(!r.offen && !r.fenster && !fs.existsSync(T + '/daemon/homekit.json'));
  // Entfernen: nur am TV, Ergebnis als Mitteilung
  assert(!fs.existsSync(T + '/entfernt')); assert.strictEqual((await ruf(L, '/api/setup/entfernen', { post: {} })).code, 200); await wait(3000);
  assert(fs.existsSync(T + '/entfernt')); assert(/createToast \{"sourceId":"siriremote","message":"RemoteProxy ist entfernt"\}/.test(fs.readFileSync(T + '/luna.log', 'utf8'))); assert(!fs.existsSync(T + '/kopie.sh'));
  fs.unlinkSync(T + '/entfernen.sh'); r = await ruf(L, '/api/setup/entfernen', { post: {} }); assert(r.code === 400 && /fehlt/.test(r.j.error));
})().then(function () { weg(); console.log('OK server'); process.exit(0); }, function (e) { console.log(e.stack); try { console.log(fs.readFileSync(T + '/log', 'utf8').slice(-1500)); } catch (x) {} weg(); process.exit(1); });
