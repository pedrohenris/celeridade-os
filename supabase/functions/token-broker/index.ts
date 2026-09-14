// ════════════════════════════════════════════════════════════════════
// token-broker — ponto ÚNICO de obtenção de access_token válido.
// Decifra o token do cofre; se expirado, renova via refresh_token, re-cifra
// e regrava. Devolve sempre um access_token vivo.
// verify_jwt = false  (uso interno; auth via header X-Broker-Secret)
//
// Body: { empresa_id, provider }  ou  { connection_id }
// Resp: { access_token, expires_at, provider, connection_id, display_name }
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

// ── AES-GCM ─────────────────────────────────────────────────────────
function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromB64url(s: string): Uint8Array {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='
  return Uint8Array.from(atob(s), c => c.charCodeAt(0))
}
async function aesKey(): Promise<CryptoKey> {
  const hex = (await sec('token_encryption_key')) ?? ''
  const raw = Uint8Array.from(hex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function encrypt(plain: string): Promise<string> {
  const key = await aesKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)))
  return `${b64url(iv)}:${b64url(ct)}`
}
async function decrypt(blob: string): Promise<string> {
  const [ivb, ctb] = blob.split(':')
  const key = await aesKey()
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(ivb) }, key, fromB64url(ctb))
  return new TextDecoder().decode(pt)
}

// ── Refresh por provedor ────────────────────────────────────────────
async function refreshGoogle(refreshToken: string): Promise<{ access_token: string; expires_in: number } | null> {
  const clientId = await sec('google_client_id')
  const clientSecret = await sec('google_client_secret')
  if (!clientId || !clientSecret) return null
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret,
      refresh_token: refreshToken, grant_type: 'refresh_token',
    }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.access_token) return null
  return { access_token: d.access_token, expires_in: Number(d.expires_in ?? 3600) }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  try {
    const brokerSecret = await sec('oauth_broker_secret')
    if (!brokerSecret || req.headers.get('X-Broker-Secret') !== brokerSecret) {
      return json({ error: 'Forbidden' }, 403)
    }
    const { empresa_id, provider, connection_id } = await req.json()

    // Localiza a conexão
    let q = admin.from('oauth_connections').select('id, provider, display_name, expires_at, status').eq('status', 'ativo')
    if (connection_id) q = q.eq('id', connection_id)
    else q = q.eq('empresa_id', empresa_id).eq('provider', provider)
    const { data: conn } = await q.order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (!conn) return json({ error: 'Conexão não encontrada ou inativa.' }, 404)

    // Tokens do cofre
    const { data: toks } = await admin.rpc('oauth_get_tokens', { p_connection_id: conn.id })
    const row = Array.isArray(toks) ? toks[0] : toks
    if (!row?.access_token_enc) return json({ error: 'Sem token no cofre.' }, 404)

    const expMs = conn.expires_at ? new Date(conn.expires_at).getTime() : 0
    const precisaRenovar = expMs < Date.now() + 60_000 // renova se faltam <60s

    if (!precisaRenovar) {
      const access = await decrypt(row.access_token_enc)
      return json({ access_token: access, expires_at: conn.expires_at, provider: conn.provider, connection_id: conn.id, display_name: conn.display_name })
    }

    // Renova
    if (!row.refresh_token_enc) {
      await admin.from('oauth_connections').update({ status: 'expirado', last_error: 'sem refresh_token — reconectar' }).eq('id', conn.id)
      return json({ error: 'Token expirado e sem refresh_token. Reconecte a conta.' }, 409)
    }
    const refreshToken = await decrypt(row.refresh_token_enc)

    let refreshed: { access_token: string; expires_in: number } | null = null
    if (conn.provider === 'google') refreshed = await refreshGoogle(refreshToken)

    if (!refreshed) {
      await admin.from('oauth_connections').update({ status: 'erro', last_error: 'falha ao renovar token' }).eq('id', conn.id)
      return json({ error: 'Falha ao renovar token.' }, 502)
    }

    const newExp = new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
    await admin.rpc('oauth_save_tokens', { p_connection_id: conn.id, p_access_enc: await encrypt(refreshed.access_token), p_refresh_enc: null })
    await admin.from('oauth_connections').update({ expires_at: newExp, status: 'ativo', last_error: null, updated_at: new Date().toISOString() }).eq('id', conn.id)

    return json({ access_token: refreshed.access_token, expires_at: newExp, provider: conn.provider, connection_id: conn.id, display_name: conn.display_name })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
