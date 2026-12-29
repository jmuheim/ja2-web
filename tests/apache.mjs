// SPDX-License-Identifier: GPL-3.0-or-later
// The public site as it runs on Uberspace: built by deploy/uberspace/deploy.sh, served by the Apache that macOS
// brings, with the site's own .htaccess. For test_zip.mjs with JA2_SITE=1. `dir` must not be in Documents, where
// Apple's Apache may not read.
import fs from 'node:fs';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import { REPO } from './browser.mjs';

const DEPLOY = join(REPO, 'deploy/uberspace/deploy.sh');
const MODULES = ['mpm_prefork', 'unixd', 'authz_core', 'dir', 'mime', 'headers', 'rewrite', 'autoindex', 'filter', 'deflate'];

export function freePort() {
  return new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
}
export function serveSite(dir, port) {
  const site = join(dir, 'public');
  execFileSync(DEPLOY, ['build', site], { stdio: ['ignore', 'ignore', 'inherit'] });
  fs.writeFileSync(join(dir, 'httpd.conf'), [
    'ServerRoot "/usr"', 'ServerName localhost', 'Listen 127.0.0.1:' + port, 'PidFile "' + join(dir, 'httpd.pid') + '"', 'ErrorLog "' + join(dir, 'httpd.log') + '"',
    ...MODULES.map((m) => `LoadModule ${m}_module libexec/apache2/mod_${m}.so`),
    'TypesConfig /etc/apache2/mime.types',
    // Packs like a server would, to see that it leaves the packed engine alone.
    'AddOutputFilterByType DEFLATE text/html text/css text/javascript application/json application/wasm application/octet-stream',
    'DocumentRoot "' + site + '"', '<Directory "' + site + '">', 'AllowOverride All', 'Require all granted', '</Directory>', '',
  ].join('\n'));
  // A process group of its own: when Apache is stopped, it stops its whole group, which would be the test too.
  return spawn('/usr/sbin/httpd', ['-f', join(dir, 'httpd.conf'), '-DFOREGROUND'], { stdio: 'ignore', detached: true });
}
// deploy.sh's own look at the site; throws with what is wrong.
export function checkSite(origin) {
  return execFileSync(DEPLOY, ['check', origin], { encoding: 'utf8', env: { ...process.env, NO_PROXY: 'localhost', no_proxy: 'localhost' } });
}
