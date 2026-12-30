'use strict';
var assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), T = require('./tonweg').Tonweg;
(async function () {
  var file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tonweg')), 'tonweg.json'), tv = { hdmi2: 'auto', hdmi3: 'passThrough' }, aus = 'external_arc', stur = 0, logs = [], sets = [];
  function luna(u, p, cb) { setTimeout(function () { var e = p.dimension.audioInput; if (/setSystem/.test(u)) { sets.push(e + ':' + p.settings.soundOutputDigital); if (stur) stur--; else tv[e] = p.settings.soundOutputDigital; return cb({ returnValue: true }); } cb(tv[e] ? { dimension: { audioInput: e }, settings: { soundOutputDigital: tv[e], soundOutput: aus } } : { returnValue: false }); }, 2); }
  function neu() { return new T({ log: function () { logs.push([].slice.call(arguments).join(' ')); }, luna: luna, file: file, ms: 5 }); }
  function da() { return fs.existsSync(file); }
  var t = neu(), z = t.an('hdmi3'); await t.kette; assert(tv.hdmi3 === 'pcm' && da() && tv.hdmi2 === 'auto'); z(); z(); await t.kette; assert(tv.hdmi3 === 'passThrough' && !da() && t.gewollt === 0);
  sets = []; t.an('hdmi3')(); await t.kette; assert(tv.hdmi3 === 'passThrough' && !da() && !sets.length, 'sofort wieder zu: gar nicht erst umstellen');
  aus = 'tv_speaker'; z = t.an('hdmi3'); await t.kette; assert(tv.hdmi3 === 'passThrough' && !da(), 'LG-Lautsprecher: nichts tun'); z(); await t.kette; aus = 'external_arc';
  z = t.an('hdmi1'); await t.kette; z(); await t.kette; assert(!da(), 'unbekannter Eingang');
  z = t.an('hdmi3'); await t.kette; stur = 2; z(); await t.kette; assert(tv.hdmi3 === 'passThrough' && !da(), 'noch einmal versuchen');
  z = t.an('hdmi3'); await t.kette; tv.hdmi3 = 'auto'; z(); await t.kette; assert(tv.hdmi3 === 'auto' && !da(), 'von Hand umgestellt bleibt'); tv.hdmi3 = 'passThrough';
  z = t.an('hdmi3'); await t.kette; stur = 9; z(); await t.kette; assert(da() && tv.hdmi3 === 'pcm'); stur = 0; await t.nachholen(); assert(!da() && tv.hdmi3 === 'passThrough', 'spaeter nachholen');
  t.an('hdmi3'); await t.kette; assert(da()); t = neu(); await t.nachholen(); assert(!da() && tv.hdmi3 === 'passThrough', 'nach einem Absturz');
  var a = t.an('hdmi3'), b = t.an('hdmi3'); await t.kette; a(); await t.kette; assert.strictEqual(tv.hdmi3, 'pcm', 'noch gebraucht'); b(); await t.kette; assert.strictEqual(tv.hdmi3, 'passThrough');
  // Pruefung beim Start: verstellte Eingaenge richten und melden, sonst nichts anfassen, nie waehrend der Klingel
  var ge = 0; t.o.gerichtet = function () { ge++; }; tv = { hdmi2: 'pcm', hdmi3: 'passThrough', hdmi4: 'auto' }; sets = []; await t.pruefe('aus'); assert(!sets.length);
  await t.pruefe('passThrough'); assert.deepStrictEqual(sets, ['hdmi2:passThrough', 'hdmi4:passThrough']); assert.strictEqual(ge, 1); sets = []; await t.pruefe('passThrough'); assert(!sets.length && ge === 1);
  a = t.an('hdmi3'); await t.kette; await t.pruefe('passThrough'); assert.strictEqual(tv.hdmi3, 'pcm', 'Klingel offen'); a(); await t.kette; assert.strictEqual(tv.hdmi3, 'passThrough');
  tv.hdmi3 = 'pcm'; fs.existsSync(file) && fs.unlinkSync(file); await t.nachholen(); assert.strictEqual(tv.hdmi3, 'pcm'); await t.pruefe('passThrough'); assert.strictEqual(tv.hdmi3, 'passThrough', 'auch ohne gemerkten Wert');
  // webOS 4: ein Tonausgang fuer alles, Abfragen je Eingang liefern nichts (C9, 30.12.2026)
  var eins = 'passThrough'; sets = []; function luna4(u, p, cb) { setTimeout(function () { if (p.dimension) return cb({ returnValue: false, errorText: 'There is no matched result from DB' }); if (/setSystem/.test(u)) { eins = p.settings.soundOutputDigital; sets.push(eins); return cb({ returnValue: true }); } cb({ returnValue: true, dimension: {}, settings: { soundOutputDigital: eins, soundOutput: 'external_arc' } }); }, 2); }
  function neu4() { var x = neu(); x.o.luna = luna4; return x; }
  t = neu4(); assert(!t.gemeinsam); await t.lies('hdmi1'); assert(t.gemeinsam); a = t.an('alle'); await t.kette; assert(eins === 'pcm' && da()); b = t.an('hdmi3'); await t.kette; a(); await t.kette; assert.strictEqual(eins, 'pcm'); b(); await t.kette; assert(eins === 'passThrough' && !da()); assert.deepStrictEqual(sets, ['pcm', 'passThrough']);
  t.an('alle'); await t.kette; assert(eins === 'pcm' && da()); t = neu4(); await t.nachholen(); assert(eins === 'passThrough' && !da(), 'nach einem Absturz, gemeinsam'); eins = 'auto'; await t.pruefe('passThrough'); assert.strictEqual(eins, 'passThrough');
  // Geraet mit einem Wert je Eingang, auf dem HDMI 1 bis 3 nie benutzt wurden: nicht gemeinsam
  t = neu(); sets = []; t.o.luna = function (u, p, cb) { setTimeout(function () { var e = p.dimension && p.dimension.audioInput; if (/setSystem/.test(u)) { sets.push(p); return cb({ returnValue: true }); } if (e && e !== 'hdmi4') return cb({ returnValue: false, errorText: 'There is no matched result from DB' }); cb({ returnValue: true, dimension: e ? { audioInput: e } : {}, settings: { soundOutputDigital: 'passThrough', soundOutput: 'external_arc' } }); }, 2); };
  assert.strictEqual(await t.lies('hdmi1'), null); assert.strictEqual(t.gemeinsam, false); assert.strictEqual(await t.lies('alle'), null); a = t.an('hdmi1'); await t.kette; b = t.an('alle'); await t.kette; a(); b(); await t.kette; assert(!sets.length && !da(), 'nie benutzter Eingang: nichts umstellen'); assert.strictEqual((await t.lies('hdmi4')).soundOutputDigital, 'passThrough');
  // Gar keine Antwort (LG startet noch): offen lassen, spaeter noch einmal fragen
  t = neu(); t.o.luna = function (u, p, cb) { cb(null); }; assert.strictEqual(await t.lies('hdmi1'), null); assert.strictEqual(t.gemeinsam, undefined);
  fs.writeFileSync(file, '{"ein":"x"}'); await t.nachholen(); console.log('OK tonweg'); process.exit(0);
})().catch(function (e) { console.error(e); process.exit(1); });
