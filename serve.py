# -*- coding: utf-8 -*-
import os
import sys
import json
import time
import socket
import threading
import webbrowser
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000
ROOT = os.path.dirname(os.path.abspath(__file__))
START = time.time()
PURGE_WINDOW = 90
IGNORED = (ConnectionAbortedError, ConnectionResetError, BrokenPipeError, TimeoutError)

CORE = ['data%d.js' % i for i in range(1, 6)] + ['app%d.js' % i for i in range(1, 8)]
PATCHES = []
SHIMS = []

MANIFEST = {
    "name": "Дневник Авантюриста · Deluxe", "short_name": "Авантюрист", "lang": "ru",
    "id": "./", "start_url": "./index.html", "scope": "./", "display": "standalone",
    "background_color": "#08191a", "theme_color": "#08191a",
    "icons": [
        {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"}
    ]
}


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.py': 'text/plain; charset=utf-8',
        '': 'application/octet-stream',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        route = self.path.split('?')[0]
        if (route.endswith('.html') or route == '/' or route == '') and time.time() - START < PURGE_WINDOW:
            self.send_header('Clear-Site-Data', '"cache"')
        super().end_headers()

    def _send(self, body, ctype, code=200):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_GET(self):
        route = self.path.split('?')[0]
        if route == '/favicon.ico':
            try:
                self.send_response(204); self.end_headers()
            except IGNORED:
                pass
            return
        if route == '/manifest.webmanifest' and not os.path.isfile(os.path.join(ROOT, 'manifest.webmanifest')):
            try:
                self._send(json.dumps(MANIFEST, ensure_ascii=False).encode('utf-8'), 'application/manifest+json; charset=utf-8')
            except IGNORED:
                pass
            return
        if route == '/_files':
            try:
                items = [{'name': n, 'size': os.path.getsize(os.path.join(ROOT, n))}
                         for n in sorted(os.listdir(ROOT)) if os.path.isfile(os.path.join(ROOT, n))]
                self._send(json.dumps({'root': ROOT, 'files': items}, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')
            except IGNORED:
                pass
            except Exception:
                self.send_error(500)
            return
        if route == '/_where':
            try:
                idx = os.path.join(ROOT, 'index.html')
                stamp, size = 'missing', 0
                if os.path.isfile(idx):
                    size = os.path.getsize(idx)
                    with open(idx, 'r', encoding='utf-8', errors='replace') as f:
                        t = f.read()
                    stamp = 'loader' if 'загрузчик · сборка' in t else ('legacy-15' if 'сборка 15' in t else 'unknown')
                self._send(json.dumps({'root': ROOT, 'index_stamp': stamp, 'index_size': size,
                                       'purge_active': time.time() - START < PURGE_WINDOW}, ensure_ascii=False).encode('utf-8'),
                           'application/json; charset=utf-8')
            except IGNORED:
                pass
            except Exception:
                self.send_error(500)
            return
        return super().do_GET()

    def handle(self):
        try:
            super().handle()
        except IGNORED:
            pass
        except OSError:
            pass

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except IGNORED:
            self.close_connection = True
        except OSError:
            self.close_connection = True

    def finish(self):
        try:
            super().finish()
        except IGNORED:
            pass
        except OSError:
            pass

    def log_message(self, fmt, *args):
        try:
            code = str(args[1]) if len(args) > 1 else ''
            if code.startswith('4') or code.startswith('5'):
                sys.stdout.write('  ! %s -> %s\n' % (self.path, code)); sys.stdout.flush()
        except Exception:
            pass


def find_port(start):
    for p in range(start, start + 12):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(('127.0.0.1', p)); return p
            except OSError:
                continue
    return start


def open_browser(url):
    cands = [
        os.path.join(os.environ.get('ProgramFiles(x86)', r'C:\Program Files (x86)'), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        os.path.join(os.environ.get('ProgramFiles', r'C:\Program Files'), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    ]
    for exe in cands:
        if exe and os.path.isfile(exe):
            try:
                subprocess.Popen([exe, '--new-window', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                print('  Browser: Microsoft Edge'); return
            except Exception:
                pass
    try:
        webbrowser.open_new(url); print('  Browser: system default')
    except Exception:
        print('  Open manually: ' + url)


def audit():
    print('  Folder: ' + ROOT)
    idx = os.path.join(ROOT, 'index.html')
    if os.path.isfile(idx):
        with open(idx, 'r', encoding='utf-8', errors='replace') as f:
            t = f.read()
        tag = 'loader' if 'загрузчик · сборка' in t else ('legacy-15' if 'сборка 15' in t else 'unknown')
        print('  index.html: %s (%d bytes)' % (tag, os.path.getsize(idx)))
    else:
        print('  index.html: MISSING')
    if all(os.path.isfile(os.path.join(ROOT, f)) for f in CORE):
        miss = [f for f in PATCHES if not os.path.isfile(os.path.join(ROOT, f))]
        print('  Scheme: merged, core complete (12 script files)')
        if miss:
            print('  Missing: ' + ', '.join(miss))
    else:
        need = [f for f in CORE if not os.path.isfile(os.path.join(ROOT, f))]
        print('  WARNING missing core: ' + ', '.join(need[:12]))
    stale = [f for f in ['data.js', 'app.js', 'patch1.js', 'patch2.js', 'patch3.js', 'patch4.js', 'patch5.js', 'patch6.js', 'patch7.js', 'patch8.js', 'patch9.js', 'patch10.js'] if os.path.isfile(os.path.join(ROOT, f))]
    print('  Stale files (safe to delete): ' + (', '.join(stale) if stale else 'none'))
    if not os.path.isfile(os.path.join(ROOT, 'manifest.webmanifest')):
        print('  manifest.webmanifest: synthesized by server (OK)')
    print('  Cache purge header active for %d s' % PURGE_WINDOW)


def main():
    os.chdir(ROOT)
    port = find_port(PORT)
    url = 'http://localhost:%d/index.html' % port
    audit()
    print('  URL: ' + url)
    print('  Reset: http://localhost:%d/reset.html' % port)
    print('')
    httpd = ThreadingHTTPServer(('127.0.0.1', port), partial(Handler, directory=ROOT))
    httpd.daemon_threads = True
    threading.Timer(1.8, open_browser, args=[url]).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\n  Stopped by user.')
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()