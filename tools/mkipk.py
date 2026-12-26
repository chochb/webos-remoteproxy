# Baut ein webOS-IPK (ar-Archiv: debian-binary, control.tar.gz, data.tar.gz) ohne ares-cli.
# Aufruf: python3 tools/mkipk.py [Zielordner] [app|app-menue], Vorgabe dist und app. Gibt den Pfad des Pakets aus.
# Die Version steht nur in daemon/server.js (VERSION) und kommt beim Bauen in appinfo.json und control.
import io, json, os, re, sys, tarfile, time
root_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
app_dir = os.path.join(root_dir, sys.argv[2] if len(sys.argv) > 2 else 'app')
info = json.load(open(os.path.join(app_dir, 'appinfo.json')))
m = re.search(r"^var VERSION = '(\d+\.\d+\.\d+)';", open(os.path.join(root_dir, 'daemon/server.js'), encoding='utf8').read(), re.M)
if not m: sys.exit('VERSION in daemon/server.js nicht gefunden')
app_id, ver = info['id'], m.group(1)
info['version'] = ver
appinfo = json.dumps(info, indent=4, ensure_ascii=False).encode() + b'\n'
out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root_dir, 'dist')
os.makedirs(out_dir, exist_ok=True)
out = os.path.normpath(os.path.join(out_dir, '%s_%s_all.ipk' % (app_id, ver)))

def tgz(add):
    bio = io.BytesIO()
    with tarfile.open(fileobj=bio, mode='w:gz', format=tarfile.GNU_FORMAT) as t:
        add(t)
    return bio.getvalue()

def norm(ti):
    ti.uid = ti.gid = 0; ti.uname = ti.gname = 'root'
    ti.mode = 0o755 if ti.isdir() else 0o644
    return ti

def add_data(t):
    base = 'usr/palm/applications/' + app_id  # ohne ./ davor, wie bei LGs Werkzeug: Das Verzeichnis von webosbrew sucht genau diese Namen
    pak = 'usr/palm/packages/' + app_id  # packageinfo.json wie von ares-package, ohne sie liest die Vertraeglichkeitspruefung von webosbrew das Paket nicht
    for d in ('usr', 'usr/palm', 'usr/palm/applications', base, 'usr/palm/packages', pak):
        ti = tarfile.TarInfo(d); ti.type = tarfile.DIRTYPE; ti.mtime = int(time.time()); t.addfile(norm(ti))
    pi = json.dumps({'app': app_id, 'id': app_id, 'loc_name': info.get('title', app_id), 'package_format_version': 2, 'vendor': info.get('vendor', ''), 'version': ver}, indent=4, ensure_ascii=False).encode() + b'\n'
    ti = tarfile.TarInfo(pak + '/packageinfo.json'); ti.size = len(pi); ti.mtime = int(time.time()); t.addfile(norm(ti), io.BytesIO(pi))
    for root, dirs, files in os.walk(app_dir):
        dirs.sort()
        rel = os.path.relpath(root, app_dir)
        for f in sorted(files):
            if f.startswith('.'): continue
            src = os.path.join(root, f)
            if rel == '.' and f == 'appinfo.json':
                ti = tarfile.TarInfo(base + '/' + f); ti.size = len(appinfo); ti.mtime = int(time.time())
                t.addfile(norm(ti), io.BytesIO(appinfo)); continue
            t.add(src, arcname=os.path.normpath(os.path.join(base, rel, f)), filter=norm)

size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(app_dir) for f in fs)
control = ('Package: %s\nVersion: %s\nSection: misc\nPriority: optional\nArchitecture: all\n'
           'Installed-Size: %d\nMaintainer: RemoteProxy\nDescription: %s\nwebOS-Package-Format-Version: 2\nwebOS-Packager-Version: x.y.x\n'
           % (app_id, ver, size, info.get('title', app_id))).encode()

def add_ctrl(t):
    ti = tarfile.TarInfo('control'); ti.size = len(control); ti.mtime = int(time.time())
    t.addfile(norm(ti), io.BytesIO(control))

members = [('debian-binary', b'2.0\n'), ('control.tar.gz', tgz(add_ctrl)), ('data.tar.gz', tgz(add_data))]
with open(out, 'wb') as f:
    f.write(b'!<arch>\n')
    for name, data in members:
        hdr = '%-16s%-12d%-6d%-6d%-8s%-10d`\n' % (name, int(time.time()), 0, 0, '100644', len(data))
        assert len(hdr) == 60
        f.write(hdr.encode()); f.write(data)
        if len(data) % 2: f.write(b'\n')
print(out)
