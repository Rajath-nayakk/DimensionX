import { verifyAdminRequest, type EnvBindings } from '../../../src/server/adminQueries';
import { noStoreHeaders } from '../../../src/server/security';

export const onRequestGet: PagesFunction<EnvBindings> = async ({ request, env }) => {
  const { authorized } = await verifyAdminRequest(request, env);
  if (!authorized) {
    return new Response(JSON.stringify({ authenticated: false }), {
      status: 401,
      headers: noStoreHeaders(),
    });
  }
  return new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: noStoreHeaders(),
  });
};
