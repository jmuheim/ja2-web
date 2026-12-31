# SPDX-License-Identifier: GPL-3.0-or-later
# Tests for server.py: headers for crossOriginIsolated and caching, Range requests, the savegame
# backup (/ja2-saves/) and the test output (/tests/out/). Runs a copy of server.py in a temporary
# folder on a free port, so nothing here touches ja2-saves-backup/.
#
#   python3 -m unittest tests/test_server.py      (from the repository)
import json, os, shutil, socket, subprocess, sys, tempfile, time, unittest, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SERVER = os.path.join(os.path.dirname(HERE), 'play', 'server.py')


def free_port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = tempfile.mkdtemp(prefix='ja2-server-test-')
        cls.dir = os.path.join(cls.root, 'play')
        os.mkdir(cls.dir)
        shutil.copy(SERVER, cls.dir)
        os.makedirs(os.path.join(cls.dir, 'e', 'abcdef123456'))
        for name, data in {'index.html': b'<!doctype html>game __ENGINE_VERSION__', 'e/default': b'abcdef123456\n', 'launcher.html': b'<!doctype html>chooser',
                           'controls.js': b'// js', 'e/abcdef123456/ja2.wasm': b'\0asm' + bytes(range(256)) * 40}.items():
            with open(os.path.join(cls.dir, name), 'wb') as f:
                f.write(data)
        cls.port = free_port()
        env = dict(os.environ, PORT=str(cls.port), TLS_CERT='/nonexistent', SAVE_DIR='saves', TEST_OUT='../tests/out')
        env.pop('OPENMW_LAUNCHER', None)
        cls.proc = subprocess.Popen([sys.executable, 'server.py'], cwd=cls.dir, env=env,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                socket.create_connection(('127.0.0.1', cls.port), 0.2).close()
                break
            except OSError:
                time.sleep(0.05)

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        cls.proc.wait(5)
        shutil.rmtree(cls.root, ignore_errors=True)

    def req(self, path, method='GET', data=None, headers=None):
        r = urllib.request.Request('http://127.0.0.1:%d%s' % (self.port, path), data=data, method=method, headers=headers or {})
        try:
            with urllib.request.urlopen(r, timeout=5) as res:
                return res.status, dict(res.headers), res.read()
        except urllib.error.HTTPError as e:
            with e:
                return e.code, dict(e.headers), e.read()

    def test_index_names_the_default_engine(self):
        for path in ('/index.html', '/index.html?autoplay'):
            st, h, body = self.req(path)
            self.assertEqual((st, body), (200, b'<!doctype html>game abcdef123456'))
            self.assertIn('Last-Modified', h)
        self.assertEqual(self.req('/index.html', 'HEAD')[1]['Content-Length'], '32')

    def test_cross_origin_isolation_headers(self):
        st, h, _ = self.req('/index.html')
        self.assertEqual(st, 200)
        self.assertEqual(h.get('Cross-Origin-Opener-Policy'), 'same-origin')
        self.assertEqual(h.get('Cross-Origin-Embedder-Policy'), 'require-corp')
        self.assertEqual(h.get('Cross-Origin-Resource-Policy'), 'cross-origin')

    def test_cache_control(self):
        self.assertEqual(self.req('/index.html')[1].get('Cache-Control'), 'no-store')
        self.assertEqual(self.req('/controls.js')[1].get('Cache-Control'), 'no-cache')
        self.assertIn('immutable', self.req('/e/abcdef123456/ja2.wasm')[1].get('Cache-Control'))
        # A missing engine file must not be cached for a year.
        self.assertNotIn('immutable', self.req('/e/abcdef123456/missing.wasm')[1].get('Cache-Control', ''))

    def test_root_serves_the_launcher(self):
        self.assertIn(b'chooser', self.req('/')[2])
        self.assertIn(b'game', self.req('/index.html')[2])

    def test_range_request(self):
        st, h, body = self.req('/e/abcdef123456/ja2.wasm', headers={'Range': 'bytes=4-13'})
        self.assertEqual(st, 206)
        self.assertEqual(body, bytes(range(10)))
        self.assertTrue(h.get('Content-Range', '').startswith('bytes 4-13/'))

    def test_saves_backup(self):
        st, _, body = self.req('/ja2-saves/')
        self.assertEqual(st, 200)
        self.assertEqual(json.loads(body), [])
        # Store, list, read back.
        st, _, body = self.req('/ja2-saves/A.sav', 'PUT', b'one', {'X-Mtime': '1000000'})
        self.assertEqual((st, json.loads(body)), (200, {'stored': True}))
        listing = json.loads(self.req('/ja2-saves/')[2])
        self.assertEqual([(i['name'], i['size'], i['mtime']) for i in listing], [('A.sav', 3, 1000000)])
        self.assertEqual(self.req('/ja2-saves/A.sav')[2], b'one')
        # The same again: nothing stored. Older: refused, the newer copy stays.
        self.assertEqual(json.loads(self.req('/ja2-saves/A.sav', 'PUT', b'one', {'X-Mtime': '1000000'})[2]), {'stored': False})
        st, _, body = self.req('/ja2-saves/A.sav', 'PUT', b'old', {'X-Mtime': '999000'})
        self.assertEqual(st, 409)
        self.assertEqual(self.req('/ja2-saves/A.sav')[2], b'one')
        # Newer: replaces it, the old one moves to history/.
        self.assertEqual(self.req('/ja2-saves/A.sav', 'PUT', b'two', {'X-Mtime': '2000000'})[0], 200)
        self.assertEqual(self.req('/ja2-saves/A.sav')[2], b'two')
        hist = os.listdir(os.path.join(self.dir, 'saves', 'history'))
        self.assertTrue(any(n.endswith('_A.sav') for n in hist), hist)

    def test_saves_of_several_devices(self):
        def name(device):
            return self.req('/ja2-saves/', headers={'X-Device': device})[1].get('X-Device-Name')
        self.assertEqual(name('aaaaaaaa;iPad'), 'iPad')
        self.assertEqual(name('bbbbbbbb;iPad'), 'iPad2')
        self.assertEqual(name('cccccccc;iPhone'), 'iPhone')
        self.assertEqual(name('aaaaaaaa;iPad'), 'iPad')
        self.assertIsNone(name('../x;iPad'))
        self.assertFalse([i for i in json.loads(self.req('/ja2-saves/')[2]) if 'devices' in i['name']])
        # Two devices change the same save: the second upload is refused although it is newer.
        put = lambda data, mtime, base: self.req('/ja2-saves/B.sav', 'PUT', data, {'X-Mtime': mtime, 'X-Base': base})
        self.assertEqual(self.req('/ja2-saves/B.sav', 'PUT', b'one', {'X-Mtime': '1000000'})[0], 200)
        self.assertEqual(put(b'from the iPad', '2000000', '1000000')[0], 200)
        st, _, body = put(b'from the iPhone', '3000000', '1000000')
        self.assertEqual((st, json.loads(body)['newer']), (409, 2000000))
        self.assertEqual(self.req('/ja2-saves/B.sav')[2], b'from the iPad')
        self.assertEqual(put(b'iPad again', '4000000', '2000000')[0], 200)

    def test_saves_broken_off_upload_is_not_stored(self):
        self.assertEqual(self.req('/ja2-saves/C.sav', 'PUT', b'the whole savegame', {'X-Mtime': '1000000'})[0], 200)
        with socket.create_connection(('127.0.0.1', self.port), 5) as s:
            s.sendall(b'PUT /ja2-saves/C.sav HTTP/1.1\r\nHost: x\r\nContent-Length: 5000\r\nX-Mtime: 2000000\r\n\r\nthe first piece')
            s.shutdown(socket.SHUT_WR)
            self.assertEqual(s.recv(100), b'', 'no answer: nobody is there any more')
        self.assertEqual(self.req('/ja2-saves/C.sav')[2], b'the whole savegame')
        self.assertEqual([i['mtime'] for i in json.loads(self.req('/ja2-saves/')[2]) if i['name'] == 'C.sav'], [1000000])

    def test_saves_reject_bad_names(self):
        self.assertEqual(self.req('/ja2-saves/..%2Fserver.py')[0], 400)
        self.assertEqual(self.req('/ja2-saves/.hidden', 'PUT', b'x')[0], 400)
        self.assertEqual(self.req('/ja2-saves/missing.sav')[0], 404)

    # What lies in play/ and is nobody's business: the TLS key above all. Also in capitals, because macOS finds the
    # file all the same, and written in other ways that lead to the same file.
    def test_private_files_are_not_served(self):
        history = os.path.join(self.dir, 'saves', 'history')
        os.makedirs(history, exist_ok=True)
        os.makedirs(os.path.join(self.dir, '__pycache__'), exist_ok=True)
        for name in ('tls-key.pem', 'tls-cert.pem', '.env', '__pycache__/server.pyc', 'saves/D.sav', 'saves/.devices.json', 'saves/history/1_D.sav'):
            with open(os.path.join(self.dir, name), 'wb') as f:
                f.write(b'secret')
            self.addCleanup(os.remove, os.path.join(self.dir, name))
        for path in ('/tls-key.pem', '/tls-cert.pem', '/TLS-KEY.PEM', '/tls-key%2Epem', '/tls-key.pem?x', '/tls-key.pem#x', '//tls-key.pem', '/e/../tls-key.pem',
                     '/.env', '/server.py', '/Server.PY', '/__pycache__/server.pyc', '/saves', '/saves/', '/saves/D.sav', '/SAVES/D.sav',
                     '/%C5%BFaves/D.sav', '/saves/.devices.json', '/saves/history/', '/saves/history/1_D.sav', '/tests/.hidden', '/tests/../play/tls-key.pem'):
            for method, headers in (('GET', {}), ('HEAD', {}), ('GET', {'Range': 'bytes=0-3'})):
                st, _, body = self.req(path, method, headers=headers)
                self.assertEqual(st, 404, (method, path, headers))
                self.assertNotIn(b'secr', body, path)
        # The game's own way to the savegames stays.
        self.assertEqual(self.req('/ja2-saves/D.sav')[2], b'secret')

    def test_folders_are_not_listed(self):
        os.makedirs(os.path.join(self.root, 'tests'), exist_ok=True)
        for path in ('/e/', '/e/abcdef123456/', '/tests/'):
            st, _, body = self.req(path)
            self.assertEqual(st, 404, path)
            self.assertNotIn(b'abcdef123456', body)
        self.assertEqual(self.req('/e/default')[0], 200)

    def test_test_output(self):
        st, _, body = self.req('/tests/out/results/x.json', 'PUT', b'{"a":1}')
        self.assertEqual((st, json.loads(body)), (200, {'stored': 'results/x.json'}))
        self.assertEqual(self.req('/tests/out/results/x.json')[2], b'{"a":1}')
        self.assertEqual(self.req('/tests/out/../server.py', 'PUT', b'x')[0], 403)
        self.assertEqual(self.req('/tests/out/.hidden', 'PUT', b'x')[0], 403)


if __name__ == '__main__':
    unittest.main()
