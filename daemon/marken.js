'use strict';
// Zeichen der Hersteller fuer die HDMI-Anschluesse. Die Zeichnungen sind Marken Dritter und liegen deshalb nicht bei, siehe LIZENZEN.md.
// Auf Wunsch laedt der Browser des Nutzers sie direkt aus der Sammlung Simple Icons und gibt sie hier ab (setze), sie bleiben auf dem TV.
// Eine Datei markenzeichen.js daneben, gleich aufgebaut wie G unten, geht vor. 'f:' vorn heisst gefuellt, siehe symbol() in den Seiten.
var i18n = require('./i18n'), T = i18n.T, M = i18n.M;
var fs = require('fs'), DATEI = process.env.MARKEN_DATEI || require('path').join(__dirname, 'marken-geladen.json');
var QUELLE = 'https://cdn.jsdelivr.net/npm/simple-icons@16.41.0/icons/';
// Ladbar: Kennung: [Name, Datei in der Sammlung]
var LADBAR = [
  [M('Fernsehen und Streaming'), { appletv: ['Apple TV', 'appletv'], apple: ['Apple', 'apple'], google: ['Google', 'google'], android: ['Android TV', 'android'], nvidia: ['NVIDIA', 'nvidia'], roku: ['Roku', 'roku'], telekom: ['Telekom', 'deutschetelekom'], sky: ['Sky', 'sky'], vodafone: ['Vodafone', 'vodafone'], xiaomi: ['Xiaomi', 'xiaomi'], kodi: ['Kodi', 'kodi'], plex: ['Plex', 'plex'], jellyfin: ['Jellyfin', 'jellyfin'], emby: ['Emby', 'emby'] }],
  [M('Konsolen'), { playstation: ['PlayStation', 'playstation'], psfuenf: ['PlayStation 5', 'playstation5'], psvier: ['PlayStation 4', 'playstation4'], steam: ['Steam', 'steam'], steamdeck: ['Steam Deck', 'steamdeck'], sega: ['Sega', 'sega'], atari: ['Atari', 'atari'], meta: ['Meta', 'meta'] }],
  [M('Receiver und Ton'), { denon: ['Denon', 'denon'], yamaha: ['Yamaha', 'yamahacorporation'], sony: ['Sony', 'sony'], sonos: ['Sonos', 'sonos'], bose: ['Bose', 'bose'], jbl: ['JBL', 'jbl'], sennheiser: ['Sennheiser', 'sennheiser'], samsung: ['Samsung', 'samsung'], lg: ['LG', 'lg'], panasonic: ['Panasonic', 'panasonic'], toshiba: ['Toshiba', 'toshiba'], oppo: ['OPPO', 'oppo'] }],
  [M('Computer'), { macos: ['macOS', 'macos'], linux: ['Linux', 'linux'], raspberry: ['Raspberry Pi', 'raspberrypi'], intel: ['Intel', 'intel'], dell: ['Dell', 'dell'], hp: ['HP', 'hp'], lenovo: ['Lenovo', 'lenovo'], asus: ['ASUS', 'asus'], acer: ['Acer', 'acer'] }]
];
var FEST = null; try { FEST = require('./markenzeichen'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
// Alle Kennungen, die es gibt: Eine gespeicherte Wahl bleibt gueltig, auch wenn die Zeichen fehlen
var IDS = 'appletv apple firetv chromecast google android shield nvidia roku magentatv telekom sky vodafone xiaomi zidoo dune kodi plex jellyfin emby playstation psfuenf psvier xbox switch wii steam steamdeck sega atari meta marantz marantzm denon heos yamaha onkyo arcam sony sonos bose jbl sennheiser samsung lg panasonic toshiba oppo dolbyatmos bluray windows macos linux raspberry intel dell hp lenovo asus acer'.split(' ');
var ALLE = {}, GRUPPEN = [];
function gut(p) { return typeof p === 'string' && p.length < 10000 && /^M[-0-9A-Za-z., ]+$/i.test(p); }
function baue(g) { GRUPPEN = g; ALLE = {}; g.forEach(function (x) { Object.keys(x[1]).forEach(function (n) { ALLE[n] = x[1][n]; }); }); }
// z: { Kennung: Pfad }. Liefert die Gruppen mit dem, was brauchbar ist
function gruppen(z) {
  return LADBAR.map(function (g) { var o = {}; Object.keys(g[1]).forEach(function (n) { if (Object.prototype.hasOwnProperty.call(z, n) && gut(z[n])) o[n] = [g[1][n][0], z[n]]; }); return [g[0], o]; }).filter(function (g) { return Object.keys(g[1]).length; });
}
function lies() { if (FEST) return baue(FEST); var z = {}; try { z = JSON.parse(fs.readFileSync(DATEI, 'utf8')) || {}; } catch (e) {} baue(gruppen(z)); }
// Vom Browser geladene Zeichen merken, null: wieder weg. Liefert die Zahl
function setze(z) {
  if (FEST) throw new Error('fest');
  if (z === null) { try { fs.unlinkSync(DATEI); } catch (e) { if (e.code !== 'ENOENT') throw e; } baue([]); return 0; }
  var g = gruppen(z && typeof z === 'object' ? z : {}), o = {}, n = 0; g.forEach(function (x) { Object.keys(x[1]).forEach(function (k) { o[k] = x[1][k][1]; n++; }); });
  if (!n) throw new Error(M('Keine Icons erhalten')); fs.writeFileSync(DATEI + '.neu', JSON.stringify(o)); fs.renameSync(DATEI + '.neu', DATEI); baue(g); return n;
}
function stand() { var o = {}; LADBAR.forEach(function (g) { Object.keys(g[1]).forEach(function (n) { o[n] = QUELLE + g[1][n][1] + '.svg'; }); }); return { liste: liste(), fest: !!FEST, laden: o }; }
lies();
// Kennung des Herstellers aus der CEC-Meldung (IEEE-Nummer) -> Zeichen
var CEC = { 0x0010fa: 'apple', 0x000678: 'marantzm', 0x0005cd: 'denon', 0x00a0de: 'yamaha', 0x0009b0: 'onkyo', 0x080046: 'sony', 0x0000f0: 'samsung', 0x00e091: 'lg', 0x008045: 'panasonic', 0x000039: 'toshiba', 0x000c03: 'bose', 0x001a11: 'google' };
function gueltig(n) { return IDS.indexOf(n) >= 0; }
function kennt(n) { return typeof n === 'string' && Object.prototype.hasOwnProperty.call(ALLE, n); }
function pfad(n) { return 'f:' + ALLE[n][1]; }
function cec(v) { return typeof v === 'number' && Object.prototype.hasOwnProperty.call(CEC, v) && kennt(CEC[v]) ? CEC[v] : ''; }
function liste() { return [].concat.apply([], GRUPPEN.map(function (g) { return Object.keys(g[1]).map(function (n) { return { id: 'sym:' + n, label: g[1][n][0], group: T(g[0]), pfad: pfad(n) }; }); })); }
function name(n) { return kennt(n) ? ALLE[n][0] : ''; }
module.exports = { name: name, kennt: kennt, gueltig: gueltig, pfad: pfad, cec: cec, liste: liste, setze: setze, stand: stand };
