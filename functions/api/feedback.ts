import type { EnvBindings } from '../../src/server/adminQueries';
import { checkRateLimit, noStoreHeaders, validateOrigin } from '../../src/server/security';

const ALLOWED_CATEGORIES = new Set([
  'incorrect-measurement',
  'browser-compatibility',
  'camera-problem',
  'ui-problem',
  'feature-suggestion',
]);

export const onRequestPost: PagesFunction<EnvBindings> = async ({ request, env }) => {
  if (!validateOrigin(request, env.ALLOWED_ORIGINS)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: noStoreHeaders(),
    });
  }

  const clientKey = request.headers.get('CF-Connecting-IP') ?? 'anonymous';
  const rl = await checkRateLimit(env.DB, `fb:${clientKey}`, 5, 300_000);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'Too many feedback submissions. Try later.' }), {
      status: 429,
      headers: noStoreHeaders({ 'Retry-After': String(rl.retryAfterSec) }),
    });
  }

  let body: { category?: unknown; message?: unknown; compatibilitySummary?: unknown };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON' }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  const category =
    typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
      ? body.category
      : 'feature-suggestion';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (message.length < 8 || message.length > 1500) {
    return new Response(JSON.stringify({ error: 'Message must be 8–1500 characters' }), {
      status: 400,
      headers: noStoreHeaders(),
    });
  }

  const compatJson =
    body.compatibilitySummary && typeof body.compatibilitySummary === 'object'
      ? JSON.stringify(body.compatibilitySummary).slice(0, 400)
      : null;

  await env.DB.prepare(
    'INSERT INTO feedback_reports (id, category, message, compat_json, created_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), category, message, compatJson, Date.now())
    .run();

  return new Response(JSON.stringify({ ok: true }), {
    status: 201,
    headers: noStoreHeaders(),
  });
};
