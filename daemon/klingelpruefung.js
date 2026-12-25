'use strict';
// Einrichtung der Video-Klingel: prueft Schritt fuer Schritt, was der TV wirklich erreicht. Klingelt nicht, nimmt keinen Ruf an und oeffnet keine Tuer.
var net = require('net'), url = require('url'), settings = require('./settings');
// Diese Aktion bewirkt nichts (die Mitteilung gibt es nicht), Home Assistant antwortet aber nur, wenn der TV Aktionen ausfuehren darf
var HARMLOS = ['persistent_notification.dismiss', { notification_id: 'siriremote_pruefung' }];
// Liste zum Auswaehlen: Diese Aktion liest nur (hier: nichts, die Kennung gibt es nicht) und darf antworten, die Namen kommen ueber die Vorlage.
// Hoechstens 400 Eintraege und kurze Namen: Eine Nachricht fasst 64 KB. Was nach Klingel oder Tuer klingt, steht vorn und faellt so nie weg
var LESEND = ['recorder.get_statistics', { start_time: '2020-01-01 00:00:00', end_time: '2020-01-01 01:00:00', statistic_ids: 'sensor.siriremote_pruefung', period: 'hour', types: 'mean' }];
var LISTE = { sensor: ['expand(states.binary_sensor, states.input_boolean)', /kling|doorbell|bell\b|intercom|ringing|sonnette|timbre|campanello|deurbel|dzwonek|zvon/i, 'kling|ring|bell|intercom|t(ü|ue|u)r|door|eingang|entr|gate|sonnette|timbre|campanel|dzwon|zvon'],
  oeffner: ['states.button', /(ö|oe?)ffn|open|unlock|buzzer|ouvr|abrir|apri|otw|otvor/i, '(ö|oe?)ffn|open|unlock|buzzer|t(ü|ue|u)r|door|gate|eingang|ouvr|abrir|apri|otw|otvor'] };
function vorlage(l) { return "{% set n = namespace(a=[], b=[]) %}{% for s in " + l[0] + " %}{% set z = [s.entity_id, (s.name | string)[:40]] %}{% if (s.entity_id ~ ' ' ~ s.name) | lower is search('" + l[2] + "') %}{% set n.a = n.a + [z] %}{% else %}{% set n.b = n.b + [z] %}{% endif %}{% endfor %}{{ [n.a | count, (n.a + n.b)[:400]] | to_json }}"; }
// Geraete mit einem Sensor, der nach Klingel klingt, samt allem, was am selben Geraet haengt: [Name, Hersteller, Sensoren, Taster, Kamera-Adressen].
// Eine Adresse mit Zugangsdaten (@) bleibt in Home Assistant
var GERAETE = "{% set n = namespace(d=[], a=[]) %}{% for s in states.binary_sensor if (s.entity_id ~ ' ' ~ s.name) | lower is search('kling|bell|intercom|ringing|sonnette|timbre|campanel|dzwon|zvon') %}{% set d = device_id(s.entity_id) %}{% if d and d not in n.d and n.d | count < 12 %}{% set n.d = n.d + [d] %}{% endif %}{% endfor %}" +
  "{% for d in n.d %}{% set e = namespace(s=[], b=[], k=[]) %}{% for i in device_entities(d) if states[i] is not none %}{% set z = [i, (states[i].name | string)[:40]] %}{% set t = i.split('.')[0] %}" +
  "{% if t == 'binary_sensor' and e.s | count < 30 %}{% set e.s = e.s + [z] %}{% elif t == 'button' and e.b | count < 30 %}{% set e.b = e.b + [z] %}{% elif t == 'camera' %}{% for k, v in states[i].attributes.items() if v is string and v[:7] == 'rtsp://' and '@' not in v and e.k | count < 5 %}{% set e.k = e.k + [[k, v[:200]]] %}{% endfor %}{% endif %}{% endfor %}" +
  "{% set n.a = n.a + [[((device_attr(d, 'name_by_user') or device_attr(d, 'name')) | string)[:40], ((device_attr(d, 'manufacturer') or '') | string)[:40], e.s, e.b, e.k]] %}{% endfor %}{{ n.a | to_json }}";
var NEBEN = /batter|akku|online|connect|verb(i|u)nd|update|refresh|restart|neustart|identif/i;
var ZEIT = { zustand: 4000, kamera: 4000 };
// o: log, verbunden()->bool, ruf(dienst, daten, cb)->bool, abonniere() liest danach abos(); fuer Tests: zeit
function Pruefung(o) { this.o = o; this.Z = Object.assign({}, ZEIT, o.zeit); this.werte = {}; this.wartet = {}; this.namen = []; }
Pruefung.prototype.abos = function () { return this.namen; };
// Jeder gemeldete Zustand aus Home Assistant. Auch die der Klingel merken: Home Assistant schickt jeden je Verbindung nur einmal von selbst
Pruefung.prototype.wert = function (id, w) { this.werte[id] = w; var l = this.wartet[id] || []; delete this.wartet[id]; l.forEach(function (f) { f(w); }); };
Pruefung.prototype.vergiss = function () { this.werte = {}; };
// Zustand einer Entitaet, null = Home Assistant kennt sie nicht (dann meldet es nichts)
Pruefung.prototype.zustand = function (id) {
  var self = this; if (this.werte[id] !== undefined) return Promise.resolve(this.werte[id]);
  return new Promise(function (ok) {
    function f(w) { clearTimeout(t); ok(w); } var t = setTimeout(function () { var l = self.wartet[id] || [], i = l.indexOf(f); if (i >= 0) l.splice(i, 1); ok(null); }, self.Z.zustand);
    (self.wartet[id] = self.wartet[id] || []).push(f); if (self.namen.indexOf(id) < 0) self.namen = self.namen.concat(id).slice(-10); self.o.abonniere();
  });
};
// Lesende Abfrage mit Vorlage -> Antwort oder null
Pruefung.prototype.lies = function (v) {
  var self = this; if (!this.o.verbunden()) return Promise.resolve(null);
  return new Promise(function (ok) {
    function nein(t) { self.o.log('[klingel] Liste:', t); ok(null); }
    if (!self.o.ruf(LESEND[0], LESEND[1], function (gut, text, b) { if (!gut) return nein(text); try { var r = JSON.parse(String(b)).response; ok(typeof r === 'string' ? JSON.parse(r) : r); } catch (e) { nein('Antwort unlesbar'); } }, v)) nein('keine Verbindung');
  });
};
// Geraete, die eine Klingel sein koennten -> { ok, liste: [{ name, hersteller, sensor, oeffner, kamera }] }, was fehlt ist ''
Pruefung.prototype.geraete = function () {
  function beste(l, was) { l = l.filter(function (x) { return LISTE[was][1].test(x[0] + ' ' + x[1]) && !NEBEN.test(x[0] + ' ' + x[1]) && settings.klingelGueltig(was, x[0]); }); return l.length ? l[0][0] : ''; }
  // Die Adresse im Heimnetz zuerst, nie eine, die nur auf dem Rechner von Home Assistant gilt
  function kamera(l) { l = l.filter(function (x) { return !/^(127\.|localhost$|0\.0\.0\.0$|\[?::1)/.test(url.parse(x[1]).hostname || 'localhost') && settings.klingelGueltig('kamera', x[1]); }); return (l.filter(function (x) { return /lan|local/i.test(x[0]); })[0] || l[0] || ['', ''])[1]; }
  return this.lies(GERAETE).then(function (r) {
    if (!Array.isArray(r)) return { ok: false };
    try { return { ok: true, liste: r.map(function (g) { return { name: String(g[0]), hersteller: String(g[1]), sensor: beste(g[2], 'sensor'), oeffner: beste(g[3], 'oeffner'), kamera: kamera(g[4]) }; }).filter(function (g) { return g.sensor; }) }; } catch (e) { return { ok: false }; }
  });
};
// Entitaeten zum Auswaehlen -> { ok, liste: [[id, Name]], vorn: so viele passen vermutlich } oder { ok: false }
Pruefung.prototype.liste = function (was) {
  var l = Object.prototype.hasOwnProperty.call(LISTE, was) && LISTE[was]; if (!l) return Promise.resolve({ ok: false });
  return this.lies(vorlage(l)).then(function (r) {
    try {
      var n = r[0]; r = r[1].map(function (x, i) { return { x: [x[0], String(x[1])], r: i >= n ? 2 : l[1].test(x[0] + ' ' + x[1]) ? 0 : 1 }; }).filter(function (o) { return settings.klingelGueltig(was, o.x[0]); });
    } catch (e) { return { ok: false }; }
    function bis(k) { return r.filter(function (o) { return o.r <= k; }).length; }
    function cmp(a, b) { return a.r - b.r || a.x[1].localeCompare(b.x[1]) || (a.x[0] < b.x[0] ? -1 : 1); } r.sort(cmp); return { ok: true, liste: r.map(function (o) { return o.x; }), vorn: bis(0) || bis(1) };
  });
};
// Nur ob der Anschluss offen ist. Schon die Frage nach dem Bild koennte an der Sprechanlage einen Ruf annehmen
Pruefung.prototype.kamera = function (adresse) {
  var u = url.parse(adresse), ms = this.Z.kamera;
  return new Promise(function (ok) { var s = net.connect({ host: u.hostname, port: +u.port || 554 }), t = setTimeout(function () { fertig(false); }, ms); function fertig(x) { clearTimeout(t); s.destroy(); ok(x); } s.on('connect', function () { fertig(true); }); s.on('error', function () { fertig(false); }); });
};
// was: ha, sensor, kamera, oeffner -> { ok, grund, wert }. grund: getrennt, aktionen, form, unbekannt, weg, zu
Pruefung.prototype.pruefe = function (was, wert) {
  var self = this; function nein(g, w) { return { ok: false, grund: g, wert: w }; }
  if (was !== 'ha' && !settings.klingelGueltig(was, wert)) return Promise.resolve(nein('form'));
  if (was === 'kamera') return this.kamera(wert).then(function (x) { return x ? { ok: true } : nein('zu'); });
  if (!this.o.verbunden()) return Promise.resolve(nein('getrennt'));
  if (was === 'ha') return new Promise(function (ok) { if (!self.o.ruf(HARMLOS[0], HARMLOS[1], function (gut, text) { self.o.log('[klingel] Aktionen', gut ? 'erlaubt' : text); ok(gut ? { ok: true } : nein('aktionen')); })) ok(nein('aktionen')); });
  return this.zustand(wert).then(function (z) { return z === null ? nein('unbekannt') : z === 'unavailable' || was === 'sensor' && z === 'unknown' ? nein('weg', z) : { ok: true, wert: z }; });
};
module.exports = { Pruefung: Pruefung };
