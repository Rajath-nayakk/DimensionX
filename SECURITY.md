# Security Policy — DimensionX

## Supported Security Controls

1. **Zero Client-Side Secrets**: Administrator credentials, session secrets, and password hashes are stored exclusively in Cloudflare Pages environment secrets (`ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`) and never bundled into `dist/` or committed to Git.
2. **Server-Side Authentication**: `/api/admin/login` verifies passwords against PBKDF2-SHA256 (`>= 50,000` iterations, constant-time comparison) and issues cryptographically random 256-bit session tokens whose SHA-256 digests are persisted in Cloudflare D1 `admin_sessions`.
3. **Hardened Session Cookies**: `HttpOnly`, `SameSite=Strict`, `Secure` (on HTTPS), `Path=/`, with explicit expiration and server-side revocation on `/api/admin/logout`.
4. **Rate Limiting & Origin Checks**: D1-backed sliding-window rate limiting on `/api/admin/login`, `/api/analytics/*`, and `/api/feedback`.
5. **No Caching of Private Responses**: All `/api/*` and `/admin` responses carry `Cache-Control: no-store, no-cache, must-revalidate`, and the Service Worker (`public/sw.js`) explicitly bypasses `/api/` and `/admin`.
6. **Strict Headers & CSP**: Configured in `public/_headers` with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, and `Content-Security-Policy`.
7. **Parameterized SQL Only**: All Cloudflare D1 queries use bound parameters (`?`).

## Reporting a Vulnerability

Please open a private security advisory or contact the repository maintainer before public disclosure. Do not post secrets or exploit payloads against live user traffic.
