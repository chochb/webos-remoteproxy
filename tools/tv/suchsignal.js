'use strict';
// Werbung einer Siri Remote auf Suche: Firma 0x004C (Apple), 07 0D 02 <Modell> 03 02 <feste Adresse>.
// Modell 0x14 = 2. Gen (gemessen), 0x15 = 3. Gen (nur aus fremden Quellen). Sonst null.
// Achtung: Auch eine gekoppelte Remote sendet das nach einem Tastendruck.
exports.parse = function (rec) {
  var r = rec || [], h = [0x4c, 0, 7, 13, 2];
  for (var i = 0; i + 14 <= r.length; i++) {
    if (!h.every(function (x, k) { return (r[i + k] & 255) === x; }) || (r[i + 6] & 255) !== 3 || (r[i + 7] & 255) !== 2) continue;
    return { model: r[i + 5] & 255, address: r.slice(i + 8, i + 14).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(':') };
  }
  // 1. Gen: 4C 00 8A 07 <Produkt> 02 02 <feste Adresse> 00. Gemessen: 6D (A1962, mit Kreis). 66 (A1513, ohne), letztes Byte dort 06.
  // ring: weisser Ring um MENU, nur fuer die Bilder der Einrichtung
  for (i = 0; i + 13 <= r.length; i++) {
    if (![0x4c, 0, 0x8a, 7].every(function (x, k) { return (r[i + k] & 255) === x; }) || [0x66, 0x6d].indexOf(r[i + 4] & 255) < 0 || (r[i + 5] & 255) !== 2 || (r[i + 6] & 255) !== 2) continue;
    return { model: 'g1', ring: (r[i + 4] & 255) === 0x6d, address: r.slice(i + 7, i + 13).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(':') };
  }
  return null;
};
