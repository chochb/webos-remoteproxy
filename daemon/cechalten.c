// OK-Taste per HDMI-CEC wirklich gedrueckt halten: "Pressed" alle 300 ms, "Released" beim Loslassen.
// LGs eim/cec/sendKeyEvent schickt immer sofort "Released". /dev/cec0 ist die normale Linux-CEC-Schnittstelle, eim bleibt parallel dran.
// stdin: "p <HDMI-Anschluss>\n" druecken, "r\n" loslassen, "t <HDMI-Anschluss> <Code hex>\n" eine Funktion aus ERLAUBT kurz druecken.
// Beide nehmen am Ende wahlweise " <Adresse hex>": die CEC-Adresse, die zuerst gefragt wird (Receiver 5 kaeme sonst erst nach zehn anderen, rund 2 s).
// stdout je Zeile: "ok", "err abgelehnt" (Geraet kennt die Funktion nicht), "err gerade nicht" (lehnt nur im jetzigen Zustand ab) oder "err <Grund>". Bauen: tools/build_cec.sh
#include <errno.h>
#include <fcntl.h>
#include <linux/cec.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <time.h>
#include <unistd.h>

#define REPEAT_MS 300
#define MAX_MS 10000
#define TAP_MS 200 // so lange gedrueckt, zugleich Wartezeit auf eine Ablehnung
static int fd, me;
static long now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000L + t.tv_nsec / 1000000; }
static int tx(struct cec_msg *m) { return ioctl(fd, CEC_TRANSMIT, m) == 0 && (m->tx_status & CEC_TX_STATUS_OK) ? 0 : -1; }
static int key(int to, int down) {
  struct cec_msg m; memset(&m, 0, sizeof m);
  m.msg[0] = me << 4 | to; m.msg[1] = down ? 0x44 : 0x45; m.msg[2] = 0x00; m.len = down ? 3 : 2; // 0x00 = Select
  return tx(&m);
}
// Wie LISTE in cecmenue.js: Menues und Anzeige, nichts mit Ein/Aus oder Lautstaerke
static const unsigned char ERLAUBT[] = {0x09, 0x0a, 0x0b, 0x0c, 0x10, 0x11, 0x33, 0x34, 0x35, 0x45, 0x51, 0x53};
// 0 = angenommen, 1 = abgelehnt, 2 = nur gerade nicht, -1 = nicht zugestellt. Keine Ablehnung heisst nur: Das Geraet hat nicht widersprochen
static int tap(int to, int code) {
  struct cec_msg m; memset(&m, 0, sizeof m); long t = now();
  m.msg[0] = me << 4 | to; m.msg[1] = 0x44; m.msg[2] = code; m.len = 3; m.timeout = TAP_MS; // reply 0 mit timeout: auf Feature Abort warten
  if (tx(&m)) return -1;
  int nein = !!(m.rx_status & CEC_RX_STATUS_FEATURE_ABORT);
  // Grund: 1 falscher Zustand, 2 keine Quelle, 5 nicht feststellbar. Uebrig: 0 unbekannt, 3 ungueltig, 4 verweigert
  if (nein && m.len >= 4 && (m.msg[3] == 1 || m.msg[3] == 2 || m.msg[3] == 5)) nein = 2;
  t = now() - t; if (!nein && t < TAP_MS) usleep((TAP_MS - t) * 1000);
  key(to, 0); return nein;
}
// Haengt das Geraet mit dieser CEC-Adresse am Anschluss? (physikalische Adresse beginnt mit der Anschlussnummer)
static int dort(int adr, int port) {
  struct cec_msg m; memset(&m, 0, sizeof m);
  m.msg[0] = me << 4 | adr; m.msg[1] = 0x83; m.len = 2; m.reply = 0x84; m.timeout = 600;
  return tx(&m) == 0 && (m.rx_status & CEC_RX_STATUS_OK) && m.len >= 5 && m.msg[2] >> 4 == port;
}
// Geraet am Anschluss suchen, erst: zuerst zu fragende Adresse, 0 = keine
static int find(int port, int erst) {
  static const int cand[] = {4, 8, 11, 3, 6, 7, 10, 1, 2, 9, 5};
  if (erst && dort(erst, port)) return erst;
  for (unsigned i = 0; i < sizeof cand / sizeof *cand; i++) if (cand[i] != erst && dort(cand[i], port)) return cand[i];
  return -1;
}
// Rest der Zeile: leer = 0, " <Adresse>" = 1 bis e, sonst -1
static int adresse(const char *s) { char *e; if (!*s) return 0; if (*s != ' ') return -1; long a = strtol(s + 1, &e, 16); return e == s + 1 || *e || a < 1 || a > 14 ? -1 : (int)a; }
static void say(const char *s) { printf("%s\n", s); fflush(stdout); }
int main(void) {
  struct cec_log_addrs l; memset(&l, 0, sizeof l);
  if ((fd = open("/dev/cec0", O_RDWR)) < 0 || ioctl(fd, CEC_ADAP_G_LOG_ADDRS, &l) || !l.num_log_addrs) { say("err cec0"); return 1; }
  me = l.log_addr[0];
  char line[32]; int n = 0, held = -1, port = 0, erst = 0, to = -1; long start = 0, last = 0;
  for (;;) {
    struct pollfd p = { 0, POLLIN, 0 };
    long wait = held < 0 ? -1 : last + REPEAT_MS - now(); if (held >= 0 && wait < 0) wait = 0;
    int r = poll(&p, 1, (int)wait);
    if (r < 0 && errno != EINTR) break;
    if (r <= 0) {
      if (held >= 0 && now() - last >= REPEAT_MS) {
        last = now();
        if (now() - start > MAX_MS || key(held, 1)) { key(held, 0); held = -1; }
      }
      continue;
    }
    char c; if (read(0, &c, 1) != 1) break;
    if (c != '\n') { if (n < 31) line[n++] = c; continue; }
    line[n] = 0; n = 0;
    if (line[0] == 'r') { if (held >= 0) key(held, 0); held = -1; say("ok"); }
    else if (line[0] == 'p' && line[1] == ' ' && line[2] >= '1' && line[2] <= '4') {
      int want = line[2] - '0', w = adresse(line + 3); if (w < 0) { say("err Befehl"); continue; }
      if (held >= 0) { key(held, 0); held = -1; }
      if (want != port || w != erst || to < 0) { to = find(want, w); port = want; erst = w; }
      if (to < 0) { say("err kein Geraet"); continue; }
      last = start = now();
      if (key(to, 1)) { to = -1; say("err nicht angenommen"); continue; }
      held = to; say("ok");
    } else if (line[0] == 't' && line[1] == ' ' && line[2] >= '1' && line[2] <= '4' && line[3] == ' ') {
      int want = line[2] - '0', w; char *e; long code = strtol(line + 4, &e, 16);
      w = adresse(e);
      if (e == line + 4 || w < 0 || code < 1 || code > 0xff || !memchr(ERLAUBT, (int)code, sizeof ERLAUBT)) { say("err Code"); continue; }
      if (held >= 0) { key(held, 0); held = -1; }
      if (want != port || w != erst || to < 0) { to = find(want, w); port = want; erst = w; }
      if (to < 0) { say("err kein Geraet"); continue; }
      int r2 = tap(to, (int)code); if (r2 < 0) to = -1;
      say(r2 < 0 ? "err nicht angenommen" : r2 == 2 ? "err gerade nicht" : r2 ? "err abgelehnt" : "ok");
    } else say("err Befehl");
  }
  if (held >= 0) key(held, 0);
  return 0;
}
