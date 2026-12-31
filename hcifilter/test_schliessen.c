/* Lasttest: Der Stack oeffnet und schliesst /dev/stpbt schnell hintereinander, waehrend der Chip pausenlos Ereignisse schickt. Zwei Fehler zeigen sich so:
 * 1. Trifft das Schliessen ein Schreiben des Relay-Threads, beendet SIGPIPE den ganzen Prozess, auf dem LG also den Bluetooth-Dienst (Schutz: relay()).
 * 2. Kehrt close() zurueck, bevor der Relay-Thread fertig ist, schliesst dieser ueber g_dev_fd das Geraet der naechsten Verbindung (Schutz: warte_frei()).
 *    Mit 0 laeuft es ohne dieses Warten, so wie am CX: Von 12 Laeufen mit 1000 Runden stuerzten 5 ab, mit Warten keiner (31.12.2026).
 * Linux, am PC oder auf dem TV. Das Geraet ist ein Pseudoterminal, das echte /dev/stpbt bleibt unberuehrt.
 *   cc -g -w -o /tmp/schliessen hcifilter/test_schliessen.c -lpthread -ldl && HCIFILTER_LOG=/dev/null /tmp/schliessen [Runden] [0 = close wartet nicht] */
#define _GNU_SOURCE
#define DEV_PATH "/tmp/siriremote-test-stpbt"
#include "hcifilter.c"
#include <assert.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <termios.h>
#include <stdlib.h>
static int chip_fd, runde[2]; static volatile int ende;
static void *chip(void *x) {
    (void)x; uint8_t e[] = {4,0x0e,4,1,0x0b,0x20,0}, m[4096]; struct timespec t = {0, 20000};
    while (!ende) { for (int i = 0; i < 20; i++) if (write(chip_fd, e, sizeof e) < 0) break; while (read(chip_fd, m, sizeof m) > 0) {} nanosleep(&t, NULL); }
    return NULL;
}
static void kind(int runden, int wartet) {
    pthread_t t; pthread_create(&t, NULL, chip, NULL); srand(1); uint8_t b[256], reset[] = {1,3,0x0c,0};
    for (int i = 0; i < runden; i++) {
        int fd = open(DEV_PATH, O_RDWR); if (fd < 0) { perror("open"); _exit(3); }
        g_warte = wartet; (void)!write(fd, reset, 4); struct timespec z = {0, rand() % 400000}; nanosleep(&z, NULL);
        if (rand() & 1) (void)!recv(fd, b, sizeof b, MSG_DONTWAIT);
        close(fd); (void)!write(runde[1], "", 1);
    }
    ende = 1; pthread_join(t, NULL); _exit(0);
}
int main(int c, char **v) {
    int runden = c > 1 ? atoi(v[1]) : 500, wartet = c > 2 ? atoi(v[2]) : 1, st, n = 0; init_syms(); unlink(DEV_PATH);
    chip_fd = posix_openpt(O_RDWR | O_NOCTTY | O_NONBLOCK); if (chip_fd < 0 || grantpt(chip_fd) || unlockpt(chip_fd) || symlink(ptsname(chip_fd), DEV_PATH) || pipe(runde)) { perror("Pseudoterminal"); return 2; }
    int h = real_open(DEV_PATH, O_RDWR | O_NOCTTY); struct termios r; tcgetattr(h, &r); cfmakeraw(&r); tcsetattr(h, TCSANOW, &r); /* bleibt offen */
    pid_t p = fork(); if (!p) kind(runden, wartet);
    real_close(runde[1]); char x[256]; ssize_t k; while ((k = read(runde[0], x, sizeof x)) > 0) n += (int)k;
    waitpid(p, &st, 0); unlink(DEV_PATH);
    if (WIFSIGNALED(st)) { printf("ABSTURZ nach %d von %d Runden: %s\n", n, runden, strsignal(WTERMSIG(st))); return 1; }
    printf("test_schliessen OK, %d Runden\n", n); return st != 0;
}
