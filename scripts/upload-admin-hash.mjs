import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const pw = process.env.DX_TMP_PW || '';
delete process.env.DX_TMP_PW;

if (!pw || pw.length < 12) {
  console.error('Administrator password must be at least 12 characters.');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.pbkdf2Sync(pw, salt, 150000, 32, 'sha256').toString('hex');
const formattedHash = `pbkdf2_sha256$150000$${salt}$${derived}`;

const wranglerJs = path.resolve('node_modules/wrangler/bin/wrangler.js');
const tmpJson = path.join(os.tmpdir(), `dx-admin-${crypto.randomBytes(8).toString('hex')}.json`);

try {
  fs.writeFileSync(tmpJson, JSON.stringify({ ADMIN_PASSWORD_HASH: formattedHash }), {
    encoding: 'utf8',
    mode: 0o600,
  });
  const res = spawnSync(
    process.execPath,
    [wranglerJs, 'pages', 'secret', 'bulk', tmpJson, '--project-name=dimensionx'],
    { encoding: 'utf8', stdio: 'inherit' },
  );
  if (res.status !== 0) {
    console.error('Failed to upload ADMIN_PASSWORD_HASH to Cloudflare Pages.');
    process.exit(1);
  }
} finally {
  if (fs.existsSync(tmpJson)) fs.unlinkSync(tmpJson);
}

const base = 'https://dimensionx-2uu.pages.dev';

const wrongProbe = await fetch(`${base}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: '__invalid_probe_password__' }),
});
console.log(`Wrong-password probe status: ${wrongProbe.status} (expected 401)`);
if (wrongProbe.status !== 401) {
  console.error('Expected 401 for wrong password.');
  process.exit(1);
}

const okLogin = await fetch(`${base}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: pw }),
});
console.log(`Administrator login status: ${okLogin.status} (expected 200)`);
if (okLogin.status !== 200) {
  console.error('Administrator login failed:', await okLogin.text());
  process.exit(1);
}

const setCookie = okLogin.headers.get('set-cookie') || '';
const cookiePair = setCookie.split(';')[0] || '';
if (!cookiePair.startsWith('dx_admin_session=')) {
  console.error('Missing HttpOnly dx_admin_session cookie.');
  process.exit(1);
}

const ovRes = await fetch(`${base}/api/admin/overview`, {
  headers: { Cookie: cookiePair },
});
console.log(`Authenticated /api/admin/overview status: ${ovRes.status} (expected 200)`);
if (ovRes.status !== 200) {
  console.error('Authenticated overview check failed:', await ovRes.text());
  process.exit(1);
}

await fetch(`${base}/api/admin/logout`, {
  method: 'POST',
  headers: { Cookie: cookiePair },
});
const postLogout = await fetch(`${base}/api/admin/overview`, {
  headers: { Cookie: cookiePair },
});
console.log(`Post-logout /api/admin/overview status: ${postLogout.status} (expected 401)`);
if (postLogout.status !== 401) {
  console.error('Expected 401 after logout.');
  process.exit(1);
}

console.log('ADMIN_PASSWORD_HASH uploaded and live administrator login verified!');
