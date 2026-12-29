#!/usr/bin/env python3
"""Deterministic complete manual-install ZIP, rooted at the module ID.
Run from any working directory with Python 3: python tools/build.py OUTPUT_DIR.
All repository files are included; VCS metadata and transient caches are excluded.
"""
import json
import pathlib
import sys
import zipfile
ROOT = pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'module.json').read_text())
output=pathlib.Path(sys.argv[1]).resolve()
output.mkdir(parents=True,exist_ok=True)
archive=output/f"{manifest['id']}-v{manifest['version']}.zip"
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for path in sorted(ROOT.rglob('*')):
        relative=path.relative_to(ROOT)
        if not path.is_file() or any(part in {'.git','__pycache__','.DS_Store'} for part in relative.parts):
            continue
        info=zipfile.ZipInfo(f"{manifest['id']}/{relative.as_posix()}",(1980,1,1,0,0,0))
        info.create_system=3
        info.external_attr=0o100644 << 16
        info.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(info,path.read_bytes(),compresslevel=9)
print(archive)
