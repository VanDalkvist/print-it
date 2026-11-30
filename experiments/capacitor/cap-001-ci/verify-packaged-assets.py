"""Verify every file from the VUI-checked web build survives APK packaging."""
import sys
from pathlib import Path
from zipfile import ZipFile


def verify(dist, apk):
    files = sorted(p for p in dist.rglob('*') if p.is_file())
    if not files or not (dist / 'index.html').is_file():
        raise ValueError('Missing web build')
    with ZipFile(apk) as archive:
        names = archive.namelist()
        for path in files:
            name = 'assets/public/' + path.relative_to(dist).as_posix()
            if names.count(name) != 1 or archive.read(name) != path.read_bytes():
                raise ValueError('Packaged asset mismatch: ' + path.relative_to(dist).as_posix())
    print(f'PASS packaged web assets: {len(files)} byte-identical files')


if __name__ == '__main__':
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
