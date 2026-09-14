// ════════════════════════════════════════════════════════════════════
// ga4-report — relatórios do Google Analytics 4 (Data API) via token-broker.
// Devolve: visão geral (30d), tráfego por canal e top páginas.
// verify_jwt = true. Usa a conexão Google do usuário (scope analytics.readonly).
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY     = Deno.env.get('SUPABASE_ANON_KEY')!

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
const sec = async (n: string) => (await admin.rpc('get_app_secret', { p_name: n })).data as string | null

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'

function cors(req: Request) {
  return {
    'Access-Control-Allow-Origin': req.headers.get('Origin') || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  }
}

Deno.serve(async (req) => {
  const h = { ...cors(req), 'Content-Type': 'application/json' }
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: h })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  try {
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Não autenticado.' }, 401)

    const { data: conn } = await admin.from('oauth_connections')
      .select('id, scopes').eq('provider', 'google').eq('status', 'ativo').eq('conectado_por', user.id)
      .order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (!conn) return json({ error: 'Conecte sua conta Google em Integrações.' }, 409)
    if (!(conn.scopes ?? []).includes(GA_SCOPE)) {
      return json({ error: 'Reconecte o Google concedendo a permissão de Analytics (em Integrações).', need_reconnect: true }, 409)
    }

    const propertyId = await sec('ga4_property_id')
    if (!propertyId) return json({ error: 'ga4_property_id não configurado.' }, 500)

    const brokerSecret = await sec('oauth_broker_secret')
    const br = await fetch(`${SUPABASE_URL}/functions/v1/token-broker`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SERVICE_KEY}`, 'X-Broker-Secret': brokerSecret ?? '' },
      body: JSON.stringify({ connection_id: conn.id }),
    })
    const brData = await br.json().catch(() => ({}))
    if (!br.ok || !brData.access_token) return json({ error: brData.error || 'Falha ao obter token do Google.' }, 502)

    const { escopo } = await req.json().catch(() => ({})) as { escopo?: string }
    // Filtro por domínio: 'blog' = hostName contém "blog"; 'site' = não contém; 'todos'/ausente = sem filtro.
    const hostFilter = escopo === 'blog'
      ? { filter: { fieldName: 'hostName', stringFilter: { matchType: 'CONTAINS', value: 'blog', caseSensitive: false } } }
      : escopo === 'site'
      ? { notExpression: { filter: { fieldName: 'hostName', stringFilter: { matchType: 'CONTAINS', value: 'blog', caseSensitive: false } } } }
      : null
    const df = hostFilter ? { dimensionFilter: hostFilter } : {}

    const range = [{ startDate: '30daysAgo', endDate: 'today' }]
    const body = {
      requests: [
        { ...df, metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }, { name: 'newUsers' }], dateRanges: range },
        { ...df, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], dateRanges: range, orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 12 },
        { ...df, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], dateRanges: range, orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 12 },
        { dimensions: [{ name: 'hostName' }], metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }], dateRanges: range, orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 10 },
      ],
    }
    const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`, {
      method: 'POST', headers: { Authorization: `Bearer ${brData.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) return json({ error: d?.error?.message || 'Falha no GA4 Data API.' }, 502)

    const reps = d.reports ?? []
    const ov = reps[0]?.rows?.[0]?.metricValues ?? []
    const overview = {
      usuarios: Number(ov[0]?.value || 0), sessoes: Number(ov[1]?.value || 0),
      pageviews: Number(ov[2]?.value || 0), novos: Number(ov[3]?.value || 0),
    }
    const canais = (reps[1]?.rows ?? []).map((row: any) => ({ canal: row.dimensionValues[0].value, sessoes: Number(row.metricValues[0].value || 0) }))
    const paginas = (reps[2]?.rows ?? []).map((row: any) => ({ path: row.dimensionValues[0].value, views: Number(row.metricValues[0].value || 0) }))
    const dominios = (reps[3]?.rows ?? []).map((row: any) => ({
      host: row.dimensionValues[0].value,
      views: Number(row.metricValues[0].value || 0),
      usuarios: Number(row.metricValues[1]?.value || 0),
    }))

    return json({ overview, canais, paginas, dominios })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
