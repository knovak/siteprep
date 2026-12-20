"""Run the built Photo markers UI in Safari on a hosted Mac, or just serve it."""
import hashlib
import io
import json
import os
import platform
import re
import secrets
import subprocess
import sys
import threading
import zipfile
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import PIL
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PAGE = b"""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Photo markers browser check</title><p>Starting test...</p>
<iframe title="Photo markers" style="width:95vw;height:75vh"></iframe>
<script type="module" src="safari.mjs"></script>"""
MIME = {'.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf',
        '.html': 'text/html', '.css': 'text/css'}
ROWS = [('ring-20261022-123456-0001.jpg', '2026:10:22 12:34:56', '+00:00'),
        ('solid-20261022-000000-0002.jpg', '2026:10:22 00:00:00', '+05:45')]


def verify_jpeg(data, sha, side, timestamp, offset):
    assert hashlib.sha256(data).hexdigest() == sha, 'Incorrect JPEG hash'
    with Image.open(io.BytesIO(data), formats=['JPEG']) as image:
        assert image.size == (side, side), 'Incorrect JPEG dimensions'
        image.load()
        tags = image.getexif()
        nested = tags.get_ifd(34665)
        assert tags[305] == 'Photo markers', 'Incorrect software tag'
        assert tags[306] == nested[36867] == nested[36868] == timestamp, 'Incorrect time'
        assert nested[36880] == nested[36881] == nested[36882] == offset, 'Incorrect offset'


def verify_zip(data, rows=ROWS, side=512):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        assert sorted(archive.namelist()) == sorted(['manifest.json', *(r[0] for r in rows)]), 'Unexpected entries'
        assert all(i.file_size <= 1024**2 and i.compress_type == zipfile.ZIP_STORED
                   for i in archive.infolist()), 'Expected small stored entries'
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['part'] == 1 and len(manifest['files']) == len(rows), 'Unexpected part or count'
        for i, (filename, timestamp, offset) in enumerate(rows, 1):
            item = manifest['files'][i-1]
            image = archive.read(filename)
            assert item['id'] == f'{i:04}' and item['filename'] == filename, 'Unexpected row identity'
            assert item['status'] == 'verified' and item['size'] == len(image), 'Unexpected row status or size'
            verify_jpeg(image, item['sha256'], side, timestamp, offset)


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body, mime='text/plain'):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == prefix:
            return self.reply(200, PAGE, 'text/html')
        if self.path == prefix + 'safari.mjs':
            return self.reply(200, Path(__file__).with_name('safari.mjs').read_bytes(), 'text/javascript')
        if self.path in assets:
            path = assets[self.path]
            return self.reply(200, path.read_bytes(), MIME[path.suffix])
        self.send_error(404)

    def do_POST(self):
        name = self.path.removeprefix(prefix)
        limits = {'single.jpg': 2**20, 'batch.zip': 2**20, 'failure': 4096}
        if self.headers.get('Origin') != origin or self.path != prefix + name or name not in limits:
            return self.send_error(403)
        try:
            ua = self.headers['User-Agent']
            if not re.search(r'Macintosh.*Mac OS X.*AppleWebKit/.*Version/[\d.]+ Safari/[\d.]+$', ua):
                raise ValueError('Expected desktop Safari on macOS, got ' + ua)
            if re.search(r'Chrome|Chromium|CriOS|Mobile/|Edg/|Firefox|FxiOS', ua):
                raise ValueError('Expected desktop Safari, got ' + ua)
            assert ua == receipt.setdefault('userAgent', ua), 'Browser changed'
            size = int(self.headers.get('Content-Length', '0'))
            assert 0 < size <= limits[name], 'Unexpected payload size'
            data = self.rfile.read(size)
            if name == 'failure':
                raise ValueError(data.decode())
            assert name == ('batch.zip' if receipt['files'] else 'single.jpg'), 'Unexpected result order'
            if name == 'single.jpg':
                verify_jpeg(data, self.headers['X-JPEG-Hash'], 2000, '2026:10:22 00:00:00', '+10:00')
            else:
                verify_zip(data)
            (output / name).write_bytes(data)
            receipt['files'][name] = hashlib.sha256(data).hexdigest()
            self.reply(200, b'OK')
            if name == 'batch.zip':
                done.set()
        except Exception as error:
            receipt['error'] = repr(error)
            self.reply(400, str(error).encode())
            done.set()


if __name__ == '__main__':
    serve = sys.argv[1:] == ['--serve']
    if not __debug__ or (sys.argv[1:] != ['--ci'] and not serve):
        sys.exit('Use python3 test/safari.py (--serve | --ci) with assertions enabled')
    hosted_mac = (sys.platform == 'darwin' and os.getenv('GITHUB_ACTIONS') == 'true'
                  and os.getenv('RUNNER_ENVIRONMENT') == 'github-hosted')
    if not serve and (not hosted_mac or os.getenv('CODEX_THREAD_ID') or os.getenv('CODEX_SHELL')):
        sys.exit('Safari launch requires GitHub-hosted macOS. --serve only starts a loopback server.')
    mode = 'managed-browser' if serve else 'github-hosted'
    output = ROOT / 'evidence' / 'safari'
    output.mkdir(parents=True, exist_ok=True)
    receipt = dict(mode=mode, source=os.getenv('PHOTO_SOURCE_COMMIT') or os.getenv('GITHUB_SHA'),
                   os=platform.platform(), started=datetime.now(timezone.utc).isoformat(), pillow=PIL.__version__, files={},
                   scope='Synthetic UI events and Blob bytes only. No OS downloads.')
    done = threading.Event()
    prefix = '/' + secrets.token_urlsafe(24) + '/'
    assets = {prefix + 'app/' + p.name: p for p in (ROOT / 'dist' / 'standalone').iterdir() if p.suffix in MIME}
    try:
        with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
            origin = f'http://127.0.0.1:{server.server_port}'
            threading.Thread(target=server.serve_forever, daemon=True).start()
            if serve:
                print(origin + prefix, flush=True)
            else:
                subprocess.run(['open', '-a', 'Safari', origin + prefix], check=True, timeout=30)
            if not done.wait(180):
                raise TimeoutError('Browser did not finish within 180 seconds')
            if 'error' in receipt:
                raise RuntimeError(receipt['error'])
            receipt['passed'] = True
            print('PASS: Three JPEGs, EXIF, ZIP manifest and hashes')
    except Exception as error:
        receipt['passed'] = False
        receipt.setdefault('error', repr(error))
        raise
    finally:
        (output / 'receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
