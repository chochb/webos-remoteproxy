#define HCIFILTER_TEST
#include "hcifilter.c"
/* 1) Reset-Pfad  2) pump() mit zufaelligen Chunks: Ausgabe == Eingabe (Peers leer -> nichts gefiltert) */
static uint8_t rd(int fd, uint8_t *b, int max) { int n=0,k; fcntl(fd,F_SETFL,O_NONBLOCK); while((k=read(fd,b+n,max-n))>0) n+=k; return n; }
int main(int argc, char **argv) {
    int a[2], dv[2]; pipe(a); pipe(dv); g_log = stdout; g_app_fd = a[1]; g_dev_fd = dv[1];
    uint8_t b[256]; int n;
    uint8_t rcc[] = {0x04,0x0e,0x04,0x01,0x03,0x0c,0x00};
    printf("reset-CC gehalten: %d\n", filter_evt(rcc, sizeof rcc));
    n = read(dv[0], b, sizeof b); printf("an Controller: "); for (int i=0;i<n;i++) printf("%02x ",b[i]); printf("\n");
    uint8_t cc2d[] = {0x04,0x0e,0x04,0x01,0x2d,0x20,0x00};
    printf("202D-CC verschluckt: %d\n", filter_evt(cc2d, sizeof cc2d));
    n = read(a[0], b, sizeof b); printf("an Stack: "); for (int i=0;i<n;i++) printf("%02x ",b[i]); printf("\n");
    /* Teil 2 */
    FILE *f = fopen(argv[1], "rb"); static uint8_t d[8<<20], in_up[4<<20], in_dn[4<<20]; size_t N = fread(d,1,sizeof d,f), p=16; int nu=0, nd=0;
    while (p+24<=N) { uint32_t il=(d[p+4]<<24)|(d[p+5]<<16)|(d[p+6]<<8)|d[p+7], fl=(d[p+8]<<24)|(d[p+9]<<16)|(d[p+10]<<8)|d[p+11];
        uint8_t *pk=d+p+24; p+=24+il; if (pk[0]==4 && pk[1]==0x0e && pk[4]==0x03 && pk[5]==0x0c) continue;
        if (fl&1) { memcpy(in_dn+nd,pk,il); nd+=il; } else { memcpy(in_up+nu,pk,il); nu+=il; } }
    g_npeers = 0; g_norpa = 1;
    int ok = 1;
    for (int dir = 0; dir < 2; dir++) {
        uint8_t *src = dir ? in_up : in_dn; int len = dir ? nu : nd;
        int fds[2]; socketpair(AF_UNIX, SOCK_STREAM, 0, fds); int big = 8<<20; setsockopt(fds[1],SOL_SOCKET,SO_SNDBUF,&big,4); setsockopt(fds[0],SOL_SOCKET,SO_RCVBUF,&big,4);
        if (dir) g_dev_fd = fds[1]; else g_app_fd = fds[1];
        static struct dirbuf db; memset(&db,0,sizeof db); static uint8_t out[4<<20]; int on=0, off=0; srand(42);
        while (off < len) { int c = 1 + rand()%700; if (c > len-off) c = len-off; if (c > (int)sizeof db.b - db.n) c = sizeof db.b - db.n;
            memcpy(db.b+db.n, src+off, c); db.n += c; off += c; pump(&db, dir);
            int k; fcntl(fds[0],F_SETFL,O_NONBLOCK); while ((k=read(fds[0],out+on,sizeof out-on))>0) on+=k; }
        int same = (on == len) && !memcmp(out, src, len);
        printf("Richtung %s: %d Bytes rein, %d raus, identisch=%d, raw=%d\n", dir?"Stack->Ctrl":"Ctrl->Stack", len, on, same, db.raw);
        ok &= same;
    }
    return !ok;
}
