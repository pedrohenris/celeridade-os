// ════════════════════════════════════════════════════════════════════
// oauth-start — monta a URL de consentimento OAuth (Google) e devolve.
// verify_jwt = true  (identifica empresa/usuário do chamador)
//
// Body: { provider: 'google' }
// Resp: { url }   → o frontend abre essa URL (popup/redirect)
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

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/oauth-callback`

const GOOGLE_SCOPES = [
  'openid', 'email',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/drive.file',
].join(' ')

// base64url
function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function strToB64url(s: string): string { return b64url(new TextEncoder().encode(s)) }

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))
  return b64url(sig)
}

// state = <payloadB64url>.<hmac>  — anti-CSRF assinado, expira em 10 min
async function signState(secret: string, payload: Record<string, unknown>): Promise<string> {
  const p = strToB64url(JSON.stringify(payload))
  return `${p}.${await hmac(secret, p)}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Unauthorized' }, 401)

    const caller = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: uErr } = await caller.auth.getUser()
    if (uErr || !user) return json({ error: 'Unauthorized' }, 401)
    const { data: profile } = await caller.from('profiles').select('empresa_id').eq('id', user.id).single()
    if (!profile?.empresa_id) return json({ error: 'Sem empresa associada.' }, 403)

    const { provider = 'google' } = await req.json().catch(() => ({}))

    const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null
    const stateSecret = await sec('oauth_state_secret')
    if (!stateSecret) return json({ error: 'oauth_state_secret ausente.' }, 500)

    const state = await signState(stateSecret, {
      empresa_id: profile.empresa_id, user_id: user.id, provider, exp: Date.now() + 600_000,
    })

    if (provider === 'google') {
      const clientId = await sec('google_client_id')
      if (!clientId) return json({ error: 'Google ainda não configurado (google_client_id vazio).' }, 500)
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      u.searchParams.set('client_id', clientId)
      u.searchParams.set('redirect_uri', REDIRECT_URI)
      u.searchParams.set('response_type', 'code')
      u.searchParams.set('scope', GOOGLE_SCOPES)
      u.searchParams.set('access_type', 'offline')   // → refresh_token
      u.searchParams.set('prompt', 'consent')
      u.searchParams.set('include_granted_scopes', 'true')
      u.searchParams.set('state', state)
      return json({ url: u.toString() })
    }

    return json({ error: `Provider não suportado ainda: ${provider}` }, 400)
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
