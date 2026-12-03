# Administrator Setup Guide (`/admin`)

DimensionX never ships a default production password. Configure credentials strictly in server-side secrets.

## 1. Generate a Password Hash & Session Secret

```bash
npm run admin:hash
```

Enter a strong passphrase (minimum 12 characters). The script prints:
- `ADMIN_PASSWORD_HASH` (formatted `pbkdf2_sha256$150000$<salt>$<hash>`)
- `ADMIN_SESSION_SECRET` (96-hex-character random key)

## 2. Configure Locally (`.dev.vars`)

Create `.dev.vars` (gitignored):

```env
ADMIN_PASSWORD_HASH=pbkdf2_sha256$150000$...
ADMIN_SESSION_SECRET=...
```

## 3. Configure Production Secrets on Cloudflare Pages

```bash
npx wrangler pages secret put ADMIN_PASSWORD_HASH --project-name=dimensionx
npx wrangler pages secret put ADMIN_SESSION_SECRET --project-name=dimensionx
```

## 4. Access the Dashboard

Navigate to `https://<your-pages-domain>/admin` and enter your administrator password. Sessions use `HttpOnly`, `SameSite=Strict`, `Secure` cookies backed by hashed tokens in Cloudflare D1 (`admin_sessions`).
