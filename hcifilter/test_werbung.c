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
    for (int modus = 0; modus < 2; modus++) {
        g_norpa = modus;
        n = paket(p, siri, sizeof siri); memset(&d, 0, sizeof d); memcpy(d.b, p, n); memcpy(d.b + n, p, 5); d.n = n + 5; pump(&d, 0); k = lies(a[0], b, sizeof b);
        assert(d.n == 5); /* angefangenes naechstes Paket bleibt */
        if (!modus) assert(k == n && !memcmp(b, p, n));
        else { assert(k == n + 3 && h4_len(b, k, 0) == k && b[13] == sizeof siri + 3 && b[14] == 2 && b[15] == 1 && b[16] == 6 && !memcmp(b + 17, siri, sizeof siri) && b[k - 1] == 0xbf && !memcmp(b + 5, p + 5, 8)); }
        n = paket(p, mit0, sizeof mit0); memset(&d, 0, sizeof d); memcpy(d.b, p, n); d.n = n; pump(&d, 0); k = lies(a[0], b, sizeof b); assert(k == n && !memcmp(b, p, n));
        n = paket(p, fremd, sizeof fremd); memset(&d, 0, sizeof d); memcpy(d.b, p, n); d.n = n; pump(&d, 0); k = lies(a[0], b, sizeof b); assert(k == n && !memcmp(b, p, n));
    }
    puts("test_werbung OK"); return 0;
}
