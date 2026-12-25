'use strict';
// Sprachen, Aufbau wie im HA-Panel: Der deutsche Text ist der Schluessel, je Sprache eine Datei i18n/<code>.json. Fehlt etwas: Englisch, dann Deutsch.
// Neue Sprache: i18n/<code>.json aus en.json anlegen und hier eine Zeile. test_i18n.js prueft, dass nichts fehlt; danach tools/i18n_app.js fuer die App-Huelle.
// Namen, Adressen und das Protokoll werden nie uebersetzt.
var fs = require('fs'), path = require('path');
var LISTE = [['en', 'English'], ['de', 'Deutsch'], ['fr', 'Fran\u00e7ais'], ['nl', 'Nederlands'], ['es', 'Espa\u00f1ol'], ['it', 'Italiano'], ['pl', 'Polski'], ['sk', 'Sloven\u010dina']];
var texte = { de: {} }, code = 'de', hat = Object.prototype.hasOwnProperty;

function lade(c) {
  if (!texte[c]) try { texte[c] = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', c + '.json'), 'utf8')); } catch (e) { console.log('[i18n]', c, e.message); texte[c] = {}; }
  return texte[c];
}
function kennt(c) { return LISTE.some(function (l) { return l[0] === c; }); }
// wahl: 'auto' oder Code, tv: Sprache des LG wie 'de-DE'
function aufloesen(wahl, tv) { var c = String(wahl && wahl !== 'auto' ? wahl : tv || 'en').toLowerCase().split(/[-_]/)[0]; return kennt(c) ? c : 'en'; }
// true = geaendert
function setze(c) { if (c === code || !kennt(c)) return false; code = c; return true; }
function fuell(t, a) { return t.replace(/\{(\d+)\}/g, function (p, i) { return +i + 1 < a.length ? String(a[+i + 1]) : p; }); }
function finde(c, s) { if (c === 'de') return s; var t = lade(c); if (hat.call(t, s)) return t[s]; t = lade('en'); return hat.call(t, s) ? t[s] : s; }
// T('Akku {0} %', 5): Text in der eingestellten Sprache
function T(s) { return fuell(finde(code, String(s)), arguments); }
// Merkt einen Text nur vor, uebersetzt wird er spaeter mit T
function M(s) { return s; }
// Ein Text in allen Sprachen, um eigene Dialoge wiederzuerkennen
function alle(s) { return LISTE.map(function (l) { return finde(l[0], s); }); }
// Skript fuer die Seiten: SPRACHE und T, nur ASCII
function seite(wahl) {
  var t = code === 'de' ? {} : Object.assign({}, lade('en'), lade(code));
  return ('var SPRACHE = ' + JSON.stringify({ code: code, wahl: wahl, texte: t }) + ';\n').replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }) + SEITE;
}
// Laeuft im Browser (ES5). Elemente mit data-t: Ihr deutscher Inhalt ist der Schluessel
var SEITE = 'function T(s) { var a = arguments, t = Object.prototype.hasOwnProperty.call(SPRACHE.texte, s) ? SPRACHE.texte[s] : String(s); return t.replace(/\\{(\\d+)\\}/g, function (p, i) { return +i + 1 < a.length ? String(a[+i + 1]) : p; }); }\n' +
  'T.seite = function () { document.documentElement.lang = SPRACHE.code; document.title = T(document.title); Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (e) { e.textContent = T(e.textContent.trim()); }); };\n';
module.exports = { LISTE: LISTE, T: T, M: M, setze: setze, aufloesen: aufloesen, kennt: kennt, alle: alle, seite: seite, SEITE: SEITE, code: function () { return code; } };
