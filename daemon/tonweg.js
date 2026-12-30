'use strict';
// Reicht der LG den Ton eines HDMI-Eingangs per eARC nur durch, fehlt darin der Ton unserer Ansicht (C5, 23.12.2026: mit "Pass Through" stumm, mit "PCM" zu hoeren).
// Darum stellt der LG den digitalen Tonausgang dieses Eingangs waehrend der Klingel auf PCM und danach zurueck. Er merkt ihn sich je Eingang.
// webOS 4 kennt nur einen Tonausgang fuer alles (gemeinsam): Dort gilt das auch, wenn eine App im Bild ist.
// Der alte Wert steht solange in einer Datei: Nach einem Absturz oder Ausschalten holt nachholen() das Zurueckstellen nach.
var fs = require('fs'), S = 'luna://com.webos.settingsservice/', WERT = 'pcm', WERTE = ['auto', 'pcm', 'passThrough'], EIN = ['hdmi1', 'hdmi2', 'hdmi3', 'hdmi4'], VERSUCHE = 4;
// o: log, luna(uri, daten, cb), file; fuer Tests: ms
function Tonweg(o) { this.o = o; this.ms = o.ms || 1500; this.kette = Promise.resolve(); this.gewollt = 0; }
Tonweg.prototype.ruf = function (was, daten) { var self = this; return new Promise(function (ok) { self.o.luna(S + was, daten, function (m) { ok(m || {}); }); }); };
Tonweg.prototype.lies = function (ein) {
  var self = this, keys = ['soundOutputDigital', 'soundOutput']; function gut(m) { var s = m.settings || {}; return WERTE.indexOf(s.soundOutputDigital) >= 0 ? s : null; }
  function frage(e) { return self.ruf('getSystemSettings', { category: 'sound', dimension: { audioInput: e }, keys: keys }).then(function (m) { return m.returnValue === false && /no matched result/i.test(m.errorText) ? 'leer' : (m.dimension || {}).audioInput === e ? gut(m) : null; }); }
  function alle() { return self.ruf('getSystemSettings', { category: 'sound', keys: keys }).then(function (m) { var s = gut(m); if (s) self.gemeinsam = true; return s; }); }
  if (this.gemeinsam) return alle(); if (this.gemeinsam === false) return EIN.indexOf(ein) < 0 ? Promise.resolve(null) : frage(ein).then(function (s) { return s === 'leer' ? null : s; });
  // Noch offen: gemeinsam nur, wenn kein einziger Eingang einen eigenen Wert kennt. Ein nie benutzter Eingang allein genuegt nicht
  return Promise.all(EIN.map(frage)).then(function (l) {
    if (l.every(function (s) { return s === 'leer'; })) return alle(); if (l.some(function (s) { return s && s !== 'leer'; })) self.gemeinsam = false;
    var s = l[EIN.indexOf(ein)]; return s && s !== 'leer' ? s : null;
  });
};
Tonweg.prototype.setze = function (ein, wert) {
  var self = this, d = { category: 'sound', settings: { soundOutputDigital: wert } }; if (!this.gemeinsam) d.dimension = { audioInput: ein };
  return this.ruf('setSystemSettings', d).then(function () { return self.lies(ein); }).then(function (s) { return !!s && s.soundOutputDigital === wert; });
};
Tonweg.prototype.merker = function () { try { var m = JSON.parse(fs.readFileSync(this.o.file, 'utf8')); return /^(hdmi[1-4]|alle)$/.test(m.ein) && WERTE.indexOf(m.wert) >= 0 ? m : null; } catch (e) { return null; } };
Tonweg.prototype.reihe = function (f) { var self = this; this.kette = this.kette.then(f).catch(function (e) { self.o.log('[tonweg]', e.message); }); return this.kette; };
// ein: 'hdmi1' bis 'hdmi4', bei gemeinsamem Tonausgang auch 'alle' -> Funktion zum Zurueckstellen, liefert ein Promise
Tonweg.prototype.an = function (ein) {
  var self = this, fertig = false; this.gewollt++;
  this.reihe(function () {
    if (fertig || self.merker()) return;
    return self.lies(ein).then(function (s) {
      if (!s || !/arc|optical/.test(s.soundOutput) || s.soundOutputDigital === WERT || fertig) return;
      fs.writeFileSync(self.o.file, JSON.stringify({ ein: ein, wert: s.soundOutputDigital })); // erst merken, dann umstellen
      return self.setze(ein, WERT).then(function (ok) { self.o.log('[tonweg]', ein, s.soundOutputDigital, '->', WERT, ok ? 'ok' : 'nicht angenommen'); });
    });
  });
  return function () { if (fertig) return; fertig = true; self.gewollt--; return self.nachholen(); };
};
// Zurueckstellen, falls noch etwas offen ist und gerade niemand den Ton braucht
Tonweg.prototype.nachholen = function () {
  var self = this; return this.reihe(function versuch(n) {
    var m = self.merker(); n = n || 1; if (!m || self.gewollt) return;
    function weg(text) { fs.unlinkSync(self.o.file); self.o.log('[tonweg]', m.ein, text); }
    return self.lies(m.ein).then(function (s) {
      if (s && s.soundOutputDigital !== WERT) return weg('steht schon auf ' + s.soundOutputDigital); // inzwischen von Hand umgestellt
      return self.setze(m.ein, m.wert).then(function (ok) {
        if (ok) return weg('zurueck auf ' + m.wert); if (n >= VERSUCHE) return self.o.log('[tonweg]', m.ein, 'nicht zurueckgestellt, spaeter noch einmal');
        return new Promise(function (r) { setTimeout(r, self.ms); }).then(function () { return versuch(n + 1); });
      });
    });
  });
};
// Bei jedem Start: Steht der digitale Tonausgang der HDMI-Eingaenge auf dem gewuenschten Wert? Sonst richten. o.gerichtet(wert) meldet es
Tonweg.prototype.pruefe = function (soll) {
  var self = this; if (WERTE.indexOf(soll) < 0) return Promise.resolve();
  return this.reihe(function () {
    var n = 0, p = Promise.resolve(); if (self.gewollt) return;
    ['hdmi1', 'hdmi2', 'hdmi3', 'hdmi4'].forEach(function (ein) {
      p = p.then(function () { return self.lies(ein); }).then(function (s) {
        if (!s || s.soundOutputDigital === soll || self.gewollt) return;
        return self.setze(ein, soll).then(function (ok) { if (ok) n++; self.o.log('[tonweg] Start:', ein, s.soundOutputDigital, '->', soll, ok ? 'ok' : 'nicht angenommen'); });
      });
    });
    return p.then(function () { if (n && self.o.gerichtet) self.o.gerichtet(soll); });
  });
};
module.exports = { Tonweg: Tonweg };
