var assert = require('assert'), fs = require('fs'), path = require('path'), E = require('./einrichten');
var T = fs.mkdtempSync('/tmp/siriremote-test-'), H = T + '/hcifilter', P = T + '/pairing', NEU = T + '/neu', ENDE = T + '/ende';
fs.mkdirSync(H); fs.mkdirSync(P);
var seen = [], werte = { simplinkEnable: 'off', simplinkAutoPowerOn: 'off', bleAdvertisingOnOff: 'on', automaticUpdate: 'on' }, sets = [], kaputt = false;
function luna(u, p, cb) {
  setImmediate(function () {
    if (kaputt) return cb({ returnValue: false, errorText: 'kaputt' });
    if (/get/.test(u)) { var s = {}; s[p.keys[0]] = werte[p.keys[0]]; if (s[p.keys[0]] === undefined) return cb({ returnValue: false, errorText: 'There is no matched result from DB' }); return cb({ returnValue: true, settings: s }); }
    var k = Object.keys(p.settings)[0]; sets.push(p.category + '/' + k); werte[k] = p.settings[k]; cb({ returnValue: true });
  });
}
var s = new E.Setup({ log: function () {}, emit: function (x) { seen.push(x.phase); }, luna: luna, dir: H, merk: T + '/vorher.json', neu: NEU, out: T + '/out', poll: 20 });
// Nachbildung von pair_flow.sh; der Ablauf kommt aus der Datei fall
function skript(fall) {
  fs.writeFileSync(H + '/pair_flow.sh', 'trap \'trap "" INT TERM; echo zu > ' + ENDE + '; exit 1\' INT TERM\n' + {
    ok: 'sleep 0.1; echo "Dienst ohne Aufloesung neu gestartet"; sleep 0.1; echo "aa 20" > ' + NEU + '; sleep 0.1; echo "Gekoppelt: aa"',
    gen1: 'echo "Dienst ohne Aufloesung neu gestartet"; sleep 0.1; echo "aa g1" > ' + NEU + '; sleep 0.1; echo "Jetzt an der Remote mehrmals Lauter druecken"; sleep 0.1; echo "Gekoppelt: aa"',
    halb: 'echo "Dienst ohne Aufloesung neu gestartet"; sleep 0.1; echo "aa g1" > ' + NEU + '; sleep 0.1; echo "Jetzt an der Remote mehrmals Lauter druecken"; sleep 0.1; echo "ACHTUNG: HID-Eintrag fehlt"; echo "Gekoppelt: aa"',
    nichts: 'echo "Dienst ohne Aufloesung neu gestartet"; sleep 0.1; echo "Keine neue Remote gekoppelt, alles wie vorher"; exit 1',
    unfertig: 'echo "Dienst ohne Aufloesung neu gestartet"; echo "x Remote im Pairing-Advertising: aa"; sleep 0.6; echo "Keine neue Remote gekoppelt, alles wie vorher"; exit 1',
    voll: 'echo "Schon 2 Remotes eingetragen (x), mehr als 2 gehen nicht"; exit 1', fehler: 'exit 3',
    haengt: 'echo "Dienst ohne Aufloesung neu gestartet"; sleep 30' }[fall] + '\n');
}
function lauf(fall, soll, dann) {
  skript(fall); seen = []; s.pair(); assert.throws(function () { s.pair(); }, /schon/);
  (function warte(n) { if (s.p) { assert(n < 200, fall + ' haengt'); return setTimeout(warte, 20, n + 1); } assert.deepStrictEqual(seen, soll, fall + ': ' + seen); dann(); })(0);
}
// Tasten einer neuen Remote waehrend der Kopplung: nirgends weitergeben, auch das spaete Loslassen nicht. Bekannte Remotes wirken weiter
(function () {
  var q = new E.Setup({ log: function () {}, emit: function () {}, dir: H }), alt = 'aa:aa:aa:aa:aa:01', neu = 'bb:bb:bb:bb:bb:02';
  function b(a, n, d) { return q.schluckt(a, 'button', { name: n, down: d }); }
  assert(!b(neu, 'Back', true), 'ohne Kopplung'); fs.writeFileSync(H + '/peers', alt + '\n'); q.merkeBekannte(); q.p = { pid: 0 }; fs.writeFileSync(H + '/peers', alt + '\n' + neu + '/1\n');
  assert(b(neu, 'Back', true)); assert(q.schluckt(neu, 'touch', {})); assert(!b(alt, 'Back', true)); assert(!b(alt, 'Back', false)); assert(!q.schluckt(null, 'link', {})); assert(!q.schluckt(neu, 'link', {}));
  q.p = null; assert(b(neu, 'Back', false), 'Loslassen nach dem Ende'); assert(!b(neu, 'Back', true)); assert(!b(neu, 'Back', false)); assert(!q.schluckt(neu, 'touch', {}));
  q.p = { pid: 0 }; q.weg = alt; assert(!b(neu, 'Back', true), 'Entkoppeln sperrt nichts'); fs.unlinkSync(H + '/peers');
})();
skript('ok'); assert.throws(function () { s.pair(); }, /unvollst/); assert.strictEqual(s.state().phase, 'bereit');
fs.writeFileSync(P + '/pair_gatt.js', ''); fs.writeFileSync(P + '/suchsignal.js', '');
assert.throws(function () { s.stop(); }, /nicht abbrechen/);
lauf('ok', ['start', 'suche', 'gefunden', 'ok'], function () {
  lauf('gen1', ['start', 'suche', 'gefunden', 'lauter', 'ok'], function () {
  lauf('halb', ['start', 'suche', 'gefunden', 'lauter', 'halb'], function () {
  lauf('nichts', ['start', 'suche', 'nichts'], function () {
  lauf('unfertig', ['start', 'suche', 'unfertig'], function () {
    lauf('voll', ['start', 'voll'], function () {
      lauf('fehler', ['start', 'fehler'], function () {
        skript('haengt'); seen = []; s.pair();
        setTimeout(function () { s.stop(); }, 300);
        (function warte(n) { if (s.p) { assert(n < 100, 'Abbruch haengt'); return setTimeout(warte, 20, n + 1); } assert.deepStrictEqual(seen, ['start', 'suche', 'suche', 'abbruch']); assert(fs.existsSync(ENDE), 'Skript raeumt auf'); lg(); })(0);
      });
    });
  });
  });
  });
  });
});
function lg() {
  s.lgRead(function (e, r) {
    assert(!e); assert.deepStrictEqual(r.map(function (x) { return x.value; }), ['off', 'off', 'on', 'on']); assert(!fs.existsSync(T + '/vorher.json'), 'Lesen aendert nichts');
    s.lgOn(function (e, r) {
      assert(!e); assert(r.every(function (x) { return x.value === x.soll; })); assert.deepStrictEqual(sets, ['other/simplinkEnable', 'other/simplinkAutoPowerOn', 'support/automaticUpdate'], 'nur was aus war');
      werte.simplinkEnable = 'off';
      s.lgOn(function (e) {
        assert(!e); assert.strictEqual(JSON.parse(fs.readFileSync(T + '/vorher.json'))[1].value, 'off', 'erste Werte bleiben gemerkt');
        fs.mkdirSync(T + '/daemon'); fs.writeFileSync(T + '/daemon/weckfilter-aus', ''); werte.simplinkEnable = 'off'; werte.bleAdvertisingOnOff = 'off';
        s.lgOn(function (e, r) { // Wecken aus (C5): Einschalten ueber Bluetooth bleibt unberuehrt
          assert(!e && r.length === 3, 'ohne alwaysOn auf dem LG'); assert.strictEqual(werte.bleAdvertisingOnOff, 'off'); assert.strictEqual(werte.simplinkEnable, 'on'); 
          werte.alwaysOn = 'off'; werte.simplinkEnable = 'off'; werte.automaticUpdate = 'on'; sets = [];
          s.lgOn(function (e, r) { // einzeln: nur diese Einstellung
            assert(!e && r.length === 4); assert.deepStrictEqual(sets, ['general/alwaysOn']); assert.strictEqual(werte.simplinkEnable, 'off');
            var alt = JSON.parse(fs.readFileSync(T + '/vorher.json')); assert.strictEqual(alt.filter(function (x) { return x.key === 'alwaysOn'; })[0].value, 'off', 'spaeter dazugekommene Einstellung gemerkt'); assert.strictEqual(alt[0].value, 'off');
            s.lgOn(function (e) {
              assert(/gibt es hier nicht/.test(e.message)); assert.strictEqual(sets.length, 1); fs.unlinkSync(T + '/daemon/weckfilter-aus'); fs.rmdirSync(T + '/daemon');
              kaputt = true; s.lgOn(function (e) { assert(/kaputt/.test(e.message)); http(); });
            }, 'bleAdvertisingOnOff');
          }, 'alwaysOn');
        });
      });
    });
  });
}
function http() {
  function ruf(url, m, local, allowed) { var a = null; var da = s.http(url, { method: m }, {}, { answer: function (r, c, o) { a = [c, o]; }, post: function (q, r, f) { try { f({}); } catch (e) { a = [400, { error: e.message }]; } }, local: function () { return local; }, allowed: function () { return allowed; } }); return da ? a : false; }
  assert.strictEqual(ruf('/api/status', 'GET'), false); assert.strictEqual(ruf('/api/setup', 'GET')[0], 200);
  assert.strictEqual(ruf('/api/setup/pair', 'POST', false, true)[0], 403, 'Koppeln nur am TV'); assert.strictEqual(ruf('/api/setup/lg', 'POST', false, false)[0], 403);
  assert.strictEqual(ruf('/api/setup/stop', 'POST', true, true)[0], 400); assert.strictEqual(ruf('/api/setup/x', 'POST', true, true)[0], 404);
  fs.readdirSync(H).forEach(function (f) { fs.unlinkSync(H + '/' + f); }); fs.readdirSync(P).forEach(function (f) { fs.unlinkSync(P + '/' + f); }); fs.rmdirSync(H); fs.rmdirSync(P);
  fs.readdirSync(T).forEach(function (f) { fs.unlinkSync(T + '/' + f); }); fs.rmdirSync(T);
  assert(!/[^\x00-\x7f]/.test(fs.readFileSync(path.join(__dirname, 'public/onboarding.html'), 'utf8')), 'onboarding.html enthaelt Nicht-ASCII');
  ['onboarding', 'index'].forEach(function (f) { // gleichnamige Funktionen ueberschreiben sich still
    var n = (fs.readFileSync(path.join(__dirname, 'public', f + '.html'), 'utf8').match(/^  function \w+\(/gm) || []); assert(n.length > 5); assert.deepStrictEqual(n.filter(function (x, i) { return n.indexOf(x) !== i; }), [], f + '.html: Funktion doppelt');
  });
  console.log('OK einrichten');
}
