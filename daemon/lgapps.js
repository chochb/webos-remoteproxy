'use strict';
// Installierte Apps des LG fuer Favoriten und Belegung. Das Abo von listLaunchPoints bringt nur am Anfang die ganze Liste, danach je Installation
// oder Entfernung eine Meldung ueber die eine App (ohne Liste oder mit "change"). Darum dann, und beim Oeffnen der App, die Liste frisch holen
var URL = 'luna://com.webos.applicationManager/listLaunchPoints';
// luna(url, params, cb): eine Anfrage, eine Antwort. neu(liste): nur, wenn sich etwas geaendert hat
function LgApps(o) { this.luna = o.luna; this.neu = o.neu; this.warte = o.warte || 1000; this.pause = o.pause || 10000; this.stand = ''; this.uhr = null; this.t = 0; }
LgApps.prototype.setze = function (l) {
  var a = l.map(function (x) { return { id: x.id, title: x.title, farbe: /^#[0-9a-f]{6}$/i.test(x.iconColor) ? x.iconColor : '', bilder: [x.extraLargeIcon, x.largeIcon, x.mediumLargeIcon, x.icon] }; }), s = JSON.stringify(a);
  if (s !== this.stand) { this.stand = s; this.neu(a); }
};
LgApps.prototype.meldung = function (m) {
  var c = m.change || m.caseDetail && m.caseDetail.change;
  if (Array.isArray(m.launchPoints) && !(c && c.length)) return this.setze(m.launchPoints);
  var self = this; clearTimeout(this.uhr); this.uhr = setTimeout(function () { self.hole(); }, this.warte); // eine Installation meldet sich mehrfach
};
LgApps.prototype.hole = function () { var self = this; this.t = Date.now(); this.luna(URL, {}, function (m) { if (m.returnValue !== false && Array.isArray(m.launchPoints)) self.setze(m.launchPoints); }); };
// Jemand sieht die Auswahl an: nachsehen, aber nicht bei jedem Aufruf
LgApps.prototype.auffrischen = function () { if (Date.now() - this.t >= this.pause) this.hole(); };
module.exports = { LgApps: LgApps, URL: URL };
