import {
  queryAdminAnalyticsBundle,
  verifyAdminRequest,
  type EnvBindings,
} from '../../../src/server/adminQueries';
import { noStoreHeaders } from '../../../src/server/security';
import type { DateRangePreset } from '../../../src/types/analytics';

export const onRequestGet: PagesFunction<EnvBindings> = async ({ request, env }) => {
  const { authorized } = await verifyAdminRequest(request, env);
  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: noStoreHeaders(),
    });
  }

  const url = new URL(request.url);
  const preset = (url.searchParams.get('range') as DateRangePreset | null) ?? '30d';
  const bundle = await queryAdminAnalyticsBundle(
    env.DB,
    preset,
    url.searchParams.get('start'),
    url.searchParams.get('end'),
  );
  return new Response(JSON.stringify({ capabilities: bundle.capabilities }), {
    status: 200,
    headers: noStoreHeaders(),
  });
};
