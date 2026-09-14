// ════════════════════════════════════════════════════════════════════
// token-refresh-cron — mantém os tokens "quentes". Renova as conexões que
// expiram em <15 min chamando o token-broker. Roda via pg_cron (30 em 30 min).
// verify_jwt = false  (auth via header X-Cron-Secret)
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  try {
    const cronSecret = await sec('cron_oauth_refresh_secret')
    if (!cronSecret || req.headers.get('X-Cron-Secret') !== cronSecret) {
      return json({ error: 'Forbidden' }, 403)
    }
    const brokerSecret = await sec('oauth_broker_secret')

    // Conexões ativas que expiram nos próximos 15 min
    const limite = new Date(Date.now() + 15 * 60_000).toISOString()
    const { data: conns } = await admin.from('oauth_connections')
      .select('id, provider, display_name')
      .eq('status', 'ativo')
      .lt('expires_at', limite)
      .limit(100)

    if (!conns || conns.length === 0) return json({ ok: true, renovadas: 0, msg: 'Nada para renovar.' })

    let okCount = 0
    const erros: string[] = []
    for (const c of conns) {
      try {
        const r = await fetch(`${SUPABASE_URL}/functions/v1/token-broker`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Broker-Secret': brokerSecret ?? '' },
          body: JSON.stringify({ connection_id: c.id }),
        })
        if (r.ok) okCount++
        else erros.push(`${c.display_name}: HTTP ${r.status}`)
      } catch (e) {
        erros.push(`${c.display_name}: ${String(e)}`)
      }
    }
    return json({ ok: true, total: conns.length, renovadas: okCount, erros })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
