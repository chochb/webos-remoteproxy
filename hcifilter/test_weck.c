#define HCIFILTER_TEST
#include <time.h>
static long long g_testzeit = 20000;
#define TESTZEIT g_testzeit
#include "hcifilter.c"
#include <assert.h>
/* Weckfilter Index 5 beim Tiefschlaf und Sperre beim Systemstart */
static int D, A; /* Gegenstellen: Chip und Stack */
static struct dirbuf up, dn;
static int lies(int fd, uint8_t *o) { int k = recv(fd, o, 512, MSG_DONTWAIT); return k < 0 ? 0 : k; }
static void stack(const uint8_t *b, int n) { memcpy(up.b + up.n, b, n); up.n += n; pump(&up, 1); }
static void chip(const uint8_t *b, int n) { memcpy(dn.b + dn.n, b, n); dn.n += n; pump(&dn, 0); }
#define ST(x) stack(x, sizeof x)
#define CH(x) chip(x, sizeof x)
int main(void) {
    init_syms(); g_log = stdout; g_norpa = 1; uint8_t o[512]; int k;
    int s[2]; socketpair(AF_UNIX, SOCK_STREAM, 0, s); g_dev_fd = s[0]; D = s[1]; socketpair(AF_UNIX, SOCK_STREAM, 0, s); g_app_fd = s[0]; A = s[1];
    parse_mac("02:00:00:12:34:56", g_peers[0]); g_npeers = 1;
    uint8_t rst[] = {1,3,0x0c,0}, an[] = {1,0x57,0xfd,2,0,1}, setz0[] = {1,0x57,0xfd,17,1,0,0,32,0,32,0,0,129,0,0,0,0,0,0,0,0}, weg5[] = {1,0x57,0xfd,3,1,1,5};
    uint8_t setz5[] = {1,0x57,0xfd,17,1,0,5,32,0,32,0,0,129,0,0,0,0,0,0,0,0};
    uint8_t muster[] = {1,0x57,0xfd,29,6,0,5,76,0,7,13,2,20,3,2,2,0,0,18,52,86,255,255,255,255,255,255,255,255,255,255,255,255};
    uint8_t ok[] = {4,0x0e,6,1,0x57,0xfd,0,1,0}, bad[] = {4,0x0e,6,1,0x57,0xfd,1,1,0};
    uint8_t ok6[] = {4,0x0e,6,1,0x57,0xfd,0,6,0}, bad6[] = {4,0x0e,6,1,0x57,0xfd,7,6,0}, okan[] = {4,0x0e,6,1,0x57,0xfd,0,0,0};
    uint8_t scan[] = {1,0x0b,0x20,7,1,0x80,0,0x18,0,0,0}, off[] = {1,0xc9,0xfc,2,1,0};
    uint8_t rein[] = {1,0x11,0x20,7,0,0x56,0x34,0x12,0,0,2}, fremd[] = {1,0x11,0x20,7,0,0xc2,0x92,0xde,0xa5,0x9e,0x74}, rcc[] = {4,0x0e,4,1,0x11,0x20,0};
    /* Tiefschlaf ohne Daemon: LGs offene Antwort geht an den Stack, unsere zwei nicht; Reihenfolge bleibt, Scan-Aenderung auch */
    ST(rst); assert(lies(D, o) == 4); ST(setz0); assert(lies(D, o) == 21);
    ST(an); ST(scan); assert(lies(D, o) == 21 && !memcmp(o, setz5, 21));
    CH(ok); assert(lies(A, o) == 9); assert(!lies(D, o));
    CH(ok); assert(!lies(A, o)); assert(lies(D, o) == 33 && !memcmp(o, muster, 33));
    CH(ok); assert(!lies(A, o)); k = lies(D, o); assert(k == 17 && !memcmp(o, an, 6) && o[13] == 0x80); assert(!g_arm);
    CH(ok); assert(lies(A, o) == 9); ST(off); assert(lies(D, o) == 6);
    ST(an); assert(lies(D, o) == 6); CH(ok); assert(lies(A, o) == 9); /* kein zweites Mal */
    /* Daemon hat Index 5 gesetzt: nichts aendern. Geloescht: wieder setzen */
    ST(rst); lies(D, o); ST(setz5); lies(D, o); CH(ok); lies(A, o); assert(g_apcf == APCF_LAEUFT); ST(muster); lies(D, o); CH(ok6); lies(A, o); assert(g_apcf == APCF_GESETZT); ST(an); assert(lies(D, o) == 6 && !memcmp(o, an, 6)); CH(ok); assert(lies(A, o) == 9);
    ST(weg5); lies(D, o); CH(ok); lies(A, o); ST(an); assert(lies(D, o) == 21);
    /* Fehler, keine Antwort, Reset dazwischen: LGs Befehl geht immer durch */
    CH(bad); assert(!lies(A, o)); assert(lies(D, o) == 6 && !memcmp(o, an, 6)); CH(ok); assert(lies(A, o) == 9);
    ST(rst); lies(D, o); ST(an); assert(lies(D, o) == 21); assert(inj_tick() == 50); g_testzeit += 400; inj_tick(); assert(lies(D, o) == 6 && !g_arm); CH(ok); assert(!lies(A, o)); CH(okan); assert(lies(A, o) == 9); /* unsere kam zu spaet: verschluckt, LGs geht durch */
    /* Zustand nur nach bestaetigten Antworten. Daemon-Muster abgelehnt: gescheitert, beim naechsten Einschlafen selbst versuchen */
    ST(rst); lies(D, o); ST(setz5); ST(muster); lies(D, o); assert(g_apcf == APCF_LAEUFT); CH(ok); CH(bad6); lies(A, o); assert(g_apcf == APCF_FEHLER);
    ST(an); assert(lies(D, o) == 21 && !memcmp(o, setz5, 21)); CH(ok); lies(D, o); CH(ok6); assert(lies(D, o) == 6 && g_apcf == APCF_GESETZT); CH(okan); assert(lies(A, o) == 9);
    /* Befehle des Daemons noch unterwegs: nicht dazwischengehen. Nur die Parameter ohne Muster: selbst setzen */
    ST(rst); lies(D, o); ST(setz5); ST(muster); lies(D, o); ST(an); assert(lies(D, o) == 6 && !g_arm); CH(ok); CH(ok6); CH(okan); lies(A, o); assert(g_apcf == APCF_GESETZT);
    ST(rst); lies(D, o); ST(setz5); lies(D, o); CH(ok); lies(A, o); ST(an); assert(lies(D, o) == 21 && g_arm); CH(ok); lies(D, o); CH(ok6); lies(D, o); CH(okan); lies(A, o); assert(g_apcf == APCF_GESETZT);
    /* webOS 4: Remote verbunden oder gerade getrennt, Daemon hat geloescht: kein eigenes Muster. Danach und auf anderen Modellen wie bisher */
    { int w = g_warte; long long z = g_testzeit; ST(rst); lies(D, o); g_testzeit = 100000; g_conn[0].used = g_conn[0].match = 1; g_warte = 1; ST(an); assert(lies(D, o) == 6 && !g_arm); CH(okan); lies(A, o);
      g_conn[0].used = g_conn[0].match = 0; g_trenn_t = 90000; ST(an); assert(lies(D, o) == 6 && !g_arm); CH(okan); lies(A, o);
      g_warte = 0; ST(an); assert(lies(D, o) == 21 && g_arm); ST(rst); lies(D, o); lies(A, o); g_warte = 1; g_trenn_t = 70000; ST(an); assert(lies(D, o) == 21 && g_arm); ST(rst); lies(D, o); lies(A, o); g_warte = w; g_trenn_t = 0; g_testzeit = z; }
    /* Geloescht, waehrend die Antwort noch aussteht */
    ST(rst); lies(D, o); ST(setz5); ST(muster); ST(weg5); lies(D, o); CH(ok); CH(ok6); CH(ok); lies(A, o); assert(g_apcf == APCF_AUS);
    /* Dauerhaft abgelehnt: hoechstens drei Versuche je Reset, LGs Befehl geht jedes Mal durch */
    ST(rst); lies(D, o); for (int i = 0; i < 5; i++) { ST(an); k = lies(D, o); if (i < APCF_MAX) { assert(k == 21); CH(bad); k = lies(D, o); } assert(k == 6 && !memcmp(o, an, 6) && !g_arm); CH(okan); assert(lies(A, o) == 9); } assert(g_apcf == APCF_FEHLER);
    /* Geraet neu geoeffnet: nichts Altes uebrig */
    ST(setz5); lies(D, o); neu_start(); assert(g_apcf == APCF_UNBEKANNT && !g_fd57_out && !g_apcf_teil && !g_apcf_vers && !g_ln);
    ST(rst); lies(D, o); ST(an); lies(D, o); ST(rst); k = lies(D, o); assert(k == 10 && !memcmp(o, an, 6) && !memcmp(o + 6, rst, 4)); assert(g_apcf == APCF_AUS && !g_fd57_out);
    /* Zwei Remotes: Index 5 und 6, je Parameter und Muster, erst danach LGs Befehl */
    parse_mac("11:22:33:44:55:66", g_peers[1]); g_npeers = 2; ST(rst); lies(D, o); ST(an); assert(lies(D, o) == 21 && !memcmp(o, setz5, 21));
    CH(ok); assert(lies(D, o) == 33 && !memcmp(o, muster, 33)); CH(ok); assert(lies(D, o) == 21 && o[6] == 6);
    CH(ok); assert(lies(D, o) == 33 && o[6] == 6 && !memcmp(o + 15, g_peers[1], 6) && !memcmp(o + 7, muster + 7, 8));
    CH(ok); assert(lies(D, o) == 6 && !memcmp(o, an, 6) && !g_arm); assert(!lies(A, o)); CH(ok); assert(lies(A, o) == 9); /* 1. Gen: eigenes Muster */
    g_gen[1] = 1; ST(rst); lies(D, o); ST(an); lies(D, o); CH(ok); lies(D, o); CH(ok); assert(lies(D, o) == 21 && o[6] == 6); CH(ok);
    { uint8_t g1[] = {1,0x57,0xfd,29,6,0,6,0x4c,0,0x8a,7,0,2,2,0x11,0x22,0x33,0x44,0x55,0x66,255,255,255,255,0,255,255,255,255,255,255,255,255}; assert(lies(D, o) == 33 && !memcmp(o, g1, 33)); }
    CH(ok); assert(lies(D, o) == 6 && !g_arm); CH(ok); lies(A, o); g_gen[1] = 2; g_npeers = 1;
    g_noweck = 1; ST(an); assert(lies(D, o) == 6); CH(ok); lies(A, o); g_noweck = 0;
    /* Systemstart: nur die eigene Remote, nur beim ersten open, nur in den ersten 28 s */
    int frueh = now_ms() < START_MS;
    g_opens = 1; ST(rein); if (frueh) { assert(lies(A, o) == 7 && !memcmp(o, rcc, 7)); assert(!lies(D, o)); } else { assert(!lies(A, o)); assert(lies(D, o) == 11); }
    ST(fremd); assert(lies(D, o) == 11 && !memcmp(o, fremd, 11)); g_opens = 2; ST(rein); assert(lies(D, o) == 11 && !lies(A, o));
    g_opens = 1; g_testzeit = 35000; ST(rein); assert(lies(D, o) == 11 && !lies(A, o)); /* spaeter Eintrag durch den Daemon */
    /* Filterliste: Gescheitertes (0x0c) vor dem naechsten 0x200D nachholen, Zurueckgehaltenes erst nach 28 s, Fremdes nie */
    { uint8_t warte[29] = {1,0x0d,0x20,25,0xa0,0,0x30,0,1}, raus[11], c0c[7], cok[7], rok[7]; memcpy(raus, rein, 11); raus[1] = 0x12;
      memcpy(cok, rcc, 7); memcpy(c0c, rcc, 7); c0c[6] = 0x0c; memcpy(rok, rcc, 7); rok[4] = 0x12; uint8_t r0c[7]; memcpy(r0c, rok, 7); r0c[6] = 0x0c;
      g_npeers = 2; g_ln = 0; memset(g_soll, 0, sizeof g_soll); while (lies(D, o) || lies(A, o)); g_opens = 2;
      ST(warte); assert(lies(D, o) == 29 && !g_arm);                                               /* nichts offen: unveraendert */
      ST(rein); lies(D, o); CH(c0c); assert(lies(A, o) == 7 && o[6] == 0x0c); ST(warte); assert(lies(D, o) == 11 && !memcmp(o, rein, 11));
      ST(fremd); assert(!lies(D, o)); CH(cok); assert(!lies(A, o)); k = lies(D, o); assert(k == 40 && !memcmp(o, warte, 29) && !memcmp(o + 29, fremd, 11) && !g_arm);
      CH(c0c); assert(lies(A, o) == 7); ST(warte); assert(lies(D, o) == 29);                        /* fremde Adresse nicht nachholen */
      ST(rein); lies(D, o); CH(c0c); lies(A, o); ST(rein); lies(D, o); CH(cok); lies(A, o); ST(warte); assert(lies(D, o) == 29); /* spaeter geglueckt */
      ST(raus); lies(D, o); CH(r0c); lies(A, o); ST(warte); assert(lies(D, o) == 11 && !memcmp(o, raus, 11)); CH(rok); assert(!lies(A, o) && lies(D, o) == 29);
      ST(rein); lies(D, o); CH(c0c); lies(A, o); ST(warte); lies(D, o); g_testzeit += 400; inj_tick(); assert(lies(D, o) == 29 && !g_arm); ST(warte); assert(lies(D, o) == 29); /* keine Antwort */
      ST(rein); lies(D, o); CH(c0c); lies(A, o); ST(warte); lies(D, o); ST(rst); k = lies(D, o); assert(k == 33 && !memcmp(o + 29, rst, 4) && !g_soll[0]);
      g_opens = 1; g_testzeit = 5000; ST(rein); assert(lies(A, o) == 7 && !lies(D, o)); uint8_t zwei[11]; memcpy(zwei, rein, 11); for (int i = 0; i < 6; i++) zwei[5 + i] = g_peers[1][5 - i];
      ST(zwei); assert(lies(A, o) == 7 && !lies(D, o)); ST(warte); assert(lies(D, o) == 29); g_testzeit = 29000; ST(warte); assert(lies(D, o) == 11 && !memcmp(o, rein, 11));
      CH(cok); assert(lies(D, o) == 11 && !memcmp(o, zwei, 11)); CH(cok); assert(!lies(A, o) && lies(D, o) == 29 && !g_arm); }
    printf("test_weck OK (Systemstart %s)\n", frueh ? "geprueft" : "NICHT geprueft"); return 0;
}
