# Erzeugt einfache PNG-Icons ohne Pillow: dunkle Flaeche, helle "Remote"-Silhouette.
import struct, zlib, sys
def png(w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y*w*4:(y+1)*w*4]) for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
def icon(s):
    px = []
    bw, bh = s * 0.30, s * 0.72; x0, y0 = (s - bw) / 2, (s - bh) / 2; r = bw / 2
    for y in range(s):
        for x in range(s):
            c = (0x1b, 0x20, 0x27, 255)
            # Koerper mit runden Enden
            inside = x0 <= x <= x0 + bw and y0 + r <= y <= y0 + bh - r
            for cy in (y0 + r, y0 + bh - r):
                if (x - (x0 + r)) ** 2 + (y - cy) ** 2 <= r * r: inside = True
            if inside:
                c = (0xc9, 0xce, 0xd6, 255)
                # Touchflaeche oben
                if (x - s / 2) ** 2 + (y - (y0 + bw * 0.9)) ** 2 <= (bw * 0.38) ** 2: c = (0x4d, 0xa3, 0xff, 255)
            px += c
    return png(s, s, px)
for s, name in ((80, 'icon80.png'), (130, 'icon130.png')):
    open(sys.argv[1] + '/' + name, 'wb').write(icon(s))
