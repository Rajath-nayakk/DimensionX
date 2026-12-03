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
  const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const bundle = await queryAdminAnalyticsBundle(
    env.DB,
    preset,
    url.searchParams.get('start'),
    url.searchParams.get('end'),
  );

  if (format === 'csv') {
    const headers = ['Date (IST)', 'Visits', 'Unique Browsers', 'Sessions', 'Completed Measurements'];
    const rows = bundle.timeseries.map((p) => [
      p.dateIst,
      String(p.visits),
      String(p.uniqueBrowsers),
      String(p.sessions),
      String(p.measurementsCompleted),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\r\n');
    const h = noStoreHeaders({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="dimensionx-analytics.csv"',
    });
    return new Response(csv, { status: 200, headers: h });
  }

  const h = noStoreHeaders({
    'Content-Disposition': 'attachment; filename="dimensionx-analytics.json"',
  });
  return new Response(JSON.stringify(bundle, null, 2), { status: 200, headers: h });
};
