/* Koppeln auf webOS 4: Kennung "sichtbar" in der Werbung der Siri Remote, sonst bleibt jedes Paket unveraendert */
#define HCIFILTER_TEST
#include "hcifilter.c"
#include <assert.h>
static int lies(int fd, uint8_t *b, int max) { fcntl(fd, F_SETFL, O_NONBLOCK); int n = 0, k; while ((k = read(fd, b + n, max - n)) > 0) n += k; return n; }
static int paket(uint8_t *o, const uint8_t *ad, int L) { uint8_t k[] = {4,0x3e,(uint8_t)(12+L),2,1,0,1,1,2,3,4,5,0x46,(uint8_t)L}; memcpy(o,k,14); memcpy(o+14,ad,L); o[14+L]=0xbf; return 15+L; }
int main(void) {
    int a[2]; if (pipe(a)) return 1; g_app_fd = a[1]; g_log = stdout; uint8_t p[600], b[600]; int n, k;
    uint8_t siri[] = {3,0x19,0xc0,3, 3,2,0x12,0x18, 0x12,0xff,0x4c,0,7,0x0d,2,0x14,3,2,0xa1,0xa2,0xa3,0xa4,0xa5,0xa6,0x44,0x48,0x46};
    uint8_t mit0[] = {2,1,4, 0x12,0xff,0x4c,0,7,0x0d,2,0x14,3,2,1,2,3,4,5,6,0x44,0x48,0x46}, fremd[] = {2,1,0x1a, 7,0xff,0x4c,0,0x10,2,1,2};
    struct dirbuf d;
    for (int modus = 0; modus < 3; modus++) {
        g_norpa = modus;
        n = paket(p, siri, sizeof siri); memset(&d, 0, sizeof d); memcpy(d.b, p, n); memcpy(d.b + n, p, 5); d.n = n + 5; pump(&d, 0); k = lies(a[0], b, sizeof b);
        assert(d.n == 5); /* angefangenes naechstes Paket bleibt */
        if (modus < 2) assert(k == n && !memcmp(b, p, n));
        else { assert(k == n + 3 && h4_len(b, k, 0) == k && b[13] == sizeof siri + 3 && b[14] == 2 && b[15] == 1 && b[16] == 6 && !memcmp(b + 17, siri, sizeof siri) && b[k - 1] == 0xbf && !memcmp(b + 5, p + 5, 8)); }
        n = paket(p, mit0, sizeof mit0); memset(&d, 0, sizeof d); memcpy(d.b, p, n); d.n = n; pump(&d, 0); k = lies(a[0], b, sizeof b); assert(k == n && !memcmp(b, p, n));
        n = paket(p, fremd, sizeof fremd); memset(&d, 0, sizeof d); memcpy(d.b, p, n); d.n = n; pump(&d, 0); k = lies(a[0], b, sizeof b); assert(k == n && !memcmp(b, p, n));
    }
    /* Laenge der Werbung: bis 28 Byte passt die Kennung noch in 31, darueber und abgeschnitten bleibt alles unveraendert */
    for (int L = 20; L <= 31; L++) {
        uint8_t ad[31] = {0x12,0xff,0x4c,0,7,0x0d,2,0x14,3,2,1,2,3,4,5,6,7,8,9}; ad[19] = L - 20; if (L == 20) ad[19] = 0;
        n = paket(p, ad, L); memset(&d, 0, sizeof d); memcpy(d.b, p, n); d.n = n; pump(&d, 0); k = lies(a[0], b, sizeof b);
        if (L <= 28) assert(k == n + 3 && b[13] == L + 3 && b[13] <= 31 && h4_len(b, k, 0) == k && !memcmp(b + 17, ad, L)); else assert(k == n && !memcmp(b, p, n));
        p[13] = L + 9; assert(!koppel_werbung(p, n)); /* behauptet mehr, als da ist */
    }
    n = paket(p, siri, sizeof siri); p[4] = 2; assert(!koppel_werbung(p, n)); /* mehrere Meldungen in einem Paket */
    for (int m = 0; m < n; m++) { uint8_t *q = malloc(m ? m : 1); memcpy(q, p, m); if (m > 4) q[4] = 1; if (m) koppel_werbung(q, m); free(q); lies(a[0], b, sizeof b); }
    srand(1); for (int i = 0; i < 200000; i++) { int m = 20 + rand() % 40; uint8_t *q = malloc(m); for (int j = 0; j < m; j++) q[j] = rand(); q[0] = 4; q[1] = 0x3e; q[3] = 2; q[4] = 1; q[5] = 0; q[13] = rand() % 32;
        if (i & 1 && m > 24) memcpy(q + 14, siri + 8, m - 14 < 19 ? m - 14 : 19); koppel_werbung(q, m); lies(a[0], b, sizeof b); free(q); }
    puts("test_werbung OK"); return 0;
}
