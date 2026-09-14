// ════════════════════════════════════════════════════════════════════
// instagram-oauth-exchange — troca o `code` do OAuth do Instagram pelo
// token de LONGA duração (server-side; api.instagram.com não tem CORS).
// verify_jwt = true
//
// Body: { code, redirect_uri, code_verifier? }
// Retorna: { access_token, user_id, expires_in }
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://frontend-iota-lovat-53.vercel.app'
const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
}
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (!req.headers.get('Authorization')) return json({ error: 'Unauthorized' }, 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    )
    const sec = async (n: string) => (await admin.rpc('get_app_secret', { p_name: n })).data as string | null

    const { code, redirect_uri, code_verifier } = await req.json()
    if (!code || !redirect_uri) return json({ error: 'code e redirect_uri são obrigatórios.' }, 400)

    const appId = await sec('instagram_app_id')
    const appSecret = await sec('instagram_app_secret')
    if (!appId || !appSecret) return json({ error: 'App do Instagram não configurado (secrets ausentes).' }, 500)

    // 1) code → token de curta duração
    const form = new URLSearchParams({
      client_id: appId, client_secret: appSecret,
      grant_type: 'authorization_code', redirect_uri, code,
    })
    if (code_verifier) form.set('code_verifier', code_verifier)

    const r1 = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString(),
    })
    const d1 = await r1.json().catch(() => ({}))
    const shortTok = d1.access_token
    if (!shortTok) return json({ error: d1.error_message ?? d1.error_description ?? `Falha na troca do código: ${JSON.stringify(d1)}` }, 400)
    const userId = d1.user_id ?? (Array.isArray(d1.permissions) ? null : d1.user_id) ?? null

    // 2) token curto → token de LONGA duração (~60 dias)
    const r2 = await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${appSecret}&access_token=${shortTok}`)
    const d2 = await r2.json().catch(() => ({}))
    const longTok = d2.access_token ?? shortTok
    const expiresIn = Number(d2.expires_in) || 5_184_000

    return json({ access_token: longTok, user_id: userId, expires_in: expiresIn })
  } catch (err) {
    console.error('[instagram-oauth-exchange]', err)
    return json({ error: String(err) }, 500)
  }
})
