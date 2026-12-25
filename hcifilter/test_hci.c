#define HCIFILTER_TEST
#include "hcifilter.c"
#include <assert.h>
/* Zweiter Weg (LG C5): HCI-Socket mit Paketgrenzen. Chip und Stack sind Enden von Datagramm-Paaren, der Relay laeuft echt. */
static int D, A; /* Chip, Stack (dieselbe Nummer wie der "HCI-Socket") */
static int lies(int fd, uint8_t *o, int ms) { struct pollfd p = { fd, POLLIN, 0 }; if (poll(&p, 1, ms) <= 0) return 0; int k = (int)recv(fd, o, 4096, MSG_DONTWAIT); return k < 0 ? -errno : k; }
#define ST(x) assert(write(A, x, sizeof x) == sizeof x)
#define CH(x) assert(write(D, x, sizeof x) == sizeof x)
#define IST(fd, x) do { int k_ = lies(fd, o, 1000); if (k_ != (int)sizeof x || memcmp(o, x, sizeof x)) { printf("Zeile %d: %d Byte:", __LINE__, k_); for (int i_ = 0; i_ < k_; i_++) printf(" %02x", o[i_]); puts(""); return 1; } } while (0)
#define LEER(fd) assert(lies(fd, o, 60) == 0)
static void auf(void) { int s[2]; assert(!socketpair(AF_UNIX, PAKET_TYP, 0, s)); A = s[0]; D = s[1]; hci_uebernehmen(A); assert(g_paket && g_stack_fd == A && g_dev_fd >= 0 && g_dev_fd != A); }
int main(void) {
    static uint8_t o[4096], gross[1030];
    setenv("HCIFILTER_PEERS", "02:00:00:00:00:01,02:00:00:00:00:02/1", 1); setenv("HCIFILTER_LOG", "/dev/stdout", 1); setenv("HCIFILTER_NOAKKU", "1", 1);
    init_syms(); auf(); assert(g_npeers == 2);
    /* Reset: 0x202D davor, dann genau ein Reset-CC */
    uint8_t rst[] = {1,3,0x0c,0}, rcc[] = {4,0x0e,4,1,3,0x0c,0}, rpa[] = {1,0x2d,0x20,1,1}, rpac[] = {4,0x0e,4,1,0x2d,0x20,0};
    ST(rst); IST(D, rst); CH(rcc); IST(D, rpa); LEER(A); CH(rpac); IST(A, rcc); LEER(A);
    /* Paketgrenzen: Grosses, Unbekanntes und Unvollstaendiges geht einzeln und unveraendert durch, danach wird weiter gefiltert */
    gross[0] = 2; gross[1] = 9; gross[2] = 0x20; gross[3] = (1025) & 255; gross[4] = 1025 >> 8; for (int i = 5; i < 1030; i++) gross[i] = (uint8_t)i;
    CH(gross); CH(rpac); IST(A, gross); IST(A, rpac); ST(gross); ST(rst); IST(D, gross); IST(D, rst); CH(rcc); IST(D, rpa); CH(rpac); IST(A, rcc);
    uint8_t fremd[] = {9,1,2,3}, halb[] = {4,0x0e,9,1}; CH(fremd); CH(halb); IST(A, fremd); IST(A, halb); ST(fremd); IST(D, fremd);
    /* Suche: am C5 nie aendern, auch nicht nach dem Einschalten der Weckfilter */
    uint8_t an[] = {1,0x57,0xfd,2,0,1}, scan[] = {1,0x41,0x20,8,0,0,1,1,0x80,0,0x18,0}, alt[] = {1,0x0b,0x20,7,1,0x80,0,0x18,0,0,0};
    /* Weckfilter: 18 Byte Parameter, wie LGs Stack sie am C5 sendet */
    uint8_t okk[] = {4,0x0e,6,1,0x57,0xfd,0,1,0x1f}, par[22] = {1,0x57,0xfd,18,1,0,5,32,0,32,0,0,129};
    ST(an); int k = lies(D, o, 1000);
    if (k == 22) { assert(!memcmp(o, par, 22)); for (int i = 0; i < 4; i++) { CH(okk); k = lies(D, o, 1000); assert(k == (i == 3 ? 6 : i % 2 ? 22 : 33)); } }
    assert(k == 6 && !memcmp(o, an, 6)); LEER(A); CH(okk); IST(A, okk); ST(scan); IST(D, scan); ST(alt); IST(D, alt);
    /* Filterliste: abgelehnten Eintrag vor dem naechsten 0x2043 nachholen; kein Zurueckhalten beim Systemstart */
    uint8_t rein[] = {1,0x11,0x20,7,0,1,0,0,0,0,2}, r0c[] = {4,0x0e,4,1,0x11,0x20,0x0c}, rok[] = {4,0x0e,4,1,0x11,0x20,0};
    uint8_t warte[46] = {1,0x43,0x20,42,1,0,0}, gezielt[46] = {1,0x43,0x20,42,0,0,2,2,0,0,0,0,2,1}, soll[46];
    assert(g_opens == 1); ST(rein); IST(D, rein); CH(r0c); IST(A, r0c); ST(warte); IST(D, rein); CH(rok); IST(D, warte); LEER(A);
    /* Schon eingetragen: nicht noch einmal an den Chip. Nach dem Entfernen, auch solange es noch laeuft, wieder durchlassen */
    uint8_t weg[] = {1,0x12,0x20,7,0,1,0,0,0,0,2}, wok[] = {4,0x0e,4,1,0x12,0x20,0}, w0c[] = {4,0x0e,4,1,0x12,0x20,0x0c}, mr[] = {1,0x11,0x20,7,0,9,9,9,9,9,9};
    for (int i = 0; i < 15; i++) { ST(rein); IST(A, rok); } LEER(D);
    ST(mr); IST(D, mr); CH(rok); IST(A, rok); ST(mr); IST(D, mr); CH(rok); IST(A, rok); /* fremde Geraete unveraendert */
    ST(weg); IST(D, weg); ST(rein); IST(D, rein); CH(wok); CH(rok); IST(A, wok); IST(A, rok); ST(rein); IST(A, rok); LEER(D);
    ST(weg); IST(D, weg); CH(w0c); IST(A, w0c); ST(rein); IST(A, rok); ST(warte); IST(D, warte); LEER(D); /* vorgemerktes Entfernen zurueckgenommen */
    ST(weg); IST(D, weg); CH(wok); IST(A, wok); ST(rein); IST(D, rein); CH(rok); IST(A, rok);
    memcpy(soll, gezielt, 46); soll[6] = 0; ST(gezielt); IST(D, soll);          /* 1. Gen: offene Adresse */
    gezielt[7] = soll[7] = 1; soll[6] = 2; ST(gezielt); IST(D, soll);           /* 2. Gen: unveraendert */
    /* Verbindung: doppeltes 0x2019 faellt weg, Tastenmeldungen werden eingeschaltet, zurueckgehaltene Pakete kommen einzeln */
    uint8_t con[] = {4,0x3e,31,0x0a,0,0,2,0,2,1,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0}, enc[] = {4,8,4,0,0,2,1}, key[32] = {1,0x19,0x20,28,0,2};
    uint8_t cs[] = {4,0x0f,4,0,1,0x19,0x20}, kr[] = {4,0x30,3,0,0,2};
    CH(con); IST(A, con); ST(key); IST(D, key); CH(enc); IST(A, enc); ST(key); IST(A, cs); IST(A, kr); LEER(D);
    uint8_t w[] = {2,0,2,9,0,5,0,4,0,0x12,0x37,0,1,0}, wr[] = {2,0,0x22,5,0,1,0,4,0,0x13}, ncp[] = {4,0x13,5,1,0,2,1,0};
    uint8_t s1[] = {2,0,2,7,0,3,0,4,0,0x0a,1,0}, s2[] = {2,0,2,7,0,3,0,4,0,0x52,2,0};
    IST(D, w); ST(s1); ST(s2); LEER(D); CH(ncp); CH(wr); IST(D, s1); IST(D, s2); LEER(A);
    /* Mikrofon der 2. Gen. ueber den HCI-Socket: MTU aushandeln, Ton nur bei gehaltener Siri-Taste, auch geteilt; der Stack sieht 23 Byte */
    int tp[2]; assert(!socketpair(AF_UNIX, SOCK_STREAM, 0, tp)); fcntl(tp[1], F_SETFL, O_NONBLOCK); g_tap_cli[0] = tp[1];
    uint8_t r1[] = {2,0,0x22,6,0,2,0,4,0,0x0b,1}; CH(r1); CH(ncp); CH(ncp);
    int mtu = 0; for (int i = 0; i < 40 && !mtu; i++) { k = lies(D, o, 700); if (k <= 0) break; if (o[9] == 0x02) { assert(k == 12 && o[10] == 247); mtu = 1; } else if (o[9] == 0x12) { CH(ncp); CH(wr); } else CH(ncp); }
    assert(mtu); uint8_t mr3[] = {2,0,0x22,7,0,3,0,4,0,3,247,0}; CH(ncp); CH(mr3); while (lies(A, o, 100) > 0) ;
    uint8_t an_[] = {2,0,0x22,9,0,5,0,4,0,0x1b,TAP_BUTTON_HANDLE,0,0x20,0}, ab_[] = {2,0,0x22,9,0,5,0,4,0,0x1b,TAP_BUTTON_HANDLE,0,0,0};
    uint8_t ton[9 + 102] = {2,0,0x22,106,0,102,0,4,0,0x1b,TAP_AUDIO_HANDLE,0}, kurz[32], t1[32], t2[5 + 79]; for (int i = 12; i < 111; i++) ton[i] = (uint8_t)i;
    memcpy(kurz, ton, 32); kurz[3] = 27; kurz[5] = 23; memcpy(t1, ton, 32); t1[3] = 27; memcpy(t2, ton, 5); t2[2] = 0x12; t2[3] = 79; memcpy(t2 + 5, ton + 32, 79);
    CH(ton); IST(A, kurz); CH(an_); IST(A, an_); CH(ton); IST(A, kurz); CH(t1); CH(t2); IST(A, kurz); CH(ab_); IST(A, ab_); CH(ton); IST(A, kurz);
    static char z[4096]; int zn = 0, r_; fcntl(tp[0], F_SETFL, O_NONBLOCK); for (int i = 0; i < 20; i++) { usleep(10000); while ((r_ = (int)read(tp[0], z + zn, sizeof z - 1 - zn)) > 0) zn += r_; }
    z[zn] = 0; int na = 0; for (char *q_ = z; (q_ = strstr(q_, "A 200 0c0d0e")); q_++) na++; if (na != 2) { printf("Ton: %d Pakete\n%s", na, z); return 1; }
    assert(strstr(z, "N 200 ") && strlen(strstr(z, "A 200 ")) > 6 + 198); close(tp[0]); /* das andere Ende schliesst der Relay */
    /* Schliessen gibt das Geraet frei, bevor close() zurueckkehrt; danach neu oeffnen */
    g_stack_fd = -1; real_close(A); warte_frei(); assert(g_dev_fd < 0); close(D); auf(); ST(rst); IST(D, rst); ST(rein); IST(D, rein); CH(rok); IST(A, rok);
    ST(an); for (k = 0; k < 20 && !(lies(D, o, 300) == 6 && !memcmp(o, an, 6)); k++) CH(okk); assert(k < 20 && !g_wob); /* Weckfilter an heisst am C5 nicht Tiefschlaf: Akku wird trotzdem gelesen */
    puts("test_hci OK"); return 0;
}
