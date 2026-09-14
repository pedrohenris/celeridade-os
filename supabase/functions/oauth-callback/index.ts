// ════════════════════════════════════════════════════════════════════
// oauth-callback — recebe o ?code do Google, troca por tokens (offline),
// cifra e guarda no cofre, e redireciona de volta ao ERP.
// verify_jwt = false  (é o navegador chegando pelo redirect; auth via state HMAC)
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/oauth-callback`

const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null

// ── base64url + HMAC (state) ────────────────────────────────────────
function b64urlBytes(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromB64url(s: string): Uint8Array {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='
  return Uint8Array.from(atob(s), c => c.charCodeAt(0))
}
async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))
  return b64urlBytes(sig)
}
async function verifyState(secret: string, state: string): Promise<Record<string, unknown> | null> {
  const [p, sig] = (state || '').split('.')
  if (!p || !sig) return null
  if (await hmac(secret, p) !== sig) return null
  try {
    const obj = JSON.parse(new TextDecoder().decode(fromB64url(p)))
    if (!obj.exp || obj.exp < Date.now()) return null
    return obj
  } catch { return null }
}

// ── AES-GCM (cifra os tokens em repouso) ────────────────────────────
async function aesKey(): Promise<CryptoKey> {
  const hex = (await sec('token_encryption_key')) ?? ''
  const raw = Uint8Array.from(hex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function encrypt(plain: string): Promise<string> {
  const key = await aesKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)))
  return `${b64urlBytes(iv)}:${b64urlBytes(ct)}`
}

function redirect(to: string): Response {
  return new Response(null, { status: 302, headers: { Location: to } })
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const appBase = (await sec('app_base_url')) ?? 'https://frontend-iota-lovat-53.vercel.app'
  const fail = (msg: string) => redirect(`${appBase}/config?oauth=error&msg=${encodeURIComponent(msg)}`)

  try {
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')
    const errParam = url.searchParams.get('error')
    if (errParam) return fail(`Consentimento negado: ${errParam}`)
    if (!code || !state) return fail('Faltou code/state.')

    const stateSecret = await sec('oauth_state_secret')
    if (!stateSecret) return fail('Servidor sem oauth_state_secret.')
    const st = await verifyState(stateSecret, state)
    if (!st) return fail('State inválido ou expirado.')

    const provider = st.provider as string
    const empresaId = st.empresa_id as string
    const userId = st.user_id as string

    if (provider !== 'google') return fail(`Provider não suportado: ${provider}`)

    const clientId = await sec('google_client_id')
    const clientSecret = await sec('google_client_secret')
    if (!clientId || !clientSecret) return fail('Google client_id/secret não configurados.')

    // 1. Troca code → tokens
    const tokRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret,
        redirect_uri: REDIRECT_URI, grant_type: 'authorization_code',
      }),
    })
    const tok = await tokRes.json().catch(() => ({}))
    if (!tokRes.ok || !tok.access_token) return fail(`Falha na troca do token: ${tok.error ?? tokRes.status}`)

    // 2. Identidade (userinfo) → external_id + display_name
    const uiRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    })
    const ui = await uiRes.json().catch(() => ({}))
    const externalId = ui.sub ?? null
    const displayName = ui.email ?? ui.name ?? 'Conta Google'

    // 3. Upsert dos metadados (cofre de metadados)
    const expiresAt = new Date(Date.now() + (Number(tok.expires_in ?? 3600) * 1000)).toISOString()
    const scopes = (tok.scope ?? '').split(' ').filter(Boolean)
    const { data: conn, error: cErr } = await admin.from('oauth_connections')
      .upsert({
        empresa_id: empresaId, provider, external_id: externalId, display_name: displayName,
        scopes, expires_at: expiresAt, status: 'ativo', last_error: null,
        conectado_por: userId, updated_at: new Date().toISOString(),
      }, { onConflict: 'empresa_id,provider,external_id' })
      .select('id').single()
    if (cErr || !conn) return fail(`Falha ao salvar conexão: ${cErr?.message}`)

    // 4. Tokens cifrados → cofre privado
    const accessEnc = await encrypt(tok.access_token)
    const refreshEnc = tok.refresh_token ? await encrypt(tok.refresh_token) : null
    await admin.rpc('oauth_save_tokens', { p_connection_id: conn.id, p_access_enc: accessEnc, p_refresh_enc: refreshEnc })

    return redirect(`${appBase}/config?oauth=google&status=success&conta=${encodeURIComponent(displayName)}`)
  } catch (err) {
    return fail(String(err))
  }
})
