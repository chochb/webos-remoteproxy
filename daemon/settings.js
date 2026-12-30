'use strict';
// Einstellungen der Remote: Vorgaben, Pruefung, Speichern (einstellungen.json neben dem Daemon).
// Aktionen: LG-Taste (HOME ...), MENU (Shortcuts), FAV (Favoriten), PLAYPAUSE, NONE, SET:<Ziel> (LG-Einstellung), APP:<id> (App oder Eingang),
// AKT:<Name> (eigener Aufruf, siehe AKTIONEN), CEC<Anschluss>:<Funktion> (CEC-Funktion ans Geraet dort, siehe cecmenue.js), CEC<Anschluss>:ALLE (Liste davon), ATV:<Kennung> (App auf dem Apple TV),
// GLH:<Name> (Ansicht oder Funktion von Glasshouse, siehe glasshouse.js).
// Fest und nicht waehlbar: Pfeile, OK, Zurueck kurz, Lautstaerke, Ein/Aus (sonst sperrt man sich aus); Siri lang ist fuer Sprache vorgesehen.
// Kein Doppelklick fuer Pfeile, OK, Zurueck, Lautstaerke: Die drueckt man schnell hintereinander, und er verzoegert den einfachen Druck.
var fs = require('fs'), cecmenue = require('./cecmenue'), anschluss = require('./anschluss'), tippen = require('./tippen'), icons = require('./icons'), glasshouse = require('./glasshouse'), i18n = require('./i18n'), T = i18n.T, M = i18n.M;

var SPEEDS = [[460, 700], [350, 500], [260, 350], [200, 250], [165, 200]]; // [erster Schritt, jeder weitere], gilt auch fuer den Apple TV (finger.faktor); Klicks rutschen bis etwa 80
var HALTEN = [320, 200, 130, 100, 75]; // ms zwischen zwei Schritten, solange ein Pfeil am LG gehalten wird
var SPRECHER = ['apple', 'ha', 'aus'];
var DEFAULTS = {
  touch: { on: true, speed: 3, hold: true, echt: false, halten: 3 }, // halten: Stufe aus HALTEN, auch fuer die Pfeiltasten, nur am LG. echt: am Apple TV als Fingerbewegung statt Pfeiltasten. speed gilt fuer beides
  cec: [false, false, false, false], // je HDMI-Anschluss 1-4: Tasten per CEC an das Geraet dort, sonst an den LG
  hdmi: [{}, {}, {}, {}], // je HDMI-Anschluss: eigene Belegung { 'TV.long': Aktion ... } fuer cecmenue.TASTEN, Funktion des Geraets oder Aktion; was fehlt, gilt wie sonst
  hdmiLogo: ['', '', '', ''], // je HDMI-Anschluss: Bild in Favoriten, Shortcuts und App, siehe anschluss.js, leer = nach dem Geraet dort
  akku: 20, // Hinweis am LG ab diesem Akkustand in Prozent, 0 = aus
  akkuLaden: true, // Hinweise am LG: laedt, voll, vor dem Vollwerden abgesteckt
  akkuAn: true, // den Hinweis nach jedem Einschalten wiederholen, solange der Stand unter der Grenze liegt
  atvPort: 0, // Anschluss des Apple TV (App-Umschalter), 0 = keiner. Die Einrichtung setzt ihn
  ohneAtv: false, // in der Einrichtung gesagt: hier gibt es keinen Apple TV, dann fragt sie nicht noch einmal
  atvNetz: true, // Apple TV direkt uebers Netz steuern, wenn gekoppelt; sonst CEC
  atvTon: false, // Lauter, Leiser und Stumm an den Apple TV (Ton ueber HomePods), solange er im Bild und uebers Netz gekoppelt ist; sonst LG
  atvTonImmer: false, // mit atvTon: immer, egal was der LG zeigt (Menue, Startseite, App)
  keys: { 'TV.short': 'HOME', 'TV.long': 'QMENU', 'TV.double': 'AKT:apps', 'Back.long': 'EXIT', 'Siri.short': 'MENU', 'Siri.double': 'FAV',
    'PlayPause.short': 'PLAYPAUSE', 'PlayPause.long': 'NONE', 'PlayPause.double': 'NONE', 'Mute.short': 'MUTE', 'Mute.long': 'SET:SoundOut', 'Mute.double': 'NONE' }, // dazu Touchpad antippen, siehe unten
  menu: ['SET:', 'AKT:apps', 'AKT:eingaenge', 'AKT:aktionen'], // Aktionen und Einstellungen; alle vier oeffnen LGs eigene Ansichten
  fav: [], // Favoriten: Apps und Eingaenge als Kacheln, in dieser Reihenfolge
  favFuss: false, // die Shortcuts als Symbole in einer Zeile unter den Favoriten
  rad: true, // Shortcuts als Rad mit Symbolen (rad.js), sonst als Zeile mit Namen
  radGroesse: 2, // Groesse des Rads, 1 klein bis 4 sehr gross (Stufen in app-menue/index.html)
  radPlatz: 5, // Platz des Rads auf dem Bildschirm wie auf einem Ziffernblock von oben: 1 oben links, 5 Mitte, 9 unten rechts
  radRing: true, // Rad: nur Kreisen auf dem aeusseren Ring waehlt aus, nicht Wischen und Pfeile. Schwarze Remotes haben keinen Ring und wischen weiter
  radKlick: true, // dazu: Klick auf den Ring startet den Eintrag, sonst nur das Abheben (radLos); ohne radLos immer, die Mitte schliesst ja
  radLos: false, // Rad: Finger nach dem Wischen oder Antippen abheben startet den Eintrag wie OK
  menueZeit: 60, // Shortcuts, Favoriten und CEC-Liste schliessen nach so vielen Sekunden ohne Bedienung, siehe ZEITEN
  menueTon: 2, // Shortcuts und Favoriten an HDR und Farbton des Bildes anpassen (bildton.js): 0 aus bis 3 stark
  icons: {}, // Symbol je Shortcut: { Aktion: Name aus icons.js }, was fehlt, hat seine Vorgabe
  start: '', // nach dem Einschalten oeffnen: APP:<id> oder ATV:<Kennung>, leer = wie am LG eingestellt
  nacht: false, // auch in LGs naechtlicher Always-on-Pause einschaltbar, braucht mehr Strom (nacht.js)
  // Siri-Taste halten (halt) oder doppelklicken und halten (doppelt), je nachdem, was im Bild ist: 'apple' = Siri auf dem Apple TV, 'ha' = Home Assistant, 'aus'.
  // Ohne Kopplung in Apple Home geht halt statt an 'apple' an Home Assistant
  sprechen: { atv: { halt: 'apple', doppelt: 'aus' }, hdmi: { halt: 'ha', doppelt: 'aus' }, lg: { halt: 'ha', doppelt: 'aus' } },
  // Ist beim Halten der Siri-Taste ein Textfeld offen: den Satz als Text hineinschreiben, erkannt von Home Assistant. lg = Tastatur des LG, atv = die des Apple TV (sonst Apples Diktat ueber Siri)
  diktat: { lg: true, atv: false },
  stimme: false, // Antworten von Home Assistant auch sprechen
  antwortPause: true, // bei langen gesprochenen Antworten den Film am Apple TV anhalten, siehe sprechbild.js
  // Video-Klingel (klingel.js): Sensor in Home Assistant, der beim Klingeln an geht, RTSP-Adresse der Kamera und Button zum Oeffnen (leer = kein Oeffnen)
  klingel: { an: false, sensor: '', kamera: '', oeffner: '', pause: true, tonweg: true, tonStart: 'aus' }, // tonStart: Wert, auf dem der Tonausgang bei jedem Start stehen soll ('aus' = nicht pruefen); pause: Apple TV beim Rangehen anhalten; tonweg: Tonausgang ueber HDMI solange auf PCM
  // Mitteilungen aus Home Assistant (mitteilung.js). design: siri = wie die Menues, ha = Karte wie in der Companion App, lg = Hinweis und Dialog des LG; dauer: Sekunden, die der Hinweis bleibt
  mitteilungen: { an: true, design: 'siri', dauer: 20, groesse: 3 }, // groesse: 1 klein bis 3 gross (Stufen in app-menue/index.html), nicht bei lg
  sprache: 'auto', // Oberflaeche und Mitteilungen: auto = wie der LG, sonst ein Code aus i18n.js
  prozent: true, // Akkustand oben in den Shortcuts auch als Zahl
  einzeln: true, // touch und keys in remotes enthalten nur, was abweicht. Dateien bis 0.52 haben den Schalter nicht, dort waren es ganze Kopien
  remotes: {} // eigene Einstellungen je Adresse: { touch?: { speed? ... }, keys?: { 'TV.short'? ... }, menu?, fav?, sprechen?: { 'lg.halt'? ... } }, was fehlt, gilt wie fuer alle
};
// Touchpad antippen (tippen.js): fuenf Felder, je einfach, doppelt und halten, Vorgabe Nichts
tippen.FELDER.forEach(function (f) { ['short', 'double', 'long'].forEach(function (g) { DEFAULTS.keys['Tippen' + f + '.' + g] = 'NONE'; }); });
// Vorgabe bis 0.17: Wer sie nie geaendert hat, bekommt die neue
var MENU_ALT = ['SET:picture', 'SET:sound', 'APP:com.webos.app.homeconnect', 'SET:PictureModeSettings', 'SET:SoundOut', 'SET:Timer', 'SET:'];
var UMBENANNT = { 'APP:siriremote.proxy': 'AKT:app', 'UM:einstellungen': 'SET:', 'UM:apps': 'AKT:apps', 'UM:eingaenge': 'AKT:eingaenge', 'UM:aktionen': 'AKT:aktionen' }; // Dateien bis 0.18.0
var POWER = 'luna://com.webos.service.tvpower/power/', LAUNCH = 'luna://com.webos.applicationManager/launch', DASHBOARD = 'com.webos.app.homeconnect', SELBST = 'io.github.chochb.remoteproxy', SELBST_ALT = 'siriremote.proxy';
var AKTIONEN = {
  'AKT:home': [M('Hauptmenü'), LAUNCH, { id: 'com.webos.app.fullhome' }, { url: LAUNCH, params: { id: 'com.webos.app.home' } }], // wie die Haustaste; webOS 10 kennt fullhome nicht, dort ist es home
  'AKT:apps': [M('Apps'), LAUNCH, { id: 'com.webos.app.home' }], 'AKT:eingaenge': [M('Eingänge'), 'luna://com.webos.surfacemanager/showInputPicker', {}], // LGs App-Leiste und Eingangswahl
  'AKT:aktionen': [M('Aktionen'), 'luna://com.webos.service.systemUIManager/launch', { appId: 'com.webos.app.screenremote' }], // LGs "Weitere Aktionen"
  'AKT:cec': [M('Alle CEC-Befehle')], // Liste aus cecmenue.js fuer das Geraet im Bild, siehe cecmenue.listePort
  'AKT:bildaus': [M('Bildschirm aus'), POWER + 'turnOffScreen', {}], 'AKT:schoner': [M('Bildschirmschoner'), POWER + 'turnOnScreenSaver', {}], 'AKT:app': [M('Siri Remote App'), LAUNCH, { id: SELBST }] };
var MENUE = /^(FAV$|(SET|APP|AKT|ATV|GLH|CEC[1-4]):)/, CEC = /^CEC([1-4]):([A-Z]+)$/; // in den Shortcuts erlaubt
var ZEITEN = [10, 20, 30, 60]; // hoechstens 60: eigenmenue.js haelt ein Menue nach 65 s fuer geschlossen
var MENU_MAX = 8, FAV_MAX = 12, FAVORIT = /^(APP|ATV):/;
var BASIC = [['NONE', M('Nichts')], ['HOME', M('Startseite')], ['QMENU', M('Schnellmenü')], ['MENU', M('Shortcuts')], ['FAV', M('Favoriten')], ['EXIT', M('Beenden')], ['BACK', M('Zurück')], ['INFO', M('Info')], ['MUTE', M('Stumm')], ['PLAYPAUSE', M('Play/Pause')]];
var SETTINGS = [['SET:', M('Einstellungen')], ['SET:picture', M('Bild')], ['SET:PictureModeSettings', M('Bildmodus')], ['SET:sound', M('Ton')], ['SET:SoundOut', M('Tonausgabe')], ['SET:Timer', M('Timer')]];
var APP = /^APP:[A-Za-z0-9][\w.-]{0,99}$/, ATV = /^ATV:[A-Za-z0-9][\w.-]{0,150}$/, ADR = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/, HDMI = /^com\.webos\.app\.hdmi[1-4]$/;

// Kamera nur ohne Zugangsdaten in der Adresse: Die Einstellungen liest jeder freigegebene Browser
var KLINGEL = { sensor: /^(binary_sensor|input_boolean)\.[a-z0-9_]+$/, kamera: /^rtsp:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/[\w.\/-]*$/, oeffner: /^button\.[a-z0-9_]+$/ };

// Von Glasshouse sind Home und IPTV Ziele, der Rest gehoert in die Shortcuts
function favorit(a) { return FAVORIT.test(a) || glasshouse.ziel(a); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function opt(a, group) { return { id: a[0], label: a[1], group: group }; }

// Auswahl fuer die Oberflaeche, label fertig uebersetzt, group deutsch als Kennung (die Seite uebersetzt). apps: launchPoints, inputs: Geraete von eim, atv: Apps auf dem Apple TV
// cec: HDMI-Anschluesse, deren Geraet die CEC-Funktionen bekommen kann, glh: was Glasshouse hier kann
function catalog(apps, inputs, atv, cec, glh) {
  var c = BASIC.map(function (a) { return opt([a[0], T(a[1])], M('Tasten')); }).concat(SETTINGS.map(function (a) { return opt([a[0], T(a[1])], M('Einstellungen')); }));
  function mitFarbe(e, a) { if (a && a.farbe) e.farbe = a.farbe; return e; }
  for (var i = 1; i <= 4; i++) c.push(mitFarbe(opt(['APP:com.webos.app.hdmi' + i, inputName(inputs, i)], M('Eingänge')), (apps || []).filter(function (a) { return a.id === 'com.webos.app.hdmi' + i; })[0]));
  c = c.concat(Object.keys(AKTIONEN).map(function (a) { return opt([a, T(AKTIONEN[a][0])], M('Aktionen')); }), opt(['APP:' + DASHBOARD, 'Dashboard'], M('Aktionen')));
  (apps || []).forEach(function (a) {
    var id = 'APP:' + a.id;
    if (APP.test(id) && !HDMI.test(a.id) && a.id !== SELBST && a.id !== SELBST_ALT && !c.some(function (x) { return x.id === id; })) c.push(mitFarbe(opt([id, String(a.title || a.id)], M('Apps')), a));
  });
  (atv || []).forEach(function (a) { if (ATV.test('ATV:' + a.id)) c.push(opt(['ATV:' + a.id, a.title + ' (Apple TV)'], M('Apps auf dem Apple TV'))); });
  (glh || []).forEach(function (g) { c.push(opt([g.id, g.label], 'Glasshouse')); });
  (cec || []).forEach(function (p) {
    var n = cecName(inputs, p), g = n.indexOf('HDMI') ? n + ' (HDMI ' + p + ')' : n;
    [['CEC:ALLE', M('Alle Befehle')]].concat(cecmenue.LISTE).forEach(function (x) { c.push(opt(['CEC' + p + x[0].slice(3), n + ': ' + T(x[1])], g)); });
  });
  return c;
}
// Name des Geraets am Anschluss, wie es sich per CEC meldet, sonst der des Anschlusses
function cecName(inputs, p) { var d = (inputs || []).filter(function (x) { return x.port === p && /^HDMI_/.test(x.id); })[0]; return d && d.cec && d.cec[0] || inputName(inputs, p); }
function inputName(inputs, n) {
  var d = (inputs || []).filter(function (x) { return x.port === n && /^HDMI_/.test(x.id); })[0], l = d && String(d.label || '');
  return 'HDMI ' + n + (l && l.replace(/\s/g, '') !== 'HDMI' + n ? ' (' + l + ')' : '');
}

// Was fuer diese Remote gilt: eigene Teile, sonst die gemeinsamen
function fuer(s, a) { var e = s.remotes && s.remotes[a] || {}; function mit(t) { return e[t] ? Object.assign({}, s[t], e[t]) : s[t]; } return { touch: mit('touch'), keys: mit('keys'), menu: e.menu || s.menu, fav: e.fav || s.fav }; }
function stumm(s, a, ort) { var e = s.remotes && s.remotes[a]; return !!(e && e.sprechen && e.sprechen[ort + '.halt'] === 'aus'); }
// Wer auf die Siri-Taste dieser Remote hoert: 'apple', 'ha' oder 'aus'
function wer(s, a, ort, geste) { var e = s.remotes && s.remotes[a] || {}, k = ort + '.' + geste; return e.sprechen && e.sprechen[k] || s.sprechen[ort][geste]; }
// Alle Aktionen, die schon gespeichert sind
function benutzt(s) {
  return (s.start ? [s.start] : []).concat((s.hdmi || []).reduce(function (l, x) { return l.concat(Object.keys(x).map(function (k) { return x[k]; })); }, [])).concat([s].concat(Object.keys(s.remotes || {}).map(function (a) { return s.remotes[a]; })).reduce(function (l, x) { return l.concat(x.menu || [], x.fav || [], Object.keys(x.keys || {}).map(function (k) { return x.keys[k]; })); }, []));
}

// Favoriten sind Ziele (Apps, Eingaenge), Shortcuts sind Aktionen und Einstellungen. Das Dashboard zaehlt als Aktion, ein HDMI-Eingang darf in beiden stehen.
function ziel(a) { return FAVORIT.test(a) && a !== 'APP:' + DASHBOARD; }
// Dateien bis 0.38: Apps in den Shortcuts wandern ans Ende der Favoriten. Was dort keinen Platz hat, bleibt stehen
function trennen(x, fav) {
  x.menu = x.menu.filter(function (a) { if (!ziel(a) || anschluss.port(a)) return true; if (fav.indexOf(a) >= 0) return false; if (fav.length >= FAV_MAX) return true; fav.push(a); return false; });
  if (!x.menu.length) x.menu = clone(DEFAULTS.menu);
}
// Dateien von 0.38 und 0.39: nur die TV-Taste, { short, double, long }, Vorgabe CEC:HOME und NONE
function cecTVAlt(x) {
  var o = {}; if (!x || typeof x !== 'object') return o;
  if (x.short && x.short !== 'CEC:HOME') o['TV.short'] = x.short; ['double', 'long'].forEach(function (g) { if (x[g] && x[g] !== 'NONE') o['TV.' + g] = x[g]; }); return o;
}

// Liefert geprueftes Objekt oder wirft. ok(aktion) -> bool; Vorgaben fuellen fehlende Felder
function check(s, ok) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('kein Objekt');
  var r = clone(DEFAULTS);
  function bool(v, d, n) { if (v === undefined) return d; if (typeof v !== 'boolean') throw new Error(n + ' ungültig'); return v; }
  function int(v, d, lo, hi, n) { if (v === undefined) return d; if (typeof v !== 'number' || v % 1 || v < lo || v > hi) throw new Error(n + ' ungültig'); return v; }
  function act(v, n) { if (Object.prototype.hasOwnProperty.call(UMBENANNT, v)) v = UMBENANNT[v]; if (typeof v !== 'string' || !ok(v)) throw new Error(n + ': Aktion unbekannt'); return v; }
  function touch(t, d) { return { on: bool(t.on, d.on, 'touch.on'), speed: int(t.speed, d.speed, 1, SPEEDS.length, 'touch.speed'), hold: bool(t.hold, d.hold, 'touch.hold'), echt: bool(t.echt, d.echt, 'touch.echt'), halten: int(t.halten, d.halten, 1, HALTEN.length, 'touch.halten') }; }
  // Datei bis 0.21 (kein Doppelklick): Mute.long NONE war die Vorgabe, nicht gewaehlt
  function keys(k, d) { var o = {}; if (s.einzeln !== true && k['Mute.long'] === 'NONE' && k['TV.double'] === undefined) { k = clone(k); delete k['Mute.long']; } Object.keys(d).forEach(function (n) { o[n] = k[n] !== undefined ? act(k[n], n) : d[n]; }); return o; }
  // Nur die abweichenden Felder einer Remote. Kopie aus einer Datei bis 0.52: Was gleich ist wie fuer alle, folgt ab jetzt dem gemeinsamen Wert
  function eigen(x, alle, pruefe) { var g = pruefe(x, alle), o = {}; Object.keys(alle).forEach(function (n) { if (s.einzeln === true ? x[n] !== undefined : g[n] !== alle[n]) o[n] = g[n]; }); return o; }
  function menu(m) {
    if (!Array.isArray(m) || !m.length || m.length > MENU_MAX) throw new Error('menu: 1 bis ' + MENU_MAX + ' Einträge');
    return m.map(function (v) { v = act(v, 'menu'); if (!MENUE.test(v) || glasshouse.ziel(v)) throw new Error('menu: Eintrag nicht erlaubt'); return v; });
  }
  function fav(l) {
    if (!Array.isArray(l) || l.length > FAV_MAX) throw new Error('fav: höchstens ' + FAV_MAX + ' Favoriten');
    l = l.map(function (v) { v = act(v, 'fav'); if (!favorit(v)) throw new Error('fav: Eintrag nicht erlaubt'); return v; });
    return l.filter(function (v, i) { return l.indexOf(v) === i; });
  }
  function alt(x) { return JSON.stringify(x.menu) === JSON.stringify(MENU_ALT); }
  r.touch = touch(s.touch || {}, r.touch); r.keys = keys(s.keys || {}, r.keys); if (s.menu !== undefined && !alt(s)) r.menu = menu(s.menu); if (s.fav !== undefined) r.fav = fav(s.fav); r.prozent = bool(s.prozent, r.prozent, 'prozent');
  if (s.start !== undefined && s.start !== '') { r.start = act(s.start, 'start'); if (!FAVORIT.test(r.start)) throw new Error('start: Eintrag nicht erlaubt'); }
  if (s.sprache !== undefined) { if (s.sprache !== 'auto' && !i18n.kennt(s.sprache)) throw new Error('sprache ungültig'); r.sprache = s.sprache; }
  if (s.sprechen !== undefined) {
    if (!s.sprechen || typeof s.sprechen !== 'object') throw new Error('sprechen ungültig');
    Object.keys(r.sprechen).forEach(function (o) { var x = s.sprechen[o] || {}; ['halt', 'doppelt'].forEach(function (g) { if (x[g] === undefined) return; if (SPRECHER.indexOf(x[g]) < 0) throw new Error('sprechen ungültig'); r.sprechen[o][g] = x[g]; }); });
  } else if (s.siri === 'apple' || s.siri === 'ha') Object.keys(r.sprechen).forEach(function (o) { r.sprechen[o].halt = s.siri; }); // Datei aus 0.44
  if (s.diktat !== undefined) { if (!s.diktat || typeof s.diktat !== 'object') throw new Error('diktat ungültig'); r.diktat = { lg: bool(s.diktat.lg, r.diktat.lg, 'diktat.lg'), atv: bool(s.diktat.atv, r.diktat.atv, 'diktat.atv') }; }
  r.stimme = bool(s.stimme, r.stimme, 'stimme'); r.antwortPause = bool(s.antwortPause, r.antwortPause, 'antwortPause');
  if (s.mitteilungen !== undefined) {
    var mi = s.mitteilungen; if (!mi || typeof mi !== 'object') throw new Error('mitteilungen ungültig'); r.mitteilungen.an = bool(mi.an, true, 'mitteilungen.an'); r.mitteilungen.dauer = int(mi.dauer, 20, 5, 300, 'mitteilungen.dauer'); r.mitteilungen.groesse = int(mi.groesse, 3, 1, 3, 'mitteilungen.groesse');
    if (mi.design !== undefined) { if (['siri', 'ha', 'lg'].indexOf(mi.design) < 0) throw new Error('mitteilungen.design ungültig'); r.mitteilungen.design = mi.design; }
  }
  if (s.klingel !== undefined) {
    if (!s.klingel || typeof s.klingel !== 'object') throw new Error('klingel ungültig'); r.klingel.an = bool(s.klingel.an, false, 'klingel.an'); r.klingel.pause = bool(s.klingel.pause, true, 'klingel.pause'); r.klingel.tonweg = bool(s.klingel.tonweg, true, 'klingel.tonweg'); if (s.klingel.tonStart !== undefined) { if (['aus', 'auto', 'pcm', 'passThrough'].indexOf(s.klingel.tonStart) < 0) throw new Error('klingel.tonStart ungültig'); r.klingel.tonStart = s.klingel.tonStart; }
    Object.keys(KLINGEL).forEach(function (n) { var v = s.klingel[n]; if (v === undefined || v === '') return; if (typeof v !== 'string' || v.length > 200 || !KLINGEL[n].test(v)) throw new Error('klingel.' + n + ' ungültig'); r.klingel[n] = v; });
    if (!r.klingel.sensor || !r.klingel.kamera) r.klingel.an = false;
  }
  r.atvPort = int(s.atvPort, r.atvPort, 0, 4, 'atvPort'); r.ohneAtv = !r.atvPort && bool(s.ohneAtv, r.ohneAtv, 'ohneAtv');
  r.atvNetz = bool(s.atvNetz, r.atvNetz, 'atvNetz'); r.atvTon = bool(s.atvTon, r.atvTon, 'atvTon'); r.atvTonImmer = bool(s.atvTonImmer, r.atvTonImmer, 'atvTonImmer'); r.nacht = bool(s.nacht, r.nacht, 'nacht');
  r.akku = int(s.akku, r.akku, 0, 50, 'akku'); r.akkuAn = bool(s.akkuAn, r.akkuAn, 'akkuAn'); r.akkuLaden = bool(s.akkuLaden, r.akkuLaden, 'akkuLaden');
  // Aeltere Datei ohne cec: Dort war der Anschluss des Apple TV der einzige gesteuerte
  if (s.cec === undefined) r.cec = [1, 2, 3, 4].map(function (n) { return n === r.atvPort; });
  else {
    if (!Array.isArray(s.cec) || s.cec.length !== 4) throw new Error('cec: vier Schalter');
    r.cec = s.cec.map(function (v, i) { return bool(v === undefined ? null : v, false, 'cec ' + (i + 1)); });
  }
  var h = s.hdmi; if (h === undefined && Array.isArray(s.cecTV)) h = s.cecTV.map(cecTVAlt);
  if (h !== undefined) {
    if (!Array.isArray(h) || h.length !== 4) throw new Error('hdmi: vier Anschlüsse');
    r.hdmi = h.map(function (x, i) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('hdmi: Eintrag ungültig');
      var o = {}; cecmenue.TASTEN.forEach(function (k) { if (x[k] !== undefined) o[k] = cecmenue.code(x[k]) !== null ? x[k] : act(x[k], 'hdmi ' + (i + 1)); }); return o;
    });
  }
  if (s.hdmiLogo !== undefined) {
    if (!Array.isArray(s.hdmiLogo) || s.hdmiLogo.length !== 4 || !s.hdmiLogo.every(anschluss.gueltig)) throw new Error('hdmiLogo ungültig');
    r.hdmiLogo = s.hdmiLogo.slice();
  }
  var e = s.remotes === undefined ? {} : s.remotes; if (!e || typeof e !== 'object' || Array.isArray(e)) throw new Error('remotes ungültig');
  Object.keys(e).forEach(function (a) {
    var x = e[a], o = {}; if (!ADR.test(a) || !x || typeof x !== 'object') throw new Error('remotes: Eintrag ungültig');
    [['touch', touch], ['keys', keys]].forEach(function (p) { if (!x[p[0]]) return; var t = eigen(x[p[0]], r[p[0]], p[1]); if (Object.keys(t).length) o[p[0]] = t; }); if (x.menu && !alt(x)) o.menu = menu(x.menu); if (x.fav) o.fav = fav(x.fav);
    if (x.sprechen) Object.keys(r.sprechen).forEach(function (ort) { ['halt', 'doppelt'].forEach(function (g) { var k = ort + '.' + g, w = x.sprechen[k]; if (w === undefined) return; if (SPRECHER.indexOf(w) < 0) throw new Error('sprechen ungültig'); if (!o.sprechen) o.sprechen = {}; o.sprechen[k] = w; }); });
    if (Object.keys(o).length) r.remotes[a] = o;
  });
  trennen(r, r.fav); Object.keys(r.remotes).forEach(function (a) { var o = r.remotes[a]; if (o.menu) trennen(o, o.fav || r.fav); });
  r.favFuss = bool(s.favFuss, r.favFuss, 'favFuss'); r.rad = bool(s.rad, r.rad, 'rad'); r.radGroesse = int(s.radGroesse, r.radGroesse, 1, 4, 'radGroesse'); r.radPlatz = int(s.radPlatz, r.radPlatz, 1, 9, 'radPlatz'); r.radRing = bool(s.radRing, r.radRing, 'radRing'); r.radKlick = bool(s.radKlick, r.radKlick, 'radKlick'); r.radLos = bool(s.radLos, r.radLos, 'radLos'); if (s.menueZeit !== undefined) { if (ZEITEN.indexOf(s.menueZeit) < 0) throw new Error('menueZeit ungültig'); r.menueZeit = s.menueZeit; } r.menueTon = int(s.menueTon, r.menueTon, 0, 3, 'menueTon');
  // Unbekanntes faellt still weg, die App dazu kann inzwischen entfernt sein
  if (s.icons && typeof s.icons === 'object') Object.keys(s.icons).slice(0, 100).forEach(function (a) { if (MENUE.test(a) && ok(a) && icons.kennt(s.icons[a]) && s.icons[a] !== icons.vorgabe(a)) r.icons[a] = s.icons[a]; });
  return r;
}
// Beim Laden kann die App-Liste noch fehlen: dann reicht die Form
function shape(v) { return BASIC.concat(SETTINGS).some(function (a) { return a[0] === v; }) || Object.prototype.hasOwnProperty.call(AKTIONEN, v) || APP.test(v) || ATV.test(v) || cecTeil(v) !== null || glasshouse.name(v) !== null; }
// { port, id } zu CEC<Anschluss>:<Funktion>, id null = alle Befehle; sonst null
function cecTeil(v) { var m = CEC.exec(v), id = m && 'CEC:' + m[2]; return !m ? null : m[2] === 'ALLE' ? { port: +m[1], id: null } : cecmenue.code(id) !== null ? { port: +m[1], id: id } : null; }

function load(file, log) {
  try {
    var s = JSON.parse(fs.readFileSync(file, 'utf8')); if (s && s.atvPort === undefined) s.atvPort = 2; // Vorgabe bis 0.68
    return check(s, shape);
  } catch (e) {
    if (e.code !== 'ENOENT') log('[einstellungen]', e.message, '-> Vorgaben');
    return clone(DEFAULTS);
  }
}
function save(file, s) { fs.writeFileSync(file + '.neu', JSON.stringify(s, null, 1)); fs.renameSync(file + '.neu', file); }

// Belegung fuer lgkeys.Mapper, Grundlage ist dessen DEFAULT_MAP
function keyMap(base, s) {
  var m = {}; Object.keys(base).forEach(function (n) { m[n] = base[n]; });
  if (s.touch) ['Up', 'Down', 'Left', 'Right'].forEach(function (n) { m[n] = Object.assign({}, m[n], { repeat: HALTEN[s.touch.halten - 1] }); });
  m.Back = { short: 'BACK' }; m.TV = {}; m.Siri = {}; m.PlayPause = {}; m.Mute = {};
  Object.keys(s.keys).forEach(function (n) { var p = n.split('.'); if (s.keys[n] !== 'NONE') { if (!m[p[0]]) m[p[0]] = {}; m[p[0]][p[1]] = s.keys[n]; } });
  // Ohne lange und doppelte Belegung sofort beim Druecken ausloesen. Siri nicht: langes Halten bleibt frei
  // Doppelt antippen: short immer abwarten, sonst laege beim zweiten Tippen schon das Menue davon im Bild und naehme es an
  tippen.FELDER.forEach(function (f) { var x = m['Tippen' + f]; if (x && x.double) x.warten = true; });
  ['TV', 'PlayPause', 'Mute'].forEach(function (n) { if (m[n].short && !m[n].long && !m[n].double) m[n] = { key: m[n].short }; });
  return m;
}
// Aufruf zu einer Aktion: { url, params }, dazu sonst: Aufruf, falls der erste scheitert, fuer den Apple TV { atv: Kennung }, fuer Glasshouse { glh: Name }, fuer CEC { cec: Funktion, port } oder { liste: Anschluss oder 'bild' }
function aufruf(a) {
  var c = cecTeil(a); if (c) return c.id ? { cec: c.id, port: c.port } : { liste: c.port }; if (a === 'AKT:cec') return { liste: 'bild' };
  if (ATV.test(a)) return { atv: a.slice(4) }; var g = glasshouse.name(a); if (g) return { glh: g }; var x = Object.prototype.hasOwnProperty.call(AKTIONEN, a) && AKTIONEN[a]; return x ? x[3] ? { url: x[1], params: x[2], sonst: x[3] } : { url: x[1], params: x[2] } : { url: LAUNCH, params: launchParams(a) }; }
// Ziel fuer applicationManager/launch
function launchParams(a) {
  if (a.indexOf('SET:') === 0) return { id: 'com.palm.app.settings', params: a.length > 4 ? { target: a.slice(4) } : {} };
  return { id: a.slice(4) };
}
// Taugt der Text fuer dieses Feld der Klingel?
function klingelGueltig(n, v) { return Object.prototype.hasOwnProperty.call(KLINGEL, n) && typeof v === 'string' && v.length <= 200 && KLINGEL[n].test(v); }
module.exports = { klingelGueltig: klingelGueltig, DEFAULTS: DEFAULTS, SPEEDS: SPEEDS, MENU_MAX: MENU_MAX, FAV_MAX: FAV_MAX, catalog: catalog, inputName: inputName, cecName: cecName, check: check, fuer: fuer, wer: wer, stumm: stumm, HALTEN: HALTEN, ziel: ziel, benutzt: benutzt, load: load, save: save, keyMap: keyMap, launchParams: launchParams, aufruf: aufruf, MENU_ALT: MENU_ALT, clone: clone };
