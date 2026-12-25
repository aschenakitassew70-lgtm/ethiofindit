/**
 * Vercel Serverless Cron endpoint blueprint for scheduled backend checks
 * of the FINDIT Property-Owning Child system (Child 6 & Children 8-infinity).
 *
 * Security: Requires `Authorization: Bearer <CRON_SECRET>` from Vercel Cron
 * or an external scheduler (GitHub Actions / Cloud Scheduler).
 * Never executes financial transactions or registers legal ownership automatically.
 */
export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request): Promise<Response> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const expectedSecret = (env?.CRON_SECRET || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();

  if (!expectedSecret) {
    return new Response(
      JSON.stringify({
        ok: false,
        status: 'unconfigured',
        message: 'Set CRON_SECRET in Vercel Environment Variables to enable scheduled backend ticks.',
        checkedAt: new Date().toISOString(),
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  if (authHeader !== `Bearer ${expectedSecret}`) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Unauthorized cron caller.',
      }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  const supabaseUrl = (env?.VITE_SUPABASE_URL || env?.SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey = env?.VITE_SUPABASE_ANON_KEY || env?.SUPABASE_ANON_KEY || '';
  let releasedOrdersCount = 0;
  let pendingOrdersCount = 0;
  let supabaseCheck = 'not_configured';

  if (supabaseUrl && supabaseKey) {
    try {
      const apiUrl = `${supabaseUrl}/rest/v1/guest_orders?select=escrow_status,total_etb&limit=200`;
      const res = await fetch(apiUrl, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.includes('application/json') || ct.includes('+json'))) {
        const rows = (await res.json()) as Array<{ escrow_status?: string }>;
        for (const r of rows) {
          if (r.escrow_status === 'released') releasedOrdersCount += 1;
          else if (
            r.escrow_status === 'pending_payment' ||
            r.escrow_status === 'funds_held' ||
            r.escrow_status === 'in_delivery'
          ) {
            pendingOrdersCount += 1;
          }
        }
        supabaseCheck = 'ok';
      } else {
        supabaseCheck = `http_${res.status}`;
      }
    } catch {
      supabaseCheck = 'network_error';
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      worker: 'findit-property-cron',
      mode: 'read_only_audit_tick',
      financialCommitmentsExecuted: 0,
      supabaseCheck,
      releasedOrdersCount,
      pendingOrdersCount,
      nextAction:
        'Attach Firebase Blaze Cloud Scheduler (firebase-cloud-functions-blueprint/) for direct server-side Firestore job writes.',
      checkedAt: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    },
  );
}
