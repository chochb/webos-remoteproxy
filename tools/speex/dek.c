/* Speex-Breitband-Dekoder fuer die Siri Remote A1513: 70 Byte -> 320 Werte, 16 kHz mono. Bau: tools/speex/bauen.sh */
#include <speex/speex.h>
static SpeexBits bits; static void *st; static char ein[256]; static short aus[640];
__attribute__((export_name("neu"))) int neu(void) {
    if (st) { speex_decoder_ctl(st, SPEEX_RESET_STATE, 0); speex_bits_reset(&bits); return 1; }
    speex_bits_init(&bits); st = speex_decoder_init(speex_lib_get_mode(SPEEX_MODEID_WB)); return st != 0;
}
__attribute__((export_name("ein"))) char *ein_(void) { return ein; }
__attribute__((export_name("aus"))) short *aus_(void) { return aus; }
/* n = 0: verlorener Rahmen, wird ueberbrueckt. 0 = gut */
__attribute__((export_name("dekodiere"))) int dekodiere(int n) {
    if (n < 0 || n > (int)sizeof ein) return -3;
    if (!n) return speex_decode_int(st, 0, aus);
    speex_bits_read_from(&bits, ein, n); return speex_decode_int(st, &bits, aus);
}
