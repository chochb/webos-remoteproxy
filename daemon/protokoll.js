'use strict';
// Was ins Protokoll kommt. Normal nur Fehler, Starts und Verbindungen, ohne Tasten und Apps. "Ausfuehrlich" schreibt alles mit und endet nach DAUER von selbst.
var fs = require('fs'), FEHLER = require('./bericht').FEHLER, DAUER = 24 * 3600 * 1000;
// Je Bereich: was auch normal bleibt. Bereiche, die hier nicht stehen, bleiben ganz (Verbindungen, Einrichtung, Akku ...)
var NORMAL = { remote: /^\{/, touch: /^(an|aus|Mess)/, lg: /^(Tasten-Socket|Halten|Steuerung)/, atv: /^(Halten|cechalten)/, 'atv-apps': /^(Liste|\d+ Apps)/, menue: /^(bereit|vom LG|vorab)/, bildton: /$^/, cec: /^abgelehnte/, start: /$^/,
  mitteilung: /^(Ansicht|Dialog|Hinweis|Home|nicht gezeigt)/, klingel: /^(Aktionen|Liste|Kamera|Dekoder|Sprechen|H\.264|aus Home|Einschalten|Tuer nicht|Film anhalten:|Film weiter:)/, siri: /^(Apple TV in|Apple TV nimmt|Sprachweg|kein|Apple TV hat beendet)/, sprache: /^(Film anhalten:|Film weiter:|Home|Fehler|Dekoder|Kodierer|Hinweis|[a-z]{2}$)/, tastentest: /$^/, tonweg: /$^/ };

// Zeile ohne Zeit; null = nicht schreiben. Von Fehlern bleibt alles ausser Taste und App
function normal(z) {
  var m = /^\[([\w-]+)\] ?(.*)$/.exec(z), b, t; if (!m) return z; b = m[1]; t = m[2];
  if (b === 'fg' || b === 'ziel' || b === 'menue' && /^gewaehlt/.test(t) || b === 'remote' && / (gedrueckt|losgelassen)/.test(t)) return null;
  if (Object.prototype.hasOwnProperty.call(NORMAL, b) && !NORMAL[b].test(t) && !FEHLER.test(t)) return null;
  if (b === 'lg' || b === 'atv') t = t.replace(/^[A-Z0-9_]+(?= )/, 'Taste');
  else if (b === 'companion') t = t.replace(/^[A-Z]+: /, 'Taste: ');
  else if (b === 'atv-apps') t = t.replace(/^\S+\.\S+/, 'App');
  else if (b === 'start') t = t.replace(/\b(APP|ATV):\S+/g, '$1').replace(/\| vorher .*/, '');
  return '[' + b + '] ' + t;
}

// o: { datei, jetzt() }
function Protokoll(o) {
  this.datei = o.datei; this.jetzt = o.jetzt || Date.now; this.bis = 0;
  try { var b = JSON.parse(fs.readFileSync(this.datei, 'utf8')).bis; if (typeof b === 'number' && isFinite(b)) this.bis = b; } catch (e) { /* nie eingeschaltet */ }
}
Protokoll.prototype.ausfuehrlich = function () { return this.bis > this.jetzt(); };
Protokoll.prototype.zeile = function (z) { return this.ausfuehrlich() ? z : normal(z); };
Protokoll.prototype.setze = function (an) {
  this.bis = an ? this.jetzt() + DAUER : 0;
  if (an) fs.writeFileSync(this.datei, JSON.stringify({ bis: this.bis })); else try { fs.unlinkSync(this.datei); } catch (e) { if (e.code !== 'ENOENT') throw e; }
};
// true, wenn die Zeit gerade abgelaufen ist
Protokoll.prototype.abgelaufen = function () { if (!this.bis || this.ausfuehrlich()) return false; this.setze(false); return true; };
Protokoll.prototype.stand = function () { return { an: this.ausfuehrlich(), bis: this.ausfuehrlich() ? this.bis : 0 }; };
module.exports = { Protokoll: Protokoll, normal: normal, DAUER: DAUER };
