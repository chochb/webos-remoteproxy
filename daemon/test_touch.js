// node test_touch.js <mitschnitt> – Wischgesten und Gegenprobe: Klicks im echten Mitschnitt duerfen kein Wischen ausloesen
var assert = require('assert'), fs = require('fs'), T = require('./touch'), r = require('./remote');
var out = [], t = new T.Touch(function (e) { out.push((e.down ? '+' : '-') + e.name); });
function f(x, y, p) { return { x: x, y: y, pressure: p === undefined ? 20 : p }; }
function move(x0, y0, x1, y1) { for (var i = 0; i <= 20; i++) t.touch({ fingers: [f(x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20)] }); }
function lift() { t.touch({ fingers: [f(0, 0, 0)] }); }
function want(a, n) { assert.deepStrictEqual(out, a, n + ': ' + out.join(' ')); out = []; }
move(-340, -400, -340, -150); lift(); want(['+Up', '-Up'], 'hoch');
move(-340, -400, -340, -650); lift(); want(['+Down', '-Down'], 'runter');
move(-340, -400, -590, -400); lift(); want(['+Left', '-Left'], 'links');
move(-800, -400, 100, -380); want(['+Right', '-Right', '+Right', '-Right', '+Right'], 'weit, Finger liegt noch'); lift(); want(['-Right'], 'abheben');
move(-340, -400, -340, -150); move(-340, -150, -340, -650); lift(); want(['+Up', '-Up', '+Down', '-Down'], 'Richtungswechsel');
move(-340, -400, -200, -380); lift(); want([], 'kurzes Rutschen');
move(-600, -600, -300, -300); lift(); want([], 'schraeg');
t.touch({ fingers: [f(-340, -400)] }); t.button({ name: 'Select', down: true }); move(-340, -400, 200, -400); lift(); want([], 'Taste sperrt');
move(-340, -400, -340, -150); t.button({ name: 'Up', down: true }); want(['+Up', '-Up'], 'Taste loest gehaltenen Pfeil'); lift();
t.button({ name: 'VolUp', down: true }); move(-340, -400, -340, -150); lift(); want(['+Up', '-Up'], 'Taste ohne Finger sperrt nicht');
t.touch({ fingers: [f(-340, -400), f(0, -400)] }); move(-340, -400, 200, -400); lift(); want([], 'zwei Finger');
t.first = 350; t.next = 500; move(-340, -400, -340, -150); lift(); want([], 'ruhig'); t.first = T.FIRST; t.next = T.NEXT;
t.hold = false; move(-340, -400, -340, -150); want(['+Up', '-Up'], 'ohne Halten'); lift(); want([], 'ohne Halten, abheben'); t.hold = true;
// Mitschnitt: bis zum letzten Klick nur Klicks, danach wurde gewischt
var clicks = [], d = new r.Decoder(function (ty, e) { if (ty === 'button') { t.button(e); if (e.down) clicks.push(e.name); } if (ty === 'touch') t.touch(e); }), seen = 0;
fs.readFileSync(process.argv[2], 'utf8').split('\n').forEach(function (l) { if (!l) return; d.line(l.replace(/^\S+ /, '')); if (clicks[clicks.length - 1] === 'Select') seen = 1; if (clicks[clicks.length - 1] === 'Back' && seen === 1) { seen = 2; want([], 'Klicks im Mitschnitt'); } });
assert.strictEqual(seen, 2); assert(out.length > 2, 'Kreisen im Mitschnitt erzeugt Schritte'); console.log('Mitschnitt, Rest:', out.join(' ')); out = [];
t.end(); out = []; move(-340, -400, -340, -150);
setTimeout(function () { want(['+Up', '-Up'], 'Meldungen bleiben aus'); console.log('OK'); }, 400);
