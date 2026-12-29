'use strict';
// Die Ereignisse stammen vom OLED C9 (webOS 4.10.2, 29.12.2026): Glasshouse-Frage ueber HDMI 3, mit OK beantwortet
var assert = require('assert'), U = require('./ueberlagerung'), onlyApp = require('./atvkeys').onlyApp, n = 0, t = 1e6, u = new U.Ueberlagerung(function () { n++; }, function () { return t; });
var H = 'com.webos.app.hdmi3', F = 'com.tvweb.ask', CARD = { event: 'foreground', appId: H, windowType: '_WEBOS_WINDOW_TYPE_CARD' }, AUF = { event: 'foreground', appId: F, windowType: '_WEBOS_WINDOW_TYPE_OVERLAY' };
function atv() { return onlyApp([{ appId: H, windowType: '_WEBOS_WINDOW_TYPE_CARD' }].concat(u.fenster()), H); }
assert(atv()); u.ereignis({ event: 'launch', appId: F }); u.ereignis(CARD); assert(atv() && n === 0);
u.ereignis(AUF); assert(!atv() && n === 1, 'Frage offen: Tasten an den LG'); u.ereignis(AUF); assert.strictEqual(n, 1);
u.ereignis({ event: 'close', appId: F }); assert(atv() && n === 2); u.ereignis({ event: 'stop', appId: F }); u.ereignis(CARD); u.ereignis(CARD); assert(atv() && n === 2);
u.ereignis(AUF); u.ereignis(CARD); assert(atv(), 'Ende verpasst, Bild wieder vorn'); u.ereignis(AUF); t += U.MAX; assert(atv(), 'haengt nicht fest'); u.ereignis(CARD);
u.ereignis({ event: 'foreground', appId: 'siriremote.menu', windowType: AUF.windowType }); u.ereignis({ event: 'foreground', appId: 'com.webos.app.volume', windowType: AUF.windowType }); u.ereignis({}); u.ereignis(null); assert(atv(), 'eigenes Menue und LG-Fenster wie bisher');
console.log('OK Fenster ueber dem Bild (webOS 4)');
