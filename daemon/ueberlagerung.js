'use strict';
// webOS 4: Fenster anderer Apps ueber dem Bild, z. B. eine Frage aus Home Assistant (Glasshouse). getForegroundAppInfo meldet dort weiter nur HDMI, die Tasten
// gingen an den Apple TV statt an die Frage (C9, 29.12.2026). getAppLifeEvents nennt sie: "foreground" mit der Fensterart, danach "close" und "stop".
var ART = '_WEBOS_WINDOW_TYPE_OVERLAY', EIGEN = 'siriremote.menu', LG = /^com\.(webos|palm|lge)\./, MAX = 11 * 60000;
// geaendert(): nach jeder Aenderung; jetzt() fuer Tests
function Ueberlagerung(geaendert, jetzt) { this.g = geaendert; this.jetzt = jetzt || Date.now; this.l = {}; }
// Fenster fuer die Liste. Nach MAX zaehlt eines nicht mehr: Fehlt sein Ende, blieben die Tasten sonst beim LG
Ueberlagerung.prototype.fenster = function () { var s = this, t = this.jetzt(); return Object.keys(this.l).filter(function (a) { return t - s.l[a] >= 0 && t - s.l[a] < MAX; }).map(function (a) { return { appId: a, windowType: ART }; }); };
// Ereignis aus getAppLifeEvents
Ueberlagerung.prototype.ereignis = function (ev) {
  if (!ev || !ev.appId || ev.appId === EIGEN) return; var vorher = Object.keys(this.l).join();
  if (ev.event === 'foreground' && ev.windowType === ART) { if (!LG.test(ev.appId)) this.l[ev.appId] = this.jetzt(); }
  else if (ev.event === 'foreground') this.l = {}; // Das Bild ist wieder vorn. Beim Oeffnen kommt diese Meldung vor der des Fensters
  else if (/^(close|stop|background|pause)$/.test(ev.event)) delete this.l[ev.appId];
  if (Object.keys(this.l).join() !== vorher) this.g();
};
module.exports = { Ueberlagerung: Ueberlagerung, MAX: MAX };
