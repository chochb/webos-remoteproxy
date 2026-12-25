/* Replay-Test: H4-Pakete aus btsnoop durch die Filterlogik schicken (Mac, nativ). */
#define HCIFILTER_TEST
#include "hcifilter.c"
#include <assert.h>
static int to_app[2], to_dev[2];
static int count_pkts(int fd, int *n2019, int *ncs, int *nkr) {
    uint8_t b[65536]; int n = 0, k; fcntl(fd, F_SETFL, O_NONBLOCK);
    while ((k = read(fd, b + n, sizeof b - n)) > 0) n += k;
    int off = 0, cnt = 0;
    while (off < n) { int L = h4_len(b + off, n - off, 0); if (L <= 0) break;
        if (b[off] == 1 && b[off+1] == 0x19 && b[off+2] == 0x20) (*n2019)++;
        if (b[off] == 4 && b[off+1] == 0x0f && b[off+5] == 0x19 && b[off+6] == 0x20) (*ncs)++;
        if (b[off] == 4 && b[off+1] == 0x30) (*nkr)++;
        off += L; cnt++; }
    return cnt;
}
int main(int argc, char **argv) {
    FILE *f = fopen(argv[1], "rb"); static uint8_t d[8 << 20]; size_t n = fread(d, 1, sizeof d, f);
    g_log = stdout; parse_mac("02:00:00:12:34:56", g_peers[0]); g_npeers = 1;
    pipe(to_app); pipe(to_dev); g_app_fd = to_app[1]; g_dev_fd = to_dev[1];
    fcntl(to_app[1], F_SETFL, O_NONBLOCK); fcntl(to_dev[1], F_SETFL, O_NONBLOCK);
    int tp[2]; socketpair(AF_UNIX, SOCK_STREAM, 0, tp); int big = 4<<20; setsockopt(tp[0],SOL_SOCKET,SO_SNDBUF,&big,4); setsockopt(tp[1],SOL_SOCKET,SO_RCVBUF,&big,4); g_tap_cli[0] = tp[0];
    size_t p = 16; int sent2019 = 0, total = 0;
    while (p + 24 <= n) {
        uint32_t il = (d[p+4]<<24)|(d[p+5]<<16)|(d[p+6]<<8)|d[p+7]; uint32_t fl = (d[p+8]<<24)|(d[p+9]<<16)|(d[p+10]<<8)|d[p+11];
        uint8_t *pk = d + p + 24; p += 24 + il; total++;
        if (fl & 1) { if (!filter_evt(pk, il)) write_all(g_app_fd, pk, il); if (pk[0]==2) tap_acl(pk, il); }   /* Controller -> Stack */
        else { if (pk[0]==1 && pk[1]==0x19 && pk[2]==0x20) sent2019++; if (!filter_cmd(pk, il)) write_all(g_dev_fd, pk, il); }
        /* Pipes leeren, damit nichts blockiert */
        if (total % 200 == 0) { int a=0,b=0,c=0; count_pkts(to_app[0],&a,&b,&c); count_pkts(to_dev[0],&a,&b,&c); }
    }
    printf("Pakete %d, 0x2019 vom Stack: %d, Tap-Notifications %lu\n", total, sent2019, g_tap_count);
    static char tb[1<<20]; fcntl(tp[1],F_SETFL,O_NONBLOCK); int tn = read(tp[1], tb, sizeof tb - 1); if (tn>0){ tb[tn]=0; char *x=tb; for(int i=0;i<12 && x;i++){ char *e=strchr(x,10); if(!e)break; *e=0; printf("TAP %s\n", x); x=e+1; } }
    return 0;
}
