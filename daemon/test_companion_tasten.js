'use strict';
var assert = require('assert'), L = require('./lgkeys'), A = require('./atvkeys'), T = require('./companion/tasten');
var got = [], ready = true, direkt = true, held = {};
var link = { key: function (k, d) { if (d && !ready) return false; if (!d && !held[k]) return false; if (d) held[k] = 1; else delete held[k]; got.push(k + (d ? '+' : '-')); return true; } };
var cec = new L.Mapper({ map: A.MAP, press: function () { return false; }, send: function (k) { got.push('cec ' + k); return true; }, onSent: function () {} });
var lg = new L.Mapper({ send: function (k) { got.push('lg ' + k); return true; }, action: function () {}, onSent: function () {} });
var ton = false, immer = false, active = true, t = new T.Tasten({ link: link, cec: cec, direkt: function () { return direkt; }, onSent: function () {}, max: 60 });
var r = new A.Router({ lg: lg, atv: t, active: function () { return active; }, ton: function () { return ton && (active || immer); } });
function ev(n, d, x) { r.button(Object.assign({ name: n, down: d }, x)); }
function is(w, m) { assert.deepStrictEqual(got, w, m); got = []; }
['Up', 'Select', 'Back', 'TV', 'PlayPause'].forEach(function (n) { ev(n, true); ev(n, false); });
is(['UP+', 'UP-', 'ENTER+', 'ENTER-', 'BACK+', 'BACK-', 'HOME+', 'HOME-', 'PLAY+', 'PLAY-']);
ev('VolUp', true); ev('VolUp', false); is(['lg VOLUMEUP'], 'Lautstaerke bleibt beim LG');
ton = true; ev('VolUp', true); ev('VolUp', false); ev('VolDown', true); ev('VolDown', false); is(['VOLUMEUP+', 'VOLUMEUP-', 'VOLUMEDOWN+', 'VOLUMEDOWN-'], 'Ton am Apple TV');
active = false; ev('VolUp', true); ev('VolUp', false); is(['lg VOLUMEUP'], 'LG-Menue offen: LG'); immer = true; ev('VolUp', true); ev('VolUp', false); ev('Up', true); ev('Up', false); is(['VOLUMEUP+', 'VOLUMEUP-', 'lg UP'], 'immer: nur die Lautstaerke'); immer = false; active = true;
ready = false; ev('VolUp', true); ev('VolUp', false); is([], 'ohne Verbindung weder CEC noch LG'); ready = true; ton = false;
ready = false; ev('Up', true); ev('Up', false); ev('Back', true); ev('Back', false); is(['cec UP', 'cec BACK'], 'ohne Verbindung CEC');
ready = true; direkt = false; ev('Left', true); ev('Left', false); is(['cec LEFT'], 'anderes Geraet oder abgeschaltet'); direkt = true;
ev('Right', true); active = false; ev('Right', false); is(['RIGHT+', 'RIGHT-'], 'LG-Menue geht waehrend des Haltens auf'); active = true;
ev('Right', true); direkt = false; ev('Right', false, { lost: true }); is(['RIGHT+', 'RIGHT-'], 'Remote weg'); direkt = true;
ev('Up', true); held = {}; ready = false; ev('Up', false); is(['UP+'], 'Verbindung weg: kein CEC-Druck beim Loslassen'); ready = true;
ev('Down', true); ev('Down', true); ev('Down', false); is(['DOWN+', 'DOWN-', 'DOWN+', 'DOWN-']);
ev('Select', true); setTimeout(function () { is(['ENTER+', 'ENTER-'], 'Notbremse'); ev('Select', false); is([]); console.log('OK companion-tasten'); }, 120);
