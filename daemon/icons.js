'use strict';
// Symbole der Shortcuts in der Fusszeile der Favoriten. Eigene Zeichnungen: Linien in einem Feld 24 x 24, je ein Pfad.
var marken = require('./marken'), i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var KREIS = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18';
var ICONS = {
  zahnrad: [M('Einstellungen'), 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1'],
  bild: [M('Bild'), 'M3 5h18v12H3zM8 21h8'],
  regler: [M('Bildmodus'), 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h9M17 17h3M15 15v4'],
  ton: [M('Ton'), 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'],
  lautsprecher: [M('Tonausgabe'), 'M6 3h12v18H6zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M12 7h.01'],
  glocke: [M('Klingel'), 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4M12 3v2'],
  palette: [M('Farben'), 'M12 3a9 9 0 1 0 0 18c1.6 0 2.2-1.1 1.6-2.4-.7-1.6.2-2.6 1.9-2.6H18a3 3 0 0 0 3-3c0-5.6-4-10-9-10M7.5 12h.1M9.5 8h.1M14.5 8h.1M17 11.5h.1'],
  mikrofon: [M('Mikrofon'), 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6'],
  timer: [M('Timer'), 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 9v4l3 2M9 2h6'],
  haus: [M('Hauptmenü'), 'M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5'],
  apps: [M('Apps'), 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  eingang: [M('Eingänge'), 'M13 4h7v16h-7M3 12h11M10 8l4 4-4 4'],
  mehr: [M('Aktionen'), KREIS + 'M8 12h.01M12 12h.01M16 12h.01'],
  aus: [M('Bildschirm aus'), 'M12 3v8M7 6a8 8 0 1 0 10 0'],
  mond: [M('Bildschirmschoner'), 'M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10z'],
  remote: [M('Siri Remote App'), 'M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M12 14h.01M12 17.5h.01'],
  finger: [M('Touchpad'), 'M9 11V5a1.8 1.8 0 0 1 3.6 0v5.5l4.6 1a2.2 2.2 0 0 1 1.7 2.5l-.7 4.2a3.4 3.4 0 0 1-3.3 2.8h-3.4a3.4 3.4 0 0 1-2.7-1.4L4.9 14.8a1.7 1.7 0 0 1 2.6-2.1L9 14.2z'],
  akku: [M('Akku'), 'M3 7.5h15.5v9H3zM21.5 10.5v3M6 10.5v3M9 10.5v3'],
  schloss: [M('Schloss'), 'M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 8 0V11M12 15v2'],
  liste: [M('Alle Befehle'), 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01'],
  inhalte: [M('Inhalte'), 'M3 6a1 1 0 0 1 1-1h5l2 2.5h9a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'],
  disc: [M('Disc-Menü'), KREIS + 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5'],
  info: [M('Info'), KREIS + 'M12 11v5M12 8h.01'],
  programm: [M('Programmführer'), 'M4 5h16v15H4zM4 10h16M10 10v10M10 15h10M8 3v3M16 3v3'],
  untertitel: [M('Untertitel'), 'M3 5h18v14H3zM6.5 15h5M14 15h3.5M6.5 11.5h2M11 11.5h6.5'],
  stopp: [M('Stopp'), 'M6 6h12v12H6z'],
  dashboard: ['Dashboard', 'M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z'],
  stern: [M('Stern'), 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3 7.6 14 3 9.6l6.3-.8z'],
  herz: [M('Herz'), 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z'],
  musik: [M('Musik'), 'M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 0 2.5 2.5 2.5 2.5 0 0 0-2.5-2.5M17.5 13.5a2.5 2.5 0 1 0 2.5 2.5 2.5 2.5 0 0 0-2.5-2.5'],
  film: [M('Film'), 'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4'],
  spiel: [M('Spiel'), 'M8 7h8a5 5 0 0 1 5 5v3a3 3 0 0 1-5.4 1.8L14.5 15h-5l-1.1 1.8A3 3 0 0 1 3 15v-3a5 5 0 0 1 5-5zM8 9.5v4M6 11.5h4M15 10.5h.01M17 12.5h.01'],
  sport: [M('Sport'), KREIS + 'M12 3v18M3 12h18M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8'],
  nachrichten: [M('Nachrichten'), 'M4 4h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM17 9h4v9a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4'],
  wetter: [M('Wetter'), 'M7 19a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.5a4.3 4.3 0 0 1-.5 8.5z'],
  licht: [M('Licht'), 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.4.5.8.5 1.6h6c0-.8.1-1.2.5-1.6A6 6 0 0 0 12 3z'],
  kamera: [M('Kamera'), 'M3 7h4l2-3h6l2 3h4v12H3zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  internet: [M('Internet'), KREIS + 'M3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3'],
  receiver: [M('Receiver'), 'M3 6h18v11H3zM6 17v2M18 17v2M16 9.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6 10h5M6 13h3'],
  box: [M('Box'), 'M3 9h18v7H3zM6 16v2M18 16v2M15 12.5h.01M18 12.5h.01'],
  computer: [M('Computer'), 'M5 5h14v10H5zM2 19h20'],
  soundbar: [M('Soundbar'), 'M2 9h20v6H2zM5.5 12h.01M9 12h.01M15 12h.01M18.5 12h.01'],
  stick: [M('Streaming-Stick'), 'M8 8h8v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1zM10 8V3h4v5M12 17h.01'],
  satellit: [M('Satellit'), 'M5 5a10 10 0 0 0 14 14zM12 12l4-4M17 6h.01M9.5 17.5L8 21h7'],
  garage: [M('Garage'), 'M3 21V9l9-5 9 5v12M7 21v-9h10v9M7 15h10M7 18h10'],
  gesicht: [M('Gesicht'), KREIS + 'M9 10h.01M15 10h.01M8.5 14.5a4 4 0 0 0 7 0']
};
// Nur fuer die Oberflaeche, nicht als Symbol eines Shortcuts waehlbar
var BEDIEN = {
  nichts: KREIS + 'M5.7 5.7l12.6 12.6', pause: 'M4 6l8 6-8 6zM16 6v12M20 6v12', stumm: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5', zurueck: 'M9 5l-5 5 5 5M4 10h11a5 5 0 0 1 0 10h-3', beenden: KREIS + 'M9 9l6 6M15 9l-6 6',
  stift: 'M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4', muell: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', neu: 'M5 12a7 7 0 1 0 2.2-5.1M7 3v4h4', tempo: 'M4.5 18a9 9 0 1 1 15 0M12 14l4-5', groesse: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  kette: 'M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L11.6 6.7M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.5-1.5', trennen: 'M13.5 5.2a4 4 0 0 1 5.3 5.7l-1.6 1.6M10.5 18.8a4 4 0 0 1-5.3-5.7l1.6-1.6M4 4l16 16',
  tastatur: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M18 10h.01M8 14h8', hoerer: 'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v3a3 3 0 0 1-3 3A13 13 0 0 1 3 6a3 3 0 0 1 3-3z', auge: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  lupe: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L21 21', blitz: 'M13 2L5 14h6l-1 8 8-12h-6z', rad: KREIS + 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v5M12 16v5M3 12h5M16 12h5', plus: 'M12 5v14M5 12h14', los: 'M7 4l12 8-12 8z'
};
var TASTE = { NONE: 'nichts', HOME: 'haus', QMENU: 'regler', MENU: 'apps', FAV: 'stern', EXIT: 'beenden', BACK: 'zurueck', INFO: 'info', MUTE: 'stumm', PLAYPAUSE: 'pause' };
var VORGABE = { 'SET:': 'zahnrad', 'SET:picture': 'bild', 'SET:PictureModeSettings': 'regler', 'SET:sound': 'ton', 'SET:SoundOut': 'lautsprecher', 'SET:Timer': 'timer',
  'AKT:home': 'haus', 'AKT:apps': 'apps', 'AKT:eingaenge': 'eingang', 'AKT:aktionen': 'mehr', 'AKT:cec': 'liste', 'AKT:bildaus': 'aus', 'AKT:schoner': 'mond', 'AKT:app': 'remote', 'APP:com.webos.app.homeconnect': 'dashboard' };
var GLH = { home: 'haus', iptv: 'satellit', leiste: 'dashboard', einstellungen: 'regler', eingaenge: 'eingang', wechsler: 'inhalte', ha: 'haus', heller: 'licht', dunkler: 'mond', ton: 'lautsprecher', ambiente: 'palette', signal: 'info' };
var CEC = { ALLE: 'liste', HOME: 'haus', SETUP: 'zahnrad', CONTENTS: 'inhalte', FAVORITES: 'stern', TOPMENU: 'disc', OPTIONS: 'mehr', INFO: 'info', GUIDE: 'programm', INPUT: 'eingang', SOUND: 'ton', SUBTITLE: 'untertitel', STOP: 'stopp' };
function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function kennt(n) { return typeof n === 'string' && hat(ICONS, n); }
function vorgabe(a) { var g = /^GLH:(\w+)$/.exec(a); if (g && hat(GLH, g[1])) return GLH[g[1]]; var c = /^CEC[1-4]:(\w+)$/.exec(a); if (c && hat(CEC, c[1])) return CEC[c[1]]; return hat(VORGABE, a) ? VORGABE[a] : /^APP:com\.webos\.app\.hdmi/.test(a) ? 'eingang' : 'apps'; }
// Name des Symbols fuer eine Aktion, wahl: gespeicherte Auswahl { Aktion: Name }
function name(a, wahl) { return wahl && hat(wahl, a) && kennt(wahl[a]) ? wahl[a] : vorgabe(a); }
// Symbol einer Aktion in den Auswahllisten
function fuer(a) { return hat(TASTE, a) ? TASTE[a] : vorgabe(a); }
function pfad(n) { return hat(ICONS, n) ? ICONS[n][1] : marken.pfad(n); }
function liste() { return Object.keys(ICONS).map(function (n) { return { id: n, label: T(ICONS[n][0]), pfad: ICONS[n][1] }; }); }
module.exports = { BEDIEN: BEDIEN, fuer: fuer, kennt: kennt, vorgabe: vorgabe, name: name, pfad: pfad, liste: liste };
