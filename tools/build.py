"""Deterministic complete manual-install ZIP. Requires Python 3 and Node 24.

Run from any directory. dist/ is generated and never recursively packaged.
All baseline files and newly added source/tests/docs are included; transport
receipts, bytecode, .git and build outputs are explicitly excluded.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
INPUTS = json.loads((ROOT / 'tools/build-inputs.json').read_text())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def included(path):
    rel = path.relative_to(ROOT)
    return not any(p in {'.git', 'dist', '__pycache__'} for p in rel.parts) and not (
        path.name.endswith('.artifact.json') or path.suffix == '.pyc')


def run(argv, **kwargs):
    result = subprocess.run(argv, text=True, capture_output=True, **kwargs)
    if result.returncode:
        raise RuntimeError(' '.join(map(str, argv)) + '\n' + result.stdout + result.stderr)
    return result.stdout


def main():
    manifest = json.loads((ROOT / 'module.json').read_text())
    identity, version = manifest['id'], manifest['version']
    assert identity == 'zft-action-hud' and version == INPUTS['version']
    assert json.loads((ROOT / 'package.json').read_text())['version'] == version
    assert f"VERSION = '{version}'" in (ROOT / 'scripts/core/settings.js').read_text()
    assert 'verified' not in manifest['compatibility']
    assert 'verified' not in manifest['relationships']['systems'][0]['compatibility']
    for f in INPUTS['baselineFiles']:
        p = ROOT / f['path']
        assert p.is_file(), f['path']
        if f['path'] not in INPUTS['allowedChangedFiles']:
            assert sha(p.read_bytes()) == f['sha256'], f['path']
    for f in INPUTS['portBaselineFiles']:
        p = ROOT / f['path']
        assert p.is_file(), f['path']
        if f['path'] not in INPUTS['portChangedFiles']:
            assert sha(p.read_bytes()) == f['sha256'], f['path']
    css = (ROOT / 'styles/hud.css').read_text()
    assert sha(css.split('\n', 1)[1].encode()) == INPUTS['cssBodySha256']
    paths = sorted(p for p in ROOT.rglob('*') if p.is_file() and included(p))
    names = {p.relative_to(ROOT).as_posix() for p in paths}
    imports = 0
    syntax = 0
    for p in paths:
        if p.suffix == '.json':
            json.loads(p.read_text())
        if p.suffix in {'.js', '.mjs'}:
            content = p.read_text()
            run(['node', '--input-type=module', '--check'], input=content)
            syntax += 1
            for dep in re.findall(r'(?:import|export)\s+[^;]*?from\s+[\'\"]([^\'\"]+)', content):
                if dep.startswith('.'):
                    target = (p.parent / dep).resolve()
                    assert target.is_file() and target.relative_to(ROOT).as_posix() in names, (p, dep)
                    imports += 1
    for rel in manifest['esmodules'] + manifest['styles'] + [manifest['license'], manifest['readme']]:
        assert rel in names, rel
    for p in paths:
        if p.suffix == '.js':
            for template in re.findall(r'modules/zft-action-hud/([^\'\"`]+\.hbs)', p.read_text()):
                assert template in names, template
        if p.suffix == '.css':
            for asset in re.findall(r'url\([\'\"]?([^\'\"\)]+)', p.read_text()):
                if asset.startswith(('../', './')):
                    assert (p.parent / asset).resolve().relative_to(ROOT).as_posix() in names, asset
    DIST.mkdir(exist_ok=True)
    archive = DIST / f'{identity}-v{version}.zip'
    with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for p in paths:
            info = zipfile.ZipInfo(f'{identity}/{p.relative_to(ROOT).as_posix()}', date_time=(2026, 12, 2, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            out.writestr(info, p.read_bytes(), compresslevel=9)
    with tempfile.TemporaryDirectory(prefix='zft-hud-check-') as temp:
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            assert len(z.namelist()) == len(paths) == len(set(z.namelist()))
            assert {x.split('/')[0] for x in z.namelist()} == {identity}
            z.extractall(temp)
        extracted = Path(temp) / identity
        for p in paths:
            assert sha(p.read_bytes()) == sha((extracted / p.relative_to(ROOT)).read_bytes())
        result = run(['node', '--test', '--test-reporter=tap', *sorted(str(p.relative_to(extracted)) for p in (extracted / 'tests').glob('*.test.mjs'))], cwd=extracted)
    test_count = re.search(r'^# tests (\d+)$', result, re.M)
    assert test_count, 'Missing Node test summary'
    report = {
        'module': identity, 'version': version, 'base_repository': INPUTS['repository'],
        'base_branch': INPUTS['branch'], 'base_commit': INPUTS['commit'],
        'previous_build': INPUTS.get('previous_build'),
        'v13_owner_acceptance': '2026-12-29: targeted dev.5 behavior accepted; not a complete integration recertification',
        'v14_pre_port_commit': INPUTS['source_checkpoint'],
        'v14_pre_port_changed_files': INPUTS['portChangedFiles'],
        'v14_pre_port_added_files': INPUTS['portAddedFiles'],
        'source_checkpoint': INPUTS.get('source_checkpoint'),
        'remote_source_contains_changes': False, 'channel': 'manual-extraction',
        'evidence': 'locally-validated; live Foundry acceptance pending',
        'files': len(paths), 'javascript_syntax_checks': syntax, 'relative_imports': imports,
        'tests': int(test_count.group(1)) if test_count else None, 'test_result': result,
        'css_geometry': 'existing V14 CSS body retained exactly; scoped V13 controls and vertical resizing appended',
        'css_handlebars_compilation': 'not performed; native Foundry rendering pending',
        'archive': archive.name, 'bytes': archive.stat().st_size, 'sha256': sha(archive.read_bytes()),
        'source_files': [{'path': p.relative_to(ROOT).as_posix(), 'sha256': sha(p.read_bytes()), 'bytes': p.stat().st_size} for p in paths],
        'changed_baseline_files': [f['path'] for f in INPUTS['baselineFiles'] if sha((ROOT / f['path']).read_bytes()) != f['sha256']],
        'live_not_tested': ['Foundry 14.371 / D&D5e 6.1.1–6.1.2', 'GM/Player browser rendering', 'native Macro approvals', 'Midi/DAE/CPR integration']
    }
    report_path = DIST / f'{identity}-v{version}-build-report.json'
    report_path.write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({k: v for k, v in report.items() if k not in {'source_files', 'test_result'}}, indent=2))


if __name__ == '__main__':
    main()
