import { execFileSync, spawnSync } from 'node:child_process';

let cfTok = (process.env.DX_TMP_CF_TOKEN || '')
  .replace(/[\r\n\t\s"']/g, '')
  .replace(/^Bearer/i, '');
delete process.env.DX_TMP_CF_TOKEN;

if (!cfTok || cfTok.length < 20) {
  console.error('Invalid or empty Cloudflare API Token.');
  process.exit(1);
}

const verifyRes = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
  headers: { Authorization: `Bearer ${cfTok}` },
});
const verifyJson = await verifyRes.json();
if (!verifyRes.ok || !verifyJson.success) {
  console.error('Cloudflare token verification failed:', JSON.stringify(verifyJson));
  process.exit(1);
}

const pagesRes = await fetch(
  'https://api.cloudflare.com/client/v4/accounts/e91f5b7c775ee6d2232aa725930f0282/pages/projects/dimensionx',
  { headers: { Authorization: `Bearer ${cfTok}` } },
);
if (!pagesRes.ok) {
  console.error(
    `Token is valid, but lacks Account -> Cloudflare Pages: Edit access to dimensionx (HTTP ${pagesRes.status}).`,
  );
  process.exit(1);
}
console.log('Verified Cloudflare API Token format & Pages project access!');

const ghExe = 'C:\\Program Files\\GitHub CLI\\gh.exe';
const res = spawnSync(
  ghExe,
  ['secret', 'set', 'CLOUDFLARE_API_TOKEN', '-R', 'Rajath-nayakk/DimensionX'],
  { input: cfTok, encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'] },
);
cfTok = '';

if (res.status !== 0) {
  console.error('Failed to update CLOUDFLARE_API_TOKEN secret.');
  process.exit(1);
}

execFileSync(
  ghExe,
  ['variable', 'set', 'ENABLE_CF_DEPLOY', '--body', 'true', '-R', 'Rajath-nayakk/DimensionX'],
  { stdio: 'inherit' },
);
console.log('CLOUDFLARE_API_TOKEN updated cleanly in GitHub Secrets without whitespace/newlines!');
