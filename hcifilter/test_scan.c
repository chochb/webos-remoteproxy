#define HCIFILTER_TEST
#include "hcifilter.c"
#include <assert.h>
/* Scan-Fenster: nur nach 0xFD57 00 01 aendern, sonst jedes Byte gleich. Optional: btsnoop-Dateien durchspielen. */
static int cmp(uint8_t *in, int n, uint8_t *want) {
    int s[2]; uint8_t o[64]; socketpair(AF_UNIX, SOCK_STREAM, 0, s); g_dev_fd = s[1];
    static struct dirbuf d; memset(&d, 0, sizeof d); memcpy(d.b, in, n); d.n = n; pump(&d, 1);
    int k = read(s[0], o, sizeof o); real_close(s[0]); real_close(s[1]);
    return k == n && !memcmp(o, want, n);
}
int main(int argc, char **argv) {
    init_syms(); g_log = stdout; g_norpa = 1; g_noweck = 1;
    uint8_t scan[] = {1,0x0b,0x20,7,1,0x80,0,0x18,0,0,0}, voll[] = {1,0x0b,0x20,7,1,0x80,0,0x80,0,0,0};
    uint8_t an[] = {1,0x57,0xfd,2,0,1}, aus[] = {1,0x57,0xfd,2,0,0}, rst[] = {1,3,0x0c,0};
    uint8_t set[] = {1,0x57,0xfd,3,1,0,1}, cc[] = {4,0x0e,4,1,0x0b,0x20,0};
    assert(cmp(scan, 11, scan)); assert(cmp(set, 7, set)); assert(cmp(scan, 11, scan)); /* Betrieb */
    assert(cmp(an, 6, an)); assert(cmp(scan, 11, voll)); assert(!filter_evt(cc, 7)); assert(g_wob == 1);
    assert(cmp(aus, 6, aus)); assert(cmp(scan, 11, scan));
    assert(cmp(an, 6, an)); assert(cmp(rst, 4, rst)); assert(cmp(scan, 11, scan)); /* Aufwachen */
    g_noscan = 1; assert(cmp(an, 6, an)); assert(cmp(scan, 11, scan)); g_noscan = 0; g_wob = 0;
    for (int a = 1; a < argc; a++) { /* echter Mitschnitt: genau die Suspend-Scans aendern sich, um je ein Byte */
        FILE *f = fopen(argv[a], "rb"); static uint8_t d[8<<20]; size_t N = fread(d, 1, sizeof d, f), p = 16; fclose(f); int diff = 0, cmds = 0; g_wob = 0;
        while (p + 24 <= N) { int il = d[p+4]<<24|d[p+5]<<16|d[p+6]<<8|d[p+7]; uint8_t *k = d + p + 24, o[300]; p += 24 + il;
            if (k[0] != 1 || il > 300 || p > N) continue;
            memcpy(o, k, il); cmds++; if (k[1] == 0x19 && k[2] == 0x20) continue; assert(!filter_cmd(k, il));
            for (int i = 0; i < il; i++) if (o[i] != k[i]) { assert(k[1] == 0x0b && k[2] == 0x20 && i == 7); diff++; } }
        printf("%s: %d Befehle, %d geaendert\n", strrchr(argv[a], '/') + 1, cmds, diff);
    }
    puts("test_scan OK"); return 0;
}
