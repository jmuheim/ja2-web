# SPDX-License-Identifier: GPL-3.0-or-later
# Part of ja2-web (adapted from openmw-wasm).
import http.server, io, socketserver, os, re, json, threading, time, urllib.parse
os.chdir(os.path.dirname(os.path.abspath(__file__)))

# Load play/.env (KEY=VALUE, # comments) WITHOUT clobbering real env vars, so the launcher
# flag can live in a git-ignored file next to this server. Env always wins over .env.
def _load_dotenv(path):
    try:
        with open(path, 'r') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                k, v = line.split('=', 1)
                k, v = k.strip(), v.strip().strip('"').strip("'")
                os.environ.setdefault(k, v)
    except OSError:
        pass

_load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env'))

PORT = int(os.environ.get('PORT', '8795'))
# The bare site root (/ and /index.html) serves the data-chooser launcher by default, so
# visiting "/" lands on the chooser. Set OPENMW_LAUNCHER=0 (in env or play/.env) to disable
# and drop straight into the game instead.
LAUNCHER = os.environ.get('OPENMW_LAUNCHER', '1').strip().lower() not in ('0', 'false', 'no')

# Dev-only: proxy /api/* to a locally-running ja2-cloud backend so the launcher's same-origin
# fetch('/api/...') works in dev exactly like prod (where the edge Caddy routes /api to the
# ja2-cloud container). Set CLOUD_API=http://localhost:8081 to enable. Off = /api 404s (the
# Cloud tile just stays hidden), matching a deploy without the cloud service.
CLOUD_API = os.environ.get('CLOUD_API', '').rstrip('/')

# HTTPS on the local network, for devices without Tailscale (e.g. an iPhone in the same Wi-Fi). The
# engine needs crossOriginIsolated, which a browser only grants in a secure context, so plain http
# on the LAN address is not enough. Starts only when the certificate files exist (made with mkcert).
TLS_PORT = int(os.environ.get('TLS_PORT', '8796'))
TLS_CERT = os.environ.get('TLS_CERT', 'tls-cert.pem')
TLS_KEY = os.environ.get('TLS_KEY', 'tls-key.pem')

# Savegame backup for the hosted setup (e.g. an iPad over Tailscale): page/saves.js pulls saves that are
# newer here at boot and pushes the ones it changed. Newest wins and nothing is ever deleted: an
# overwritten save moves to history/ (last SAVE_HISTORY copies per name are kept).
# Several devices (decisions/2026-12-29-savegames-on-several-devices.md): X-Device "<id>;<kind>" on the
# list gets the device's name back in X-Device-Name ("iPad", a second one "iPad2"), kept in
# .devices.json. X-Base on a PUT is the time of the version the device's save is based on; when another
# device has replaced that version meanwhile, the upload is refused (409) and the device keeps both.
SAVE_DIR = os.environ.get('SAVE_DIR', 'ja2-saves-backup')
SAVE_NAME = re.compile(r'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,120}$')
SAVE_MAX = 32 * 1024 * 1024
SAVE_HISTORY = 20
DEVICE = re.compile(r'^([A-Za-z0-9-]{8,64});([A-Za-z]{1,16})$')
DEVICE_LOCK = threading.Lock()

# Test runs (tests/serve.sh): tests/run.html stores its results and reference frames here with PUT.
# Off unless set, and only from this machine.
TEST_OUT = os.environ.get('TEST_OUT', '')
TESTS = os.path.abspath('../tests')          # served as /tests/ while TEST_OUT is set
TEST_NAME = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._-]{0,80}(/[A-Za-z0-9][A-Za-z0-9._-]{0,80}){0,3}$')
TEST_MAX = 64 * 1024 * 1024

class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _proxy_api(self):
        import urllib.request, urllib.error
        # Don't follow redirects: the OAuth callback returns 302 + Set-Cookie that must reach the
        # browser intact (urllib would follow it and drop the cookie).
        class _NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k): return None
        opener = urllib.request.build_opener(_NoRedirect)
        length = int(self.headers.get('Content-Length', 0) or 0)
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request(CLOUD_API + self.path, data=body, method=self.command)
        for h in ('Content-Type', 'Cookie', 'Authorization', 'Accept'):
            if self.headers.get(h):
                req.add_header(h, self.headers.get(h))
        try:
            r = opener.open(req)
            status, resp_headers, data = r.status, r.getheaders(), r.read()
        except urllib.error.HTTPError as e:
            status, resp_headers, data = e.code, list(e.headers.items()), e.read()
        except Exception as e:
            self.send_error(502, f'cloud proxy: {e}'); return
        self.send_response(status)
        for k, v in resp_headers:
            if k.lower() in ('set-cookie', 'location', 'content-type'):
                self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def _send_json(self, code, obj, headers={}):
        data = json.dumps(obj).encode()
        self.send_response(code)
        for k, v in headers.items():
            self.send_header(k, v)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _device_name(self):
        m = DEVICE.match(self.headers.get('X-Device') or '')
        if not m:
            return None
        p = os.path.join(SAVE_DIR, '.devices.json')
        with DEVICE_LOCK:
            try:
                with open(p) as f:
                    names = json.load(f)
            except (OSError, ValueError):
                names = {}
            if m[1] not in names:
                n = 1
                while m[2] + (str(n) if n > 1 else '') in names.values():
                    n += 1
                names[m[1]] = m[2] + (str(n) if n > 1 else '')
                with open(p + '.tmp', 'w') as f:
                    json.dump(names, f, indent=1)
                os.replace(p + '.tmp', p)
            return names[m[1]]

    # The whole body, or None: when the connection breaks (the iPad falls asleep in the middle of an upload),
    # read() returns what had arrived so far, and a piece of a savegame must not replace the whole one.
    def _body(self, length):
        data = self.rfile.read(length)
        if len(data) == length:
            return data
        self.log_message('upload broke off after %d of %d bytes, not stored: %s', len(data), length, self.path)
        self.close_connection = True
        return None

    def _saves(self):
        os.makedirs(os.path.join(SAVE_DIR, 'history'), exist_ok=True)
        name = urllib.parse.unquote(self.path.split('?', 1)[0][len('/ja2-saves/'):])
        if name == '':
            items = []
            for n in sorted(os.listdir(SAVE_DIR)):
                p = os.path.join(SAVE_DIR, n)
                if SAVE_NAME.match(n) and os.path.isfile(p):
                    st = os.stat(p)
                    items.append({'name': n, 'size': st.st_size, 'mtime': st.st_mtime_ns // 1000000})
            device = self._device_name()
            return self._send_json(200, items, {'X-Device-Name': device} if device else {})
        if not SAVE_NAME.match(name):
            return self.send_error(400, 'bad save name')
        p = os.path.join(SAVE_DIR, name)
        if self.command == 'GET':
            if not os.path.isfile(p):
                return self.send_error(404)
            with open(p, 'rb') as f:
                data = f.read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        # PUT: the client sends the save's own time in X-Mtime (ms) so both sides compare like for like.
        length = int(self.headers.get('Content-Length') or -1)
        if length < 0 or length > SAVE_MAX:
            return self.send_error(413)
        data = self._body(length)
        if data is None:
            return
        mtime = int(self.headers.get('X-Mtime') or 0) or int(time.time() * 1000)
        if os.path.isfile(p):
            st = os.stat(p)
            have = st.st_mtime_ns // 1000000
            if have == mtime and st.st_size == len(data):
                return self._send_json(200, {'stored': False})          # already backed up
            if have > mtime:
                return self._send_json(409, {'stored': False, 'newer': have})   # keep the newer one
            base = self.headers.get('X-Base')
            if base is not None and base != str(have):
                return self._send_json(409, {'stored': False, 'newer': have})   # another device's version
            stamp = time.strftime('%Y%m%d-%H%M%S', time.localtime(st.st_mtime))
            os.replace(p, os.path.join(SAVE_DIR, 'history', stamp + '_' + name))
            old = sorted(f for f in os.listdir(os.path.join(SAVE_DIR, 'history')) if f.endswith('_' + name))
            for f in old[:-SAVE_HISTORY]:
                os.remove(os.path.join(SAVE_DIR, 'history', f))
        tmp = os.path.join(SAVE_DIR, '.' + name + '.tmp')
        with open(tmp, 'wb') as f:
            f.write(data)
        os.utime(tmp, ns=(mtime * 1000000, mtime * 1000000))
        os.replace(tmp, p)
        self.log_message('save backed up: %s (%d bytes)', name, len(data))
        return self._send_json(200, {'stored': True})

    def do_GET(self):
        if self.path.startswith('/ja2-saves/'):
            return self._saves()
        return super().do_GET()

    def do_POST(self):
        if CLOUD_API and self.path.startswith('/api/'):
            return self._proxy_api()
        self.send_error(501)

    def _test_out(self):
        name = urllib.parse.unquote(self.path.split('?', 1)[0][len('/tests/out/'):])
        if self.client_address[0] not in ('127.0.0.1', '::1') or not TEST_NAME.match(name):
            return self.send_error(403)
        length = int(self.headers.get('Content-Length') or -1)
        if length < 0 or length > TEST_MAX:
            return self.send_error(413)
        data = self._body(length)
        if data is None:
            return
        p = os.path.join(TEST_OUT, name)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p + '.tmp', 'wb') as f:
            f.write(data)
        os.replace(p + '.tmp', p)
        return self._send_json(200, {'stored': name})

    def do_PUT(self):
        if self.path.startswith('/ja2-saves/'):
            return self._saves()
        if TEST_OUT and self.path.startswith('/tests/out/'):
            return self._test_out()
        if CLOUD_API and self.path.startswith('/api/'):
            return self._proxy_api()
        self.send_error(501)

    def translate_path(self, path):
        if TEST_OUT and path.startswith('/tests/'):
            saved, self.directory = self.directory, os.path.dirname(TESTS)
            try:
                return super().translate_path(path)
            finally:
                self.directory = saved
        return super().translate_path(path)

    # index.html names its engine with a placeholder that the Docker build fills in. Here e/default does
    # (engine/build.sh). None when there is nothing to fill in: the file goes out as it is.
    def _stamped(self, path):
        default = self.translate_path('/e/default')
        try:
            with open(default) as f:
                ver = f.read().strip()
            with open(path, 'rb') as f:
                page = f.read()
            changed = max(os.path.getmtime(path), os.path.getmtime(default))
        except OSError:
            return None
        if not re.match(r'^[0-9a-f]{12}$', ver) or b'__ENGINE_VERSION__' not in page:
            return None
        page = page.replace(b'__ENGINE_VERSION__', ver.encode())
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Length', str(len(page)))
        self.send_header('Last-Modified', self.date_time_string(int(changed)))
        self.end_headers()
        return io.BytesIO(page)

    # Files in this folder that are nobody's business, although every device in the network can ask: the TLS key
    # above all, .env, this server, and the savegame backup, which has its own way (_saves). Folders are compared
    # as such and names without their case, because macOS finds TLS-KEY.PEM too.
    # decisions/2026-12-31-the-macs-server-keeps-its-secrets.md.
    def _private(self, path):
        parent = os.path.dirname(os.getcwd())                       # of play/, and of tests/ (translate_path)
        for part in os.path.relpath(path, parent).split(os.sep):
            name = part.casefold()
            if name.startswith('.') or name == '__pycache__' or name.endswith(('.pem', '.key', '.py', '.pyc')):
                return True
        def same(a, b):
            try:
                return os.path.samefile(a, b)
            except OSError:
                return False
        if same(path, TLS_KEY) or same(path, TLS_CERT):
            return True
        folder = path.rstrip('/')
        while len(folder) > len(parent):
            if same(folder, SAVE_DIR):
                return True
            folder = os.path.dirname(folder)
        return False

    # No lists of what a folder holds.
    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_head(self):
        if CLOUD_API and self.path.startswith('/api/'):
            return self._proxy_api()
        if self._private(self.translate_path(self.path)):
            return self.send_error(404)
        # Launcher gate: only the bare root serves the chooser (same as infra/nginx.conf).
        # /index.html itself must reach the game: the launcher's hosted-data "Play now" card
        # links to it with no query, and gating it bounced players straight back (issue #8).
        if LAUNCHER and self.path == '/':
            self.path = '/launcher.html'
        # HTTP Range support (python's SimpleHTTPRequestHandler has none) - required for the
        # ?stream lazy-BSA mode (emscripten FS.createLazyFile reads the archives in chunks).
        rng = self.headers.get('Range')
        path = self.translate_path(self.path.split('?', 1)[0])
        if rng and os.path.isfile(path):
            m = re.match(r'bytes=(\d*)-(\d*)$', rng.strip())
            if m and (m.group(1) or m.group(2)):
                size = os.path.getsize(path)
                start = int(m.group(1)) if m.group(1) else max(0, size - int(m.group(2)))
                end = int(m.group(2)) if m.group(1) and m.group(2) else size - 1
                end = min(end, size - 1)
                if start <= end:
                    f = open(path, 'rb')
                    f.seek(start)
                    self.send_response(206)
                    self.send_header('Content-Type', self.guess_type(path))
                    self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
                    self.send_header('Content-Length', str(end - start + 1))
                    self.send_header('Accept-Ranges', 'bytes')
                    self.send_header('Last-Modified', self.date_time_string(int(os.path.getmtime(path))))
                    self.end_headers()
                    # SimpleHTTPRequestHandler.copyfile would send to EOF; wrap to the range length
                    class _Ranged:
                        def __init__(self, fp, n): self.fp, self.n = fp, n
                        def read(self, sz=-1):
                            if self.n <= 0: return b''
                            sz = self.n if sz < 0 else min(sz, self.n)
                            d = self.fp.read(sz); self.n -= len(d); return d
                        def close(self): self.fp.close()
                    return _Ranged(f, end - start + 1)
                self.send_response(416)
                self.send_header('Content-Range', 'bytes */%d' % os.path.getsize(path))
                self.send_header('Content-Length', '0')   # else a keep-alive client waits for a body
                self.end_headers()
                return None
        # Serve a precompressed sibling (<file>.br, else <file>.gz - the release bundle ships .gz)
        # when present, fresh, and accepted - ~10 MB wasm → ~3 MB. (The mtime check falls back to
        # the raw file if a redeploy left a stale sibling behind.)
        path = self.translate_path(self.path.split('?', 1)[0])
        if self.path.split('?', 1)[0] in ('/', '/index.html'):
            page = self._stamped(self.translate_path('/index.html'))
            if page:
                return page
        accept = self.headers.get('Accept-Encoding', '')
        for ext, enc in (('.br', 'br'), ('.gz', 'gzip')):
            z = path + ext
            if (not path.endswith(('.br', '.gz')) and os.path.isfile(path) and os.path.isfile(z)
                    and os.path.getmtime(z) >= os.path.getmtime(path) and enc in accept):
                try:
                    f = open(z, 'rb')
                except OSError:
                    break
                self.send_response(200)
                self.send_header('Content-Type', self.guess_type(path))
                self.send_header('Content-Length', str(os.fstat(f.fileno()).st_size))
                self.send_header('Content-Encoding', enc)
                self.send_header('Vary', 'Accept-Encoding')
                self.end_headers()
                return f
        return super().send_head()

    def send_response(self, code, message=None):
        self._code = code
        super().send_response(code, message)

    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.send_header('Cross-Origin-Resource-Policy', 'cross-origin')
        # Same policy as infra/nginx.conf: only the content-versioned engine (e/<hash>/) is immutable,
        # and only when it was actually found. Fixed-name files - the hosted ja2-gamedata.{js,data}
        # pair especially - revalidate (a cheap 304), so replacing them, or adding them after a
        # visitor already got a 404, takes effect. HTML is never stored.
        path = self.path.split('?', 1)[0]
        if path.startswith('/e/') and getattr(self, '_code', 0) in (200, 206, 304):
            self.send_header('Cache-Control', 'public, max-age=31536000, immutable')
        elif path == '/' or path.endswith('.html'):
            self.send_header('Cache-Control', 'no-store')
        else:
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
if os.path.isfile(TLS_CERT) and os.path.isfile(TLS_KEY):
    import ssl
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(TLS_CERT, TLS_KEY)
    tls = socketserver.ThreadingTCPServer(('', TLS_PORT), H)
    # Handshake on the first read, i.e. in the request's own thread, so a slow client can't block accept().
    tls.socket = ctx.wrap_socket(tls.socket, server_side=True, do_handshake_on_connect=False)
    threading.Thread(target=tls.serve_forever, daemon=True).start()
    print('HTTPS on port %d (%s)' % (TLS_PORT, TLS_CERT), flush=True)
socketserver.ThreadingTCPServer(('', PORT), H).serve_forever()
