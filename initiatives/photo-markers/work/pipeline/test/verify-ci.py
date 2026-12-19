"""Run the suite's independent decoder and reject incomplete browser runs."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
# Expected number of independently decoded JPEGs per engine, including
# repeated exports. A desktop run must never include archived Safari data.
COUNTS = {'browser': 26, 'editor': 8, 'batch': 110, 'delivery': 147}


def check_parts(folder, engine):
    """Reconcile all ZIP members to the final 100-record run report."""
    report = json.loads((folder / f'{engine}-100-report.json').read_text())
    rows = {row['id']: row for row in report['rows']}
    assert len(report['rows']) == 100 and set(rows) == {f'{i:04}' for i in range(1, 101)}
    assert len(report['parts']) >= 2, 'Expected a later ZIP part'
    seen = set()
    for number, part in enumerate(report['parts'], 1):
        path = folder / f'{engine}-100-part-{number}.zip'
        assert part['number'] == number and part['size'] == path.stat().st_size
        with zipfile.ZipFile(path) as archive:
            manifest = json.loads(archive.read('manifest.json'))
            assert (manifest['runId'], manifest['part']) == (report['runId'], number)
            files = manifest['files']
            assert files and [item['id'] for item in files] == part['rows']
            assert sorted(archive.namelist()) == sorted(['manifest.json'] + [item['filename'] for item in files])
            for item in files:
                key = item['id']
                assert key not in seen, f'Repeated record {key}'
                seen.add(key)
                row = rows[key]
                assert row['part'] == number and item['filename'] == row['filename']
                assert row['status'] == item['status'] == 'verified'
                data = archive.read(item['filename'])
                assert len(data) == row['size'] == item['size']
                assert hashlib.sha256(data).hexdigest() == row['sha256'] == item['sha256']
    assert seen == set(rows), 'Incomplete set of downloaded records'


def verify(suite):
    folder = ROOT / 'evidence' / ('' if suite == 'browser' else suite)
    receipt = json.loads((folder / 'browser.json').read_text())
    expected = COUNTS[suite]
    engines = ['chrome' if suite == 'delivery' else 'chromium', 'webkit']
    assert [r['engine'] for r in receipt['engines']] == engines, 'Missing or unexpected engine'
    assert not (folder / 'safari-native.json').exists(), 'Historical Safari data present'
    for row in receipt['engines']:
        assert row['pass'], row.get('error')
        assert not row.get('pageErrors') and not row.get('errors'), row['engine']
        if suite in ('batch', 'delivery'):
            check_parts(folder, row['engine'])
    script = 'verify-files.py' if suite == 'browser' else f'verify-{suite}.py'
    subprocess.run([sys.executable, ROOT / 'test' / script], check=True)
    decoded = json.loads((folder / 'independent-files.json').read_text())
    files = decoded.get('files', decoded.get('results'))
    identities = {(f.get('file') or f['archive'], f.get('member')) for f in files}
    assert len(files) == len(identities) == 2 * expected, 'Missing or duplicate files'
    for row in receipt['engines']:
        engine = row['engine']
        assert sum(name.startswith(engine + '-') for name, _ in identities) == expected, engine
        print(f"{engine} {row['version']} — {expected} verified JPEGs")
        for target, met in row.get('targets', {}).items():
            if not met:
                print(f'::warning::{engine} missed {target} on the hosted runner. Review the timing samples.')
        if row.get('keyboardMissing'):
            print(f"::warning::{engine} keyboard focus missed {row['keyboardMissing']}")


if __name__ == '__main__':
    if not __debug__ or len(sys.argv) != 2 or sys.argv[1] not in COUNTS:
        sys.exit('Supply a suite name with Python assertions enabled')
    verify(sys.argv[1])
