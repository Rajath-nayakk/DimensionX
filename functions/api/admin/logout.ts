import type { EnvBindings } from '../../../src/server/adminQueries';
import {
  buildClearAdminCookie,
  getAdminTokenFromRequest,
  hashSessionToken,
  noStoreHeaders,
  validateOrigin,
} from '../../../src/server/security';

export const onRequestPost: PagesFunction<EnvBindings> = async ({ request, env }) => {
  if (!validateOrigin(request, env.ALLOWED_ORIGINS)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: noStoreHeaders(),
    });
  }

  const token = getAdminTokenFromRequest(request);
  if (token) {
    const tokenHash = await hashSessionToken(token, env.ADMIN_SESSION_SECRET);
    await env.DB.prepare('UPDATE admin_sessions SET revoked = 1 WHERE token_hash = ?')
      .bind(tokenHash)
      .run();
  }

  const isHttps = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ authenticated: false }), {
    status: 200,
    headers: noStoreHeaders({
      'Set-Cookie': buildClearAdminCookie(isHttps),
    }),
  });
};
