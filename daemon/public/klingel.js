'use strict';
// Gefuehrte Einrichtung der Video-Klingel, fuenf Schritte. Ein Haken heisst: Der Fernseher hat es gerade selbst geprueft.
// u: Bausteine aus index.html (el, row, rows, say, save, copy, post, overlay, button, close, isOpen, render, zurueck, pin, haVerbinden, D(), da()->bool Seite offen, fokus(id))
function KlingelSeite(u) {
  var S = {}, ohneTuer = false, probiert = false, sprung = true, offen = 0;
  var KLEIN = 'display:block;font-weight:400;font-size:.75em;opacity:.65;overflow-wrap:anywhere';
  var FELD = {
    sensor: [T('Klingelsensor'), 'binary_sensor.\u2026', T('Der Sensor in Home Assistant, der beim Klingeln auf \u201ean\u201c geht.')],
    kamera: [T('Kamera (RTSP-Adresse)'), 'rtsp://\u2026', T('Die Adresse der T\u00fcrkamera im Heimnetz, ohne Benutzername und Passwort. Gepr\u00fcft wird nur, ob sie erreichbar ist.')],
    oeffner: [T('T\u00fcr\u00f6ffner'), 'button.\u2026', T('Der Taster in Home Assistant, der die T\u00fcr \u00f6ffnet. Beim Pr\u00fcfen bleibt die T\u00fcr zu.')]
  };
  var GRUND = {
    getrennt: T('Home Assistant ist nicht verbunden.'),
    aktionen: T('Home Assistant hat nicht geantwortet. \u00d6ffne dort Einstellungen, Ger\u00e4te & Dienste, ESPHome, den Eintrag dieses Fernsehers und seine Optionen. Erlaube dem Ger\u00e4t, Aktionen auszuf\u00fchren.'),
    unbekannt: T('Home Assistant kennt diesen Namen nicht.'),
    weg: T('Home Assistant kennt ihn, er ist aber gerade nicht verf\u00fcgbar.'),
    zu: T('Unter dieser Adresse antwortet nichts.')
  };
  var FORM = { sensor: T('Der Name beginnt mit binary_sensor. oder input_boolean.'), kamera: T('Die Adresse beginnt mit rtsp:// und enth\u00e4lt kein Passwort.'), oeffner: T('Der Name beginnt mit button.') };
  function text(was, r) { return r.grund === 'form' ? FORM[was] : GRUND[r.grund] || r.grund; }
  function wert(was) { return was === 'ha' ? String(!!(u.D().ha || {}).verbunden) : u.D().settings.klingel[was]; }
  function frage(was, w) { return u.post('/api/klingel/pruefen', { was: was, wert: w }); }
  function neu() { if (u.da() && !u.isOpen()) u.render(); }
  // Ergebnis gilt fuer genau diesen Wert; aendert er sich, wird neu geprueft
  function pruefe(was) {
    var w = wert(was), s = S[was]; if (s && s.w === w) return s; s = S[was] = { w: w, laeuft: !!w }; if (!w) return s;
    function da(r) { if (S[was] !== s) return; s.laeuft = false; s.ok = r.ok; s.text = r.ok ? '' : text(was, r);
      // Alles geprueft: von selbst auf den naechsten Schritt, einmal je Besuch und nach jeder Eingabe
      if (sprung && !Object.keys(S).some(function (x) { return S[x] && S[x].laeuft; })) { var a = document.activeElement; if (sprung === 2 || !a || a === document.body || a.id === 'zurueck') u.fokus('kle-weiter'); sprung = false; } neu(); }
    frage(was, was === 'ha' ? undefined : w).then(da, function (e) { if (e.pin) return u.pin(); da({ ok: false, grund: e.message }); }); return s;
  }
  function sichern(was, v, r) { S[was] = r ? { w: v, ok: r.ok, text: r.ok ? '' : text(was, r) } : null; var c = u.copy(); c.klingel[was] = v; if (!v && was !== 'oeffner') c.klingel.an = false; u.close(); sprung = 2; u.fokus('kle-weiter'); u.save(c); }
  // Sensor und Tueroeffner kommen als Liste aus Home Assistant: erst was passt, auf Wunsch alles mit Suche. Ohne Liste und bei der Kamera wird getippt
  function eintragen(was) {
    var nr = ++offen, l = document.getElementById('list'), m; u.overlay(FELD[was][0]); if (was === 'kamera') return tippen(was);
    l.appendChild(m = u.el('p', 'hint', T('Liste wird aus Home Assistant geladen \u2026'))); m.setAttribute('role', 'status'); u.button(T('Selbst eingeben'), function () { offen++; tippen(was); }).focus();
    u.post('/api/klingel/liste', { was: was }).then(function (r) { if (nr !== offen || !u.isOpen() || m.parentNode !== l) return; if (r.ok && r.liste.length) waehlen(was, r, !r.vorn); else tippen(was); }, function (e) { if (e.pin) return u.pin(); if (nr === offen && u.isOpen()) tippen(was); });
  }
  // Ganzes Geraet: Sensor, Oeffner und Kamera auf einmal. Was am Geraet fehlt, bleibt wie es war. Danach prueft die Seite alles
  function suchen() {
    var nr = ++offen, l = document.getElementById('list'), m; u.overlay(T('Klingel suchen')); l.appendChild(m = u.el('p', 'hint', T('Ger\u00e4te werden gesucht \u2026'))); m.setAttribute('role', 'status'); u.button(T('Abbrechen'), u.close).focus();
    function zeige(g) {
      l.innerHTML = ''; l.appendChild(u.el('p', 'hint', g.length ? T('Diese Ger\u00e4te haben einen Klingelsensor:') : T('Kein Ger\u00e4t mit Klingelsensor gefunden. W\u00e4hle den Sensor selbst aus.')));
      g.forEach(function (x) {
        var b = u.button(x.name, function () { var c = u.copy(); ['sensor', 'kamera', 'oeffner'].forEach(function (w) { if (x[w]) c.klingel[w] = x[w]; }); S = {}; u.close(); sprung = 2; u.fokus('kle-weiter'); u.save(c); });
        var k = u.el('small', '', (x.hersteller ? x.hersteller + ' \u00b7 ' : '') + ['sensor', 'oeffner', 'kamera'].filter(function (w) { return x[w]; }).map(function (w) { return w === 'kamera' ? T('Kamera') : FELD[w][0]; }).join(', ')); k.style.cssText = KLEIN; b.firstChild.appendChild(k);
      });
      u.button(T('{0} ausw\u00e4hlen', FELD.sensor[0]), function () { eintragen('sensor'); }); u.button(T('Abbrechen'), u.close); l.querySelector('button').focus();
    }
    u.post('/api/klingel/liste', { was: 'geraete' }).then(function (r) { if (nr === offen && u.isOpen() && m.parentNode === l) zeige(r.ok ? r.liste : []); }, function (e) { if (e.pin) return u.pin(); if (nr === offen && u.isOpen() && m.parentNode === l) zeige([]); });
  }
  function waehlen(was, r, alle) {
    var l = document.getElementById('list'), jetzt = wert(was), box = u.el('div'), s; l.innerHTML = ''; l.appendChild(u.el('p', 'hint', alle ? T('Suche nach Name oder Raum.') : T('Das k\u00f6nnte passen:')));
    function knopf(x) {
      var b = u.button(x[1], function () { sichern(was, x[0], null); }), k = u.el('small', '', x[0]); b.firstChild.appendChild(k); k.style.cssText = KLEIN; if (x[0] === jetzt) b.setAttribute('aria-current', 'true'); box.appendChild(b); return b;
    }
    function zeige() {
      var w = s ? s.value.trim().toLowerCase().split(/\s+/) : [], t = (alle ? r.liste : r.liste.filter(function (x, i) { return i < r.vorn || x[0] === jetzt; })).filter(function (x) { return w.every(function (y) { return (x[1] + ' ' + x[0]).toLowerCase().indexOf(y) >= 0; }); });
      box.innerHTML = ''; t.slice(0, 30).forEach(knopf); if (t.length > 30) box.appendChild(u.el('p', 'hint', T('{0} weitere, bitte suchen', t.length - 30))); if (!t.length) box.appendChild(u.el('p', 'hint', T('Nichts gefunden')));
    }
    if (alle) { s = u.el('input', 'name'); s.type = 'text'; s.placeholder = T('Suchen'); s.setAttribute('aria-label', T('Suchen')); s.autocomplete = 'off'; s.oninput = zeige; l.appendChild(s); }
    l.appendChild(box); zeige();
    if (!alle && r.liste.length > r.vorn) u.button(T('Alle {0} anzeigen', r.liste.length), function () { waehlen(was, r, true); });
    u.button(T('Selbst eingeben'), function () { tippen(was); }); u.button(T('Abbrechen'), u.close);
    (box.querySelector('[aria-current]') || !alle && box.querySelector('button') || s).focus();
  }
  function tippen(was) {
    var f = FELD[was], i, m, b, l = document.getElementById('list'); l.innerHTML = '';
    i = u.el('input', 'name'); i.type = 'text'; i.maxLength = 200; i.value = wert(was); i.placeholder = f[1]; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'off'); i.setAttribute('spellcheck', 'false'); i.setAttribute('aria-label', f[0]);
    l.appendChild(u.el('p', 'hint', f[2])); l.appendChild(i); m = u.el('p', 'hint'); m.setAttribute('role', 'status'); l.appendChild(m);
    function go() {
      var v = i.value.trim(); if (b.disabled) return; if (!v) return sichern(was, '', null); b.disabled = true; m.textContent = T('Wird gepr\u00fcft \u2026');
      frage(was, v).then(function (r) {
        if (!i.parentNode || !u.isOpen()) return; b.disabled = false; if (r.ok) return sichern(was, v, r); m.textContent = text(was, r);
        var t = document.getElementById('kle-trotz'); if (t) t.parentNode.removeChild(t); if (r.grund === 'form') return i.focus();
        t = u.button(T('Trotzdem speichern'), function () { sichern(was, v, r); }); t.id = 'kle-trotz'; b.focus();
      }, function (e) { b.disabled = false; if (e.pin) return u.pin(); m.textContent = e.message; });
    }
    i.onkeydown = function (e) { if (e.keyCode === 13) { e.preventDefault(); go(); } }; b = u.button(T('Pr\u00fcfen und speichern'), go); u.button(T('Abbrechen'), u.close); i.focus();
  }
  function schalte(an) { var c = u.copy(); c.klingel.an = an; u.fokus('kle-weiter'); u.save(c); }
  function probe() { u.post('/api/klingel/probe', {}).then(function () { probiert = true; neu(); }, function (e) { if (e.pin) return u.pin(); u.say(e.message); }); }
  function ton() { u.post('/api/klingel/ton', {}).then(function () { u.say(T('Der Testton l\u00e4uft am Fernseher, 12 Sekunden lang')); }, function (e) { if (e.pin) return u.pin(); u.say(e.message); }); }
  function stand() { var k = u.D().settings.klingel; return k.an ? T('An') : k.sensor && k.kamera ? T('Aus') : T('Nicht eingerichtet'); }

  function seite(m) {
    var k = u.D().settings.klingel, ha = pruefe('ha'), r, l, jetzt = -1, verbunden = (u.D().ha || {}).verbunden;
    // Sensor und Tueroeffner lassen sich erst fragen, wenn Home Assistant antwortet
    function feld(was) { return !k[was] ? { leer: true } : was !== 'kamera' && !verbunden ? { text: GRUND.getrennt } : pruefe(was); }
    var se = feld('sensor'), ka = feld('kamera'), oe = feld('oeffner'), ohne = !k.oeffner && (ohneTuer || k.an);
    var Z = [
      [T('Home Assistant bedient die T\u00fcr'), ha, ha.w === 'true' ? '' : GRUND.getrennt],
      [T('Klingelsensor'), se, FELD.sensor[2]], [T('Kamera an der T\u00fcr'), ka, FELD.kamera[2]],
      [T('T\u00fcr\u00f6ffner'), ohne ? { ok: true, text: T('\u00dcbersprungen') } : oe, T('Damit \u00f6ffnest du die T\u00fcr am Fernseher. Du kannst ihn auch weglassen.')],
      [T('Ausprobieren und einschalten'), { ok: k.an }, probiert ? T('Hat die Probe geklappt? Dann schalte die Klingel jetzt ein.') : T('Die Probe zeigt ein Testbild mit Ton. An der T\u00fcr passiert dabei nichts.')]
    ];
    if (ha.w !== 'true') { ha.laeuft = false; ha.ok = false; ha.text = GRUND.getrennt; }
    m.appendChild(u.el('p', 'hint', T('Klingelt es, erscheint ein Hinweis \u00fcber dem Bild. Hier richtest du ein, welcher Sensor das meldet, welche Kamera zu sehen ist und was die T\u00fcr \u00f6ffnet.')));
    Z.forEach(function (z, i) { if (jetzt < 0 && !z[1].ok) jetzt = i; });
    l = u.el('div', 'stufen'); m.appendChild(l);
    Z.forEach(function (z, i) {
      var s = z[1], d = u.el('div', s.ok ? 'fertig' : ''), t = u.el('div', '', z[0]), x = s.laeuft ? T('Wird gepr\u00fcft \u2026') : s.text || (i === jetzt ? z[2] : '');
      if (i === jetzt) d.setAttribute('aria-current', 'step'); d.appendChild(u.el('i', '', s.ok ? '\u2713' : String(i + 1))); if (x) t.appendChild(u.el('small', '', x)); d.appendChild(t); l.appendChild(d);
    });
    // Der naechste Schritt zuerst, darunter alles Eingetragene zum Aendern
    r = u.rows(m); var W = ['ha', 'sensor', 'kamera', 'oeffner'][jetzt], s = jetzt >= 0 && Z[jetzt][1];
    function nochmal(id) { u.row(r, id, T('Nochmal pr\u00fcfen'), '', function () { S = {}; u.fokus(id); u.render(); }); }
    if (jetzt === 0) { if (!verbunden) u.row(r, 'kle-weiter', T('Mit Home Assistant verbinden'), '', u.haVerbinden); else if (!s.laeuft) nochmal('kle-weiter'); }
    else if (jetzt > 0 && jetzt < 4) {
      if (s.leer && jetzt === 1) { u.row(r, 'kle-weiter', T('Klingel suchen'), '', suchen); u.row(r, 'kle-selbst', T('{0} ausw\u00e4hlen', Z[1][0]), '', function () { eintragen('sensor'); }); }
      else if (s.leer) u.row(r, 'kle-weiter', jetzt === 2 ? T('{0} eintragen', Z[2][0]) : T('{0} ausw\u00e4hlen', Z[jetzt][0]), '', function () { eintragen(W); }); else if (!s.laeuft) nochmal('kle-weiter');
      if (jetzt === 3 && s.leer) u.row(r, 'kle-ohne', T('\u00dcberspringen'), '', function () { ohneTuer = true; u.fokus('kle-weiter'); u.render(); });
    } else if (jetzt === 4) {
      if (probiert) { u.row(r, 'kle-weiter', T('Klingel einschalten'), '', function () { schalte(true); }); u.row(r, 'kle-probe', T('Probe wiederholen'), '', probe); }
      else { u.row(r, 'kle-weiter', T('Probe starten'), '', probe); u.row(r, 'kle-an', T('Ohne Probe einschalten'), '', function () { schalte(true); }); }
    } else { u.row(r, 'kle-weiter', T('Fertig'), '', u.zurueck); u.row(r, 'kle-probe', T('Probe mit Testbild'), '', probe); }
    if (jetzt < 0 || jetzt === 4) u.row(r, 'kle-ton', T('Testton'), '', ton);
    r = null; ['sensor', 'kamera', 'oeffner'].forEach(function (w) { if (!k[w] && !(w === 'oeffner' && ohne)) return; r = r || u.rows(m, T('Eingetragen')); u.row(r, 'kle-' + w, FELD[w][0], k[w] || T('Nicht eingetragen'), function () { eintragen(w); }); });
    if (k.sensor && verbunden) u.row(r, 'kle-suchen', T('Klingel suchen'), '', suchen);
  }
  // Beim Verlassen vergessen: Das naechste Mal zaehlt, was dann erreichbar ist
  return { seite: seite, stand: stand, vergiss: function () { S = {}; probiert = false; sprung = true; } };
}
